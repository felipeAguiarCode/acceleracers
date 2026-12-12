import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createAtmosphere } from '../src/render/atmosphere';
import { setWaterAtmosphere, waterMaterial } from '../src/world/water';
import { makeSpray, SPLASH_LIFETIME } from '../src/world/wildlifeSplash';

test('sea and bank meshes share the ripple data and can be lit and unloaded independently', () => {
  const sea = waterMaterial(1), lake = waterMaterial(.54, true);
  const oceanTile = sea.uniforms.uRipples.value, lakeTile = lake.uniforms.uRipples.value;
  assert.equal(oceanTile.image.data, lakeTile.image.data);
  assert.notEqual(oceanTile, lakeTile);
  assert.equal(lake.vertexColors, true);
  const sky = createAtmosphere().get({ warmth: 0, night: 1 });
  setWaterAtmosphere(lake, sky, new THREE.Vector3(0, 1, 0));
  assert.equal(lake.uniforms.uMoon.value, 1);
  assert.equal(sea.uniforms.uMoon.value, 0);
  let released = 0;
  oceanTile.addEventListener('dispose', () => { released++; });
  lake.dispose();
  assert.equal(released, 0);
  sea.dispose();
  assert.equal(released, 1);
});

test('a splash follows the crossing, sheds its drops, leaves foam and can be reused on the opposite bank', () => {
  const scene = new THREE.Group(), spray = makeSpray(scene, true);
  const effect = scene.children[0], drops = effect.children.find(node => node instanceof THREE.InstancedMesh)!;
  const origin = new THREE.Vector3(28, 4, 122);
  const update = (age: number) => spray.update(origin, age, Math.PI / 3, 12);
  update(-.1);
  assert.equal(effect.visible, false);
  update(.38);
  assert.deepEqual(effect.position, origin);
  assert.equal(effect.rotation.y, Math.PI / 3);
  assert.ok(effect.visible && drops.visible && drops.count > 0);
  update(1.9);
  assert.ok(effect.visible && !drops.visible);
  update(SPLASH_LIFETIME);
  assert.equal(effect.visible, false);
  origin.x = -28;
  update(.38);
  assert.equal(effect.position.x, -28);
  assert.ok(drops.visible);
  spray.hide();
  assert.equal(effect.visible, false);
});
