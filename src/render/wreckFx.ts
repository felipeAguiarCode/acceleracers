/**
 * R338: how the crashes look (Burnout 3 style, original and procedural): the pose of a hit traffic car from its
 * wreck (src/wreck.ts: thrown, spun, rolled, on its roof), the effects that follow it (sparks while it grinds on its
 * roof or a side, tyre smoke while it skids, smoke from its crushed engine, dust and fragments where it lands, a
 * shower where it hits a rail, a burst where it takes another car along), and the player's body jolt from a hit.
 *
 * Everything reads the simulation (fixed step, interpolated with `alpha`); the particles come from the drift effects'
 * and the impact effects' pools, so a crash adds no draw call.
 */
import * as THREE from 'three';
import type { GameEvent } from '../game';
import type { TrafficCar, TrafficState } from '../traffic';
import { getRoadSample, roadPoint, type RoadSample } from '../track';
import { WRECK, supportHeight, type Wreck } from '../wreck';
import type { DriftEffects } from './effects';
import type { ImpactEffects } from './impact';

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** The shortest way between two angles (a wreck's angles wrap). */
export const lerpAngle = (from: number, to: number, t: number) => from + wrap(to - from) * t;

/** Rates and reach of the wreck effects. */
export const WRECK_FX = {
  /** Effects only for wrecks this close to the player (m along the course, either way). */
  reach: 140,
  /** Sparks per second at full scrape, tyre smoke puffs per second at full skid, engine smoke puffs per second. */
  sparks: 110,
  skidPuffs: 26,
  enginePuffs: 9,
  /** Seconds a crushed engine smokes after the last hit. */
  engineSmoke: 7,
} as const;

/** The player's body jolt (R338): spring frequency (rad/s), damping, and the kick per unit of severity. */
export const JOLT = { omega: 15, zeta: 0.32, roll: 0.9, pitch: 0.55, lift: 0.5, max: 1.4 } as const;

/** Lateral of a traffic car this frame, interpolated between fixed steps. */
export function trafficLateralAt(car: TrafficCar, alpha: number): number {
  const previous = car.previousLateral ?? car.lateral;
  return previous + (car.lateral - previous) * alpha;
}

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quaternion = new THREE.Quaternion();
const rotation = new THREE.Matrix4();
const unit = new THREE.Vector3(1, 1, 1);
const origin = new THREE.Vector3();

/**
 * The pose of a hit car: `position` on the road under it (at its lateral, with the road's lift), `roadPitch` and
 * `facing` the pose a normal car would have. The wreck's tilt goes on top, turned about the body's centre, and the
 * body rests on whichever face is down (its wheels, a side, the roof) plus its height in the air.
 */
export function poseWreck(out: THREE.Matrix4, position: THREE.Vector3, roadPitch: number, facing: number, wreck: Wreck, alpha: number, halfLength: number, halfWidth: number = WRECK.halfWidth, halfHeight: number = WRECK.halfHeight): THREE.Matrix4 {
  const prev = wreck.prev;
  const yaw = lerpAngle(prev.yaw, wreck.yaw, alpha);
  const roll = lerpAngle(prev.roll, wreck.roll, alpha);
  const pitch = lerpAngle(prev.pitch, wreck.pitch, alpha);
  const height = Math.max(0, prev.height + (wreck.height - prev.height) * alpha);
  euler.set(roadPitch + pitch, facing + yaw, roll, 'YXZ');
  quaternion.setFromEuler(euler);
  rotation.makeRotationFromQuaternion(quaternion);
  const e = rotation.elements;
  // The face it rests on, from its own tilt only (not the road's grade): row Y of Rx(pitch)·Rz(roll).
  const cosPitch = Math.cos(pitch);
  const lift = height + supportHeight(cosPitch * Math.sin(roll), cosPitch * Math.cos(roll), -Math.sin(pitch), halfLength, halfWidth, halfHeight);
  // The model's origin is under its centre on the ground: the centre goes up by `lift`, the origin hangs below it.
  origin.set(position.x - e[4] * halfHeight, position.y + lift - e[5] * halfHeight, position.z - e[6] * halfHeight);
  return out.compose(origin, quaternion, unit);
}

/** The player's body jolt: roll, pitch and a little hop on springs, kicked by where the hit was. */
export function createJolt() {
  const jolt = { roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, lift: 0, liftRate: 0 };
  const spring = (value: number, rate: number, dt: number) => rate + (-JOLT.omega * JOLT.omega * value - 2 * JOLT.zeta * JOLT.omega * rate) * dt;
  return {
    get roll() { return jolt.roll; },
    get pitch() { return jolt.pitch; },
    get lift() { return jolt.lift; },
    /**
     * A hit at `contact` (unit direction toward it in the car's frame): the body leans away from a side hit (roll
     * positive is the roof toward the car's right), dips its nose on a front hit, and hops a little.
     */
    kick(contact: { right: number; forward: number } | undefined, severity: number) {
      const level = Math.min(JOLT.max, Math.max(0, severity));
      const right = contact?.right ?? 0;
      const forward = contact?.forward ?? 1;
      jolt.rollRate += -right * JOLT.roll * level;
      jolt.pitchRate += forward * JOLT.pitch * level;
      jolt.liftRate += JOLT.lift * level * 0.3;
    },
    update(rawDt: number) {
      // Small steps: a stiff spring on a long frame would overshoot.
      let left = Math.min(Math.max(rawDt, 0), 0.1);
      while (left > 1e-6) {
        const dt = Math.min(left, 1 / 120);
        left -= dt;
        jolt.rollRate = spring(jolt.roll, jolt.rollRate, dt); jolt.roll += jolt.rollRate * dt;
        jolt.pitchRate = spring(jolt.pitch, jolt.pitchRate, dt); jolt.pitch += jolt.pitchRate * dt;
        jolt.liftRate = spring(jolt.lift, jolt.liftRate, dt); jolt.lift += jolt.liftRate * dt;
      }
    },
    reset() { jolt.roll = jolt.rollRate = jolt.pitch = jolt.pitchRate = jolt.lift = jolt.liftRate = 0; },
  };
}

export interface WreckFx {
  /** Wreck events of the last steps (landing, rail, chain hit); drawn at the next `update`. */
  handle(event: GameEvent): void;
  /**
   * Effects of every hit car near the player this frame. `poses`: the traffic's instance poses (the renderer's,
   * already composed this frame); `paints` the traffic colours by car index; `shake` asks for a camera shake.
   */
  update(traffic: TrafficState, alpha: number, dt: number, playerDistance: number, poses: readonly THREE.Matrix4[], paints: readonly THREE.Color[], shake: (amount: number) => void): void;
  reset(): void;
  stats(): { wrecks: number; airborne: number; scraping: number };
}

export function createWreckFx(effects: DriftEffects, impact: ImpactEffects): WreckFx {
  const pending: { type: GameEvent['type']; index: number; severity: number }[] = [];
  const sparkCredit: number[] = [];
  const skidCredit: number[] = [];
  const smokeCredit: number[] = [];
  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const away = new THREE.Vector3();
  const local = new THREE.Vector3();
  const drift = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let counts = { wrecks: 0, airborne: 0, scraping: 0 };

  /** Where the car is this frame (the road under its centre) and how it moves (m/s, world). */
  function locate(car: TrafficCar, alpha: number): RoadSample {
    const distance = car.previousDistance + (car.distance - car.previousDistance) * alpha;
    const pose = getRoadSample(distance);
    roadPoint(pose, trafficLateralAt(car, alpha), position);
    const along = car.wreck ? car.wreck.vs : car.direction * car.speed / 3.6;
    const across = car.wreck ? car.wreck.vl : 0;
    velocity.copy(pose.forward).setY(0).normalize().multiplyScalar(along).addScaledVector(pose.right, across);
    return pose;
  }

  return {
    handle(event) {
      if (event.other === undefined) return;
      if (event.type === 'wreck-land' || event.type === 'wreck-rail' || event.type === 'wreck-hit') pending.push({ type: event.type, index: event.other, severity: event.severity ?? 0.5 });
    },
    update(traffic, alpha, dt, playerDistance, poses, paints, shake) {
      counts = { wrecks: 0, airborne: 0, scraping: 0 };
      for (const event of pending) {
        const car = traffic.cars[event.index];
        if (!car || Math.abs(car.distance - playerDistance) > WRECK_FX.reach) continue;
        const pose = locate(car, alpha);
        const paint = paints[car.index % paints.length];
        const near = 1 - Math.min(1, Math.abs(car.distance - playerDistance) / 60);
        position.y += 0.3 + (car.wreck?.height ?? 0);
        if (event.type === 'wreck-land') {
          // Down on the asphalt: dust, fragments of its body and glass, sparks when it is hard.
          away.copy(UP);
          effects.dustBurst(position, velocity, away, Math.round(3 + 8 * event.severity));
          impact.debris(position, velocity, away, Math.round(4 + 12 * event.severity), paint);
          if (event.severity > 0.45) effects.sparkBurst(position, velocity, Math.round(10 + 26 * event.severity));
          if (near > 0) shake(0.3 * event.severity * near);
        } else if (event.type === 'wreck-rail') {
          // Into the rail: the shower sprays back over the road.
          const side = Math.sign(car.lateral) || 1;
          away.copy(pose.right).multiplyScalar(-side).setY(0).normalize();
          position.addScaledVector(pose.right, side * WRECK.halfWidth);
          effects.railShower(position, velocity, away, event.severity * 0.6);
          impact.debris(position, velocity, away, Math.round(3 + 6 * event.severity), paint);
        } else {
          // Taken along by a wreck: a burst at the hit, both paints flying.
          away.copy(velocity).setY(0);
          if (away.lengthSq() < 1e-4) away.copy(pose.forward);
          away.normalize();
          effects.sparkBurst(position, velocity, Math.round(16 + 30 * event.severity));
          effects.dustBurst(position, velocity, away, Math.round(3 + 5 * event.severity));
          impact.debris(position, velocity, away, Math.round(6 + 12 * event.severity), paint);
          if (near > 0) shake(0.35 * event.severity * near);
        }
      }
      pending.length = 0;
      if (dt <= 0) return;
      for (const car of traffic.cars) {
        const wreck = car.wreck;
        if (!wreck || wreck.mode !== 'wreck') continue;
        counts.wrecks++;
        if (wreck.height > 0.05) counts.airborne++;
        if (wreck.scrape > 0.15) counts.scraping++;
        if (Math.abs(car.distance - playerDistance) > WRECK_FX.reach || !poses[car.index]) continue;
        locate(car, alpha);
        const index = car.index;
        // Grinding on its roof or a side: a spray of sparks from where it touches the road.
        if (wreck.scrape > 0.15) {
          sparkCredit[index] = (sparkCredit[index] ?? 0) + dt * WRECK_FX.sparks * wreck.scrape;
          const count = Math.floor(sparkCredit[index]);
          if (count > 0) {
            sparkCredit[index] -= count;
            position.y += 0.12;
            effects.sparkBurst(position, velocity, count);
          }
        }
        // Skidding on its wheels: tyre smoke.
        if (wreck.skid > 0.2) {
          skidCredit[index] = (skidCredit[index] ?? 0) + dt * WRECK_FX.skidPuffs * wreck.skid;
          while (skidCredit[index] >= 1) {
            skidCredit[index] -= 1;
            local.set(0, 0.25, 0).applyMatrix4(poses[index]);
            effects.smokePuff(local, drift.copy(velocity).multiplyScalar(0.3), 0.55, 0.86, 0.42, 1.5);
          }
        }
        // A crushed engine smokes for a while after the hit (dark, from its front).
        if (wreck.time < WRECK_FX.engineSmoke) {
          const fade = 1 - wreck.time / WRECK_FX.engineSmoke;
          smokeCredit[index] = (smokeCredit[index] ?? 0) + dt * WRECK_FX.enginePuffs * fade;
          while (smokeCredit[index] >= 1) {
            smokeCredit[index] -= 1;
            local.set(0, 0.95, car.length / 2 - 0.7).applyMatrix4(poses[index]);
            effects.smokePuff(local, drift.copy(velocity).multiplyScalar(0.5).setY(0.6), 0.4, 0.22, 0.45 * (0.4 + 0.6 * fade), 1.8);
          }
        }
      }
    },
    reset() {
      pending.length = 0;
      sparkCredit.length = skidCredit.length = smokeCredit.length = 0;
    },
    stats: () => counts,
  };
}
