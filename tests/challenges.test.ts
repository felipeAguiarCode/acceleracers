import assert from 'node:assert/strict';
import test from 'node:test';
import { collide, createGame, endStep, shiftGear } from '../src/game.ts';
import type { Challenge, ChallengeKind, GameInput, GameState } from '../src/game.ts';

const THROTTLE: GameInput = { throttle: 1, brake: 0, steer: 0.6, handbrake: false };
const STEP = 1 / 120;

function mission(state: GameState, kind: ChallengeKind, target: number, param?: number, baseline = 0): Challenge {
  state.challenge = { id: `test-${kind}`, kind, title: '', description: '', progress: 0, target, unit: '', complete: false, baseline, completionTime: 0, param };
  return state.challenge;
}

function drifting(state: GameState, degrees: number, speed = 170): void {
  state.drifting = true;
  state.speed = speed;
  state.slip = degrees * Math.PI / 180;
  state.driftGrace = 0.55;
}

function run(state: GameState, seconds: number, distancePerStep = 0): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    state.elapsed += STEP;
    state.distance += distancePerStep;
    endStep(state, THROTTLE, STEP, distancePerStep, []);
  }
}

test('angle-hold needs one unbroken streak above the angle', () => {
  const state = createGame('458', 'manual', 7);
  const challenge = mission(state, 'angle-hold', 1, 35);
  drifting(state, 40);
  run(state, 0.5);
  assert.ok(Math.abs(challenge.progress - 0.5) < 0.02);
  state.slip = 20 * Math.PI / 180; // drops under 35°: the streak breaks, the best stays
  run(state, 0.1);
  assert.ok(Math.abs(challenge.progress - 0.5) < 0.02);
  assert.equal(challenge.complete, false);
  state.slip = 40 * Math.PI / 180;
  run(state, 1.05);
  assert.equal(challenge.complete, true);
});

test('angle accumulates time above its own threshold, not the old fixed 28°', () => {
  const state = createGame('458', 'manual', 7);
  const challenge = mission(state, 'angle', 2, 30);
  drifting(state, 29);
  run(state, 1);
  assert.equal(challenge.progress, 0);
  state.slip = 32 * Math.PI / 180;
  run(state, 1);
  assert.ok(challenge.progress > 0.95);
});

test('speed-drift only counts drift time above its speed', () => {
  const state = createGame('458', 'manual', 7);
  const challenge = mission(state, 'speed-drift', 1, 200);
  drifting(state, 30, 180);
  run(state, 0.5);
  assert.equal(challenge.progress, 0);
  state.speed = 215;
  run(state, 1.05);
  assert.equal(challenge.complete, true);
});

test('drift-count and single-score follow banked drifts', () => {
  const state = createGame('458', 'manual', 7);
  const count = mission(state, 'drift-count', 2, undefined, state.driftsBanked);
  for (let n = 0; n < 2; n++) {
    drifting(state, 30);
    run(state, 1.5);
    state.speed = 30; // too slow: the drift banks
    run(state, STEP);
  }
  assert.equal(state.driftsBanked, 2);
  assert.equal(count.complete, true);

  const single = mission(state, 'single-score', 100000);
  drifting(state, 35);
  run(state, 2);
  const peak = single.progress;
  assert.ok(peak > 500);
  state.speed = 30;
  run(state, 0.1);
  assert.equal(single.progress, peak, 'the best single drift is kept after banking');
});

test('clean-run restarts its distance after a crash', () => {
  const state = createGame('458', 'manual', 7);
  state.speed = 200;
  const challenge = mission(state, 'clean-run', 100, undefined, state.distance);
  run(state, 0.5, 0.5);
  assert.ok(challenge.progress > 25);
  collide(state, 'wall');
  run(state, STEP, 0.5);
  assert.ok(challenge.progress < 1);
  assert.equal(challenge.complete, false);
});

test('perfect shifts and top speed are counted', () => {
  const state = createGame('f40', 'manual', 42);
  const shifts = mission(state, 'perfect-shift', 1, undefined, state.perfectShifts);
  state.speed = state.car.shiftSpeeds[0];
  shiftGear(state, 1);
  assert.equal(state.perfectShifts, 1);
  run(state, STEP);
  assert.equal(shifts.complete, true);

  const top = mission(state, 'top-speed', 250);
  state.speed = 240;
  run(state, STEP);
  assert.equal(top.progress, 240);
  state.speed = 251;
  run(state, STEP);
  assert.equal(top.complete, true);
});

test('missions are drawn from the whole pool with numbers in the title', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const state = createGame('458', 'manual', seed);
    for (let i = 0; i < 6; i++) {
      state.challenge.complete = true;
      state.challenge.completionTime = state.elapsed - 10;
      endStep(state, THROTTLE, STEP, 0, []);
      kinds.add(state.challenge.kind);
      assert.match(state.challenge.title, /\d/, state.challenge.title);
      assert.ok(state.challenge.target > 0);
    }
  }
  assert.ok(kinds.size >= 12, `only ${[...kinds].join(', ')}`);
  const auto = createGame('458', 'auto', 3);
  for (let i = 0; i < 80; i++) {
    auto.challenge.complete = true;
    auto.challenge.completionTime = auto.elapsed - 10;
    endStep(auto, THROTTLE, STEP, 0, []);
    assert.notEqual(auto.challenge.kind, 'perfect-shift');
  }
});
