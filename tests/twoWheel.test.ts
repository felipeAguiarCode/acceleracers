import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TWO_WHEEL, bodyAngle, createTwoWheel, handlingScale, instability, isLeaning, leanAmount, stepTwoWheel, twoWheelImpact, widthScale,
  type TwoWheelEvent, type TwoWheelInput, type TwoWheelState,
} from '../src/twoWheel.ts';
import { leanDirection } from '../src/input.ts';

const STEP = 1 / 120;
const DEG = 180 / Math.PI;
const cruise: TwoWheelInput = { modifier: false, direction: 0, speedKmh: 160, steering: 0, brake: 0, drifting: false, controllable: true, lateralAccel: 0, scraping: false };

function run(state: TwoWheelState, seconds: number, input: Partial<TwoWheelInput>): TwoWheelEvent[] {
  const events: TwoWheelEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) events.push(...stepTwoWheel(state, { ...cruise, ...input }, STEP));
  return events;
}

/** Modifier + direction, then the direction released (the lean holds on the modifier alone). */
function leanOn(state: TwoWheelState, side: number, input: Partial<TwoWheelInput> = {}): TwoWheelEvent[] {
  const events = run(state, STEP, { modifier: true, direction: side, ...input });
  events.push(...run(state, 0.4, { modifier: true, direction: 0, ...input }));
  return events;
}

test('controls: the modifier alone does nothing; modifier + direction leans to that side in ~250 ms and locks it', () => {
  const state = createTwoWheel();
  run(state, 0.5, { modifier: true });
  assert.equal(state.phase, 'normal', 'modifier alone');
  const events = run(state, STEP, { modifier: true, direction: 1 });
  assert.deepEqual(events, ['two-wheel-start']);
  assert.equal(state.side, 1, 'right wheels down');
  assert.ok(leanAmount(state) > 0.05, 'the response starts at once');
  run(state, 0.22, { modifier: true, direction: 0 });
  assert.equal(state.phase, 'entering');
  run(state, 0.04, { modifier: true, direction: 0 });
  assert.equal(state.phase, 'active', 'up after 250 ms, direction already released');
  run(state, 1, { modifier: true, direction: -1, steering: -0.3 });
  assert.equal(state.side, 1, 'the other direction steers but does not switch sides');
  // Letting go of the modifier lands in ~200 ms.
  const landing = run(state, 0.19, { modifier: false });
  assert.equal(state.phase, 'exiting');
  landing.push(...run(state, 0.03, { modifier: false }));
  assert.deepEqual(landing, ['two-wheel-land']);
  assert.equal(state.phase, 'normal');
  assert.ok(state.landing > 0.4, 'a landing to feel');
  // Both sides behave the same.
  const left = createTwoWheel();
  leanOn(left, -1);
  assert.equal(left.side, -1);
  assert.ok(Math.abs(bodyAngle(left)) > 0 && Math.sign(bodyAngle(left)) === -1);
});

test('controls: switching sides needs a return to four wheels; both directions at once or a brushed stick never lean', () => {
  const state = createTwoWheel();
  leanOn(state, 1);
  run(state, 0.3, { modifier: false });
  assert.equal(state.phase, 'normal');
  leanOn(state, -1);
  assert.equal(state.side, -1, 'leans the other way after coming back down');
  assert.equal(leanDirection(true, true), 0, 'left and right together');
  assert.equal(leanDirection(false, false, 0.3), 0, 'a brushed stick');
  assert.equal(leanDirection(false, false, -0.8), -1);
  const both = createTwoWheel();
  run(both, 0.3, { modifier: true, direction: 0 });
  assert.equal(both.phase, 'normal');
});

test('speed: no lean below 60 km/h, it drops by itself below 40 (no flapping in between), held lean stays above 40', () => {
  const slow = createTwoWheel();
  run(slow, STEP, { modifier: true, direction: 1, speedKmh: 55 });
  assert.equal(slow.phase, 'normal');
  // Speeding up past 60 with the keys still held does not lean on its own: a fresh press is needed.
  run(slow, 0.5, { modifier: true, direction: 1, speedKmh: 70 });
  assert.equal(slow.phase, 'normal');
  const state = createTwoWheel();
  leanOn(state, 1);
  run(state, 2, { modifier: true, speedKmh: 45 });
  assert.equal(state.phase, 'active', 'between 40 and 60 a held lean stays');
  run(state, 0.3, { modifier: true, speedKmh: 38 });
  assert.equal(state.phase, 'normal', 'below 40 it comes down');
  run(state, 0.5, { modifier: true, direction: 0, speedKmh: 65 });
  assert.equal(state.phase, 'normal', 'no re-lean while the modifier is still held from before');
});

test('unlimited: a clean driver stays up for a minute, balance never drains with time; gentle bends are fine', () => {
  const state = createTwoWheel();
  leanOn(state, 1);
  run(state, 60, { modifier: true, steering: 0.15, lateralAccel: 4 });
  assert.equal(state.phase, 'active');
  assert.ok(state.balance > 0.99);
  // A very tight corner at speed makes it wobble, but corners alone never knock it down.
  run(state, 20, { modifier: true, steering: 0.6, lateralAccel: 16 });
  assert.notEqual(state.phase, 'failed');
  assert.ok(isLeaning(state));
});

test('impacts: a light knock wobbles, a moderate one unsettles, a severe one fails and lands within ~400 ms', () => {
  const state = createTwoWheel();
  leanOn(state, 1);
  twoWheelImpact(state, 0.35);
  assert.equal(state.phase, 'active', 'light');
  run(state, 1.5, { modifier: true });
  twoWheelImpact(state, 0.7);
  assert.equal(state.phase, 'unstable', 'moderate');
  assert.ok(instability(state) > 0.2);
  run(state, 2.5, { modifier: true });
  assert.equal(state.phase, 'active', 'calm driving recovers');
  assert.deepEqual(twoWheelImpact(state, 1.2), ['two-wheel-fail']);
  assert.equal(state.phase, 'failed');
  const events = run(state, 0.41, { modifier: true });
  assert.deepEqual(events, ['two-wheel-land']);
  assert.equal(state.phase, 'normal');
  assert.equal(state.landing, 1, 'a hard landing');
  run(state, 0.5, { modifier: true, direction: 1 });
  assert.equal(state.phase, 'normal', 'after a fall the modifier must be released before a new lean');
  run(state, STEP, { modifier: false });
  leanOn(state, 1);
  assert.ok(isLeaning(state));
});

test('aggressive slaloms at very high speed unsettle it; extreme braking too; nothing is random', () => {
  const slalom = (speedKmh: number) => {
    const state = createTwoWheel();
    leanOn(state, 1, { speedKmh });
    let worst = 1;
    for (let i = 0; i < 144; i++) {
      stepTwoWheel(state, { ...cruise, modifier: true, speedKmh, steering: Math.sin(i * STEP * Math.PI * 2 * 1.3) * 0.7 }, STEP);
      worst = Math.min(worst, state.balance);
    }
    return { worst, state };
  };
  const mid = slalom(120), top = slalom(320);
  assert.ok(top.worst < mid.worst, `more sensitive near the top: ${mid.worst.toFixed(2)} vs ${top.worst.toFixed(2)}`);
  assert.ok(top.worst < TWO_WHEEL.unstableBelow);
  const again = slalom(320);
  assert.equal(again.worst, top.worst, 'deterministic');
  const braking = createTwoWheel();
  leanOn(braking, -1);
  run(braking, 1, { modifier: true, brake: 1, speedKmh: 200 });
  assert.ok(braking.balance < 0.9);
});

test('drift has priority: a drift brings the car down quickly and the lean waits for a fresh press', () => {
  const state = createTwoWheel();
  leanOn(state, 1);
  run(state, 0.13, { modifier: true, drifting: true });
  assert.equal(state.phase, 'normal');
  run(state, 0.5, { modifier: true, direction: 1, drifting: false });
  assert.equal(state.phase, 'normal');
  // No lean can start during a drift.
  const drifting = createTwoWheel();
  run(drifting, STEP, { modifier: true, direction: 1, drifting: true });
  assert.equal(drifting.phase, 'normal');
});

test('balance of the move: 70% width, 95% engine, 90% brakes, 85% steering and grip, body at 35–45°', () => {
  const state = createTwoWheel();
  assert.equal(widthScale(state), 1);
  assert.deepEqual(handlingScale(state), { accel: 1, brake: 1, steer: 1, grip: 1 });
  leanOn(state, -1);
  assert.ok(Math.abs(widthScale(state) - 0.7) < 1e-9);
  const scale = handlingScale(state);
  assert.ok(Math.abs(scale.accel - 0.95) < 1e-9 && Math.abs(scale.brake - 0.9) < 1e-9 && Math.abs(scale.steer - 0.85) < 1e-9 && Math.abs(scale.grip - 0.85) < 1e-9);
  let low = 90, high = 0;
  for (let i = 0; i < 240; i++) { stepTwoWheel(state, { ...cruise, modifier: true }, STEP); const angle = Math.abs(bodyAngle(state)) * DEG; low = Math.min(low, angle); high = Math.max(high, angle); }
  assert.ok(low >= 35 && high <= 45.0001, `${low.toFixed(1)}..${high.toFixed(1)}°`);
  // Unsettled it sways more, still never past 45°.
  twoWheelImpact(state, 0.8);
  for (let i = 0; i < 120; i++) { stepTwoWheel(state, { ...cruise, modifier: true }, STEP); high = Math.max(high, Math.abs(bodyAngle(state)) * DEG); }
  assert.ok(high <= 45.0001);
  // Released: width and handling come back in full.
  run(state, 0.3, { modifier: false });
  assert.equal(widthScale(state), 1);
  assert.deepEqual(handlingScale(state), { accel: 1, brake: 1, steer: 1, grip: 1 });
});
