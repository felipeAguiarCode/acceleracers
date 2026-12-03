/**
 * Rapier vehicle model. The world is planar (gravity 0): the player is a dynamic body that only translates in x/z
 * and only yaws, traffic are kinematic bodies and the guard rails a chain of fixed cuboids. Each fixed step the
 * drift director's commands are applied at velocity level before `world.step`; the solver resolves the contacts.
 * The game state (distance, lateral, speed, slip) is derived from the body afterwards.
 */
import type { Collider, EventQueue, RigidBody, World } from '@dimforge/rapier3d-compat';
import {
  beginStep, collide, endStep, integrateSpeed, smoothSteering,
  type GameEvent, type GameInput, type GameState,
} from '../game';
import { GRADE_SHARE, RAIL_OFFSET, ROSSO_TRACK, createFlatSample, type Track } from '../track';
import { LANES, stepTraffic, type TrafficCar, type TrafficState } from '../traffic';
import { createDirector, resetDirector, stepDirector, type DirectorState } from './director';
import { COMMON, getHandling, type HandlingConfig } from './handling';
import type { Rapier } from './rapier';

export const PHYSICS_STEP = 1 / 120;
const BODY_Y = 0.6;
const GROUP_PLAYER = 0x0001;
const GROUP_RAIL = 0x0002;
const GROUP_TRAFFIC = 0x0004;
const groups = (membership: number, filter: number) => ((membership & 0xffff) << 16) | (filter & 0xffff);
/** Inner face of the rail cuboids, metres from the centreline. */
/** Inner face of the rails of the selected circuit (RAIL_OFFSET is a live binding). */
export const railFace = () => RAIL_OFFSET - 0.05;
/** Rail face of the coast road (tests). */
export const RAIL_FACE = railFace();
/** 10 m chords: 5 cm sagitta on the tightest (243 m) bend. */
const RAIL_SEGMENT = 10;
/** Only rail segments near the car take part in the simulation (metres behind / ahead). */
const RAIL_WINDOW_BEHIND = 60;
const RAIL_WINDOW_AHEAD = 140;
const RAIL_HALF_THICKNESS = 0.5;
/** Rail contact below this approach speed or angle is a scrape (sparks, no penalty). */
const SCRAPE_SPEED = 3.5;
const SCRAPE_ANGLE = Math.sin(2.5 * Math.PI / 180);
const GHOST_TIME = 1.5;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0))); return t * t * (3 - 2 * t); };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const yawQuaternion = (yaw: number) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

export interface PhysicsDebug {
  phase: string;
  beta: number;
  targetBeta: number;
  lambda: number;
  yawRate: number;
  courseOffset: number;
  ghost: number;
  respawns: number;
}

export interface PhysicsModel {
  readonly world: World;
  /**
   * Place the car (and traffic) from the game state: start of a race or a car change. `courseOffset` aims the
   * initial velocity relative to the road (right-positive), for scripted scenarios.
   */
  reset(state: GameState, traffic: TrafficState, options?: { courseOffset?: number }): void;
  step(state: GameState, traffic: TrafficState, input: GameInput, dt?: number): GameEvent[];
  debug(): PhysicsDebug;
  dispose(): void;
}

interface TrafficBody { body: RigidBody; collider: Collider; car: TrafficCar }

export function createRapierModel(R: Rapier, track: Track = ROSSO_TRACK): PhysicsModel {
  const world = new R.World({ x: 0, y: 0, z: 0 });
  const RAIL_FACE = railFace();
  world.timestep = PHYSICS_STEP;
  const queue: EventQueue = new R.EventQueue(true);
  const flat = createFlatSample();
  const railHandles = new Set<number>();
  /**
   * Rail segments per side, ordered by distance. Rapier pays per step even for disabled colliders, so only the
   * segments inside a window around the car exist as colliders; they are created and removed as it moves.
   */
  interface RailSegment { x: number; z: number; yaw: number; halfLength: number; collider: Collider | null }
  const railSegments: RailSegment[][] = [[], []];
  let railFirst = 0;
  let railLast = -1;
  let railBase = 0;
  const trafficByHandle = new Map<number, TrafficBody>();
  let trafficBodies: TrafficBody[] = [];
  let body: RigidBody | null = null;
  let collider: Collider | null = null;
  let handling: HandlingConfig = getHandling('458');
  const director: DirectorState = createDirector();
  const touchingRails = new Set<number>();
  let ghost = 0;
  let stuckTime = 0;
  let reversedTime = 0;
  let respawns = 0;
  let lastCourseOffset = 0;
  let lastBeta = 0;
  /** Arcade side-step state (see COMMON.sideStepMax). */
  let sideVelocity = 0;
  let heldSteer = 0;

  buildRails();

  function buildRails(): void {
    railBase = track.start + 4;
    for (const [sideIndex, side] of [-1, 1].entries()) {
      for (let s = railBase; s < track.end - RAIL_SEGMENT - 4; s += RAIL_SEGMENT) {
        const offset = side * (RAIL_FACE + RAIL_HALF_THICKNESS);
        const a = pointAt(s, offset);
        const b = pointAt(s + RAIL_SEGMENT, offset);
        railSegments[sideIndex].push({
          x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z),
          halfLength: Math.hypot(b.x - a.x, b.z - a.z) / 2 + 0.15, collider: null,
        });
      }
    }
  }

  function addRail(segment: RailSegment): void {
    segment.collider = world.createCollider(R.ColliderDesc.cuboid(RAIL_HALF_THICKNESS, BODY_Y, segment.halfLength)
      .setTranslation(segment.x, BODY_Y, segment.z)
      .setRotation(yawQuaternion(segment.yaw))
      .setFriction(0.08).setFrictionCombineRule(R.CoefficientCombineRule.Min)
      .setRestitution(0.1)
      .setCollisionGroups(groups(GROUP_RAIL, GROUP_PLAYER)));
    railHandles.add(segment.collider.handle);
  }

  function removeRail(segment: RailSegment): void {
    if (!segment.collider) return;
    railHandles.delete(segment.collider.handle);
    touchingRails.delete(segment.collider.handle);
    world.removeCollider(segment.collider, false);
    segment.collider = null;
  }

  /** Enable the rail segments around `distance`, disable the ones that left the window. */
  function updateRailWindow(distance: number): void {
    const count = railSegments[0].length;
    const first = Math.max(0, Math.floor((distance - RAIL_WINDOW_BEHIND - railBase) / RAIL_SEGMENT));
    const last = Math.min(count - 1, Math.ceil((distance + RAIL_WINDOW_AHEAD - railBase) / RAIL_SEGMENT));
    if (first === railFirst && last === railLast) return;
    for (let i = railFirst; i <= railLast; i++) {
      if (i < first || i > last) for (const side of railSegments) removeRail(side[i]);
    }
    for (let i = first; i <= last; i++) {
      if (i < railFirst || i > railLast) for (const side of railSegments) addRail(side[i]);
    }
    railFirst = first;
    railLast = last;
  }

  /** World point at distance s and right-positive lateral offset. */
  function pointAt(s: number, lateral: number): { x: number; z: number; heading: number } {
    track.sampleInto(s, flat);
    return { x: flat.x - Math.cos(flat.heading) * lateral, z: flat.z + Math.sin(flat.heading) * lateral, heading: flat.heading };
  }

  function playerGroups(): number {
    return groups(GROUP_PLAYER, ghost > 0 ? GROUP_RAIL : GROUP_RAIL | GROUP_TRAFFIC);
  }

  function createPlayer(state: GameState): void {
    if (body) world.removeRigidBody(body);
    handling = getHandling(state.car.id);
    const half = state.car.length / 2;
    body = world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(0, BODY_Y, 0)
      .enabledTranslations(true, false, true)
      .enabledRotations(false, true, false)
      .setCcdEnabled(true)
      .setCanSleep(false));
    collider = world.createCollider(R.ColliderDesc.roundCuboid(0.8, 0.45, half - 0.18, 0.18)
      .setMass(handling.mass)
      .setFriction(0.08).setFrictionCombineRule(R.CoefficientCombineRule.Min)
      .setRestitution(0.1)
      .setCollisionGroups(playerGroups())
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), body);
  }

  function syncTrafficBodies(traffic: TrafficState): void {
    if (trafficBodies.length === traffic.cars.length && trafficBodies.every((entry, index) => entry.car === traffic.cars[index])) return;
    for (const entry of trafficBodies) world.removeRigidBody(entry.body);
    trafficByHandle.clear();
    trafficBodies = traffic.cars.map(car => {
      const trafficBody = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, BODY_Y, -1000 - car.index * 10));
      const trafficCollider = world.createCollider(R.ColliderDesc.cuboid(0.98, BODY_Y, car.length / 2)
        .setFriction(0.08).setFrictionCombineRule(R.CoefficientCombineRule.Min)
        .setRestitution(0.1)
        .setCollisionGroups(groups(GROUP_TRAFFIC, GROUP_PLAYER)), trafficBody);
      const entry = { body: trafficBody, collider: trafficCollider, car };
      trafficByHandle.set(trafficCollider.handle, entry);
      return entry;
    });
  }

  function placeTraffic(teleportAll: boolean): void {
    for (const entry of trafficBodies) {
      const point = pointAt(entry.car.distance, entry.car.lateral);
      const translation = { x: point.x, y: BODY_Y, z: point.z };
      // Oncoming cars face back down the course.
      const rotation = yawQuaternion(entry.car.direction < 0 ? point.heading + Math.PI : point.heading);
      if (teleportAll || entry.car.respawned) {
        entry.body.setTranslation(translation, true);
        entry.body.setRotation(rotation, true);
      }
      entry.body.setNextKinematicTranslation(translation);
      entry.body.setNextKinematicRotation(rotation);
    }
  }

  function placePlayer(distance: number, lateral: number, yawOffset: number, speed: number, courseOffset = 0): void {
    sideVelocity = 0;
    heldSteer = 0;
    if (!body) return;
    const point = pointAt(distance, lateral);
    const yaw = point.heading - yawOffset;
    const course = point.heading - courseOffset;
    body.setTranslation({ x: point.x, y: BODY_Y, z: point.z }, true);
    body.setRotation(yawQuaternion(yaw), true);
    body.setLinvel({ x: Math.sin(course) * speed, y: 0, z: Math.cos(course) * speed }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  function respawn(state: GameState, traffic: TrafficState, events: GameEvent[]): void {
    // Nearest lane with no traffic within ±30 m.
    const lanes = [...LANES].sort((a, b) => Math.abs(a - state.lateral) - Math.abs(b - state.lateral));
    const free = lanes.find(lane => !traffic.cars.some(car => Math.abs(car.distance - state.distance) < 30 && Math.abs(car.lateral - lane) < 2.5)) ?? lanes[0];
    const speed = Math.max(state.speed / 3.6, 60 / 3.6);
    placePlayer(state.distance, free, 0, speed);
    resetDirector(director);
    ghost = GHOST_TIME;
    collider?.setCollisionGroups(playerGroups());
    touchingRails.clear();
    stuckTime = reversedTime = 0;
    respawns++;
    state.speed = speed * 3.6;
    state.lateral = free;
    state.slip = 0;
    state.yawOffset = 0;
    state.steering = 0;
    events.push({ type: 'respawn', message: 'DE VOLTA À PISTA' });
  }

  /** Planar velocity without the arcade side-step, so the course (and β) stay the vehicle's own. */
  function travelVelocity(yaw: number): { x: number; z: number } {
    const velocity = body!.linvel();
    return { x: velocity.x + sideVelocity * Math.cos(yaw), z: velocity.z - sideVelocity * Math.sin(yaw) };
  }

  function readTelemetry(state: GameState): number {
    const translation = body!.translation();
    const rotation = body!.rotation();
    const yaw = 2 * Math.atan2(rotation.y, rotation.w);
    const velocity = travelVelocity(yaw);
    const speed = Math.hypot(velocity.x, velocity.z);
    const course = speed > 0.5 ? Math.atan2(velocity.x, velocity.z) : yaw;
    const previous = state.distance;
    const projection = track.project(translation.x, translation.z, state.distance);
    track.sampleInto(projection.distance, flat);
    state.distance = projection.distance;
    state.lateral = projection.lateral;
    state.speed = Math.min(speed * 3.6, state.car.maxSpeed + 5);
    state.slip = wrap(course - yaw);
    lastBeta = state.slip;
    state.yawOffset = wrap(flat.heading - yaw);
    lastCourseOffset = wrap(flat.heading - course);
    state.offRoad = Math.abs(state.lateral) > COMMON.offRoadLateral;
    state.driftPhase = director.phase;
    return Math.max(0, state.distance - previous);
  }

  const model: PhysicsModel = {
    world,
    reset(state, traffic, options = {}) {
      createPlayer(state);
      syncTrafficBodies(traffic);
      placeTraffic(true);
      resetDirector(director);
      touchingRails.clear();
      ghost = 0;
      stuckTime = reversedTime = 0;
      collider!.setCollisionGroups(playerGroups());
      placePlayer(state.distance, state.lateral, state.yawOffset, state.speed / 3.6, options.courseOffset ?? 0);
      updateRailWindow(state.distance);
      readTelemetry(state);
    },

    step(state, traffic, rawInput, dt = PHYSICS_STEP) {
      if (!body || !collider) model.reset(state, traffic);
      const start = beginStep(state, rawInput, dt);
      if (!start) return [];
      const { input, events } = start;
      const player = body!;
      smoothSteering(state, input, start.dt, COMMON.steerRateGrip, COMMON.steerRateDrift);

      // Longitudinal: engine, gearbox, drag and brakes from the rules, on the measured planar speed.
      integrateSpeed(state, input, start.dt, {
        shoulderLoss: state.offRoad ? COMMON.offRoadLoss : 0,
        driftEngineScale: COMMON.driftEngineScale,
        gradeAccel: GRADE_SHARE ? -9.81 * 3.6 * GRADE_SHARE * track.grade(state.distance) : 0,
      });
      const speed = state.speed / 3.6;

      // Body and travel direction.
      const rotation = player.rotation();
      const yaw = 2 * Math.atan2(rotation.y, rotation.w);
      const velocity = travelVelocity(yaw);
      const measured = Math.hypot(velocity.x, velocity.z);
      let course = measured > 0.5 ? Math.atan2(velocity.x, velocity.z) : yaw;
      let yawRate = -player.angvel().y;
      const command = stepDirector(director, handling, {
        dt: start.dt, speed, beta: wrap(course - yaw), yawRate, courseOffset: lastCourseOffset,
        curvatureAhead: track.curvature(state.distance + COMMON.curvatureLookAhead * speed),
        lateral: state.lateral, steering: state.steering, throttle: input.throttle, brake: input.brake,
        drifting: state.drifting, driftDirection: state.driftDirection, entryKind: state.driftEntryKind,
      });
      const scrubbed = Math.max(0, speed - command.scrub * start.dt);
      if (scrubbed !== speed) state.speed = scrubbed * 3.6;
      yawRate = clamp(yawRate + command.yawImpulse + command.yawAccel * start.dt, -COMMON.maxYawRate, COMMON.maxYawRate);
      // Right-positive rates turn the (left-positive) Three.js yaw the other way.
      course -= command.courseRate * start.dt;
      if (scrubbed < 0.5) course = yaw - yawRate * start.dt;
      // Arcade side-step: high-passed wheel → sideways velocity along the body's right (grip only).
      heldSteer += (state.steering - heldSteer) * (1 - Math.exp(-COMMON.sideStepRelax * start.dt));
      const sideAuthority = (1 - director.lambda) * smoothstep(8, 28, speed) * (state.collisionCooldown > 0 ? 0 : 1);
      const sideTarget = clamp((state.steering - heldSteer) * COMMON.sideStepGain, -1, 1) * COMMON.sideStepMax * sideAuthority;
      sideVelocity += (sideTarget - sideVelocity) * (1 - Math.exp(-COMMON.sideStepRate * start.dt));
      const sideX = -Math.cos(yaw) * sideVelocity;
      const sideZ = Math.sin(yaw) * sideVelocity;
      const before = { x: Math.sin(course) * scrubbed + sideX, z: Math.cos(course) * scrubbed + sideZ };
      player.setLinvel({ x: before.x, y: 0, z: before.z }, true);
      player.setAngvel({ x: 0, y: -yawRate, z: 0 }, true);

      // Traffic (kinematic) and near-misses; the solver handles their contacts.
      events.push(...stepTraffic(traffic, state, start.dt, false));
      syncTrafficBodies(traffic);
      placeTraffic(false);
      updateRailWindow(state.distance);

      world.step(queue);

      // Contacts: rail impacts on the empty → touching transition, traffic hits on contact start.
      const wasTouching = touchingRails.size > 0;
      const position = player.translation();
      let trafficHit: TrafficBody | null = null;
      queue.drainCollisionEvents((first, second, started) => {
        const other = first === collider!.handle ? second : first;
        if (railHandles.has(other)) {
          if (started) touchingRails.add(other); else touchingRails.delete(other);
        } else if (started && trafficByHandle.has(other)) trafficHit = trafficByHandle.get(other)!;
      });
      const after = player.linvel();
      const speedAfter = Math.hypot(after.x, after.z);
      state.speed = speedAfter * 3.6;
      if (!wasTouching && touchingRails.size > 0) {
        track.sampleInto(state.distance, flat);
        const approach = (before.x * -Math.cos(flat.heading) + before.z * Math.sin(flat.heading)) * Math.sign(state.lateral);
        const beforeSpeed = Math.hypot(before.x, before.z);
        if (approach >= SCRAPE_SPEED && approach >= SCRAPE_ANGLE * beforeSpeed) events.push(...collide(state, 'wall', clamp(approach / 7, 0.35, 1.4)));
      }
      state.scraping = touchingRails.size > 0;
      if (state.scraping) { sideVelocity = 0; heldSteer = state.steering; }
      const hit = trafficHit as TrafficBody | null;
      if (hit) {
        const target = hit.body.translation();
        const normalX = target.x - position.x;
        const normalZ = target.z - position.z;
        const length = Math.hypot(normalX, normalZ) || 1;
        const trafficSpeed = hit.car.direction * hit.car.speed / 3.6;
        const point = pointAt(hit.car.distance, hit.car.lateral);
        const relativeX = before.x - Math.sin(point.heading) * trafficSpeed;
        const relativeZ = before.z - Math.cos(point.heading) * trafficSpeed;
        const approach = Math.max(0, (relativeX * normalX + relativeZ * normalZ) / length);
        events.push(...collide(state, 'traffic', 0.35 + approach / 15));
      }
      // Collisions scale the speed: carry that into the body.
      if (speedAfter > 1e-3 && Math.abs(state.speed / 3.6 - speedAfter) > 1e-6) {
        const scale = state.speed / 3.6 / speedAfter;
        player.setLinvel({ x: after.x * scale, y: 0, z: after.z * scale }, true);
      }

      const distanceStep = readTelemetry(state);

      // Safety net: stuck, facing backwards or outside the rails puts the car back on a free lane.
      if (ghost > 0) {
        ghost = Math.max(0, ghost - start.dt);
        if (ghost === 0) collider!.setCollisionGroups(playerGroups());
      }
      stuckTime = input.throttle > 0.5 && state.speed < 11 ? stuckTime + start.dt : 0;
      reversedTime = Math.abs(lastCourseOffset) > 110 * Math.PI / 180 && state.speed > 5 || Math.abs(state.yawOffset) > 110 * Math.PI / 180 ? reversedTime + start.dt : 0;
      if (stuckTime > 2 || reversedTime > 1.2 || Math.abs(state.lateral) > RAIL_FACE + 1.5) respawn(state, traffic, events);

      return endStep(state, input, start.dt, distanceStep, events);
    },

    debug() {
      return {
        phase: director.phase, beta: lastBeta, targetBeta: director.targetBeta, lambda: director.lambda,
        yawRate: body ? -body.angvel().y : 0, courseOffset: lastCourseOffset, ghost, respawns,
      };
    },

    dispose() {
      queue.free();
      world.free();
    },
  };
  return model;
}
