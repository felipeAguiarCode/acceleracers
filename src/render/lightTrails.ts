/**
 * Tail light trails: at very high speed under hard throttle, the two tail lamps leave short red light streaks,
 * like a long exposure. Each lamp keeps a short history of its world positions; the streak follows that path
 * (so it bends through a drift) but is squeezed to a bounded length, and it fades toward its tail. The ribbons
 * are camera-facing additive strips in HDR red, so the bloom pass softens them. One draw call for both lamps.
 */
import * as THREE from 'three';

export const LIGHT_TRAILS = {
  /** Speeds (km/h) where the streaks start and reach full strength. */
  start: 225,
  full: 320,
  /** Longest streak (m) at full strength, and its width at the lamp (m). */
  length: 2.6,
  width: 0.09,
  /** History kept per lamp (s) and its sample count. */
  history: 0.32,
  samples: 18,
  /** HDR colour (over 1, so it blooms). */
  color: new THREE.Color(2.3, 0.2, 0.12),
  /** Ease of the strength (1/s) going up and down. */
  rise: 2.5,
  fall: 6,
};

export interface LightTrailFrame {
  /** World positions of the left and right tail lamps. */
  lamps: [THREE.Vector3, THREE.Vector3];
  camera: THREE.Camera;
  speedKmh: number;
  /** 0..1 throttle, and whether the car is not slowing hard (braking, crash). */
  throttle: number;
  pulling: boolean;
}

export interface LightTrails {
  readonly object: THREE.Mesh;
  /** Current 0..1 strength (for tests and the debug overlay). */
  readonly strength: number;
  update(dt: number, frame: LightTrailFrame | null): void;
  reset(): void;
  dispose(): void;
}

export function createLightTrails(): LightTrails {
  const { samples } = LIGHT_TRAILS;
  const vertsPerLamp = samples * 2;
  const positions = new Float32Array(vertsPerLamp * 2 * 3);
  const colors = new Float32Array(vertsPerLamp * 2 * 3);
  const indices: number[] = [];
  for (let lamp = 0; lamp < 2; lamp++) {
    const base = lamp * vertsPerLamp;
    for (let i = 0; i < samples - 1; i++) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;

  // Ring buffers of recent lamp positions (newest first after sorting by age).
  const history = [0, 1].map(() => Array.from({ length: samples }, () => ({ point: new THREE.Vector3(), age: Infinity })));
  const head = [0, 0];
  let clock = 0;
  let sampleTimer = 0;
  let strength = 0;
  const path: THREE.Vector3[] = Array.from({ length: samples }, () => new THREE.Vector3());
  const segment = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const side = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();

  function clear(): void {
    for (const lamp of history) for (const entry of lamp) entry.age = Infinity;
    strength = 0;
    mesh.visible = false;
  }

  return {
    object: mesh,
    get strength() { return strength; },
    reset: clear,
    update(dt, frame) {
      if (!frame) { clear(); return; }
      clock += dt;
      // Strength: very high speed, throttle pinned and the car still pulling (not braking or crashing).
      const speedShare = THREE.MathUtils.smoothstep(frame.speedKmh, LIGHT_TRAILS.start, LIGHT_TRAILS.full);
      const goal = frame.pulling ? speedShare * THREE.MathUtils.smoothstep(frame.throttle, 0.55, 0.95) : 0;
      strength += (goal - strength) * (1 - Math.exp(-(goal > strength ? LIGHT_TRAILS.rise : LIGHT_TRAILS.fall) * dt));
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
      if (strength < 0.01) { mesh.visible = false; return; }
      mesh.visible = true;
      frame.camera.getWorldPosition(cameraPosition);
      const color = LIGHT_TRAILS.color;
      for (let lamp = 0; lamp < 2; lamp++) {
        // Path: the live lamp, then its history newest to oldest.
        path[0].copy(frame.lamps[lamp]);
        let count = 1;
        for (let k = 0; k < samples - 1; k++) {
          const entry = history[lamp][(head[lamp] - k + samples) % samples];
          if (!Number.isFinite(entry.age) || clock - entry.age > LIGHT_TRAILS.history) break;
          path[count++].copy(entry.point);
        }
        // Squeeze the path to the streak length (keeps its bend through a drift).
        let total = 0;
        for (let i = 1; i < count; i++) total += path[i].distanceTo(path[i - 1]);
        const maxLength = LIGHT_TRAILS.length * strength;
        const squeeze = total > maxLength && total > 1e-4 ? maxLength / total : 1;
        for (let i = 1; i < count; i++) path[i].sub(path[0]).multiplyScalar(squeeze).add(path[0]);
        const base = lamp * vertsPerLamp;
        for (let i = 0; i < samples; i++) {
          const p = path[Math.min(i, count - 1)];
          const next = path[Math.min(i + 1, count - 1)];
          const prev = path[Math.max(i - 1, 0)];
          segment.copy(next).sub(prev);
          if (segment.lengthSq() < 1e-8) segment.set(0, 0, 1);
          toCamera.copy(cameraPosition).sub(p);
          side.crossVectors(segment, toCamera).normalize();
          const t = count > 1 ? Math.min(i, count - 1) / (count - 1) : 1;
          const width = LIGHT_TRAILS.width * (1 - 0.65 * t);
          const fade = i < count ? (1 - t) * (1 - t) * strength : 0;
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
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
