/**
 * Seeded traffic, advanced inside the fixed simulation step (never with frame time),
 * so collisions, near-misses and replays are deterministic and rendering can interpolate.
 *
 * The course sets the traffic: how many cars, how fast, and whether the road is one-way or two-way
 * (oncoming cars in the left lanes, driving toward the player).
 */
import { collide, registerNearMiss, type GameEvent, type GameState } from './game';
import { trafficModelAt } from './trafficFleet';
import { DEFAULT_COURSE, type TrafficConfig } from './courses';
import { chainWrecks, contactsOn, kickFromImpact, stepWreck, trafficHalfWidth, trafficVelocity, WRECK, type NudgeRoute, type Wreck, type WreckEvent } from './wreck';
import { ROAD_OBSTACLES, obstacleBetween, type RoadObstacle } from './obstacles';

/** Right-positive lane centres in metres: four lanes on the coast road; live binding (see `setLanes`). */
import { content } from './content/catalog';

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
  /** Physical envelope in metres, absent on older traffic fixtures. */
  width?: number;
  height?: number;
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
  /** Desired cruise speed (km/h) while following a slower vehicle or braking for an obstacle. */
  cruise?: number;
  /** Changing toward `LANES[lane]`, with both lanes reserved until the car has crossed. */
  swerving?: boolean;
  change?: { from: number; elapsed: number; duration: number };
  changeWait?: number;
  steerYaw?: number;
  previousSteerYaw?: number;
  lateralSpeed?: number;
  /** Closest approach of the current player pass, kept until the cars are clear of each other. */
  airPass?: { approach: number; gap: number; side: number; pace: number; touched: boolean };
}

/** Peak lateral pace (m/s) during a lane change. */
export const LANE_CHANGE_RATE = 3.2;
const FOLLOW = { room: 2.2, headway: 0.72, reach: 115, brake: 32, accelerate: 12, side: 0.28 } as const;
const MERGE = { room: 5.5, horizon: 0.6, maxYaw: 0.15 } as const;

/**
 * R357: wagons on the road. A traffic car sees one in its lane this far ahead (m, plus 1.7 s at its speed), keeps
 * this much room from it (m), and is never put on the road within `spawn` m of one in its lane.
 */
export const WAGON_AVOID = { ahead: 18, room: 0.7, spawn: 30 } as const;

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

/** Pick a lane with room for the whole vehicle. If all are blocked, advance beyond the nearest obstruction. */
function placeTraffic(traffic: TrafficState, car: TrafficCar, lanes: readonly number[], placed: number): void {
  const preferred = car.lane;
  const width = trafficHalfWidth(car);
  let distance = car.distance;
  for (;;) {
    let next = Infinity;
    for (const lane of [preferred, ...lanes.filter(candidate => candidate !== preferred)]) {
      const lateral = LANES[lane];
      const wagon = obstacleBetween(distance - WAGON_AVOID.spawn - car.length / 2, distance + WAGON_AVOID.spawn + car.length / 2, lateral, width);
      let clearAt = wagon ? wagon.end + WAGON_AVOID.spawn + car.length / 2 + 0.1 : distance;
      for (let i = 0; i < placed; i++) {
        const other = traffic.cars[i];
        if (other === car || Math.abs(other.lateral - lateral) >= width + trafficHalfWidth(other) + FOLLOW.side) continue;
        const room = (car.length + other.length) / 2 + FOLLOW.room + 6;
        if (Math.abs(other.distance - distance) < room) clearAt = Math.max(clearAt, other.distance + room + 0.1);
      }
      if (clearAt === distance) {
        car.lane = lane;
        car.distance = car.previousDistance = distance;
        car.lateral = car.previousLateral = lateral;
        return;
      }
      next = Math.min(next, clearAt);
    }
    distance = next;
  }
}

function resetDriver(car: TrafficCar, seed: number): void {
  car.wreck = null;
  car.airPass = undefined;
  car.swerving = false;
  car.change = undefined;
  car.steerYaw = car.previousSteerYaw = car.lateralSpeed = 0;
  car.changeWait = car.index % 3 === 1 ? 5 + ((seed + car.index * 7) % 13) : Infinity;
  if (car.cruise !== undefined) {
    car.speed = car.cruise;
    car.cruise = undefined;
  }
}

function buildCars(config: TrafficConfig): TrafficCar[] {
  return Array.from({ length: config.count }, (_, index) => {
    const car = trafficModelAt(index);
    return { index, carId: car.id, length: car.length, width: car.width, height: car.height, distance: 0, previousDistance: 0, lateral: 0, previousLateral: 0, speed: 100, direction: directionFor(config, index), lane: 0, previousDelta: 1, passed: false, wreck: null };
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
    vehicle.distance = startDistance + 265 + index * config.spacing + random(traffic) * 18;
    vehicle.cruise = undefined;
    vehicle.speed = speedFor(traffic, vehicle.direction);
    vehicle.passed = false;
    vehicle.respawned = false;
    resetDriver(vehicle, traffic.rng);
    placeTraffic(traffic, vehicle, lanes, index);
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

const AIR_SCRAPE_GAP = 1.25;
const sideReach = (halfWidth: number, length: number, yaw: number) =>
  halfWidth * Math.abs(Math.cos(yaw)) + length * 0.5 * Math.abs(Math.sin(yaw));

/** A pass is complete once the tail clears the other car. Keep the closest gap and suppress any pass with contact. */
export function stepAirScrapes(
  traffic: TrafficState, state: GameState, before: { distance: number; lateral: number },
  playerHalfWidth: number, touched: ReadonlySet<number>, events: GameEvent[], active = true,
): void {
  const enabled = active && state.status === 'running' && Math.abs(state.distance - before.distance) < 10;
  for (const car of traffic.cars) {
    if (!enabled || car.respawned || car.wreck) { car.airPass = undefined; continue; }
    const previous = car.previousDistance - before.distance;
    const delta = car.distance - state.distance;
    const reach = (state.car.length + car.length) * 0.5;
    const alongside = Math.min(previous, delta) <= reach && Math.max(previous, delta) >= -reach;
    const hit = touched.has(car.index);
    if (!car.airPass && !alongside && !hit) continue;
    const pass = car.airPass ??= { approach: Math.sign(previous || -delta), gap: Infinity, side: 0, pace: 0, touched: false };
    pass.touched ||= hit;
    if (alongside && !pass.touched) {
      // Clip the lateral sweep to the time when the bumpers overlap, even if the entire pass fits in one tick.
      const motion = delta - previous;
      const edge = Math.sign(motion) * reach;
      const enter = motion ? Math.max(0, (-edge - previous) / motion) : 0;
      const leave = motion ? Math.min(1, (edge - previous) / motion) : 1;
      const start = (car.previousLateral ?? car.lateral) - before.lateral;
      const across = car.lateral - state.lateral - start;
      const closest = across ? Math.max(enter, Math.min(leave, -start / across)) : enter;
      const offset = start + across * closest;
      const gap = Math.abs(offset) - sideReach(playerHalfWidth, state.car.length, state.yawOffset)
        - sideReach(trafficHalfWidth(car), car.length, car.steerYaw ?? 0);
      if (gap < pass.gap) {
        pass.gap = gap;
        pass.side = Math.sign(offset);
      }
      pass.pace = Math.max(pass.pace, Math.abs(state.speed / 3.6 - trafficVelocity(car)));
    }
    if (Math.abs(delta) <= reach || hit) continue;
    car.airPass = undefined;
    if (Math.sign(delta) === pass.approach || pass.touched || pass.gap > AIR_SCRAPE_GAP || !pass.side) continue;
    const closeness = 1 - Math.max(0, pass.gap) / AIR_SCRAPE_GAP;
    const severity = (0.4 + 0.6 * closeness) * Math.min(1, 0.4 + pass.pace / 82);
    events.push({ type: 'air-scrape', severity, other: car.index, contact: { right: pass.side, forward: 0 } });
  }
}

/**
 * Advance traffic by one fixed step and resolve contacts with the player.
 * Must be called after the player has been stepped for the same tick.
 */
export function stepTraffic(traffic: TrafficState, state: GameState, dt: number, geometricCollisions = true, span?: TrafficSpan, drivers?: readonly GameState[]): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== 'running') return events;
  const wide = span && span.ahead - span.behind <= TRAFFIC_SPAN_MAX;
  const behind = wide ? Math.min(span.behind, state.distance) : state.distance;
  const ahead = wide ? Math.max(span.ahead, state.distance) : state.distance;
  let furthest = ahead + 820;
  const playerLength = state.car.length;
  const crashes: WreckEvent[] = [];
  for (const vehicle of traffic.cars) {
    vehicle.respawned = false;
    vehicle.previousDistance = vehicle.distance;
    vehicle.previousLateral = vehicle.lateral;
    vehicle.previousSteerYaw = vehicle.steerYaw ?? 0;
  }
  // Read the same start-of-step positions for all followers, regardless of their order in the fleet.
  for (const vehicle of traffic.cars) {
    if (vehicle.wreck) {
      vehicle.change = undefined;
      vehicle.swerving = false;
      vehicle.steerYaw = vehicle.lateralSpeed = 0;
      crashes.length = 0;
      const lane = LANES[vehicle.lane];
      const route = vehicle.wreck.mode === 'nudge' ? nudgeRoute(traffic, vehicle, dt, state, drivers) : undefined;
      stepWreck(vehicle, dt, lane, TRAFFIC_RAIL_FACE, crashes, route);
      for (const crash of crashes) events.push({ type: `wreck-${crash.kind}`, other: vehicle.index, severity: crash.severity, value: vehicle.distance - state.distance });
    } else driveTraffic(traffic, vehicle, state, dt, drivers);
  }
  if (traffic.cars.some(car => car.wreck)) {
    const hits: { index: number; severity: number }[] = [];
    chainWrecks(traffic.cars, hits, TRAFFIC_RAIL_FACE);
    for (const hit of hits) events.push({ type: 'wreck-hit', other: hit.index, severity: hit.severity, value: traffic.cars[hit.index].distance - state.distance });
  }
  for (const vehicle of traffic.cars) furthest = Math.max(furthest, vehicle.distance);
  for (const vehicle of traffic.cars) {
    if (vehicle.distance < behind - 75) {
      vehicle.distance = furthest + (42 + random(traffic) * 30) / (content.traffic.frequency ?? 1);
      const lanes = lanesFor(traffic.config, vehicle.direction);
      const position = Math.max(0, lanes.indexOf(vehicle.lane));
      vehicle.lane = lanes[(position + 1 + vehicle.index % 2) % lanes.length];
      resetDriver(vehicle, traffic.rng);
      placeTraffic(traffic, vehicle, lanes, traffic.cars.length);
      furthest = Math.max(furthest, vehicle.distance);
      vehicle.passed = false;
      vehicle.previousDelta = vehicle.distance - state.distance;
      vehicle.respawned = true;
    }
    const delta = vehicle.distance - state.distance;
    const lateralGap = Math.abs(vehicle.lateral - state.lateral);
    const reach = (playerLength + vehicle.length) * 0.48;
    const driftWidth = Math.sin(Math.abs(state.slip)) * 1.05;
    const halfWidth = trafficHalfWidth(vehicle);
    const lateralReach = 0.84 + halfWidth + driftWidth;
    const crossed = vehicle.previousDelta > reach && delta < -reach;
    // The physics model gets contacts from the solver; the legacy model uses this road-space overlap test.
    if (geometricCollisions && contactsOn(vehicle) && (Math.abs(delta) < reach || crossed) && lateralGap < lateralReach) {
      const hit = collide(state, 'traffic');
      for (const event of hit) events.push({ ...event, other: vehicle.index });
      // R338: the car hit takes the blow (the legacy model has no contact normal: from the centres in road space).
      if (hit.length) {
        const across = vehicle.lateral - state.lateral;
        const along = Math.abs(delta) < reach ? delta : Math.sign(vehicle.previousDelta) * reach;
        const length = Math.hypot(along, across) || 1;
        kickFromImpact(vehicle, {
          relAlong: hit[0].speed! / 3.6 - trafficVelocity(vehicle), relAcross: 0, nAlong: along / length, nAcross: across / length,
          atAlong: Math.max(-vehicle.length / 2, Math.min(vehicle.length / 2, -along / 2)), atAcross: Math.max(-halfWidth, Math.min(halfWidth, -across / 2)),
        });
      }
    }
    if (!vehicle.passed && vehicle.previousDelta > 0 && delta <= 0) {
      vehicle.passed = true;
      // Only cars going the player's way count as overtaken; oncoming cars still give near misses.
      if (vehicle.direction > 0 && state.collisionCooldown <= 0) state.carsPassed += 1;
      if (lateralGap >= lateralReach && lateralGap < 2.52 + halfWidth) events.push(...registerNearMiss(state));
    }
    vehicle.previousDelta = delta;
  }
  return events;
}

/** Does a car occupy this part of the road, including the lane it has committed to entering? */
function usesCorridor(car: TrafficCar, from: number, to: number, room: number): boolean {
  const origin = car.change?.from ?? car.previousLateral ?? car.lateral;
  const target = car.change ? LANES[car.lane] : car.lateral;
  return Math.min(origin, target) < Math.max(from, to) + room && Math.max(origin, target) > Math.min(from, to) - room;
}

/** The nose turns into the manoeuvre, then straightens out as the lateral speed drops to zero. */
function advanceLane(car: TrafficCar, dt: number): void {
  const change = car.change;
  if (!change) return;
  change.elapsed = Math.min(change.duration, change.elapsed + dt);
  const t = change.elapsed / change.duration;
  const blend = t * t * (3 - 2 * t);
  car.lateral = change.from + (LANES[car.lane] - change.from) * blend;
  car.lateralSpeed = (car.lateral - (car.previousLateral ?? car.lateral)) / dt;
  car.steerYaw = Math.atan2(-car.direction * car.lateralSpeed, Math.max(8, car.speed / 3.6));
  car.steerYaw = Math.max(-MERGE.maxYaw, Math.min(MERGE.maxYaw, car.steerYaw));
  if (t === 1) {
    car.change = undefined;
    car.swerving = false;
    car.steerYaw = car.lateralSpeed = 0;
  }
}

/** Keep longitudinal space while both lanes are occupied by a change, and behind wide or rotated wrecks. */
function leaderAhead(cars: readonly TrafficCar[], car: TrafficCar, to = car.change ? LANES[car.lane] : car.lateral) {
  const from = car.change?.from ?? car.lateral;
  let leader: TrafficCar | null = null;
  let gap = Infinity;
  for (const other of cars) {
    const delta = (other.previousDistance - car.previousDistance) * car.direction;
    if (delta <= 0 || delta > FOLLOW.reach || (other.wreck?.height ?? 0) >= WRECK.airborne) continue;
    const turn = other.wreck ? Math.abs(Math.sin(other.wreck.yaw)) : other.change ? MERGE.maxYaw : 0;
    const width = trafficHalfWidth(car) + trafficHalfWidth(other)
      + turn * other.length / 2 + (car.change ? MERGE.maxYaw * car.length / 2 : 0) + FOLLOW.side;
    if (!usesCorridor(other, from, to, width)) continue;
    const clearance = delta - (car.length + other.length) / 2 - (car.change || turn > 0 ? 0.3 : 0);
    if (clearance < gap) { gap = clearance; leader = other; }
  }
  return { leader, gap };
}

function followingLimits(car: TrafficCar, dt: number, gap: number, pace: number, wagon: RoadObstacle | null) {
  const wagonGap = wagon ? (car.direction > 0 ? wagon.start - car.distance : car.distance - wagon.end) - car.length / 2 : Infinity;
  // Clear the previous rear bumper even if the leader stops in the same step. Reserve a step for oncoming wrecks.
  const available = Math.min(gap + Math.min(0, pace) * dt, wagonGap);
  const speedLimit = Math.max(0, available - FOLLOW.room) / dt;
  const followSpeed = Math.max(0, pace + (gap - FOLLOW.room - Math.max(0, pace) * FOLLOW.headway) * 0.9);
  const obstacleSpeed = Math.sqrt(2 * 7 * Math.max(0, wagonGap - FOLLOW.room));
  return { speedLimit, targetSpeed: Math.min((car.cruise ?? car.speed) / 3.6, followSpeed, obstacleSpeed, speedLimit) };
}

function nudgeRoute(traffic: TrafficState, car: TrafficCar, dt: number, player: GameState, drivers?: readonly GameState[]): NudgeRoute {
  const lane = LANES[car.lane];
  const returning = Math.abs(car.lateral - lane) >= 0.05;
  const lateral = !returning || laneClear(traffic, car, car.lane, 1.2, player, drivers, car.lateral) ? lane : car.lateral;
  const { leader, gap } = leaderAhead(traffic.cars, car, lateral);
  const reach = WAGON_AVOID.ahead + Math.abs(trafficVelocity(car)) * 1.7 + car.length / 2;
  const wagon = ROAD_OBSTACLES.length
    ? obstacleBetween(car.distance, car.distance + car.direction * reach, car.lateral, trafficHalfWidth(car), WAGON_AVOID.room)
    : null;
  return { lateral, ...followingLimits(car, dt, gap, leader ? trafficVelocity(leader) * car.direction : 0, wagon) };
}

function driveTraffic(traffic: TrafficState, car: TrafficCar, player: GameState, dt: number, drivers?: readonly GameState[]): void {
  const natural = car.cruise ?? car.speed;
  const velocity = car.speed / 3.6;
  const reach = WAGON_AVOID.ahead + velocity * 1.7 + car.length / 2;
  const wagon = ROAD_OBSTACLES.length
    ? obstacleBetween(car.distance, car.distance + car.direction * reach, car.lateral, trafficHalfWidth(car), WAGON_AVOID.room)
    : null;
  const { leader, gap } = leaderAhead(traffic.cars, car);
  const pace = leader ? trafficVelocity(leader) * car.direction : 0;
  const closing = natural / 3.6 - pace;
  const emergency = !!wagon || (leader?.wreck?.mode === 'wreck' && gap < 14 + closing * 1.7);
  car.changeWait = (car.changeWait ?? Infinity) - dt;
  if (!car.change && (emergency || (car.changeWait <= 0 && velocity > 11))) {
    if (beginLaneChange(traffic, car, player, drivers)) {
      if (Number.isFinite(car.changeWait)) car.changeWait = 12 + random(traffic) * 14;
    } else if (car.changeWait <= 0) car.changeWait = 2.5;
  }

  const { speedLimit, targetSpeed } = followingLimits(car, dt, gap, pace, wagon);
  const target = targetSpeed * 3.6;
  car.speed = Math.min(speedLimit * 3.6, target < car.speed ? Math.max(target, car.speed - FOLLOW.brake * dt) : Math.min(target, car.speed + FOLLOW.accelerate * dt));
  car.cruise = car.speed < natural ? natural : undefined;
  car.distance += car.direction * car.speed / 3.6 * dt;
  advanceLane(car, dt);
}

function beginLaneChange(traffic: TrafficState, car: TrafficCar, player: GameState, drivers?: readonly GameState[]): boolean {
  const lanes = lanesFor(traffic.config, car.direction);
  const side = car.index % 2 ? 1 : -1;
  for (const lane of [car.lane + side, car.lane - side]) {
    if (!lanes.includes(lane)) continue;
    const duration = Math.max(1.7, Math.abs(LANES[lane] - car.lateral) * 1.5 / LANE_CHANGE_RATE);
    if (!laneClear(traffic, car, lane, duration + MERGE.horizon, player, drivers)) continue;
    car.change = { from: car.lateral, elapsed: 0, duration };
    car.lane = lane;
    car.swerving = true;
    return true;
  }
  return false;
}

/** Check both ends of the projected gap, including someone approaching quickly from behind. */
function gapCloses(delta: number, relativeSpeed: number, horizon: number, room: number): boolean {
  const end = delta + relativeSpeed * horizon;
  return Math.min(delta, end) < room && Math.max(delta, end) > -room;
}

function laneClear(traffic: TrafficState, car: TrafficCar, lane: number, horizon: number, player: GameState, drivers?: readonly GameState[], from = LANES[lane]): boolean {
  const centre = (from + LANES[lane]) / 2;
  const width = trafficHalfWidth(car) + car.length / 2 * MERGE.maxYaw + Math.abs(from - centre);
  const speed = trafficVelocity(car);
  if (ROAD_OBSTACLES.length && obstacleBetween(car.distance, car.distance + speed * horizon + car.direction * (car.length / 2 + WAGON_AVOID.ahead), centre, width, WAGON_AVOID.room)) return false;
  for (const other of traffic.cars) {
    if (other === car) continue;
    const delta = other.previousDistance - car.previousDistance;
    if (!usesCorridor(other, centre, centre, width + trafficHalfWidth(other) + FOLLOW.side)) continue;
    const otherSpeed = delta * car.direction < 0 && !other.wreck ? other.direction * (other.cruise ?? other.speed) / 3.6 : trafficVelocity(other);
    if (gapCloses(delta, otherSpeed - speed, horizon, MERGE.room + (car.length + other.length) / 2)) return false;
  }
  return driverClear(player, car, centre, width, speed, horizon)
    && !drivers?.some(driver => driver !== player && !driverClear(driver, car, centre, width, speed, horizon));
}

function driverClear(driver: GameState, car: TrafficCar, centre: number, width: number, speed: number, horizon: number): boolean {
  const across = driver.lateral - centre;
  const lateralReach = width + 1.15 + Math.abs(Math.sin(driver.slip)) * driver.car.length / 2;
  // Only project the driver's lateral velocity for a short interval, especially while drifting.
  if (!gapCloses(across, driver.lateralVelocity, 0.55, lateralReach)) return true;
  const delta = driver.distance - car.distance;
  return !gapCloses(delta, driver.speed / 3.6 - speed, horizon, MERGE.room + (car.length + driver.car.length) / 2);
}
