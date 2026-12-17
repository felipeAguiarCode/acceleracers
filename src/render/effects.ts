/**
 * Arcade drift and speed effects, each one instanced draw call:
 * - smoke: tapered manga-style tyre jets thrown back off each
 *   rear tyre's contact patch (laid continuously between frames, so the two plumes never break into dots), opening
 *   into cel-shaded billows that spread low over the road (a held drift leaves a smoke
 *   corridor); puffs fade softly where they meet the road instead of cutting a hard line into it;
 * - sparks: stretched additive streaks with gravity and bounces (Crazy Taxi style from the wheels, rail scrapes,
 *   crashes);
 * - flames: bright, tinted trails from the contact patches, with embers and a flickering light;
 * - wind streaks: NFS Underground-style white streaks in 3D around the camera that rush past at speed.
 * Everything builds up with time, smoothly: the smoke starts thin and thickens over the first seconds of a drift,
 * and a held (or linked) drift heats the rear wheels up: sparks first, then small licks of flame, then the full
 * fire. A higher multiplier or style rank heats them faster; between drifts they cool off slowly and the flames die
 * down instead of vanishing.
 */
import * as THREE from 'three';
import { ARCADE_FLAME_FRAGMENT } from './arcadeFlame';
import { SMOKE_ATLAS, SMOKE_VARIANTS, createSmokeAtlas } from './smokeAtlas';

export interface EffectsFrame {
  /** Emission allowed (racing). */
  active: boolean;
  /** World positions of the tyre contact points: rear-left, rear-right, front-left, front-right. */
  wheels: THREE.Vector3[];
  forward: THREE.Vector3;
  right: THREE.Vector3;
  /** Car velocity in world space (m/s). */
  velocity: THREE.Vector3;
  speedKmh: number;
  /** Right-positive drift angle (rad). */
  slip: number;
  drifting: boolean;
  /** OutRun uses the outside front contact patch as a third source through a drift. */
  outrun?: boolean;
  steering?: number;
  /** Drift multiplier (a higher one heats the tyres up faster). */
  multiplier: number;
  /** Style rank −1..6 (D..SSS): a higher rank heats the tyres up a little faster. */
  styleRank: number;
  throttle: number;
  /** Hard braking above ~80 km/h (lock-up smoke). */
  braking: boolean;
  /** Launch wheelspin 0..1 off the start lights (R180): rear tyre smoke even at low speed. */
  wheelspin?: number;
  offRoad: boolean;
  /** Heat builds up (sparks → flames → fire) only for the player's car in a race. */
  heat?: boolean;
  /** Touching a rail, and on which side of the car (+1 = right). */
  scraping: boolean;
  scrapeSide: number;
  scrapePoint?: THREE.Vector3;
  /** Smoke colour of the current stage light (white on the Riviera, golden at sunset). */
  smokeColor: THREE.Color;
  /** World direction toward the sun, to light the smoke. */
  sunDirection?: THREE.Vector3;
  camera: THREE.Camera;
  /**
   * Two-wheel driving: grounded side (+1 right wheels), lean 0..1, apparent underbody scrape 0..1 and how
   * unsettled it is 0..1. Lifted wheels make no smoke; the grounded sill throws sparks when it scrapes.
   */
  twoWheel?: { side: number; lean: number; scrape: number; unsettled: number };
}

const MAX = {
  smoke: { high: 1500, low: 520 },
  sparks: { high: 840, low: 300 },
  flames: { high: 200, low: 90 },
  wind: { high: 160, low: 70 },
};

export const EFFECTS = {
  /** Smoke billows per second per rear wheel at full drift. */
  smokeRate: { high: 58, low: 24 },
  /** Tyre jets: small dense puffs per second per rear wheel at full drift, their life (s), size and swell (m). */
  jetRate: { high: 120, low: 48 },
  jetLife: [0.55, 1.05] as const,
  jetSize: [0.26, 0.42] as const,
  jetGrow: [1.5, 2.3] as const,
  smokeLife: [1.55, 2.75] as const,
  smokeSize: [0.9, 1.5] as const,
  smokeGrow: [2.7, 4.8] as const,
  /** Spark streaks and flame licks per second per rear wheel at full heat. */
  sparkRate: { high: 70, low: 30 },
  flameRate: { high: 51, low: 27 },
  /** Smoke: share at the start of a drift and the seconds it takes to thicken fully (and to thin out again). */
  smokeStart: 0.22,
  smokeBuildTime: 3.5,
  smokeFadeTime: 1.4,
  /**
   * Heat: seconds of drifting at ×1 to reach full fire (a higher multiplier and style rank go faster), seconds to
   * cool down from full, and the heat ranges where sparks and then flames fade in (flames reach today's fire at 1).
   */
  burnTime: 11,
  burnCoolTime: 4.5,
  sparkHeat: [0.08, 0.34] as const,
  flameHeat: [0.36, 1] as const,
  /** Wind streaks: speed range, tube around the camera path (m) and streak stretch (s). */
  windStart: 110,
  windFull: 300,
  windRadius: [2.0, 8] as const,
  windStretch: 0.07,
};

import { content } from '../content/catalog';
for (const tier of ['high', 'low'] as const) {
  EFFECTS.smokeRate[tier] *= content.effects.smoke ?? 1;
  EFFECTS.sparkRate[tier] *= content.effects.sparks ?? 1;
  EFFECTS.flameRate[tier] *= content.effects.fire ?? 1;
}

const SMOKE_SHADE = new THREE.Color('#a5a7ad');
const DUST = new THREE.Color('#d9c29a');
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const smooth = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** Plumes stretch away from the point of emission in world space and turn their width toward the camera. */
const FLAME_VERTEX = /* glsl */`
attribute vec3 iPos;
attribute vec3 iVel; // vector from root to tip of the plume
attribute vec4 iData; // width, opacity, phase, age
varying vec2 vUv;
varying float vOpacity;
varying float vPhase;
varying float vAge;
varying float vTyreDepth;
void main() {
  vUv = vec2(position.x * 2.0, position.y + 0.5);
  vec4 root = viewMatrix * vec4(iPos, 1.0);
  vec3 axis = mat3(viewMatrix) * iVel;
  vec2 side = vec2(axis.y, -axis.x);
  float span = length(side);
  side = span > 0.0001 ? side / span : vec2(1.0, 0.0);
  vec4 mv = root + vec4(axis * vUv.y, 0.0);
  mv.xy += side * position.x * iData.x;
  vTyreDepth = -mv.z;
  vOpacity = iData.y;
  vPhase = iData.z;
  vAge = iData.w;
  gl_Position = projectionMatrix * mv;
  if (root.z > -0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}`;

/** Smoke puffs: billboards rotated per particle, sampling one cell of the procedural atlas. */
const SMOKE_VERTEX = /* glsl */`
attribute vec3 iPos;
attribute vec4 iData; // size, alpha, rotation, variant + shade (fract)
attribute float iGround; // road height under the puff
attribute vec2 iFlow; // horizontal travel direction for the ink strokes
varying vec2 vUv;
varying vec2 vCell;
varying float vAlpha;
varying float vShade;
varying float vFade;
varying float vHeight;
varying vec2 vRot;
uniform vec2 uGrid;
void main() {
  vUv = position.xy + 0.5;
  float variant = floor(iData.w);
  vShade = fract(iData.w);
  vCell = vec2(mod(variant, uGrid.x), floor(variant / uGrid.x));
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float angle = iData.z;
  if (variant > 5.5) {
    vec3 direction = mat3(viewMatrix) * vec3(iFlow.x, 0.0, iFlow.y);
    vec2 projected = direction.xy + mv.xy * (direction.z / max(1.0, -mv.z));
    if (dot(projected, projected) > 0.0001) angle += atan(projected.y, projected.x);
  }
  float c = cos(angle), s = sin(angle);
  vRot = vec2(c, s);
  vec2 corner = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  mv.xy += corner * iData.x;
  // Height of this corner above the road (the view-space offset taken back to world space).
  vHeight = iPos.y - iGround + dot(viewMatrix[1].xy, corner * iData.x); // world up in view space . offset
  vFade = smoothstep(1.4, 6.0, -mv.z);
  vAlpha = iData.y;
  gl_Position = projectionMatrix * mv;
  // R293: a puff that cannot show (dead, or faded out against the camera, where it would fill the whole view)
  // is clipped whole here: the fragment stage would only have thrown every one of its pixels away.
  if (vAlpha * vFade < 0.004) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
}`;

/**
 * Cel smoke: coverage from the atlas, three flat tones from the atlas normal lit by the sun (view space), a
 * warm rim on the lit edge and an ink line around the silhouette.
 */
const SMOKE_FRAGMENT = /* glsl */`
uniform sampler2D uAtlas;
uniform vec2 uGrid;
uniform vec3 uSun;
uniform vec3 uLight;
uniform vec3 uMid;
uniform vec3 uShadow;
uniform vec3 uInk;
uniform vec3 uRim;
varying vec2 vUv;
varying vec2 vCell;
varying float vAlpha;
varying float vShade;
varying float vFade;
varying float vHeight;
varying vec2 vRot;
void main() {
  vec4 texel = texture2D(uAtlas, (vCell + vUv) / uGrid);
  float coverage = texel.a;
  float density = texel.b;
  if (coverage < 0.05 || vHeight < -0.02) discard;
  // Normal in screen space: the quad is rotated by vRot, so rotate the stored normal with it.
  vec2 nt = texel.rg * 2.0 - 1.0;
  vec3 n = normalize(vec3(vRot.x * nt.x - vRot.y * nt.y, vRot.y * nt.x + vRot.x * nt.y, max(0.15, 1.0 - dot(nt, nt))));
  // Three readable tones, with a narrow antialiasing band at each transition.
  float light = dot(n, uSun) * 0.6 + density * 0.5;
  vec3 color = mix(uShadow, uMid, smoothstep(0.18, 0.27, light));
  color = mix(color, uLight, smoothstep(0.52, 0.68, light));
  // Sunlit rim on the thin edge facing the sun.
  float rim = (1.0 - smoothstep(0.08, 0.4, density)) * smoothstep(0.1, 0.5, dot(n.xy, uSun.xy));
  color = mix(color, uRim, rim * 0.45);
  color *= 0.92 + vShade * 0.1;
  float ink = (1.0 - smoothstep(0.14, 0.65, coverage)) * smoothstep(0.05, 0.18, coverage);
  color = mix(color, uInk, ink * 0.23);
  float stroke = step(5.5, vCell.x + vCell.y * uGrid.x);
  color = mix(color, mix(uLight, vec3(1.0), 0.19), stroke * 0.42);
  float body = smoothstep(0.04, mix(0.27, 0.14, stroke), density);
  float alpha = vAlpha * vFade * body * smoothstep(-0.02, 0.17, vHeight);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const STREAK_VERTEX = /* glsl */`
attribute vec3 iPos;
attribute vec3 iVel;
attribute vec3 iData; // width, alpha, heat
uniform float uStretch;
varying vec2 vUv;
varying float vAlpha;
varying float vHeat;
void main() {
  vec4 head = viewMatrix * vec4(iPos, 1.0);
  vec4 tail = viewMatrix * vec4(iPos - iVel * uStretch, 1.0);
  vec2 dir = head.xy - tail.xy;
  float len = length(dir);
  dir = len > 1e-5 ? dir / len : vec2(0.0, 1.0);
  vec4 mv = mix(tail, head, position.y + 0.5);
  // Keep the plane's front face toward the lens for every projected streak direction.
  mv.xy += vec2(dir.y, -dir.x) * position.x * iData.x;
  vUv = position.xy;
  vAlpha = iData.y;
  vHeat = iData.z;
  gl_Position = projectionMatrix * mv;
}`;

const STREAK_FRAGMENT = /* glsl */`
uniform vec3 uHot;
uniform vec3 uCore;
varying vec2 vUv;
varying float vAlpha;
varying float vHeat;
void main() {
  float across = 1.0 - abs(vUv.x) * 2.0;
  float along = vUv.y + 0.5;
  float alpha = across * smoothstep(0.0, 0.55, along) * vAlpha;
  if (alpha < 0.005) discard;
  vec3 color = mix(uHot, uCore, clamp(across * along * vHeat, 0.0, 1.0));
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Pool {
  mesh: THREE.Mesh;
  geometry: THREE.InstancedBufferGeometry;
  pos: Float32Array;
  data: Float32Array;
  vel?: Float32Array;
  count: number;
  cursor: number;
}

function createPool(count: number, dataSize: 3 | 4, material: THREE.ShaderMaterial, withVelocity: boolean, renderOrder: number): Pool {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  const pos = new Float32Array(count * 3);
  const data = new Float32Array(count * dataSize);
  geometry.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('iData', new THREE.InstancedBufferAttribute(data, dataSize).setUsage(THREE.DynamicDrawUsage));
  let vel: Float32Array | undefined;
  if (withVelocity) {
    vel = new Float32Array(count * 3);
    geometry.setAttribute('iVel', new THREE.InstancedBufferAttribute(vel, 3).setUsage(THREE.DynamicDrawUsage));
  }
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  return { mesh, geometry, pos, data, vel, count, cursor: 0 };
}

function markDirty(pool: Pool): void {
  (pool.geometry.getAttribute('iPos') as THREE.InstancedBufferAttribute).needsUpdate = true;
  (pool.geometry.getAttribute('iData') as THREE.InstancedBufferAttribute).needsUpdate = true;
  if (pool.vel) (pool.geometry.getAttribute('iVel') as THREE.InstancedBufferAttribute).needsUpdate = true;
}

interface Particle {
  alive: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number;
  size: number; grow: number; alpha: number; seed: number; ground: number; heat: number;
  /** Smoke only: rotation, spin (rad/s), atlas variant, brightness, growth rate and swirl phase. */
  rot: number; spin: number; variant: number; shade: number; growRate: number; swirl: number;
  flowX: number; flowZ: number;
}
interface FlameParticle extends Particle { trail: THREE.Vector3 }
const makeParticles = (count: number): Particle[] => Array.from({ length: count }, () => ({
  alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, grow: 1, alpha: 0, seed: 0, ground: 0, heat: 1,
  rot: 0, spin: 0, variant: 0, shade: 0, growRate: 2.4, swirl: 0, flowX: 0, flowZ: 0,
}));
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export interface DriftEffects {
  update(dt: number, frame: EffectsFrame): void;
  /** Big puffs from both rear wheels (drift entry, transfer, multiplier up). */
  smokeBurst(frame: EffectsFrame, puffs: number): void;
  /** A crash burst at the contact, with an optional direction away from the struck surface. */
  sparkBurst(position: THREE.Vector3, velocity: THREE.Vector3, count: number, away?: THREE.Vector3): void;
  /**
   * Guard rail impact: a short spark fan along the rail and back over the road
   * (`away`: unit direction from the rail toward the road; `severity` 0.35..1.4).
   */
  railShower(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, severity: number): void;
  /** Back on four wheels: a puff from the tyres that came down (+ a few sparks on a hard landing). */
  twoWheelLanding(frame: EffectsFrame, side: number, strength: number): void;
  /** A puff of grey dust and debris smoke at a hit. */
  dustBurst(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, count: number): void;
  /**
   * R338: one puff at a world point: a wreck's skidding tyres, its crashed engine, the player's dented hood. `size`
   * the puff's start (it grows ×2.5), `shade` 0 black … 1 white, `alpha` its opacity, `life` in seconds.
   */
  smokePuff(position: THREE.Vector3, velocity: THREE.Vector3, size: number, shade: number, alpha: number, life: number): void;
  setQuality(quality: 'high' | 'low'): void;
  setFlameColor(color: THREE.Color): void;
  /**
   * R293: smoke density 0.4..1 from the frame-rate governor's lightest steps. Fewer billows, each a little more
   * opaque, so the drift's smoke corridor reads the same while the GPU blends fewer layers of it.
   */
  setDensity(density: number): void;
  reset(): void;
  readonly light: THREE.PointLight;
  stats(): { smoke: number; sparks: number; flames: number; wind: number; build: number; heat: number };
  /** Smoke build-up and wheel heat, 0..1 (tyre marks darken with the build-up). */
  levels(): { build: number; heat: number };
  dispose(): void;
}

export function createDriftEffects(scene: THREE.Scene): DriftEffects {
  let quality: 'high' | 'low' = 'high';
  const atlas = createSmokeAtlas();
  const smokeMaterial = new THREE.ShaderMaterial({
    vertexShader: SMOKE_VERTEX, fragmentShader: SMOKE_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      uAtlas: { value: atlas },
      uGrid: { value: new THREE.Vector2(SMOKE_ATLAS.columns, SMOKE_ATLAS.rows) },
      uSun: { value: new THREE.Vector3(-0.5, 0.7, 0.5).normalize() },
      uLight: { value: new THREE.Color('#ffffff') },
      uMid: { value: new THREE.Color('#e4e9f1') },
      uShadow: { value: new THREE.Color('#b9c4d6') },
      uInk: { value: new THREE.Color('#4a536a') },
      uRim: { value: new THREE.Color('#fff1cf') },
    },
  });
  const flameMaterial = new THREE.ShaderMaterial({
    defines: { TYRE_FLAME: 1 },
    uniforms: { uFlame: { value: new THREE.Color('#ff7624') }, uJet: { value: 0 } },
    vertexShader: FLAME_VERTEX, fragmentShader: ARCADE_FLAME_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
  });
  const sparkMaterial = new THREE.ShaderMaterial({
    // Normal blending: additive sparks vanish over white smoke; these stay hot orange/yellow anywhere.
    vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uStretch: { value: 0.079 }, uHot: { value: new THREE.Color('#ff7615').multiplyScalar(1.25) }, uCore: { value: new THREE.Color('#fff5b9').multiplyScalar(1.48) } },
  });
  const windMaterial = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uStretch: { value: EFFECTS.windStretch }, uHot: { value: new THREE.Color('#ffffff') }, uCore: { value: new THREE.Color('#ffffff') } },
  });
  const smokePool = createPool(MAX.smoke.high, 4, smokeMaterial, false, 5);
  const smokeGround = new Float32Array(MAX.smoke.high);
  const smokeGroundAttribute = new THREE.InstancedBufferAttribute(smokeGround, 1).setUsage(THREE.DynamicDrawUsage);
  smokePool.geometry.setAttribute('iGround', smokeGroundAttribute);
  const smokeFlow = new Float32Array(MAX.smoke.high * 2);
  const smokeFlowAttribute = new THREE.InstancedBufferAttribute(smokeFlow, 2).setUsage(THREE.DynamicDrawUsage);
  smokePool.geometry.setAttribute('iFlow', smokeFlowAttribute);
  const flamePool = createPool(MAX.flames.high, 4, flameMaterial, true, 7);
  flamePool.geometry.name = 'tyre-flame-trails';
  flamePool.geometry.instanceCount = 0;
  const sparkPool = createPool(MAX.sparks.high, 3, sparkMaterial, true, 8);
  const windPool = createPool(MAX.wind.high, 3, windMaterial, true, 9);
  const smoke = makeParticles(MAX.smoke.high);
  const flames: FlameParticle[] = makeParticles(MAX.flames.high).map(particle => ({ ...particle, trail: new THREE.Vector3() }));
  const sparks = makeParticles(MAX.sparks.high);
  const wind = makeParticles(MAX.wind.high);
  scene.add(smokePool.mesh, flamePool.mesh, sparkPool.mesh, windPool.mesh);
  const light = new THREE.PointLight(0xff7a2a, 0, 9, 1.6);
  scene.add(light);
  const carry = { smoke: [0, 0, 0, 0], jets: [0, 0, 0, 0], sparks: [0, 0], flames: [0, 0, 0, 0], wind: 0, scrape: 0, underbody: 0 };
  const lastWheels = Array.from({ length: 4 }, () => new THREE.Vector3());
  let lastWheelsValid = false;
  const lastScrapePoint = new THREE.Vector3();
  let hasScrapePoint = false;
  const along = new THREE.Vector3();
  const flameFlow = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();
  const cameraForward = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let flicker = 0;
  let smokeBuild = 0;
  let heat = 0;
  let tyreFlare = 0;
  let flareWait = 0;
  /** R293: share of the billows emitted, and how much more opaque each one is to make up for the rest. */
  let density = 1;
  let densityAlpha = 1;

  const limit = (kind: keyof typeof MAX) => MAX[kind][quality];
  function take<T extends Particle>(list: T[], pool: Pool, kind: keyof typeof MAX): T {
    const max = limit(kind);
    const particle = list[pool.cursor % max];
    pool.cursor = (pool.cursor + 1) % max;
    return particle;
  }

  /**
   * One smoke puff. Kinds: billows (most), dense balls (entries, bursts) and quick wisps; a few darker
   * rubber-burn puffs; every puff gets its own shape, spin, growth rate, brightness and swirl.
   */
  function emitSmoke(frame: EffectsFrame, wheel: THREE.Vector3, side: number, strength: number, big = false): void {
    const p = take(smoke, smokePool, 'smoke');
    const roll = Math.random();
    const kind = big ? (roll < 0.6 ? 'ball' : 'billow') : roll < 0.48 ? 'billow' : roll < 0.64 ? 'ball' : 'wisp';
    p.alive = true;
    // Born just behind the tyre, low: the billows open out of the tyre jets.
    p.x = wheel.x - frame.forward.x * rand(0.3, 0.9) + rand(-0.2, 0.2);
    p.y = wheel.y + rand(0.1, 0.35);
    p.z = wheel.z - frame.forward.z * rand(0.3, 0.9) + rand(-0.2, 0.2);
    p.ground = wheel.y - 0.04;
    // Mostly left in place (tyre smoke does not travel with the car), rolled outward and up; a small throw keeps
    // the two rear plumes apart at first, and they merge as they swell.
    const out = side * rand(0.35, 1.5) * (big ? 1.9 : 1) * (kind === 'wisp' ? 1.5 : 1);
    const carry = kind === 'wisp' ? 0.32 : 0.14;
    p.vx = frame.velocity.x * carry + frame.right.x * out + rand(-0.9, 0.9);
    p.vy = rand(0.3, 1.1) * (big ? 1.5 : 1) * (kind === 'ball' ? 0.8 : 1);
    p.vz = frame.velocity.z * carry + frame.right.z * out + rand(-0.9, 0.9);
    p.age = 0;
    const lifeScale = kind === 'wisp' ? 0.45 : kind === 'ball' ? 1.1 : 1;
    p.life = rand(EFFECTS.smokeLife[0], EFFECTS.smokeLife[1]) * (0.75 + 0.25 * strength) * lifeScale;
    p.size = rand(EFFECTS.smokeSize[0], EFFECTS.smokeSize[1]) * (big ? 1.6 : 1) * (kind === 'wisp' ? 0.8 : 1);
    p.grow = rand(EFFECTS.smokeGrow[0], EFFECTS.smokeGrow[1]) * (0.6 + 0.4 * strength) * (big ? 1.25 : 1) * (kind === 'ball' ? 0.85 : kind === 'wisp' ? 0.75 : 1);
    p.growRate = rand(1.6, 3.2) * (kind === 'wisp' ? 1.6 : 1);
    p.alpha = Math.min(0.95, (0.5 + 0.38 * strength) * (kind === 'wisp' ? 0.7 : 1) * densityAlpha);
    p.seed = Math.random();
    p.rot = kind === 'wisp' ? rand(-.26, .26) : Math.random() * Math.PI * 2;
    p.flowX = -frame.velocity.x + frame.right.x * out * 9;
    p.flowZ = -frame.velocity.z + frame.right.z * out * 9;
    p.spin = rand(-0.7, 0.7) * (kind === 'wisp' ? 1.8 : 1);
    p.variant = pick(SMOKE_VARIANTS[kind]);
    // A few darker rubber-burn puffs break up the white.
    p.shade = Math.random() < 0.12 ? rand(0, 0.25) : rand(0.55, 0.99);
    p.swirl = Math.random() * Math.PI * 2;
    p.heat = 1;
  }

  /**
   * One tyre jet puff, laid at `fraction` (0..1) of the way from last frame's wheel position to this one and aged
   * by the rest of the frame: a small dense round puff at the contact patch, thrown back off the spinning tyre,
   * that swells fast and hands over to the billows.
   */
  function emitJet(frame: EffectsFrame, from: THREE.Vector3, to: THREE.Vector3, fraction: number, dt: number, side: number, strength: number, steer = 0): void {
    const p = take(smoke, smokePool, 'smoke');
    along.copy(from).lerp(to, fraction);
    p.alive = true;
    p.x = along.x - frame.forward.x * 0.28 + rand(-0.07, 0.07);
    p.y = along.y + rand(0.06, 0.2);
    p.z = along.z - frame.forward.z * 0.28 + rand(-0.07, 0.07);
    p.ground = along.y - 0.04;
    const back = rand(1.2, 3.4), out = side * rand(0.1, 0.65) - Math.sin(steer) * back;
    p.vx = frame.velocity.x * rand(0.04, 0.12) - frame.forward.x * back + frame.right.x * out;
    p.vy = rand(0.2, 0.7);
    p.vz = frame.velocity.z * rand(0.04, 0.12) - frame.forward.z * back + frame.right.z * out;
    p.age = (1 - fraction) * dt;
    p.x += p.vx * p.age; p.y += p.vy * p.age; p.z += p.vz * p.age;
    p.life = rand(EFFECTS.jetLife[0], EFFECTS.jetLife[1]) * (0.7 + 0.3 * strength);
    p.size = rand(EFFECTS.jetSize[0], EFFECTS.jetSize[1]);
    p.grow = rand(EFFECTS.jetGrow[0], EFFECTS.jetGrow[1]) * (0.75 + 0.25 * strength);
    p.growRate = rand(3.2, 4.6);
    p.alpha = 0.7 + 0.28 * strength;
    p.seed = Math.random();
    const stylized = frame.drifting && frame.speedKmh > 45;
    p.rot = stylized ? rand(-.18, .18) : Math.random() * Math.PI * 2;
    p.flowX = -frame.velocity.x + frame.right.x * side * 10;
    p.flowZ = -frame.velocity.z + frame.right.z * side * 10;
    p.spin = stylized ? rand(-0.26, 0.26) : rand(-1.2, 1.2);
    p.variant = pick(stylized ? SMOKE_VARIANTS.wisp : SMOKE_VARIANTS.ball);
    p.shade = rand(0.78, 0.99);
    p.swirl = Math.random() * Math.PI * 2;
    p.heat = 1;
  }

  function emitSpark(x: number, y: number, z: number, vx: number, vy: number, vz: number, ground: number, life: number, width: number, heat = 1): void {
    const p = take(sparks, sparkPool, 'sparks');
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = width;
    p.ground = ground;
    p.heat = heat;
    p.alpha = 1;
  }

  /** One flame; `level` 0..1 grows it from a small lick to a full tongue of fire. */
  function emitFlame(frame: EffectsFrame, wheel: THREE.Vector3, level = 1): void {
    const p = take(flames, flamePool, 'flames');
    const length = rand(0.85, 1.5) * (0.39 + 0.61 * level) * (0.92 + 1.25 * smooth(50, 245, frame.speedKmh));
    const spread = rand(-0.18, 0.18) * length;
    p.alive = true;
    p.x = wheel.x - flameFlow.x * 0.12 + rand(-0.12, 0.12);
    p.y = wheel.y + rand(0.04, 0.16);
    p.z = wheel.z - flameFlow.z * 0.12 + rand(-0.12, 0.12);
    p.trail.set(-flameFlow.x * length + flameFlow.z * spread, rand(0.24, 0.58) + length * 0.14,
      -flameFlow.z * length - flameFlow.x * spread);
    p.vx = frame.velocity.x * 0.77 + rand(-0.4, 0.4);
    p.vy = rand(0.9, 2.2) * (0.45 + 0.55 * level);
    p.vz = frame.velocity.z * 0.77 + rand(-0.4, 0.4);
    p.age = 0;
    p.life = rand(0.14, 0.24) * (0.62 + 0.38 * level);
    p.size = rand(0.42, 0.83) * (0.43 + 0.57 * level);
    p.alpha = 0.75 + 0.25 * level;
    p.seed = Math.random();
  }

  function emitWind(frame: EffectsFrame, level: number): void {
    const p = take(wind, windPool, 'wind');
    const speed = frame.velocity.length();
    if (speed < 1) return;
    tmp.copy(frame.velocity).divideScalar(speed);
    // A ring around the travel axis ahead of the camera, kept off the car and mostly off the road surface.
    const angle = rand(-Math.PI * 0.95, Math.PI * 0.95) + Math.PI / 2;
    const radius = rand(EFFECTS.windRadius[0], EFFECTS.windRadius[1]);
    const lateral = Math.cos(angle) * radius;
    const up = Math.abs(Math.sin(angle)) * radius * 0.55 + 0.4;
    const ahead = rand(14, 40);
    p.alive = true;
    p.x = cameraPosition.x + tmp.x * ahead + frame.right.x * lateral;
    p.y = cameraPosition.y - 1.2 + up;
    p.z = cameraPosition.z + tmp.z * ahead + frame.right.z * lateral;
    // Static in the world: the streak is stretched by the car's own velocity (relative wind).
    p.vx = frame.velocity.x;
    p.vy = 0;
    p.vz = frame.velocity.z;
    p.age = 0;
    p.life = rand(0.3, 0.55);
    p.size = rand(0.03, 0.075);
    p.alpha = rand(0.18, 0.42) * (0.4 + 0.6 * level);
  }

  function writeSmoke(): number {
    const pool = smokePool;
    const max = limit('smoke');
    let alive = 0;
    for (let i = 0; i < pool.count; i++) {
      const p = smoke[i];
      const o3 = i * 3, o4 = i * 4;
      if (!p.alive || i >= max) { pool.data[o4] = 0; pool.data[o4 + 1] = 0; continue; }
      alive++;
      pool.pos[o3] = p.x; pool.pos[o3 + 1] = p.y; pool.pos[o3 + 2] = p.z;
      const t = p.age / p.life;
      smokeGround[i] = p.ground;
      smokeFlow[i * 2] = p.flowX;
      smokeFlow[i * 2 + 1] = p.flowZ;
      pool.data[o4] = p.size + (p.grow - p.size) * (1 - Math.exp(-p.growRate * p.age));
      pool.data[o4 + 1] = p.alpha * Math.min(1, p.age / 0.05) * (1 - t) ** 1.35;
      pool.data[o4 + 2] = p.rot;
      pool.data[o4 + 3] = p.variant + Math.min(0.999, p.shade);
    }
    pool.geometry.instanceCount = max;
    markDirty(pool);
    smokeGroundAttribute.needsUpdate = true;
    smokeFlowAttribute.needsUpdate = true;
    return alive;
  }

  function writeFlames(): number {
    const pool = flamePool;
    const max = limit('flames');
    let alive = 0;
    for (let i = 0; i < max; i++) {
      const p = flames[i];
      if (!p.alive) continue;
      const o3 = alive * 3, o4 = alive * 4;
      const t = p.age / p.life;
      const reach = 0.66 + 0.76 * t;
      pool.pos[o3] = p.x; pool.pos[o3 + 1] = p.y; pool.pos[o3 + 2] = p.z;
      pool.vel![o3] = p.trail.x * reach; pool.vel![o3 + 1] = p.trail.y; pool.vel![o3 + 2] = p.trail.z * reach;
      pool.data[o4] = p.size * (1 - t * 0.43);
      pool.data[o4 + 1] = p.alpha * (1 - t * t) ** 1.1;
      pool.data[o4 + 2] = p.seed;
      pool.data[o4 + 3] = t;
      alive++;
    }
    pool.geometry.instanceCount = alive;
    if (alive > 0) markDirty(pool);
    return alive;
  }

  function writeStreaks(list: Particle[], pool: Pool, kind: 'sparks' | 'wind'): number {
    const max = limit(kind);
    let alive = 0;
    for (let i = 0; i < pool.count; i++) {
      const p = list[i];
      const o3 = i * 3;
      if (!p.alive || i >= max) { pool.data[o3] = 0; pool.data[o3 + 1] = 0; continue; }
      alive++;
      pool.pos[o3] = p.x; pool.pos[o3 + 1] = p.y; pool.pos[o3 + 2] = p.z;
      pool.vel![o3] = p.vx; pool.vel![o3 + 1] = p.vy; pool.vel![o3 + 2] = p.vz;
      const t = p.age / p.life;
      pool.data[o3] = p.size;
      pool.data[o3 + 1] = kind === 'wind' ? p.alpha * Math.min(1, t * 5) * Math.min(1, (1 - t) * 3) : p.alpha * (1 - t * t);
      pool.data[o3 + 2] = kind === 'wind' ? 1 : p.heat * (1 - t * 0.6);
    }
    pool.geometry.instanceCount = max;
    markDirty(pool);
    return alive;
  }

  const counts = { smoke: 0, sparks: 0, flames: 0, wind: 0 };

  return {
    setFlameColor(color) {
      flameMaterial.uniforms.uFlame.value.copy(color);
      light.color.copy(color);
    },
    light,
    update(rawDt, frame) {
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      frame.camera.getWorldPosition(cameraPosition);
      frame.camera.getWorldDirection(cameraForward);
      const uniforms = smokeMaterial.uniforms;
      uniforms.uLight.value.copy(frame.smokeColor);
      uniforms.uMid.value.copy(frame.smokeColor).multiplyScalar(0.95).lerp(SMOKE_SHADE, 0.08);
      uniforms.uShadow.value.copy(frame.smokeColor).multiplyScalar(0.86).lerp(SMOKE_SHADE, 0.22);
      if (frame.sunDirection) uniforms.uSun.value.copy(frame.sunDirection).transformDirection(frame.camera.matrixWorldInverse);
      const [rl, rr, fl, fr] = frame.wheels;
      if (frame.active && dt > 0) {
        const slip = Math.abs(frame.slip);
        const pace = smooth(45, 200, frame.speedKmh);
        const sliding = frame.drifting && frame.speedKmh > 45;
        // Build-up: thin smoke at the start of a drift, thick after a few seconds; heat climbs over a long drift.
        smokeBuild = sliding ? Math.min(1, smokeBuild + dt / EFFECTS.smokeBuildTime) : Math.max(0, smokeBuild - dt / EFFECTS.smokeFadeTime);
        const heatRate = (0.75 + 0.12 * (frame.multiplier - 1)) * (1 + 0.06 * Math.max(0, frame.styleRank)) * (0.6 + 0.4 * pace) / EFFECTS.burnTime;
        heat = frame.heat && sliding ? Math.min(1, heat + heatRate * dt) : Math.max(0, heat - dt / EFFECTS.burnCoolTime);
        const thickness = EFFECTS.smokeStart + (1 - EFFECTS.smokeStart) * smooth(0, 1, smokeBuild);
        // Drift smoke, plus lighter smoke from a sliding grip turn, a lock-up or the shoulder (dust).
        let strength = 0;
        if (sliding) strength = Math.max(0.45, Math.min(1, slip / 0.45)) * (0.4 + 0.6 * pace) * (0.75 + 0.25 * frame.throttle) * thickness;
        else if (slip > 0.1 && frame.speedKmh > 70) strength = 0.3 * smooth(0.1, 0.3, slip);
        if (frame.braking) strength = Math.max(strength, 0.32);
        if (frame.wheelspin) strength = Math.max(strength, 0.8 * frame.wheelspin);
        const dust = frame.offRoad && frame.speedKmh > 40;
        if (dust) strength = Math.max(strength, 0.4 * pace);
        if (!lastWheelsValid || lastWheels[0].distanceToSquared(rl) > 16) {
          lastWheels.forEach((point, index) => point.copy(frame.wheels[index]));
        }
        // Two wheels: the lifted pair makes no smoke at all (wheel side −1 = left, +1 = right).
        const tipped = frame.twoWheel && frame.twoWheel.lean > 0.35 ? frame.twoWheel : null;
        const lifted = (wheelSide: number) => tipped !== null && wheelSide === -tipped.side;
        const driftSide = Math.sign(frame.slip) || 1;
        const frontDrift = frame.outrun && sliding && slip > 0.15 ? (driftSide < 0 ? 2 : 3) : -1;
        const frontShare = smooth(0.15, 0.7, slip);
        if (tipped && strength < 0.3 && frame.speedKmh > 60) {
          // A little smoke off the grounded tyres while it works to keep its balance.
          strength = Math.max(strength, 0.32 * smooth(0.15, 0.8, tipped.unsettled));
        }
        if (strength > 0) {
          const rate = EFFECTS.smokeRate[quality] * density * strength * (1 + 0.12 * (frame.multiplier - 1));
          const jetRate = EFFECTS.jetRate[quality] * Math.min(1, strength * 1.25);
          frame.wheels.forEach((wheel, index) => {
            const side = index % 2 === 0 ? -1 : 1;
            const share = index < 2 ? 1 : index === frontDrift ? 0.55 * frontShare : 0;
            if (!share || lifted(side)) { carry.jets[index] = 0; return; }
            const before = carry.jets[index];
            carry.jets[index] += jetRate * share * dt;
            const count = Math.floor(carry.jets[index]);
            for (let k = 0; k < count; k++) {
              const fraction = Math.min(1, (k + 1 - before) / Math.max(1e-6, carry.jets[index] - before));
              emitJet(frame, lastWheels[index], wheel, fraction, dt, side, strength * share, index === frontDrift ? (frame.steering ?? 0) * 0.42 : 0);
            }
            carry.jets[index] -= count;
          });
          frame.wheels.forEach((wheel, index) => {
            const wheelSide = index % 2 === 0 ? -1 : 1;
            const share = index < 2 ? 1 : index === frontDrift ? 0.65 * frontShare
              : frame.braking || (frontDrift < 0 && frame.drifting && slip > 0.85) ? 0.25 : 0;
            if (!share || lifted(wheelSide)) { carry.smoke[index] = 0; return; }
            carry.smoke[index] += rate * share * dt;
            while (carry.smoke[index] >= 1) {
              // Smoke rolls out of the slide's outer side the most.
              emitSmoke(frame, wheel, wheelSide === driftSide ? wheelSide : wheelSide * 0.4, strength * share);
              carry.smoke[index] -= 1;
            }
          });
        }
        if (dust) {
          smokeMaterial.uniforms.uLight.value.lerp(DUST, 0.6);
          smokeMaterial.uniforms.uMid.value.lerp(DUST, 0.6);
          smokeMaterial.uniforms.uShadow.value.lerp(DUST, 0.5);
        }
        // Heat stages, cross-fading: sparks fade in first, then small flames that grow into the full fire.
        tyreFlare *= Math.exp(-8 * dt);
        flareWait = Math.max(0, flareWait - dt);
        const traction = smooth(0.17, 0.46, slip) * smooth(85, 185, frame.speedKmh);
        if (frame.heat && sliding && !dust && heat > 0.15 && traction > 0.2 && flareWait === 0) {
          const side = lifted(driftSide) ? -driftSide : driftSide;
          const wheel = side < 0 ? rl : rr;
          tyreFlare = traction * (0.39 + 0.61 * heat);
          flareWait = rand(0.55, 1.25) / (0.7 + 0.45 * heat);
          const count = Math.ceil((quality === 'high' ? 18 : 9) * (0.55 + tyreFlare));
          for (let i = 0; i < count; i++) {
            const trail = rand(5, 17), fan = side * rand(1.2, 8);
            emitSpark(wheel.x, wheel.y + 0.06, wheel.z,
              frame.velocity.x * 0.47 - frame.forward.x * trail + frame.right.x * fan, rand(0.9, 4.4),
              frame.velocity.z * 0.47 - frame.forward.z * trail + frame.right.z * fan,
              wheel.y, rand(0.19, 0.43), rand(0.025, 0.07), 1);
          }
        }
        const sparkLevel = smooth(EFFECTS.sparkHeat[0], EFFECTS.sparkHeat[1], heat);
        const flameHeat = smooth(EFFECTS.flameHeat[0], EFFECTS.flameHeat[1], heat);
        const flameLevel = Math.min(1, flameHeat * (0.73 + tyreFlare * 0.77));
        if (sparkLevel > 0.01 && sliding) {
          const rate = EFFECTS.sparkRate[quality] * sparkLevel * (1 + 0.6 * flameLevel) * (0.6 + 0.4 * pace);
          [rl, rr].forEach((wheel, index) => {
            if (lifted(index ? 1 : -1)) { carry.sparks[index] = 0; return; }
            carry.sparks[index] += rate * dt;
            while (carry.sparks[index] >= 1) {
              const side = index === 0 ? -1 : 1;
              const back = rand(3, 9), out = rand(0.5, 4) * side, up = rand(1.5, 5);
              emitSpark(wheel.x, wheel.y + 0.08, wheel.z,
                frame.velocity.x * 0.55 - frame.forward.x * back + frame.right.x * out,
                up,
                frame.velocity.z * 0.55 - frame.forward.z * back + frame.right.z * out,
                wheel.y, rand(0.3, 0.6), rand(0.035, 0.07));
              carry.sparks[index] -= 1;
            }
          });
        }
        if (flameLevel > 0.01) {
          flameFlow.set(frame.velocity.x, 0, frame.velocity.z);
          if (flameFlow.lengthSq() < 1) flameFlow.set(frame.forward.x, 0, frame.forward.z);
          flameFlow.normalize();
          frame.wheels.forEach((wheel, index) => {
            const share = index < 2 ? 1 : index === frontDrift ? 0.63 * frontShare : 0;
            if (!share || lifted(index % 2 === 0 ? -1 : 1)) { carry.flames[index] = 0; return; }
            // Fill the distance travelled this frame so the trails stay continuous at speed.
            const before = carry.flames[index];
            const emitted = EFFECTS.flameRate[quality] * flameLevel ** 0.8 * share * dt;
            carry.flames[index] += emitted;
            const count = Math.floor(carry.flames[index]);
            for (let k = 0; k < count; k++) {
              const fraction = Math.min(1, (k + 1 - before) / emitted);
              emitFlame(frame, tmp.copy(lastWheels[index]).lerp(wheel, fraction), flameLevel * share);
            }
            carry.flames[index] -= count;
            // Embers drifting up out of the fire.
            if (Math.random() < 14 * flameLevel * share * dt) emitSpark(wheel.x, wheel.y + 0.4, wheel.z, frame.velocity.x * 0.7 + rand(-1, 1), rand(2, 4.5), frame.velocity.z * 0.7 + rand(-1, 1), wheel.y - 5, rand(0.5, 0.9), rand(0.025, 0.045), 0.6);
          });
        }
        // Two wheels: the grounded sill touches the road when the body sways to the limit, on the weight transfer
        // and when unsettled: yellow-white sparks thrown back off that side, streaking longer the faster it goes.
        const ground = frame.twoWheel;
        if (ground && ground.lean > 0.3 && ground.scrape > 0.02) {
          const level = ground.scrape * smooth(55, 250, frame.speedKmh) * Math.min(1, ground.lean * 1.4);
          carry.underbody += (quality === 'high' ? 300 : 120) * level * dt;
          const [back, front] = ground.side > 0 ? [rr, fr] : [rl, fl];
          while (carry.underbody >= 1) {
            tmp.copy(back).lerp(front, Math.random() * 0.9).addScaledVector(frame.right, -ground.side * rand(0.05, 0.22));
            const throwBack = rand(3, 10), out = rand(0.3, 3) * ground.side;
            emitSpark(tmp.x, tmp.y + 0.05, tmp.z,
              frame.velocity.x * 0.6 - frame.forward.x * throwBack + frame.right.x * out,
              rand(0.6, 3.2),
              frame.velocity.z * 0.6 - frame.forward.z * throwBack + frame.right.z * out,
              tmp.y, rand(0.22, 0.55), rand(0.03, 0.06), rand(0.9, 1.25));
            carry.underbody -= 1;
          }
        } else carry.underbody = 0;
        // Sweep the emitter along the contact between frames so the jet follows the rail at speed.
        const contact = frame.scrapePoint;
        if (contact && frame.speedKmh > 12) {
          const pace = smooth(12, 245, frame.speedKmh);
          const side = frame.scrapeSide || 1;
          const rate = (quality === 'high' ? 520 : 215) * (0.45 + 0.55 * pace) * (frame.scraping ? 1 : 0.64);
          carry.scrape += rate * dt;
          const count = Math.floor(carry.scrape);
          carry.scrape -= count;
          if (!hasScrapePoint || lastScrapePoint.distanceToSquared(contact) > 64) lastScrapePoint.copy(contact);
          for (let i = 0; i < count; i++) {
            const spray = i % 3 === 0;
            const scatter = spray ? rand(7, 20) : rand(0.8, 6.5);
            const momentum = spray ? rand(-0.12, 0.35) : rand(0.29, 0.64);
            tmp.copy(lastScrapePoint).lerp(contact, (i + 0.5) / count);
            emitSpark(tmp.x, tmp.y + rand(-0.045, 0.045), tmp.z,
              frame.velocity.x * momentum - frame.right.x * side * scatter,
              spray ? rand(2, 11) : rand(0.6, 4.2), frame.velocity.z * momentum - frame.right.z * side * scatter,
              tmp.y - 0.42, rand(0.23, 0.58), spray ? rand(0.045, 0.10) : rand(0.027, 0.064), spray ? 2.6 : 1.6);
          }
          lastScrapePoint.copy(contact);
          hasScrapePoint = true;
        } else {
          carry.scrape = 0;
          hasScrapePoint = false;
        }
        // Wind streaks rushing past at speed (more and longer the faster you go).
        const windLevel = smooth(EFFECTS.windStart, EFFECTS.windFull, frame.speedKmh);
        if (windLevel > 0.01) {
          carry.wind += (quality === 'high' ? 190 : 85) * windLevel ** 1.3 * dt;
          while (carry.wind >= 1) { emitWind(frame, windLevel); carry.wind -= 1; }
        }
        // Fire light.
        flicker += dt * 30;
        // Lights the road and the smoke behind the car more than the bodywork (a strong light under the bumper burns it white).
        const glow = flameLevel > 0.01 ? (0.8 + 3.4 * flameLevel) + (Math.sin(flicker) * 1.2 + Math.sin(flicker * 2.7) * 0.7) * flameLevel : 0;
        light.intensity += (glow - light.intensity) * (1 - Math.exp(-14 * dt));
        light.position.copy(rl).lerp(rr, 0.5).addScaledVector(frame.forward, -1.6);
        light.position.y += 0.35;
        lastWheels.forEach((point, index) => point.copy(frame.wheels[index]));
        lastWheelsValid = true;
      } else if (!frame.active) {
        light.intensity = 0;
        lastWheelsValid = false;
      }

      if (dt > 0) {
        for (const p of smoke) {
          if (!p.alive) continue;
          p.age += dt;
          if (p.age >= p.life) { p.alive = false; continue; }
          const drag = Math.exp(-1.5 * dt);
          p.vx *= drag; p.vz *= drag; p.vy = p.vy * Math.exp(-0.8 * dt) + 0.12 * dt;
          // Lazy turbulence: each puff wanders on its own slow circle.
          p.swirl += dt * 0.9;
          const wander = 0.35 * Math.min(1, p.age);
          p.x += (p.vx + Math.cos(p.swirl) * wander) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.sin(p.swirl) * wander) * dt;
          p.rot += p.spin * dt;
          p.spin *= Math.exp(-0.3 * dt);
        }
        for (const p of flames) {
          if (!p.alive) continue;
          p.age += dt;
          if (p.age >= p.life) { p.alive = false; continue; }
          p.vx *= Math.exp(-3 * dt); p.vz *= Math.exp(-3 * dt);
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        }
        for (const p of sparks) {
          if (!p.alive) continue;
          p.age += dt;
          if (p.age >= p.life) { p.alive = false; continue; }
          p.vy -= 13 * dt;
          const drag = Math.exp(-1.2 * dt);
          p.vx *= drag; p.vz *= drag;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y < p.ground) { p.y = p.ground; p.vy *= -0.32; p.vx *= 0.65; p.vz *= 0.65; }
        }
        for (const p of wind) {
          if (!p.alive) continue;
          p.age += dt;
          // Behind the camera: gone.
          tmp.set(p.x - cameraPosition.x, p.y - cameraPosition.y, p.z - cameraPosition.z);
          if (p.age >= p.life || tmp.dot(cameraForward) < 0.5) p.alive = false;
        }
      }
      counts.smoke = writeSmoke();
      counts.flames = writeFlames();
      counts.sparks = writeStreaks(sparks, sparkPool, 'sparks');
      counts.wind = writeStreaks(wind, windPool, 'wind');
    },
    smokeBurst(frame, puffs) {
      const side = Math.sign(frame.slip) || 1;
      // A drift's first puffs are light too; mid-drift (transfers, multiplier) they come out thick.
      const count = Math.round(puffs * (quality === 'high' ? 1 : 0.5) * density * (0.35 + 0.65 * smokeBuild));
      for (let i = 0; i < count; i++) {
        emitSmoke(frame, frame.wheels[0], -1 === side ? -1 : -0.5, 1, true);
        emitSmoke(frame, frame.wheels[1], side === 1 ? 1 : 0.5, 1, true);
      }
    },
    sparkBurst(position, velocity, count, away) {
      const total = Math.round(count * (quality === 'high' ? 1 : 0.5));
      for (let i = 0; i < total; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rand(3, 11);
        const scatter = away ? rand(2, 9) : 0;
        emitSpark(position.x, position.y, position.z,
          velocity.x * 0.5 + Math.cos(angle) * speed + (away?.x ?? 0) * scatter,
          rand(1.5, 7), velocity.z * 0.5 + Math.sin(angle) * speed + (away?.z ?? 0) * scatter,
          position.y - 0.48, away ? rand(0.15, 0.34) : rand(0.35, 0.8), rand(0.04, 0.085), away ? 1.7 : 1);
      }
    },
    twoWheelLanding(frame, side, strength) {
      // The tyres that were up come down: a puff each, and on a hard landing a short spray of sparks.
      const [back, front] = side > 0 ? [frame.wheels[0], frame.wheels[2]] : [frame.wheels[1], frame.wheels[3]];
      const puffs = Math.round((quality === 'high' ? 5 : 2) * strength);
      for (let i = 0; i < puffs; i++) {
        emitSmoke(frame, back, -side, 0.55 * strength, true);
        if (i % 2 === 0) emitSmoke(frame, front, -side, 0.4 * strength, true);
      }
      if (strength > 0.8) {
        for (let i = 0; i < (quality === 'high' ? 26 : 10); i++) {
          tmp.copy(back).lerp(front, Math.random());
          emitSpark(tmp.x, tmp.y + 0.05, tmp.z,
            frame.velocity.x * 0.6 - frame.forward.x * rand(1, 6) + frame.right.x * rand(-2, 2),
            rand(1, 4), frame.velocity.z * 0.6 - frame.forward.z * rand(1, 6) + frame.right.z * rand(-2, 2),
            tmp.y, rand(0.25, 0.5), rand(0.035, 0.06));
        }
      }
    },
    railShower(position, velocity, away, severity) {
      const level = Math.min(1.4, Math.max(0.35, severity));
      const total = Math.round((quality === 'high' ? 185 : 74) * level);
      for (let i = 0; i < total; i++) {
        // Most fly forward with the car and out over the road; a hot core bursts radially from the contact.
        const core = i % 5 === 0;
        const carry = core ? rand(-0.25, 0.25) : rand(0.15, 0.63);
        const out = core ? rand(0, 10) : rand(6, 22);
        const angle = Math.random() * Math.PI * 2;
        const radial = core ? rand(4, 12) : rand(0, 2.5);
        emitSpark(position.x + rand(-0.14, 0.14), position.y + rand(-0.08, 0.13), position.z + rand(-0.14, 0.14),
          velocity.x * carry + away.x * out + Math.cos(angle) * radial,
          rand(1.5, 11) * (0.7 + 0.3 * level),
          velocity.z * carry + away.z * out + Math.sin(angle) * radial,
          position.y - 0.45, rand(0.19, 0.52) * (0.85 + 0.15 * level), rand(0.023, 0.077), core ? 2.6 : 1.7);
      }
    },
    dustBurst(position, velocity, away, count) {
      const total = Math.round(count * (quality === 'high' ? 1 : 0.5));
      for (let i = 0; i < total; i++) {
        const p = take(smoke, smokePool, 'smoke');
        p.alive = true;
        p.x = position.x + rand(-0.5, 0.5);
        p.y = position.y + rand(-0.2, 0.4);
        p.z = position.z + rand(-0.5, 0.5);
        p.ground = position.y - 0.6;
        const out = rand(0.5, 3);
        p.vx = velocity.x * rand(0.2, 0.5) + away.x * out + rand(-1, 1);
        p.vy = rand(0.4, 1.6);
        p.vz = velocity.z * rand(0.2, 0.5) + away.z * out + rand(-1, 1);
        p.age = 0;
        p.life = rand(1.1, 2.1);
        p.size = rand(0.8, 1.4);
        p.grow = rand(2.4, 3.6);
        p.growRate = rand(2.2, 3.4);
        p.alpha = rand(0.55, 0.8);
        p.seed = Math.random();
        p.rot = Math.random() * Math.PI * 2;
        p.spin = rand(-1, 1);
        p.variant = pick(SMOKE_VARIANTS.ball);
        // Grey-brown: dust and burnt paint, darker than tyre smoke.
        p.shade = rand(0.12, 0.42);
        p.swirl = Math.random() * Math.PI * 2;
        p.heat = 1;
      }
    },
    smokePuff(position, velocity, size, shade, alpha, life) {
      if (quality !== 'high' && Math.random() < 0.5) return;
      const p = take(smoke, smokePool, 'smoke');
      p.alive = true;
      p.x = position.x + rand(-0.15, 0.15);
      p.y = position.y + rand(-0.05, 0.1);
      p.z = position.z + rand(-0.15, 0.15);
      p.ground = position.y - 0.6;
      p.vx = velocity.x + rand(-0.4, 0.4);
      p.vy = velocity.y + rand(0.3, 0.9);
      p.vz = velocity.z + rand(-0.4, 0.4);
      p.age = 0;
      p.life = life * rand(0.8, 1.2);
      p.size = size * rand(0.8, 1.2);
      p.grow = p.size * rand(2.2, 2.8);
      p.growRate = rand(1.6, 2.6);
      p.alpha = alpha * density;
      p.seed = Math.random();
      p.rot = Math.random() * Math.PI * 2;
      p.spin = rand(-1, 1);
      p.variant = pick(SMOKE_VARIANTS.ball);
      p.shade = Math.min(0.999, Math.max(0, shade + rand(-0.06, 0.06)));
      p.swirl = Math.random() * Math.PI * 2;
      p.heat = 1;
    },
    setQuality(next) {
      // Only an actual change clears the pools (the renderer sets the rival's quality every frame: clearing then
      // left its smoke, sparks and flames one frame long).
      if (next === quality) return;
      quality = next;
      for (const list of [smoke, sparks, flames, wind]) list.forEach(p => { p.alive = false; });
      smokePool.cursor = sparkPool.cursor = flamePool.cursor = windPool.cursor = 0;
      carry.flames.fill(0);
      flamePool.geometry.instanceCount = counts.flames = 0;
    },
    setDensity(next) {
      density = Math.max(0.4, Math.min(1, next));
      // N layers at alpha a cover like N·d layers at 1 − (1 − a)^(1/d); ^0.75 of the boost is close for a ≈ 0.4–0.8.
      densityAlpha = (1 / density) ** 0.75;
    },
    reset() {
      for (const list of [smoke, sparks, flames, wind]) list.forEach(p => { p.alive = false; });
      carry.scrape = 0;
      hasScrapePoint = false;
      carry.flames.fill(0);
      flamePool.geometry.instanceCount = counts.flames = 0;
      light.intensity = 0;
      smokeBuild = 0;
      heat = 0;
      tyreFlare = flareWait = 0;
      lastWheelsValid = false;
    },
    stats: () => ({ ...counts, build: Math.round(smokeBuild * 100) / 100, heat: Math.round(heat * 100) / 100 }),
    levels: () => ({ build: smokeBuild, heat }),
    dispose() {
      atlas.dispose();
      for (const pool of [smokePool, flamePool, sparkPool, windPool]) {
        pool.geometry.dispose();
        (pool.mesh.material as THREE.Material).dispose();
        pool.mesh.removeFromParent();
      }
      light.removeFromParent();
    },
  };
}
