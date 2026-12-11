import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createGarageMotion, motionFade } from '../development/studio/garage-motion';
import { mirrorLamp, lightRear, styleLenses } from '../src/render/vehicleOptics';
import { createHeadBeams } from '../src/render/headBeams';

test('independent lamp origins, gains and colours drive the actual lens and beam materials', () => {
  const lamp = [0.6, 0.4, 2] as const;
  assert.deepEqual(mirrorLamp(lamp), [-0.6, 0.4, 2]);
  const rig = createHeadBeams(),
    camera = new THREE.PerspectiveCamera();
  const shader = (rig.cones.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material
    .uniforms;
  rig.setLamps(lamp, 2, false, {
    frontRight: [-0.9, 0.85, 1.5],
    lighting: { frontIntensity: 0.5, beamIntensity: 2, frontColor: '#88aaff' },
  });
  rig.update(1, camera, null);
  assert.deepEqual(shader.rightLamp.value.toArray(), [-0.9, 0.85, 1.52]);
  assert.equal(shader.color.value.getHexString(), '88aaff');
  rig.setLamps(lamp, 2, false, { lighting: { frontIntensity: 0 } });
  rig.update(1, camera, null);
  assert.equal(rig.cones.visible, false);
  rig.setLamps(lamp, 2, false);
  rig.update(1, camera, null);
  assert.equal(rig.cones.visible, true);
  assert.deepEqual(shader.rightLamp.value.toArray(), [-0.6, 0.4, 2.02]);
  rig.dispose();
  const tail = new THREE.Sprite(new THREE.SpriteMaterial());
  styleLenses([], [tail], false, 0.4, {
    rearIntensity: 0.5,
    rearHalo: 2,
    brakeIntensity: 2,
    rearColor: '#ff0000',
  });
  lightRear([tail], 1, false, -1);
  const before = tail.material.color.r;
  assert.equal(tail.scale.x, 0.8);
  lightRear([tail], 1, true, -1);
  assert.ok(tail.material.color.r > 2 * before);
});
test('changing procedural motion ramps wheel speed, preserving the current pose at the switch', () => {
  const body = new THREE.Group(),
    root = new THREE.Group(),
    wheel = new THREE.Object3D();
  body.add(root);
  root.add(wheel);
  const motion = createGarageMotion(body, root, { FL: wheel }, []),
    rest = wheel.quaternion.clone();
  motion.select('rodas');
  motion.update(0.01);
  assert.ok(rest.angleTo(wheel.quaternion) < 0.008);
  for (let i = 0; i < 60; i++) motion.update(1 / 60);
  const moving = wheel.quaternion.clone();
  motion.select('freio');
  motion.update(0.016);
  assert.ok(wheel.quaternion.angleTo(moving) < 0.15);
  for (let i = 0; i < 240; i++) motion.update(1 / 60);
  const stopped = wheel.quaternion.clone();
  motion.update(0.02);
  assert.ok(wheel.quaternion.angleTo(stopped) < 0.001);
  motion.dispose();
});
test('imported animation tracks fade in and return progressively to the original model pose', () => {
  const body = new THREE.Group(),
    root = new THREE.Group(),
    part = new THREE.Object3D();
  part.name = 'Door';
  root.add(part);
  body.add(root);
  const clip = new THREE.AnimationClip('Open', 2, [
    new THREE.NumberKeyframeTrack('Door.position[x]', [0, 2], [2, 2]),
  ]);
  const motion = createGarageMotion(body, root, {}, [clip]);
  motion.select('clip:Open');
  motion.update(0.01);
  assert.ok(part.position.x > 0 && part.position.x < 0.01);
  motion.update(motionFade);
  assert.equal(part.position.x, 2);
  motion.select('parado');
  motion.update(motionFade / 2);
  assert.ok(Math.abs(part.position.x - 1) < 0.001);
  motion.update(motionFade);
  assert.equal(part.position.x, 0);
  motion.dispose();
});
