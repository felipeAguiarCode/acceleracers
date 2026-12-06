import assert from 'node:assert/strict';
import test from 'node:test';
import { CARS, createGame, getRpm, type GameEvent, type GameInput, type GameState } from '../src/game.ts';
import { createTrack } from '../src/track.ts';
import { createTraffic, type TrafficState } from '../src/traffic.ts';
import { initPhysics } from '../src/physics/rapier.ts';
import { createRapierModel } from '../src/physics/vehicle.ts';

const R = await initPhysics();
const STEP = 1 / 120;
const IDLE: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const STRAIGHT = createTrack({ heading: () => 0, elevation: () => 0, start: -200, end: 6200 });
const model = createRapierModel(R, STRAIGHT);

function trafficAhead(distance: number, lateral: number, speed: number): TrafficState {
  const traffic = createTraffic(3, 1);
  const car = traffic.cars[0];
  car.distance = car.previousDistance = distance;
  car.lateral = lateral;
  car.speed = speed;
  car.previousDelta = distance;
  return traffic;
}

function scenario(options: { car?: string; speed?: number; gear?: number; lateral?: number; traffic?: TrafficState }) {
  const state: GameState = createGame(options.car ?? '458', 'manual', 5);
  state.speed = options.speed ?? 200;
  state.gear = options.gear ?? 5;
  state.rpm = getRpm(state);
  state.distance = 100;
  state.lateral = options.lateral ?? 0;
  const traffic = options.traffic ?? trafficAhead(4000, 6, 0);
  model.reset(state, traffic);
  const run = (seconds: number, input: GameInput) => {
    const events: GameEvent[] = [];
    for (let i = 0; i < Math.round(seconds / STEP); i++) events.push(...model.step(state, traffic, input));
    return events;
  };
  return { state, traffic, run };
}

test('two wheels: a gap too narrow on four wheels is clean on two (30% narrower), and the width comes back after', () => {
  // Centre-to-centre 1.8 m: the two bodies overlap 16 cm on four wheels, and clear by 13 cm leaning.
  const flat = scenario({ lateral: 2.05 - 1.8, traffic: trafficAhead(140, 2.05, 80) });
  flat.run(2.5, { ...IDLE, throttle: 0.6 });
  assert.equal(flat.state.collisions, 1, 'four wheels: it hits');

  const leaning = scenario({ lateral: 2.05 - 1.8, traffic: trafficAhead(140, 2.05, 80) });
  const start = leaning.run(STEP, { ...IDLE, throttle: 0.6, lean: true, leanDirection: -1 });
  assert.ok(start.some(event => event.type === 'two-wheel-start' && event.message === 'TWO-WHEEL DRIVING'));
  leaning.run(0.4, { ...IDLE, throttle: 0.6, lean: true });
  assert.ok(Math.abs(model.debug().width - 0.98 * 0.7) < 1e-3, `width ${model.debug().width}`);
  const passing = leaning.run(2.1, { ...IDLE, throttle: 0.6, lean: true });
  assert.equal(leaning.state.collisions, 0, 'two wheels: through the gap');
  assert.ok(!passing.some(event => event.type === 'collision'));
  assert.ok(leaning.state.distance > 140 + 2.5 * 80 / 3.6 + 10, 'actually past the car');
  const landing = leaning.run(0.3, { ...IDLE, throttle: 0.6 });
  assert.ok(landing.some(event => event.type === 'two-wheel-land'));
  assert.ok(Math.abs(model.debug().width - 0.98) < 1e-6, 'full width again');
  assert.equal(leaning.state.twoWheel.phase, 'normal');
});

test('two wheels: no artificial speed (entry keeps the pace, top speed unchanged), small brake penalty', () => {
  const plain = scenario({ speed: 150, gear: 4 });
  plain.run(0.3, { ...IDLE, throttle: 1 });
  const leanRun = scenario({ speed: 150, gear: 4 });
  leanRun.run(STEP, { ...IDLE, throttle: 1, lean: true, leanDirection: 1 });
  leanRun.run(0.3 - STEP, { ...IDLE, throttle: 1, lean: true });
  assert.ok(leanRun.state.speed <= plain.state.speed + 1e-6, 'no boost');
  assert.ok(plain.state.speed - leanRun.state.speed < 0.5, `no abrupt slow-down: ${plain.state.speed.toFixed(2)} vs ${leanRun.state.speed.toFixed(2)}`);

  // Top speed: every car reaches the same maximum on two wheels (the accel penalty fades out near the top).
  for (const car of CARS.slice(0, 6)) {
    const gears = car.gears;
    const top = (lean: boolean) => {
      const sim = scenario({ car: car.id, speed: car.maxSpeed - 25, gear: gears });
      sim.run(STEP, { ...IDLE, throttle: 1, lean, leanDirection: lean ? 1 : 0 });
      sim.run(14, { ...IDLE, throttle: 1, lean });
      return sim.state.speed;
    };
    const flatTop = top(false), leanTop = top(true);
    assert.ok(Math.abs(flatTop - leanTop) < 1, `${car.id}: ${flatTop.toFixed(1)} vs ${leanTop.toFixed(1)} km/h`);
  }

  // Braking from 200 for 1 s: a little less bite on two wheels (90%), never more.
  const brakeFlat = scenario({ speed: 200, gear: 5 });
  brakeFlat.run(1, { ...IDLE, brake: 1 });
  const brakeLean = scenario({ speed: 200, gear: 5 });
  brakeLean.run(STEP, { ...IDLE, lean: true, leanDirection: 1 });
  brakeLean.run(0.3, { ...IDLE, lean: true });
  const before = brakeLean.state.speed;
  brakeLean.run(1, { ...IDLE, brake: 1, lean: true });
  const flatLoss = 200 - brakeFlat.state.speed, leanLoss = before - brakeLean.state.speed;
  assert.ok(leanLoss < flatLoss && leanLoss > flatLoss * 0.8, `flat −${flatLoss.toFixed(1)}, lean −${leanLoss.toFixed(1)} km/h`);
});

test('two wheels: a drift trigger wins (quick exit), a severe crash knocks it down, respawn and restart reset it', () => {
  const drift = scenario({ speed: 160, gear: 4 });
  drift.run(STEP, { ...IDLE, throttle: 1, lean: true, leanDirection: 1 });
  drift.run(0.4, { ...IDLE, throttle: 1, lean: true, steer: 0.6 });
  assert.equal(drift.state.twoWheel.phase, 'active');
  // Brake tap with the throttle pinned and the wheel turned: the existing drift rules start a drift.
  drift.run(STEP, { ...IDLE, throttle: 1, brake: 1, steer: 0.7, lean: true });
  drift.run(0.15, { ...IDLE, throttle: 1, steer: 0.7, lean: true });
  assert.ok(drift.state.drifting, 'the drift still starts as before');
  assert.equal(drift.state.twoWheel.phase, 'normal', 'and the lean has come down');

  // Rear-ending a car at 200 km/h on two wheels: the usual crash (one collision, −2 s) and a fall.
  const crash = scenario({ speed: 200, gear: 5, lateral: 2.05, traffic: trafficAhead(140, 2.05, 80) });
  crash.run(STEP, { ...IDLE, throttle: 0.6, lean: true, leanDirection: 1 });
  const events = crash.run(2, { ...IDLE, throttle: 0.6, lean: true });
  assert.equal(crash.state.collisions, 1, 'existing collision rules apply, no invulnerability');
  assert.ok(events.some(event => event.type === 'two-wheel-fail'));
  assert.equal(crash.state.twoWheel.phase, 'normal');

  // A restart (new state + reset) is flat at once.
  const restart = scenario({ speed: 160 });
  restart.run(STEP, { ...IDLE, throttle: 1, lean: true, leanDirection: -1 });
  restart.run(0.4, { ...IDLE, throttle: 1, lean: true });
  model.reset(restart.state, restart.traffic);
  assert.equal(restart.state.twoWheel.phase, 'normal');
  assert.ok(Math.abs(model.debug().width - 0.98) < 1e-6);
});
