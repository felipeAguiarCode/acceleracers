import * as THREE from 'three';

/**
 * Cherry petals in the air (R268): a cloud of small notched petals around the camera that drift down on a slow,
 * gusting breeze, swaying and tumbling as they fall. They live in world space, so the car drives through them and
 * they stream past at speed; each one that leaves the box round the camera comes back on the opposite side. At
 * night they are dim, except where the headlights catch them in front of the car.
 *
 * One InstancedMesh (a petal-shaped card, both faces), its matrices and colours rewritten each frame.
 */
export const PETALS = {
  count: 1100,
  /** The box round the camera (m): half its width and length, and how far it reaches below and above the camera. */
  half: 24,
  below: 3,
  above: 13,
  /** Petal size (m, the card's length; exaggerated so they read at speed). */
  size: [0.09, 0.16] as const,
  /** Fall speed (m/s) and how far a petal sways side to side while it falls (m). */
  fall: [0.55, 1.25] as const,
  sway: [0.25, 0.8] as const,
  /** Tumble rate (rad/s). */
  tumble: [1.2, 4.2] as const,
  /** Breeze (m/s): a steady drift plus gusts. */
  wind: 1.1,
  gust: 0.9,
  /** Brightness by night and by day, and the extra where the headlights catch them. */
  night: 0.8,
  day: 1,
  beam: 1.25,
  /** The headlight cone: from `beamNear` to `beamFar` m ahead, `beamWidth` + `beamSpread`·ahead m wide each side. */
  beamNear: 1.5,
  beamFar: 42,
  beamWidth: 1.6,
  beamSpread: 0.26,
  beamHeight: 4.5,
} as const;

export interface Petal {
  position: THREE.Vector3;
  /** Fall speed, sway amplitude, sway phase, sway rate. */
  fall: number;
  sway: number;
  phase: number;
  rate: number;
  /** Tumble axis, angle and rate; size and tone (0 pink … 1 white). */
  axis: THREE.Vector3;
  angle: number;
  spin: number;
  size: number;
  tone: number;
}

/** Deterministic pseudo-random sequence (the cloud looks the same every run). */
export function sequence(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

const lerp = THREE.MathUtils.lerp;

/** A cloud of petals spread through the box round `centre`. */
export function createPetalCloud(count: number = PETALS.count, centre = new THREE.Vector3(), seed = 7): Petal[] {
  const random = sequence(seed);
  return Array.from({ length: count }, () => ({
    position: new THREE.Vector3(
      centre.x + (random() * 2 - 1) * PETALS.half,
      centre.y - PETALS.below + random() * (PETALS.below + PETALS.above),
      centre.z + (random() * 2 - 1) * PETALS.half,
    ),
    fall: lerp(PETALS.fall[0], PETALS.fall[1], random()),
    sway: lerp(PETALS.sway[0], PETALS.sway[1], random()),
    phase: random() * Math.PI * 2,
    rate: lerp(0.8, 2.2, random()),
    axis: new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1).normalize(),
    angle: random() * Math.PI * 2,
    spin: lerp(PETALS.tumble[0], PETALS.tumble[1], random()) * (random() < 0.5 ? -1 : 1),
    size: lerp(PETALS.size[0], PETALS.size[1], random()),
    tone: random(),
  }));
}

/** The breeze at `time` (m/s, world x/z): a steady drift turning slowly, with gusts. */
export function breeze(time: number, target = new THREE.Vector2()): THREE.Vector2 {
  const heading = 0.6 + 0.5 * Math.sin(time * 0.05);
  const strength = PETALS.wind + PETALS.gust * Math.max(0, Math.sin(time * 0.31) * Math.sin(time * 0.13 + 1.1));
  return target.set(Math.cos(heading) * strength, Math.sin(heading) * strength);
}

/** Wrap `value` into [centre − half, centre + half). */
function wrap(value: number, centre: number, half: number): number {
  const span = half * 2;
  return centre - half + ((((value - (centre - half)) % span) + span) % span);
}

/**
 * Move every petal by `dt` s: down at its own speed, swaying across the breeze, carried by it, tumbling; then back
 * into the box round `centre` from the opposite side if it left it.
 */
export function stepPetals(petals: Petal[], dt: number, time: number, centre: THREE.Vector3): void {
  const wind = breeze(time);
  const across = new THREE.Vector2(-wind.y, wind.x).normalize();
  for (const petal of petals) {
    const swayVelocity = Math.cos(time * petal.rate + petal.phase) * petal.sway * petal.rate;
    petal.position.x += (wind.x + across.x * swayVelocity) * dt;
    petal.position.z += (wind.y + across.y * swayVelocity) * dt;
    petal.position.y -= petal.fall * (0.75 + 0.25 * Math.sin(time * petal.rate * 1.7 + petal.phase)) * dt;
    petal.angle += petal.spin * dt;
    petal.position.x = wrap(petal.position.x, centre.x, PETALS.half);
    petal.position.z = wrap(petal.position.z, centre.z, PETALS.half);
    petal.position.y = wrap(petal.position.y, centre.y + (PETALS.above - PETALS.below) / 2, (PETALS.above + PETALS.below) / 2);
  }
}

/** Light on a petal from the car's headlights: 0 outside the beam, up to 1 close in front of the car. */
export function beamLight(point: THREE.Vector3, car: THREE.Vector3, yaw: number): number {
  const dx = point.x - car.x, dz = point.z - car.z;
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  if (ahead < PETALS.beamNear || ahead > PETALS.beamFar) return 0;
  const side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
  const width = PETALS.beamWidth + PETALS.beamSpread * ahead;
  const height = point.y - car.y;
  if (side > width || height > PETALS.beamHeight || height < -0.5) return 0;
  return (1 - ahead / PETALS.beamFar) * (1 - (side / width) ** 2);
}

/** Petal card: a notched oval, white at the base blushing to pink at the tip (drawn here). */
export function petalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(4, 24, 60, 24);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.55, '#ffe4ef');
  gradient.addColorStop(1, '#f7a8c8');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(32, 24, 28, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(63, 24, 7, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface PetalFrame {
  /** Petals on this circuit (else hidden). */
  active: boolean;
  camera: THREE.Camera;
  /** 0 day … 1 night (the atmosphere's lamps). */
  night: number;
  /** 0 in the open … 1 inside a tunnel (no petals in there). */
  tunnel: number;
  /** The car, for the headlight beam (null: lights off or no car). */
  beam: { position: THREE.Vector3; yaw: number } | null;
  /**
   * How thick the cloud is here, 0 … 1 (R273): full among the cherries, thinner where few stand near (down the
   * switchbacks between the pines); eased in over a couple of seconds. Default 1.
   */
  density?: number;
}

export interface PetalSystem {
  readonly object: THREE.InstancedMesh;
  update(dt: number, frame: PetalFrame): void;
  dispose(): void;
}

export function createPetals(count: number = PETALS.count): PetalSystem {
  const geometry = new THREE.PlaneGeometry(1, 0.72);
  const texture = typeof document === 'undefined' ? null : petalTexture();
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, depthWrite: true });
  material.name = 'petals';
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = 'sakura-petals';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const petals: Petal[] = [];
  const centre = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const pink = new THREE.Color('#f6b3cf'), white = new THREE.Color('#fff4f8');
  let time = 0;
  let seeded = false;
  let density = 1;
  return {
    object: mesh,
    update(dt, frame) {
      const strength = frame.active ? 1 - frame.tunnel : 0;
      mesh.visible = strength > 0.02;
      if (!mesh.visible) { seeded = false; return; }
      time += dt;
      // The cloud thins where few cherries stand: fewer of its petals drawn (they are spread at random, so the
      // first n are an even sample of the box).
      density += (THREE.MathUtils.clamp(frame.density ?? 1, 0, 1) - density) * (1 - Math.exp(-dt / 2));
      mesh.count = Math.max(1, Math.round(count * density));
      centre.copy(frame.camera.position);
      // A fresh cloud round the camera when the petals come back (another circuit, out of a tunnel).
      if (!seeded) { petals.length = 0; petals.push(...createPetalCloud(count, centre)); seeded = true; }
      stepPetals(petals, dt, time, centre);
      const base = lerp(PETALS.day, PETALS.night, frame.night) * strength;
      petals.forEach((petal, i) => {
        quaternion.setFromAxisAngle(petal.axis, petal.angle);
        scale.setScalar(petal.size);
        matrix.compose(petal.position, quaternion, scale);
        mesh.setMatrixAt(i, matrix);
        const lit = frame.beam ? beamLight(petal.position, frame.beam.position, frame.beam.yaw) * PETALS.beam * frame.night : 0;
        color.copy(pink).lerp(white, petal.tone).multiplyScalar(base + lit * strength);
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
