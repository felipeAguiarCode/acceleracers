import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrack, ROAD_HALF_WIDTH } from '../src/track.ts';
import { BRAKE_DECEL, cornerSpeed, planSpeed, racingLine } from '../src/ai/line.ts';
import { CAR_HALF, candidates, chooseLane, pathLimit, slideHalf, sweptLateral, type Obstacle, type PlanInput } from '../src/ai/planner.ts';
import { MISTAKES, mistakeChance, mistakeEffect, NO_MISTAKE, pickMistake } from '../src/ai/mistakes.ts';
import { SKILLS } from '../src/ai/skill.ts';
import { aiStep, createDriver, forceMistake, type AiContext } from '../src/ai/driver.ts';
import { RIVALS } from '../src/battle/rivals.ts';
import { createGame } from '../src/game.ts';
import { getHandling } from '../src/physics/handling.ts';
import { createTraffic } from '../src/traffic.ts';

// A straight that turns right at 400 m (curvature +0.004: right-positive, as the lateral).
const RIGHT = createTrack({ heading: d => (d < 400 ? 0 : -0.004 * Math.min(d - 400, 300)), elevation: () => 0, start: -200, end: 3200 });
const STRAIGHT = createTrack({ heading: () => 0, elevation: () => 0, start: -200, end: 3200 });
const LANES4 = [-6.15, -2.05, 2.05, 6.15];

test('racing line: outside before the bend, inside at the apex, always on the road', () => {
  assert.ok(RIGHT.curvature(500) > 0);
  assert.ok(racingLine(RIGHT, 300) < -0.3, 'swings out (left) before a right-hander');
  assert.ok(racingLine(RIGHT, 550) > 1.5, 'clips the inside (right) in the bend');
  assert.equal(racingLine(STRAIGHT, 300), 0);
  for (let s = 0; s < 1200; s += 10) assert.ok(Math.abs(racingLine(RIGHT, s)) <= ROAD_HALF_WIDTH - 1.6 + 1e-9);
});

test('corner speed and the braking envelope of the speed plan', () => {
  assert.equal(cornerSpeed(0, 10, 1), Infinity);
  assert.ok(Math.abs(cornerSpeed(0.004, 12, 0.9) - Math.sqrt(0.95 * 12 * 0.9 / 0.004)) < 1e-9);
  const options = { budget: () => 12, margin: 0.9, brakeMargin: 0.85, reaction: 0.2 };
  assert.equal(planSpeed(STRAIGHT, 0, 80, options).target, Infinity);
  const plan = planSpeed(RIGHT, 100, 80, options);
  const corner = cornerSpeed(0.004, 12, 0.9);
  assert.ok(Math.abs(plan.corner - corner) < 1e-6, 'bound by the bend');
  const envelope = Math.sqrt(corner * corner + 2 * BRAKE_DECEL * 0.85 * Math.max(0, plan.at - 80 * 0.2));
  assert.ok(Math.abs(plan.target - envelope) < 1e-6, 'its speed plus what the brakes shed before it');
  assert.ok(planSpeed(RIGHT, 380, 80, options).target < plan.target, 'less room, less speed');
});

function plan(patch: Partial<PlanInput>): PlanInput {
  return {
    distance: 1000, lateral: 2.05, speed: 60, halfLength: 2.2, line: 0, current: 2.05, obstacles: [], horizon: 3, clearance: 0.5,
    roadHalf: ROAD_HALF_WIDTH - 1.25, candidates: candidates(LANES4, 0, patch.current ?? 2.05), canLean: true, brakeMargin: 0.9, ...patch,
  };
}
const carAt = (ahead: number, lateral: number, speed: number): Obstacle => ({ distance: 1000 + ahead, lateral, speed, halfLength: 2.2, halfWidth: 0.98 });

test('lane choice: around a slow car, away from an oncoming one, committed to its plan', () => {
  const slow = chooseLane(plan({ obstacles: [carAt(60, 2.05, 20)] }));
  assert.ok(Math.abs(slow.lateral - 2.05) > 1.5, `leaves the slow car's lane (${slow.lateral})`);
  assert.equal(slow.lean, false);

  const head = chooseLane(plan({ lateral: -2.05, current: -2.05, obstacles: [carAt(150, -2.05, -30)] }));
  assert.ok(Math.abs(head.lateral + 2.05) > 1.5, 'out of the way of the oncoming car');

  // Empty road: the racing line is cheaper, but not by enough to drop the plan it follows.
  assert.equal(chooseLane(plan({})).lateral, 2.05);
  assert.equal(chooseLane(plan({ hysteresis: 0 })).lateral, 0, 'without hysteresis it takes the line');
});

test('lane choice: two wheels through a narrow gap, or the brakes when it may not lean', () => {
  const wall = [carAt(40, -6.15, 25), carAt(40, -2.05, 25), carAt(40, 2.05, 25), carAt(40, 6.15, 25)];
  const lean = chooseLane(plan({ lateral: 0, current: 0, obstacles: wall }));
  assert.equal(lean.lean, true);
  assert.ok([0, -4.1, 4.1].some(gap => Math.abs(lean.lateral - gap) < 0.15), `a gap between two cars (${lean.lateral})`);
  assert.equal(lean.follow, Infinity, 'nothing in the way on two wheels');

  const shut = chooseLane(plan({ lateral: 0, current: 0, obstacles: wall, canLean: false }));
  assert.equal(shut.lean, false);
  assert.ok(shut.follow < 60, 'it has to brake');
  const limit = pathLimit(plan({ lateral: 0, current: 0, obstacles: wall }), 2.05, CAR_HALF);
  assert.ok(limit.ttc < 1.2 && limit.follow < 60);
});

test('widths and sweeps: a sliding car takes the road, a lane change takes time', () => {
  assert.equal(slideHalf(0), CAR_HALF);
  assert.ok(slideHalf(0.5) > 1.8);
  assert.ok(slideHalf(Math.PI / 2) >= 2.2);
  assert.equal(sweptLateral({ lateral: 0, speed: 60 }, 4, 0.1), 0, 'the wheel lags first');
  assert.ok(sweptLateral({ lateral: 0, speed: 60 }, 4, 0.5) > 1);
  assert.equal(sweptLateral({ lateral: 0, speed: 60 }, 4, 10), 4);
});

test('mistakes: rare, Poisson per km, more likely under pressure, none in the first metres', () => {
  assert.equal(mistakeChance(0.3, 0, false), 0);
  assert.ok(Math.abs(mistakeChance(0.3, 1000, false) - (1 - Math.exp(-0.3))) < 1e-12);
  assert.ok(Math.abs(mistakeChance(0.3, 1000, true) - (1 - Math.exp(-0.3 * MISTAKES.pressure))) < 1e-12);
  assert.equal(pickMistake(0, true), 'over-angle', 'too much angle only in a drift');
  for (let r = 0; r < 1; r += 0.05) assert.notEqual(pickMistake(r, false), 'over-angle');
  assert.deepEqual(mistakeEffect(null), NO_MISTAKE);
  assert.ok(mistakeEffect({ kind: 'misjudge', time: 1 }).clearanceScale < 1);
  assert.deepEqual(mistakeEffect({ kind: 'late-brake', time: 0 }), NO_MISTAKE, 'over once its time is up');
  assert.ok(MISTAKES.graceMeters >= 300);
});

test('rival levels: each better than the last at every skill, never perfect', () => {
  const order = ['D', 'C', 'B', 'A', 'S', 'X'] as const;
  for (let i = 1; i < order.length; i++) {
    const [a, b] = [SKILLS[order[i - 1]], SKILLS[order[i]]];
    assert.ok(b.reaction < a.reaction && b.lineNoise < a.lineNoise && b.cornerMargin > a.cornerMargin);
    assert.ok(b.brakeMargin > a.brakeMargin && b.trafficHorizon > a.trafficHorizon && b.clearance < a.clearance);
    assert.ok(b.mistakesPerKm < a.mistakesPerKm && b.mistakesPerKm > 0, `${order[i]} still errs`);
    assert.ok(b.cornerMargin < 1);
  }
});

test('drivers are seeded: same seed, same driver; a forced mistake shows', () => {
  const a = createDriver(RIVALS[0], 42);
  const b = createDriver(RIVALS[0], 42);
  assert.deepEqual(a, b);
  assert.notDeepEqual(createDriver(RIVALS[0], 43).rng, a.rng);
  forceMistake(a, 'wide');
  assert.equal(a.mistake?.kind, 'wide');
});

function duel() {
  const rival = RIVALS.find(profile => profile.style === 'slip')!;
  const driver = createDriver(rival, 42);
  const self = createGame('f40', 'auto');
  const other = createGame('f40', 'auto');
  const ctx: AiContext = { self, other, track: STRAIGHT, traffic: [], mode: 'duel', handling: getHandling(self.car.id) };
  self.distance = 1000;
  self.speed = other.speed = 180;
  const step = (seconds = 0.5) => {
    for (let i = 0; i < seconds * 120; i++) {
      aiStep(driver, ctx, 1 / 120);
      self.distance += self.speed / 432;
      other.distance += other.speed / 432;
      for (const car of ctx.traffic) car.distance += car.speed / 432;
    }
  };
  return { driver, ctx, self, other, step };
}

test('the rival covers a developing pass, then releases the lane when the player draws alongside', () => {
  const { driver, self, other, step } = duel();
  other.distance = self.distance - 30;
  other.speed = 196;
  other.lateral = -3.5;
  step(0.8);
  assert.equal(driver.debug.tactic, 'defend');
  assert.ok(driver.target < -2, 'moves toward the passing lane');
  other.distance = self.distance - 1;
  step(0.4);
  assert.notEqual(driver.debug.tactic, 'defend');
});

test('the rival pulls out after drafting and can choose either side when traffic blocks a lane', () => {
  for (const blockedSide of [-1, 1]) {
    const { driver, ctx, self, other, step } = duel();
    other.distance = self.distance + 40;
    step();
    assert.equal(driver.debug.tactic, 'draft');
    other.distance = self.distance + 14;
    self.speed = 190;
    const traffic = createTraffic(1, 1).cars[0];
    assert.ok(traffic);
    ctx.traffic = [{ ...traffic, distance: self.distance + 44, lateral: 3.5 * blockedSide, speed: 110, direction: 1 }];
    step(0.9);
    assert.equal(driver.debug.tactic, 'pass');
    assert.ok(driver.target * blockedSide < -2, `blocked side ${blockedSide}, target ${driver.target}`);
  }
});

test('a distant rival uses a tighter apex and opens its line on corner exit', () => {
  const { driver, ctx, self, other, step } = duel();
  ctx.track = RIGHT;
  self.distance = 505;
  other.distance = 725;
  step(0.8);
  assert.equal(driver.debug.tactic, 'recover');
  assert.ok(driver.target > racingLine(RIGHT, 550) + 2);
  assert.ok(racingLine(RIGHT, 705, 1.6, 1) < -1);
});
