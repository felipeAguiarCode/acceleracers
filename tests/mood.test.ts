import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXPRESSION_FALLBACK, pickExpression } from '../src/battle/faces.ts';
import { MOOD, MOOD_STYLE, createMood, moodTier, stepMood, type MoodEvent, type MoodInput, type MoodState } from '../src/battle/mood.ts';
import { ALL_RIVALS, rivalById } from '../src/battle/rivals.ts';

const STEP = 1 / 30;
const STANDARD = ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'strain', 'surprised', 'panic', 'defeated', 'scoff', 'angry', 'signature'];

const still = { drifting: false, multiplier: 1, twoWheel: false, draft: 0 };
function input(over: Partial<MoodInput> & { rivalOver?: Partial<MoodInput['rival']> } = {}): MoodInput {
  const { rivalOver, ...rest } = over;
  return { phase: 'duel', rule: 'sp', gap: 0, speed: 180, progress: 0.3, sp: [1, 1], rival: { ...still, mistake: false, ...rivalOver }, player: { ...still }, ...rest };
}
function run(mood: MoodState, seconds: number, view: (t: number) => MoodInput, events: (t: number) => MoodEvent[] = () => []) {
  let last = stepMood(mood, view(0), [], 0);
  for (let t = 0; t < seconds; t += STEP) last = stepMood(mood, view(t), events(t), STEP);
  return last;
}

test('faces: a missing expression falls back to the closest one the sheet has', () => {
  assert.equal(pickExpression(STANDARD, 'strain'), 'strain');
  assert.equal(pickExpression(['neutral', 'focus', 'angry'], 'strain'), 'focus');
  assert.equal(pickExpression(['neutral', 'sulk'], 'defeated'), 'sulk');
  assert.equal(pickExpression(['neutral', 'smirk'], 'eat'), 'smirk');
  assert.equal(pickExpression(['grin'], 'nothing-like-it'), 'grin');
  assert.equal(pickExpression([], 'neutral'), null);
  for (const [name, list] of Object.entries(EXPRESSION_FALLBACK)) for (const next of list) assert.ok(next in EXPRESSION_FALLBACK, `${name} → ${next}`);
});

test('faces: every rival has its expression set cut from its sheet, the twelve basics reachable', () => {
  const root = resolve(import.meta.dirname, '..', 'dist', 'assets', 'faces');
  const index = JSON.parse(readFileSync(resolve(root, 'index.json'), 'utf8')) as { sets: Record<string, { expressions: string[] }> };
  for (const rival of ALL_RIVALS) {
    const set = index.sets[rival.id];
    assert.ok(set, `${rival.id} has a set`);
    assert.ok(set.expressions.length >= 12, `${rival.id}: ${set.expressions.length} faces`);
    assert.ok(set.expressions.includes('neutral'));
    for (const expression of set.expressions) assert.ok(existsSync(resolve(root, rival.id, `${expression}.webp`)), `${rival.id}/${expression}.webp`);
    // The basics a duel asks for land on a real face of this sheet.
    for (const wanted of STANDARD) assert.ok(set.expressions.includes(pickExpression(set.expressions, wanted)!));
  }
});

test('mood: the colour follows who is winning, the road left and the SP', () => {
  assert.equal(moodTier(input({ phase: 'grid' }), null), 'calm');
  assert.equal(moodTier(input({ gap: 0 }), null), 'pressure', 'side by side: close fight');
  assert.equal(moodTier(input({ gap: 60, sp: [0.8, 1] }), null), 'confident');
  assert.equal(moodTier(input({ gap: 260, sp: [0.4, 1] }), null), 'dominant');
  assert.equal(moodTier(input({ gap: -70, sp: [1, 0.8] }), null), 'danger');
  assert.equal(moodTier(input({ gap: -70, sp: [1, 0.8], progress: 0.9 }), null), 'desperate', 'losing near the end');
  assert.equal(moodTier(input({ gap: 10, sp: [1, 0.15] }), null), 'desperate', 'its SP running out');
  assert.equal(moodTier(input({ rule: 'race', sp: null, gap: 80 }), null), 'confident');
  assert.equal(moodTier(input({ rule: 'race', sp: null, gap: 160 }), null), 'dominant');
  assert.equal(moodTier(input(), 1), 'win');
  assert.equal(moodTier(input(), 0), 'lose');
  for (const style of Object.values(MOOD_STYLE)) assert.match(style.from, /^#[0-9a-f]{6}$/i);
});

test('mood: very expressive: the face keeps changing through a duel, many different ones, seeded', () => {
  const temper = rivalById('trouble-double').temper;
  const make = () => createMood(temper, 1234);
  const a = make();
  const faces = new Set<string>();
  let lastChange = 0;
  let longest = 0;
  let changes = a.changes;
  // A 90 s duel: close at first, the rival pulls away, the player comes back, side by side to the end.
  const gapAt = (t: number) => (t < 20 ? 8 * Math.sin(t) : t < 45 ? (t - 20) * 9 : t < 70 ? 225 - (t - 45) * 12 : 2 * Math.sin(t * 2));
  for (let t = 0; t < 90; t += STEP) {
    const view = stepMood(a, input({ gap: gapAt(t), progress: t / 90, rivalOver: { drifting: t % 12 > 8 } }), [], STEP);
    faces.add(view.expression);
    if (view.changes !== changes) { changes = view.changes; longest = Math.max(longest, t - lastChange); lastChange = t; }
  }
  assert.ok(a.changes >= 30, `${a.changes} changes in 90 s`);
  assert.ok(faces.size >= 8, `${faces.size} faces: ${[...faces].join(' ')}`);
  assert.ok(longest < 7, `never stuck on one face for long (${longest.toFixed(1)} s)`);
  // Same seed, same faces.
  const b = make();
  for (let t = 0; t < 90; t += STEP) stepMood(b, input({ gap: gapAt(t), progress: t / 90, rivalOver: { drifting: t % 12 > 8 } }), [], STEP);
  assert.equal(b.expression, a.expression);
  assert.equal(b.changes, a.changes);
});

test('mood: reactions to the start, passes, crashes and contacts', () => {
  const t = rivalById('angel-revenge').temper;
  const perfect = createMood(t, 7);
  stepMood(perfect, input({ progress: 0 }), [{ type: 'launch', car: 1, grade: 'perfect' }], STEP);
  assert.equal(perfect.cue, 'launch-perfect');
  assert.ok(['laugh', 'signature', 'smug', 'grin'].includes(perfect.expression));
  const bog = createMood(t, 7);
  stepMood(bog, input({ progress: 0 }), [{ type: 'launch', car: 1, grade: 'wheelspin' }], STEP);
  assert.ok(['panic', 'surprised', 'angry', 'shout'].includes(bog.expression));
  // Passed by the player: a shock, then the temper (a hothead gets angry).
  const passed = createMood(t, 9);
  stepMood(passed, input({ gap: -2 }), [{ type: 'pass', car: 0 }], STEP);
  assert.ok(['surprised', 'shocked'].includes(passed.expression));
  run(passed, 1.1, () => input({ gap: -3 }));
  assert.equal(passed.cue, 'passed+');
  assert.ok(['angry', 'shout', 'worried', 'strain'].includes(passed.expression), passed.expression);
  // A crash outranks a lesser reaction still running; a contact it caused is a smug look, one it took is anger.
  const crash = createMood(t, 3);
  stepMood(crash, input({ gap: 40 }), [{ type: 'final-stretch' }], STEP);
  stepMood(crash, input({ gap: 40 }), [{ type: 'crash', car: 1, kind: 'traffic', severity: 0.9 }], STEP);
  assert.equal(crash.cue, 'crash-traffic');
  const rammed = createMood(t, 4);
  stepMood(rammed, input(), [{ type: 'crash', car: 1, kind: 'car', severity: 0.6, blame: 0.9 }], STEP);
  assert.ok(['smug', 'scoff', 'smirk', 'surprised', 'laugh'].includes(rammed.expression));
  const hit = createMood(t, 4);
  stepMood(hit, input(), [{ type: 'crash', car: 1, kind: 'car', severity: 0.6, blame: 0.1 }], STEP);
  assert.ok(['angry', 'shout', 'surprised'].includes(hit.expression));
  // The player crashing makes it laugh; but the outcome beats everything.
  const outcome = createMood(t, 5);
  stepMood(outcome, input(), [{ type: 'outcome', winner: 0 }, { type: 'crash', car: 0, kind: 'wall', severity: 1 }], STEP);
  assert.equal(outcome.tier, 'lose');
  run(outcome, 3, () => input({ phase: 'result' }));
  assert.ok(['defeated', 'angry', 'sulk', 'shout', 'unamused'].includes(outcome.expression), outcome.expression);
});

test('mood: what it does on the road: showing off in a long drift, two wheels, chasing, far ahead', () => {
  const t = rivalById('silver-eye').temper;
  const drift = createMood(t, 11);
  run(drift, 2.4, () => input({ gap: 30, rivalOver: { drifting: true, multiplier: 2 } }));
  assert.ok(drift.cues.has('drift') && drift.cues.has('show-off'));
  const lean = createMood(t, 12);
  run(lean, 0.5, () => input({ gap: 30, rivalOver: { twoWheel: true } }));
  assert.equal(lean.cue, 'two-wheel');
  // Behind and closing fast: the chase face.
  const chase = createMood(t, 13);
  run(chase, 2, time => input({ gap: -80 + time * 15 }));
  assert.ok(chase.cues.has('chase'));
  // Far ahead: showing off (ramen, coffee or shades if the sheet has them).
  const far = createMood(rivalById('mercant-man').temper, 14, ['neutral', 'smirk', 'scoff', 'eat', 'drink', 'laugh']);
  run(far, 0.3, () => input({ gap: MOOD.far + 20, sp: [0.5, 1] }));
  assert.equal(far.cue, 'far-ahead');
  assert.ok(['scoff', 'eat', 'drink', 'laugh', 'smirk'].includes(far.expression));
  // Passed and left far behind at once: the shock first, then its far-behind face once the shock is over.
  const dropped = createMood(t, 16);
  stepMood(dropped, input({ gap: -200 }), [{ type: 'pass', car: 0 }], STEP);
  assert.equal(dropped.cue, 'passed');
  run(dropped, 3, () => input({ gap: -200 }));
  assert.ok(dropped.cues.has('far-behind'));
  // Its own mistake.
  const slip = createMood(t, 15);
  run(slip, 0.2, () => input({ gap: 5, rivalOver: { mistake: true } }));
  assert.equal(slip.cue, 'mistake');
});

test('mood: a sheet without an expression never shows it (its closest face instead)', () => {
  const sheet = ['neutral', 'smirk', 'grin', 'laugh', 'worried', 'focus', 'surprised', 'panic', 'sulk', 'scoff', 'angry', 'signature'];
  const mood = createMood(rivalById('mafuni').temper, 21, sheet);
  for (let t = 0; t < 60; t += STEP) {
    const events: MoodEvent[] = t % 7 < STEP ? [{ type: 'pass', car: t % 14 < 7 ? 0 : 1 }] : [];
    stepMood(mood, input({ gap: 120 * Math.sin(t / 6), rivalOver: { drifting: t % 9 > 6 } }), events, STEP);
    assert.ok(sheet.includes(mood.expression), mood.expression);
  }
});
