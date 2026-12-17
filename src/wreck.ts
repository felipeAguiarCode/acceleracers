/**
 * R338: Burnout 3-style crash reactions of the traffic. A car that takes a hit from a driven car (or from another
 * wreck) reacts to it:
 * - a light touch knocks it aside, and it steers back to its lane (a nudge);
 * - a real hit puts it out of control: shoved along the blow, spun by an off-centre hit and, above the launch
 *   speed, thrown into the air, rolling and flipping, bouncing on the asphalt and sliding to a stop on its wheels or
 *   its roof. A wreck that slides into other traffic takes it along (a short chain, `WRECK.chain.depth`).
 *
 * Pure and deterministic: everything comes from the hit and the fixed step (no Math.random, no frame time). It all
 * lives in road space (distance along the course, right-positive lateral) like the rest of the traffic, so the
 * physics, the renderer, the traffic pool and the legacy model all read the same car. Angles follow Three.js: yaw
 * left-positive on top of the car's own facing, pitch positive nose down, roll positive with the roof going to the
 * car's right.
 */
import type { TrafficCar } from './traffic';

export const WRECK = {
  /** Δv (m/s) below which a car is only knocked aside (a nudge) and keeps driving. */
  nudge: 4.5,
  /** Δv (m/s) from which the car leaves the ground. */
  launch: 11,
  /** Share of the approach speed (along the contact normal) given to the car hit: light traffic, arcade. */
  normalGain: 0.95,
  /** Share of the sliding speed across the contact passed on by friction. */
  tangentGain: 0.25,
  /** Largest Δv one hit gives (m/s). */
  maxKick: 40,
  /** Take-off vertical speed (m/s): base + per × (Δv − launch), at most max. */
  lift: { base: 2.6, per: 0.3, max: 9 },
  /** Roll and pitch rates per m/s of Δv across / along the car (rad/s), and their caps. */
  roll: { gain: 0.36, max: 8.5 },
  pitch: { gain: 0.15, max: 5.5 },
  /** Yaw rate per m/s of Δv × lever (contact offset over half length), its cap, and the share a nudge keeps. */
  spin: { gain: 0.55, max: 6.5, nudge: 0.35 },
  /** Gravity on a wreck (m/s², a little heavy, arcade) and the bounce: share of the landing speed kept above `bounceMin`. */
  gravity: 13,
  bounce: 0.36,
  bounceMin: 2.4,
  /** Friction in g: rolling on its wheels, skidding sideways on them, and sliding on the roof or a side. */
  friction: { rolling: 0.45, skid: 1.05, body: 0.8 },
  /** Yaw damping (1/s) on its wheels and on the body. */
  yawDamp: { wheels: 2.4, body: 1.4 },
  /** Settling onto the wheels or the roof (never left on a side): spring frequency (rad/s) and damping ratio. */
  settle: { omega: 9, zeta: 0.85 },
  /** Sliding sideways on its wheels faster than this (m/s), the tyres dig in and the car rolls over. */
  trip: 12,
  /** Seconds after a hit with no contact with the driven cars (they separate), and the height above which none. */
  immune: 0.45,
  airborne: 0.7,
  /** Below this speed (m/s) a settled wreck stops. */
  restSpeed: 0.25,
  /** Nudge: the driver steers back to the lane (spring k, damping c), straightens the nose, and gets back to speed. */
  nudgeSpring: { k: 7, c: 5.5 },
  nudgeYaw: { k: 30, c: 9 },
  nudgeRecover: 1.6,
  /** Rail: share of the outward speed bounced back, and the speed kept along it. */
  railBounce: 0.3,
  railKeep: 0.92,
  /** Fallback half extents (m) for traffic without a model envelope. */
  halfWidth: 0.98,
  halfHeight: 0.66,
  /** Wreck into traffic: deepest chain from the first hit, least approach (m/s), gains, and the speed it keeps. */
  chain: { depth: 2, approach: 1.5, gain: 0.8, tangent: 0.2, spend: 0.45 },
  /** Seconds between two scrape events (sound) while a wreck grinds on its roof or a side. */
  scrapeTick: 0.18,
} as const;

export const trafficHalfWidth = (car: TrafficCar): number => car.width === undefined ? WRECK.halfWidth : car.width / 2;
export const trafficHalfHeight = (car: TrafficCar): number => car.height === undefined ? WRECK.halfHeight : car.height / 2;

export interface Wreck {
  /** 'nudge': knocked aside, still driven; 'wreck': out of control. */
  mode: 'nudge' | 'wreck';
  /** Velocity in road space (m/s): along the course (+ the course's way, whatever the car's) and right-positive across. */
  vs: number;
  vl: number;
  yaw: number;
  yawRate: number;
  /** Height of the body above where it rests on the road (m) and its vertical speed. */
  height: number;
  vy: number;
  roll: number;
  rollRate: number;
  pitch: number;
  pitchRate: number;
  /** Seconds since the last hit, settled (stopped), and left without contacts with the driven cars. */
  time: number;
  rest: number;
  immune: number;
  /** Chain depth: 0 = hit by a driven car. */
  depth: number;
  bounces: number;
  /** Effects, 0..1: grinding on the roof or a side (sparks) and skidding tyres (smoke). */
  scrape: number;
  skid: number;
  tick: number;
  /** The pose at the start of the last fixed step, for render interpolation. */
  prev: { lateral: number; yaw: number; roll: number; pitch: number; height: number };
}

/** A hit in road space: the relative velocity going in (striker − car hit), the unit normal toward the car hit, where. */
export interface TrafficImpact {
  relAlong: number;
  relAcross: number;
  nAlong: number;
  nAcross: number;
  /** Contact point from the centre of the car hit (m, road space). */
  atAlong: number;
  atAcross: number;
  depth?: number;
}

export interface WreckEvent {
  kind: 'land' | 'rail' | 'scrape';
  severity: number;
}

/** Traffic's clearance and following limits during a lane recovery, in road metres and m/s. */
export interface NudgeRoute {
  lateral: number;
  targetSpeed: number;
  speedLimit: number;
}

const PI = Math.PI;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const toward = (value: number, amount: number) => (Math.abs(value) <= amount ? 0 : value - Math.sign(value) * amount);

/** The car's own way along the course, m/s (signed). */
export const cruiseVelocity = (car: TrafficCar) => car.direction * car.speed / 3.6;
/** Its velocity along the course now (m/s, signed): a wreck's own, or its cruise. */
export const trafficVelocity = (car: TrafficCar) => (car.wreck ? car.wreck.vs : cruiseVelocity(car));
/** Its velocity across the road now (m/s, right-positive). */
export const trafficLateralVelocity = (car: TrafficCar) => car.wreck?.vl ?? car.lateralSpeed ?? 0;
/** Out of control (not just knocked aside). */
export const outOfControl = (car: TrafficCar) => car.wreck?.mode === 'wreck';
/** May the driven cars touch it now: not right after a hit, not in the air. */
export const contactsOn = (car: TrafficCar) => !car.wreck || (car.wreck.immune <= 0 && car.wreck.height < WRECK.airborne);
/** The facing of the car in road space (0 = the course's way), left-positive. */
const facingOf = (car: TrafficCar, wreck: Wreck) => (car.direction < 0 ? PI : 0) + wreck.yaw;

function createWreck(car: TrafficCar, depth: number): Wreck {
  const yaw = car.steerYaw ?? 0;
  return {
    mode: 'nudge', vs: cruiseVelocity(car), vl: car.lateralSpeed ?? 0, yaw, yawRate: 0, height: 0, vy: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0,
    time: 0, rest: 0, immune: 0, depth, bounces: 0, scrape: 0, skid: 0, tick: 0,
    prev: { lateral: car.lateral, yaw, roll: 0, pitch: 0, height: 0 },
  };
}

/** Δv (road space) a hit gives: the approach along the normal (arcade gain) and a share of the slide across it. */
export function impactKick(impact: TrafficImpact, normalGain: number = WRECK.normalGain, tangentGain: number = WRECK.tangentGain): { along: number; across: number; approach: number } {
  const approach = Math.max(0, impact.relAlong * impact.nAlong + impact.relAcross * impact.nAcross);
  const slideAlong = impact.relAlong - impact.nAlong * approach;
  const slideAcross = impact.relAcross - impact.nAcross * approach;
  let along = impact.nAlong * approach * normalGain + slideAlong * tangentGain;
  let across = impact.nAcross * approach * normalGain + slideAcross * tangentGain;
  const size = Math.hypot(along, across);
  if (size > WRECK.maxKick) { along *= WRECK.maxKick / size; across *= WRECK.maxKick / size; }
  return { along, across, approach };
}

/**
 * Give the car a blow of `dvAlong`/`dvAcross` (m/s, road space) at `atAlong`/`atAcross` from its centre: a nudge
 * below `WRECK.nudge` (unless it is already out of control), a wreck above, airborne above `WRECK.launch`.
 */
export function kickTraffic(car: TrafficCar, dvAlong: number, dvAcross: number, atAlong: number, atAcross: number, depth = 0): Wreck {
  const wreck = car.wreck ?? (car.wreck = createWreck(car, depth));
  const dv = Math.hypot(dvAlong, dvAcross);
  wreck.depth = Math.min(wreck.depth, depth);
  if (wreck.mode === 'nudge' && dv >= WRECK.nudge) wreck.mode = 'wreck';
  const nudge = wreck.mode === 'nudge';
  wreck.vs += dvAlong;
  wreck.vl += dvAcross;
  // Off-centre: the blow turns it (2D cross product, x across and y along: counter-clockwise is a left turn).
  const halfWidth = trafficHalfWidth(car);
  const lever = (clamp(atAcross, -halfWidth, halfWidth) * dvAlong - clamp(atAlong, -car.length / 2, car.length / 2) * dvAcross) / Math.max(1, car.length / 2);
  wreck.yawRate = clamp(wreck.yawRate + lever * WRECK.spin.gain * (nudge ? WRECK.spin.nudge : 1), -WRECK.spin.max, WRECK.spin.max);
  if (!nudge && dv >= WRECK.launch) {
    // In the car's own frame: a blow across rolls it (the roof goes the way it is pushed), along it flips it.
    const facing = facingOf(car, wreck);
    const forward = -dvAcross * Math.sin(facing) + dvAlong * Math.cos(facing);
    const right = dvAcross * Math.cos(facing) + dvAlong * Math.sin(facing);
    wreck.vy = Math.max(wreck.vy, Math.min(WRECK.lift.max, WRECK.lift.base + WRECK.lift.per * (dv - WRECK.launch)));
    wreck.rollRate = clamp(wreck.rollRate + right * WRECK.roll.gain, -WRECK.roll.max, WRECK.roll.max);
    wreck.pitchRate = clamp(wreck.pitchRate + forward * WRECK.pitch.gain, -WRECK.pitch.max, WRECK.pitch.max);
  }
  wreck.time = 0;
  wreck.rest = 0;
  wreck.immune = WRECK.immune;
  return wreck;
}

/** A hit as the physics sees it (relative velocity, normal, contact point): the Δv, then the kick. */
export function kickFromImpact(car: TrafficCar, impact: TrafficImpact): { wreck: Wreck; along: number; across: number; approach: number } {
  const kick = impactKick(impact);
  const wreck = kickTraffic(car, kick.along, kick.across, impact.atAlong, impact.atAcross, impact.depth ?? 0);
  return { wreck, ...kick };
}

/**
 * Fold the pose so the pitch stays within ±90°: the same rotation (Y·X·Z order) with yaw + π, pitch π − p and
 * roll + π. Applied to the previous pose too, so the render interpolation never swings across the fold.
 */
function fold(wreck: Wreck): void {
  wreck.roll = wrap(wreck.roll);
  wreck.pitch = wrap(wreck.pitch);
  wreck.yaw = wrap(wreck.yaw);
  if (Math.abs(wreck.pitch) <= PI / 2) return;
  const side = Math.sign(wreck.pitch);
  wreck.yaw = wrap(wreck.yaw + PI);
  wreck.pitch = side * PI - wreck.pitch;
  wreck.roll = wrap(wreck.roll + PI);
  wreck.pitchRate = -wreck.pitchRate;
  const prev = wreck.prev;
  prev.yaw += PI;
  prev.pitch = side * PI - prev.pitch;
  prev.roll += PI;
}

/** On its wheels (not on the roof or a side, not stood on its nose). */
export const onWheels = (wreck: Wreck) => Math.abs(wrap(wreck.roll)) < 0.9 && Math.abs(wrap(wreck.pitch)) < 0.6;

/**
 * One fixed step of a hit car: moves `car.distance` and `car.lateral`, pushes landings, rail hits and scrape ticks
 * into `out`. `lane`: the lateral it steers back to after a nudge; `railFace`: the inner face of the rails (m). Clears
 * `car.wreck` when a nudge is over.
 */
export function stepWreck(car: TrafficCar, dt: number, lane: number, railFace: number, out: WreckEvent[], route?: NudgeRoute): void {
  const wreck = car.wreck;
  if (!wreck) return;
  const prev = wreck.prev;
  prev.lateral = car.lateral; prev.yaw = wreck.yaw; prev.roll = wreck.roll; prev.pitch = wreck.pitch; prev.height = wreck.height;
  wreck.time += dt;
  wreck.immune = Math.max(0, wreck.immune - dt);
  if (wreck.mode === 'nudge') {
    const natural = car.cruise ?? car.speed;
    const targetSpeed = route?.targetSpeed ?? natural / 3.6;
    const lateral = route?.lateral ?? lane;
    // Let the push play out, then steer back when the route has room.
    wreck.vl += (WRECK.nudgeSpring.k * (lateral - car.lateral) - WRECK.nudgeSpring.c * wreck.vl) * dt;
    wreck.yawRate += (-WRECK.nudgeYaw.k * wreck.yaw - WRECK.nudgeYaw.c * wreck.yawRate) * dt;
    wreck.yaw += wreck.yawRate * dt;
    wreck.vs += (car.direction * targetSpeed - wreck.vs) * (1 - Math.exp(-WRECK.nudgeRecover * dt));
    if (route) wreck.vs = car.direction * clamp(car.direction * wreck.vs, 0, route.speedLimit);
    car.distance += wreck.vs * dt;
    car.lateral += wreck.vl * dt;
    railClamp(car, wreck, railFace, out);
    if (wreck.time > 0.3 && Math.abs(lane - car.lateral) < 0.05 && Math.abs(wreck.vl) < 0.1 && Math.abs(wreck.yaw) < 0.01
      && Math.abs(wreck.yawRate) < 0.05 && Math.abs(wreck.vs - car.direction * targetSpeed) < 0.3) {
      car.lateral = lane;
      car.speed = Math.min(natural, Math.abs(wreck.vs) * 3.6);
      car.cruise = car.speed < natural ? natural : undefined;
      car.wreck = null;
    }
    return;
  }
  if (wreck.height > 0 || wreck.vy > 0) {
    // In the air: ballistic, tumbling.
    wreck.vy -= WRECK.gravity * dt;
    wreck.height += wreck.vy * dt;
    wreck.roll += wreck.rollRate * dt;
    wreck.pitch += wreck.pitchRate * dt;
    wreck.yaw += wreck.yawRate * dt;
    wreck.scrape = 0;
    wreck.skid = 0;
    if (wreck.height <= 0) {
      const impact = -wreck.vy;
      wreck.height = 0;
      fold(wreck);
      if (impact > WRECK.bounceMin) {
        wreck.vy = impact * WRECK.bounce;
        wreck.rollRate *= 0.62; wreck.pitchRate *= 0.55; wreck.yawRate *= 0.7;
        wreck.vs *= 0.86; wreck.vl *= 0.86;
        wreck.bounces++;
      } else wreck.vy = 0;
      out.push({ kind: 'land', severity: clamp(impact / 9, 0.15, 1.4) });
    }
  } else {
    // On the road: back onto its wheels or onto its roof, sliding to a stop.
    fold(wreck);
    const rollTarget = Math.abs(wreck.roll) <= PI / 2 ? 0 : Math.sign(wreck.roll) * PI;
    const { omega, zeta } = WRECK.settle;
    wreck.rollRate += (-omega * omega * (wreck.roll - rollTarget) - 2 * zeta * omega * wreck.rollRate) * dt;
    wreck.pitchRate += (-omega * omega * wreck.pitch - 2 * zeta * omega * wreck.pitchRate) * dt;
    wreck.roll += wreck.rollRate * dt;
    wreck.pitch += wreck.pitchRate * dt;
    const wheels = onWheels(wreck);
    const facing = facingOf(car, wreck);
    const fx = -Math.sin(facing), fy = Math.cos(facing);
    const rx = Math.cos(facing), ry = Math.sin(facing);
    let forward = wreck.vl * fx + wreck.vs * fy;
    let right = wreck.vl * rx + wreck.vs * ry;
    const g = 9.81;
    if (wheels && Math.abs(right) > WRECK.trip) {
      // Sliding sideways too fast: the tyres dig in and it rolls over the way it slides.
      const over = Math.abs(right) - WRECK.trip;
      wreck.vy = 2.2 + over * 0.15;
      wreck.rollRate += Math.sign(right) * (3 + over * 0.4);
      right *= 0.8;
    }
    if (wheels) {
      forward = toward(forward, WRECK.friction.rolling * g * dt);
      right = toward(right, WRECK.friction.skid * g * dt);
    } else {
      const speed = Math.hypot(forward, right);
      const scale = speed > 0 ? Math.max(0, speed - WRECK.friction.body * g * dt) / speed : 0;
      forward *= scale;
      right *= scale;
    }
    wreck.yawRate *= Math.exp(-(wheels ? WRECK.yawDamp.wheels : WRECK.yawDamp.body) * dt);
    wreck.yawRate = toward(wreck.yawRate, 1.2 * dt);
    wreck.yaw += wreck.yawRate * dt;
    wreck.vl = forward * fx + right * rx;
    wreck.vs = forward * fy + right * ry;
    const speed = Math.hypot(wreck.vs, wreck.vl);
    wreck.skid = wheels && speed > 1.5 ? clamp(Math.abs(right) / 7 + Math.abs(wreck.yawRate) / 5, 0, 1) : 0;
    wreck.scrape = wheels ? 0 : clamp(speed / 10, 0, 1);
    const settled = Math.abs(wreck.roll - rollTarget) < 0.02 && Math.abs(wreck.pitch) < 0.02 && Math.abs(wreck.rollRate) < 0.05 && Math.abs(wreck.pitchRate) < 0.05;
    if (speed < WRECK.restSpeed && Math.abs(wreck.yawRate) < 0.05 && settled && wreck.vy <= 0) {
      wreck.vs = wreck.vl = wreck.yawRate = 0;
      wreck.rest += dt;
    }
  }
  car.distance += wreck.vs * dt;
  car.lateral += wreck.vl * dt;
  railClamp(car, wreck, railFace, out);
  wreck.tick += dt;
  if (wreck.scrape > 0.3 && wreck.tick >= WRECK.scrapeTick) {
    wreck.tick = 0;
    out.push({ kind: 'scrape', severity: wreck.scrape });
  }
}

/** Keep the car inside the rails: it bounces off them and grinds along. */
function railClamp(car: TrafficCar, wreck: Wreck, railFace: number, out: WreckEvent[]): void {
  const extent = trafficHalfWidth(car) * Math.abs(Math.cos(wreck.yaw)) + car.length / 2 * Math.abs(Math.sin(wreck.yaw));
  const limit = Math.max(0.5, railFace - extent);
  if (Math.abs(car.lateral) <= limit) return;
  const side = Math.sign(car.lateral);
  car.lateral = side * limit;
  const outward = wreck.vl * side;
  if (outward <= 0) return;
  wreck.vl = -wreck.vl * WRECK.railBounce;
  wreck.vs *= WRECK.railKeep;
  wreck.yawRate *= 0.8;
  if (wreck.mode === 'wreck') wreck.scrape = Math.max(wreck.scrape, clamp(Math.abs(wreck.vs) / 12, 0, 1));
  if (outward > 2) out.push({ kind: 'rail', severity: clamp(outward / 10, 0.2, 1.4) });
}

/** Shortest separating direction for the two rotated footprints on the road. */
function wreckContact(a: TrafficCar, b: TrafficCar, along: number, across: number) {
  const yawA = a.wreck?.yaw ?? a.steerYaw ?? 0;
  const yawB = b.wreck?.yaw ?? b.steerYaw ?? 0;
  let depth = Infinity;
  let alongExit = Infinity;
  let nAlong = 0;
  let nAcross = 0;
  for (const axis of [yawA, yawA + PI / 2, yawB, yawB + PI / 2]) {
    const axisAlong = Math.cos(axis);
    const axisAcross = -Math.sin(axis);
    const offset = along * axisAlong + across * axisAcross;
    const extentA = Math.abs(Math.cos(axis - yawA)) * a.length / 2 + Math.abs(Math.sin(axis - yawA)) * trafficHalfWidth(a);
    const extentB = Math.abs(Math.cos(axis - yawB)) * b.length / 2 + Math.abs(Math.sin(axis - yawB)) * trafficHalfWidth(b);
    const overlap = extentA + extentB - Math.abs(offset);
    if (overlap <= 0) return null;
    const exit = axisAlong * (Math.sign(along) || 1);
    if (Math.abs(exit) > 0.001) alongExit = Math.min(alongExit, (extentA + extentB - offset * Math.sign(exit)) / Math.abs(exit));
    if (overlap >= depth) continue;
    depth = overlap;
    const sign = offset < 0 ? -1 : 1;
    nAlong = axisAlong * sign;
    nAcross = axisAcross * sign;
  }
  return { nAlong, nAcross, depth, alongExit };
}

/**
 * Wrecks sliding into other traffic (road-space overlap of the two bodies): the car met takes a blow (one level
 * deeper in the chain, up to `WRECK.chain.depth`) and the wreck spends part of its speed. Grounded bodies separate
 * even when the blow is too light to extend the chain.
 */
export function chainWrecks(cars: readonly TrafficCar[], out: { index: number; severity: number }[], railFace = Infinity): void {
  for (const striker of cars) {
    const wreck = striker.wreck;
    if (!wreck || wreck.height > 1.1) continue;
    for (const other of cars) {
      if (other === striker || (other.wreck?.height ?? 0) > 1.1) continue;
      const along = other.distance - striker.distance;
      const across = other.lateral - striker.lateral;
      const otherHalfWidth = trafficHalfWidth(other);
      const reach = (striker.length + other.length) / 2 + trafficHalfWidth(striker) + otherHalfWidth;
      if (Math.abs(along) > reach || Math.abs(across) > reach) continue;
      const contact = wreckContact(striker, other, along, across);
      if (!contact) continue;
      const { nAlong, nAcross, depth } = contact;
      const impact: TrafficImpact = {
        relAlong: wreck.vs - trafficVelocity(other), relAcross: wreck.vl - trafficLateralVelocity(other),
        nAlong, nAcross,
        atAlong: clamp(-along / 2, -other.length / 2, other.length / 2), atAcross: clamp(-across / 2, -otherHalfWidth, otherHalfWidth),
        depth: wreck.depth + 1,
      };
      const extent = trafficHalfWidth(striker) * Math.abs(Math.cos(wreck.yaw)) + striker.length / 2 * Math.abs(Math.sin(wreck.yaw));
      const side = Math.max(0.5, railFace - extent);
      const lateral = striker.lateral - nAcross * (depth + 0.025);
      if (Math.abs(lateral) <= side) {
        striker.lateral = lateral;
        striker.distance -= nAlong * (depth + 0.025);
      } else {
        // A rail can block the shortest exit. Move the wreck along the road until the two footprints clear.
        striker.distance -= (Math.sign(along) || 1) * (contact.alongExit + 0.025);
      }
      const kick = impactKick(impact, WRECK.chain.gain, WRECK.chain.tangent);
      if (wreck.mode === 'wreck' && wreck.depth < WRECK.chain.depth && (other.wreck?.immune ?? 0) <= 0 && kick.approach >= WRECK.chain.approach) {
        kickTraffic(other, kick.along, kick.across, impact.atAlong, impact.atAcross, impact.depth);
        wreck.vs -= nAlong * kick.approach * WRECK.chain.spend;
        wreck.vl -= nAcross * kick.approach * WRECK.chain.spend;
        out.push({ index: other.index, severity: clamp(kick.approach / 15, 0.2, 1.4) });
      } else {
        wreck.vs -= nAlong * kick.approach;
        wreck.vl -= nAcross * kick.approach;
      }
    }
  }
}

/**
 * How high the body's centre sits above the road for a rotation whose matrix row Y is (m1, m5, m9) (Three.js
 * column-major elements 1, 5, 9): the half extents projected on the vertical, so a car on its side or its roof
 * rests on that face.
 */
export function supportHeight(m1: number, m5: number, m9: number, halfLength: number, halfWidth: number = WRECK.halfWidth, halfHeight: number = WRECK.halfHeight): number {
  return halfWidth * Math.abs(m1) + halfHeight * Math.abs(m5) + halfLength * Math.abs(m9) * 0.82;
}
