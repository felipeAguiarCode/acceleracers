import * as THREE from 'three';
import { RAIL_OFFSET } from '../track';
import { smoothstep } from '../trackPieces';
import { markGuardrails, type Chunk } from './common';
import { sweep } from './tunnels';

export function routeBeaconMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'Aonami luminous route barriers',
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { clock: { value: 0 }, night: { value: 1 } }]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float endFade;
      varying vec2 panel;
      varying float fade;
      void main() {
        panel = uv;
        fade = endFade;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float clock;
      uniform float night;
      varying vec2 panel;
      varying float fade;
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 v = b - a;
        return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
      }
      void main() {
        // Every tile has a hollow chevron traced by six strokes in metres.
        vec2 p = vec2(mod(panel.y, 6.2) - 3.1, panel.x);
        vec2 a = vec2(-.98, .37), b = vec2(.04, 1.29), c = vec2(-.98, 2.28);
        vec2 d = vec2(-.48, 2.28), e = vec2(.67, 1.29), f = vec2(-.48, .37);
        float edge = min(min(segment(p, a, b), segment(p, b, c)), segment(p, c, d));
        edge = min(edge, min(min(segment(p, d, e), segment(p, e, f)), segment(p, f, a)));
        float aa = clamp(fwidth(edge), .012, .075);
        float stroke = 1.0 - smoothstep(.032 - aa * .75, .038 + aa * .75, edge);
        float aura = 1.0 - smoothstep(.021, .24, edge);
        float beams = max(1.0 - smoothstep(.012, .055, abs(panel.x - .16)),
                          .5 * (1.0 - smoothstep(.013, .044, abs(panel.x - 2.49))));
        float scan = .5 + .5 * cos(panel.x * 81.0 - clock * 3.8);
        float wave = .85 + .15 * sin(panel.y * .18 - clock * 4.3);
        float body = smoothstep(0.0, .2, panel.x) * (1.0 - smoothstep(2.35, 2.62, panel.x));
        vec3 warm = mix(vec3(1.0, .035, .014), vec3(1.0, .22, .07), stroke);
        vec3 light = warm * mix(.88, 1.15, night)
          * (.34 + aura * .9 + stroke * 2.3 + beams * 1.15) * wave;
        float alpha = min(.93, body * (.058 + scan * .022) + stroke * .83 + aura * .31 + beams * .36);
        gl_FragColor = vec4(light, alpha * fade);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** The projection stays outside the usable lanes and follows the verge through curves and grade changes. */
export function addRouteBeacons(chunk: Chunk, runs: readonly (readonly [number, number])[], material: THREE.Material) {
  for (const [from, to] of runs) {
    const start = Math.max(chunk.start, from), end = Math.min(chunk.end, to);
    if (end <= start) continue;
    for (const side of [-1, 1]) {
      const rail = side * (RAIL_OFFSET + 0.19);
      const geometry = sweep(start, end, [[rail, 0.55], [rail + side * 0.46, 3.23]], 2.5, 1);
      const uv = geometry.getAttribute('uv');
      const fade = new Float32Array(uv.count);
      for (let i = 0; i < fade.length; i++) {
        const distance = uv.getY(i);
        fade[i] = smoothstep(from, from + 13, distance) * (1 - smoothstep(to - 13, to, distance));
      }
      geometry.setAttribute('endFade', new THREE.BufferAttribute(fade, 1));
      const fence = new THREE.Mesh(geometry, material);
      fence.name = 'Aonami digital chevrons';
      fence.renderOrder = 3;
      chunk.group.add(fence);
      markGuardrails(chunk, fence);
    }
  }
}
