import * as THREE from 'three';

/**
 * The slipstream's wind streaks (R292, after NFS Underground 2; replaces the R254 streams that hugged the body):
 * short white streaks of air come off the tail of the car ahead, narrow, open into a cone round the drafting car
 * and rush back past it and past the chase camera, faster and longer the faster the car goes, brighter with the
 * charge. Bright heads, fading tails, never under the car.
 *
 * One mesh, its streaks animated and turned to face the camera in the vertex shader, additive, no depth writes; it
 * lives in the car's group (+Z forward, +X left, y up, the car's centre on the ground). The player's and the
 * rival's car each have one.
 */
export const DRAFT_STREAKS = {
  /** Streaks, and segments along each (so they follow the cone). */
  count: 84,
  segments: 4,
  /** Where they come from, ahead of the nose (m): about the leading car's tail; and how far behind the tail they run (m): past the chase camera. */
  reach: 11,
  trail: 12,
  /** Closest to the body's outline (m), and how far out they spread beyond that (m). */
  clearance: 0.3,
  spread: 2.8,
  /** Round the car's long axis, from the top (0) to each side (rad): down to about the sills, never under it. */
  sweep: 1.75,
  /** Lowest a streak runs over the road (m). */
  floor: 0.22,
  /** The cone: its width off the car ahead (share of the body's), and how much it opens behind the car. */
  neck: 0.4,
  flare: 0.35,
  /** Air speed past the car: this share of its speed (m/s), at least `minFlow` m/s. */
  flow: 0.42,
  minFlow: 14,
  /** Streak length (m): `length` plus `lengthPerSpeed` per m/s of the car's speed. */
  length: 0.8,
  lengthPerSpeed: 0.045,
  /** Width at the head (m), brightness at full charge, colour; nothing below `minimum` charge. */
  width: 0.035,
  strength: 0.75,
  color: 0xe8f7ff,
  minimum: 0.04,
} as const;

/** The drafting car's size (shared by the shader and the checks). */
export interface StreakShape {
  /** Half the car's length, half its width and its roof height (m). */
  half: number;
  halfWidth: number;
  roof: number;
}

function smooth(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Front and back of the streaks' run (car space z, m). */
export function streakSpan(shape: StreakShape): { front: number; back: number } {
  return { front: shape.half + DRAFT_STREAKS.reach, back: -shape.half - DRAFT_STREAKS.trail };
}

/** The cone's scale at z: narrow off the car ahead, the body's size round it, opening behind. */
export function coneScale(shape: StreakShape, z: number): number {
  const { neck, flare, reach, trail } = DRAFT_STREAKS;
  const open = smooth(shape.half + reach * 0.85, shape.half - 0.3, z);
  const behind = smooth(-shape.half, -shape.half - trail, z);
  return (neck + (1 - neck) * open) * (1 + flare * behind);
}

/**
 * Where a streak passes at z (car space): `angle` round the car (0 over the roof, ±sweep down the sides), `out`
 * metres beyond the body's outline (0..spread).
 */
export function streakPoint(shape: StreakShape, z: number, angle: number, out: number, target = new THREE.Vector3()): THREE.Vector3 {
  const centre = shape.roof * 0.48;
  const a = shape.halfWidth + DRAFT_STREAKS.clearance + out;
  const b = shape.roof - centre + DRAFT_STREAKS.clearance + out;
  const scale = coneScale(shape, z);
  return target.set(Math.sin(angle) * a * scale, Math.max(DRAFT_STREAKS.floor, centre + Math.cos(angle) * b * scale), z);
}

/** How fast the air runs past the car (m/s) at a speed (km/h). */
export function airSpeed(speedKmh: number): number {
  return Math.max(DRAFT_STREAKS.minFlow, (speedKmh / 3.6) * DRAFT_STREAKS.flow);
}

/** A streak's length (m) at a speed (km/h). */
export function streakLength(speedKmh: number): number {
  return DRAFT_STREAKS.length + DRAFT_STREAKS.lengthPerSpeed * (speedKmh / 3.6);
}

/**
 * Brightness along a streak's run and its own length: `z` where it is (car space), `end` 0 at its bright head …
 * 1 at its tail, for a charge 0..1. Fades in off the car ahead and out behind the camera.
 */
export function streakFade(shape: StreakShape, z: number, end: number, charge: number): number {
  if (charge < DRAFT_STREAKS.minimum) return 0;
  const { front, back } = streakSpan(shape);
  const envelope = smooth(front, front - 3, z) * (1 - smooth(back + 4, back, z));
  return envelope * (1 - end) ** 1.4 * Math.min(1, charge) * DRAFT_STREAKS.strength;
}

export interface DraftStreaks {
  mesh: THREE.Mesh;
  setShape(shape: StreakShape): void;
  /** `charge` the slipstream 0..1, `speedKmh` the car's speed; the camera in the scene. */
  update(dt: number, charge: number, speedKmh: number, camera: THREE.Camera): void;
  dispose(): void;
}

export function createDraftStreaks(): DraftStreaks {
  const { count, segments } = DRAFT_STREAKS;
  const geometry = new THREE.BufferGeometry();
  // Per vertex: (end 0 head … 1 tail, side ±1, angle, out) and (phase, pace, brightness, unused).
  const streak: number[] = [];
  const seeds: number[] = [];
  const index: number[] = [];
  const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < count; i++) {
    // Even round the car with jitter; more of them close to the body than far out.
    const share = (i + hash(i * 3.1)) / count;
    const angle = (share * 2 - 1) * DRAFT_STREAKS.sweep;
    const out = DRAFT_STREAKS.spread * hash(i * 7.7 + 1) ** 1.6;
    const phase = hash(i * 13.3 + 2);
    const pace = 0.85 + 0.3 * hash(i * 5.9 + 3);
    const bright = 0.55 + 0.45 * hash(i * 9.2 + 4);
    const base = streak.length / 4;
    for (let segment = 0; segment <= segments; segment++) {
      const end = segment / segments;
      streak.push(end, -1, angle, out, end, 1, angle, out);
      seeds.push(phase, pace, bright, 0, phase, pace, bright, 0);
    }
    for (let segment = 0; segment < segments; segment++) {
      const a = base + segment * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  geometry.setAttribute('streak', new THREE.Float32BufferAttribute(streak, 4));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 4));
  // Positions are made in the shader; a dummy attribute keeps three's checks happy.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(streak.length / 4 * 3), 3));
  geometry.setIndex(index);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
  const uniforms = {
    shape: { value: new THREE.Vector4(2.2, 0.9, 1.25, 0) },
    cameraLocal: { value: new THREE.Vector3() },
    charge: { value: 0 },
    travel: { value: 0 },
    lengthM: { value: 2 },
    color: { value: new THREE.Color(DRAFT_STREAKS.color) },
  };
  const { reach, trail, clearance, floor, neck, flare } = DRAFT_STREAKS;
  const f = (value: number, digits = 3) => value.toFixed(digits);
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec4 streak;
      attribute vec4 seed;
      uniform vec4 shape;
      uniform vec3 cameraLocal;
      uniform float travel;
      uniform float lengthM;
      varying float vEnd;
      varying float vSide;
      varying float vFade;
      float smoothR(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
      vec3 streakPoint(float z, float angle, float outward) {
        float half_ = shape.x, halfWidth = shape.y, roof = shape.z;
        float centre = roof * 0.48;
        float a = halfWidth + ${f(clearance)} + outward;
        float b = roof - centre + ${f(clearance)} + outward;
        float open = smoothR(half_ + ${f(reach * 0.85)}, half_ - 0.3, z);
        float behind = smoothR(-half_, -half_ - ${f(trail)}, z);
        float scale = (${f(neck)} + ${f(1 - neck)} * open) * (1.0 + ${f(flare)} * behind);
        return vec3(sin(angle) * a * scale, max(${f(floor)}, centre + cos(angle) * b * scale), z);
      }
      void main() {
        float front = shape.x + ${f(reach)};
        float back = -shape.x - ${f(trail)};
        float span = front - back;
        // The head runs from the front to the back, over and over; the tail trails toward where it came from.
        float head = front - fract(seed.x + travel * seed.y / span) * span;
        // Each streak's own length, 0.75…1.25 of the speed's, longer for the faster ones.
        float z = head + streak.x * lengthM * (0.75 + 0.5 * (seed.y - 0.85) / 0.3);
        vec3 p = streakPoint(z, streak.z, streak.w);
        vec3 along = streakPoint(z + 0.05, streak.z, streak.w) - streakPoint(z - 0.05, streak.z, streak.w);
        vec3 toCamera = cameraLocal - p;
        // Gone before they get near the lens: up close a thin streak would be a thick bar across the view.
        float near = smoothR(1.6, 4.2, length(toCamera));
        // Guarded: a NaN here, or in the colour, would spread over the whole frame through the bloom.
        vec3 side = cross(normalize(along), normalize(toCamera));
        vec3 across = length(side) > 1e-5 ? normalize(side) : vec3(1.0, 0.0, 0.0);
        p += across * streak.y * ${f(DRAFT_STREAKS.width)} * (1.0 - 0.6 * streak.x);
        float envelope = smoothR(front, front - 3.0, z) * (1.0 - smoothR(back + 4.0, back, z));
        vFade = envelope * near * seed.z;
        vEnd = streak.x;
        vSide = streak.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float charge;
      uniform vec3 color;
      varying float vEnd;
      varying float vSide;
      varying float vFade;
      float smoothR(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
      void main() {
        // Bright head, fading tail, soft edges.
        // max(): the interpolated end can land a hair over 1, and pow() of a negative is NaN.
        float head = pow(max(0.0, 1.0 - vEnd), 1.4);
        float edge = 1.0 - smoothR(0.35, 1.0, abs(vSide));
        float alpha = head * edge * vFade * charge * ${f(DRAFT_STREAKS.strength)};
        if (alpha < 0.004) discard;
        // Additive with the source's alpha: the colour goes in once, scaled by alpha.
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'draft-streaks';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  let shown = 0;
  return {
    mesh,
    setShape(shape) { uniforms.shape.value.set(shape.half, shape.halfWidth, shape.roof, 0); },
    update(dt, charge, speedKmh, camera) {
      // A quick fade in and out, so the streaks do not blink on a charge that hovers at the edge.
      const goal = charge >= DRAFT_STREAKS.minimum ? Math.min(1, charge) : 0;
      shown += (goal - shown) * (1 - Math.exp(-(goal > shown ? 6 : 3) * Math.max(0, dt)));
      mesh.visible = shown > 0.01;
      if (!mesh.visible) return;
      uniforms.charge.value = shown;
      uniforms.travel.value = (uniforms.travel.value + Math.max(0, dt) * airSpeed(speedKmh)) % 100000;
      uniforms.lengthM.value = streakLength(speedKmh);
      mesh.updateWorldMatrix(true, false);
      uniforms.cameraLocal.value.copy(camera.position);
      mesh.worldToLocal(uniforms.cameraLocal.value);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
