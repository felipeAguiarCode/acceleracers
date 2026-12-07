/**
 * Seeded traffic, advanced inside the fixed simulation step (never with frame time),
 * so collisions, near-misses and replays are deterministic and rendering can interpolate.
 *
 * The course sets the traffic: how many cars, how fast, and whether the road is one-way or two-way
 * (oncoming cars in the left lanes, driving toward the player).
 */
import { TRAFFIC_CARS, collide, registerNearMiss, type GameEvent, type GameState } from './game';
import { DEFAULT_COURSE, type TrafficConfig } from './courses';
import { chainWrecks, contactsOn, cruiseVelocity, kickFromImpact, outOfControl, stepWreck, trafficVelocity, type Wreck, type WreckEvent } from './wreck';
import { ROAD_OBSTACLES, insideObstacle, obstacleBetween, type RoadObstacle } from './obstacles';

/** Right-positive lane centres in metres: four lanes on the coast road; live binding (see `setLanes`). */
export const COAST_LANES: readonly number[] = [-6.15, -2.05, 2.05, 6.15];
export let LANES: readonly number[] = COAST_LANES;

/** Inner face of the rails (m) the wrecks bounce off (R338); live binding (see `setLanes`). */
export let TRAFFIC_RAIL_FACE = 9.55;

/** Lane centres and rail offset of the selected circuit (called by `selectCircuit`). */
export function setLanes(lanes: readonly number[], railOffset?: number): void {
  LANES = lanes;
  if (railOffset !== undefined) TRAFFIC_RAIL_FACE = railOffset - 0.05;
}
export const TRAFFIC_COUNT = DEFAULT_COURSE.traffic.count;
const DEFAULT_SEED = 73451;

export interface TrafficCar {
  index: number;
  carId: string;
  length: number;
  distance: number;
  /** Distance at the start of the last fixed step, for render interpolation. */
  previousDistance: number;
  lateral: number;
  /** km/h, always positive: `direction` says which way along the course. */
  speed: number;
  /** 1 = the player's way, −1 = oncoming. */
  direction: 1 | -1;
  lane: number;
  previousDelta: number;
  passed: boolean;
  /** Set when the car was recycled ahead this step (physics teleports instead of sweeping). */
  respawned?: boolean;
  /** Lateral at the start of the last fixed step, for render interpolation (lane changes, wrecks). */
  previousLateral?: number;
  /** R338: knocked aside or out of control after a hit (see wreck.ts); null/absent when it drives normally. */
  wreck?: Wreck | null;
  /** R338: its cruise speed (km/h) while it brakes behind a wreck it cannot steer around. */
  cruise?: number;
  /** R338: changing lanes around a wreck (toward `LANES[lane]`). */
  swerving?: boolean;
}

/** R338: lane change speed (m/s) of a car steering around a wreck. */
export const LANE_CHANGE_RATE = 3.2;

/**
 * R357: wagons on the road. A traffic car sees one in its lane this far ahead (m, plus 1.7 s at its speed), keeps
 * this much room from it (m), and is never put on the road within `spawn` m of one in its lane.
 */
export const WAGON_AVOID = { ahead: 18, room: 0.7, spawn: 30, halfWidth: 1 } as const;

/** R357: a lane of its own way with no wagon near `distance` (else the nearest lane past it is moved beyond it). */
function placeClearOfWagons(traffic: TrafficState, vehicle: TrafficCar): void {
  if (!ROAD_OBSTACLES.length || !insideObstacle(vehicle.distance, LANES[vehicle.lane], WAGON_AVOID.halfWidth, WAGON_AVOID.spawn)) return;
  const lanes = lanesFor(traffic.config, vehicle.direction);
  const free = lanes.find(lane => !insideObstacle(vehicle.distance, LANES[lane], WAGON_AVOID.halfWidth, WAGON_AVOID.spawn));
  if (free !== undefined) vehicle.lane = free;
  else {
    const wagon = obstacleBetween(vehicle.distance - WAGON_AVOID.spawn, vehicle.distance + WAGON_AVOID.spawn, LANES[vehicle.lane], WAGON_AVOID.halfWidth, WAGON_AVOID.spawn);
    if (wagon) vehicle.distance = wagon.end + WAGON_AVOID.spawn + vehicle.length;
    vehicle.previousDistance = vehicle.distance;
  }
  vehicle.lateral = vehicle.previousLateral = LANES[vehicle.lane];
}

export interface TrafficState {
  cars: TrafficCar[];
  rng: number;
  config: TrafficConfig;
}

function random(traffic: TrafficState): number {
  let seed = traffic.rng | 0;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  traffic.rng = seed >>> 0;
  return traffic.rng / 4294967296;
}

/** Lanes a car may use: oncoming cars keep to the oncoming lanes, the rest to the others. */
export function lanesFor(config: TrafficConfig, direction: 1 | -1): number[] {
  const all = LANES.map((_, index) => index);
  const oncoming = oncomingLanesOf(config);
  if (!oncoming.length) return all;
  return direction < 0 ? oncoming : all.filter(index => !oncoming.includes(index));
}

/**
 * The course names oncoming lanes on the four-lane coast road (the left half). On a road with fewer lanes the
 * oncoming traffic keeps to the left half of that road: one lane of two on a mountain pass.
 */
export function oncomingLanesOf(config: TrafficConfig): number[] {
  // Wrong way: the whole road comes at the player.
  if (config.wrongWay) return LANES.map((_, index) => index);
  if (LANES.length === 4) return [...config.oncomingLanes];
  return config.oncomingLanes.length ? Array.from({ length: Math.floor(LANES.length / 2) }, (_, index) => index) : [];
}

/** Deterministic, evenly spread choice of the oncoming cars (golden-ratio sequence). */
function directionFor(config: TrafficConfig, index: number): 1 | -1 {
  if (config.wrongWay) return -1;
  if (!config.oncomingLanes.length || config.oncomingShare <= 0) return 1;
  return ((index + 1) * 0.6180339887) % 1 < config.oncomingShare ? -1 : 1;
}

function speedFor(traffic: TrafficState, direction: 1 | -1): number {
  const [min, max] = direction < 0 ? traffic.config.oncomingSpeed : traffic.config.speed;
  return min + random(traffic) * (max - min);
}

function buildCars(config: TrafficConfig): TrafficCar[] {
  return Array.from({ length: config.count }, (_, index) => {
    const car = TRAFFIC_CARS[index % TRAFFIC_CARS.length];
    return { index, carId: car.id, length: car.length, distance: 0, previousDistance: 0, lateral: 0, previousLateral: 0, speed: 100, direction: directionFor(config, index), lane: 0, previousDelta: 1, passed: false, wreck: null };
  });
}

/** `config` is a course's traffic, or just a car count (one-way, default speeds). */
export function createTraffic(seed = DEFAULT_SEED, config: TrafficConfig | number = DEFAULT_COURSE.traffic): TrafficState {
  const resolved = typeof config === 'number' ? { ...DEFAULT_COURSE.traffic, count: config } : config;
  const traffic: TrafficState = { rng: (seed >>> 0) || DEFAULT_SEED, config: resolved, cars: buildCars(resolved) };
  resetTraffic(traffic, seed);
  return traffic;
}

/** Switch to another course's traffic (new car list when the count or directions change). */
export function configureTraffic(traffic: TrafficState, config: TrafficConfig): void {
  traffic.config = config;
  traffic.cars = buildCars(config);
}

export function resetTraffic(traffic: TrafficState, seed = DEFAULT_SEED, startDistance = 0): void {
  traffic.rng = (seed >>> 0) || DEFAULT_SEED;
  const { config } = traffic;
  traffic.cars.forEach((vehicle, index) => {
    const lanes = lanesFor(config, vehicle.direction);
    // A stride coprime with the lane count, so the cars spread over every lane (three or six lanes: step 1).
    const stride = lanes.length % 3 === 0 ? 1 : 3;
    vehicle.lane = lanes[(index * stride + Math.floor(random(traffic) * 2)) % lanes.length];
    vehicle.lateral = vehicle.previousLateral = LANES[vehicle.lane];
    vehicle.distance = startDistance + 265 + index * config.spacing + random(traffic) * 18;
    vehicle.previousDistance = vehicle.distance;
    vehicle.speed = speedFor(traffic, vehicle.direction);
    vehicle.previousDelta = vehicle.distance;
    vehicle.passed = false;
    vehicle.respawned = false;
    vehicle.wreck = null;
    vehicle.cruise = undefined;
    vehicle.swerving = false;
    placeClearOfWagons(traffic, vehicle);
    vehicle.previousDelta = vehicle.distance;
  });
}

/**
 * Stretch of road the traffic lives on in a duel (OUTRUN): from the car behind to the car ahead, so the rival
 * meets traffic too. Without it (or with the cars too far apart) the traffic follows the player alone.
 */
export interface TrafficSpan { behind: number; ahead: number }
/** Beyond this gap the traffic stays around the player only. */
export const TRAFFIC_SPAN_MAX = 600;

/**
 * Advance traffic by one fixed step and resolve contacts with the player.
 * Must be called after the player has been stepped for the same tick.
 */
export function stepTraffic(traffic: TrafficState, state: GameState, dt: number, geometricCollisions = true, span?: TrafficSpan): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== 'running') return events;
  const wide = span && span.ahead - span.behind <= TRAFFIC_SPAN_MAX;
  const behind = wide ? Math.min(span.behind, state.distance) : state.distance;
  const ahead = wide ? Math.max(span.ahead, state.distance) : state.distance;
  let furthest = ahead + 820;
  for (const vehicle of traffic.cars) furthest = Math.max(furthest, vehicle.distance);
  const playerLength = state.car.length;
  const crashes: WreckEvent[] = [];
  let wrecks = 0;
  for (const vehicle of traffic.cars) {
    vehicle.respawned = false;
    vehicle.previousDistance = vehicle.distance;
    vehicle.previousLateral = vehicle.lateral;
    if (vehicle.wreck) {
      // R338: a hit car moves by its own reaction (knocked aside, or out of control).
      crashes.length = 0;
      stepWreck(vehicle, dt, LANES[vehicle.lane], TRAFFIC_RAIL_FACE, crashes);
      for (const crash of crashes) events.push({ type: `wreck-${crash.kind}`, other: vehicle.index, severity: crash.severity, value: vehicle.distance - state.distance });
    } else {
      vehicle.distance += vehicle.direction * vehicle.speed / 3.6 * dt;
      // Steering around a wreck: over to the new lane at a lane change's pace.
      if (vehicle.swerving) {
        const target = LANES[vehicle.lane];
        const move = LANE_CHANGE_RATE * dt;
        if (Math.abs(target - vehicle.lateral) <= move) { vehicle.lateral = target; vehicle.swerving = false; }
        else vehicle.lateral += Math.sign(target - vehicle.lateral) * move;
      }
    }
    if (vehicle.distance < behind - 75) {
      vehicle.distance = furthest + 42 + random(traffic) * 30;
      vehicle.previousDistance = vehicle.distance;
      furthest = vehicle.distance;
      const lanes = lanesFor(traffic.config, vehicle.direction);
      const position = Math.max(0, lanes.indexOf(vehicle.lane));
      vehicle.lane = lanes[(position + 1 + vehicle.index % 2) % lanes.length];
      vehicle.lateral = vehicle.previousLateral = LANES[vehicle.lane];
      placeClearOfWagons(traffic, vehicle);
      furthest = Math.max(furthest, vehicle.distance);
      vehicle.passed = false;
      vehicle.previousDelta = vehicle.distance - state.distance;
      vehicle.respawned = true;
      // Recycled ahead as a fresh car: no wreck, its own speed again.
      vehicle.wreck = null;
      vehicle.swerving = false;
      if (vehicle.cruise !== undefined) { vehicle.speed = vehicle.cruise; vehicle.cruise = undefined; }
    }
    if (outOfControl(vehicle)) wrecks++;
    const delta = vehicle.distance - state.distance;
    const lateralGap = Math.abs(vehicle.lateral - state.lateral);
    const reach = (playerLength + vehicle.length) * 0.48;
    const driftWidth = Math.sin(Math.abs(state.slip)) * 1.05;
    const crossed = vehicle.previousDelta > reach && delta < -reach;
    // The physics model gets contacts from the solver; the legacy model uses this road-space overlap test.
    if (geometricCollisions && contactsOn(vehicle) && (Math.abs(delta) < reach || crossed) && lateralGap < 1.82 + driftWidth) {
      const hit = collide(state, 'traffic');
      for (const event of hit) events.push({ ...event, other: vehicle.index });
      // R338: the car hit takes the blow (the legacy model has no contact normal: from the centres in road space).
      if (hit.length) {
        const across = vehicle.lateral - state.lateral;
        const along = Math.abs(delta) < reach ? delta : Math.sign(vehicle.previousDelta) * reach;
        const length = Math.hypot(along, across) || 1;
        kickFromImpact(vehicle, {
          relAlong: hit[0].speed! / 3.6 - trafficVelocity(vehicle), relAcross: 0, nAlong: along / length, nAcross: across / length,
          atAlong: Math.max(-vehicle.length / 2, Math.min(vehicle.length / 2, -along / 2)), atAcross: Math.max(-0.98, Math.min(0.98, -across / 2)),
        });
      }
    }
    if (!vehicle.passed && vehicle.previousDelta > 0 && delta <= 0) {
      vehicle.passed = true;
      // Only cars going the player's way count as overtaken; oncoming cars still give near misses.
      if (vehicle.direction > 0 && state.collisionCooldown <= 0) state.carsPassed += 1;
      if (lateralGap >= 1.82 + driftWidth && lateralGap < 3.5) events.push(...registerNearMiss(state));
    }
    vehicle.previousDelta = delta;
  }
  if (wrecks > 0) {
    // R338: wrecks sliding into other traffic take it along; the rest steer around them or brake behind.
    const hits: { index: number; severity: number }[] = [];
    chainWrecks(traffic.cars, hits);
    for (const hit of hits) events.push({ type: 'wreck-hit', other: hit.index, severity: hit.severity, value: traffic.cars[hit.index].distance - state.distance });
  }
  avoidWrecks(traffic, dt, wrecks > 0);
  return events;
}

/** R357: the wagon standing in this car's way ahead (its lane, or the lane it is moving into), and the gap to it (m). */
function wagonAhead(car: TrafficCar): { wagon: RoadObstacle; gap: number } | null {
  if (!ROAD_OBSTACLES.length) return null;
  const reach = WAGON_AVOID.ahead + car.speed / 3.6 * 1.7 + car.length / 2;
  const wagon = obstacleBetween(car.distance, car.distance + car.direction * reach, car.lateral, WAGON_AVOID.halfWidth, WAGON_AVOID.room)
    ?? (car.swerving ? obstacleBetween(car.distance, car.distance + car.direction * reach, LANES[car.lane], WAGON_AVOID.halfWidth, WAGON_AVOID.room) : null);
  if (!wagon) return null;
  const gap = (car.direction > 0 ? wagon.start - car.distance : car.distance - wagon.end) - car.length / 2;
  return { wagon, gap };
}

/**
 * R338: a car closing on a wreck in its lane changes to a free lane of its own way if there is one, otherwise brakes
 * to the wreck's pace (and stops behind a stopped one); with the road clear again it gets back to its cruise speed.
 */
function avoidWrecks(traffic: TrafficState, dt: number, any: boolean): void {
  for (const car of traffic.cars) {
    if (car.wreck) continue;
    let blocker: TrafficCar | null = null;
    let nearest = Infinity;
    if (any) {
      const velocity = cruiseVelocity(car);
      for (const other of traffic.cars) {
        if (other === car || !outOfControl(other)) continue;
        const gap = (other.distance - car.distance) * car.direction - (car.length + other.length) / 2;
        const closing = (velocity - trafficVelocity(other)) * car.direction;
        if (gap < -1 || closing < 1.5 || gap > 14 + closing * 1.7 || Math.abs(other.lateral - car.lateral) > 2.4) continue;
        if (gap < nearest) { nearest = gap; blocker = other; }
      }
    }
    // R357: a wagon standing in its lane: over to a free lane of its own way, else it stops short of it.
    const wagon = blocker ? null : wagonAhead(car);
    if (wagon) {
      const lanes = lanesFor(traffic.config, car.direction);
      const free = car.swerving ? undefined : [car.lane - 1, car.lane + 1, car.lane - 2, car.lane + 2].find(lane => lanes.includes(lane) && laneClear(traffic, car, lane));
      if (free !== undefined) { car.lane = free; car.swerving = true; }
      else if (!car.swerving || Math.abs(wagon.wagon.lateral - LANES[car.lane]) < wagon.wagon.halfWidth + WAGON_AVOID.halfWidth) {
        car.cruise ??= car.speed;
        car.speed = wagon.gap < 3 ? 0 : Math.max(0, Math.min(car.speed, car.speed - 29 * dt, Math.sqrt(2 * 7 * Math.max(0, wagon.gap - 3)) * 3.6));
      }
    } else if (blocker) {
      // Only when not already changing lanes, to a neighbouring lane of its own way.
      const lanes = lanesFor(traffic.config, car.direction);
      const free = car.swerving ? undefined : [car.lane - 1, car.lane + 1].find(lane => lanes.includes(lane) && laneClear(traffic, car, lane));
      if (free !== undefined) { car.lane = free; car.swerving = true; }
      else if (!car.swerving) {
        car.cruise ??= car.speed;
        const pace = Math.max(0, trafficVelocity(blocker) * car.direction * 3.6);
        car.speed = nearest < 2 ? Math.min(car.speed, pace) : Math.max(pace, car.speed - 29 * dt);
      }
    } else if (car.cruise !== undefined) {
      car.speed = Math.min(car.cruise, car.speed + 12 * dt);
      if (car.speed >= car.cruise) car.cruise = undefined;
    }
  }
}

/** No wreck near that lane ahead, no other car alongside in it, and (R357) no wagon in it near ahead. */
function laneClear(traffic: TrafficState, car: TrafficCar, lane: number): boolean {
  const centre = LANES[lane];
  if (ROAD_OBSTACLES.length && obstacleBetween(car.distance - car.direction * 6, car.distance + car.direction * (WAGON_AVOID.ahead + car.speed / 3.6 * 2.4), centre, WAGON_AVOID.halfWidth, WAGON_AVOID.room)) return false;
  for (const other of traffic.cars) {
    if (other === car) continue;
    const gap = (other.distance - car.distance) * car.direction;
    if (Math.abs(other.lateral - centre) > 2.4) continue;
    if (outOfControl(other) ? gap > -8 && gap < 60 : Math.abs(gap) < 12) return false;
  }
  return true;
}
