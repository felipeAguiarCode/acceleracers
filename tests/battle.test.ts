import assert from 'node:assert/strict';
import test from 'node:test';
import { CARS, type GameEvent } from '../src/game.ts';
import { BATTLE, battleLength, createBattle, hitCost, spDrain, spShare, stepBattle, tugOfWar, type BattleCar, type BattleEvent, type BattleState } from '../src/battle/rules.ts';
import { createRubberBand, limitBoostAfterImpact, stepRubberBand, type BandInput } from '../src/battle/rubberBand.ts';
import { DEFAULT_HANDICAP, HANDICAP_SLIDERS, parseHandicap, setHandicapSlider } from '../src/battle/handicap.ts';
import { duelCar, duelRivalCar } from '../src/battle/match.ts';
import { ALL_RIVALS, BOSS, LEVEL_BANDS, MASKED, RIVALS, RIVAL_GREEN, RIVAL_LEVELS, RIVAL_STYLES, REMOVED_RIVALS, isRival, migrateRivalId, rivalAccent, rivalById, rivalCar, rivalPaint } from '../src/battle/rivals.ts';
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
  finish: 5000, rivalRating: 50, policy: 'battle', active: true, ...patch,
});
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

function settled(input: BandInput) {
  const band = createRubberBand();
  for (let i = 0; i < 800; i++) stepRubberBand(band, input, 0.1);
  return band;
}

test('handicap controls affect the current duel, and saved threshold pairs stay valid', () => {
  const tuning = { ...DEFAULT_HANDICAP };
  const input = bandInput(-500, { tuning });
  const band = settled(input);
  close(band.player.accel, 1.12);
  const power = HANDICAP_SLIDERS.find(field => field.key === 'playerScale')!;
  setHandicapSlider(tuning, power, 200);
  stepRubberBand(band, input, .1);
  close(band.player.accel, 1.24);
  close(band.rival.accel, 1);

  const restored = parseHandicap(JSON.stringify({ ...tuning, engageM: 240, releaseM: 210, approachS: 44, lockS: 24 }));
  assert.deepEqual([restored.playerScale, restored.engageM, restored.releaseM, restored.approachS, restored.lockS], [2, 240, 210, 44, 24]);
  const release = HANDICAP_SLIDERS.find(field => field.key === 'releaseM')!;
  setHandicapSlider(restored, release, 275);
  assert.equal(restored.releaseM, 239);
  assert.deepEqual(parseHandicap('invalid'), DEFAULT_HANDICAP);
});

test('catch-up has a neutral zone, a hysteresis latch and fixed caps by rival skill', () => {
  for (const gap of [0, 29, 40, 49]) assert.equal(settled(bandInput(gap)).rival.accel, 1);
  const ramp = settled(bandInput(250));
  assert.ok(ramp.rival.accel > 1 && ramp.rival.accel < 1.12);
  assert.equal(ramp.player.accel, 1);
  assert.ok(ramp.rival.top > 1 && ramp.rival.top < 1.03);

  for (const [rating, playerCap, rivalCap] of [[0, .25, .05], [25, .2, .08], [50, .12, .12], [75, .08, .15], [100, .05, .20]]) {
    const trailing = settled(bandInput(500, { rivalRating: rating }));
    const leading = settled(bandInput(-500, { rivalRating: rating }));
    close(trailing.rival.accel, 1 + rivalCap);
    close(leading.player.accel, 1 + playerCap);
    close(trailing.rival.top, 1.03);
    assert.equal(trailing.player.top, 1);
  }
  stepRubberBand(ramp, bandInput(45), .1);
  assert.ok(ramp.rival.engaged && ramp.rival.target > 0);
  stepRubberBand(ramp, bandInput(30), .1);
  assert.ok(!ramp.rival.engaged && ramp.rival.target === 0 && ramp.rival.accel > 1);
  stepRubberBand(ramp, bandInput(45), .1);
  assert.equal(ramp.rival.target, 0);
});

test('catch-up starts neutral and smooths independently of the simulation tick', () => {
  const input = bandInput(600);
  const band = createRubberBand();
  for (let i = 0; i < 12; i++) stepRubberBand(band, input, 0.25);
  assert.equal(band.elapsed, 3);
  assert.equal(band.rival.accel, 1);
  for (const dt of [0.01, 0.1, 0.2]) {
    const state = { ...createRubberBand(), elapsed: 7 };
    for (let i = 0; i < Math.round(2 / dt); i++) stepRubberBand(state, input, dt);
    close(state.rival.intensity, 1 - Math.exp(-2 / 1.5));
  }
});

test('catch-up power fades while the trailing driver brakes and builds again under throttle', () => {
  for (const trailing of ['player', 'rival'] as const) {
    const input = bandInput(trailing === 'player' ? -750 : 750);
    const band = settled(input);
    const max = band[trailing].accel;
    const braking = { ...input, [trailing]: { ...input[trailing], requestingPower: false } };
    for (let i = 0; i < 80; i++) stepRubberBand(band, braking, 0.1);
    assert.equal(band[trailing].target, 0);
    assert.equal(band[trailing].accel, 1);
    assert.equal(band[trailing].top, 1);
    stepRubberBand(band, input, 0.1);
    assert.ok(band[trailing].accel > 1 && band[trailing].accel < 1 + (max - 1) / 4);
    for (let i = 0; i < 240; i++) stepRubberBand(band, input, 0.1);
    assert.ok(band[trailing].accel > max - 0.001);
  }
});

test('a lead over 600 m recruits extra rival acceleration and top speed that taper as the gap closes', () => {
  const normal = settled(bandInput(600));
  const long = settled(bandInput(750));
  assert.ok(long.rival.accel > normal.rival.accel + 0.13);
  assert.ok(long.rival.top > normal.rival.top + 0.07);
  assert.equal(settled(bandInput(-750)).player.top, normal.rival.top);

  for (let i = 0; i < 90; i++) stepRubberBand(long, bandInput(460), 0.1);
  assert.ok(long.rivalPursuit && long.rival.comeback > 0 && long.rival.comeback < 0.6);
  stepRubberBand(long, bandInput(340), 0.1);
  assert.equal(long.rivalPursuit, false);
  assert.equal(long.rival.comeback, 0);

  const damaged = settled(bandInput(750));
  limitBoostAfterImpact(damaged.rival, 1.2, false);
  stepRubberBand(damaged, bandInput(750), STEP);
  assert.equal(damaged.rival.top, 1);
  assert.equal(damaged.rival.accel, 1);
  stepRubberBand(damaged, bandInput(750, { finish: 1250 }), STEP);
  assert.equal(damaged.rival.comeback, 0);
  assert.equal(damaged.rivalPursuit, false);
});

test('closing speed softens catch-up, then the approach fades assistance and locks both cars', () => {
  const input = bandInput(250);
  const approaching = { ...input, rival: { ...input.rival, speedMps: 56 } };
  const normal = settled(input);
  const closing = settled(approaching);
  close(closing.rival.target, .75 * normal.rival.target);
  const final = settled({ ...input, finish: 1625 });
  close(final.finishSeconds, 12.5);
  close(final.finalScale, .5);
  close(final.rival.accel - 1, .5 * (normal.rival.accel - 1));
  stepRubberBand(final, { ...input, finish: 1250 }, .1);
  assert.equal(final.finalScale, 0);
  assert.equal(final.rival.reason, 'final-lock');
  assert.equal(final.rival.accel, 1);
  assert.equal(final.rival.top, 1);
  stepRubberBand(final, { ...input, finish: 5000 }, .1);
  assert.equal(final.finalScale, 0, 'slowing down or losing the lead cannot re-open the final lock');
});

test('passing cancels assistance to the new leader, with immediate reset for OFF or invalid snapshots', () => {
  const input = bandInput(600);
  const band = settled(input);
  const swapped = { ...input, player: input.rival, rival: input.player };
  stepRubberBand(band, swapped, .1);
  assert.equal(band.rival.accel, 1);
  assert.equal(band.rival.top, 1);
  assert.equal(band.rival.intensity, 0);
  assert.ok(band.player.accel > 1);
  for (const invalid of [
    { ...input, policy: 'off' as const }, { ...input, active: false }, { ...input, finish: 1000 },
    { ...input, lapLength: 600 }, { ...input, player: { ...input.player, speedMps: NaN } },
  ]) {
    const state = settled(input);
    stepRubberBand(state, invalid, STEP);
    assert.equal(state.rival.accel, 1);
    assert.equal(state.rival.top, 1);
    assert.equal(state.player.accel, 1);
    assert.equal(state.rival.intensity, 0);
  }
  for (const dt of [-1, 0.3, Infinity]) {
    const state = settled(input);
    stepRubberBand(state, input, dt);
    assert.equal(state.rival.accel, 1);
  }
});

test('the same impact thresholds and gradual recovery apply to either driver', () => {
  for (const [gap, car] of [[600, 'rival'], [-600, 'player']] as const) {
    const input = bandInput(gap);
    const band = settled(input);
    const full = band[car].accel;
    for (const [severity, scrape, expected] of [[.3, true, 1], [.4, false, .8], [.6, false, .6], [.9, false, .25], [1.2, false, 0]] as const) {
      const sample = settled(input);
      limitBoostAfterImpact(sample[car], severity, scrape);
      stepRubberBand(sample, input, STEP);
      close(sample[car].availability, expected);
      close(sample[car].accel, 1 + (full - 1) * expected);
    }
    stepRubberBand(band, { ...input, [car]: { ...input[car], recovering: true } }, STEP);
    assert.equal(band[car].accel, 1);
    assert.equal(band[car].intensity, 0);
    for (let i = 0; i < 8; i++) stepRubberBand(band, input, .1);
    assert.ok(band[car].accel > 1 && band[car].accel < full);
    for (let i = 0; i < 100; i++) stepRubberBand(band, input, .1);
    assert.ok(band[car].accel > full - .001);
  }
});

test('fixed duel profiles compress the garage while retaining models and gearing', () => {
  const tops = CARS.map(car => duelCar(car).maxSpeed);
  assert.equal(Math.min(...tops), 310);
  assert.equal(Math.max(...tops), 324);
  for (const car of CARS) {
    const balanced = duelCar(car);
    assert.equal(balanced.id, car.id);
    assert.equal(balanced.gears, car.gears);
    assert.equal(balanced.shiftRpm, car.shiftRpm);
    balanced.shiftSpeeds.forEach((speed, i) => close(speed, car.shiftSpeeds[i] * balanced.maxSpeed / car.maxSpeed));
  }
  const supra = duelCar(CARS.find(c => c.id === 'toyota-supra')!);
  const mazda = duelCar(CARS.find(c => c.id === 'mazda-rx7-fd')!);
  assert.ok(supra.maxSpeed > mazda.maxSpeed);
});

test('duel matching changes the powertrain of only a lower-powered rival', () => {
  const player = duelCar(CARS.find(car => car.id === 'toyota-supra')!);
  const rival = CARS.find(car => car.id === 'mazda-rx7-fd')!;
  const balanced = duelRivalCar(rival, player);
  assert.ok(rival.powerPs < player.powerPs);
  assert.equal(balanced.maxSpeed, player.maxSpeed);
  assert.equal(balanced.acceleration, player.acceleration);
  assert.equal(balanced.powerPs, rival.powerPs);
  assert.equal(balanced.id, rival.id);
  assert.equal(balanced.gears, rival.gears);
  balanced.shiftSpeeds.forEach((speed, i) => close(speed, rival.shiftSpeeds[i] * player.maxSpeed / rival.maxSpeed));
  for (const powerPs of [player.powerPs, player.powerPs + 1]) {
    const other = { ...rival, powerPs };
    assert.deepEqual(duelRivalCar(other, player), duelCar(other));
  }
});

test('roster (R213, R218): the owner\'s characters from rookies to S, two masked drivers and their leader in the same roster', () => {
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
  assert.deepEqual(ALL_RIVALS.slice(-3), [...MASKED, BOSS]);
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
  // The skill follows the fixed rating, with personality applied separately.
  const plain = (rating: number) => rivalSkill({ rating, style: 'drift' });
  for (let r = 5; r <= 100; r += 5) {
    const [a, b] = [plain(r - 5), plain(r)];
    assert.ok(b.reaction <= a.reaction && b.mistakesPerKm <= a.mistakesPerKm && b.cornerMargin >= a.cornerMargin);
  }
  assert.ok(rivalSkill(RIVALS[0]).mistakesPerKm > 3 * rivalSkill(RIVALS[RIVALS.length - 1]).mistakesPerKm);
  assert.ok(rivalSkill(BOSS).cornerMargin < 1 && rivalSkill(BOSS).mistakesPerKm > 0, 'never perfect');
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
