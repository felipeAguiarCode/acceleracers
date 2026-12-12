import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSceneryLighting, indexSceneryLights } from '../src/render/sceneryLights.ts';

test('light follows the actual transformed lamp instance and its active Taxi branch', () => {
  const scene = new THREE.Scene(), root = new THREE.Group(), branch = new THREE.Group();
  root.position.set(4, 0, 20);
  root.add(branch); scene.add(root);
  const lampHead = new THREE.MeshBasicMaterial(), tunnelLight = new THREE.MeshBasicMaterial({ color: '#ff9955' });
  const bulb = new THREE.InstancedMesh(new THREE.BoxGeometry(), lampHead, 1);
  bulb.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 7, 8));
  branch.add(bulb);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(), tunnelLight);
  tube.position.set(4, 5, 80); root.add(tube);
  const index = indexSceneryLights(root, { lampHead, tunnelLight });
  const rig = createSceneryLighting(scene), player = new THREE.Vector3(4, 0, 28);
  rig.update(index, player, null, null, 0, true);
  assert.deepEqual(rig.stats(), []);
  rig.update(index, player, null, null, 1, true);
  assert.deepEqual(rig.stats().map(l => l.position), [[4, 7, 28]]);
  branch.visible = false;
  rig.update(index, player, null, null, 1, true);
  assert.deepEqual(rig.stats(), []);
  player.set(8, 0, 100);
  rig.update(index, player, null, null, 0, true);
  assert.equal(rig.stats().length, 1);
  const daylight = rig.stats()[0].intensity;
  rig.update(index, player, null, null, 1, true);
  assert.ok(daylight > 0 && daylight <= rig.stats()[0].intensity);
});

test('a full group of track lamps reserves coverage for rival and traffic and releases the garage', async () => {
  const scene = new THREE.Scene(), root = new THREE.Group();
  const lampHead = new THREE.MeshBasicMaterial();
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(), lampHead, 12);
  for (let i = 0; i < 12; i++) heads.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i % 4 * 5, 7, Math.floor(i / 4) * 100));
  root.add(heads); scene.add(root);
  const index = indexSceneryLights(root, { lampHead }), rig = createSceneryLighting(scene);
  const player = new THREE.Vector3(), rival = new THREE.Vector3(0, 0, 100), taxi = new THREE.Vector3(0, 0, 200);
  rig.update(index, player, rival, taxi, 1, true);
  assert.deepEqual(rig.stats().map(l => l.position[2]), [0, 0, 0, 100, 100, 200]);
  const lights = scene.children.filter(c => c instanceof THREE.PointLight);
  assert.deepEqual(await rig.warmVariants(async () => lights.filter(c => c.visible).length), [0, 6]);
  assert.ok(lights.every(c => c.visible));
  rig.update(index, player, rival, taxi, 1, false);
  assert.deepEqual(rig.stats(), []);
  assert.ok(lights.every(c => !c.visible));
});
