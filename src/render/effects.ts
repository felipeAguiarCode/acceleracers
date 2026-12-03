/**
 * Arcade drift and speed effects, each one instanced draw call:
 * - smoke: OutRun 2-style tyre smoke — dense cel-shaded puffs (two tones and an ink rim) pouring from the rear
 *   wheels, swelling to 4–6 m and hanging in the air for seconds, so a held drift leaves a smoke corridor;
 * - sparks: stretched additive streaks with gravity and bounces (Crazy Taxi style from the wheels, rail scrapes,
 *   crashes);
 * - flames: wheels on fire (NFS Nitro style), with embers and a flickering light;
 * - wind streaks: NFS Underground-style white streaks in 3D around the camera that rush past at speed.
 * Everything builds up with time, smoothly: the smoke starts thin and thickens over the first seconds of a drift,
 * and a held (or linked) drift heats the rear wheels up: sparks first, then small licks of flame, then the full
 * fire. A higher multiplier or style rank heats them faster; between drifts they cool off slowly and the flames die
 * down instead of vanishing.
 */
import * as THREE from 'three';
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
  /** Drift multiplier (a higher one heats the tyres up faster). */
  multiplier: number;
  /** Style rank −1..6 (D..SSS): a higher rank heats the tyres up a little faster. */
  styleRank: number;
  throttle: number;
  /** Hard braking above ~80 km/h (lock-up smoke). */
  braking: boolean;
  offRoad: boolean;
  /** Heat builds up (sparks → flames → fire) only for the player's car in a race. */
  heat?: boolean;
  /** Touching a rail, and on which side of the car (+1 = right). */
  scraping: boolean;
  scrapeSide: number;
  /** Smoke colour of the current stage light (white on the Riviera, golden at sunset). */
  smokeColor: THREE.Color;
  /** World direction toward the sun, to light the smoke. */
  sunDirection?: THREE.Vector3;
  camera: THREE.Camera;
}

const MAX = {
  smoke: { high: 1500, low: 520 },
  sparks: { high: 520, low: 180 },
  flames: { high: 260, low: 110 },
  wind: { high: 160, low: 70 },
};

export const EFFECTS = {
  /** Smoke puffs per second per rear wheel at full drift. */
  smokeRate: { high: 85, low: 34 },
  smokeLife: [2.4, 4.2] as const,
  smokeSize: [0.9, 1.5] as const,
  smokeGrow: [4.0, 6.2] as const,
  /** Spark streaks and flame licks per second per rear wheel at full heat. */
  sparkRate: { high: 70, low: 30 },
  flameRate: { high: 75, low: 34 },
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

const SMOKE_SHADE = new THREE.Color('#9fb0cc');
const DUST = new THREE.Color('#d9c29a');
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const smooth = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const BILLBOARD_VERTEX = /* glsl */`
attribute vec3 iPos;
attribute vec4 iData; // size, alpha, seed, shade
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying float vFade;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  mv.xy += position.xy * iData.x;
  vFade = smoothstep(1.2, 5.5, -mv.z);
  vAlpha = iData.y;
  vSeed = iData.z;
  gl_Position = projectionMatrix * mv;
}`;

/** Smoke puffs: billboards rotated per particle, sampling one cell of the procedural atlas. */
const SMOKE_VERTEX = /* glsl */`
attribute vec3 iPos;
attribute vec4 iData; // size, alpha, rotation, variant + shade (fract)
varying vec2 vUv;
varying vec2 vCell;
varying float vAlpha;
varying float vShade;
varying float vFade;
varying vec2 vRot;
uniform vec2 uGrid;
void main() {
  float c = cos(iData.z), s = sin(iData.z);
  vRot = vec2(c, s);
  vUv = position.xy + 0.5;
  float variant = floor(iData.w);
  vShade = fract(iData.w);
  vCell = vec2(mod(variant, uGrid.x), floor(variant / uGrid.x));
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  vec2 corner = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  mv.xy += corner * iData.x;
  vFade = smoothstep(1.4, 6.0, -mv.z);
  vAlpha = iData.y;
  gl_Position = projectionMatrix * mv;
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
varying vec2 vRot;
void main() {
  vec4 texel = texture2D(uAtlas, (vCell + vUv) / uGrid);
  float coverage = texel.a;
  if (coverage < 0.28) discard;
  // Normal in screen space: the quad is rotated by vRot, so rotate the stored normal with it.
  vec2 nt = texel.rg * 2.0 - 1.0;
  vec3 n = normalize(vec3(vRot.x * nt.x - vRot.y * nt.y, vRot.y * nt.x + vRot.x * nt.y, max(0.15, 1.0 - dot(nt, nt))));
  float light = dot(n, uSun) * 0.8 + texel.b * 0.35;
  vec3 color = uShadow;
  color = mix(color, uMid, smoothstep(0.12, 0.18, light));
  color = mix(color, uLight, smoothstep(0.48, 0.54, light));
  // Sunlit rim on the edge facing the sun.
  float rim = smoothstep(0.55, 0.32, coverage) * smoothstep(0.1, 0.5, dot(n.xy, uSun.xy));
  color = mix(color, uRim, rim * 0.6);
  color *= 0.9 + vShade * 0.12;
  // Ink line on the silhouette.
  float ink = 1.0 - smoothstep(0.28, 0.4, coverage);
  color = mix(color, uInk, ink * 0.55);
  float alpha = vAlpha * vFade * smoothstep(0.28, 0.36, coverage);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Flame tongue: wide hot base, flickering pointed top, white-yellow core to red rim (additive). */
const FLAME_FRAGMENT = /* glsl */`
varying vec2 vUv;
varying float vAlpha;
varying float vSeed;
varying float vFade;
void main() {
  float y = vUv.y * 0.5 + 0.5;
  float width = mix(0.85, 0.04, pow(y, 0.75)) * (0.85 + 0.15 * sin(vSeed * 40.0 + y * 11.0));
  float d = abs(vUv.x + sin(y * 6.0 + vSeed * 9.0) * 0.12 * y) / max(width, 0.001);
  if (d > 1.0 || y > 1.0) discard;
  float core = (1.0 - d) * (1.0 - y * 0.85);
  vec3 color = mix(vec3(0.85, 0.08, 0.02), vec3(1.0, 0.42, 0.04), smoothstep(0.05, 0.4, core));
  color = mix(color, vec3(1.0, 0.86, 0.3), smoothstep(0.45, 0.8, core));
  // Ink rim at the flame edge (cel look).
  color = mix(color, vec3(0.35, 0.02, 0.0), smoothstep(0.82, 0.98, d) * 0.6);
  float alpha = smoothstep(0.0, 0.12, core) * vAlpha * vFade;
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
  mv.xy += vec2(-dir.y, dir.x) * position.x * iData.x;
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
}
const makeParticles = (count: number): Particle[] => Array.from({ length: count }, () => ({
  alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, grow: 1, alpha: 0, seed: 0, ground: 0, heat: 1,
  rot: 0, spin: 0, variant: 0, shade: 0, growRate: 2.4, swirl: 0,
}));
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export interface DriftEffects {
  update(dt: number, frame: EffectsFrame): void;
  /** Big puffs from both rear wheels (drift entry, transfer, multiplier up). */
  smokeBurst(frame: EffectsFrame, puffs: number): void;
  /** Radial spark explosion (crash) at a world position. */
  sparkBurst(position: THREE.Vector3, velocity: THREE.Vector3, count: number): void;
  /**
   * Burnout-style guard rail hit: a long shower of sparks sprayed forward along the rail, back over the road and up
   * (`away`: unit direction from the rail toward the road; `severity` 0.35..1.4).
   */
  railShower(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, severity: number): void;
  /** A puff of grey dust and debris smoke at a hit. */
  dustBurst(position: THREE.Vector3, velocity: THREE.Vector3, away: THREE.Vector3, count: number): void;
  setQuality(quality: 'high' | 'low'): void;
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
    vertexShader: BILLBOARD_VERTEX, fragmentShader: FLAME_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
  });
  const sparkMaterial = new THREE.ShaderMaterial({
    // Normal blending: additive sparks vanish over white smoke; these stay hot orange/yellow anywhere.
    vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uStretch: { value: 0.035 }, uHot: { value: new THREE.Color('#ff5a0a') }, uCore: { value: new THREE.Color('#ffe86a') } },
  });
  const windMaterial = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: { uStretch: { value: EFFECTS.windStretch }, uHot: { value: new THREE.Color('#ffffff') }, uCore: { value: new THREE.Color('#ffffff') } },
  });
  const smokePool = createPool(MAX.smoke.high, 4, smokeMaterial, false, 5);
  const flamePool = createPool(MAX.flames.high, 4, flameMaterial, false, 7);
  const sparkPool = createPool(MAX.sparks.high, 3, sparkMaterial, true, 8);
  const windPool = createPool(MAX.wind.high, 3, windMaterial, true, 9);
  const smoke = makeParticles(MAX.smoke.high);
  const flames = makeParticles(MAX.flames.high);
  const sparks = makeParticles(MAX.sparks.high);
  const wind = makeParticles(MAX.wind.high);
  scene.add(smokePool.mesh, flamePool.mesh, sparkPool.mesh, windPool.mesh);
  const light = new THREE.PointLight(0xff7a2a, 0, 9, 1.6);
  scene.add(light);
  const carry = { smoke: [0, 0, 0, 0], sparks: [0, 0], flames: [0, 0], wind: 0, scrape: 0 };
  const cameraPosition = new THREE.Vector3();
  const cameraForward = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let flicker = 0;
  let smokeBuild = 0;
  let heat = 0;

  const limit = (kind: keyof typeof MAX) => MAX[kind][quality];
  function take(list: Particle[], pool: Pool, kind: keyof typeof MAX): Particle {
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
    const kind = big ? (roll < 0.6 ? 'ball' : 'billow') : roll < 0.68 ? 'billow' : roll < 0.84 ? 'ball' : 'wisp';
    p.alive = true;
    p.x = wheel.x + rand(-0.3, 0.3);
    p.y = wheel.y + rand(0.15, 0.45);
    p.z = wheel.z + rand(-0.3, 0.3);
    // Mostly left in place (tyre smoke does not travel with the car), rolled outward and up.
    const out = side * rand(0.8, 2.8) * (big ? 1.7 : 1) * (kind === 'wisp' ? 1.5 : 1);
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
    p.alpha = (0.55 + 0.4 * strength) * (kind === 'wisp' ? 0.7 : 1);
    p.seed = Math.random();
    p.rot = Math.random() * Math.PI * 2;
    p.spin = rand(-0.7, 0.7) * (kind === 'wisp' ? 1.8 : 1);
    p.variant = pick(SMOKE_VARIANTS[kind]);
    // A few darker rubber-burn puffs break up the white.
    p.shade = Math.random() < 0.12 ? rand(0, 0.25) : rand(0.55, 0.99);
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
    p.alive = true;
    p.x = wheel.x + rand(-0.2, 0.2) * (0.5 + 0.5 * level);
    p.y = wheel.y + rand(0.05, 0.3) * (0.4 + 0.6 * level);
    p.z = wheel.z + rand(-0.2, 0.2) * (0.5 + 0.5 * level);
    // Flames mostly ride with the wheel, so they lick upward and trail just behind it.
    p.vx = frame.velocity.x * 0.86 + rand(-0.6, 0.6);
    p.vy = rand(1.4, 3.0) * (0.55 + 0.45 * level);
    p.vz = frame.velocity.z * 0.86 + rand(-0.6, 0.6);
    p.age = 0;
    p.life = rand(0.2, 0.38) * (0.5 + 0.5 * level);
    p.size = rand(0.45, 0.75) * (0.3 + 0.7 * level);
    p.grow = p.size * rand(1.2, 1.6);
    p.alpha = 1;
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

  function writeBillboards(list: Particle[], pool: Pool, kind: 'smoke' | 'flames'): number {
    const max = limit(kind);
    let alive = 0;
    for (let i = 0; i < pool.count; i++) {
      const p = list[i];
      const o3 = i * 3, o4 = i * 4;
      if (!p.alive || i >= max) { pool.data[o4] = 0; pool.data[o4 + 1] = 0; continue; }
      alive++;
      pool.pos[o3] = p.x; pool.pos[o3 + 1] = p.y; pool.pos[o3 + 2] = p.z;
      const t = p.age / p.life;
      if (kind === 'smoke') {
        pool.data[o4] = p.size + (p.grow - p.size) * (1 - Math.exp(-p.growRate * p.age));
        pool.data[o4 + 1] = p.alpha * Math.min(1, p.age / 0.05) * (1 - t) ** 1.35;
        pool.data[o4 + 2] = p.rot;
        pool.data[o4 + 3] = p.variant + Math.min(0.999, p.shade);
      } else {
        pool.data[o4] = p.size + (p.grow - p.size) * t;
        pool.data[o4 + 1] = p.alpha * (1 - t) ** 0.8;
        pool.data[o4 + 2] = p.seed;
        pool.data[o4 + 3] = 1;
      }
    }
    pool.geometry.instanceCount = max;
    markDirty(pool);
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
    light,
    update(rawDt, frame) {
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      frame.camera.getWorldPosition(cameraPosition);
      frame.camera.getWorldDirection(cameraForward);
      const uniforms = smokeMaterial.uniforms;
      uniforms.uLight.value.copy(frame.smokeColor);
      uniforms.uMid.value.copy(frame.smokeColor).multiplyScalar(0.93).lerp(SMOKE_SHADE, 0.12);
      uniforms.uShadow.value.copy(frame.smokeColor).multiplyScalar(0.8).lerp(SMOKE_SHADE, 0.35);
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
        const dust = frame.offRoad && frame.speedKmh > 40;
        if (dust) strength = Math.max(strength, 0.4 * pace);
        if (strength > 0) {
          const rate = EFFECTS.smokeRate[quality] * strength * (1 + 0.12 * (frame.multiplier - 1));
          const side = Math.sign(frame.slip) || 1;
          const sources: [THREE.Vector3, number, number][] = [[rl, -1, 1], [rr, 1, 1]];
          // Front wheels smoke too at big angles and when locking up.
          if ((frame.drifting && slip > 0.55) || frame.braking) sources.push([fl, -1, 0.45], [fr, 1, 0.45]);
          sources.forEach(([wheel, wheelSide, share], index) => {
            carry.smoke[index] += rate * share * dt;
            while (carry.smoke[index] >= 1) {
              // Smoke rolls out of the slide's outer side the most.
              emitSmoke(frame, wheel, wheelSide === side ? wheelSide : wheelSide * 0.4, strength);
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
        const sparkLevel = smooth(EFFECTS.sparkHeat[0], EFFECTS.sparkHeat[1], heat);
        const flameLevel = smooth(EFFECTS.flameHeat[0], EFFECTS.flameHeat[1], heat);
        if (sparkLevel > 0.01 && sliding) {
          const rate = EFFECTS.sparkRate[quality] * sparkLevel * (1 + 0.6 * flameLevel) * (0.6 + 0.4 * pace);
          [rl, rr].forEach((wheel, index) => {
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
          [rl, rr].forEach((wheel, index) => {
            // Few small licks at first, a dense fire at full heat; it keeps burning (smaller) while it cools.
            carry.flames[index] += EFFECTS.flameRate[quality] * flameLevel ** 0.8 * dt;
            while (carry.flames[index] >= 1) { emitFlame(frame, wheel, flameLevel); carry.flames[index] -= 1; }
            // Embers drifting up out of the fire.
            if (Math.random() < 14 * flameLevel * dt) emitSpark(wheel.x, wheel.y + 0.4, wheel.z, frame.velocity.x * 0.7 + rand(-1, 1), rand(2, 4.5), frame.velocity.z * 0.7 + rand(-1, 1), wheel.y - 5, rand(0.5, 0.9), rand(0.025, 0.045), 0.6);
          });
        }
        // Rail scrape: a thick jet of sparks off the contact side, trailing behind the car (Burnout grind).
        if (frame.scraping) {
          carry.scrape += (quality === 'high' ? 230 : 100) * dt;
          const side = frame.scrapeSide || 1;
          const rear = rl.clone().lerp(rr, 0.5);
          const front = fl.clone().lerp(fr, 0.5);
          while (carry.scrape >= 1) {
            tmp.copy(rear).lerp(front, Math.random()).addScaledVector(frame.right, side * 0.95);
            emitSpark(tmp.x, tmp.y + rand(0.3, 0.7), tmp.z,
              frame.velocity.x * 0.7 - frame.forward.x * rand(2, 8) - frame.right.x * side * rand(0, 3),
              rand(1, 4),
              frame.velocity.z * 0.7 - frame.forward.z * rand(2, 8) - frame.right.z * side * rand(0, 3),
              tmp.y, rand(0.3, 0.65), rand(0.035, 0.07));
            carry.scrape -= 1;
          }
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
      } else if (!frame.active) {
        light.intensity = 0;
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
      counts.smoke = writeBillboards(smoke, smokePool, 'smoke');
      counts.flames = writeBillboards(flames, flamePool, 'flames');
      counts.sparks = writeStreaks(sparks, sparkPool, 'sparks');
      counts.wind = writeStreaks(wind, windPool, 'wind');
    },
    smokeBurst(frame, puffs) {
      const side = Math.sign(frame.slip) || 1;
      // A drift's first puffs are light too; mid-drift (transfers, multiplier) they come out thick.
      const count = Math.round(puffs * (quality === 'high' ? 1 : 0.5) * (0.35 + 0.65 * smokeBuild));
      for (let i = 0; i < count; i++) {
        emitSmoke(frame, frame.wheels[0], -1 === side ? -1 : -0.5, 1, true);
        emitSmoke(frame, frame.wheels[1], side === 1 ? 1 : 0.5, 1, true);
      }
    },
    sparkBurst(position, velocity, count) {
      const total = Math.round(count * (quality === 'high' ? 1 : 0.5));
      for (let i = 0; i < total; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = rand(3, 11);
        emitSpark(position.x, position.y, position.z,
          velocity.x * 0.5 + Math.cos(angle) * speed, rand(1.5, 7), velocity.z * 0.5 + Math.sin(angle) * speed,
          position.y - 0.55, rand(0.35, 0.8), rand(0.04, 0.08));
      }
    },
    railShower(position, velocity, away, severity) {
      const level = Math.min(1.4, Math.max(0.35, severity));
      const total = Math.round((quality === 'high' ? 150 : 60) * level);
      for (let i = 0; i < total; i++) {
        // Most fly forward with the car and out over the road; a hot core bursts radially from the contact.
        const core = i % 5 === 0;
        const carry = core ? rand(0.2, 0.5) : rand(0.55, 1.0);
        const out = core ? rand(-3, 3) : rand(-0.8, 5.5);
        const angle = Math.random() * Math.PI * 2;
        const radial = core ? rand(4, 12) : rand(0, 2.5);
        emitSpark(position.x + rand(-0.25, 0.25), position.y + rand(-0.15, 0.3), position.z + rand(-0.25, 0.25),
          velocity.x * carry + away.x * out + Math.cos(angle) * radial,
          rand(1.5, 6.5) * (0.7 + 0.3 * level),
          velocity.z * carry + away.z * out + Math.sin(angle) * radial,
          position.y - 0.5, rand(0.45, 1.15) * (0.8 + 0.2 * level), rand(0.045, 0.1), core ? 1.3 : 1);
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
    setQuality(next) {
      quality = next;
      for (const list of [smoke, sparks, flames, wind]) list.forEach(p => { p.alive = false; });
      smokePool.cursor = sparkPool.cursor = flamePool.cursor = windPool.cursor = 0;
    },
    reset() {
      for (const list of [smoke, sparks, flames, wind]) list.forEach(p => { p.alive = false; });
      light.intensity = 0;
      smokeBuild = 0;
      heat = 0;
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
