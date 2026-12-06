import assert from 'node:assert/strict';
import test from 'node:test';
import { DRIFT_CALL, DRIFT_CALL_WORDS, createDriftCaller, type DriftCall } from '../src/ui/driftCall.ts';

/** Small seeded generator, so each run is the same. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Shown { at: number; driftTime: number; call: DriftCall }

/** Runs a race of drifts (seconds each) with straights between them at 60 fps; every call shown and when. */
function race(drifts: number[], seed: number, straight = 4): Shown[] {
  const caller = createDriftCaller(seeded(seed));
  const shown: Shown[] = [];
  const dt = 1 / 60;
  let clock = 0;
  for (const length of drifts) {
    for (let t = 0; t < length; t += dt) {
      clock += dt;
      const call = caller.step(dt, true, t);
      if (call) shown.push({ at: clock, driftTime: t, call });
    }
    for (let t = 0; t < straight; t += dt) { clock += dt; assert.equal(caller.step(dt, false, 0), null); }
  }
  return shown;
}

test('R202: short drifts never get a call, only long ones do', () => {
  for (let seed = 1; seed <= 200; seed++) {
    assert.deepEqual(race([3.0, 2.5, 1.2, 3.1], seed), [], `seed ${seed}`);
    for (const shown of race([12], seed)) assert.ok(shown.driftTime >= DRIFT_CALL.minDrift + DRIFT_CALL.firstWait[0] - 1e-9);
  }
});

test('R202: calls are random and occasional: not every long drift, at most two per drift, a long quiet time between', () => {
  let withCall = 0;
  const words = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const shown = race([9], seed);
    if (shown.length) withCall++;
    assert.ok(shown.length <= DRIFT_CALL.maxPerDrift, `seed ${seed}: ${shown.length} calls`);
    shown.forEach(item => words.add(item.call.text));
  }
  // Some long drifts get a word, others none.
  assert.ok(withCall > 300 * 0.3 && withCall < 300 * 0.97, `${withCall} of 300 long drifts had a call`);
  assert.ok(words.size >= 6, 'the words vary');
  // A whole race of long drifts: the calls keep the quiet time between them and stay rare.
  for (let seed = 1; seed <= 50; seed++) {
    const shown = race(Array.from({ length: 12 }, (_, i) => 5 + (i % 4) * 2.5), seed);
    for (let i = 1; i < shown.length; i++) assert.ok(shown[i].at - shown[i - 1].at >= DRIFT_CALL.cooldown - 1e-6, `seed ${seed}: calls too close`);
    for (let i = 1; i < shown.length; i++) assert.notEqual(shown[i].call.text, shown[i - 1].call.text, 'the same word twice in a row');
    assert.ok(shown.length <= 12, `seed ${seed}: ${shown.length} calls in 12 drifts`);
  }
});

test('R202: the louder lines only come in a very long drift; every word has its Japanese line', () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const shown of race([14], seed)) {
      assert.equal(shown.call.strong, shown.driftTime >= DRIFT_CALL.strongAt);
      const pool = shown.call.strong ? DRIFT_CALL_WORDS.strong : DRIFT_CALL_WORDS.normal;
      assert.ok(pool.some(word => word.text === shown.call.text && word.jp === shown.call.jp));
    }
  }
  for (const word of [...DRIFT_CALL_WORDS.normal, ...DRIFT_CALL_WORDS.strong]) {
    assert.ok(word.text.length > 0 && word.text === word.text.toUpperCase());
    assert.match(word.jp, /[぀-ヿ一-鿿]/);
  }
});

test('R202: a new race forgets the quiet time', () => {
  const caller = createDriftCaller(() => 0);
  let first: DriftCall | null = null;
  for (let t = 0; t < 6 && !first; t += 1 / 60) first = caller.step(1 / 60, true, t);
  assert.ok(first);
  caller.reset();
  let again: DriftCall | null = null;
  for (let t = 0; t < 6 && !again; t += 1 / 60) again = caller.step(1 / 60, true, t);
  assert.ok(again, 'a call right away in the next race');
});
