import * as THREE from 'three';
import type { Atmosphere } from '../render/atmosphere';
import type { Quality } from '../render/quality';
import { smoothstep } from '../trackPieces';

const FLAKES = 2400;
const frost = new THREE.Color('#a6baca');
const blueHour = new THREE.Color('#4a6178');
const snowAir = new THREE.Color();

export function snowRoofAt(roof: { start: number; end: number }, distance: number): number {
  return smoothstep(roof.start - 5, roof.start + 3, distance) *
    (1 - smoothstep(roof.end - 3, roof.end + 5, distance));
}

export function applySnowAtmosphere(atmosphere: Atmosphere, amount: number) {
  if (amount <= 0) return;
  snowAir.copy(frost).lerp(blueHour, atmosphere.moonDisk);
  atmosphere.skyTop.lerp(snowAir, .54 * amount);
  atmosphere.skyHorizon.lerp(snowAir, .72 * amount);
  atmosphere.cloud.lerp(snowAir, .71 * amount);
  atmosphere.cloudOpacity = Math.max(atmosphere.cloudOpacity, .79 * amount);
  atmosphere.fog.lerp(snowAir, .58 * amount);
  atmosphere.fogFar = THREE.MathUtils.lerp(atmosphere.fogFar, 495, amount);
  atmosphere.keyIntensity *= 1 - .31 * amount;
  atmosphere.sunDisk *= 1 - .84 * amount;
  atmosphere.glare *= 1 - .88 * amount;
}

/** One depth-tested point batch. Flakes fall in world space while the volume recycles around the camera. */
export function createSnowfall(scene: THREE.Scene) {
  let seed = 859311;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const starts = Float32Array.from({ length: FLAKES * 3 }, random);
  const style = Float32Array.from({ length: FLAKES * 3 }, random);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(starts, 3));
  geometry.setAttribute('flake', new THREE.BufferAttribute(style, 3));
  const uniforms = {
    clock: { value: 0 },
    centre: { value: new THREE.Vector3() },
    exposure: { value: 0 },
    pointScale: { value: 1 },
    pixelScale: { value: 1 },
    daylight: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, transparent: true, toneMapped: false,
    vertexShader: /* glsl */ `
      uniform float clock, exposure, pointScale, pixelScale, daylight;
      uniform vec3 centre;
      attribute vec3 flake;
      varying vec2 appearance;
      void main() {
        vec3 volume = vec3(38., 14., 38.);
        float phase = flake.y * 6.283;
        float wind = clock * (.29 + flake.y * .29) + sin(clock * .61 + phase) * .39;
        vec3 drift = vec3(wind, -clock * (.93 + 1.47 * flake.x),
          -wind * .42 + .42 * cos(clock * .75 + phase));
        vec3 local = mod(position * volume + drift - centre + volume * .5, volume) - volume * .5;
        vec4 view = modelViewMatrix * vec4(local + centre, 1.);
        gl_Position = projectionMatrix * view;
        float distance = -view.z;
        float metres = mix(.052, .158, flake.z * flake.z);
        float diameter = metres * pointScale / max(.8, distance);
        gl_PointSize = clamp(diameter, 3.0 * pixelScale, 12.0 * pixelScale);
        vec3 border = abs(local / volume);
        float edge = 1. - smoothstep(.36, .5, max(border.x, max(border.y, border.z)));
        float alpha = exposure * edge * smoothstep(.82, 1.85, distance) *
          (1. - smoothstep(16., 26., distance)) * (.72 + .28 * flake.x);
        appearance = vec2(alpha, .82 + .18 * daylight);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 appearance;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float radius = dot(p, p);
        float alpha = appearance.x * (1. - smoothstep(.62, 1., radius));
        float highlight = 1. - smoothstep(0., 1.1, dot(p + vec2(.29, -.25), p + vec2(.29, -.25)));
        vec3 snow = mix(vec3(.67, .81, .95), vec3(.96, .98, 1.), highlight);
        gl_FragColor = vec4(snow * appearance.y, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'Procedural snowfall';
  points.visible = false;
  points.frustumCulled = false;
  points.renderOrder = 8;
  scene.add(points);
  let count = 0;
  return {
    update(camera: THREE.PerspectiveCamera, amount: number, dt: number, height: number, daylight: number,
      quality: Quality, reducedMotion: boolean, heavy: boolean) {
      const budget = reducedMotion ? 480 : quality === 'low' ? 1320 : FLAKES;
      const nextCount = amount > .025 ? Math.round(budget * (heavy ? 1 : .75)) : 0;
      if (nextCount !== count) {
        count = nextCount;
        points.visible = count > 0;
        geometry.setDrawRange(0, count);
      }
      if (!count) return;
      uniforms.clock.value += Math.min(dt, .08) * (reducedMotion ? .4 : 1);
      uniforms.centre.value.copy(camera.position);
      uniforms.centre.value.y += 2.5;
      uniforms.exposure.value = amount;
      uniforms.pointScale.value = .5 * height * camera.projectionMatrix.elements[5];
      uniforms.pixelScale.value = height / 720;
      uniforms.daylight.value = daylight;
    },
    count: () => count,
    dispose() {
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
