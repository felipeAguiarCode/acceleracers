import * as THREE from 'three';
import { sharpTexture } from '../render/sharpTextures';
import { canvasTexture, hash } from '../world/common';

const RAIL_FINISHES = {
  galvanized: { color: '#ffffff', roughness: 0.44, metalness: 0.52 },
  painted: { color: '#fff5df', roughness: 0.52, metalness: 0.35 },
  coated: { color: '#acbacc', roughness: 0.5, metalness: 0.43 },
};

export function createGalvanizedRail(finish: keyof typeof RAIL_FINISHES) {
  // Twin ridges on each face, inside the dimensions of the regular instanced rail.
  const front = [[-0.29, -0.5], [-0.39, -0.44], [-0.5, -0.24], [-0.4, -0.11], [-0.27, 0],
    [-0.4, 0.11], [-0.5, 0.24], [-0.39, 0.44], [-0.29, 0.5]];
  const profile = [...front, ...front.map(([x, y]) => [-x, y]).reverse()];
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i < profile.length; i++) {
    const [x, y] = profile[i], [nextX, nextY] = profile[(i + 1) % profile.length];
    const start = positions.length / 3;
    positions.push(x, y, -0.5, nextX, nextY, -0.5, x, y, 0.5, nextX, nextY, 0.5);
    uvs.push(y + 0.5, 0, nextY + 0.5, 0, y + 0.5, 1, nextY + 0.5, 1);
    indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.name = 'Galvanized W-beam';
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const map = sharpTexture(canvasTexture(64, 512, context => {
    const sheet = context.createLinearGradient(0, 0, 64, 0);
    for (const [at, color] of [[0, '#788589'], [0.14, '#929fa0'], [0.31, '#c0cbc9'], [0.5, '#849395'],
      [0.63, '#a8b5b4'], [0.75, '#c3cdcb'], [1, '#8e9b9c']] as const) sheet.addColorStop(at, color);
    context.fillStyle = sheet;
    context.fillRect(0, 0, 64, 512);
    const grain = context.getImageData(0, 0, 64, 512);
    for (let i = 0; i < grain.data.length; i += 4) {
      const value = (hash(i * 0.79) - 0.5) * 26;
      for (let channel = 0; channel < 3; channel++) grain.data[i + channel] += value;
    }
    context.putImageData(grain, 0, 0);
    context.fillStyle = '#374950';
    context.fillRect(0, 0, 64, 4);
    context.fillStyle = '#d9dedb';
    context.fillRect(0, 4, 64, 2);
    for (const x of [22, 42]) for (const y of [17, 494]) {
      context.fillStyle = '#465458';
      context.fillRect(x - 3, y - 3, 6, 7);
      context.fillStyle = '#b6c1bd';
      context.fillRect(x - 2, y - 3, 4, 4);
    }
  }, true));
  return { geometry, material: new THREE.MeshStandardMaterial({ map, ...RAIL_FINISHES[finish] }) };
}

/** A cat's eye lights up when viewed from close to the direction of an active headlamp. */
export function createRailRetroreflection() {
  const positions = [new THREE.Vector4(), new THREE.Vector4()];
  const axes = [new THREE.Vector3(), new THREE.Vector3()];
  const source = new THREE.Vector3();
  return {
    apply(material: THREE.MeshBasicMaterial) {
      material.customProgramCacheKey = () => 'rail-retroreflection';
      material.onBeforeCompile = shader => {
        shader.uniforms.railLight = { value: positions };
        shader.uniforms.railAxis = { value: axes };
        shader.vertexShader = 'varying vec3 vReflectorWorld;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec4 marker = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            marker = instanceMatrix * marker;
          #endif
          vReflectorWorld = (modelMatrix * marker).xyz;
        `);
        shader.fragmentShader = /* glsl */ `
          uniform vec4 railLight[2];
          uniform vec3 railAxis[2];
          varying vec3 vReflectorWorld;
        ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
          vec3 towardEye = normalize(cameraPosition - vReflectorWorld);
          float lit = 0.0;
          for (int i = 0; i < 2; i++) {
            vec3 fromLamp = vReflectorWorld - railLight[i].xyz;
            float range = length(fromLamp);
            vec3 ray = fromLamp / max(range, 0.01);
            float cone = smoothstep(0.84, 0.96, dot(ray, railAxis[i]));
            float returnAngle = smoothstep(0.72, 0.98, -dot(ray, towardEye));
            lit = max(lit, railLight[i].w * cone * returnAngle * (1.0 - smoothstep(18.0, 65.0, range)));
          }
          outgoingLight *= 1.0 + 5.5 * lit;
          #include <opaque_fragment>
        `);
      };
    },
    update(player: THREE.SpotLight, rival: THREE.SpotLight) {
      for (const [i, light] of [player, rival].entries()) {
        light.getWorldPosition(source);
        positions[i].set(source.x, source.y, source.z, Math.min(1, light.intensity / 10));
        light.target.getWorldPosition(axes[i]).sub(source).normalize();
      }
    },
  };
}
