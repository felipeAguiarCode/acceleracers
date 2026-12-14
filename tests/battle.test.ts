import assert from 'node:assert/strict';
import test from 'node:test';
import { CARS, type GameEvent } from '../src/game.ts';
import { BATTLE, battleLength, createBattle, hitCost, spDrain, spShare, stepBattle, tugOfWar, type BattleCar, type BattleEvent, type BattleState } from '../src/battle/rules.ts';
import { createRubberBand, stepRubberBand, type BandInput } from '../src/battle/rubberBand.ts';
import { matchCar, tuningCoefficient, tuningHandicap } from '../src/battle/match.ts';
import { ALL_RIVALS, BOSS, LEVEL_BANDS, MASKED, RIVALS, RIVAL_GREEN, RIVAL_LEVELS, RIVAL_STYLES, REMOVED_RIVALS, isRival, migrateRivalId, rivalAccent, rivalById, rivalCar, rivalPaint, rivalSp, selectableRivals, unlockedBy } from '../src/battle/rivals.ts';
import { rivalSkill } from '../src/ai/skill.ts';
import { RIVAL_MIX, rivalMix } from '../src/audio.ts';
import { contactBlame } from '../src/physics/contact.ts';

const STEP = 1 / 120;
const NONE: [GameEvent[], GameEvent[]] = [[], []];
const car = (distance: number, scraping = false): BattleCar => ({ distance, scraping });

function run(battle: BattleState, seconds: number, at: (t: number) => [number, number]): BattleEvent[] {
  const out: BattleEvent[] = [];
  for (let i = 1; i <= Math.round(seconds / STEP); i++) {
    const [p, r] = at(i * STEP);
    out.push(...stepBattle(battle, [car(p), car(r)], NONE, STEP));
  }
  return out;
}

test('SP drain: nothing close behind, growing with the gap, capped at the span', () => {
  assert.equal(spDrain(0), 0);
  assert.equal(spDrain(19.9), 0);
  assert.equal(spDrain(-19.9), 0);
  let last = 0;
  for (const gap of [20, 40, 60, 120, 200, 300, 500]) {
    const drain = spDrain(gap);
    assert.ok(drain > last, `drain grows at ${gap} m`);
    last = drain;
  }
  assert.equal(spDrain(BATTLE.drainSpan), BATTLE.drainBase + BATTLE.drainExtra);
  assert.equal(spDrain(1500), spDrain(BATTLE.drainSpan));
  assert.equal(spDrain(-80), spDrain(80));
});

test('R249: SP battles last longer (Tokyo Xtreme Racer pacing); only a big gap ends one quickly', () => {
  assert.ok(BATTLE.deadZone >= 20, 'keeping on the bumper costs nothing');
  const lasts = (gap: number) => 100 / spDrain(gap);
  // A close duel lasts minutes; a 100 m gap well over a minute; 200 m about 40 s; a big gap still decides it.
  assert.ok(lasts(40) > 180, `40 m: ${lasts(40).toFixed(0)} s`);
  assert.ok(lasts(100) > 90, `100 m: ${lasts(100).toFixed(0)} s`);
  assert.ok(lasts(200) > 30 && lasts(200) < 60, `200 m: ${lasts(200).toFixed(0)} s`);
  assert.ok(lasts(400) < 20, `400 m: ${lasts(400).toFixed(0)} s`);
  // At least four times slower than before at the common gaps (the old curve: 1 + 11·(gap/250)^1.3).
  const before = (gap: number) => 1 + 11 * (Math.min(gap, 250) / 250) ** 1.3;
  for (const gap of [50, 100, 150]) assert.ok(spDrain(gap) * 2.5 < before(gap), `${gap} m`);
  // A whole duel at a steady 60 m gap: the car behind still has SP when 5 km are done at 180 km/h.
  const battle = createBattle({ rule: 'sp', length: 5000, start: 0, spMax: [100, 100] });
  const speed = 50;
  run(battle, (5000 - 60) / speed - 0.5, t => [60 + speed * t, speed * t]);
  assert.equal(battle.outcome, null);
  assert.ok(battle.sp[1] > 20 && battle.sp[1] < 100, `rival SP ${battle.sp[1].toFixed(1)}`);
});

test('only the car behind loses SP; nothing comes back', () => {
  const battle = createBattle({ rule: 'sp', length: 3000, start: 1000, spMax: [100, 115] });
  run(battle, 2, t => [1100 + 50 * t, 1040 + 50 * t]);
  assert.equal(battle.sp[0], 100);
  assert.ok(battle.sp[1] < 115 - 2 * spDrain(60) * 0.95, 'the rival 60 m behind bleeds');
  const after = battle.sp[1];
  run(battle, 2, t => [1200 + 50 * t, 1199 + 50 * t]);
  assert.equal(battle.sp[1], after, 'inside the dead zone nothing drains and nothing regenerates');
});

test('hit costs: walls and traffic by severity, a contact only for the car that caused it', () => {
  assert.equal(hitCost('wall', 0), BATTLE.wall[0]);
  assert.equal(hitCost('traffic', 1), BATTLE.traffic[0] + BATTLE.traffic[1]);
  assert.equal(hitCost('car', 1, 0.1), 0, 'the car that was hit pays nothing');
  assert.equal(hitCost('car', 1, 0.95), BATTLE.car[0] + BATTLE.car[1]);
  const half = hitCost('car', 1, 0.5);
  assert.ok(half > 0 && half < BATTLE.car[0] + BATTLE.car[1]);

  const battle = createBattle({ rule: 'sp', length: 3000, start: 0, spMax: [100, 100] });
  const events: [GameEvent[], GameEvent[]] = [
    [{ type: 'collision', kind: 'car', severity: 1, blame: 0.9 }],
    [{ type: 'collision', kind: 'car', severity: 1, blame: 0.1 }],
  ];
  const out = stepBattle(battle, [car(100), car(101)], events, STEP);
  assert.ok(battle.sp[0] < 81, 'the player caused it');
  assert.equal(battle.sp[1], 100, 'the rival was hit');
  assert.equal(battle.contacts, 1, 'one contact, counted once');
  assert.deepEqual(out.filter(e => e.type === 'sp-hit').map(e => e.type === 'sp-hit' && e.car), [0]);
});

test('SP at zero loses; both at zero in one step: whoever had more going in', () => {
  const battle = createBattle({ rule: 'sp', length: 6000, start: 0, spMax: [100, 80] });
  battle.sp = [3, 50];
  const out = stepBattle(battle, [car(100), car(102)], [[{ type: 'collision', kind: 'wall', severity: 1 }], []], STEP);
  assert.deepEqual(battle.outcome, { winner: 1, reason: 'sp-zero' });
  assert.ok(out.some(e => e.type === 'outcome'));
  assert.deepEqual(stepBattle(battle, [car(200), car(100)], NONE, STEP), [], 'nothing after the outcome');

  const both = createBattle({ rule: 'sp', length: 6000, start: 0, spMax: [100, 80] });
  both.sp = [4, 4]; // 4% against 5%: the rival had the bigger share
  const wall: GameEvent = { type: 'collision', kind: 'wall', severity: 1.6 };
  stepBattle(both, [car(100), car(100)], [[wall], [wall]], STEP);
  assert.deepEqual(both.outcome, { winner: 1, reason: 'sp-zero' });
});

test('distance over: the bigger SP share wins, a tie goes to the car ahead', () => {
  const battle = createBattle({ rule: 'sp', length: 1000, start: 0, spMax: [100, 130] });
  battle.sp = [70, 80]; // 70% against 61.5%
  stepBattle(battle, [car(990), car(1003)], NONE, STEP);
  assert.deepEqual(battle.outcome, { winner: 0, reason: 'distance' });
  assert.equal(battle.remain, 0);

  const tie = createBattle({ rule: 'sp', length: 1000, start: 0, spMax: [100, 100] });
  tie.sp = [50, 50];
  stepBattle(tie, [car(1001), car(1002)], NONE, STEP);
  assert.deepEqual(tie.outcome, { winner: 1, reason: 'distance' });
});

test('RACE: first across the line, interpolated inside the step; a lead over 1 km still gives the other car a chance to catch up', () => {
  const battle = createBattle({ rule: 'race', length: 3000, start: 0, spMax: [100, 100] });
  stepBattle(battle, [car(2990), car(2995)], NONE, STEP);
  // Player 2990 → 3010 crosses at 0.5 of the step, the rival 2995 → 3006 at 0.45: the rival first.
  stepBattle(battle, [car(3010), car(3006)], NONE, STEP);
  assert.deepEqual(battle.outcome, { winner: 1, reason: 'goal' });
  assert.equal(battle.sp[0], 100, 'no SP in a POINT-TO-POINT');

  const far = createBattle({ rule: 'race', length: 6000, start: 0, spMax: [100, 100] });
  stepBattle(far, [car(1500), car(450)], NONE, STEP);
  assert.equal(far.outcome, null);
  assert.equal(tugOfWar(far), 1);
  stepBattle(far, [car(5500), car(6001)], NONE, STEP);
  assert.deepEqual(far.outcome, { winner: 1, reason: 'goal' });
});

test('lead changes, the final stretch and the low-SP warning fire once each', () => {
  const battle = createBattle({ rule: 'sp', length: 2000, start: 0, spMax: [100, 100] });
  const out = run(battle, 40, t => [100 + 45 * t, 90 + 46 * t]);
  const leads = out.filter(e => e.type === 'lead-change');
  assert.equal(leads.length, 1, 'the rival takes the lead once');
  assert.equal(out.filter(e => e.type === 'final-stretch').length, 1);
  battle.outcome = null;
  battle.sp[0] = 20;
  const low = stepBattle(battle, [car(1990), car(1992)], NONE, STEP);
  assert.ok(low.some(e => e.type === 'sp-low' && e.car === 0));
  battle.outcome = null;
  assert.ok(!stepBattle(battle, [car(1991), car(1993)], NONE, STEP).some(e => e.type === 'sp-low'));
  assert.ok(spShare(battle, 0) <= BATTLE.low);
});

test('the duel length fits the course', () => {
  assert.equal(battleLength(3000, 1000, 20000), 3000);
  assert.equal(battleLength(6000, 1000, 5000), 3990);
  assert.equal(battleLength(Infinity, 1000, 5000), 3990);
  assert.equal(battleLength(3000, 4800, 5000), 500);
});

const bandInput = (gap: number, patch: Partial<BandInput> = {}): BandInput => ({
  player: { distance: 1000, speedMps: 50 }, rival: { distance: 1000 - gap, speedMps: 50 },
  finish: 5000, difficulty: 'normal', policy: 'battle', active: true, ...patch,
});
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

function settled(input: BandInput) {
  const band = createRubberBand();
  for (let i = 0; i < 800; i++) stepRubberBand(band, input, 0.1);
  return band;
}

test('BATTLE follows the documented metre-based smoothstep and only the chaser gains power', () => {
  for (const [gap, target] of [[0, 0], [35, 0], [95, 0.15625], [155, 0.5], [215, 0.84375], [275, 1], [600, 1]]) {
    const { player, rival } = settled(bandInput(gap));
    close(rival.target, target);
    assert.equal(player.accel, 1);
    close(rival.accel, 1 + 0.42 * target);
  }
  const reverse = settled(bandInput(-155));
  close(reverse.player.accel, 1.21);
  assert.equal(reverse.rival.accel, 1);
});

test('catch-up ramps in after the start and uses exponential smoothing independent of tick size', () => {
  const input = bandInput(155);
  const band = createRubberBand();
  for (let i = 0; i < 12; i++) stepRubberBand(band, input, 0.25);
  assert.equal(band.elapsed, 3);
  assert.equal(band.rival.accel, 1);
  for (const dt of [0.01, 0.1, 0.2]) {
    const state = { ...createRubberBand(), elapsed: 7 };
    for (let i = 0; i < Math.round(2 / dt); i++) stepRubberBand(state, input, dt);
    close(state.rival.intensity, 0.5 * (1 - Math.exp(-2 / 1.15)));
  }
});

test('closing speed, handicap and finish fade scale the chaser without changing its opponent', () => {
  const input = bandInput(155, { finish: 1270 });
  input.rival = { ...input.rival, distance: 1045, speedMps: 60, handicap: 1.1 };
  input.player.distance = 1200;
  const { rival, player } = settled(input);
  close(rival.target, 0.5 * 0.675 * 0.5);
  close(rival.accel, 1 + 0.42 * 1.1 * rival.target);
  assert.equal(player.accel, 1);
  for (const [difficulty, limit] of [['easy', 0.4], ['normal', 0.42], ['hard', 0.15]] as const) {
    const saturated = settled(bandInput(700, { difficulty }));
    close(saturated.rival.accel, 1 + limit);
  }
});

test('an overtake starts boost decay immediately, while OFF and invalid snapshots neutralize instantly', () => {
  const input = bandInput(600);
  const band = settled(input);
  const previous = band.rival.intensity;
  const swapped = { ...input, player: input.rival, rival: input.player };
  for (let i = 0; i < 20; i++) stepRubberBand(band, swapped, 0.1);
  assert.equal(band.rival.target, 0);
  close(band.rival.intensity, previous * Math.exp(-1));
  assert.ok(band.player.accel > 1);
  for (const invalid of [
    { ...input, policy: 'off' as const }, { ...input, active: false }, { ...input, finish: 1000 },
    { ...input, lapLength: 600 }, { ...input, player: { ...input.player, speedMps: NaN } },
  ]) {
    const state = settled(input);
    stepRubberBand(state, invalid, STEP);
    assert.equal(state.rival.accel, 1);
    assert.equal(state.player.accel, 1);
    assert.equal(state.rival.intensity, 0);
  }
  for (const dt of [-1, 0.3, Infinity]) {
    const state = settled(input);
    stepRubberBand(state, input, dt);
    assert.equal(state.rival.accel, 1);
  }
});

test('a crash clears all stored boost and the chaser builds it again after cooldown', () => {
  const input = bandInput(600);
  const band = settled(input);
  const hit = { ...input, rival: { ...input.rival, recovering: true } };
  stepRubberBand(band, hit, STEP);
  assert.equal(band.rival.accel, 1);
  assert.equal(band.rival.intensity, 0);
  for (let i = 0; i < 9; i++) stepRubberBand(band, input, 0.1);
  assert.equal(band.rival.accel, 1);
  for (let i = 0; i < 10; i++) stepRubberBand(band, input, 0.1);
  assert.ok(band.rival.accel > 1 && band.rival.accel < 1.15);
  for (const invalid of [
    { ...input, rival: { ...input.rival, unsafe: true } },
    { ...input, player: { ...input.player, speedMps: 0 } },
    { ...input, rival: { ...input.rival, speedMps: -5 } },
  ]) {
    stepRubberBand(band, invalid, STEP);
    assert.equal(band.rival.accel, 1);
    assert.equal(band.rival.intensity, 0);
  }
});

test('stock matching preserves model identity and retains some of its performance in EASY and NORMAL', () => {
  const player = CARS.find(c => c.id === '458')!;
  const rival = rivalCar(rivalById('mercant-man'));
  assert.equal(matchCar(rival, player, 'hard', 'C').car, rival);
  assert.equal(matchCar(rival, player, 'hard', 'C').grip, 1);
  const normal = matchCar(rival, player, 'normal', 'A');
  const easy = matchCar(rival, player, 'easy', 'A');
  assert.ok(rival.maxSpeed < normal.car.maxSpeed && normal.car.maxSpeed < easy.car.maxSpeed && easy.car.maxSpeed < player.maxSpeed);
  assert.ok(rival.acceleration < normal.car.acceleration && normal.car.acceleration < player.acceleration);
  assert.equal(normal.car.id, rival.id);
  assert.equal(normal.car.gears, rival.gears);
  const scale = normal.car.maxSpeed / rival.maxSpeed;
  normal.car.shiftSpeeds.forEach((speed, i) => close(speed, rival.shiftSpeeds[i] * scale));
  assert.ok(normal.grip >= 0.955 && normal.grip <= 1.045);
});

test('P/H weights both disciplines and converges at the 30-bar handicap plateau', () => {
  const stock = { power: 0, handling: 0 };
  close(tuningCoefficient(stock), 1);
  close(tuningCoefficient({ power: 0, handling: 10 }), 1.06);
  close(tuningCoefficient({ power: 10, handling: 0 }), 1.14);
  close(tuningCoefficient({ power: 5, handling: 5 }), 1.105);
  close(tuningCoefficient({ power: 15, handling: 10 }), 1.27);
  const full = { power: 17, handling: 17 };
  close(tuningCoefficient(full), tuningCoefficient({ power: 24, handling: 10 }));
  assert.deepEqual(tuningHandicap(full, full), [1, 1]);
  const [player, rival] = tuningHandicap(stock, full);
  close(player, 1.32 / 1.16);
  close(rival, 1 / 1.16);
});

test('roster (R213, R218): the owner\'s characters from rookies to S, two masked drivers and their leader hidden until earned', () => {
  // R339: six regulars left the game for good (MERCANT MAN II, GAMER GT123, RYU DRAGON, RYAN MARTINEZ, ROYAL CLOWN,
  // AGENT NITRO II). R340: twenty-two more from the owner's second batch; the five schoolkids are rookies (D). R343:
  // BACKFIRE left too.
  const medianTopSpeed = (level: typeof RIVALS[number]['level']) => {
    const speeds = RIVALS.filter(driver => driver.level === level).map(driver => rivalCar(driver).maxSpeed).sort((a, b) => a - b);
    return (speeds[Math.floor((speeds.length - 1) / 2)] + speeds[Math.floor(speeds.length / 2)]) / 2;
  };
  const levelSpeeds = (['D', 'C', 'B', 'A', 'S'] as const).map(medianTopSpeed);
  assert.ok(levelSpeeds.every((speed, i) => i === 0 || speed > levelSpeeds[i - 1]), 'progressively faster rival garages');
  assert.equal(RIVALS.length, 38);
  assert.equal(new Set(ALL_RIVALS.map(r => r.id)).size, 41);
  for (const gone of REMOVED_RIVALS) assert.ok(!ALL_RIVALS.some(r => r.id === gone), `${gone} is gone`);
  const counts = Object.fromEntries((['D', 'C', 'B', 'A', 'S'] as const).map(level => [level, RIVALS.filter(r => r.level === level).length]));
  assert.deepEqual(counts, { D: 8, C: 7, B: 8, A: 8, S: 7 });
  for (const id of ['monster-mochi', 'straight-a', 'golden-hour', 'kid-scratch', 'bancho-blaze']) assert.equal(rivalById(id).level, 'D', `${id}: a schoolkid is a rookie`);
  assert.equal(BOSS.level, 'X');
  assert.ok(MASKED.every(r => r.level === 'X'));
  for (const rival of ALL_RIVALS) {
    assert.ok(CARS.some(c => c.id === rival.carId), `${rival.id} drives a car of the garage`);
    assert.ok(rival.drift >= 0 && rival.drift <= 1 && rival.aggression >= 0 && rival.aggression <= 1);
    assert.match(rivalPaint(rival), /^#[0-9a-f]{6}$/i);
    assert.ok(rivalSp(rival) >= 70 && rivalSp(rival) <= 150);
    for (const trait of Object.values(rival.temper)) assert.ok(trait >= 0 && trait <= 1, `${rival.id} temper`);
  }
  // Pairings kept out of the roster: no black 930, no orange Supra, no white FC for AKIRA, no dark-blue S30; and (R217)
  // each rival a car of its own, except the two AE86s (Taichi in gunmetal, R223; MAFUNI in white by the owner's request,
  // R245/R247). Only MAFUNI's AE86 is white.
  for (const rival of ALL_RIVALS) if (rival.carId === 'toyota-ae86' && rival.id !== 'mafuni') assert.ok(!['#eceef1', '#f2f2ec', '#f3f3ef'].includes(rivalPaint(rival).toLowerCase()), rival.id);
  assert.ok(!(rivalById('akira-akimoto').carId === 'mazda-rx7-fc' && rivalPaint(rivalById('akira-akimoto')) === '#eceef1'));
  for (const rival of ALL_RIVALS) {
    if (rival.carId === 'porsche-930') assert.notEqual(rivalPaint(rival), '#1e1e21');
    if (rival.carId === 'toyota-supra') assert.notEqual(rivalPaint(rival), '#f07c1a');
    if (rival.carId === 'nissan-fairlady-240z') assert.notEqual(rivalPaint(rival), '#1d3f8c');
    assert.ok(!rival.carId.startsWith('police-'), `${rival.id}: no police car`);
  }
  const others = ALL_RIVALS.filter(r => r.carId !== 'toyota-ae86');
  assert.equal(new Set(others.map(r => r.carId)).size, others.length, 'one car per rival (besides the two AE86s)');
  assert.equal(ALL_RIVALS.length - others.length, 2);
  const regulars = new Set(RIVALS.map(r => r.id));
  assert.equal(selectableRivals(new Set()).length, 38);
  assert.equal(selectableRivals(new Set(RIVALS.slice(1).map(r => r.id))).length, 38);
  assert.deepEqual(selectableRivals(regulars).slice(-2), [...MASKED]);
  assert.equal(selectableRivals(new Set([...regulars, MASKED[0].id])).length, 40);
  assert.equal(selectableRivals(new Set([...regulars, ...MASKED.map(r => r.id)])).at(-1), BOSS);
  assert.equal(unlockedBy(new Set(RIVALS.slice(1).map(r => r.id)), regulars), 'masked');
  assert.equal(unlockedBy(new Set([...regulars, MASKED[0].id]), new Set([...regulars, ...MASKED.map(r => r.id)])), 'boss');
  assert.equal(unlockedBy(new Set(), new Set([RIVALS[0].id])), null);
  assert.equal(rivalById('nobody'), RIVALS[0]);
  // The first roster's saves carry over to who took each place.
  assert.equal(rivalById('domenica').id, 'mercant-man');
  assert.equal(migrateRivalId('last-light'), BOSS.id);
  assert.equal(migrateRivalId('mafuni'), 'mafuni');
  // R339: a save naming a removed rival (or an old id that pointed at one) falls back, and its WIN stamp is dropped.
  for (const gone of [...REMOVED_RIVALS, 'silver-needle', 'red-horizon']) {
    assert.equal(rivalById(gone), RIVALS[0], gone);
    assert.equal(isRival(gone), false, gone);
  }
  assert.equal(isRival('domenica'), true);
});

test('contact blame: the car that swerves or runs into the other takes it', () => {
  // Heading 0: forward is +z, right is −x.
  const side = contactBlame({ vx: -3, vz: 30, distance: 100, steer: 0.5 }, { vx: 0, vz: 30, distance: 100, steer: 0 }, -1, 0, 0);
  assert.ok(side.blame[0] > 0.9, `the swerving car (${side.blame[0].toFixed(2)})`);
  assert.ok(Math.abs(side.blame[0] + side.blame[1] - 1) < 1e-12);
  const rear = contactBlame({ vx: 0, vz: 40, distance: 100, steer: 0 }, { vx: 0, vz: 30, distance: 104, steer: 0 }, 0, 1, 0);
  assert.ok(rear.blame[0] > 0.9, 'the car behind');
  assert.ok(Math.abs(rear.closing - 10) < 1e-9);
  assert.ok(Math.abs(rear.severity - (0.25 + 10 / 12)) < 1e-9);
  const brush = contactBlame({ vx: 0, vz: 30, distance: 100, steer: 0 }, { vx: 0, vz: 30, distance: 100, steer: 0 }, -1, 0, 0);
  assert.equal(brush.severity, 0.25);
  assert.ok(Math.abs(brush.blame[0] - 0.5) < 1e-12, 'nobody did anything: shared');
});

test('rival engine mix: louder near and ahead, panned to its side, muffled far, silent past range, a small Doppler', () => {
  const near = rivalMix(5, 2, 0);
  const far = rivalMix(200, 0, 0);
  assert.ok(near.gain > far.gain);
  assert.ok(rivalMix(10, 0, 0).gain > rivalMix(-10, 0, 0).gain, 'ahead is a little louder');
  assert.ok(near.pan > 0 && rivalMix(5, -2, 0).pan < 0);
  assert.ok(Math.abs(rivalMix(0, 100, 0).pan) <= RIVAL_MIX.maxPan);
  assert.ok(near.lowpass > far.lowpass && far.lowpass >= RIVAL_MIX.lowpassMin);
  assert.equal(rivalMix(RIVAL_MIX.silentBeyond + 10, 0, 0).gain, 0);
  assert.ok(rivalMix(20, 0, 30).doppler > 1 && rivalMix(20, 0, -30).doppler < 1);
  assert.ok(rivalMix(20, 0, 300).doppler <= RIVAL_MIX.dopplerMax && rivalMix(20, 0, -300).doppler >= RIVAL_MIX.dopplerMin);
});

test('rival accent: a paint too dark to read on the HUD becomes the duel green', () => {
  assert.equal(rivalAccent(rivalById('agent-nitro')), RIVAL_GREEN);
  assert.equal(rivalAccent(rivalById('trouble-double')), rivalPaint(rivalById('trouble-double')));
  for (const rival of ALL_RIVALS) assert.match(rivalAccent(rival), /^#[0-9a-f]{6}$/i);
});

// ---------- R212: grid start, the rival's arrival, its launch ----------
import { gridLanes } from '../src/battle/session.ts';
import { ARRIVAL, ARRIVAL_FROM, ARRIVAL_STOP, LAUNCH_SPREAD, arrivalPose, launchSpread, rivalLaunchPedal, rivalLaunchShare } from '../src/battle/arrival.ts';
import { LAUNCH, createGame, launchGrade, revInPlace } from '../src/game.ts';
import { START_LIGHTS } from '../src/ui/startLights.ts';

test('grid slots: two neighbouring lanes of our way, nearest the middle; the player in a lane of our way', () => {
  const coast = [-6.15, -2.05, 2.05, 6.15];
  // The player on the right, the rival on its left (seen clear of the gauges at the bottom right).
  assert.deepEqual(gridLanes(coast, []), { player: 2.05, rival: -2.05 });
  // Oncoming on the left: both cars on the right half, still side by side.
  assert.deepEqual(gridLanes(coast, [-6.15, -2.05]), { player: 6.15, rival: 2.05 });
  // A two-lane touge with one oncoming lane: the player keeps to its own lane, the rival lines up across.
  assert.deepEqual(gridLanes([-2.7, 2.7], [-2.7]), { player: 2.7, rival: -2.7 });
  assert.deepEqual(gridLanes([2.7, -2.7], [2.7]), { player: -2.7, rival: 2.7 });
  // A one-lane road: side by side across it.
  assert.deepEqual(gridLanes([0], []), { player: 1.4, rival: -1.4 });
});

test('the arrival: up from behind flat out, a sliding stop exactly in its slot at the line, then still', () => {
  const line = 500;
  const lane = 2.05;
  const first = arrivalPose(0, line, lane, 1);
  assert.ok(Math.abs(first.distance - (line - ARRIVAL_FROM)) < 1e-9);
  assert.ok(ARRIVAL_FROM > 80 && ARRIVAL_FROM < 140, `shows up ${ARRIVAL_FROM.toFixed(0)} m behind`);
  assert.equal(first.speed, ARRIVAL.speed);
  assert.equal(first.shot, 'approach');
  assert.ok(first.lateral < lane, 'comes up on the inside of its slot');
  let previous = first.distance;
  let maxSlide = 0;
  let drifted = false;
  for (let t = 0; t <= ARRIVAL.length; t += 1 / 120) {
    const pose = arrivalPose(t, line, lane, 1);
    assert.ok(pose.distance >= previous - 1e-9 && pose.distance <= line + 1e-9, 'never backs up nor passes the line');
    previous = pose.distance;
    maxSlide = Math.max(maxSlide, Math.abs(pose.yawOffset));
    drifted ||= pose.drifting;
    assert.ok(pose.revs >= 0 && pose.revs <= 1);
    assert.ok(Math.abs(pose.lateral - lane) < 1.2, 'stays near its own lane');
  }
  assert.ok(drifted && maxSlide > 0.4 && maxSlide < 0.7, `slides (${maxSlide.toFixed(2)} rad)`);
  assert.equal(arrivalPose(ARRIVAL.cruise + 0.5, line, lane, 1).shot, 'slide');
  for (const t of [ARRIVAL_STOP, ARRIVAL.flashAt, ARRIVAL.length]) {
    const still = arrivalPose(t, line, lane, 1);
    assert.ok(Math.abs(still.distance - line) < 1e-6 && Math.abs(still.lateral - lane) < 1e-6 && Math.abs(still.yawOffset) < 1e-6);
    assert.equal(still.speed, 0);
    assert.ok(still.stopped && still.shot === 'stop' && !still.drifting && still.brake === 0);
  }
  // The angry blips after the stop.
  assert.ok(arrivalPose(ARRIVAL.blips[0] + 0.12, line, lane, 1).revs > 0.6);
  // Mirrored on the other side.
  const left = arrivalPose(2, line, -2.05, -1);
  const right = arrivalPose(2, line, 2.05, 1);
  assert.ok(Math.abs(left.lateral + right.lateral) < 1e-9 && Math.abs(left.yawOffset + right.yawOffset) < 1e-9);
  // The card shows once it has stopped; the scene is skippable before that.
  assert.ok(ARRIVAL.cardAt >= ARRIVAL_STOP && ARRIVAL.cardAt < ARRIVAL.length && ARRIVAL.skipAfter < ARRIVAL.cruise);
});

test('difficulty (R218): every kind, from the rookie to the boss, in smooth steps; each level mixes kinds of driving', () => {
  // Ratings rise along the roster (the RIVAL SELECT's order), each inside its level's band, no big jumps.
  const all = [...RIVALS, ...MASKED, BOSS];
  for (let i = 0; i < all.length; i++) {
    const rival = all[i];
    const [lo, hi] = LEVEL_BANDS[rival.level];
    assert.ok(rival.rating >= lo && rival.rating <= hi, `${rival.id} ${rival.rating} in ${rival.level}`);
    if (i) {
      assert.ok(rival.rating > all[i - 1].rating, `${rival.id} harder than ${all[i - 1].id}`);
      // R340: the second batch closed the steps R339 left (11 → 24, 24 → 37, 57 → 65): none wider than 4 points now.
      assert.ok(rival.rating - all[i - 1].rating <= 4, `no big jump before ${rival.id}`);
    }
  }
  assert.ok(RIVALS[0].rating <= 5 && BOSS.rating === 100);
  assert.deepEqual([...new Set(all.map(r => r.level))], [...RIVAL_LEVELS]);
  // Every kind of rival shows up, and every regular level has at least four kinds.
  assert.deepEqual(new Set(all.map(r => r.style)), new Set(RIVAL_STYLES));
  // R340: every regular level mixes at least six of the seven kinds (D, B and S all seven; C six since R343 took its
  // slipstream hunter, BACKFIRE).
  const kinds = Object.fromEntries((['D', 'C', 'B', 'A', 'S'] as const).map(level => [level, new Set(RIVALS.filter(r => r.level === level).map(r => r.style)).size]));
  assert.deepEqual(kinds, { D: 7, C: 6, B: 7, A: 6, S: 7 });
  // A kind matches its numbers: drifters drift, grip drivers mostly don't, door-shutters defend hard.
  for (const rival of all) {
    if (rival.style === 'drift') assert.ok(rival.drift >= 0.8, rival.id);
    if (rival.style === 'grip') assert.ok(rival.drift <= 0.4, rival.id);
    if (rival.style === 'block') assert.ok(rival.aggression >= 0.8, rival.id);
  }
  // The skill follows the rating: a harder rival reacts faster and errs less (style aside), stars and SP climb.
  const plain = (rating: number) => rivalSkill({ rating, style: 'drift' });
  for (let r = 5; r <= 100; r += 5) {
    const [a, b] = [plain(r - 5), plain(r)];
    assert.ok(b.reaction <= a.reaction && b.mistakesPerKm <= a.mistakesPerKm && b.cornerMargin >= a.cornerMargin);
  }
  assert.ok(rivalSkill(RIVALS[0]).mistakesPerKm > 3 * rivalSkill(RIVALS[RIVALS.length - 1]).mistakesPerKm);
  assert.ok(rivalSkill(BOSS).cornerMargin < 1 && rivalSkill(BOSS).mistakesPerKm > 0, 'never perfect');
  assert.ok(rivalSp(RIVALS[0]) < rivalSp(rivalById('paty-swan')) && rivalSp(rivalById('paty-swan')) < rivalSp(BOSS));
  // The kinds bend it: wild errs more and pushes harder, clean barely errs, slipstream hunters pull harder.
  const at = 50;
  assert.ok(rivalSkill({ rating: at, style: 'wild' }).mistakesPerKm > rivalSkill({ rating: at, style: 'grip' }).mistakesPerKm);
  assert.ok(rivalSkill({ rating: at, style: 'clean' }).mistakesPerKm < 0.5 * rivalSkill({ rating: at, style: 'grip' }).mistakesPerKm);
  assert.ok(rivalSkill({ rating: at, style: 'wild' }).cornerMargin > rivalSkill({ rating: at, style: 'clean' }).cornerMargin);
  assert.ok(rivalSkill({ rating: at, style: 'slip' }).draftPull > 1 && rivalSkill({ rating: at, style: 'drift' }).draftPull === 1);
});

test('the rival launch: a better rival nails the PERFECT slot more often', () => {
  let seed = 12345;
  const random = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed + 0.5) / 4294967296; };
  const rate = (level: keyof typeof LAUNCH_SPREAD) => {
    let perfect = 0;
    for (let i = 0; i < 4000; i++) {
      const share = rivalLaunchShare(level, random(), random());
      assert.ok(share >= 0.3 && share <= 0.99);
      if (share >= LAUNCH.perfect[0] && share <= LAUNCH.perfect[1]) perfect++;
    }
    return perfect / 4000;
  };
  const rates = (['D', 'C', 'B', 'A', 'S', 'X'] as const).map(rate);
  for (let i = 1; i < rates.length; i++) assert.ok(rates[i] > rates[i - 1], rates.map(r => r.toFixed(2)).join(' '));
  assert.ok(rates[1] > 0.12 && rates[1] < 0.32, `C ${rates[1]}`);
  assert.ok(rates[4] > 0.4 && rates[4] < 0.62, `S ${rates[4]}`);
  // A starter (R218) is far surer than its rating alone.
  const starter = rivalById('racer-v');
  assert.equal(starter.style, 'launch');
  assert.ok(launchSpread(starter) < 0.6 * launchSpread({ rating: starter.rating, style: 'grip' }));
});

test('the rival pedal at the lights holds the revs it picked for the green', () => {
  for (const share of [0.5, 0.655, 0.8]) {
    const state = createGame('f40', 'manual');
    state.rpm = LAUNCH.idle;
    let blipped = 0;
    for (let t = 0; t < START_LIGHTS.green; t += 1 / 60) {
      revInPlace(state, rivalLaunchPedal(t, START_LIGHTS.yellow, share, state.car.redline), 1 / 60);
      if (t < START_LIGHTS.yellow) blipped = Math.max(blipped, state.rpm);
    }
    assert.ok(blipped > 0.6 * state.car.redline, 'blips under the red');
    assert.ok(Math.abs(state.rpm / state.car.redline - share) < 0.01, `${share}: ${(state.rpm / state.car.redline).toFixed(3)}`);
    assert.equal(launchGrade(state.car, state.rpm), launchGrade(state.car, share * state.car.redline));
  }
});
