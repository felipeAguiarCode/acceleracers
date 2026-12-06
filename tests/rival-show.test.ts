import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createGame, getRpm, type GameInput, type GameState } from '../src/game.ts';
import { createTrack } from '../src/track.ts';
import { createTraffic, LANES, type TrafficState } from '../src/traffic.ts';
import { initPhysics } from '../src/physics/rapier.ts';
import { createDuelModel } from '../src/physics/vehicle.ts';
import { getHandling } from '../src/physics/handling.ts';
import { widthScale } from '../src/twoWheel.ts';
import { ALL_RIVALS, rivalById, rivalCar } from '../src/battle/rivals.ts';
import { aiStep, createDriver } from '../src/ai/driver.ts';
import { SHOW, SHOW_OFF, nextAct, showOffProfile, showOffWanted } from '../src/ai/showOff.ts';
import { BOX_VFX, CUE_FX, CUE_VFX, MOOD, createMood, stepMood, type MoodEvent, type MoodInput, type MoodState, type MoodView } from '../src/battle/mood.ts';
import { INTRO_SMS, introSeconds } from '../src/battle/talk.ts';

const root = resolve(import.meta.dirname, '..');
const read = (...path: string[]) => readFileSync(resolve(root, ...path), 'utf8');

// ---------- R237: every rival's own show ----------

test('show-off profiles (R237): every rival has its lead and its act; the cocky start sooner, the cool later, some never', () => {
  const leads: number[] = [];
  for (const rival of ALL_RIVALS) {
    assert.ok(SHOW_OFF[rival.id], `${rival.id} has its own entry`);
    const { lead, act } = showOffProfile(rival);
    assert.ok(['drift', 'wheels', 'mixed'].includes(act), rival.id);
    if (lead !== null) {
      assert.ok(lead >= 60 && lead <= 400, `${rival.id}: ${lead} m`);
      leads.push(lead);
    }
  }
  assert.ok(new Set(leads).size >= 12, 'many different leads');
  assert.ok(ALL_RIVALS.filter(rival => showOffProfile(rival).lead === null).length >= 2, 'a couple of cold ones never show off');
  for (const act of ['drift', 'wheels', 'mixed'] as const) assert.ok(ALL_RIVALS.filter(rival => showOffProfile(rival).act === act).length >= 3, act);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const cocky = ALL_RIVALS.filter(r => r.temper.cocky >= 0.8).map(r => showOffProfile(r).lead ?? 999);
  const cool = ALL_RIVALS.filter(r => r.temper.cool >= 0.8).map(r => showOffProfile(r).lead ?? 999);
  assert.ok(mean(cocky) < 100 && mean(cool) > 250, `cocky ${mean(cocky)} m, cool ${mean(cool)} m`);
  assert.equal(showOffProfile(rivalById('baddie-annie')).lead, 60);
  assert.equal(showOffProfile(rivalById('agent-wheel')).lead, null);
  // An unknown sheet still gets a show from its temper.
  const guest = showOffProfile({ id: 'guest', drift: 0.8, temper: { cocky: 1, fuse: 0.5, nerves: 0.2, cool: 0.2, playful: 1 } });
  assert.ok(guest.lead !== null && guest.lead <= 100 && guest.act === 'drift');
});

test('show-off (R236): past its lead on an open road, kept down to 70% of it, never near the end, hurt or slow', () => {
  const ok = { gap: 100, remain: 3000, kmh: 180, ok: true };
  assert.equal(showOffWanted({ on: false }, 90, ok), true);
  assert.equal(showOffWanted({ on: false }, 120, ok), false, 'not far enough ahead');
  assert.equal(showOffWanted({ on: true }, 120, ok), true, 'once on, it holds down to 70% of the lead');
  assert.equal(showOffWanted({ on: true }, 120, { ...ok, gap: 80 }), false);
  assert.equal(showOffWanted({ on: true }, 60, { ...ok, gap: 44 }), false, 'never with the player right there');
  assert.equal(showOffWanted({ on: false }, 90, { ...ok, remain: SHOW.finalMeters - 1 }), false, 'not near the end');
  assert.equal(showOffWanted({ on: false }, 90, { ...ok, kmh: 80 }), false);
  assert.equal(showOffWanted({ on: false }, 90, { ...ok, ok: false }), false, 'traffic near, hurt, erring or dodging');
  assert.equal(showOffWanted({ on: false }, null, { ...ok, gap: 999 }), false, 'the cold ones never');
  assert.deepEqual([0, 1, 2, 3].map(n => nextAct('mixed', n)), ['snake', 'wheels', 'snake', 'wheels']);
  assert.equal(nextAct('drift', 5), 'snake');
  assert.equal(nextAct('wheels', 0), 'wheels');
});

// ---------- R236 on the Rapier model: the acts themselves ----------

const R = await initPhysics();
const STEP = 1 / 120;
const STRAIGHT = createTrack({ heading: () => 0, elevation: () => 0, start: -400, end: 8000 });
const model = createDuelModel(R, STRAIGHT);
const BRAKE: GameInput = { throttle: 0, brake: 1, steer: 0, handbrake: false };

function placed(cars: { distance: number; lateral: number; speed: number }[]): TrafficState {
  const traffic = createTraffic(3, cars.length);
  traffic.cars.forEach((car, i) => {
    const spec = cars[i];
    Object.assign(car, { distance: spec.distance, previousDistance: spec.distance, lateral: spec.lateral, speed: spec.speed, direction: 1, lane: Math.max(0, LANES.indexOf(spec.lateral)), previousDelta: 0, passed: false });
  });
  return traffic;
}

/** A rival far ahead of a player parked `lead` metres back, on an open straight (or with `traffic`). */
function showRun(id: string, lead: number, seconds: number, options: { traffic?: TrafficState; remain?: number } = {}) {
  const profile = rivalById(id);
  const state: GameState = createGame(profile.carId, 'auto', 1, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
  Object.assign(state, { speed: 210, gear: 5, distance: 300, lateral: 2.05 });
  state.rpm = getRpm(state);
  const player = createGame('458', 'auto', 2, 0, undefined, false, { rules: 'battle' });
  Object.assign(player, { speed: 0, distance: 300 - lead, lateral: -6.15 });
  const traffic = options.traffic ?? createTraffic(1, 0);
  model.reset([state, player], traffic);
  const driver = createDriver(profile, 9);
  const hits = { traffic: 0, wall: 0, respawn: 0 };
  let lean = 0;
  let maxLateral = 0;
  let multiplier = 1;
  let showTime = 0;
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const input = aiStep(driver, {
      self: state, other: player, traffic: traffic.cars, track: STRAIGHT, handling: getHandling(state.car.id), mode: 'duel', duelMeters: 1500,
      remain: options.remain ?? 5000,
    }, STEP).input;
    const out = model.step([state, player], traffic, [input, BRAKE], STEP);
    for (const event of out.events[0]) {
      if (event.type === 'collision' && (event.kind === 'traffic' || event.kind === 'wall')) hits[event.kind] += 1;
      if (event.type === 'respawn') hits.respawn += 1;
    }
    lean = Math.max(lean, 1 - widthScale(state.twoWheel));
    maxLateral = Math.max(maxLateral, Math.abs(state.lateral));
    multiplier = Math.max(multiplier, state.multiplier);
    if (driver.show.on) showTime += STEP;
  }
  return { state, driver, hits, lean, maxLateral, multiplier, showTime };
}

test('showing off on the straight (R236): the drifters snake from side to side, clean, and pay time for it', () => {
  const run = showRun('miss-brah', 400, 12);
  assert.ok(run.showTime > 6, `in the mood most of the run (${run.showTime.toFixed(1)} s)`);
  assert.ok(run.driver.stats.snakes >= 1, `snakes ${run.driver.stats.snakes}`);
  assert.ok(run.driver.stats.transfers >= 2, `flicked side to side (${run.driver.stats.transfers} transfers)`);
  assert.ok(run.multiplier >= 2, `a real drift chain (×${run.multiplier})`);
  assert.deepEqual(run.hits, { traffic: 0, wall: 0, respawn: 0 }, 'clean');
  assert.ok(run.maxLateral < 7, `on the road (${run.maxLateral.toFixed(2)} m)`);
  // A rival that never shows off, alone on the same road, gets further: the show costs time.
  const plain = showRun('agent-wheel', 400, 12);
  assert.equal(plain.driver.stats.shows, 0);
  assert.equal(plain.driver.stats.snakes + plain.driver.stats.wheelies, 0);
});

test('showing off on the straight (R236): the others ride on two wheels for a stretch', () => {
  const run = showRun('baddie-annie', 300, 12);
  assert.ok(run.driver.stats.wheelies >= 1, `wheelies ${run.driver.stats.wheelies}`);
  assert.ok(run.lean > 0.2, `up on two wheels (${run.lean.toFixed(2)})`);
  assert.deepEqual(run.hits, { traffic: 0, wall: 0, respawn: 0 });
  // The mixed ones do both in turn.
  const mixed = showRun('trouble-double', 300, 20);
  assert.ok(mixed.driver.stats.snakes >= 1 && mixed.driver.stats.wheelies >= 1, JSON.stringify(mixed.driver.stats));
});

test('showing off (R236, R237): not under its own lead, not near the end, not with traffic on its line', () => {
  // NANA F. needs 360 m: 200 m is not enough for her (the lead grows to under 300 m here), plenty for BADDIE ANNIE.
  assert.equal(showRun('nana-f', 200, 1.5).driver.stats.shows, 0);
  assert.ok(showRun('baddie-annie', 200, 1.5).driver.stats.shows >= 1);
  // The last metres of the duel are raced.
  assert.equal(showRun('miss-brah', 400, 5, { remain: 400 }).driver.stats.shows, 0);
  // A wall of slow cars ahead on its line: it races them, it does not play.
  const traffic = placed([{ distance: 420, lateral: 2.05, speed: 90 }, { distance: 440, lateral: -2.05, speed: 90 }]);
  const busy = showRun('miss-brah', 400, 1.2, { traffic });
  assert.equal(busy.driver.stats.snakes, 0, 'no snake with cars just ahead');
});

// ---------- R235: more situations; R234: the box's effects ----------

const STEP_M = 1 / 30;
const still = { drifting: false, multiplier: 1, twoWheel: false, draft: 0 };
function input(over: Partial<MoodInput> & { rivalOver?: Partial<MoodInput['rival']>; playerOver?: Partial<MoodInput['player']> } = {}): MoodInput {
  const { rivalOver, playerOver, ...rest } = over;
  return { phase: 'duel', rule: 'sp', gap: 40, speed: 180, progress: 0.3, sp: [1, 1], rival: { ...still, mistake: false, ...rivalOver }, player: { ...still, ...playerOver }, ...rest };
}
function run(mood: MoodState, seconds: number, view: (t: number) => MoodInput = () => input(), events: (t: number) => MoodEvent[] = () => []): MoodView[] {
  const out: MoodView[] = [];
  for (let t = 0; t < seconds; t += STEP_M) out.push(stepMood(mood, view(t), events(t), STEP_M));
  return out;
}
const fresh = (id = 'trouble-double', seed = 5) => { const m = createMood(rivalById(id).temper, seed); run(m, 1); return m; };
const once = (m: MoodState, view: MoodInput, events: MoodEvent[] = []) => stepMood(m, view, events, STEP_M);

test('its crashes told apart (R235): a scrape, the rail, the traffic, a big one that leaves it dizzy', () => {
  let m = fresh();
  let v = once(m, input(), [{ type: 'crash', car: 1, kind: 'wall', severity: 0.3 }]);
  assert.equal(m.cue, 'scrape');
  assert.equal(v.fx, 'flinch');
  assert.notEqual(v.tier, 'shaken', 'a scrape does not shake it');
  m = fresh();
  v = once(m, input(), [{ type: 'crash', car: 1, kind: 'wall', severity: 0.8 }]);
  assert.equal(m.cue, 'crash');
  assert.equal(v.fx, 'recoil');
  assert.equal(v.vfx, 'impact');
  m = fresh();
  v = once(m, input(), [{ type: 'crash', car: 1, kind: 'traffic', severity: 0.8 }]);
  assert.equal(m.cue, 'crash-traffic');
  assert.equal(v.fx, 'scare');
  m = fresh();
  v = once(m, input(), [{ type: 'crash', car: 1, kind: 'traffic', severity: 1.4 }]);
  assert.equal(m.cue, 'crash-big');
  assert.equal(v.vfx, 'crack');
  assert.equal(v.sting, 'shock');
  const after = run(m, 1.2);
  const dizzy = after.find(view => view.cue === 'crash-big+');
  assert.ok(dizzy && dizzy.fx === 'dizzy' && dizzy.vfx === 'glitch', 'then dizzy, the picture glitching');
  assert.equal(after[after.length - 1].tier, 'shaken');
  // Its respawn and the player's.
  m = fresh();
  v = once(m, input(), [{ type: 'respawn', car: 1 }]);
  assert.equal(m.cue, 'respawn');
  assert.equal(v.fx, 'dizzy');
  m = fresh();
  once(m, input(), [{ type: 'respawn', car: 0 }]);
  assert.equal(m.cue, 'player-respawn');
  // The player's big crash makes it laugh harder.
  m = fresh();
  once(m, input(), [{ type: 'crash', car: 0, kind: 'wall', severity: 1.3 }]);
  assert.equal(m.cue, 'player-crash-big');
});

test('more situations (R235): close calls, the player showing off, being reeled in, passes traded back, the finish', () => {
  // Its reflex firing: a close call.
  let m = fresh();
  once(m, input({ rivalOver: { hazard: true } }));
  assert.equal(m.cue, 'close-call');
  // The player's long drift in sight; the player on two wheels.
  m = fresh('taichi-suzuki');
  const drift = run(m, 2.6, () => input({ gap: 30, playerOver: { drifting: true, multiplier: 2 } }));
  assert.ok(drift.some(view => view.cue === 'player-drift'));
  m = fresh();
  once(m, input({ gap: 30, playerOver: { twoWheel: true } }));
  assert.equal(m.cue, 'player-two-wheel');
  // Ahead, and the player closing fast.
  m = fresh();
  run(m, 1, () => input({ gap: 180 }));
  const reel = run(m, 2, t => input({ gap: 180 - 12 * t }));
  assert.ok(reel.some(view => view.cue === 'reeled-in'));
  // Passed right after passing (and the other way round).
  m = fresh();
  once(m, input({ gap: 2 }), [{ type: 'pass', car: 1 }]);
  run(m, 3, () => input({ gap: 5 }));
  const back = once(m, input({ gap: -2 }), [{ type: 'pass', car: 0 }]);
  assert.equal(m.cue, 'repassed');
  assert.equal(back.vfx, 'bolt');
  run(m, 2.5, () => input({ gap: -5 }));
  once(m, input({ gap: 2 }), [{ type: 'pass', car: 1 }]);
  assert.equal(m.cue, 'repass');
  // Out of the slipstream and past: the slingshot.
  m = fresh();
  once(m, input({ gap: 1, rivalOver: { draft: 0.8 } }), [{ type: 'pass', car: 1 }]);
  assert.equal(m.cue, 'slingshot');
  // The finish, close.
  m = fresh();
  const photo = run(m, 0.5, () => input({ gap: 6, progress: 0.96 }));
  assert.ok(photo.some(view => view.cue === 'photo-finish'));
  // A huge lead held a while: a snack or the shades.
  m = fresh();
  const cruise = run(m, MOOD.cruise.seconds + 1, () => input({ gap: 400 }));
  assert.ok(cruise.some(view => view.cue === 'cruising'));
});

test('showing off in the box (R236): it sneers as the show starts, taunts while it lasts, is caught when the player closes', () => {
  const m = fresh('silver-eye');
  const start = once(m, input({ gap: 120, rivalOver: { showOff: true } }));
  assert.equal(m.cue, 'flaunt');
  assert.equal(start.fx, 'tilt');
  assert.equal(start.vfx, 'sparkle');
  assert.equal(start.flaunt, true);
  const during = run(m, 2, () => input({ gap: 120, rivalOver: { showOff: true } }));
  assert.equal(during[during.length - 1].tier, 'taunting');
  assert.ok(during.every(view => view.flaunt));
  const caught = run(m, 0.2, () => input({ gap: 80 }));
  assert.ok(caught.some(view => view.cue === 'caught'));
  assert.equal(caught[caught.length - 1].flaunt, false);
});

test('the box effects (R234): one per kind of moment, spaced out, every one drawn; the ambience follows the mood', () => {
  for (const vfx of BOX_VFX) assert.ok(Object.values(CUE_VFX).includes(vfx), `${vfx} is used`);
  for (const cue of Object.keys(CUE_VFX)) assert.ok(cue in CUE_FX || cue.endsWith('+') || ['player-launch-bad', 'tailgate'].includes(cue) || CUE_FX[cue.replace(/\+$/, '')], cue);
  // A new id each time; two light reactions close together show only the first effect.
  const m = fresh();
  const id = m.vfxId;
  once(m, input({ rivalOver: { hazard: true } }));
  assert.equal(m.vfxId, id + 1);
  once(m, input({ rivalOver: { hazard: true, twoWheel: true } }));
  assert.equal(m.vfxId, id + 1, 'too soon after the last one');
  // A strong one always shows.
  once(m, input(), [{ type: 'crash', car: 1, kind: 'wall', severity: 0.8 }]);
  assert.equal(m.vfxId, id + 2);
  const css = read('src', 'styles', 'battle.css');
  for (const vfx of BOX_VFX) assert.match(css, new RegExp(`\\.vfx-${vfx}[ {:.]`), vfx);
  for (const fx of ['dizzy', 'recoil', 'tilt', 'flinch', 'surge', 'nod']) assert.match(css, new RegExp(`\\.fx-${fx} \\{ animation`), fx);
  assert.match(css, /\.bh-rbox\[data-tier="furious"\] \.bh-rbox-vfx::before/);
  assert.match(css, /\.bh-rbox\[data-tier="desperate"\] \.bh-rbox-vfx::after/);
  assert.match(css, /\.bh-rbox\[data-flaunt\] \.bh-rbox-amb/);
  assert.match(css, /prefers-reduced-motion/);
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.match(hud, /el\.rboxFx\.replaceChildren\(ambience, big, vfxLayer\)/);
  assert.match(hud, /showVfx\(view\.vfx\)/);
  assert.match(hud, /dataset\.flaunt = '1'/);
  const main = read('src', 'main.ts');
  assert.match(main, /hazard: session\.driver\.hazard, showOff: session\.driver\.show\.on/);
  assert.match(main, /moodEvents\.push\(\{ type: 'respawn', car \}\)/);
  assert.match(read('src', 'battle', 'session.ts'), /oncoming: setup\.oncoming, remain/);
});

// ---------- R238, R239: the intro message ----------

test('the intro message (R238, R239): the phone rings first, then the message floats in 3D over the license card', () => {
  assert.equal(introSeconds(''), INTRO_SMS.ring + INTRO_SMS.read.base);
  assert.ok(introSeconds('x'.repeat(100)) > introSeconds('x'.repeat(20)));
  assert.equal(introSeconds('x'.repeat(400)), INTRO_SMS.ring + INTRO_SMS.read.max, 'the reading time is capped');
  const talk = read('src', 'ui', 'rivalTalk.ts');
  assert.match(talk, /export const PHONE_GLYPH/);
  assert.match(talk, /sms-ring phone-badge">\$\{PHONE_GLYPH\}/);
  assert.match(talk, /rp-phone">\$\{PHONE_GLYPH\}/, 'the race phone uses the same minimalist handset, bare (R251)');
  assert.match(talk, /timeline = introTimeline\(lines\)/, 'the messages follow the intro timeline (the first lands as the ring ends)');
  const card = read('src', 'ui', 'rivalCard.ts');
  assert.match(card, /slot\.append\(sms\.root\)/, 'over the card, in its slot');
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.sms \{[^}]*left: 50%; bottom: calc\(100% \+ 22px\)/, 'centred over the license card');
  assert.match(css, /@keyframes sms-float/);
  assert.match(css, /\.sms-stack \{[^}]*rotateX\(12deg\) rotateY\(-16deg\)/);
  assert.match(css, /@keyframes pg-ripple/);
  assert.match(css, /\.ringing \.phone-glyph \{ animation: pg-shake/);
  assert.doesNotMatch(css, /\.rc-talk/, 'the old bottom-left box is gone');
  const main = read('src', 'main.ts');
  assert.match(main, /createRivalCard\(document\.body, cue => audio\.playBattle\(cue === 'ring' \? 'phone' : 'message'\)\)/);
});
