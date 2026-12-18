import * as THREE from 'three';
import { ROSSO_TRACK, createFlatSample } from '../track';
import { PETALS, beamLight, petalTexture, sequence } from './petals';

/**
 * Fallen petals on the road (R274): where the world says they lie (all through the night cherry, in drifts along
 * the ridge and the valley), the road ahead of the car is strewn with petals lying flat. A car passing over them
 * blows them up: the faster it goes the higher, further and wider they fly (more again when it slides past in a
 * drift), swept along in its wake for a moment, thrown out to the sides, tumbling; then they flutter down and lie
 * where they land, ready to be blown up again by the next car. The player's car and the duel rival both do it.
 *
 * The petals live in road coordinates (course distance, right-positive lateral, height over the road) in a
 * window round the car: as it drives on, the petals left behind come back as the next stretch of road ahead.
 * Pure state and steps (tested), plus one InstancedMesh.
 */
export const CARPET = {
  /** Petals in the window. */
  count: 2400,
  /** Petals per metre of road where they lie thickest (density 1). */
  perMetre: 12.5,
  /** The window round the car (m back, m ahead). */
  behind: 30,
  ahead: 150,
  /** A jump of the car further than this (m) lays the window out afresh. */
  jump: 250,
  /** Share of the petals gathered along the edges of the road (the rest lie anywhere on it), and how wide the
   *  gathered strip is (m). */
  edgeShare: 0.3,
  edgeStrip: 2.4,
  /** How high over the road they lie (m) and their size (m). */
  restHeight: 0.03,
  size: [0.08, 0.14] as const,
  /** Below this speed (m/s) a car blows nothing up. */
  minSpeed: 4,
  /** The stretch a car sweeps: from `wake` m behind it to `nose` m ahead (its body and the wake behind it), and
   *  half as wide as its body plus `reach` m, `reachSpeed` m more per m/s and `reachDrift` m more when sliding. */
  wake: 4.5,
  nose: 2.4,
  halfWidth: 0.95,
  reach: 0.4,
  reachSpeed: 0.014,
  reachDrift: 0.8,
  /** The air a car throws a petal into (m/s): up, out to the side and along with the car (share of its speed);
   *  a drift throws them `drift` times as hard. */
  lift: [1.5, 0.055] as const,
  out: [1.3, 0.05] as const,
  along: 0.42,
  drift: 0.55,
  maxLift: 7,
  /** How fast that air dies away (s, along/across and up), how quickly a petal takes up the air's speed (1/s) and
   *  how fast it sinks in still air (m/s). */
  fade: 0.6,
  liftFade: 0.45,
  follow: 4,
  sink: 1,
  /** A petal just blown up is left alone this long (s) by the same car. */
  cooldown: 0.3,
  /** Brightness lying in the dark (the headlights pick them out) and by day. */
  night: 0.58,
  day: 0.92,
} as const;

/** 0 free (not on the road), 1 lying, 2 flying. */
export type CarpetState = 0 | 1 | 2;

export interface CarpetPetal {
  state: CarpetState;
  /** Course distance, lateral (m, right positive) and height over the road (m). */
  s: number; lat: number; h: number;
  /** Velocity (m/s) along the road, across it and up; the air it was thrown into (fading). */
  vs: number; vl: number; vh: number;
  gs: number; gl: number; gh: number;
  yaw: number; axis: THREE.Vector3; angle: number; spin: number; phase: number;
  size: number; tone: number;
  cooldown: number;
  /** Its matrix needs rewriting (it moved, landed, was laid or freed). */
  dirty: boolean;
  /** Where it is in the world (for the headlights). */
  x: number; y: number; z: number;
}

export interface CarpetCar {
  /** Course distance now and at the last frame, lateral (right positive), speed (m/s), drift 0 … 1. */
  distance: number;
  previous: number;
  lateral: number;
  speed: number;
  drift: number;
}

export interface Carpet {
  petals: CarpetPetal[];
  /** How far up the road the petals have been laid. */
  frontier: number;
  /** The car's distance at the last step (null before the first). */
  centre: number | null;
  random: () => number;
}

const lerp = THREE.MathUtils.lerp;

export function createCarpet(count: number = CARPET.count, seed = 23): Carpet {
  const random = sequence(seed);
  const petals = Array.from({ length: count }, (): CarpetPetal => ({
    state: 0, s: 0, lat: 0, h: 0, vs: 0, vl: 0, vh: 0, gs: 0, gl: 0, gh: 0,
    yaw: random() * Math.PI * 2,
    axis: new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize(),
    angle: random() * Math.PI * 2,
    spin: 0,
    phase: random() * Math.PI * 2,
    size: lerp(CARPET.size[0], CARPET.size[1], random()),
    tone: random(),
    cooldown: 0, dirty: true, x: 0, y: 0, z: 0,
  }));
  return { petals, frontier: 0, centre: null, random };
}

/** Lay petals over the road from `from` to `to` (m) as thick as `density` says, from the free ones. */
export function layCarpet(carpet: Carpet, from: number, to: number, density: (s: number) => number, edge: number): void {
  const { petals, random } = carpet;
  let next = 0;
  const take = (): CarpetPetal | null => {
    for (; next < petals.length; next++) if (petals[next].state === 0) return petals[next++];
    return null;
  };
  for (let s = Math.floor(from); s < to; s++) {
    const lo = Math.max(s, from), hi = Math.min(s + 1, to);
    if (hi <= lo) continue;
    let due = Math.max(0, density((lo + hi) / 2)) * CARPET.perMetre * (hi - lo);
    while (due > 0) {
      if (random() < Math.min(1, due)) {
        const petal = take();
        if (!petal) return;
        const side = random() < 0.5 ? -1 : 1;
        petal.s = lo + random() * (hi - lo);
        petal.lat = random() < CARPET.edgeShare
          ? side * (edge - random() ** 2 * CARPET.edgeStrip)
          : (random() * 2 - 1) * (edge - 0.1);
        petal.h = CARPET.restHeight;
        petal.vs = petal.vl = petal.vh = petal.gs = petal.gl = petal.gh = 0;
        petal.yaw = random() * Math.PI * 2;
        petal.cooldown = 0;
        petal.state = 1;
        petal.dirty = true;
      }
      due -= 1;
    }
  }
}

/** Free every petal and lay the window round `centre` afresh. */
export function resetCarpet(carpet: Carpet, centre: number, density: (s: number) => number, edge: number): void {
  for (const petal of carpet.petals) { petal.state = 0; petal.dirty = true; }
  carpet.frontier = centre + CARPET.ahead;
  carpet.centre = centre;
  layCarpet(carpet, centre - CARPET.behind, carpet.frontier, density, edge);
}

/**
 * The air `car` throws `petal` into, if the car is passing over it (else false): up, out to its side and along.
 * Returns whether it was blown.
 */
export function blowPetal(petal: CarpetPetal, car: CarpetCar, random: () => number): boolean {
  if (car.speed < CARPET.minSpeed || petal.state === 0 || petal.cooldown > 0 || petal.h > 1.6) return false;
  const lo = Math.min(car.previous, car.distance) - CARPET.wake, hi = Math.max(car.previous, car.distance) + CARPET.nose;
  if (petal.s < lo || petal.s > hi) return false;
  const across = petal.lat - car.lateral;
  const reach = CARPET.halfWidth + CARPET.reach + CARPET.reachSpeed * car.speed + CARPET.reachDrift * car.drift;
  if (Math.abs(across) > reach) return false;
  const strength = (1 - 0.6 * (across / reach) ** 2) * THREE.MathUtils.smoothstep(car.speed, CARPET.minSpeed, 20) * (1 + CARPET.drift * car.drift);
  const side = across !== 0 ? Math.sign(across) : (random() < 0.5 ? -1 : 1);
  petal.gs = car.speed * CARPET.along * (0.6 + 0.6 * random());
  petal.gl = side * (CARPET.out[0] + CARPET.out[1] * car.speed) * (0.6 + 0.7 * random()) * strength;
  petal.gh = Math.min(CARPET.maxLift, (CARPET.lift[0] + CARPET.lift[1] * car.speed) * (0.55 + 0.7 * random()) * strength);
  petal.vs = Math.max(petal.vs, petal.gs * 0.5);
  petal.vl += petal.gl * 0.4;
  petal.vh = Math.max(petal.vh, petal.gh * 0.5);
  petal.spin = (4 + 0.15 * car.speed) * (random() < 0.5 ? -1 : 1);
  petal.cooldown = CARPET.cooldown;
  petal.state = 2;
  petal.dirty = true;
  return true;
}

/**
 * One step of the carpet: the petals left behind the car go back to the free pool and the road ahead is laid on
 * (or the whole window afresh after a jump); every car blows up the petals it passes over; the flying ones ride
 * the air they were thrown into and the breeze (`wind`: m/s along the road and across it, right positive),
 * flutter down and lie where they land. Off the edges (`edge` m out) they are gone.
 */
export function stepCarpet(carpet: Carpet, dt: number, centre: number, cars: readonly CarpetCar[], density: (s: number) => number, edge: number, wind: { along: number; across: number }, time = 0): void {
  if (carpet.centre === null || Math.abs(centre - carpet.centre) > CARPET.jump) resetCarpet(carpet, centre, density, edge);
  carpet.centre = centre;
  for (const petal of carpet.petals) {
    if (petal.state !== 0 && petal.s < centre - CARPET.behind) { petal.state = 0; petal.dirty = true; }
  }
  if (centre + CARPET.ahead > carpet.frontier) {
    layCarpet(carpet, carpet.frontier, centre + CARPET.ahead, density, edge);
    carpet.frontier = centre + CARPET.ahead;
  }
  if (dt <= 0) return;
  for (const car of cars) for (const petal of carpet.petals) blowPetal(petal, car, carpet.random);
  const fade = Math.exp(-dt / CARPET.fade), liftFade = Math.exp(-dt / CARPET.liftFade);
  const follow = Math.min(1, CARPET.follow * dt);
  for (const petal of carpet.petals) {
    if (petal.cooldown > 0) petal.cooldown -= dt;
    if (petal.state !== 2) continue;
    petal.gs *= fade; petal.gl *= fade; petal.gh *= liftFade;
    petal.vs += (petal.gs + wind.along - petal.vs) * follow;
    petal.vl += (petal.gl + wind.across - petal.vl) * follow;
    petal.vh += (petal.gh - CARPET.sink - petal.vh) * follow;
    const flutter = Math.sin(time * 5.3 + petal.phase) * 0.6;
    petal.s += petal.vs * dt;
    petal.lat += (petal.vl + flutter) * dt;
    petal.h += petal.vh * dt;
    petal.angle += petal.spin * dt;
    petal.spin += ((petal.spin > 0 ? 2.5 : -2.5) - petal.spin) * Math.min(1, dt * 0.8);
    petal.dirty = true;
    if (Math.abs(petal.lat) > edge + 0.3) { petal.state = 0; continue; }
    if (petal.h <= CARPET.restHeight && petal.vh <= 0) {
      petal.h = CARPET.restHeight;
      petal.vs = petal.vl = petal.vh = petal.gs = petal.gl = petal.gh = 0;
      petal.yaw += petal.angle;
      petal.state = 1;
    }
  }
}

export interface CarpetFrame {
  /** How thick the petals lie (null: none on this circuit). */
  density: ((s: number) => number) | null;
  /** The car the window follows (its course distance). */
  centre: number;
  /** Lateral (m) out to which petals lie: the road and its shoulders. */
  edge: number;
  cars: readonly CarpetCar[];
  /** The breeze (m/s, world x/z). */
  wind: THREE.Vector2;
  night: number;
  beams: readonly { position: THREE.Vector3; yaw: number }[];
  time: number;
}

export interface CarpetSystem {
  readonly object: THREE.InstancedMesh;
  readonly carpet: Carpet;
  update(dt: number, frame: CarpetFrame): void;
  dispose(): void;
}

export function createPetalCarpet(count: number = CARPET.count): CarpetSystem {
  const geometry = new THREE.PlaneGeometry(1, 0.72);
  const texture = typeof document === 'undefined' ? null : petalTexture();
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: true });
  material.name = 'petal-carpet';
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'sakura-petal-carpet';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const carpet = createCarpet(count);
  const sample = createFlatSample();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const color = new THREE.Color();
  // A deeper pink than the petals in the air: lying in the dark under the night grade they would turn lavender.
  const pink = new THREE.Color('#f497c0'), white = new THREE.Color('#ffe0ec');
  return {
    object: mesh,
    carpet,
    update(dt, frame) {
      if (!frame.density) {
        if (mesh.visible) { mesh.visible = false; carpet.centre = null; }
        return;
      }
      mesh.visible = true;
      // The breeze in the road's frame at the car (the window is short enough for one heading).
      ROSSO_TRACK.sampleInto(frame.centre, sample);
      const sin = Math.sin(sample.heading), cos = Math.cos(sample.heading);
      const wind = { along: frame.wind.x * sin + frame.wind.y * cos, across: -frame.wind.x * cos + frame.wind.y * sin };
      stepCarpet(carpet, dt, frame.centre, frame.cars, frame.density, frame.edge, wind, frame.time);
      const base = lerp(CARPET.day, CARPET.night, frame.night);
      carpet.petals.forEach((petal, i) => {
        if (petal.dirty) {
          petal.dirty = false;
          if (petal.state === 0) { mesh.setMatrixAt(i, hidden); return; }
          ROSSO_TRACK.sampleInto(petal.s, sample);
          petal.x = sample.x - Math.cos(sample.heading) * petal.lat;
          petal.z = sample.z + Math.sin(sample.heading) * petal.lat;
          petal.y = sample.y + petal.h;
          position.set(petal.x, petal.y, petal.z);
          if (petal.state === 1) quaternion.setFromEuler(euler.set(-Math.PI / 2, petal.yaw, 0));
          else quaternion.setFromAxisAngle(petal.axis, petal.angle);
          scale.setScalar(petal.size);
          matrix.compose(position, quaternion, scale);
          mesh.setMatrixAt(i, matrix);
        }
        if (petal.state === 0) return;
        position.set(petal.x, petal.y, petal.z);
        let lit = 0;
        for (const beam of frame.beams) lit += beamLight(position, beam.position, beam.yaw);
        color.copy(pink).lerp(white, petal.tone).multiplyScalar(base + Math.min(1.2, lit) * PETALS.beam * frame.night);
        mesh.setColorAt(i, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      texture?.dispose();
      mesh.dispose();
    },
  };
}
