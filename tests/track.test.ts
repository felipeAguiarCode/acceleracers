import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ROSSO_TRACK, createTrack, getRoadSample, roadPoint, sceneryPoint } from '../src/track.ts';
import { createChaseRig } from '../src/render/camera.ts';
import { createGame, stepGame } from '../src/game.ts';

const UP = new THREE.Vector3(0, 1, 0);

/** Original (pre-fix) course centreline, kept here to prove the scenery did not move. */
function legacyHeading(distance: number): number {
  const ease = (a: number, b: number, value: number) => { const t = Math.max(0, Math.min(1, (value - a) / (b - a))); return t * t * (3 - 2 * t); };
  const s = Math.max(0, distance - 180);
  const coastal = 0.48 * Math.sin(s / 390) + 0.19 * Math.sin(s / 155);
  const mountain = 0.63 * Math.sin(s / 240) + 0.21 * Math.sin(s / 115);
  const sunset = 0.53 * Math.sin(s / 310) + 0.18 * Math.sin(s / 125);
  const mountainBlend = ease(2900, 3650, distance) * (1 - ease(6250, 7050, distance));
  const endBlend = ease(6500, 7300, distance);
  const base = coastal + (sunset - coastal) * endBlend;
  return (base + (mountain - base) * mountainBlend) * ease(160, 520, distance);
}

test('road right vector is forward × up (the driver\'s right) everywhere on the course', () => {
  for (let d = 0; d <= 10500; d += 52.5) {
    const sample = getRoadSample(d);
    const horizontalForward = new THREE.Vector3(sample.forward.x, 0, sample.forward.z).normalize();
    const expected = new THREE.Vector3().crossVectors(horizontalForward, UP).normalize();
    assert.ok(sample.right.distanceTo(expected) < 1e-9, `right mismatch at ${d}`);
  }
});

test('positive curvature is a right-hand bend: the road ahead moves to the driver\'s right', () => {
  let checked = 0;
  for (let d = 200; d <= 10300; d += 37) {
    const sample = getRoadSample(d);
    if (Math.abs(sample.curvature) < 0.0015) continue;
    const ahead = getRoadSample(d + 50).position.sub(sample.position);
    const side = ahead.dot(sample.right);
    assert.equal(Math.sign(side), Math.sign(sample.curvature), `bend direction mismatch at ${d}`);
    checked++;
  }
  assert.ok(checked > 40);
});

test('scenery points keep the exact pre-fix world positions (sea stays on the same side)', () => {
  for (const d of [0, 333, 1700, 4100, 7777, 10400]) {
    const sample = getRoadSample(d);
    const h = legacyHeading(d);
    const legacyRight = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
    for (const lateral of [-130, -8.2, 9.6, 63]) {
      const expected = sample.position.clone().addScaledVector(legacyRight, lateral);
      assert.ok(sceneryPoint(sample, lateral).distanceTo(expected) < 1e-9);
    }
  }
});

test('the smooth centreline has no kinks: heading of the interpolated path matches the analytic heading', () => {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let d = 100; d < 10400; d += 0.37) {
    a.copy(getRoadSample(d - 0.05).position);
    b.copy(getRoadSample(d + 0.05).position);
    const pathHeading = Math.atan2(b.x - a.x, b.z - a.z);
    const error = Math.abs(Math.atan2(Math.sin(pathHeading - ROSSO_TRACK.heading(d)), Math.cos(pathHeading - ROSSO_TRACK.heading(d))));
    assert.ok(error < 0.002, `kink of ${error} rad at ${d.toFixed(2)}`);
    if (d > 2000) d += 13; // sample densely at first, then sparsely to keep the test fast
  }
});

test('projection round-trips distance and right-positive lateral offset', () => {
  for (const d of [12.3, 480, 2999.9, 3966, 5555.5, 9001]) {
    for (const lateral of [-7.5, -2, 0, 3.3, 8.9]) {
      const point = roadPoint(getRoadSample(d), lateral);
      const projection = ROSSO_TRACK.project(point.x, point.z, d + 25);
      assert.ok(Math.abs(projection.distance - d) < 0.05, `distance ${projection.distance} vs ${d}`);
      assert.ok(Math.abs(projection.lateral - lateral) < 0.02, `lateral ${projection.lateral} vs ${lateral}`);
    }
  }
});

test('a straight test track projects exactly', () => {
  const straight = createTrack({ heading: () => 0, elevation: () => 0, start: -100, end: 2000 });
  const projection = straight.project(-3, 250, 0);
  assert.ok(Math.abs(projection.distance - 250) < 1e-6);
  assert.ok(Math.abs(projection.lateral - 3) < 1e-6, 'x = -3 is 3 m to the right when heading 0');
});

test('steering right (D / →) moves the car to the right of the chase-camera image', () => {
  const state = createGame('458', 'auto', 7);
  state.speed = 120;
  state.distance = 1000;
  const startDistance = state.distance;
  for (let i = 0; i < 96; i++) stepGame(state, { throttle: 1, brake: 0, steer: 1, handbrake: false }, 1 / 120, { curvature: 0, halfWidth: 8.2 });
  assert.ok(state.lateral > 0.3, `lateral ${state.lateral}`);

  // Freeze the camera at the start pose and project the car before and after.
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
  const rig = createChaseRig();
  const start = getRoadSample(startDistance);
  rig.update(camera, { position: start.position, bodyYaw: start.heading, travelYaw: start.heading, roadYaw: start.heading, grade: start.forward.y, speedKmh: 120, slip: 0, steering: 0 }, 1 / 60);
  camera.updateMatrixWorld(true);
  const before = start.position.clone().project(camera);
  const after = roadPoint(getRoadSample(startDistance), state.lateral).project(camera);
  assert.ok(after.x > before.x + 0.02, `NDC x ${before.x} → ${after.x}`);

  // A positive slip turns the nose to the right of the image too.
  const yaw = start.heading - 0.4;
  const nose = start.position.clone().add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(5)).project(camera);
  assert.ok(nose.x > before.x, 'positive slip should point the nose right');
});
