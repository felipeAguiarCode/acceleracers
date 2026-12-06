import assert from 'node:assert/strict';
import test from 'node:test';
import { CARS, LAUNCH, TOTAL_DISTANCE, applyLaunch, collide, createGame, getGearLimit, getRpm, launchGrade, launchLiftAngle, registerNearMiss, revInPlace, shiftGear, stepGame } from '../src/game.ts';
import type { GameInput, GameState, RoadState } from '../src/game.ts';

const STRAIGHT: RoadState = { curvature: 0, halfWidth: 8.5 };
const IDLE: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const THROTTLE = { ...IDLE, throttle: 1 };

function advance(state: GameState, seconds: number, input = THROTTLE, road = STRAIGHT) {
  const events = [];
  for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) events.push(...stepGame(state, input, 1 / 60, road));
  return events;
}

function getMovingGame(speed = 160) {
  const state = createGame('f40', 'manual', 42);
  state.speed = speed;
  state.gear = 3;
  state.rpm = getRpm(state);
  return state;
}

test('every car exposes a complete, ascending transmission map', () => {
  for (const car of CARS) {
    assert.equal(car.shiftSpeeds.length, car.gears - 1);
    car.shiftSpeeds.forEach((speed, index) => {
      assert.ok(speed > (car.shiftSpeeds[index - 1] ?? 0));
      assert.ok(speed < car.maxSpeed);
    });
    assert.equal(getGearLimit(car, car.gears), car.maxSpeed);
  }
});

test('manual first gear hits its own limiter and cannot attain the top speed', () => {
  const state = createGame('f40', 'manual', 12);

  advance(state, 15);

  assert.equal(state.gear, 1);
  assert.ok(state.speed <= getGearLimit(state.car, 1) + 0.001);
  assert.ok(state.speed >= state.car.shiftSpeeds[0]);
  assert.equal(state.rpm, state.car.redline);
});

test('shifting in the indicated speed window gives a perfect shift', () => {
  const state = createGame('f40', 'manual', 42);
  state.speed = state.car.shiftSpeeds[0];

  const event = shiftGear(state, 1);

  assert.equal(state.gear, 2);
  assert.equal(state.shiftFeedback, 'TROCA PERFEITA');
  assert.equal(event?.type, 'shift');
  assert.equal(state.score, 75);
  assert.ok(state.rpm < state.car.shiftRpm);
});

test('brake tapping creates a short drift-entry window; steering alone does not drift', () => {
  const state = getMovingGame();

  advance(state, 0.15, { ...THROTTLE, steer: 0.6 });
  assert.equal(state.drifting, false);
  stepGame(state, { ...IDLE, brake: 1 }, 1 / 60, STRAIGHT);
  const events = stepGame(state, { ...THROTTLE, steer: 0.6 }, 1 / 60, STRAIGHT);

  assert.equal(state.drifting, true);
  assert.ok(events.some(event => event.type === 'drift-start'));
  assert.ok(state.slip > 0);
});

test('brake grace expires and cannot activate a late drift', () => {
  const state = getMovingGame();

  stepGame(state, { ...IDLE, brake: 1 }, 1 / 60, STRAIGHT);
  advance(state, 0.8, THROTTLE);
  advance(state, 0.15, { ...THROTTLE, steer: 0.6 });

  assert.equal(state.drifting, false);
});

test('downshift plus a turn initiates drift without handbrake', () => {
  const state = getMovingGame(170);
  state.gear = 4;

  shiftGear(state, -1);
  stepGame(state, { ...THROTTLE, steer: -0.6 }, 1 / 60, STRAIGHT);

  assert.equal(state.drifting, true);
  assert.ok(state.slip < 0);
});

test('handbrake cannot produce scoring drift from standstill', () => {
  const state = createGame('458', 'manual', 42);

  advance(state, 0.5, { ...IDLE, handbrake: true, steer: 1 });

  assert.equal(state.drifting, false);
  assert.equal(state.comboScore, 0);
  assert.equal(state.totalDriftDistance, 0);
});

test('clean drift builds combo and banking confirms those points', () => {
  const state = getMovingGame();
  const wideRoad = { ...STRAIGHT, halfWidth: 100 };

  stepGame(state, { ...THROTTLE, steer: 0.55, handbrake: true }, 1 / 60, wideRoad);
  advance(state, 3, { ...THROTTLE, steer: 0.55 }, wideRoad);
  const combo = state.comboScore;
  const events = advance(state, 2, THROTTLE, wideRoad);

  assert.ok(combo > 500);
  assert.ok(state.totalDriftDistance > 100);
  assert.equal(state.drifting, false);
  assert.ok(state.score >= combo);
  assert.ok(state.bestDrift >= combo);
  assert.ok(events.some(event => event.type === 'drift-bank'));
});

test('traffic collision discards the unbanked combo and applies a time/speed penalty once', () => {
  const state = getMovingGame();
  state.drifting = true;
  state.comboScore = 2400;
  state.multiplier = 3;
  const initialTime = state.timeLeft;

  const events = collide(state, 'traffic');
  const repeated = collide(state, 'traffic');

  assert.equal(state.comboScore, 0);
  assert.equal(state.score, 0);
  assert.equal(state.multiplier, 1);
  assert.equal(state.drifting, false);
  assert.equal(state.collisions, 1);
  assert.equal(state.timeLeft, initialTime - 2);
  assert.ok(state.speed < 100);
  assert.equal(events[0].value, 2400);
  assert.equal(repeated.length, 0);
});

test('positive curve pulls an unsteered car outward instead of following the road automatically', () => {
  const state = getMovingGame();

  advance(state, 1, THROTTLE, { curvature: 0.004, halfWidth: 10 });

  assert.ok(state.lateral < -0.5);
});

test('crossing a checkpoint increases available time exactly once', () => {
  const state = getMovingGame(230);
  state.gear = 5;
  state.distance = 3499.5;
  state.timeLeft = 10;

  const events = advance(state, 0.05);

  assert.equal(state.stageIndex, 1);
  assert.ok(Math.abs(state.timeLeft - (10 + state.checkpointBonus - 0.05)) < 0.001);
  assert.equal(state.checkpointBonus, 72, 'default course clock: +72 s per checkpoint');
  assert.equal(events.filter(event => event.type === 'checkpoint').length, 1);
  assert.equal(state.score, 1000);
});

test('exhausting time ends the run and prevents further simulation', () => {
  const state = getMovingGame();
  state.timeLeft = 0.01;

  const events = stepGame(state, THROTTLE, 1 / 60, STRAIGHT);
  const finalDistance = state.distance;
  advance(state, 1);

  assert.equal(state.status, 'failed');
  assert.equal(state.distance, finalDistance);
  assert.ok(events.some(event => event.type === 'timeout'));
});

test('finish clamps distance, banks the combo, and gives a result', () => {
  const state = getMovingGame(230);
  state.gear = 5;
  state.stageIndex = 2;
  state.distance = TOTAL_DISTANCE - 0.1;
  state.comboScore = 1000;

  const events = stepGame(state, THROTTLE, 1 / 60, STRAIGHT);

  assert.equal(state.status, 'finished');
  assert.equal(state.distance, TOTAL_DISTANCE);
  assert.ok(state.score >= 3000);
  assert.ok(events.some(event => event.type === 'finish'));
});

test('drift-only near miss mission ignores normal overtakes and rewards a completed drift pass', () => {
  const state = getMovingGame();
  state.challenge = { id: 'test-near-miss', kind: 'near-miss', title: '', description: '', progress: 0, target: 1, unit: 'vezes', complete: false, baseline: 0, completionTime: 0 };

  registerNearMiss(state);
  stepGame(state, THROTTLE, 1 / 60, STRAIGHT);
  assert.equal(state.challenge.progress, 0);
  state.elapsed += 1;
  state.drifting = true;
  state.slip = 0.5;
  state.driftGrace = 0.6;
  registerNearMiss(state);
  const time = state.timeLeft;
  const events = stepGame(state, { ...THROTTLE, steer: 0.5 }, 1 / 60, STRAIGHT);

  assert.equal(state.challenge.complete, true);
  assert.equal(state.challengesCompleted, 1);
  assert.ok(state.timeLeft > time + 3.9);
  assert.ok(events.some(event => event.type === 'challenge-complete'));
});

test('same seed and inputs reproduce the challenge and race state', () => {
  const a = createGame('458', 'auto', 5833);
  const b = createGame('458', 'auto', 5833);

  advance(a, 10);
  advance(b, 10);

  assert.deepEqual(a, b);
  assert.ok(a.gear > 1);
  assert.ok(a.speed > 180);
});

test('a course can start at a later stage checkpoint, with traffic ahead of the player', async () => {
  const { STAGES } = await import('../src/game.ts');
  const { createTraffic, resetTraffic } = await import('../src/traffic.ts');
  const sprint = createGame('458', 'auto', 7, 2);
  assert.equal(sprint.stageIndex, 2);
  assert.equal(sprint.distance, STAGES[2].start);
  assert.ok(sprint.challenge, 'the first stage of the course still gets a mission');
  // Clean-run missions count from the start line, not from the coast's origin.
  assert.ok(sprint.lastCollisionDistance >= sprint.distance - 1);
  const traffic = createTraffic();
  resetTraffic(traffic, sprint.rngState, sprint.distance);
  assert.ok(traffic.cars.length > 0 && traffic.cars.every(car => car.distance > sprint.distance + 200));
  // Out-of-range stages are clamped; the default is the whole coast.
  assert.equal(createGame('f40', 'manual', 7, 99).stageIndex, STAGES.length - 1);
  assert.equal(createGame('f40', 'manual', 7).distance, 0);
  // Reaching the end from the sprint start still finishes the race.
  advance(sprint, 0.1);
  assert.equal(sprint.status, 'running');
  assert.ok(sprint.distance < TOTAL_DISTANCE);
});

test('result rank: D on time out; the targets scale with the course length', async () => {
  const { getResultRank } = await import('../src/game.ts');
  const grand = createGame('f40', 'manual', 1);
  grand.status = 'failed';
  assert.equal(getResultRank(grand), 'D');
  grand.status = 'finished';
  Object.assign(grand, { score: 16000, totalDriftDistance: 2100, challengesCompleted: 7, collisions: 8 });
  assert.equal(getResultRank(grand), 'A');
  grand.collisions = 1;
  assert.equal(getResultRank(grand), 'A', 'S needs the full targets, not just few collisions');
  Object.assign(grand, { score: 30000, totalDriftDistance: 3300, challengesCompleted: 10 });
  assert.equal(getResultRank(grand), 'S');
  // A run started at the last stage (practice) is judged on that one stage's share of the targets.
  const sprint = createGame('f40', 'manual', 1, 4);
  Object.assign(sprint, { status: 'finished', score: 6000, totalDriftDistance: 670, challengesCompleted: 2, collisions: 0 });
  assert.equal(getResultRank(sprint), 'S');
  Object.assign(sprint, { score: 1000, totalDriftDistance: 100, challengesCompleted: 0 });
  assert.equal(getResultRank(sprint), 'C');
});

test('every course runs all five stages with its own clock', async () => {
  const { COURSES } = await import('../src/courses.ts');
  const { STAGES } = await import('../src/game.ts');
  assert.equal(STAGES.length, 5);
  assert.equal(TOTAL_DISTANCE, 17500);
  STAGES.forEach((stage, index) => {
    assert.equal(stage.end - stage.start, 3500);
    if (index) assert.equal(stage.start, STAGES[index - 1].end);
  });
  for (const course of COURSES) {
    const state = createGame('458', 'auto', 3, 0, course.time);
    assert.equal(state.distance, 0, `${course.id} starts at the start line`);
    assert.equal(state.timeLeft, course.time.start);
    assert.equal(state.checkpointBonus, course.time.bonus);
    // More time than the old three-stage clock (85 s, +63 s).
    assert.ok(course.time.start > 85 && course.time.bonus > 63, course.id);
  }
  // Crossing the last checkpoint (stage 4 → 5) still pays the course bonus; the goal is after stage 5.
  const state = getMovingGame(230);
  state.gear = 5;
  state.stageIndex = 3;
  state.distance = STAGES[3].end - 0.5;
  state.timeLeft = 20;
  const events = advance(state, 0.05);
  assert.equal(state.stageIndex, 4);
  assert.ok(events.some(event => event.type === 'checkpoint'));
  assert.equal(state.status, 'running');
});

test('start lights: the engine revs freely at the line, never moves the car, and the limiter bounces (R180)', () => {
  const state = createGame(CARS[0].id, 'manual');
  state.rpm = LAUNCH.idle;
  for (let i = 0; i < 60; i++) revInPlace(state, 1, 1 / 60);
  assert.equal(state.speed, 0);
  assert.ok(state.rpm < state.car.redline && state.rpm >= state.car.redline - LAUNCH.limiterCut - 600, `limiter ${state.rpm}`);
  for (let i = 0; i < 120; i++) revInPlace(state, 0, 1 / 60);
  assert.equal(state.rpm, LAUNCH.idle);
  // Half pedal settles inside the range, well under the limiter.
  for (let i = 0; i < 120; i++) revInPlace(state, 0.5, 1 / 60);
  assert.ok(state.rpm > state.car.redline * 0.4 && state.rpm < state.car.redline * 0.7, `half pedal ${state.rpm}`);
});

test('launch grade from the revs at the green: bog, good, perfect, wheelspin (R180)', () => {
  const car = CARS[0];
  assert.equal(launchGrade(car, LAUNCH.idle), 'bog');
  assert.equal(launchGrade(car, car.redline * 0.5), 'good');
  assert.equal(launchGrade(car, car.redline * 0.66), 'perfect');
  assert.equal(launchGrade(car, car.redline * 0.8), 'good');
  assert.equal(launchGrade(car, car.redline * 0.9), 'spin');
  assert.equal(launchGrade(car, car.redline * 0.97), 'spin');
});

test('a perfect launch pulls away harder than a bogged one and lights the nitro (R180)', () => {
  const run = (rpmShare: number) => {
    const state = createGame(CARS[0].id, 'manual');
    state.rpm = state.car.redline * rpmShare;
    const grade = applyLaunch(state);
    advance(state, 1.2);
    return { grade, speed: state.speed, boost: state.shiftBoost, spin: state.launchSpin };
  };
  const perfect = run(0.66);
  const bog = run(0.2);
  const spin = run(0.98);
  assert.equal(perfect.grade, 'perfect');
  assert.equal(bog.grade, 'bog');
  assert.equal(spin.grade, 'spin');
  assert.ok(perfect.speed > bog.speed + 5, `perfect ${perfect.speed} vs bog ${bog.speed}`);
  assert.ok(perfect.speed > spin.speed + 5, `perfect ${perfect.speed} vs spin ${spin.speed}`);
  assert.ok(spin.spin > 0, 'wheelspin smoke still clearing');
  const fresh = createGame(CARS[0].id, 'manual');
  fresh.rpm = fresh.car.redline * 0.66;
  applyLaunch(fresh);
  assert.ok(fresh.shiftBoost > 0 && fresh.launchBoost > 0, 'perfect start: nitro on');
});

test('R193: the perfect start is a tiny slot in the middle; it lifts the front, smokes the rear tyres and boosts', () => {
  const [low, high] = LAUNCH.perfect;
  assert.ok(high - low <= 0.06, `perfect slot ${low}..${high} should be tiny`);
  assert.ok(low > LAUNCH.good[0] && high < LAUNCH.good[1], 'inside the good band');
  const middle = (LAUNCH.good[0] + LAUNCH.good[1]) / 2;
  assert.ok(Math.abs((low + high) / 2 - middle) < 0.04, 'in the middle of the meter');
  const car = CARS[0];
  assert.equal(launchGrade(car, car.redline * (low - 0.02)), 'good');
  assert.equal(launchGrade(car, car.redline * (high + 0.02)), 'good');
  const start = (share: number) => { const state = createGame(car.id, 'manual'); state.rpm = car.redline * share; applyLaunch(state); return state; };
  const perfect = start((low + high) / 2);
  const good = start(low - 0.03);
  assert.equal(perfect.launchGrade, 'perfect');
  assert.ok(perfect.launchLift > 0 && good.launchLift === 0, 'only a perfect start lifts the front');
  assert.ok(perfect.launchSpin >= 0.5 && good.launchSpin === 0, 'a perfect start smokes the rear tyres');
  assert.ok(perfect.launchScale > good.launchScale && perfect.shiftBoost > 1, 'and pushes harder, with the boost');
  // The lift profile: nose up quickly, a few degrees at most, back down by the end.
  const peak = Math.max(...Array.from({ length: 60 }, (_, i) => launchLiftAngle(LAUNCH.lift.time * (1 - i / 60))));
  assert.ok(peak > 0.04 && peak < 0.1, `peak lift ${peak}`);
  assert.ok(launchLiftAngle(LAUNCH.lift.time - 0.2) > 0.8 * LAUNCH.lift.angle, 'up within 0.2 s');
  assert.equal(launchLiftAngle(0), 0);
  assert.ok(Math.abs(launchLiftAngle(0.01)) < 0.012, 'settled at the end');
  advance(perfect, LAUNCH.lift.time + 0.1);
  assert.equal(perfect.launchLift, 0, 'the lift timer runs out');
});
