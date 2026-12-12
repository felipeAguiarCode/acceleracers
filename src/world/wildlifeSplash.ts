import * as THREE from 'three';
import type { Atmosphere } from '../render/atmosphere';

export const SPLASH_LIFETIME = 2.6;

/** Local +Z follows the animal so the water thrown forwards stays aligned on either bank. */
export function makeSpray(parent: THREE.Group, landing: boolean) {
  const root = new THREE.Group();
  root.name = landing ? 'Wildlife re-entry' : 'Wildlife breach';
  parent.add(root);
  const foam = new THREE.Color('#e7f7f8');
  const film = new THREE.Color('#69b4c4');
  const uniforms = { uAge: { value: 0 }, uFoam: { value: foam }, uFilm: { value: film } };
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `varying vec2 vDisk;
      void main() { vDisk = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uAge; uniform vec3 uFoam, uFilm; varying vec2 vDisk;
      void main() {
        float angle = atan(vDisk.y, vDisk.x);
        float curl = sin(5. * angle + uAge * 1.7) + .5 * sin(13. * angle - uAge);
        float r = length(vDisk) + .027 * curl;
        float front = .28 + .62 * (1. - exp(-1.4 * uAge));
        float aa = max(fwidth(r), .009);
        float rim = 1. - smoothstep(.012, .029 + aa, abs(r - front));
        float inner = 1. - smoothstep(.025, .065 + aa, abs(r - front + .14));
        float bubbles = .5 + .5 * sin(34. * vDisk.x + 3. * sin(16. * vDisk.y)) * sin(25. * vDisk.y + curl);
        float wake = (1. - smoothstep(.03, front, r)) * smoothstep(.29, .68, bubbles);
        float foam = rim * (.72 + .20 * curl) + .56 * inner * bubbles + .75 * wake;
        float fade = 1. - smoothstep(.24, 2.6, uAge);
        gl_FragColor = vec4(mix(uFilm, uFoam, clamp(foam, 0., 1.)), clamp(foam, 0., 1.) * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  surface.position.y = .09;
  // Open, scalloped sheet. Its tallest fingers thin out and break as they fall.
  const sheet = new THREE.CylinderGeometry(1, .64, 1, 64, 1, true);
  const pos = sheet.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(x, z);
    const finger = .5 + .5 * Math.cos(a * 13 + 1.6 * Math.sin(3 * a));
    const lip = pos.getY(i) > 0;
    const flare = lip ? 1 + .15 * finger + .07 * Math.sin(a * 5) : 1;
    pos.setXYZ(i, x * flare, lip ? .27 + .26 * z + .65 * finger ** 2 : 0, z * flare);
  }
  const crown = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, uniforms,
    vertexShader: `varying vec2 vSheet;
      void main() { vSheet = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uFilm, uFoam; uniform float uAge; varying vec2 vSheet;
      void main() {
        float a = 6.28318 * vSheet.x, h = vSheet.y;
        float filament = .5 + .5 * cos(27. * a + 2. * sin(4. * a) + 2.6 * h);
        float lip = smoothstep(.64, .98, h);
        float holes = smoothstep(.08, .46, filament + .62 * (1. - h) - .29 * uAge);
        float alpha = (.34 + .43 * lip + .19 * filament) * holes * (1. - smoothstep(.37, 1.1, uAge));
        gl_FragColor = vec4(mix(uFilm, uFoam, .18 + .57 * lip + .25 * filament), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  crown.renderOrder = 1;
  const count = landing ? 67 : 39;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: foam, transparent: true, depthWrite: false }), count);
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.renderOrder = 2;
  root.add(surface, crown, drops);
  const jets = Array.from({ length: count }, (_, i) => {
    const a = i * 2.399963 + (landing ? .8 : 0);
    const fan = Math.sin(i * 13.1) * .5 + .5;
    const speed = 2.9 + 4.8 * fan;
    return { x: Math.cos(a) * speed, z: Math.sin(a) * speed + (landing ? 3.2 : -1.6),
      lift: 4.8 + 6.8 * (.5 + .5 * Math.cos(i * 7.73)), delay: (i % 8) * .028,
      size: .055 + .15 * fan, startX: Math.cos(a), startZ: Math.sin(a) };
  });
  const pose = new THREE.Object3D(), velocity = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  root.visible = false;
  return {
    hide() { root.visible = false; },
    setAtmosphere(atmosphere: Atmosphere) {
      foam.copy(atmosphere.glitterColor).multiplyScalar(1.14 - .59 * atmosphere.moonDisk);
      film.copy(atmosphere.seaShallow).lerp(foam, .27);
      drops.material.color.copy(foam);
    },
    update(origin: THREE.Vector3, age: number, heading: number, bodySize: number) {
      root.visible = age >= 0 && age < SPLASH_LIFETIME;
      if (!root.visible) return;
      root.position.copy(origin);
      root.rotation.y = heading;
      const scale = (landing ? 1.28 : .82) * Math.sqrt(bodySize / 12);
      root.scale.setScalar(scale);
      uniforms.uAge.value = age;
      const breadth = 4.4 + 4.7 * age;
      surface.scale.set(breadth, 1, breadth * (landing ? 1.26 : 1.46));
      surface.position.z = age * (landing ? 1.7 : -.75);
      crown.visible = age < 1.1;
      const radius = 1.45 + 3.8 * age;
      const lift = Math.max(.02, age * (13.2 - 12.8 * age));
      crown.scale.set(radius, lift * (landing ? 1.23 : .96), radius * 1.22);
      crown.position.z = age * (landing ? 2 : -1.4);
      let live = 0;
      for (const jet of jets) {
        const t = age - jet.delay, height = t * (jet.lift - 8.8 * t);
        if (t <= 0 || height < 0) continue;
        pose.position.set(jet.startX * 1.4 + jet.x * t, height, jet.startZ * 1.5 + jet.z * t);
        velocity.set(jet.x, jet.lift - 17.6 * t, jet.z);
        const length = velocity.length();
        pose.quaternion.setFromUnitVectors(up, velocity.multiplyScalar(1 / length));
        const size = jet.size * Math.min(1, .45 + height * 1.6);
        pose.scale.set(size, size * (1.25 + .16 * length), size);
        pose.updateMatrix();
        drops.setMatrixAt(live++, pose.matrix);
      }
      drops.count = live;
      drops.visible = live > 0;
      if (live) drops.instanceMatrix.needsUpdate = true;
    },
  };
}
