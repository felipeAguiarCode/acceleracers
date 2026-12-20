import * as THREE from 'three';
import type { Atmosphere } from '../render/atmosphere';
import type { Quality } from '../render/quality';

export const RACE_WEATHER = ['dry', 'rain'] as const;
export type RaceWeather = typeof RACE_WEATHER[number];
export const WEATHER_LABELS: Record<RaceWeather, string> = { dry: 'SECO', rain: 'CHOVENDO' };

export function weatherLabel(weather: RaceWeather, snowfall?: boolean): string {
  if (snowfall) return weather === 'rain' ? 'NEVE INTENSA' : 'NEVANDO';
  return WEATHER_LABELS[weather];
}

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

const DROP_COUNT = 5600;
const VOLUME = new THREE.Vector3(48, 18, 48);
const RAIN_PERIOD = 36;

/** One depth-tested batch of world-space drops. Recycling happens at the edge of the visible volume. */
export function createRoadRain(scene: THREE.Scene) {
  const data = new Float32Array(DROP_COUNT * 2 * 4);
  const ends = new Float32Array(DROP_COUNT * 2);
  let seed = 67423;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < DROP_COUNT; i++) {
    const x = random(), y = random(), z = random(), size = random(), index = i * 8;
    data.set([x, y, z, size, x, y, z, size], index);
    ends[i * 2 + 1] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROP_COUNT * 2 * 3), 3));
  geometry.setAttribute('drop', new THREE.BufferAttribute(data, 4));
  geometry.setAttribute('end', new THREE.BufferAttribute(ends, 1));
  const lampAim = new THREE.Vector3();
  const lampOrigin = new THREE.Vector3();
  const uniforms = {
    anchor: { value: new THREE.Vector3() },
    clock: { value: 0 },
    volume: { value: VOLUME },
    travel: { value: new THREE.Vector3() },
    visibility: { value: 0 },
    lampPositions: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    lampDirections: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec4 drop;
      attribute float end;
      uniform vec3 anchor, volume, travel;
      uniform float clock;
      uniform vec4 lampPositions[2];
      uniform vec3 lampDirections[2];
      varying float trail;
      varying float strength;
      varying float beam;
      void main() {
        // Integral cycles per period let the clock wrap with the whole volume in the same place.
        vec3 fall = volume * vec3(1.0, -22.0 - floor(drop.w * 15.0), 1.0) / ${RAIN_PERIOD.toFixed(1)};
        vec3 cycle = fall * clock;
        vec3 offset = mod(drop.xyz * volume + cycle - anchor + volume * 0.5, volume) - volume * 0.5;
        vec3 world = anchor + offset;
        world -= (fall - travel * 0.72) * (0.013 + 0.023 * drop.w) * end;
        beam = 0.0;
        for (int i = 0; i < 2; i++) {
          if (lampPositions[i].w <= 0.0) continue;
          vec3 toDrop = world - lampPositions[i].xyz;
          float range = length(toDrop);
          float cone = smoothstep(.85, .98, dot(toDrop / max(.01, range), lampDirections[i]));
          beam += lampPositions[i].w * cone * (1.0 - smoothstep(4.0, 30.0, range));
        }
        vec4 view = viewMatrix * vec4(world, 1.0);
        float depth = -view.z;
        float farFade = 1.0 - smoothstep(10.0, 25.0, depth);
        float nearFade = smoothstep(.65, 3.8, depth);
        float edge = 1.0 - smoothstep(0.39, 0.49, max(max(abs(offset.x / volume.x), abs(offset.y / volume.y)), abs(offset.z / volume.z)));
        strength = farFade * nearFade * edge * (.32 + .68 * drop.w);
        trail = end;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float visibility;
      varying float trail;
      varying float strength;
      varying float beam;
      void main() {
        vec3 color = mix(vec3(.33, .51, .66), vec3(1.0, .79, .51), min(1.0, beam));
        gl_FragColor = vec4(color, visibility * strength * (1.0 + 1.65 * beam) * (1.0 - trail) * (1.0 - trail));
        #include <colorspace_fragment>
      }`,
  });
  const drops = new THREE.LineSegments(geometry, material);
  drops.name = 'Race rain';
  drops.frustumCulled = false;
  drops.visible = false;
  drops.renderOrder = 6;
  scene.add(drops);
  let count = 0;
  return {
    update(camera: THREE.PerspectiveCamera, exposure: number, dt: number, velocity: THREE.Vector3,
      playerLamp: THREE.SpotLight, rivalLamp: THREE.SpotLight, lightReference: number, quality: Quality, reducedMotion: boolean) {
      const budget = reducedMotion ? 960 : quality === 'low' ? 1800 : quality === 'high' ? 4200 : DROP_COUNT;
      count = exposure > 0.02 ? budget : 0;
      drops.visible = count > 0;
      if (!drops.visible) return;
      geometry.setDrawRange(0, count * 2);
      uniforms.anchor.value.copy(camera.position);
      uniforms.clock.value = (uniforms.clock.value + dt) % RAIN_PERIOD;
      uniforms.travel.value.copy(velocity).clampLength(0, 68);
      uniforms.visibility.value = exposure * (reducedMotion ? .37 : .69);
      [playerLamp, rivalLamp].forEach((lamp, i) => {
        const power = Math.min(1, lamp.intensity / lightReference);
        lamp.getWorldPosition(lampOrigin);
        lamp.target.getWorldPosition(lampAim);
        uniforms.lampPositions.value[i].set(lampOrigin.x, lampOrigin.y, lampOrigin.z, power);
        uniforms.lampDirections.value[i].copy(lampAim.sub(lampOrigin).normalize());
      });
    },
    count: () => count,
    dispose() { scene.remove(drops); geometry.dispose(); material.dispose(); },
  };
}
