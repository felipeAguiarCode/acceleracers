import * as THREE from 'three';
import type { Quality } from '../render/quality';

interface SprayCar {
  wheels: readonly THREE.Vector3[];
  forward: THREE.Vector3;
  right: THREE.Vector3;
  speedKmh: number;
  slip: number;
  braking: boolean;
  wetness: number;
  liftedSide?: number;
}

const CAPACITY = 512;

/** World-space wheel wakes in one batch. Each quad is either a ballistic drop or a soft cloud of mist. */
export function createWheelSpray(scene: THREE.Scene) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.attributes.position);
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(CAPACITY * 12), 12)
    .setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('source', new THREE.InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('motion', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  geometry.setAttribute('look', new THREE.InterleavedBufferAttribute(buffer, 4, 8));
  const uniforms = { clock: { value: 0 }, mistColor: { value: new THREE.Color() } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 source, motion, look;
      uniform float clock;
      varying vec2 uvLocal;
      varying vec3 style;
      void main() {
        float age = clock - source.w;
        float phase = clamp(age / motion.w, 0.0, 1.0);
        float mist = look.y;
        float flight = age / (1.0 + mist * age * 1.7);
        vec3 world = source.xyz + motion.xyz * flight;
        world.y -= (1.0 - mist) * 4.9 * age * age;
        vec4 view = viewMatrix * vec4(world, 1.0);
        float live = step(0.0, age) * (1.0 - step(motion.w, age));
        float near = smoothstep(.8, 2.4, -view.z);
        float far = 1.0 - smoothstep(31.0, 59.0, -view.z);
        float lift = smoothstep(-.10, .08, world.y - source.y);
        float amount = live * near * far * lift * (1.0 - phase) * (1.0 - phase);
        vec2 spread = mix(vec2(.72, 2.6), vec2(1.85, .79), mist);
        vec2 corner = position.xy * spread;
        if (mist < .5) {
          vec2 drift = (mat3(viewMatrix) * vec3(motion.x, motion.y - 9.8 * age, motion.z)).xy;
          vec2 axis = (drift + vec2(0.0, .001)) / max(.001, length(drift));
          corner = vec2(axis.y, -axis.x) * corner.x + axis * corner.y;
        }
        view.xy += corner * look.x * (1.0 + mist * 3.6 * phase);
        uvLocal = position.xy * 2.0;
        style = vec3(mist, look.z, amount * look.w);
        gl_Position = live > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 mistColor;
      varying vec2 uvLocal;
      varying vec3 style;
      void main() {
        float mask = max(0.0, 1.0 - dot(uvLocal, uvLocal));
        float alpha = mix(mask, mask * mask * mask, style.x) * style.z;
        vec3 water = mistColor * mix(1.22, .88, style.x);
        water = mix(water, vec3(.72, .11, .065), style.y * .47);
        gl_FragColor = vec4(water, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Wet tyre spray';
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let cursor = 0;
  let filled = 0;
  let liveUntil = 0;
  let clock = 0;
  let emitted = 0;
  const previous = Array.from({ length: 4 }, () => ({ position: new THREE.Vector3(), valid: false, drops: 0, mist: 0 }));
  const position = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const rand = (a: number, b: number) => THREE.MathUtils.lerp(a, b, Math.random());

  function particle(car: SprayCar, side: number, mist: boolean, pace: number, when: number, tint: number): void {
    const life = mist ? rand(.53, 1.05) : rand(.24, .51);
    const speed = car.speedKmh / 3.6;
    movement.copy(car.forward).multiplyScalar(-speed * rand(.14, .28));
    movement.addScaledVector(car.right, side * rand(.38, 1.8) + car.slip * speed * .14);
    movement.y = mist ? rand(.45, 1.08) : rand(.83, 2.24) * (.78 + .64 * pace);
    const size = mist ? rand(.39, .64) : rand(.015, .035);
    const alpha = (mist ? rand(.21, .37) : rand(.37, .70)) * Math.sqrt(car.wetness);
    buffer.array.set([
      position.x, position.y + (mist ? .16 : .08), position.z, when,
      movement.x, movement.y, movement.z, life,
      size, Number(mist), tint * rand(.5, 1), alpha,
    ], cursor * 12);
    cursor = (cursor + 1) % CAPACITY;
    filled = Math.min(CAPACITY, filled + 1);
    liveUntil = Math.max(liveUntil, when + life);
    emitted++;
  }

  function emit(car: SprayCar | null, slot: number, dt: number, density: number, lamps: number): void {
    for (let i = 0; i < 2; i++) {
      const wheel = previous[slot * 2 + i];
      const side = i === 0 ? -1 : 1;
      if (!car || car.liftedSide === side || car.wetness <= .02 || car.speedKmh < 15) {
        wheel.valid = false;
        wheel.drops = wheel.mist = 0;
        continue;
      }
      const current = car.wheels[i];
      if (!wheel.valid || wheel.position.distanceToSquared(current) > 144) {
        wheel.position.copy(current);
        wheel.valid = true;
        wheel.drops = wheel.mist = 0;
      }
      const pace = THREE.MathUtils.smoothstep(car.speedKmh, 15, 180);
      const rate = Math.sqrt(car.wetness) * density * pace * (1 + Math.min(.8, 1.2 * Math.abs(car.slip)));
      const tint = car.braking ? .85 : lamps * .29;
      for (const kind of ['drops', 'mist'] as const) {
        const mist = kind === 'mist';
        const credit = wheel[kind];
        const accrual = rate * dt * (mist ? 30 : 121);
        const count = Math.floor(credit + accrual);
        for (let n = 0; n < count; n++) {
          const fraction = THREE.MathUtils.clamp((n + 1 - credit) / accrual, 0, 1);
          position.copy(wheel.position).lerp(current, fraction).addScaledVector(car.right, side * rand(-.10, .13));
          particle(car, side, mist, pace, clock - dt * (1 - fraction), tint);
        }
        wheel[kind] = credit + accrual - count;
      }
      wheel.position.copy(current);
    }
  }

  function reset(): void {
    cursor = filled = liveUntil = clock = emitted = 0;
    for (const wheel of previous) wheel.valid = false;
    mesh.visible = false;
  }

  return {
    update(dt: number, wet: boolean, player: SprayCar | null, rival: SprayCar | null, color: THREE.Color,
      lamps: number, quality: Quality, reducedMotion: boolean) {
      if (!wet) { reset(); return; }
      if (dt <= 0) return;
      clock += dt;
      emitted = 0;
      const density = reducedMotion ? .32 : quality === 'low' ? .49 : quality === 'high' ? .82 : 1;
      emit(player, 0, dt, density, lamps);
      emit(rival, 1, dt, density, lamps);
      if (emitted) buffer.needsUpdate = true;
      geometry.instanceCount = filled;
      uniforms.clock.value = clock;
      uniforms.mistColor.value.copy(color);
      mesh.visible = clock < liveUntil;
    },
    active: () => mesh.visible,
    reset,
    dispose() { scene.remove(mesh); geometry.dispose(); quad.dispose(); material.dispose(); },
  };
}
