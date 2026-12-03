/**
 * Seeded traffic, advanced inside the fixed simulation step (never with frame time),
 * so collisions, near-misses and replays are deterministic and rendering can interpolate.
 *
 * The course sets the traffic: how many cars, how fast, and whether the road is one-way or two-way
 * (oncoming cars in the left lanes, driving toward the player).
 */
import { TRAFFIC_CARS, collide, registerNearMiss, type GameEvent, type GameState } from './game';
import { DEFAULT_COURSE, type TrafficConfig } from './courses';

/** Right-positive lane centres in metres: four lanes on the coast road; live binding (see `setLanes`). */
export const COAST_LANES: readonly number[] = [-6.15, -2.05, 2.05, 6.15];
export let LANES: readonly number[] = COAST_LANES;

/** Lane centres of the selected circuit (called by `selectCircuit`). */
export function setLanes(lanes: readonly number[]): void { LANES = lanes; }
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
  if (LANES.length === 4) return [...config.oncomingLanes];
  return config.oncomingLanes.length ? Array.from({ length: Math.floor(LANES.length / 2) }, (_, index) => index) : [];
}

/** Deterministic, evenly spread choice of the oncoming cars (golden-ratio sequence). */
function directionFor(config: TrafficConfig, index: number): 1 | -1 {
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
    return { index, carId: car.id, length: car.length, distance: 0, previousDistance: 0, lateral: 0, speed: 100, direction: directionFor(config, index), lane: 0, previousDelta: 1, passed: false };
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
    vehicle.lane = lanes[(index * 3 + Math.floor(random(traffic) * 2)) % lanes.length];
    vehicle.lateral = LANES[vehicle.lane];
    vehicle.distance = startDistance + 265 + index * config.spacing + random(traffic) * 18;
    vehicle.previousDistance = vehicle.distance;
    vehicle.speed = speedFor(traffic, vehicle.direction);
    vehicle.previousDelta = vehicle.distance;
    vehicle.passed = false;
    vehicle.respawned = false;
  });
}

/**
 * Advance traffic by one fixed step and resolve contacts with the player.
 * Must be called after the player has been stepped for the same tick.
 */
export function stepTraffic(traffic: TrafficState, state: GameState, dt: number, geometricCollisions = true): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.status !== 'running') return events;
  let furthest = state.distance + 820;
  for (const vehicle of traffic.cars) furthest = Math.max(furthest, vehicle.distance);
  const playerLength = state.car.length;
  for (const vehicle of traffic.cars) {
    vehicle.respawned = false;
    vehicle.previousDistance = vehicle.distance;
    vehicle.distance += vehicle.direction * vehicle.speed / 3.6 * dt;
    if (vehicle.distance < state.distance - 75) {
      vehicle.distance = furthest + 42 + random(traffic) * 30;
      vehicle.previousDistance = vehicle.distance;
      furthest = vehicle.distance;
      const lanes = lanesFor(traffic.config, vehicle.direction);
      const position = Math.max(0, lanes.indexOf(vehicle.lane));
      vehicle.lane = lanes[(position + 1 + vehicle.index % 2) % lanes.length];
      vehicle.lateral = LANES[vehicle.lane];
      vehicle.passed = false;
      vehicle.previousDelta = vehicle.distance - state.distance;
      vehicle.respawned = true;
    }
    const delta = vehicle.distance - state.distance;
    const lateralGap = Math.abs(vehicle.lateral - state.lateral);
    const reach = (playerLength + vehicle.length) * 0.48;
    const driftWidth = Math.sin(Math.abs(state.slip)) * 1.05;
    const crossed = vehicle.previousDelta > reach && delta < -reach;
    // The physics model gets contacts from the solver; the legacy model uses this road-space overlap test.
    if (geometricCollisions && (Math.abs(delta) < reach || crossed) && lateralGap < 1.82 + driftWidth) events.push(...collide(state, 'traffic'));
    if (!vehicle.passed && vehicle.previousDelta > 0 && delta <= 0) {
      vehicle.passed = true;
      // Only cars going the player's way count as overtaken; oncoming cars still give near misses.
      if (vehicle.direction > 0 && state.collisionCooldown <= 0) state.carsPassed += 1;
      if (lateralGap >= 1.82 + driftWidth && lateralGap < 3.5) events.push(...registerNearMiss(state));
    }
    vehicle.previousDelta = delta;
  }
  return events;
}
