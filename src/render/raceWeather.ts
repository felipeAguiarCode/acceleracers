import * as THREE from 'three';
import type { Atmosphere } from './atmosphere';
import type { Quality } from './quality';

export const RACE_WEATHER = ['dry', 'rain'] as const;
export type RaceWeather = typeof RACE_WEATHER[number];
export const WEATHER_LABELS: Record<RaceWeather, string> = { dry: 'SECO', rain: 'CHOVENDO' };

/** Older saves stored wet pavement separately from the weather. */
export function parseRaceWeather(saved: string | null, oldSurface: string | null): RaceWeather {
  return saved === 'rain' || (saved === null && oldSurface === 'wet') ? 'rain' : 'dry';
}

const overcast = new THREE.Color('#78899a');
const lowCloud = new THREE.Color('#8995a2');
const twilight = new THREE.Color('#405161');
const rainFog = new THREE.Color();

/** Apply overcast to the live day/night blend before the circuit and tunnel lighting read it. */
export function applyRainAtmosphere(atmo: Atmosphere, exposure: number): void {
  if (exposure <= 0) return;
  const night = atmo.moonDisk;
  rainFog.copy(overcast).lerp(twilight, night);
  atmo.skyTop.lerp(rainFog, 0.68 * exposure);
  atmo.skyHorizon.lerp(rainFog, 0.62 * exposure);
  atmo.cloud.lerp(lowCloud, 0.62 * exposure);
  atmo.cloudOpacity = THREE.MathUtils.lerp(atmo.cloudOpacity, 0.96, exposure);
  atmo.fog.lerp(rainFog, 0.36 * exposure);
  atmo.fogNear = THREE.MathUtils.lerp(atmo.fogNear, 38, exposure);
  atmo.fogFar = THREE.MathUtils.lerp(atmo.fogFar, 315, exposure);
  atmo.keyIntensity *= 1 - 0.46 * exposure;
  atmo.hemi *= 1 - 0.13 * exposure;
  atmo.glow *= 1 - 0.82 * exposure;
  atmo.glare *= 1 - 0.94 * exposure;
  atmo.sunDisk *= 1 - exposure;
  atmo.stars *= 1 - exposure;
  atmo.lamps = Math.max(atmo.lamps, 0.58 * exposure);
}

const DROP_COUNT = 1600;
const VOLUME = new THREE.Vector3(46, 18, 46);

/** One depth-tested batch of world-space drops. Recycling happens at the edge of the visible volume. */
export function createRoadRain(scene: THREE.Scene) {
  const data = new Float32Array(DROP_COUNT * 2 * 4);
  let seed = 67423;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < DROP_COUNT; i++) {
    const x = random(), y = random(), z = random(), index = i * 8;
    data.set([x, y, z, 0, x, y, z, 1], index);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROP_COUNT * 2 * 3), 3));
  geometry.setAttribute('drop', new THREE.BufferAttribute(data, 4));
  const uniforms = {
    anchor: { value: new THREE.Vector3() },
    cycle: { value: new THREE.Vector3() },
    volume: { value: VOLUME },
    fall: { value: new THREE.Vector3(1.5, -14, 2.2) },
    visibility: { value: 0 },
    tint: { value: new THREE.Color('#cadce8') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec4 drop;
      uniform vec3 anchor, cycle, volume, fall;
      varying float trail;
      varying float strength;
      void main() {
        vec3 offset = mod(drop.xyz * volume + cycle - anchor + volume * 0.5, volume) - volume * 0.5;
        vec3 world = anchor + offset;
        world -= fall * (0.02 + 0.037 * drop.x) * drop.w;
        vec4 view = viewMatrix * vec4(world, 1.0);
        float depth = -view.z;
        float farFade = 1.0 - smoothstep(12.0, 25.0, depth);
        float nearFade = smoothstep(1.5, 5.0, depth);
        float edge = 1.0 - smoothstep(0.39, 0.49, max(max(abs(offset.x / volume.x), abs(offset.y / volume.y)), abs(offset.z / volume.z)));
        strength = farFade * nearFade * edge * (0.38 + 0.62 * drop.z);
        trail = drop.w;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float visibility;
      uniform vec3 tint;
      varying float trail;
      varying float strength;
      void main() {
        gl_FragColor = vec4(tint, visibility * strength * (0.9 - 0.78 * trail));
        #include <colorspace_fragment>
      }`,
  });
  const drops = new THREE.LineSegments(geometry, material);
  drops.name = 'Race rain';
  drops.frustumCulled = false;
  drops.visible = false;
  drops.renderOrder = 5;
  scene.add(drops);
  let count = 0;
  return {
    update(camera: THREE.PerspectiveCamera, exposure: number, dt: number, speed: number, lamps: number, quality: Quality, reducedMotion: boolean) {
      count = exposure > 0.02 ? (quality === 'low' || reducedMotion ? 740 : DROP_COUNT) : 0;
      drops.visible = count > 0;
      if (!drops.visible) return;
      geometry.setDrawRange(0, count * 2);
      uniforms.anchor.value.copy(camera.position);
      const cycle = uniforms.cycle.value;
      cycle.addScaledVector(uniforms.fall.value, dt);
      cycle.set(THREE.MathUtils.euclideanModulo(cycle.x, VOLUME.x), THREE.MathUtils.euclideanModulo(cycle.y, VOLUME.y), THREE.MathUtils.euclideanModulo(cycle.z, VOLUME.z));
      uniforms.visibility.value = exposure * (0.36 + lamps * 0.12 + Math.min(speed, 250) * 0.00024) * (reducedMotion ? 0.66 : 1);
    },
    count: () => count,
    dispose() { scene.remove(drops); geometry.dispose(); material.dispose(); },
  };
}
