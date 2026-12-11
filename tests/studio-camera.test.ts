import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import {
  applyMount,
  captureCamera,
  clipWeight,
  createClipSampler,
  measureMount,
} from '../src/content/cameraFraming';
import type { Keyframe } from '../src/content/catalog';

const up = new Vector3(0, 1, 0);
function sameView(actual: PerspectiveCamera, expected: PerspectiveCamera) {
  assert.ok(actual.position.distanceTo(expected.position) < 1e-7);
  assert.ok(actual.quaternion.angleTo(expected.quaternion) < 1e-6);
  assert.ok(Math.abs(actual.fov - expected.fov) < 1e-7);
}
function vehicleToWorld(local: PerspectiveCamera, anchor: Vector3, yaw: number) {
  const camera = local.clone();
  camera.position.applyAxisAngle(up, yaw).add(anchor);
  camera.quaternion.premultiply(new Quaternion().setFromAxisAngle(up, yaw));
  return camera;
}
test('a recorded view keeps its framing, lens and Dutch tilt when the car moves to another bend', () => {
  const edited = new PerspectiveCamera(89);
  edited.position.set(4, 6, -3);
  edited.lookAt(-1, 2, 5);
  edited.rotateZ(-0.37);
  const first = new Vector3(90, 23, -470);
  const key = { ...captureCamera(vehicleToWorld(edited, first, -2.3), first, -2.3), time: 4 };
  const sample = createClipSampler();
  for (const [anchor, yaw] of [
    [first, -2.3],
    [new Vector3(-710, 42, 123), 1.2],
  ] as const) {
    const rendered = new PerspectiveCamera();
    sample(rendered, [key], 0, anchor, yaw);
    sameView(rendered, vehicleToWorld(edited, anchor, yaw));
  }
});
test('seeking clamps at both ends and follows the short roll arc through the middle of a clip', () => {
  const a: Keyframe = { position: [0, 2, 4], target: [0, 2, -4], fov: 52, time: 1, roll: Math.PI - 0.1 };
  const b: Keyframe = {
    ...a,
    position: [0, 4, 4],
    target: [0, 4, -4],
    fov: 72,
    time: 3,
    roll: -Math.PI + 0.1,
  };
  const sample = createClipSampler(),
    anchor = new Vector3(),
    camera = new PerspectiveCamera();
  for (const [time, height, fov, roll] of [
    [0, 2, 52, a.roll!],
    [2, 3, 62, Math.PI],
    [5, 4, 72, b.roll!],
  ]) {
    sample(camera, [a, b], time, anchor, 0);
    const expected = new PerspectiveCamera(fov);
    expected.position.set(0, height, 4);
    expected.rotateZ(roll);
    sameView(camera, expected);
  }
  sample(camera, [{ ...a, roll: undefined }], 1, anchor, 0);
  assert.ok(camera.quaternion.angleTo(new Quaternion()) < 1e-7);
});
test('Studio playback and race clips ease from and back into the native camera', () => {
  assert.equal(clipWeight(0, 2), 0);
  assert.equal(clipWeight(0.1, 2), 0.5);
  assert.equal(clipWeight(1, 2), 1);
  assert.equal(clipWeight(2.125, 2), 0.5);
  assert.equal(clipWeight(3, 2), 0);
});
test('the camera-man mount preserves an edited view relative to the native moving lens', () => {
  const base = new PerspectiveCamera(56);
  base.position.set(4, 1, -6);
  base.lookAt(2, 1, 20);
  const edited = base.clone();
  edited.translateX(2.7);
  edited.translateZ(-0.4);
  edited.rotateY(0.48);
  edited.rotateZ(-0.11);
  edited.fov = 72;
  const offset = measureMount(base, edited);
  const actual = base.clone();
  applyMount(actual, offset);
  sameView(actual, edited);
  const anchor = new Vector3(180, 12, 50),
    yaw = 1.54;
  const moving = vehicleToWorld(base, anchor, yaw);
  applyMount(moving, offset);
  sameView(moving, vehicleToWorld(edited, anchor, yaw));
});
