import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CUE_FX, EXPRESSION_STING, MOOD, MOOD_STYLE, createMood, stepMood, type MoodEvent, type MoodInput, type MoodState, type MoodView } from '../src/battle/mood.ts';
import { rivalById } from '../src/battle/rivals.ts';

const STEP = 1 / 30;
const still = { drifting: false, multiplier: 1, twoWheel: false, draft: 0 };
function input(over: Partial<MoodInput> = {}): MoodInput {
  return { phase: 'duel', rule: 'sp', gap: 0, speed: 180, progress: 0.3, sp: [1, 1], rival: { ...still, mistake: false }, player: { ...still }, ...over };
}
function run(mood: MoodState, seconds: number, view: (t: number) => MoodInput = () => input({ gap: 40 }), events: (t: number) => MoodEvent[] = () => []): MoodView[] {
  const out: MoodView[] = [];
  for (let t = 0; t < seconds; t += STEP) out.push(stepMood(mood, view(t), events(t), STEP));
  return out;
}
const hit = (blame: number, severity = 0.6): MoodEvent => ({ type: 'contact', blame, severity });

test('contact moods (R221): hit by the player it gets angry, angrier with each hit, FURIOUS, then cools down', () => {
  const mood = createMood(rivalById('angel-revenge').temper, 11);
  run(mood, 1);
  const before = mood.fxId;
  let view = stepMood(mood, input({ gap: 40 }), [hit(0.1, 0.4)], STEP);
  assert.equal(mood.cue, 'got-hit');
  assert.ok(['angry', 'surprised', 'shocked', 'shout'].includes(view.expression), view.expression);
  assert.equal(view.fx, 'shake', 'the portrait shakes');
  assert.ok(view.fxId > before);
  assert.ok(mood.anger > 0.3);
  assert.equal(view.tier, mood.anger >= 0.5 ? 'furious' : 'pressure', 'the mood changes at once, no waiting');
  // Again, soon: angrier, a harder shake, FURIOUS.
  run(mood, 1.2);
  const anger = mood.anger;
  view = stepMood(mood, input({ gap: 40 }), [hit(0.15, 0.5)], STEP);
  assert.equal(mood.cue, 'got-hit-again');
  assert.equal(view.fx, 'shake-hard');
  assert.ok(['shout', 'angry', 'strain'].includes(view.expression));
  assert.ok(mood.anger > anger);
  assert.equal(view.tier, 'furious');
  assert.equal(MOOD_STYLE.furious.jp, '激怒');
  // A third hit keeps it fuming well after the forced mood ends; with time it calms back to the duel's mood.
  stepMood(mood, input({ gap: 40 }), [hit(0.1, 0.9)], STEP);
  const views = run(mood, 30);
  assert.ok(views.slice(0, 30 * 6).every(v => v.tier === 'furious'), 'still furious for a while');
  assert.notEqual(views[views.length - 1].tier, 'furious', 'cooled down');
  assert.ok(mood.anger < MOOD.anger.furious);
});

test('contact moods: a light touch counts too; its own ram is a taunt; its crash shakes it; rubbing door to door', () => {
  const t = rivalById('trouble-double').temper;
  const light = createMood(t, 5);
  run(light, 1);
  const view = stepMood(light, input({ gap: 40 }), [hit(0.5, 0.25)], STEP);
  assert.equal(light.cue, 'bump');
  assert.equal(view.fx, 'shake');
  assert.ok(['furious', 'pressure'].includes(view.tier));
  // It rams the player: smug, TAUNTING, a swagger.
  const ram = createMood(t, 6);
  run(ram, 1);
  const rammed = stepMood(ram, input({ gap: 40 }), [hit(0.9, 0.7)], STEP);
  assert.equal(ram.cue, 'rammed');
  assert.equal(rammed.tier, 'taunting');
  assert.equal(rammed.fx, 'swagger');
  // The old car-to-car crash event still lands the same way.
  const legacy = createMood(t, 6);
  stepMood(legacy, input({ gap: 40 }), [{ type: 'crash', car: 1, kind: 'car', severity: 0.6, blame: 0.9 }], STEP);
  assert.equal(legacy.cue, 'rammed');
  // Its own crash into the rail: thrown back (R235), a shock sting, SHAKEN for a moment.
  const crash = createMood(t, 7);
  run(crash, 1);
  const shaken = stepMood(crash, input({ gap: 40 }), [{ type: 'crash', car: 1, kind: 'wall', severity: 0.9 }], STEP);
  assert.equal(shaken.fx, 'recoil');
  assert.equal(shaken.sting, 'shock');
  assert.equal(shaken.tier, 'shaken');
  const after = run(crash, 6);
  assert.notEqual(after[after.length - 1].tier, 'shaken');
  // Door to door: it reacts after a moment of rubbing, and its anger creeps up.
  const rub = createMood(rivalById('angel-revenge').temper, 8);
  run(rub, 2.5, () => input({ gap: 0 }));
  const rubbing = run(rub, 1, () => input({ gap: 1, rubbing: true }));
  assert.ok(rubbing.some(v => v.cue === 'rubbing'));
  assert.ok(rubbing.some(v => v.fx === 'rage'));
  assert.ok(rub.anger > 0);
  // Not before the duel or after its end.
  const grid = createMood(t, 9);
  run(grid, 1, () => input({ phase: 'grid' }));
  stepMood(grid, input({ phase: 'grid' }), [hit(0.1)], STEP);
  assert.equal(grid.tier, 'calm');
});

test('face moves (R224): each kind of moment has its move; the same move again restarts', () => {
  for (const [cue, fx] of Object.entries({ 'got-hit': 'shake', crash: 'recoil', 'crash-traffic': 'scare', passed: 'jolt', pass: 'swagger', 'launch-perfect': 'punch', 'far-ahead': 'bounce', 'sp-low': 'shiver', won: 'triumph', 'lost+': 'slump', 'show-off': 'swagger' })) {
    assert.equal(CUE_FX[cue], fx, cue);
  }
  const t = rivalById('silver-eye').temper;
  const mood = createMood(t, 3);
  run(mood, 1);
  let view = stepMood(mood, input({ gap: -3 }), [{ type: 'pass', car: 0 }], STEP);
  assert.equal(view.fx, 'jolt');
  // The second beat of a pass taken: rage when it turns angry.
  const views = run(mood, 1.2, () => input({ gap: -4 }));
  const second = views.find(v => v.cue === 'passed+')!;
  assert.ok(second);
  if (second.expression === 'angry' || second.expression === 'shout') assert.equal(second.fx, 'rage');
  const id = mood.fxId;
  view = stepMood(mood, input({ gap: 40 }), [{ type: 'crash', car: 1, kind: 'traffic', severity: 1 }], STEP);
  run(mood, 3);
  view = stepMood(mood, input({ gap: 40 }), [{ type: 'crash', car: 1, kind: 'traffic', severity: 1 }], STEP);
  assert.equal(view.fx, 'scare');
  assert.ok(view.fxId >= id + 2, 'a new id each time, even for the same move');
  // The outcome: triumph or a scare, then the slump.
  const lost = createMood(t, 4);
  run(lost, 1);
  view = stepMood(lost, input(), [{ type: 'outcome', winner: 0 }], STEP);
  assert.equal(view.fx, 'scare');
  const end = run(lost, 1.5, () => input({ phase: 'result' }));
  assert.ok(end.some(v => v.fx === 'slump'));
  const won = createMood(t, 4);
  run(won, 1);
  assert.equal(stepMood(won, input(), [{ type: 'outcome', winner: 1 }], STEP).fx, 'triumph');
});

test('anime stings (R226): only some faces play one, spaced out, never the same one twice in a row', () => {
  const stung = Object.keys(EXPRESSION_STING);
  for (const face of ['surprised', 'angry', 'worried', 'panic', 'smug', 'laugh', 'defeated']) assert.ok(stung.includes(face), face);
  for (const face of ['neutral', 'focus', 'smirk', 'grin', 'strain', 'content', 'eat']) assert.ok(!stung.includes(face), `${face} is silent`);
  // A busy duel: many reactions, stings with gaps between them.
  const mood = createMood(rivalById('angel-revenge').temper, 13);
  const plays: { sting: string; time: number }[] = [];
  let last = -1;
  const events = (time: number): MoodEvent[] => {
    const k = Math.round(time * 30);
    if (k % 45 === 0) return [{ type: 'pass', car: (k / 45) % 2 ? 0 : 1 }];
    if (k % 45 === 20) return [hit(0.1, 0.8)];
    if (k % 45 === 33) return [{ type: 'crash', car: 1, kind: 'wall', severity: 0.9 }];
    return [];
  };
  const views = run(mood, 30, time => input({ gap: Math.sin(time) * 30 }), events);
  views.forEach((view, index) => {
    if (view.stingId !== last && view.sting && index > 0) plays.push({ sting: view.sting, time: index * STEP });
    last = view.stingId;
  });
  assert.ok(plays.length >= 6, `${plays.length} stings`);
  assert.ok(plays.length <= 30 / MOOD.stingGap + 1, 'not a sting per reaction');
  for (let i = 1; i < plays.length; i++) {
    assert.ok(plays[i].time - plays[i - 1].time >= MOOD.stingGap - 1e-6, 'spaced out');
    const same = plays.slice(0, i).filter(p => p.sting === plays[i].sting).pop();
    if (same) assert.ok(plays[i].time - same.time >= MOOD.stingRepeat - 1e-6, `${plays[i].sting} not repeated at once`);
  }
  // Idle face changes stay silent.
  const quiet = createMood(rivalById('mafuni').temper, 2);
  const idle = run(quiet, 20, () => input({ gap: 40 }));
  assert.equal(idle[idle.length - 1].stingId, 0);
});

test('duel HUD (R219, R222, R225): no small faces on the bars, the rival box under its SP bar, faces change with the cut', () => {
  const root = resolve(import.meta.dirname, '..', 'src');
  const hud = readFileSync(resolve(root, 'ui', 'battleHud.ts'), 'utf8');
  const css = readFileSync(resolve(root, 'styles', 'battle.css'), 'utf8');
  const bar = hud.slice(hud.indexOf('<div class="bh-top">'), hud.indexOf('<div class="bh-rbox"'));
  assert.doesNotMatch(bar, /playerFace|rivalFace|faceBox/, 'no faces on the SP bars');
  assert.match(hud, /card\.append\(faceBox\(driver\.id, driver\.name, \{ size: 'sm'/, 'small faces belong to the pack cards');
  assert.match(hud, /setFaceExpression\(rivalFace, view\.expression, first \? false : 'cut'\)/);
  const top = Number(/\.bh-rbox \{[^}]*?top: (\d+)px/s.exec(css)![1]);
  assert.ok(top >= 84, `rival box top ${top}px clears the bar`);
  assert.doesNotMatch(css, /data-game='battle'\] \.rh-corner/);
  const raceCss = readFileSync(resolve(root, 'styles', 'hud.css'), 'utf8');
  assert.match(raceCss, /\.rh-corner \{[^}]*top: 24%;\s+left: 50%;/);
  for (const fx of new Set(Object.values(CUE_FX))) assert.match(css, new RegExp(`\\.fx-${fx} \\{ animation`), fx);
  assert.match(css, /@keyframes face-cut-in/);
});
