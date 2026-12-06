import assert from 'node:assert/strict';
import test from 'node:test';
import { clampStep, createFrameGovernor, frameWindow, GOVERNOR, holdGovernor, LOAD_STEPS, stepGovernor, type FrameGovernor, type GovernorChange } from '../src/render/frameGovernor.ts';
// @ts-expect-error: a plain JS scenario of the headless tools (no types).
import { passes, stats } from '../development/headless/scenarios/bench.mjs';

/** Feeds `seconds` of frames from `pattern` (ms, repeated) and returns the changes. */
function run(governor: FrameGovernor, seconds: number, pattern: number[]): GovernorChange[] {
  const changes: GovernorChange[] = [];
  let time = 0;
  for (let i = 0; time < seconds * 1000; i++) {
    const ms = pattern[i % pattern.length];
    time += ms;
    const change = stepGovernor(governor, ms);
    if (change) changes.push(change);
  }
  return changes;
}

const SMOOTH = [16.7];
const AT_30 = [33.3];
/** Mostly 30 FPS with one frame at 20 FPS in every twelve (8%): under 30 FPS too often. */
const STUTTER = [33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 33.3, 50];
/** Smooth but one frame in twenty at 20 FPS (5%): fine on average, yet too many frames under 30 FPS. */
const MILD = [...Array(19).fill(16.7), 50];

test('the load steps get lighter one way, step 0 being the chosen quality as it is', () => {
  assert.deepEqual(LOAD_STEPS[0], { scale: 1, msaa: 4, reach: 1, hudBlur: true, smoke: 1 });
  for (let i = 1; i < LOAD_STEPS.length; i++) {
    assert.ok(LOAD_STEPS[i].scale < LOAD_STEPS[i - 1].scale, `step ${i} has fewer pixels`);
    assert.ok(LOAD_STEPS[i].msaa <= LOAD_STEPS[i - 1].msaa);
    assert.ok(LOAD_STEPS[i].reach <= LOAD_STEPS[i - 1].reach);
    // The HUD's frosted glass, once off, stays off on every lighter step.
    assert.ok(LOAD_STEPS[i - 1].hudBlur || !LOAD_STEPS[i].hudBlur);
    assert.ok(LOAD_STEPS[i].smoke <= LOAD_STEPS[i - 1].smoke && LOAD_STEPS[i].smoke >= 0.5, 'the smoke thins, never to nothing');
  }
  assert.equal(LOAD_STEPS[LOAD_STEPS.length - 1].hudBlur, false, 'the floor drops the HUD blur');
  assert.equal(LOAD_STEPS[1].hudBlur, true, 'the first steps only lower the resolution');
  assert.ok(LOAD_STEPS[LOAD_STEPS.length - 1].scale >= 0.45, 'never much under half the resolution each way');
  assert.ok(LOAD_STEPS[LOAD_STEPS.length - 1].reach >= 0.5, 'the world clamps the reach at half');
  assert.equal(clampStep(-3), 0);
  assert.equal(clampStep(99), LOAD_STEPS.length - 1);
  assert.equal(clampStep(Number.NaN), 0);
  assert.equal(clampStep(2.4), 2);
});

test('a steady 60 or 30 FPS keeps the quality: 30 FPS is the floor, not a reason to drop', () => {
  assert.deepEqual(run(createFrameGovernor(0), 20, SMOOTH), []);
  assert.deepEqual(run(createFrameGovernor(0), 20, AT_30), []);
});

test('frames under 30 FPS cost a step within about two seconds; under 20 FPS, two steps at once', () => {
  const governor = createFrameGovernor(0);
  const changes = run(governor, 3, STUTTER);
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0], { from: 0, to: 1, reason: 'slow' });
  const slow = createFrameGovernor(0);
  assert.deepEqual(run(slow, 3, [60])[0], { from: 0, to: 2, reason: 'slow' });
  // It keeps going down while the frames stay slow, and stops at the last step.
  const stuck = createFrameGovernor(0);
  run(stuck, 30, [60]);
  assert.equal(stuck.step, LOAD_STEPS.length - 1);
});

test('near the edge: hovering between 60 and 30 FPS under ~37 FPS costs a step before any frame is slow', () => {
  // Two frames in three at 30 FPS, one at 60: 36 FPS, no slow frame yet, but a little more load means 20 FPS.
  const governor = createFrameGovernor(0);
  const changes = run(governor, 3, [16.7, 33.3, 33.3]);
  assert.deepEqual(changes, [{ from: 0, to: 1, reason: 'slow' }]);
  // At 45 FPS (one frame in three at 30) there is room enough: nothing changes.
  assert.deepEqual(run(createFrameGovernor(0), 20, [16.7, 16.7, 33.3]), []);
  // At 40 FPS (one frame in two at 60) a drift's smoke could tip it over: a step down.
  assert.equal(run(createFrameGovernor(0), 3, [16.7, 33.3]).length, 1);
  // A steady 30 FPS (a 30 Hz display, or the frames sitting at two display frames) is not near the edge.
  assert.deepEqual(run(createFrameGovernor(0), 20, AT_30), []);
});

test('heavy moments (a drift) are judged within a second, and no step is won back for a while after them', () => {
  const governor = createFrameGovernor(0);
  governor.heavy = true;
  let at = 0;
  let change: GovernorChange | null = null;
  for (let i = 0; !change && at < 5000; i++) { const ms = i % 2 ? 33.3 : 16.7; at += ms; change = stepGovernor(governor, ms); }
  assert.deepEqual(change, { from: 0, to: 1, reason: 'slow' });
  assert.ok(at < (GOVERNOR.settle + GOVERNOR.fastWindow) * 1000 + 100, `after ${at.toFixed(0)} ms`);
  // The drift ends: room again, but the step is kept until heavyHold after it.
  governor.heavy = false;
  assert.deepEqual(run(governor, GOVERNOR.heavyHold - 2, SMOOTH), []);
  assert.deepEqual(run(governor, 4, SMOOTH), [{ from: 1, to: 0, reason: 'room' }]);
});

test('plainly slow frames cost a step within about a second and a half', () => {
  const governor = createFrameGovernor(0);
  let at = 0;
  let change: GovernorChange | null = null;
  for (let i = 0; !change && at < 5000; i++) { const ms = i % 2 ? 50 : 33.3; at += ms; change = stepGovernor(governor, ms); }
  assert.deepEqual(change, { from: 0, to: 1, reason: 'slow' });
  assert.ok(at < (GOVERNOR.settle + GOVERNOR.fastWindow) * 1000 + 100, `after ${at.toFixed(0)} ms`);
});

test('one hitch is not a trend: a single long frame in a smooth run changes nothing', () => {
  const governor = createFrameGovernor(0);
  run(governor, 3, SMOOTH);
  assert.equal(stepGovernor(governor, 120), null);
  assert.deepEqual(run(governor, 3, SMOOTH), []);
  // Pauses (a hidden tab, a load) are not frames at all.
  const paused = createFrameGovernor(0);
  for (let i = 0; i < 40; i++) assert.equal(stepGovernor(paused, GOVERNOR.ignore + 1), null);
  assert.equal(paused.time, 0);
});

test('a step is won back only after eight seconds of clear room, never above the chosen quality', () => {
  const governor = createFrameGovernor(3);
  const changes = run(governor, 9.5, SMOOTH);
  assert.deepEqual(changes, [{ from: 3, to: 2, reason: 'room' }]);
  assert.ok(governor.time >= GOVERNOR.settle + GOVERNOR.upWindow);
  // Not with frames that only just make 30 FPS, nor at 45 FPS with the odd slow frame.
  assert.deepEqual(run(createFrameGovernor(3), 20, AT_30), []);
  assert.deepEqual(run(createFrameGovernor(3), 20, [16.7, 33.3, 16.7, 16.7, 33.3, 16.7, 16.7, 16.7, 50, ...Array(60).fill(16.7)]).filter(c => c.reason === 'room'), []);
  // Back at the chosen quality it stays there.
  const top = createFrameGovernor(0);
  assert.deepEqual(run(top, 30, SMOOTH), []);
  assert.equal(top.step, 0);
});

test('no oscillation: a step left soon after climbing to it is blocked, longer at each bounce', () => {
  const governor = createFrameGovernor(1);
  // Room at step 1: climbs to 0…
  assert.deepEqual(run(governor, 9.5, SMOOTH), [{ from: 1, to: 0, reason: 'room' }]);
  // …which is too much: back down within the bounce time, and step 0 is blocked for blockBase seconds.
  const down = run(governor, 3, MILD);
  assert.deepEqual(down, [{ from: 0, to: 1, reason: 'slow' }]);
  assert.equal(governor.bounces[0], 1);
  const blockedFor = governor.blockedUntil[0] - governor.time;
  // (run() went on for the rest of its three seconds after the drop.)
  assert.ok(blockedFor > GOVERNOR.blockBase - 3 && blockedFor <= GOVERNOR.blockBase, `blocked ${blockedFor.toFixed(1)} s`);
  // Room again, but step 0 waits out the block.
  const waiting = run(governor, GOVERNOR.blockBase - 3, SMOOTH);
  assert.deepEqual(waiting, []);
  assert.deepEqual(run(governor, 3, SMOOTH), [{ from: 1, to: 0, reason: 'room' }]);
  // A second bounce doubles the block.
  run(governor, 3, MILD);
  assert.equal(governor.bounces[0], 2);
  assert.ok(governor.blockedUntil[0] - governor.time > 2 * GOVERNOR.blockBase - 3);
  // The block never passes blockMax.
  governor.bounces[0] = 30;
  governor.step = 0;
  governor.climbedAt = governor.time;
  run(governor, 3, MILD);
  assert.ok(governor.blockedUntil[0] - governor.time <= GOVERNOR.blockMax);
});

test('a step left long after climbing to it is not blocked (the scene got heavier, not the step too much)', () => {
  const governor = createFrameGovernor(1);
  run(governor, 9.5, SMOOTH);
  assert.equal(governor.step, 0);
  run(governor, GOVERNOR.bounce + 2, SMOOTH);
  run(governor, 3, MILD);
  assert.equal(governor.step, 1);
  assert.equal(governor.bounces[0], 0);
  assert.equal(governor.blockedUntil[0], 0);
});

test('each race scene starts with a hold: its first frames say nothing about its pace', () => {
  const governor = createFrameGovernor(0);
  holdGovernor(governor);
  // A slow start (the loading screen leaving, buffers made) inside the hold changes nothing…
  assert.deepEqual(run(governor, GOVERNOR.startHold + GOVERNOR.settle - 0.1, [60]), []);
  // …then slow frames are judged as usual.
  assert.equal(run(governor, 3, [60]).length > 0, true);
  // A hold drops the frames judged so far.
  const other = createFrameGovernor(0);
  run(other, 1.5, SMOOTH);
  assert.ok(other.frames.length > 0);
  holdGovernor(other);
  assert.equal(other.frames.length, 0);
  assert.ok(other.since < 0);
});

test('switched off it keeps the load as it is (benchmarks of a step, the debug panel)', () => {
  const governor = createFrameGovernor(2);
  governor.enabled = false;
  assert.deepEqual(run(governor, 20, [60]), []);
  assert.deepEqual(run(governor, 20, SMOOTH), []);
  assert.equal(governor.step, 2);
});

test('the frame window: mean and share of slow frames over the last seconds', () => {
  const window = frameWindow([16.7, 16.7, 50, 16.7], 1);
  assert.equal(window.count, 4);
  assert.equal(window.slowShare, 0.25);
  assert.equal(window.fastShare, 0.75);
  assert.ok(Math.abs(window.mean - 25.025) < 1e-9);
  // Only the newest frames that fit in the window.
  const long = frameWindow([...Array(100).fill(50), ...Array(60).fill(16.7)], 1);
  assert.equal(long.slowShare, 0);
  assert.ok(long.span >= 1 && long.span < 1.02);
});

test('the benchmark: the 1% low is the rate 99% of frames reach, and a scene passes at 30 within a display frame', () => {
  const frames = [...Array(990).fill(16.7), ...Array(10).fill(33.3)];
  const result = stats(frames);
  assert.equal(result.p99, 33.3);
  assert.equal(result.low1, 30);
  assert.equal(result.under30, 0);
  assert.ok(passes(result, 30), 'a 60 FPS run with 1% of frames at 30 FPS passes');
  // 2% of frames at 20 FPS: the 99th percentile is 50 ms, under 30 FPS.
  const stutter = stats([...Array(980).fill(16.7), ...Array(20).fill(50)]);
  assert.equal(stutter.p99, 50);
  assert.equal(passes(stutter, 30), false);
  // One hitch shows in the worst frame only.
  const hitch = stats([...Array(999).fill(16.7), 140]);
  assert.equal(hitch.worstMs, 140);
  assert.ok(passes(hitch, 30));
  // A steady 28 FPS fails on the mean.
  assert.equal(passes(stats(Array(300).fill(35.7)), 30), false);
  assert.deepEqual(stats([]).frames, 0);
});
