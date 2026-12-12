import * as THREE from 'three';
import { SKY_SUN, type Atmosphere } from '../render/atmosphere';

// Seamless wind ripples. The red and green channels encode surface slopes and blue holds
// the crest height. Baking this once lets the GPU filter all three together towards the horizon.
const tileSize = 128;
let ripplePixels: Uint8Array<ArrayBuffer> | undefined;
function rippleTexture() {
  if (!ripplePixels) {
    const heights = new Float32Array(tileSize * tileSize);
    for (let y = 0; y < tileSize; y++) for (let x = 0; x < tileSize; x++) {
      const u = x * 2 * Math.PI / tileSize, v = y * 2 * Math.PI / tileSize;
      const wind = .94 * Math.sin(u + v) + .72 * Math.cos(2 * u - v);
      heights[y * tileSize + x] = .48 * Math.sin(2 * u + 5 * v + 2.1 * wind)
        + .31 * Math.sin(3 * u - 7 * v + Math.sin(u + 2 * v))
        + .15 * Math.cos(5 * u + 11 * v - 2.7 * wind) + .06 * Math.sin(7 * u - 16 * v + wind);
    }
    ripplePixels = new Uint8Array(heights.length * 4);
    const mask = tileSize - 1;
    for (let y = 0; y < tileSize; y++) for (let x = 0; x < tileSize; x++) {
      const i = y * tileSize + x;
      const dx = heights[y * tileSize + ((x + 1) & mask)] - heights[y * tileSize + ((x - 1) & mask)];
      const dz = heights[((y + 1) & mask) * tileSize + x] - heights[((y - 1) & mask) * tileSize + x];
      ripplePixels[4 * i] = 128 + Math.round(THREE.MathUtils.clamp(dx * 1.55, -1, 1) * 127);
      ripplePixels[4 * i + 1] = 128 + Math.round(THREE.MathUtils.clamp(dz, -1, 1) * 127);
      ripplePixels[4 * i + 2] = Math.round((.5 + .5 * heights[i]) * 255);
      ripplePixels[4 * i + 3] = 255;
    }
  }
  const tile = new THREE.DataTexture(ripplePixels, tileSize, tileSize);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = THREE.LinearFilter;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

export function waterMaterial(chop: number, banks = false) {
  const tile = rippleTexture();
  const water = new THREE.ShaderMaterial({
    name: 'Wind ripples',
    vertexColors: banks,
    uniforms: {
      time: { value: 0 }, uRipples: { value: tile }, uChop: { value: chop },
      uDeep: { value: new THREE.Color().setRGB(.045, .47, .56) },
      uShallow: { value: new THREE.Color().setRGB(.075, .68, .69) },
      uFar: { value: new THREE.Color().setRGB(.54, .77, .79) },
      uGlitter: { value: .5 }, uMoon: { value: 0 },
      uGlitterColor: { value: new THREE.Color(1, .95, .82) }, uGlitterDir: { value: SKY_SUN.clone() },
    },
    vertexShader: `varying vec3 vWorld; varying float vDepth; varying float vBank;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.);
        vWorld = world.xyz;
        vec4 mv = viewMatrix * world;
        vDepth = -mv.z;
        vBank = 0.;
        #ifdef USE_COLOR
          vBank = color.r;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uRipples;
      uniform float time, uChop, uGlitter, uMoon;
      uniform vec3 uDeep, uShallow, uFar, uGlitterColor, uGlitterDir;
      varying vec3 vWorld; varying float vDepth; varying float vBank;
      void main() {
        vec2 p = vWorld.xz;
        vec3 eye = normalize(cameraPosition - vWorld);
        vec3 swell = texture2D(uRipples, p / 148. + time * vec2(.006, -.009)).rgb;
        mat2 turn = mat2(.8, .6, -.6, .8);
        vec2 drift = (swell.rg - .5) * .18;
        vec3 wind = texture2D(uRipples, turn * p / 32. + drift + time * vec2(-.013, .019)).rgb;
        vec3 chop = texture2D(uRipples, p / 9. - drift + time * vec2(.026, -.038)).rgb;
        float gust = smoothstep(.16, .79, swell.b);
        vec2 slope = (swell.rg - .5) * .52 + ((wind.rg - .5) * turn) * .63
          + (chop.rg - .5) * (.16 + .34 * gust);
        vec3 n = normalize(vec3(-slope.x * uChop, 1., -slope.y * uChop));
        float facet = dot(n.xz, uGlitterDir.xz);
        float depthTint = clamp(.12 + .43 * swell.b + .40 * vBank + 1.1 * facet, 0., 1.);
        vec3 color = mix(uDeep, uShallow, depthTint) * (.88 + .22 * wind.b + .48 * facet);
        #ifdef USE_COLOR
          // Sheltered banks cast a broken dark reflection just inside the edge of the water.
          float bankReflection = smoothstep(.64, 1., vBank + (wind.b - .5) * .17);
          color *= vec3(.72, .84, .79) * (1. - .26 * bankReflection);
        #endif
        float grazing = pow(1. - clamp(dot(eye, n), 0., 1.), 4.);
        color = mix(color, uFar, .38 * grazing);
        float crest = smoothstep(.66, .86, wind.b + .20 * (chop.b - .5));
        float foam = crest * smoothstep(.39, .81, swell.b) * (.075 * uChop + .16 * vBank);
        color = mix(color, mix(uShallow, uGlitterColor, .48), foam);
        float reflection = max(0., dot(reflect(-eye, n), uGlitterDir));
        float glitter = .24 * pow(reflection, 31.) + pow(reflection, mix(160., 230., uMoon));
        color += uGlitterColor * glitter * uGlitter * mix(1.8, .67, uMoon);
        color = mix(color, uFar, smoothstep(750., 3300., vDepth) * .81);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  water.addEventListener('dispose', () => tile.dispose());
  return water;
}

export function createWater(root: THREE.Group, centre: THREE.Vector3, level: number,
  size: number | THREE.BufferGeometry = 44000, chop = 1): THREE.ShaderMaterial {
  const material = waterMaterial(chop);
  const water = new THREE.Mesh(typeof size === 'number' ? new THREE.PlaneGeometry(size, size) : size, material);
  water.rotation.x = -Math.PI / 2;
  water.position.set(centre.x, level, centre.z);
  root.add(water);
  return material;
}

export function setWaterAtmosphere(water: THREE.ShaderMaterial, atmosphere: Atmosphere, glitterDirection: THREE.Vector3): void {
  water.uniforms.uDeep.value.copy(atmosphere.seaDeep);
  water.uniforms.uShallow.value.copy(atmosphere.seaShallow);
  water.uniforms.uFar.value.copy(atmosphere.seaFar);
  water.uniforms.uGlitter.value = atmosphere.glitter;
  water.uniforms.uMoon.value = atmosphere.moonDisk;
  water.uniforms.uGlitterColor.value.copy(atmosphere.glitterColor);
  water.uniforms.uGlitterDir.value.copy(glitterDirection);
}
