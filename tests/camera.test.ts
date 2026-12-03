import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAMERA_PRESETS, coverShotFor, createChaseRig, type ChaseInput } from '../src/render/camera.ts';

const right = (yaw: number) => new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));

function simulate(slip: number, drifting: boolean, seconds: number, preset = 0) {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
  const rig = createChaseRig();
  rig.setPreset(preset);
  const position = new THREE.Vector3();
  const yaw = 0.3;
  const input: ChaseInput = { position, bodyYaw: yaw - slip, travelYaw: yaw, roadYaw: yaw, grade: 0, speedKmh: 180, slip, steering: Math.sign(slip) * 0.6, drifting, driftTime: 0 };
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    position.addScaledVector(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 50 * dt);
    input.driftTime = drifting ? t : 0;
    rig.update(camera, input, dt);
  }
  camera.updateMatrixWorld(true);
  const relative = camera.position.clone().sub(position);
  return { camera, rig, position, relative, side: relative.dot(right(yaw)), screen: position.clone().project(camera) };
}

test('drift cinematic: camera swings low and close to the OUTSIDE, car framed in the lower outside corner', () => {
  const grip = simulate(0, false, 2);
  const rightDrift = simulate(0.45, true, 3);
  const leftDrift = simulate(-0.45, true, 3);
  assert.ok(rightDrift.rig.cinematic > 0.9, `blend ${rightDrift.rig.cinematic}`);
  // A slide to the right turns right: the outside is the driver's left.
  assert.ok(rightDrift.side < -0.1, `right drift camera side ${rightDrift.side}`);
  assert.ok(leftDrift.side > 0.1, `left drift camera side ${leftDrift.side}`);
  assert.ok(rightDrift.screen.x < -0.08 && rightDrift.screen.y < 0, `right drift car on screen ${rightDrift.screen.x}, ${rightDrift.screen.y}`);
  assert.ok(leftDrift.screen.x > 0.08 && leftDrift.screen.y < 0, `left drift car on screen ${leftDrift.screen.x}, ${leftDrift.screen.y}`);
  // Closer, lower and zoomed in compared with the grip framing.
  assert.ok(rightDrift.relative.length() < grip.relative.length() * 0.88);
  assert.ok(rightDrift.relative.y < grip.relative.y * 0.7);
  assert.ok(rightDrift.camera.fov < grip.camera.fov - 5);
});

test('drift cinematic waits for a held drift and glides back after it ends', () => {
  const quick = simulate(0.45, true, 0.25);
  assert.ok(quick.rig.cinematic < 0.05, 'no camera move in the first instant of a drift');
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
  const rig = createChaseRig();
  const input: ChaseInput = { position: new THREE.Vector3(), bodyYaw: -0.45, travelYaw: 0, roadYaw: 0, grade: 0, speedKmh: 180, slip: 0.45, steering: 0.6, drifting: true, driftTime: 0 };
  for (let t = 0; t < 3; t += 1 / 60) { input.driftTime = t; rig.update(camera, input, 1 / 60); }
  input.drifting = false; input.slip = 0; input.driftTime = 0;
  rig.update(camera, input, 1 / 60);
  assert.ok(rig.cinematic > 0.8, 'no snap back');
  for (let t = 0; t < 2; t += 1 / 60) rig.update(camera, input, 1 / 60);
  assert.ok(rig.cinematic < 0.05);
});

test('drift cinematic is off for the bumper camera and can be disabled', () => {
  const bumper = CAMERA_PRESETS.findIndex(preset => preset.mounted);
  assert.ok(simulate(0.45, true, 3, bumper).rig.cinematic < 1e-6);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
  const rig = createChaseRig();
  rig.setCinematic(false);
  const input: ChaseInput = { position: new THREE.Vector3(), bodyYaw: -0.45, travelYaw: 0, roadYaw: 0, grade: 0, speedKmh: 180, slip: 0.45, steering: 0.6, drifting: true, driftTime: 0 };
  for (let t = 0; t < 3; t += 1 / 60) { input.driftTime = t; rig.update(camera, input, 1 / 60); }
  assert.ok(rig.cinematic < 1e-6);
});

test('goal photo angles are random but repeatable, never from straight behind the car', () => {
  assert.deepEqual(coverShotFor(0.37), coverShotFor(0.37));
  const shots = Array.from({ length: 400 }, (_, index) => coverShotFor(index / 400));
  const angles = shots.map(shot => Math.atan2(shot.side, shot.along) * 180 / Math.PI);
  assert.ok(angles.every(angle => Math.abs(angle) <= 130.01), 'the smoke trail behind the car stays out of the lens');
  assert.ok(angles.some(angle => angle > 60) && angles.some(angle => angle < -60) && angles.some(angle => Math.abs(angle) < 30), 'both sides and the front');
  assert.ok(shots.some(shot => shot.height > 3) && shots.some(shot => shot.height < 1), 'low shots and a few from up high');
  for (const shot of shots) {
    const range = Math.hypot(shot.along, shot.side);
    assert.ok(range > 6 && range < 11.2 && shot.fov >= 30 && shot.fov <= 42 && shot.height <= 4);
  }
});
