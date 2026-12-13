/**
 * Tail light trails (R176, in the spirit of the NFS Most Wanted streaks): the two tail lamps leave red light
 * ribbons behind the car while it pulls hard (under throttle and gaining speed) and at very high speed; the nitro
 * (the perfect shift / perfect start boost) stretches them out and turns them up. In a drift they stay on, dimmer
 * (R190). Each ribbon follows the path the lamp actually took (so it bends through a corner and a drift) cut to a
 * length set by the strength and by the speed (what a camera's long exposure would catch), and it fades along its
 * length and in time, never popping.
 *
 * Look (R190, "more natural"): no flat bands. Each lamp has a thin hot core and a soft halo, both camera-facing
 * additive strips shaded with a gaussian across their width (bright on the line, nothing at the edges), thinning
 * and dying away exponentially toward the tail, in HDR red so the bloom pass blooms them. One draw call.
 */
import * as THREE from 'three';

export const LIGHT_TRAILS = {
  /** Very high speed under throttle (km/h): the streaks start and reach full strength on their own. */
  start: 210,
  full: 300,
  /** Pulling hard: forward acceleration (m/s²) from which the streaks start and reach `accelShare`, from this speed band (km/h). */
  accelStart: 1.2,
  accelFull: 5,
  accelShare: 0.8,
  accelSpeed: [55, 120] as const,
  /** Ribbon length (m) at full strength, and the extra the nitro adds. */
  length: 5,
  nitroLength: 5,
  /** Long exposure (s): the plain ribbon is never longer than the way the lamp went in this time. */
  exposure: 0.11,
  /** Half-width (m) of the hot core and of the soft halo around it, at the lamp (gaussian: the visible line is thinner). */
  width: 0.05,
  glowWidth: 0.17,
  /** Width left at the tail (share of the width at the lamp). */
  tailWidth: 0.3,
  /** Exponential fade along the ribbon (1 = lamp, e^-k at the tail) for the core and the halo. */
  coreDecay: 3.2,
  glowDecay: 2.3,
  /** In a drift (R190) the ribbons stay on at this share of full strength, from this speed band (km/h). */
  driftShare: 0.45,
  driftSpeed: [60, 110] as const,
  /** History kept per lamp (s) and its sample count. */
  history: 0.7,
  samples: 48,
  /** HDR colours (over 1, so they bloom): a hot red-orange core and a deep red halo. */
  core: new THREE.Color(2.3, 0.3, 0.14),
  glow: new THREE.Color(0.6, 0.028, 0.016),
  /** The nitro turns the ribbons up by this share. */
  nitroGain: 0.3,
  /** Near the lens (m): the ribbon fades out between these distances from the camera, so a long streak passing
   *  under a close chase camera never floods the screen. */
  nearFade: [2.6, 6.5] as const,
  /** Ease (1/s) of the strength going up and down, and of the nitro. */
  rise: 3,
  fall: 3.2,
  nitroRise: 8,
  nitroFall: 1.8,
};

export interface LightTrailFrame {
  /** World positions of the left and right tail lamps. */
  lamps: [THREE.Vector3, THREE.Vector3];
  camera: THREE.Camera;
  speedKmh: number;
  maxSpeedKmh?: number;
  /** 0..1 throttle, and whether the car is not slowing hard (braking, crash). */
  throttle: number;
  pulling: boolean;
  /** Forward acceleration (m/s², filtered). */
  accel?: number;
  /** Nitro 0..1 (the perfect shift / perfect start boost). */
  nitro?: number;
  /** In a drift: the ribbons stay on, dimmer (R190). */
  drifting?: boolean;
}

export interface LightTrails {
  readonly object: THREE.Mesh;
  /** Current 0..1 strength (for tests and the debug overlay). */
  readonly strength: number;
  /** Current 0..1 nitro share. */
  readonly nitro: number;
  /** Length (m) the ribbons may reach right now. */
  readonly length: number;
  update(dt: number, frame: LightTrailFrame | null): void;
  reset(): void;
  dispose(): void;
}

/** The strength the trails head for in this frame (0..1). */
export function trailGoal(frame: Pick<LightTrailFrame, 'speedKmh' | 'maxSpeedKmh' | 'throttle' | 'pulling' | 'accel' | 'drifting'>): number {
  if (!frame.pulling) return 0;
  const pedal = THREE.MathUtils.smoothstep(frame.throttle, 0.45, 0.95);
  const full = Math.min(LIGHT_TRAILS.full, (frame.maxSpeedKmh ?? Infinity) * 0.97);
  const fast = THREE.MathUtils.smoothstep(frame.speedKmh, full * LIGHT_TRAILS.start / LIGHT_TRAILS.full, full);
  const pull = THREE.MathUtils.smoothstep(frame.accel ?? 0, LIGHT_TRAILS.accelStart, LIGHT_TRAILS.accelFull)
    * THREE.MathUtils.smoothstep(frame.speedKmh, LIGHT_TRAILS.accelSpeed[0], LIGHT_TRAILS.accelSpeed[1]) * LIGHT_TRAILS.accelShare;
  // A drift scrubs speed (no acceleration), but the lamps still sweep across the road: keep them on, dimmer.
  const drift = frame.drifting ? LIGHT_TRAILS.driftShare * THREE.MathUtils.smoothstep(frame.speedKmh, LIGHT_TRAILS.driftSpeed[0], LIGHT_TRAILS.driftSpeed[1]) : 0;
  return pedal * Math.max(fast, pull, drift);
}

/** Soft line shading: the strip's colour times a gaussian across its width (R190). */
const TRAIL_VERTEX = `
attribute vec3 tint;
attribute float across;
varying vec3 vTint;
varying float vAcross;
void main() {
  vTint = tint;
  vAcross = across;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const TRAIL_FRAGMENT = `
varying vec3 vTint;
varying float vAcross;
void main() {
  float edge = exp(-3.2);
  float profile = max((exp(-3.2 * vAcross * vAcross) - edge) / (1.0 - edge), 0.0);
  gl_FragColor = vec4(vTint * profile, 1.0);
}`;

export function createLightTrails(): LightTrails {
  const { samples } = LIGHT_TRAILS;
  const vertsPerStrip = samples * 2;
  // Strips: core left, core right, glow left, glow right (strip = layer * 2 + lamp).
  const positions = new Float32Array(vertsPerStrip * 4 * 3);
  const colors = new Float32Array(vertsPerStrip * 4 * 3);
  // Across the strip: +1 on one edge, -1 on the other (the gaussian in the fragment shader).
  const across = new Float32Array(vertsPerStrip * 4);
  for (let v = 0; v < across.length; v++) across[v] = v % 2 === 0 ? 1 : -1;
  const indices: number[] = [];
  // The glow strips draw first, the cores over them.
  for (const strip of [2, 3, 0, 1]) {
    const base = strip * vertsPerStrip;
    for (let i = 0; i < samples - 1; i++) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('across', new THREE.BufferAttribute(across, 1));
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL_FRAGMENT,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;

  // Ring buffers of recent lamp positions.
  const history = [0, 1].map(() => Array.from({ length: samples }, () => ({ point: new THREE.Vector3(), age: Infinity })));
  const head = [0, 0];
  let clock = 0;
  let sampleTimer = 0;
  let strength = 0;
  let nitro = 0;
  let length = 0;
  const path: THREE.Vector3[] = Array.from({ length: samples }, () => new THREE.Vector3());
  const along = new Float32Array(samples);
  const segment = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const side = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();
  const coreColor = new THREE.Color();
  const glowColor = new THREE.Color();

  function clear(): void {
    for (const lamp of history) for (const entry of lamp) entry.age = Infinity;
    strength = 0;
    nitro = 0;
    length = 0;
    mesh.visible = false;
  }

  /** The lamp's path, newest first, cut at `maxLength` along the way; returns the point count. */
  function buildPath(lamp: number, live: THREE.Vector3, maxLength: number): number {
    path[0].copy(live);
    along[0] = 0;
    let count = 1;
    let total = 0;
    for (let k = 0; k < samples - 1 && count < samples; k++) {
      const entry = history[lamp][(head[lamp] - k + samples) % samples];
      if (!Number.isFinite(entry.age) || clock - entry.age > LIGHT_TRAILS.history) break;
      const step = entry.point.distanceTo(path[count - 1]);
      if (step > 30) break; // a respawn: no ribbon across the jump
      if (step < 1e-4) continue;
      if (total + step >= maxLength) {
        path[count].copy(path[count - 1]).lerp(entry.point, (maxLength - total) / step);
        along[count++] = maxLength;
        return count;
      }
      total += step;
      path[count].copy(entry.point);
      along[count++] = total;
    }
    return count;
  }

  return {
    object: mesh,
    get strength() { return strength; },
    get nitro() { return nitro; },
    get length() { return length; },
    reset: clear,
    update(dt, frame) {
      if (!frame) { clear(); return; }
      clock += dt;
      const goal = trailGoal(frame);
      strength += (goal - strength) * (1 - Math.exp(-(goal > strength ? LIGHT_TRAILS.rise : LIGHT_TRAILS.fall) * dt));
      // The nitro lights them on its own (a perfect shift even off the throttle peak), but not when braking or at a crawl.
      const nitroGoal = frame.pulling ? THREE.MathUtils.clamp(frame.nitro ?? 0, 0, 1) * THREE.MathUtils.smoothstep(frame.speedKmh, 15, 60) : 0;
      nitro += (nitroGoal - nitro) * (1 - Math.exp(-(nitroGoal > nitro ? LIGHT_TRAILS.nitroRise : LIGHT_TRAILS.nitroFall) * dt));
      const level = Math.max(strength, nitro);
      // Long exposure: the plain ribbon reaches no farther back than the lamp went in `exposure` seconds.
      length = Math.min(LIGHT_TRAILS.length * level, frame.speedKmh / 3.6 * LIGHT_TRAILS.exposure) + LIGHT_TRAILS.nitroLength * nitro;
      // Record the lamps at a fixed rate (independent of the frame rate).
      sampleTimer += dt;
      const interval = LIGHT_TRAILS.history / samples;
      if (sampleTimer >= interval || dt === 0) {
        sampleTimer = dt === 0 ? sampleTimer : sampleTimer % interval;
        for (let lamp = 0; lamp < 2; lamp++) {
          head[lamp] = (head[lamp] + 1) % samples;
          const entry = history[lamp][head[lamp]];
          entry.point.copy(frame.lamps[lamp]);
          entry.age = clock;
        }
      }
      if (level < 0.01 || length < 0.05) { mesh.visible = false; return; }
      mesh.visible = true;
      frame.camera.getWorldPosition(cameraPosition);
      const gain = level * (1 + LIGHT_TRAILS.nitroGain * nitro);
      coreColor.copy(LIGHT_TRAILS.core).multiplyScalar(gain);
      glowColor.copy(LIGHT_TRAILS.glow).multiplyScalar(gain);
      for (let lamp = 0; lamp < 2; lamp++) {
        const count = buildPath(lamp, frame.lamps[lamp], length);
        const total = Math.max(along[count - 1], 1e-4);
        for (let i = 0; i < samples; i++) {
          const index = Math.min(i, count - 1);
          const p = path[index];
          segment.copy(path[Math.min(index + 1, count - 1)]).sub(path[Math.max(index - 1, 0)]);
          if (segment.lengthSq() < 1e-8) segment.set(0, 0, 1);
          toCamera.copy(cameraPosition).sub(p);
          const near = THREE.MathUtils.smoothstep(toCamera.length(), LIGHT_TRAILS.nearFade[0], LIGHT_TRAILS.nearFade[1]);
          side.crossVectors(segment, toCamera).normalize();
          // Along the ribbon: full at the lamp (eased in over the first centimetres under the lamp glow), dying away
          // exponentially and reaching nothing at the tail; past the last point the strip collapses unseen.
          const t = along[index] / total;
          const live = i < count ? near : 0;
          const headIn = Math.min(1, 0.6 + along[index] / 0.3 * 0.4);
          const end = 1 - THREE.MathUtils.smoothstep(t, 0.82, 1);
          const coreFade = live * headIn * Math.exp(-LIGHT_TRAILS.coreDecay * t) * end;
          const glowFade = live * headIn * Math.exp(-LIGHT_TRAILS.glowDecay * t) * end;
          const taper = 1 - (1 - LIGHT_TRAILS.tailWidth) * t;
          for (let layer = 0; layer < 2; layer++) {
            const width = layer === 0
              ? LIGHT_TRAILS.width * taper * (1 + 0.3 * nitro)
              : LIGHT_TRAILS.glowWidth * (0.6 + 0.4 * taper) * (0.9 + 0.3 * nitro);
            const fade = layer === 0 ? coreFade : glowFade;
            const color = layer === 0 ? coreColor : glowColor;
            const base = (layer * 2 + lamp) * vertsPerStrip;
            for (let s = 0; s < 2; s++) {
              const v = base + i * 2 + s;
              const sign = s === 0 ? 1 : -1;
              positions[v * 3] = p.x + side.x * width * sign;
              positions[v * 3 + 1] = p.y + side.y * width * sign;
              positions[v * 3 + 2] = p.z + side.z * width * sign;
              colors[v * 3] = color.r * fade;
              colors[v * 3 + 1] = color.g * fade;
              colors[v * 3 + 2] = color.b * fade;
            }
          }
        }
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.tint.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
