import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { createGame, collide, type GameEvent } from '../src/game';
import { createTrip, PICKUP_CALLS, TRIP_TIP } from '../src/taxiTrip';
import { createTaxiCones, stepTaxiCones } from '../src/taxiCones';

test('dispatch rotates through voiced pickup calls and four independent fare conditions', () => {
  const trips = Array.from({length: 330}, (_, seed) => createTrip(seed));
  assert.equal(new Set(trips.map(t => t.call.id)).size, PICKUP_CALLS.length);
  for (const { id } of PICKUP_CALLS) assert.ok(existsSync(`dist/assets/audio/taxi/${id}.wav`));
  assert.equal(new Set(trips.map(t => t.view().kind)).size, 4);
  const targets = trips.map(t => t.view()).filter(t => t.kind === 'drift').map(t => t.target);
  assert.ok(targets.every(n => n > 80_000));
  assert.ok(new Set(targets).size >= 4);
  for (let seed = 0; seed < 12; seed++) assert.ok(['rail','drift'].includes(createTrip(seed, false).view().kind));
});

test('only the specified contact voids a tip, including light touches and contacts during cooldown', () => {
  for (const [seed, rail, traffic, lost] of [[0, true, false, true], [0, false, true, false],
    [2, true, false, false], [2, false, true, true], [3, true, false, true], [3, false, true, true]] as const) {
    const trip = createTrip(seed);
    const state = createGame('miami-cab', 'auto', 0, 0, undefined, false, {rules:'heart'});
    state.collisionCooldown = 1;
    const events: GameEvent[] = traffic ? collide(state, 'traffic') : [];
    assert.equal(events.length, 0);
    if (rail) state.taxiRailContact = true;
    trip.update(state, events);
    trip.update({ driftPoints: 0 }, []); // after a new stage or a quiet tick
    assert.equal(trip.view().failed, lost);
    state.status = 'finished';
    trip.settle(state);
    assert.equal(trip.view().earned, lost ? 0 : TRIP_TIP);
  }
});

test('the final bank counts exactly once and timeout pays nothing', () => {
  for (const status of ['finished', 'failed'] as const) for (const short of [0, 1]) {
    const trip = createTrip(1);
    const state = createGame('miami-cab', 'auto');
    state.score = 1200;
    state.driftPoints = trip.view().target - short;
    trip.update(state, []);
    trip.settle(state);
    assert.equal(state.score, 1200);
    state.status = status;
    trip.settle(state);
    trip.settle(state);
    assert.equal(state.score, 1200 + (status === 'finished' && !short ? TRIP_TIP : 0));
  }
});

test('fork cones leave two driving lanes, react to a swept impact, bounce, settle and reset', () => {
  const forks = [{ stage: 1, start: 2700, chooseAt: 3000, end: 3600 }];
  const cones = createTaxiCones(forks);
  const car = createGame('miami-cab', 'auto');
  car.speed = 350;
  assert.ok(cones.every(c => c.distance < 3000 && c.distance >= 2880 && Math.abs(c.lateral) < 1.1));
  const first = cones[0], origin = first.distance;
  car.distance = origin + 1;
  car.lateral = -4;
  stepTaxiCones(cones, {distance: origin - 1, lateral:-4}, car, 1/60);
  assert.equal(first.moving, false);
  car.lateral = 0;
  stepTaxiCones(cones, {distance: origin - 1, lateral:0}, car, 1/60);
  assert.ok(first.moving && first.height > 0 && first.distance > origin);
  let bounced = false;
  car.distance += 180;
  for (let i = 0; i < 600; i++) {
    const falling = first.lift < 0;
    stepTaxiCones(cones, car, car, 1/60);
    if (falling && first.lift > 0) bounced = true;
  }
  assert.ok(bounced && !first.moving);
  assert.equal(first.height, 0);
  assert.ok(Math.abs(Math.cos(first.tilt)) < 0.05);
  const fresh = createTaxiCones(forks);
  assert.equal(fresh[0].distance, origin);
  assert.equal(fresh[0].tilt, 0);
  assert.equal(car.collisions, 0);
});
