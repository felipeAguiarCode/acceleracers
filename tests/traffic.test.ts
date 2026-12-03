import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, getRpm, stepGame } from '../src/game.ts';
import { configureTraffic, createTraffic, resetTraffic, stepTraffic } from '../src/traffic.ts';
import { COURSES, MAX_TRAFFIC } from '../src/courses.ts';

const STEP = 1 / 120;

function run(seed: number, seconds: number) {
  const state = createGame('458', 'auto', seed);
  const traffic = createTraffic(seed);
  const events: string[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    const steer = Math.sin(i * STEP * 0.7) * 0.4;
    for (const event of stepGame(state, { throttle: 1, brake: 0, steer, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 })) events.push(event.type);
    for (const event of stepTraffic(traffic, state, STEP)) events.push(event.type);
  }
  return { state, traffic, events };
}

test('traffic is deterministic for the same seed and inputs (no Math.random, no frame time)', () => {
  const a = run(991, 20);
  const b = run(991, 20);
  assert.deepEqual(a.traffic, b.traffic);
  assert.deepEqual(a.events, b.events);
  assert.deepEqual(a.state, b.state);
});

test('traffic is recycled ahead of the player and records interpolation history', () => {
  const { state, traffic } = run(5, 25);
  assert.ok(state.distance > 1000);
  for (const car of traffic.cars) {
    assert.ok(car.distance > state.distance - 80, 'cars left behind are recycled');
    assert.ok(car.previousDistance <= car.distance);
  }
});

test('rear-ending a traffic car is detected inside the fixed step', () => {
  const state = createGame('f40', 'manual', 3);
  state.speed = 200;
  state.gear = 4;
  state.rpm = getRpm(state);
  const traffic = createTraffic(3);
  resetTraffic(traffic, 3);
  const target = traffic.cars[0];
  target.distance = target.previousDistance = 30;
  target.lateral = 0;
  state.lateral = 0;
  const events: string[] = [];
  for (let i = 0; i < 240 && !events.includes('collision'); i++) {
    stepGame(state, { throttle: 1, brake: 0, steer: 0, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 });
    for (const event of stepTraffic(traffic, state, STEP)) events.push(event.type);
  }
  assert.ok(events.includes('collision'));
  assert.equal(state.collisions, 1);
});

test('courses set the traffic: more cars with each level, oncoming cars only on two-way roads, in the left lanes', () => {
  const counts = COURSES.map(course => course.traffic.count);
  assert.deepEqual([...counts].sort((a, b) => a - b), counts, 'traffic grows with the difficulty');
  assert.equal(MAX_TRAFFIC, Math.max(...counts));
  for (const course of COURSES) {
    const traffic = createTraffic(11, course.traffic);
    assert.equal(traffic.cars.length, course.traffic.count);
    const oncoming = traffic.cars.filter(car => car.direction < 0);
    if (!course.traffic.oncomingLanes.length) assert.equal(oncoming.length, 0, `${course.id} is one-way`);
    else {
      const share = oncoming.length / traffic.cars.length;
      assert.ok(Math.abs(share - course.traffic.oncomingShare) < 0.12, `${course.id} oncoming share ${share}`);
      for (const car of oncoming) assert.ok(car.lateral < 0, 'oncoming cars keep to the left lanes');
      for (const car of traffic.cars.filter(item => item.direction > 0)) assert.ok(car.lateral > 0, 'our side keeps right');
    }
  }
  assert.ok(COURSES.some(course => course.traffic.oncomingLanes.length > 0), 'at least one two-way course');
});

test('oncoming traffic drives toward the player and is recycled ahead in its own lanes', () => {
  const expert = COURSES[COURSES.length - 1];
  const state = createGame('458', 'auto', 21, 0, expert.time);
  const traffic = createTraffic(21);
  configureTraffic(traffic, expert.traffic);
  resetTraffic(traffic, 21, 0);
  let recycled = 0;
  for (let i = 0; i < Math.round(20 / STEP); i++) {
    state.lateral = 6.15; // far right lane, clear of the oncoming lanes
    stepGame(state, { throttle: 1, brake: 0, steer: 0, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 });
    stepTraffic(traffic, state, STEP, false);
    for (const car of traffic.cars) {
      if (car.respawned) {
        if (car.direction < 0) recycled += 1;
        assert.ok(car.distance > state.distance + 700, 'recycled far ahead');
        assert.ok(car.direction > 0 ? car.lateral > 0 : car.lateral < 0, 'recycled into a lane of its direction');
      } else if (car.direction < 0) assert.ok(car.distance < car.previousDistance, 'oncoming cars move down the course');
    }
  }
  assert.ok(recycled > 5, `oncoming cars streamed past (${recycled})`);
});

test('oncoming cars give near misses but never count as overtakes; a head-on hit is a traffic collision', () => {
  const hard = COURSES.find(course => course.traffic.oncomingLanes.length > 0)!;
  const pass = createGame('f40', 'manual', 4, 0, hard.time);
  pass.speed = 150;
  pass.gear = 3;
  pass.rpm = getRpm(pass);
  const traffic = createTraffic(4, hard.traffic);
  const target = traffic.cars.find(car => car.direction < 0)!;
  for (const car of traffic.cars) if (car !== target) car.distance = car.previousDistance = 5000;
  target.distance = target.previousDistance = target.previousDelta = 60;
  // 1 m of clearance: a near miss, no contact, no overtake.
  pass.lateral = target.lateral + 1.82 + 1.0;
  const passEvents: string[] = [];
  for (let i = 0; i < 240 && !target.passed; i++) {
    stepGame(pass, { throttle: 1, brake: 0, steer: 0, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 });
    pass.lateral = target.lateral + 1.82 + 1.0;
    for (const event of stepTraffic(traffic, pass, STEP)) passEvents.push(event.type);
  }
  assert.ok(target.passed);
  assert.equal(pass.carsPassed, 0);
  assert.equal(pass.nearMisses, 1);
  assert.ok(!passEvents.includes('collision'));
  // Same car, head on.
  const crash = createGame('f40', 'manual', 4, 0, hard.time);
  crash.speed = 150;
  crash.gear = 3;
  crash.rpm = getRpm(crash);
  target.distance = target.previousDistance = target.previousDelta = 60;
  target.passed = false;
  const events: string[] = [];
  for (let i = 0; i < 240 && !events.includes('collision'); i++) {
    crash.lateral = target.lateral;
    stepGame(crash, { throttle: 1, brake: 0, steer: 0, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 });
    crash.lateral = target.lateral;
    for (const event of stepTraffic(traffic, crash, STEP)) events.push(event.type);
  }
  assert.ok(events.includes('collision'));
  assert.equal(crash.collisions, 1);
});
