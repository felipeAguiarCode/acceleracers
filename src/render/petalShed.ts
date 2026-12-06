import * as THREE from 'three';
import { CANOPY_STRIDE } from '../world/common';
import { getRoadSample } from '../track';
import { PETALS, beamLight, breeze, petalTexture, sequence } from './petals';

/**
 * Petals falling from the cherry crowns (R273): every blossom tree near the camera lets go of a few petals a second
 * (more in the gusts), each from somewhere in its crown. They flutter down slowly, swaying and tumbling, carried by
 * the same breeze as the petals in the air, and settle where they land (on the road when they have drifted over
 * it, else at the foot of the tree), lie there a moment and are gone. So the trees themselves shed, and the
 * petals gather under and round them as the car goes by.
 *
 * The crowns come from the world (src/world.ts records them when the tree models load). One InstancedMesh, its
 * live petals packed at the front each frame.
 */
export const SHED = {
  /** Most petals falling or lying at once. */
  count: 640,
  /** Crowns further than this from the camera (m) shed nothing (the petals would be too small to see); nor do the
   *  ones more than `behind` m behind it. */
  reach: 80,
  behind: 18,
  /** Petals a second from a crown of `crown` m radius in a steady breeze, and the extra share in a full gust. */
  rate: 1.15,
  crown: 3,
  gust: 0.8,
  /** Fall speed (m/s), sway amplitude (m), tumble (rad/s) and size (m). */
  fall: [0.38, 0.85] as const,
  sway: [0.3, 1.0] as const,
  tumble: [1.4, 4.4] as const,
  size: [0.08, 0.14] as const,
  /** How long a petal lies where it landed (s) before it goes, and how high over the ground it lies (m). */
  rest: [1.2, 2.8] as const,
  restHeight: 0.035,
  /** Over the road and its shoulders (m either side of the centreline) a petal settles on the road. */
  roadEdge: 8,
  /** Brightness by day and by night (it is always night on this pass: dim, lit up in the headlights). */
  day: 1,
  night: 0.72,
} as const;

/** 0 free, 1 falling, 2 lying where it landed. */
export type ShedState = 0 | 1 | 2;

export interface ShedPetal {
  state: ShedState;
  position: THREE.Vector3;
  /** The foot of its tree (m, world y), and the road beside the tree: its middle, right and forward directions and
   *  its grade, for where it lands when it drifts over the road. */
  ground: number;
  roadX: number; roadY: number; roadZ: number;
  rightX: number; rightZ: number;
  forwardX: number; forwardZ: number;
  grade: number;
  fall: number; sway: number; phase: number; rate: number;
  axis: THREE.Vector3; angle: number; spin: number; yaw: number;
  size: number; tone: number;
  /** Seconds left lying on the ground. */
  timer: number;
}

const lerp = THREE.MathUtils.lerp;

export function createShedPetal(): ShedPetal {
  return {
    state: 0, position: new THREE.Vector3(), ground: 0,
    roadX: 0, roadY: 0, roadZ: 0, rightX: 1, rightZ: 0, forwardX: 0, forwardZ: 1, grade: 0,
    fall: 0.6, sway: 0.5, phase: 0, rate: 1, axis: new THREE.Vector3(0, 1, 0), angle: 0, spin: 1, yaw: 0, size: 0.1, tone: 0.5, timer: 0,
  };
}

/** Petals a second from a crown of radius `radius` (m) in a breeze of `wind` m/s. */
export function shedRate(radius: number, wind: number): number {
  const gust = THREE.MathUtils.clamp((wind - PETALS.wind) / PETALS.gust, 0, 1);
  return SHED.rate * THREE.MathUtils.clamp(radius / SHED.crown, 0.4, 2) * (1 + SHED.gust * gust);
}

/**
 * Let `petal` go from the crown at `canopies[offset…]` (x, y, z, radius, ground, distance): somewhere in the crown,
 * mostly its lower half, where the blossom hangs.
 */
export function spawnShedPetal(petal: ShedPetal, canopies: ArrayLike<number>, offset: number, random: () => number): void {
  const radius = canopies[offset + 3];
  // A point in the ball, flattened a little and kept off the top of the crown.
  let x = 0, y = 0, z = 0;
  for (let tries = 0; tries < 6; tries++) {
    x = random() * 2 - 1; y = random() * 2 - 1; z = random() * 2 - 1;
    if (x * x + y * y + z * z <= 1) break;
  }
  const length = Math.hypot(x, y, z);
  if (length > 1) { x /= length; y /= length; z /= length; }
  petal.position.set(canopies[offset] + x * radius, canopies[offset + 1] + Math.min(y, 0.35) * radius * 0.7, canopies[offset + 2] + z * radius);
  petal.ground = canopies[offset + 4];
  const road = getRoadSample(canopies[offset + 5]);
  petal.roadX = road.position.x; petal.roadY = road.position.y; petal.roadZ = road.position.z;
  petal.rightX = road.right.x; petal.rightZ = road.right.z;
  petal.forwardX = Math.sin(road.heading); petal.forwardZ = Math.cos(road.heading);
  petal.grade = road.forward.y / Math.max(1e-3, Math.hypot(road.forward.x, road.forward.z));
  petal.fall = lerp(SHED.fall[0], SHED.fall[1], random());
  petal.sway = lerp(SHED.sway[0], SHED.sway[1], random());
  petal.phase = random() * Math.PI * 2;
  petal.rate = lerp(0.8, 2.2, random());
  petal.axis.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize();
  petal.angle = random() * Math.PI * 2;
  petal.spin = lerp(SHED.tumble[0], SHED.tumble[1], random()) * (random() < 0.5 ? -1 : 1);
  petal.yaw = random() * Math.PI * 2;
  petal.size = lerp(SHED.size[0], SHED.size[1], random());
  petal.tone = random();
  petal.timer = lerp(SHED.rest[0], SHED.rest[1], random());
  petal.state = 1;
}

/** Height (world y) a falling petal settles at: the road surface over the road, else the foot of its tree. */
export function shedLanding(petal: ShedPetal): number {
  const dx = petal.position.x - petal.roadX, dz = petal.position.z - petal.roadZ;
  const across = dx * petal.rightX + dz * petal.rightZ;
  if (Math.abs(across) > SHED.roadEdge) return petal.ground + SHED.restHeight;
  return petal.roadY + (dx * petal.forwardX + dz * petal.forwardZ) * petal.grade + SHED.restHeight;
}

/**
 * Move the petals by `dt` s at `time` (the breeze's clock): the falling ones down at their own pace, swaying across
 * the breeze and carried by it, tumbling, until they reach the ground; the ones lying there count down and go.
 */
export function stepShed(petals: ShedPetal[], dt: number, time: number): void {
  const wind = breeze(time);
  const across = new THREE.Vector2(-wind.y, wind.x).normalize();
  for (const petal of petals) {
    if (petal.state === 2) {
      petal.timer -= dt;
      if (petal.timer <= 0) petal.state = 0;
      continue;
    }
    if (petal.state !== 1) continue;
    const swayVelocity = Math.cos(time * petal.rate + petal.phase) * petal.sway * petal.rate;
    petal.position.x += (wind.x + across.x * swayVelocity) * dt;
    petal.position.z += (wind.y + across.y * swayVelocity) * dt;
    petal.position.y -= petal.fall * (0.75 + 0.25 * Math.sin(time * petal.rate * 1.7 + petal.phase)) * dt;
    petal.angle += petal.spin * dt;
    const floor = shedLanding(petal);
    if (petal.position.y <= floor) { petal.position.y = floor; petal.state = 2; }
  }
}

export interface ShedFrame {
  /** Petals on this circuit (else none). */
  active: boolean;
  /** The blossom crowns round the camera, CANOPY_STRIDE numbers each (RaceWorld.canopies). */
  canopies: ArrayLike<number>;
  camera: THREE.Camera;
  /** 0 day … 1 night. */
  night: number;
  /** 0 in the open … 1 in a tunnel (no new petals in there). */
  tunnel: number;
  /** Cars whose headlights light the petals up. */
  beams: readonly { position: THREE.Vector3; yaw: number }[];
}

export interface ShedSystem {
  readonly object: THREE.InstancedMesh;
  /** Petals falling or lying right now. */
  readonly live: number;
  update(dt: number, frame: ShedFrame): void;
  dispose(): void;
}

export function createPetalShed(count: number = SHED.count, seed = 11): ShedSystem {
  const geometry = new THREE.PlaneGeometry(1, 0.72);
  const texture = typeof document === 'undefined' ? null : petalTexture();
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: true });
  material.name = 'petal-shed';
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'sakura-petal-shed';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const petals = Array.from({ length: count }, createShedPetal);
  const random = sequence(seed);
  const forward = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const pink = new THREE.Color('#f6b3cf'), white = new THREE.Color('#fff4f8');
  let time = 0;
  let live = 0;
  let cursor = 0;
  const freeSlot = (): ShedPetal | null => {
    for (let i = 0; i < count; i++) {
      const petal = petals[(cursor + i) % count];
      if (petal.state === 0) { cursor = (cursor + i + 1) % count; return petal; }
    }
    return null;
  };
  return {
    object: mesh,
    get live() { return live; },
    update(dt, frame) {
      if (!frame.active) {
        if (mesh.visible) { for (const petal of petals) petal.state = 0; mesh.visible = false; mesh.count = 0; live = 0; }
        return;
      }
      time += dt;
      // New petals from the crowns ahead of the camera and close round it (none from inside a tunnel).
      if (dt > 0 && frame.tunnel < 0.5) {
        const wind = breeze(time).length();
        const camera = frame.camera.position;
        frame.camera.getWorldDirection(forward);
        const reach2 = SHED.reach * SHED.reach;
        for (let offset = 0; offset + CANOPY_STRIDE <= frame.canopies.length; offset += CANOPY_STRIDE) {
          const dx = frame.canopies[offset] - camera.x, dy = frame.canopies[offset + 1] - camera.y, dz = frame.canopies[offset + 2] - camera.z;
          if (dx * dx + dy * dy + dz * dz > reach2 || dx * forward.x + dz * forward.z < -SHED.behind) continue;
          let due = shedRate(frame.canopies[offset + 3], wind) * dt;
          while (due > 0) {
            if (random() < Math.min(1, due)) {
              const petal = freeSlot();
              if (!petal) break;
              spawnShedPetal(petal, frame.canopies, offset, random);
            }
            due -= 1;
          }
        }
      }
      stepShed(petals, dt, time);
      const base = lerp(SHED.day, SHED.night, frame.night);
      live = 0;
      for (const petal of petals) {
        if (petal.state === 0) continue;
        if (petal.state === 2) quaternion.setFromEuler(euler.set(-Math.PI / 2, petal.yaw, 0));
        else quaternion.setFromAxisAngle(petal.axis, petal.angle);
        scale.setScalar(petal.size);
        matrix.compose(petal.position, quaternion, scale);
        mesh.setMatrixAt(live, matrix);
        let lit = 0;
        for (const beam of frame.beams) lit += beamLight(petal.position, beam.position, beam.yaw);
        color.copy(pink).lerp(white, petal.tone).multiplyScalar(base + Math.min(1.2, lit) * PETALS.beam * frame.night);
        mesh.setColorAt(live, color);
        live++;
      }
      mesh.count = live;
      mesh.visible = live > 0;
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
