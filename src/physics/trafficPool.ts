/**
 * R295: Object Pooling + Traffic Bubble for the traffic's physical side.
 *
 * The traffic has always been two things. The logical cars (`TrafficCar`, src/traffic.ts): who they are (model,
 * paint by index), where (distance along the course, lane), how fast and which way, whether the player passed them;
 * a deterministic treadmill that recycles the cars left behind to the front. And one physical entity per car: a
 * kinematic Rapier body with its collider, so the player's car can hit it. Every one of those bodies lived in the
 * world for the whole race, moved every physics step, even a kilometre away where nothing can touch it (on the
 * expert course: 36 bodies, most of the physics step's cost).
 *
 * Here the physical entities are a pool, and a bubble around the driven cars (the player; in a duel, the rival too)
 * says which logical cars need one:
 * - Pool: entities made at the race's set-up, under the loading screen (`initialCapacity`), parked out of the way
 *   and disabled when free, each representing many cars over a race, kept across restarts and course changes (a
 *   new circuit builds a new world, and a new pool with it). Lifecycle:
 *   available → reserved (bound to a car, placed on it, no contacts yet) → active (contacts on, after one physics
 *   step moving with its car, so it meets the player with the car's real velocity) → releasing (unbound, disabled,
 *   parked, cleared) → available. Run dry, it grows by `expansionSize` (counted and logged), never by dropping a car
 *   that needs an entity.
 * - Bubble: distance along the course (not straight-line distance: the loops of a circuit pass close to roads that
 *   are kilometres away along it), measured from each driven car:
 *   - active zone: from `rearRetention` m behind to `activationDistance` m ahead, each edge pushed out by the speed
 *     at which this car and the driver close on each other (plus room to accelerate) over `leadTime` s;
 *   - preparation zone: on from there to `preparationDistance` (pushed out the same way): the entity is bound well
 *     before the car can be reached;
 *   - retention zone: `deactivationMargin` m past either edge, where a car that has an entity keeps it (hysteresis:
 *     no car is bound and freed over and over at one edge);
 *   - inactive zone: beyond; the car is logical only. A car keeps its entity, whatever the distance, for `hitHold` s
 *     after a contact and while it is touching anything.
 *   The bubble is judged every `managementInterval` physics steps; the active entities follow their cars every step.
 *
 * Nothing the player sees or feels depends on the pool: the logical cars still advance every step, all of them
 * (positions, lanes, near misses, overtakes, slipstream, the rival's AI, the sounds all read them); the renderer
 * draws every logical car in view from them (its instanced batches were already a per-frame pool of slots, R293); a
 * car can only be touched inside the active zone, which starts tens of metres before any contact is possible even at
 * the top closing speed. The pool only decides which logical cars have a body in the physics world.
 *
 * Pure (no Rapier, no DOM): the world's side (making, placing and parking bodies) comes in through `TrafficPoolHost`.
 */
import type { TrafficCar, TrafficState } from '../traffic';
import { trafficVelocity } from '../wreck';

/** Every setting of the traffic pool and bubble (distances in m along the course, times in s). */
export const TRAFFIC_POOL = {
  /** Off: one body per logical car for the whole race, as before R295 (for comparison; read when a step runs). */
  enabled: true,
  /**
   * Entities made at the race's set-up: the most cars the bubble held at once over every situation of
   * development/perf/traffic.ts (14 with one car flat out or wrong way on the expert course, 16 in a duel), plus room;
   * never more than the course has cars (12 on the easiest), and none at all on a road without traffic.
   */
  initialCapacity: 20,
  /** Entities added when every one is taken (a rare, logged event: see `TrafficPoolStats.expansions`). */
  expansionSize: 4,
  /** Fixed part of the preparation zone ahead of a driven car. */
  preparationDistance: 80,
  /** Fixed part of the active zone ahead (the longest car pair is under 10 m: contact needs a gap under 5 m). */
  activationDistance: 40,
  /** Fixed part of the zone behind (a car coming up from behind, the player stopped or slowing). */
  rearRetention: 40,
  /** Extra distance past an edge before a car with an entity is released (hysteresis). */
  deactivationMargin: 30,
  /** Physics steps between two passes of the bubble (6 at 120 Hz: 20 times a second). */
  managementInterval: 6,
  /** Closing speed is projected this far ahead (s), well past one management interval. */
  leadTime: 1.5,
  /** Room for the driver to speed up within `leadTime` (m/s added to the closing speed). */
  accelerationAllowance: 15,
  /** Push the zones out by the closing speed (off: the fixed distances plus the top closing speed, always). */
  dynamicDistance: true,
  /** Closing speed used when it is unknown (the first pass after a reset) or `dynamicDistance` is off (m/s). */
  topClosingSpeed: 145,
  /** An entity stays with its car this long after a contact. */
  hitHold: 2.5,
  /** The debug panel's strip of zones (`?debug` only; never in the game players get). */
  debugVisualization: true,
  /** Expansions kept in the log. */
  logSize: 16,
};

export type TrafficPoolConfig = typeof TRAFFIC_POOL;
export type EntityState = 'available' | 'reserved' | 'active' | 'releasing';
export type TrafficZone = 'active' | 'preparation' | 'retention' | 'inactive';

/** One physical entity: a body of the world's side (`T`), bound to at most one logical car. */
export interface TrafficEntity<T = unknown> {
  id: number;
  handle: T;
  state: EntityState;
  car: TrafficCar | null;
  /** Pool time (s) of the last contact, -Infinity when none since it was bound. */
  lastHit: number;
  /** Cars represented so far. */
  uses: number;
}

/** The world's side of the pool (src/physics/vehicle.ts implements it with Rapier). */
export interface TrafficPoolHost<T> {
  /** A new entity, parked and disabled. */
  create(): T;
  /** Bind to `car`: shape, pose (a teleport onto the car), enabled, contacts still off. */
  bind(handle: T, car: TrafficCar): void;
  /** Contacts on (the entity has moved one step with its car). */
  activate(handle: T): void;
  /** Follow the car this step (a teleport when it was recycled to the front). */
  follow(handle: T, car: TrafficCar): void;
  /** Unbind: contacts off, disabled, parked, transient state cleared. */
  release(handle: T): void;
  /** Touching something right now (a contact in progress). */
  touching(handle: T): boolean;
  /** Free for good (the world goes away). */
  destroy?(handle: T): void;
}

/** A driven car the bubble follows: distance along the course and speed (km/h). */
export interface BubbleDriver { distance: number; speed: number }

export interface TrafficPoolStats {
  enabled: boolean;
  logical: number;
  /** Entities bound to a car (reserved or active). */
  active: number;
  reserved: number;
  available: number;
  capacity: number;
  expansions: number;
  peakActive: number;
  /** Entities bound to a new car (each one a reuse once it has been bound before). */
  bindings: number;
  recycled: number;
  releases: number;
  zones: Record<TrafficZone, number>;
  /** Mean time (ms) of the logical traffic update and of the bubble pass, over the last second of steps. */
  updateMs: number;
  managementMs: number;
  /** Expansions so far: pool time (s) and the capacity before and after. */
  log: { time: number; from: number; to: number }[];
}

/** A car's zone for one driver; `held` (the car has an entity) turns the margin past the edges into retention. */
export function zoneFor(car: TrafficCar, driver: BubbleDriver, courseSpeed: number | null, held: boolean, config: TrafficPoolConfig = TRAFFIC_POOL): TrafficZone {
  const delta = car.distance - driver.distance;
  const carSpeed = trafficVelocity(car);
  // How fast the gap closes (m/s): the driver catching a car ahead, or a car catching the driver from behind.
  let closing = config.topClosingSpeed;
  if (config.dynamicDistance && courseSpeed !== null) closing = Math.max(0, delta >= 0 ? courseSpeed - carSpeed : carSpeed - courseSpeed) + config.accelerationAllowance;
  const reach = closing * config.leadTime;
  const ahead = config.activationDistance + reach;
  const prepare = Math.max(ahead, config.preparationDistance + reach);
  const behind = config.rearRetention + reach;
  if (delta > -behind && delta < ahead) return 'active';
  if (delta >= ahead && delta < prepare) return 'preparation';
  if (held && delta > -behind - config.deactivationMargin && delta < prepare + config.deactivationMargin) return 'retention';
  return 'inactive';
}

const RANK: Record<TrafficZone, number> = { active: 3, preparation: 2, retention: 1, inactive: 0 };

export interface TrafficPool<T> {
  readonly entities: TrafficEntity<T>[];
  /** Entity of a logical car (by index), if it has one. */
  entityOf(car: TrafficCar): TrafficEntity<T> | undefined;
  /**
   * One physics step, after the logical traffic moved: promotes the entities placed last step, judges the bubble
   * every `managementInterval` steps (or at once when `force`), then moves every bound entity with its car.
   */
  step(traffic: TrafficState, drivers: readonly BubbleDriver[], dt: number, force?: boolean): void;
  /** A contact with this entity now (keeps it bound for `hitHold`). */
  hit(entity: TrafficEntity<T>): void;
  /** Release every entity (a new race, a teleport of the cars, another course's car list). */
  releaseAll(): void;
  /** The zone of each logical car at the last pass (by car index). */
  zones(): readonly TrafficZone[];
  stats(logical: number): TrafficPoolStats;
  /** Timing of the logical traffic update, for the stats. */
  noteUpdate(ms: number): void;
  noteManagement(ms: number): void;
  dispose(): void;
}

/** `initial`: entities made now (default `initialCapacity`); a course with more cars sizes the pool up at its set-up. */
export function createTrafficPool<T>(host: TrafficPoolHost<T>, config: TrafficPoolConfig = TRAFFIC_POOL, initial = config.initialCapacity): TrafficPool<T> {
  const entities: TrafficEntity<T>[] = [];
  const byCar = new Map<TrafficCar, TrafficEntity<T>>();
  const free: TrafficEntity<T>[] = [];
  let time = 0;
  let stepCount = 0;
  let expansions = 0;
  let peakActive = 0;
  let bindings = 0;
  let recycled = 0;
  let releases = 0;
  let cars: TrafficCar[] = [];
  let lastZones: TrafficZone[] = [];
  const log: { time: number; from: number; to: number }[] = [];
  /** Driver distances at the last pass, for their speed along the course (null: unknown, after a reset). */
  let lastDrivers: number[] | null = null;
  let lastPassTime = 0;
  const timings = { update: [] as number[], management: [] as number[] };

  function grow(count: number): void {
    for (let i = 0; i < count; i++) {
      const entity: TrafficEntity<T> = { id: entities.length, handle: host.create(), state: 'available', car: null, lastHit: -Infinity, uses: 0 };
      entities.push(entity);
      free.push(entity);
    }
  }
  grow(initial);

  function acquire(car: TrafficCar): TrafficEntity<T> {
    if (!free.length) {
      const from = entities.length;
      grow(config.expansionSize);
      expansions++;
      log.push({ time: +time.toFixed(2), from, to: entities.length });
      if (log.length > config.logSize) log.shift();
    }
    const entity = free.pop()!;
    entity.state = 'reserved';
    entity.car = car;
    entity.lastHit = -Infinity;
    if (entity.uses > 0) recycled++;
    entity.uses++;
    bindings++;
    host.bind(entity.handle, car);
    byCar.set(car, entity);
    return entity;
  }

  function release(entity: TrafficEntity<T>): void {
    entity.state = 'releasing';
    if (entity.car) byCar.delete(entity.car);
    entity.car = null;
    entity.lastHit = -Infinity;
    host.release(entity.handle);
    entity.state = 'available';
    free.push(entity);
    releases++;
  }

  function releaseAll(): void {
    for (const entity of entities) if (entity.state !== 'available') release(entity);
    lastDrivers = null;
    stepCount = 0;
  }

  function manage(traffic: TrafficState, drivers: readonly BubbleDriver[]): void {
    const elapsed = time - lastPassTime;
    const speeds = drivers.map((driver, index) => (lastDrivers && lastDrivers.length === drivers.length && elapsed > 0 ? (driver.distance - lastDrivers[index]) / elapsed : null));
    lastDrivers = drivers.map(driver => driver.distance);
    lastPassTime = time;
    const zones: TrafficZone[] = [];
    const wanted: { car: TrafficCar; rank: number; gap: number }[] = [];
    for (const car of traffic.cars) {
      const entity = byCar.get(car);
      const held = !!entity;
      let zone: TrafficZone = 'inactive';
      let gap = Infinity;
      for (let i = 0; i < drivers.length; i++) {
        const candidate = zoneFor(car, drivers[i], speeds[i], held, config);
        if (RANK[candidate] > RANK[zone]) zone = candidate;
        gap = Math.min(gap, Math.abs(car.distance - drivers[i].distance));
      }
      zones[car.index] = zone;
      if (entity) {
        // Released only when every condition holds: out of the bubble (past the retention margin), no contact now
        // or in the last `hitHold` seconds.
        if (zone === 'inactive' && time - entity.lastHit >= config.hitHold && !host.touching(entity.handle)) release(entity);
      } else if (zone !== 'inactive') wanted.push({ car, rank: RANK[zone], gap });
    }
    // The cars that matter most first (active zone, then the closest): with the pool dry they still get one (it grows).
    wanted.sort((a, b) => b.rank - a.rank || a.gap - b.gap);
    for (const { car } of wanted) acquire(car);
    lastZones = zones;
  }

  return {
    entities,
    entityOf: car => byCar.get(car),
    step(traffic, drivers, dt, force = false) {
      time += dt;
      // Another course's car list: the old cars are gone, their entities come back first.
      if (traffic.cars !== cars) {
        if (cars.length) releaseAll();
        cars = traffic.cars;
        force = true;
        // Sized for this course at its set-up (not a run-dry expansion): up to `initialCapacity`, never past its cars.
        const want = Math.min(config.initialCapacity, cars.length);
        if (entities.length < want) grow(want - entities.length);
      }
      for (const entity of entities) {
        if (entity.state === 'reserved') { host.activate(entity.handle); entity.state = 'active'; }
      }
      if (force || stepCount % config.managementInterval === 0) manage(traffic, drivers);
      stepCount++;
      let bound = 0;
      for (const entity of entities) {
        if (!entity.car) continue;
        bound++;
        if (entity.state === 'active') host.follow(entity.handle, entity.car);
      }
      peakActive = Math.max(peakActive, bound);
    },
    hit(entity) { entity.lastHit = time; },
    releaseAll,
    zones: () => lastZones,
    stats(logical) {
      const zones: Record<TrafficZone, number> = { active: 0, preparation: 0, retention: 0, inactive: 0 };
      for (const zone of lastZones) if (zone) zones[zone]++;
      const mean = (values: number[]) => (values.length ? +(values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(4) : 0);
      return {
        enabled: true, logical,
        active: entities.filter(entity => entity.car).length,
        reserved: entities.filter(entity => entity.state === 'reserved').length,
        available: free.length, capacity: entities.length, expansions, peakActive, bindings, recycled, releases, zones,
        updateMs: mean(timings.update), managementMs: mean(timings.management), log: [...log],
      };
    },
    noteUpdate(ms) { timings.update.push(ms); if (timings.update.length > 120) timings.update.shift(); },
    noteManagement(ms) { timings.management.push(ms); if (timings.management.length > 120) timings.management.shift(); },
    dispose() {
      for (const entity of entities) host.destroy?.(entity.handle);
      entities.length = 0;
      free.length = 0;
      byCar.clear();
    },
  };
}
