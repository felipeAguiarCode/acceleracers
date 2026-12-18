import * as THREE from 'three';
import type { Atmosphere } from '../render/atmosphere';
import type { Quality } from '../render/quality';

const FLAKES = 2200;
const frost = new THREE.Color('#a6baca');
const blueHour = new THREE.Color('#4a6178');
const snowAir = new THREE.Color();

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
    daylight: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite: false, transparent: true,
    vertexShader: /* glsl */ `
      uniform float clock, exposure, pointScale, daylight;
      uniform vec3 centre;
      attribute vec3 flake;
      varying vec3 appearance;
      void main() {
        vec3 volume = vec3(46., 17., 46.);
        float phase = flake.y * 6.283;
        float wind = clock * (.42 + flake.y * .26) + sin(clock * .69 + phase) * .57;
        vec3 drift = vec3(wind, -clock * (.48 + 1.21 * flake.x),
          -wind * .41 + .75 * cos(clock * .87 + phase));
        vec3 local = mod(position * volume + drift - centre + volume * .5, volume) - volume * .5;
        vec4 view = modelViewMatrix * vec4(local + centre, 1.);
        gl_Position = projectionMatrix * view;
        float distance = -view.z;
        float metres = mix(.025, .106, flake.z * flake.z);
        gl_PointSize = clamp(metres * pointScale / max(.5, distance), 1.0, 14.0);
        float edge = 1. - smoothstep(.36, .5, max(abs(local.x / volume.x),
          max(abs(local.y / volume.y), abs(local.z / volume.z))));
        float alpha = exposure * edge * smoothstep(.7, 2.2, distance) *
          (1. - smoothstep(13., 28., distance)) * (.25 + .43 * flake.x);
        appearance = vec3(alpha, phase + clock * (.36 + flake.x), .57 + .43 * daylight);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 appearance;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float c = cos(appearance.y), s = sin(appearance.y);
        p = mat2(c, -s, s, c) * p;
        float radius = length(p * vec2(1., 1.21));
        float rim = .80 + .09 * cos(6. * atan(p.y, p.x + .0001));
        float alpha = appearance.x * (1. - smoothstep(rim * .47, rim, radius));
        gl_FragColor = vec4(vec3(.78, .89, 1.) * appearance.z, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'Procedural snowfall';
  points.visible = false;
  points.frustumCulled = false;
  scene.add(points);
  let count = 0;
  return {
    update(camera: THREE.PerspectiveCamera, amount: number, dt: number, height: number, daylight: number,
      quality: Quality, reducedMotion: boolean) {
      count = amount > .025 ? reducedMotion ? 380 : quality === 'high' ? FLAKES : 1130 : 0;
      points.visible = count > 0;
      if (!count) return;
      geometry.setDrawRange(0, count);
      uniforms.clock.value += Math.min(dt, .08) * (reducedMotion ? .4 : 1);
      uniforms.centre.value.copy(camera.position);
      uniforms.centre.value.y += 2.5;
      uniforms.exposure.value = amount;
      uniforms.pointScale.value = .5 * height * camera.projectionMatrix.elements[5];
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
