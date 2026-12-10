import * as THREE from 'three';

const DURATION = 0.22;
const fragmentShader = /* glsl */`
  uniform vec3 tint;
  uniform float age;
  varying vec2 vUv;
  void main() {
    float t = vUv.y;
    float sway = sin(t * 13.0 - age * 30.0) * t * 0.21;
    float radius = mix(0.62, 0.03, pow(t, 1.7));
    radius *= 0.9 + 0.1 * sin(t * 21.0 - age * 27.0);
    float across = abs(vUv.x * 2.0 - 1.0 + sway) / radius;
    float edge = 1.0 - smoothstep(0.38, 1.0, across);
    float root = smoothstep(0.0, 0.03, t);
    float core = (1.0 - smoothstep(0.0, 0.54, across)) * exp(-4.6 * t);
    float tips = 0.86 + 0.14 * sin(t * 37.0 - age * 70.0);
    vec3 color = mix(tint * 1.35, vec3(1.0, 0.96, 0.87) * 1.8, core * 0.92);
    gl_FragColor = vec4(color, root * edge * tips * (1.0 - t * 0.78) * (1.0 - age));
    #include <colorspace_fragment>
  }`;

export function createExhaustFlames(parent: THREE.Group) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const positions = geometry.getAttribute('position');
  const horizontal: number[] = [];
  const vertical: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = -positions.getY(i) - 0.5;
    horizontal.push(x, 0, z);
    vertical.push(0, x, z);
  }
  const crossed = new THREE.BufferGeometry();
  crossed.setAttribute('position', new THREE.Float32BufferAttribute([...horizontal, ...vertical], 3));
  const uv = Array.from(geometry.getAttribute('uv').array);
  crossed.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv], 2));
  const index = Array.from(geometry.index!.array);
  crossed.setIndex([...index, ...index.map(i => i + positions.count)]);
  geometry.dispose();

  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color() }, age: { value: 1 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false, forceSinglePass: true,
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
      material.uniforms.tint.value.copy(tint);
      outlets = ports.length;
      while (tubes.length < outlets) {
        const tube = new THREE.Mesh(crossed, material);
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
        const flicker = 0.92 + 0.08 * Math.cos(elapsed * 98 + index * 3);
        const width = THREE.MathUtils.lerp(0.25, 0.08, age);
        tube.scale.set(width, width, (0.82 - 0.69 * age) * flicker * power);
      });
    },
    reset,
    dispose() {
      crossed.dispose();
      material.dispose();
    },
  };
}
