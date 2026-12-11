import * as THREE from 'three';
import { ARCADE_FLAME_FRAGMENT } from './arcadeFlame';

const DURATION = 0.3;

import { content } from '../content/catalog';

export function createExhaustFlames(parent: THREE.Group) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const positions = geometry.getAttribute('position');
  const sourceUv = Array.from(geometry.getAttribute('uv').array);
  const sourceIndex = Array.from(geometry.index!.array);
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  // Three crossed planes give the little jet a visible profile from overhead and both sides of the car.
  for (let blade = 0; blade < 3; blade++) {
    const angle = blade * Math.PI / 3;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      vertices.push(x * Math.cos(angle), x * Math.sin(angle), -positions.getY(i) - 0.5);
    }
    uv.push(...sourceUv);
    indices.push(...sourceIndex.map(i => i + positions.count * blade));
  }
  const crossed = new THREE.BufferGeometry();
  crossed.name = 'exhaust-flame-jet';
  crossed.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  crossed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  crossed.setIndex(indices);
  geometry.dispose();

  const material = new THREE.ShaderMaterial({
    uniforms: { uFlame: { value: new THREE.Color() }, uJet: { value: 1 }, age: { value: 1 } },
    vertexShader: /* glsl */`
      uniform float age;
      varying vec2 vUv;
      varying float vOpacity;
      varying float vPhase;
      varying float vAge;
      void main() {
        vUv = vec2(uv.x * 2.0 - 1.0, uv.y);
        vOpacity = (1.0 - age) * (1.0 + 0.5 * age);
        vPhase = 0.32;
        vAge = age;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: ARCADE_FLAME_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    toneMapped: false, forceSinglePass: true,
  });
  const group = new THREE.Group();
  group.name = 'exhaust-flames';
  group.visible = false;
  const tubes: THREE.Mesh[] = [];
  let outlets = 0;
  parent.add(group);
  let elapsed = DURATION;
  let lastCut = 0;
  let lastThrottle = 0;
  let loadTime = 0;
  let cooldown = 0;
  let power = 1;

  function reset(): void {
    group.visible = false;
    elapsed = DURATION;
    lastCut = 0;
    lastThrottle = 0;
    loadTime = cooldown = 0;
  }

  return {
    setPorts(ports: readonly THREE.Vector3[], tint: THREE.Color) {
      material.uniforms.uFlame.value.copy(tint);
      outlets = ports.length;
      while (tubes.length < outlets) {
        const tube = new THREE.Mesh(crossed, material);
        tube.renderOrder = 7;
        tubes.push(tube);
        group.add(tube);
      }
      tubes.forEach((tube, index) => {
        tube.visible = index < ports.length;
        if (ports[index]) tube.position.copy(ports[index]);
      });
      reset();
    },
    update(dt: number, cut: number, throttle: number, revs: number) {
      if (!outlets) return;
      cooldown = Math.max(0, cooldown - dt);
      const shifted = cut > lastCut + 0.005;
      const lifted = lastThrottle >= 0.32 && throttle < 0.32 && loadTime > 0.2 && revs >= 0.66;
      if (cooldown === 0 && (shifted || lifted)) {
        elapsed = 0;
        power = shifted ? 0.9 + Math.random() * 0.28 : 0.63 + Math.random() * 0.32;
        cooldown = shifted ? 0.32 : 0.75 + Math.random() * 0.55;
      } else elapsed = Math.min(DURATION, elapsed + dt);
      loadTime = throttle > 0.65 && revs > 0.62 ? Math.min(1, loadTime + dt) : Math.max(0, loadTime - dt * 1.5);
      lastCut = cut;
      lastThrottle = throttle;
      group.visible = elapsed < DURATION;
      if (!group.visible) return;
      const age = elapsed / DURATION;
      material.uniforms.age.value = age;
      tubes.forEach((tube, index) => {
        const flash = 0.56 + 0.44 * THREE.MathUtils.smoothstep(age, 0, 0.12);
        const flicker = 0.91 + 0.09 * Math.cos(elapsed * 83 + index * 3);
        const width = THREE.MathUtils.lerp(0.43, 0.13, age) * Math.sqrt(power);
        const reach = (0.23 + 1.43 * (1 - age) ** 0.82) * flash * flicker * power;
        tube.scale.set(width, width, reach).multiplyScalar(content.effects.exhaust ?? 1);
      });
    },
    reset,
    dispose() {
      crossed.dispose();
      material.dispose();
      group.removeFromParent();
    },
  };
}
