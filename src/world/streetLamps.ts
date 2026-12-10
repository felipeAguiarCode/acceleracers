import * as THREE from 'three';
import { addInstances } from './common';

const SHAFT = new THREE.CylinderGeometry(0.045, 1, 1, 28, 1, true);
const UP = new THREE.Vector3(0, 1, 0);

export function streetLampBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 }, tint: { value: new THREE.Color('#ffd2a1') } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vPosition;
      varying vec3 vRadial;
      varying float vHeight;
      void main() {
        mat4 lampMatrix = modelViewMatrix * instanceMatrix;
        vec4 view = lampMatrix * vec4(position, 1.0);
        vHeight = position.y + 0.5;
        vPosition = view.xyz;
        vRadial = normalize(mat3(lampMatrix) * vec3(normal.x, 0.0, normal.z));
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform float strength;
      uniform vec3 tint;
      varying vec3 vPosition;
      varying vec3 vRadial;
      varying float vHeight;
      void main() {
        float face = abs(dot(normalize(vRadial), normalize(vPosition)));
        float edge = smoothstep(0.07, 0.94, face);
        float lengthFade = smoothstep(0.0, 0.28, vHeight) * (1.0 - smoothstep(0.93, 1.0, vHeight));
        float depth = -vPosition.z;
        float distanceFade = smoothstep(2.0, 8.0, depth) * (1.0 - smoothstep(145.0, 285.0, depth));
        gl_FragColor = vec4(tint, strength * edge * lengthFade * distanceFade * mix(0.48, 1.0, vHeight));
        #include <colorspace_fragment>
      }
    `,
  });
}

export function addStreetLampBeams(group: THREE.Group, material: THREE.Material,
  heads: readonly THREE.Matrix4[], pools: readonly THREE.Matrix4[]): void {
  const source = new THREE.Vector3(), target = new THREE.Vector3(), axis = new THREE.Vector3();
  const centre = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const transforms = heads.map((head, index) => {
    source.setFromMatrixPosition(head);
    source.y -= 0.09;
    const pool = pools[index];
    target.setFromMatrixPosition(pool);
    axis.subVectors(source, target);
    const length = axis.length();
    rotation.setFromUnitVectors(UP, axis.normalize());
    scale.set(Math.min(7, Math.hypot(pool.elements[0], pool.elements[2]) * 0.41), length,
      Math.min(8, Math.hypot(pool.elements[8], pool.elements[10]) * 0.41));
    return new THREE.Matrix4().compose(centre.lerpVectors(source, target, 0.5), rotation, scale);
  });
  const beams = addInstances(group, SHAFT, material, transforms);
  if (beams) {
    beams.renderOrder = 3;
    beams.name = 'street-lamp-beams';
  }
}
