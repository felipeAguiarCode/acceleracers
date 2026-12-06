import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, type GameEvent } from '../src/game';
import type { TrafficCar, TrafficState } from '../src/traffic';
import { COURSES, DEFAULT_COURSE } from '../src/courses';
import { CHAIN, HYPE, HYPE_KING, HYPE_LINES, STYLE_RANKS, chainTimeLeft, createSkillChain, stepSkills, styleRankOf, type SkillEvent } from '../src/skills';

const STEP = 1 / 120;

function car(index: number, lateral: number, distance: number): TrafficCar {
  return { index, carId: 'f40', length: 4.4, distance, previousDistance: distance, lateral, speed: 100, direction: 1, lane: 0, previousDelta: 1, passed: false };
}

function race() {
  const state = createGame('458', 'manual', 7);
  state.speed = 180;
  return state;
}

const names = (events: SkillEvent[]) => events.filter(event => event.type === 'skill').map(event => (event as { name: string }).name);

test('drift entry technique starts a chain with its named skill', () => {
  const state = race();
  const chain = createSkillChain();
  state.drifting = true;
  state.driftEntryKind = 'downshift';
  const events = stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  assert.deepEqual(names(events), ['GEAR DRIFT']);
  assert.equal(chain.active, true);
  assert.equal(chain.multiplier, 1);
  assert.equal(chainTimeLeft(chain, state), 1);
});

test('drift tiers are awarded in order as the combo grows', () => {
  const state = race();
  const chain = createSkillChain();
  state.drifting = true;
  state.driftEntryKind = 'brake';
  stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  state.comboScore = 1300;
  const events = stepSkills(chain, state, null, [], STEP);
  assert.deepEqual(names(events), ['DRIFT', 'GREAT DRIFT']);
  // Two more skills (3 total) → ×1.5.
  assert.equal(chain.multiplier, 1.5);
});

test('banking credits skills and the multiplier bonus on top of the drift points', () => {
  const state = race();
  const chain = createSkillChain();
  state.drifting = true;
  state.driftEntryKind = 'flick';
  stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  state.comboScore = 1300;
  stepSkills(chain, state, null, [], STEP);
  state.drifting = false;
  stepSkills(chain, state, null, [{ type: 'drift-bank', value: 1300 }], STEP);
  let banked: SkillEvent | undefined;
  for (let t = 0; t < CHAIN.timeout + 0.2 && !banked; t += STEP) banked = stepSkills(chain, state, null, [], STEP).find(event => event.type === 'chain-banked');
  assert.ok(banked && banked.type === 'chain-banked');
  // SHIFT FLICK, DRIFT and GREAT DRIFT, then CLEAN EXIT on the bank (no rail contact): four skills, ×2.0.
  const skillPoints = 350 + 100 + 300 + 250;
  const total = Math.round((skillPoints + 1300) * 2);
  assert.equal(banked.total, total);
  assert.equal(banked.credit, total - 1300);
  assert.equal(chain.active, false);
});

test('a crash loses the chain and knocks the style rank down', () => {
  const state = race();
  const chain = createSkillChain();
  chain.style = 350;
  chain.rank = styleRankOf(350);
  state.drifting = true;
  state.driftEntryKind = 'brake';
  stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  const crash: GameEvent = { type: 'collision', message: 'x' };
  const events = stepSkills(chain, state, null, [crash], STEP);
  assert.ok(events.some(event => event.type === 'chain-lost'));
  assert.equal(chain.active, false);
  assert.ok(chain.rank < 3, `rank ${chain.rank}`);
});

test('traffic passes: near miss, by a thread and threading two cars', () => {
  const state = race();
  const chain = createSkillChain();
  state.lateral = 0;
  state.distance = 1000;
  // Car on the right with a 1.2 m gap (near miss), then a car on the left with 0.3 m (needle: opposite side, quick).
  const right = car(0, 1.82 + 1.2, 1005);
  const left = car(1, -(1.82 + 0.3), 1010);
  const traffic: TrafficState = { cars: [right, left], rng: 1, config: DEFAULT_COURSE.traffic };
  stepSkills(chain, state, traffic, [], STEP);
  right.passed = true;
  const first = stepSkills(chain, state, traffic, [], STEP);
  assert.deepEqual(names(first), ['NEAR MISS']);
  state.elapsed += 0.2;
  left.passed = true;
  const second = stepSkills(chain, state, traffic, [], STEP);
  assert.deepEqual(names(second), ['THREAD THE NEEDLE']);
  // A lone very close pass is "by a thread".
  const chain2 = createSkillChain();
  const solo = car(0, 1.82 + 0.3, 1005);
  const traffic2: TrafficState = { cars: [solo], rng: 1, config: DEFAULT_COURSE.traffic };
  stepSkills(chain2, state, traffic2, [], STEP);
  solo.passed = true;
  assert.deepEqual(names(stepSkills(chain2, state, traffic2, [], STEP)), ['BY A THREAD']);
});

test('style rank climbs D → SSS with varied skills; hype lines show now and then, never back to back', () => {
  const state = race();
  const chain = createSkillChain();
  const ranks: number[] = [];
  const hype: { text: string; at: number }[] = [];
  let clock = 0;
  state.drifting = true;
  state.slip = 0.6;
  const kinds = ['brake', 'downshift', 'flick', 'button'] as const;
  for (let i = 0; i < 40; i++) {
    state.driftEntryKind = kinds[i % kinds.length];
    const events = stepSkills(chain, state, null, [i % 2 ? { type: 'drift-transfer' } : { type: 'drift-start' }], STEP);
    for (const event of events) {
      if (event.type === 'rank') ranks.push(event.rank);
      if (event.type === 'hype') hype.push({ text: event.text, at: clock });
    }
    for (let t = 0; t < 0.5; t += STEP) {
      clock += STEP;
      for (const event of stepSkills(chain, state, null, [], STEP)) {
        if (event.type === 'rank') ranks.push(event.rank);
        if (event.type === 'hype') hype.push({ text: event.text, at: clock });
      }
    }
  }
  assert.equal(Math.max(...ranks), STYLE_RANKS.length - 1, `ranks ${ranks.join(',')}`);
  assert.equal(STYLE_RANKS[0].name, 'DRIFTER');
  assert.equal(STYLE_RANKS[1].name, 'CRAZY');
  // ~20 s of chain: a few lines, spaced by the cooldown, all from the English pools, never the same twice in a row.
  assert.ok(hype.length >= 2 && hype.length <= 4, `hype ${hype.length}`);
  for (let i = 1; i < hype.length; i++) {
    assert.ok(hype[i].at - hype[i - 1].at >= HYPE.gap - 1e-6);
    assert.notEqual(hype[i].text, hype[i - 1].text);
  }
  for (const line of hype) assert.ok(HYPE_LINES.some(pool => (pool as readonly string[]).includes(line.text)), line.text);
  assert.ok(hype.some(line => (HYPE_LINES[2] as readonly string[]).includes(line.text)), 'top ranks use the biggest lines');
});

test('repeating the same skill feeds the style meter less', () => {
  const state = race();
  const varied = createSkillChain();
  const repeated = createSkillChain();
  const kinds = ['brake', 'downshift', 'flick', 'button'] as const;
  for (let i = 0; i < 4; i++) {
    state.driftEntryKind = kinds[i];
    stepSkills(varied, state, null, [{ type: 'drift-start' }], STEP);
    state.driftEntryKind = 'brake';
    stepSkills(repeated, state, null, [{ type: 'drift-start' }], STEP);
  }
  assert.ok(varied.style > repeated.style * 1.3, `${varied.style} vs ${repeated.style}`);
});

test('two-way roads: dodging an oncoming car is a HEAD-ON DODGE (not an overtake); the oncoming lanes pay WRONG WAY', () => {
  const twoWay = COURSES.find(course => course.traffic.oncomingLanes.length > 0)!;
  const state = race();
  const chain = createSkillChain();
  state.lateral = 0;
  state.distance = 1000;
  const oncoming: TrafficCar = { ...car(0, -(1.82 + 1.0), 1004), direction: -1 };
  const traffic: TrafficState = { cars: [oncoming], rng: 1, config: twoWay.traffic };
  stepSkills(chain, state, traffic, [], STEP);
  oncoming.passed = true;
  assert.deepEqual(names(stepSkills(chain, state, traffic, [], STEP)), ['HEAD-ON DODGE']);
  assert.equal(chain.traffic.passStreak, 0, 'oncoming cars are not overtakes');
  // Holding the oncoming lanes at speed.
  const chain2 = createSkillChain();
  const empty: TrafficState = { cars: [], rng: 1, config: twoWay.traffic };
  state.lateral = -4;
  state.speed = 200;
  const awarded: string[] = [];
  for (let i = 0; i < Math.round(CHAIN.wrongWayTime / STEP) + 2; i++) awarded.push(...names(stepSkills(chain2, state, empty, [], STEP)));
  assert.deepEqual(awarded, ['WRONG WAY']);
  // A one-way road never pays it.
  const chain3 = createSkillChain();
  const oneWay: TrafficState = { cars: [], rng: 1, config: DEFAULT_COURSE.traffic };
  for (let i = 0; i < Math.round(CHAIN.wrongWayTime / STEP) * 2; i++) assert.deepEqual(names(stepSkills(chain3, state, oneWay, [], STEP)), []);
});

test('drift techniques: feint, manji swing, bullet entry, angle king and clean exit', () => {
  const state = race();
  const chain = createSkillChain();
  const names = (events: SkillEvent[]) => events.filter(event => event.type === 'skill').map(event => event.type === 'skill' ? event.id : '');
  state.drifting = true;
  state.driftEntryKind = 'brake';
  state.speed = 240;
  const awarded: string[] = [];
  awarded.push(...names(stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP)));
  state.elapsed += 0.8;
  awarded.push(...names(stepSkills(chain, state, null, [{ type: 'drift-transfer' }], STEP)));
  state.elapsed += 1;
  awarded.push(...names(stepSkills(chain, state, null, [{ type: 'drift-transfer' }], STEP)));
  state.elapsed += 1;
  awarded.push(...names(stepSkills(chain, state, null, [{ type: 'drift-transfer' }], STEP)));
  state.slip = 0.95;
  for (let t = 0; t < 0.8; t += STEP) awarded.push(...names(stepSkills(chain, state, null, [], STEP)));
  state.drifting = false;
  awarded.push(...names(stepSkills(chain, state, null, [{ type: 'drift-bank', value: 900 }], STEP)));
  for (const id of ['bulletEntry', 'feint', 'manji', 'angleKing', 'cleanExit']) assert.ok(awarded.includes(id), `${id} in ${awarded.join(', ')}`);
  assert.equal(awarded.filter(id => id === 'feint').length, 1, 'one feint per drift');
});

/** R354: a race of drifts of these lengths (s), with a 3 s straight between them; the hype lines and when they came. */
function driftRace(lengths: number[], chain = createSkillChain()) {
  const state = race();
  const lines: { text: string; level: number; at: number; driftTime: number }[] = [];
  let clock = 0;
  const run = (events: GameEvent[]) => {
    for (const event of stepSkills(chain, state, null, events, STEP)) {
      if (event.type === 'hype') lines.push({ text: event.text, level: event.level, at: clock, driftTime: state.drifting ? state.driftTime : 0 });
    }
  };
  for (const length of lengths) {
    state.drifting = true;
    state.driftEntryKind = 'brake';
    state.slip = 0.6;
    state.driftTime = 0;
    run([{ type: 'drift-start' }]);
    for (let t = 0; t < length; t += STEP) {
      clock += STEP;
      state.driftTime += STEP;
      state.comboScore = Math.round(state.driftTime * 300);
      run([]);
    }
    state.drifting = false;
    run([{ type: 'drift-bank', value: state.comboScore }]);
    for (let t = 0; t < 3; t += STEP) { clock += STEP; run([]); }
  }
  return { lines, chain };
}

test('R354: YOU ARE THE DRIFT KING! is a hype line of the skill chain box, among the biggest ones', () => {
  assert.equal(HYPE_KING, 'YOU ARE THE DRIFT KING!');
  assert.ok((HYPE_LINES[2] as readonly string[]).includes(HYPE_KING));
  assert.ok(!(HYPE_LINES[0] as readonly string[]).includes(HYPE_KING) && !(HYPE_LINES[1] as readonly string[]).includes(HYPE_KING));
  assert.equal(HYPE.kingAt, 10);
  // Not longer than the longest line the box already showed (I FEEL THE NEED... FOR SPEED!).
  assert.ok(HYPE_KING.length <= Math.max(...HYPE_LINES.flat().filter(line => line !== HYPE_KING).map(line => line.length)));
});

test('R354: the first drift of a race that reaches 10 s gets YOU ARE THE DRIFT KING! in the box, right away, once', () => {
  // Short of 10 s: never forced (the rotation of the top ranks may still pick it, as any other big line).
  assert.equal(driftRace([9.5, 8, 9.9]).chain.hype.crowned, false);
  const { lines, chain } = driftRace([6, 12, 11, 13]);
  const kings = lines.filter(line => line.text === HYPE_KING);
  assert.ok(kings.length >= 1, 'no drift king line');
  // The first: during the second drift (the first one past 10 s), at 10 s, in the biggest style.
  assert.ok(Math.abs(kings[0].driftTime - HYPE.kingAt) < 2 * STEP, `at ${kings[0].driftTime.toFixed(3)} s of drift`);
  assert.equal(kings[0].level, 2);
  assert.equal(chain.hype.crowned, true);
  // Only once forced: the later 10 s drifts do not get it again at 10 s.
  assert.ok(!kings.slice(1).some(line => Math.abs(line.driftTime - HYPE.kingAt) < 2 * STEP), 'forced twice in a race');
  // Never the same line twice in a row in the box.
  for (let i = 1; i < lines.length; i++) assert.notEqual(lines[i].text, lines[i - 1].text);
});

test('R354: it comes even right after another hype line, and a new race crowns again', () => {
  const chain = createSkillChain();
  const state = race();
  state.drifting = true;
  state.driftEntryKind = 'brake';
  state.slip = 0.6;
  state.driftTime = 0;
  stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  // A hype line just went out: its gap is still running.
  chain.hype.cooldown = HYPE.gap;
  chain.hype.last = 'GODLIKE!';
  state.driftTime = HYPE.kingAt;
  const events = stepSkills(chain, state, null, [], STEP);
  assert.ok(events.some(event => event.type === 'hype' && event.text === HYPE_KING), 'held back by the gap');
  assert.ok(chain.hype.cooldown >= HYPE.gap - 1e-9, 'the gap starts again after it');
  // A new race (main.ts makes a new chain): crowned again.
  const next = driftRace([11]);
  assert.ok(next.lines.some(line => line.text === HYPE_KING && Math.abs(line.driftTime - HYPE.kingAt) < 2 * STEP));
});

test('R354: nothing goes ahead of it: the MARATHON DRIFT at 10 s landing on a milestone does not push another line first', () => {
  // Found in a real headless drift: the milestone's line went out in the same step, first, and the HUD's queue showed
  // the drift king 2 s late.
  const chain = createSkillChain();
  const state = race();
  state.drifting = true;
  state.driftEntryKind = 'brake';
  state.slip = 0.6;
  state.driftTime = 0;
  stepSkills(chain, state, null, [{ type: 'drift-start' }], STEP);
  state.driftTime = 9.99;
  stepSkills(chain, state, null, [], STEP);
  // The next skill (MARATHON DRIFT, at 10 s) is a milestone, and no line is cooling down.
  chain.skills = HYPE.skillsMilestone - 1;
  chain.hype.cooldown = 0;
  state.driftTime = HYPE.kingAt;
  const events = stepSkills(chain, state, null, [], STEP);
  assert.ok(events.some(event => event.type === 'skill' && event.id === 'marathonDrift'), 'no MARATHON DRIFT');
  const lines = events.filter(event => event.type === 'hype').map(event => (event as { text: string }).text);
  assert.deepEqual(lines, [HYPE_KING]);
});
