import * as THREE from 'three';
import type { Atmosphere } from '../render/atmosphere';
import { getSignTexture } from '../world/common';

/** The same local UVs and profiles drive both a world batch and the Studio object preview. */
export function createSceneryMaterial(station: boolean, preview = false) {
  const board = station ? getSignTexture('MIZUUMI', '水海駅', '#def2ab', 256, '#203528') : null;
  const daylight = new THREE.Color(1, 1, 1);
  const direction = new THREE.Vector3(.42, .56, .68).normalize();
  const material = new THREE.ShaderMaterial({
    name: 'Procedural buildings and stone',
    fog: !preview,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uSceneryDay: { value: daylight },
      uSceneryNight: { value: 0 },
      uSceneryWet: { value: 0 },
      uSceneryKey: { value: direction },
      uStationBoard: { value: null },
    }]),
    defines: { ...(board ? { STATION_BOARD: 1 } : {}), ...(preview ? { SCENERY_PREVIEW: 1 } : {}) },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      attribute vec3 color;
      attribute float scenerySurface;
      #ifndef SCENERY_PREVIEW
        attribute float scenerySeed;
      #endif
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vTint;
      varying vec2 vLayout;
      varying float vSurface;
      varying float vSeed;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vTint = color;
        vLayout = uv;
        vSurface = scenerySurface;
        #ifdef SCENERY_PREVIEW
          vSeed = 594.0;
        #else
          vSeed = scenerySeed;
        #endif
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uSceneryDay;
      uniform vec3 uSceneryKey;
      uniform float uSceneryNight;
      uniform float uSceneryWet;
      #ifdef STATION_BOARD
        uniform sampler2D uStationBoard;
      #endif
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vTint;
      varying vec2 vLayout;
      varying float vSurface;
      varying float vSeed;
      float grain(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float band(float p, float a, float b, float edge) {
        return smoothstep(a - edge, a + edge, p) * (1.0 - smoothstep(b - edge, b + edge, p));
      }
      void main() {
        vec3 normal = normalize(vNormal);
        float side = max(0.0, dot(normal, uSceneryKey));
        float shadow = .58 + .27 * smoothstep(.02, .25, side) + .15 * smoothstep(.47, .78, side);
        vec3 pigment = vTint * uSceneryDay * shadow;
        vec3 glow = vec3(0.0);
        if ((vSurface > .5 && vSurface < 1.5) || vSurface > 6.5) {
          vec2 unit = fract(vLayout);
          vec2 pixel = min(vec2(.24), max(fwidth(vLayout), vec2(.005)));
          float shop = step(6.5, vSurface);
          float resolution = 1.0 - smoothstep(.28, .77, max(pixel.x, pixel.y) + .7 * max(fwidth(vLayout.x), fwidth(vLayout.y)));
          float pane = band(unit.x, .21 - shop * .09, .79 + shop * .09, pixel.x)
                     * band(unit.y, .23 - shop * .09, .78, pixel.y);
          float frame = band(unit.x, .15, .85, pixel.x) * band(unit.y, .16, .85, pixel.y);
          pane = mix(.33 + shop * .13, pane, resolution);
          pigment = mix(pigment, pigment * .58, mix(.48, frame, resolution) * .6);
          vec3 glass = vec3(.12, .21, .27) * uSceneryDay * (.52 + .34 * unit.y + side * .37);
          pigment = mix(pigment, glass, pane * .93);
          // Round the instance attribute before hashing so interpolation noise cannot change a window's state.
          float seed = floor(vSeed + .5);
          vec2 cell = floor(vLayout) + seed * vec2(1.0, .9375);
          float on = grain(cell);
          vec3 warm = mix(vec3(1.0, .70, .37), vec3(.48, .83, 1.0), step(.77, on));
          glow = mix(vec3(.86, .74, .54), warm, resolution) * uSceneryNight *
            mix(.34, smoothstep(.54, .68, on) * (.49 + on * .55), resolution) * pane;
        } else if (vSurface > 1.5 && vSurface < 2.5) {
          vec2 p = vec2(vWorld.x * .88 + vWorld.z * .48, vWorld.y - vWorld.z * .09);
          float seam = .5 + .5 * sin(p.y * 12.7 + sin(p.x * 3.8) * .83 + sin(p.y * 4.16 + floor(vSeed + .5) * .078));
          float detail = 1.0 - smoothstep(.06, .32, max(fwidth(p.x), fwidth(p.y)));
          float grains = grain(floor(p * 16.0));
          pigment *= .88 + detail * (.16 * seam + .13 * grains);
          float moss = smoothstep(.18, .8, normal.y) * smoothstep(.17, .83, sin(p.x * 2.1 + sin(p.y * 1.43)));
          pigment = mix(pigment, pigment * vec3(.67, .89, .64), moss * .56);
        } else if (vSurface > 2.5 && vSurface < 3.5) {
          glow = vTint * (.12 + .81 * uSceneryNight);
        } else if (vSurface > 3.5 && vSurface < 4.5) {
          pigment += vTint * .19 * pow(side, 3.0);
        } else if (vSurface > 4.5 && vSurface < 5.5) {
          #ifdef STATION_BOARD
            vec3 sign = texture2D(uStationBoard, vLayout).rgb;
            pigment = sign * uSceneryDay;
            glow = sign * uSceneryNight * .74;
          #endif
        } else if (vSurface > 5.5 && vSurface < 6.5) {
          float bars = .5 + .5 * cos(vLayout.x * 117.0);
          float visible = 1.0 - smoothstep(.012, .035, fwidth(vLayout.x));
          pigment *= .96 + (bars - .5) * visible * .41;
        }
        pigment *= 1.0 - uSceneryWet * (.12 + .17 * max(0.0, normal.y));
        gl_FragColor = vec4(pigment + glow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.uStationBoard.value = board;
  if (board) material.addEventListener('dispose', () => board.dispose());
  return {
    material,
    upload(renderer: THREE.WebGLRenderer) { if (board) renderer.initTexture(board); },
    atmosphere(atmosphere: Atmosphere, key: THREE.Vector3, wet: number) {
      const night = THREE.MathUtils.smoothstep(atmosphere.lamps, .06, .9);
      (material.uniforms.uSceneryDay.value as THREE.Color).setRGB(1 - night * .66, 1 - night * .57, 1 - night * .43);
      (material.uniforms.uSceneryKey.value as THREE.Vector3).copy(key);
      material.uniforms.uSceneryNight.value = night;
      material.uniforms.uSceneryWet.value = wet;
    },
    dispose() { material.dispose(); },
  };
}
