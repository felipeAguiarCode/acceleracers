import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SKID, createSkidMarks } from '../src/render/skidMarks';

function triangleNormal(geometry: THREE.BufferGeometry, triangle: number): THREE.Vector3 {
  const index = geometry.getIndex()!;
  const position = geometry.getAttribute('position');
  const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(position, index.getX(triangle * 3 + k)));
  return new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
}

test('tyre marks are continuous bands facing up, fading in from a new band', () => {
  const marks = createSkidMarks(new THREE.Scene());
  const geometry = marks.mesh.geometry;
  // Drive along +z, then curve: one band of joined quads.
  for (let i = 0; i <= 20; i++) marks.lay(0, new THREE.Vector3(Math.sin(i * 0.05) * 3, 0.03, i * 0.5), 0.3, 1);
  assert.equal(marks.laid, 20);
  // Seen from above (camera up the y axis) both triangles of every quad face up: not culled.
  for (let triangle = 0; triangle < 40; triangle++) assert.ok(triangleNormal(geometry, triangle).y > 0.99, `triangle ${triangle}`);
  // The band starts transparent and reaches the requested darkness.
  const level = geometry.getAttribute('aLevel');
  assert.equal(level.getX(0), 0);
  assert.equal(level.getX(19 * 4 + 3), 1);
  // Joints share their edge: quad 1 starts where quad 0 ends (no gaps on a curve).
  const position = geometry.getAttribute('position');
  for (const [from, to] of [[2, 4], [3, 5]]) {
    assert.ok(new THREE.Vector3().fromBufferAttribute(position, from).distanceTo(new THREE.Vector3().fromBufferAttribute(position, to)) < 1e-6);
  }
  // Width follows the request.
  assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(position, 0).distanceTo(new THREE.Vector3().fromBufferAttribute(position, 1)) - 0.3) < 1e-6);
  marks.dispose();
});

test('a jump starts a new band, short steps are merged and clear empties the road', () => {
  const marks = createSkidMarks(new THREE.Scene());
  marks.lay(1, new THREE.Vector3(0, 0, 0), 0.3, 1);
  marks.lay(1, new THREE.Vector3(0, 0, SKID.minStep / 2), 0.3, 1);
  assert.equal(marks.laid, 0, 'a step shorter than minStep waits for the next point');
  marks.lay(1, new THREE.Vector3(0, 0, 1), 0.3, 1);
  assert.equal(marks.laid, 1);
  marks.lay(1, new THREE.Vector3(0, 0, 1 + SKID.maxStep + 1), 0.3, 1);
  assert.equal(marks.laid, 1, 'a respawn jump does not draw a band across the road');
  marks.end(1);
  marks.lay(1, new THREE.Vector3(0, 0, 20), 0.3, 1);
  marks.lay(1, new THREE.Vector3(0, 0, 21), 0.3, 1);
  assert.equal(marks.laid, 2);
  marks.clear();
  assert.equal(marks.laid, 0);
  marks.dispose();
});
