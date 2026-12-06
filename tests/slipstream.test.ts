import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, DRAFT_GAIN, getRpm, integrateSpeed, topSpeed } from '../src/game.ts';
import { bestWake, draftStrength, SLIP, stepDraft, wakeOf, type Follower, type WakeSource } from '../src/slipstream.ts';
import { createTraffic, stepTraffic, TRAFFIC_SPAN_MAX, type TrafficCar } from '../src/traffic.ts';
import { createSkillChain, stepSkills, type SkillEvent } from '../src/skills.ts';

const STEP = 1 / 120;
const follower = (patch: Partial<Follower> = {}): Follower => ({ distance: 100, lateral: 2, speed: 200, slip: 0, car: { length: 4.4 }, ...patch });
const source = (patch: Partial<WakeSource> = {}): WakeSource => ({ distance: 100 + 4.4 + 10, lateral: 2, speed: 180, length: 4.4, direction: 1, ...patch });

test('the wake: only behind a car going our way, close, aligned, fast and not sliding', () => {
  assert.ok(draftStrength(follower(), source()) > 0.5);
  assert.equal(draftStrength(follower(), source({ direction: -1 })), 0, 'oncoming cars make no wake for us');
  assert.equal(draftStrength(follower(), source({ distance: 100 + 4.4 + SLIP.range + 1 })), 0, 'out of range');
  assert.equal(draftStrength(follower(), source({ distance: 100 + 4.4 + 0.2 })), 0, 'touching');
  assert.equal(draftStrength(follower(), source({ distance: 90 })), 0, 'behind us');
  assert.equal(draftStrength(follower(), source({ lateral: 2 + SLIP.halfNear + 0.6 })), 0, 'off to the side');
  assert.equal(draftStrength(follower({ speed: 85 }), source({ speed: 80 })), 0, 'too slow');
  assert.equal(draftStrength(follower({ slip: 0.4 }), source()), 0, 'sliding sideways');
  assert.ok(draftStrength(follower(), source({ distance: 100 + 4.4 + 5 })) > draftStrength(follower(), source({ distance: 100 + 4.4 + 25 })), 'stronger closer');
  assert.ok(draftStrength(follower(), source()) > draftStrength(follower(), source({ lateral: 2.6 })), 'stronger aligned');
});

test('the strongest wake counts, from traffic and from the other duel car', () => {
  const traffic = createTraffic(4, 2);
  const [near, far] = traffic.cars;
  Object.assign(near, { distance: 100 + 4.4 + 8, lateral: 2, speed: 150, direction: 1, length: 4.4 } satisfies Partial<TrafficCar>);
  Object.assign(far, { distance: 400, lateral: -2, speed: 150, direction: 1 } satisfies Partial<TrafficCar>);
  const fromTraffic = bestWake(follower(), traffic.cars);
  assert.ok(fromTraffic > 0.5);
  near.lateral = -6;
  assert.equal(bestWake(follower(), traffic.cars), 0);
  const rival = createGame('458', 'auto', 1);
  rival.distance = 100 + 4.4 + 6;
  rival.lateral = 2;
  rival.speed = 210;
  assert.ok(bestWake(follower(), traffic.cars, [wakeOf(rival)]) > 0.5, 'behind the rival');
});

test('the charge builds in half a second and fades in 0.8 s', () => {
  const state = createGame('458', 'auto', 1);
  state.draft = 0;
  for (let i = 0; i < 0.25 / STEP; i++) stepDraft(state, 1, STEP);
  assert.ok(Math.abs(state.draft - 0.5) < 0.02);
  for (let i = 0; i < 0.3 / STEP; i++) stepDraft(state, 1, STEP);
  assert.equal(state.draft, 1);
  for (let i = 0; i < 0.4 / STEP; i++) stepDraft(state, 0, STEP);
  assert.ok(Math.abs(state.draft - 0.5) < 0.02);
  for (let i = 0; i < 0.5 / STEP; i++) stepDraft(state, 0, STEP);
  assert.equal(state.draft, 0);
});

test('a full tow lifts the top speed by 6%, past the top gear limit', () => {
  const run = (draft: number) => {
    const state = createGame('458', 'manual', 1);
    state.gear = state.car.gears;
    state.speed = state.car.maxSpeed * 0.97;
    state.rpm = getRpm(state);
    state.draft = draft;
    for (let i = 0; i < 90 / STEP; i++) integrateSpeed(state, { throttle: 1, brake: 0, steer: 0, handbrake: false }, STEP, { shoulderLoss: 0 });
    return state;
  };
  const free = run(0);
  const towed = run(1);
  assert.ok(free.speed <= free.car.maxSpeed + 1e-9);
  assert.ok(towed.speed > towed.car.maxSpeed * 1.04, `towed ${towed.speed.toFixed(1)} of ${towed.car.maxSpeed}`);
  assert.ok(towed.speed <= topSpeed(towed) + 1e-9);
  assert.ok(Math.abs(topSpeed(towed) - towed.car.maxSpeed * (1 + DRAFT_GAIN.top)) < 1e-9);
});

test('the DRAFTING skill (R292, was SLIPSTREAM) needs a real tow and pays when the car pulls out', () => {
  const names = (events: SkillEvent[]) => events.filter(e => e.type === 'skill').map(e => (e as { name: string }).name);
  const tow = (draft: number) => {
    const state = createGame('458', 'manual', 3);
    state.speed = 200;
    state.draft = draft;
    const chain = createSkillChain();
    const traffic = createTraffic(2, 0);
    const seen: string[] = [];
    for (let i = 0; i < 2 / STEP; i++) seen.push(...names(stepSkills(chain, state, traffic, [], STEP)));
    const inside = seen.length;
    state.draft = 0;
    for (let i = 0; i < 1 / STEP; i++) seen.push(...names(stepSkills(chain, state, traffic, [], STEP)));
    return { inside, seen };
  };
  const real = tow(0.9);
  assert.equal(real.inside, 0, 'nothing paid while still in the draft');
  assert.ok(real.seen.includes('DRAFTING'));
  assert.ok(!tow(0.3).seen.includes('DRAFTING'));
});

test('traffic spans both duel cars, and falls back to the player when they are far apart', () => {
  const player = createGame('458', 'auto', 9);
  player.distance = 1000;
  const traffic = createTraffic(9, 6);
  traffic.cars.forEach((car, i) => { car.distance = car.previousDistance = 1100 + i * 20; car.speed = 0.0001; });
  traffic.cars[0].distance = traffic.cars[0].previousDistance = 960; // behind the player, ahead of a rival 100 m back
  stepTraffic(traffic, player, STEP, false, { behind: 900, ahead: 1000 });
  assert.ok(Math.abs(traffic.cars[0].distance - 960) < 1, 'kept for the rival behind');
  stepTraffic(traffic, player, STEP, false, { behind: 1000 - TRAFFIC_SPAN_MAX - 50, ahead: 1000 });
  traffic.cars[0].distance = traffic.cars[0].previousDistance = 900;
  stepTraffic(traffic, player, STEP, false, { behind: 1000 - TRAFFIC_SPAN_MAX - 50, ahead: 1000 });
  assert.ok(traffic.cars[0].distance > 1100, 'too far apart: recycled around the player alone');
});
