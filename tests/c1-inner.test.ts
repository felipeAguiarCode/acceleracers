import assert from 'node:assert/strict';
import test from 'node:test';
import { circuitCourses, circuitGroup, circuitsForMode, selectCircuit } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { C1_INNER, C1_RING, C1_TUNNELS } from '../src/tracks/c1Inner';
import { createFlatSample } from '../src/track';
import { createGame } from '../src/game';
import { createTraffic } from '../src/traffic';
import { rivalById } from '../src/battle/rivals';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { getHandling } from '../src/physics/handling';
import { ROLLING_START, createBattleSession, gridLanes, placeOnGrid } from '../src/battle/session';

test('C1 Inner follows the inward carriageway past the Tokyo districts to a distinct finish', () => {
  assert.ok(circuitsForMode(circuitGroup('race')).includes(C1_INNER));
  for (const group of [false, true, 'laps'] as const) assert.ok(!circuitsForMode(group).includes(C1_INNER));
  assert.ok(circuitCourses(C1_INNER).every((course) => !hasOncoming(course.traffic)));
  const track = C1_INNER.track();
  // Anchors in race order, in geographic coordinates rather than indices into the game map.
  for (const [station, longitude, latitude] of [
    [0, 139.74724, 35.65336],
    [5210, 139.77809, 35.68418],
    [7380, 139.75772, 35.6913],
    [11500, 139.73959, 35.66755],
    [13150, 139.74074, 35.65536],
  ]) {
    const point = track.sampleInto(station, createFlatSample());
    assert.ok(Math.hypot(point.x - (139.75 - longitude) * 90530, point.z - (latitude - 35.675) * 110960) < 23);
  }
  const start = track.sampleInto(0, createFlatSample());
  const finish = track.sampleInto(C1_INNER.profile.length, createFlatSample());
  assert.ok(Math.hypot(finish.x - start.x, finish.z - start.z) > 140);
  assert.equal(C1_RING - C1_INNER.profile.length, 160);
  assert.equal(C1_TUNNELS.filter((t) => t.name === 'Ginza street crossing').length, 6);
  assert.deepEqual(
    C1_TUNNELS.filter((t) => t.name !== 'Ginza street crossing').map((t) => t.name),
    ['Shiodome Tunnel', 'Kitanomaru Tunnel', 'Chiyoda Tunnel', 'Kasumigaseki Tunnel'],
  );
});

for (const id of ['c1-inner', 'wangan-west', 'yokohane-down', 'hanshin-run']) test(`the rival drives every sector of ${id} and wins at its point-to-point finish`, async () => {
  const circuit = selectCircuit(id);
  const model = createDuelModel(await initPhysics(), circuit.track());
  try {
    const profile = rivalById('nana-f');
    const player = createGame('458', id === 'c1-inner' ? 'manual' : 'auto', 1, 0, undefined, true, { rules: 'battle' });
    const rival = createGame(profile.carId, profile.transmission, 2, 0, undefined, true, { rules: 'ai' });
    const traffic = createTraffic(2, 0);
    placeOnGrid(player, rival, gridLanes(circuit.lanes, []));
    model.reset([player, rival], traffic);
    const session = createBattleSession(
      model,
      player,
      rival,
      traffic,
      circuit.track(),
      getHandling(rival.car.id),
      {
        rule: 'race',
        distance: 'full',
        difficulty: 'normal',
        rival: profile,
        rivalGrip: 1,
        oncoming: [],
        seed: 3,
      },
    );
    // A three-message thread may take longer than this road's run-up at 120 km/h.
    const conversation = 12;
    const total = conversation + ROLLING_START.countdown;
    session.rollToLine(total, conversation);
    let approach = player.distance, froze = false, alongside = false;
    assert.ok(rival.distance < player.distance);
    for (let left = total - .25; left >= ROLLING_START.countdown; left -= .25) {
      session.rollToLine(left, conversation);
      assert.ok(player.distance >= approach);
      if (player.distance === approach && player.speed === 0) {
        froze = true;
        assert.ok(Math.abs(player.yawOffset) > .1 && Math.abs(rival.yawOffset) > .2);
      }
      if (Math.abs(rival.distance - player.distance) < .1) alongside = true;
      assert.ok(rival.speed >= player.speed);
      approach = player.distance;
    }
    assert.ok(froze && alongside);
    assert.equal(rival.distance - player.distance, ROLLING_START.rivalLead);
    assert.equal(player.speed, ROLLING_START.speed);
    session.rollToLine(1);
    assert.ok(player.distance > approach && player.distance < 0);
    assert.equal(session.battle, null);
    assert.equal(player.elapsed, 0);
    for (const car of [player, rival]) {
      assert.equal(car.speed, ROLLING_START.speed);
      assert.ok(car.gear > 1 && car.rpm > 1100);
    }
    session.go();
    assert.equal(session.battle!.start, 0);
    assert.equal(session.battle!.leader, 1);
    assert.ok(Math.abs(rival.distance - player.distance - ROLLING_START.rivalLead) < .002);
    session.step({ throttle: 0, brake: 0, steer: 0, handbrake: false }, 1 / 120);
    assert.ok(player.distance > 0 && rival.distance > ROLLING_START.rivalLead);
    assert.ok(player.speed > 115 && rival.speed > 115);
    const goal = session.battle!.start + session.battle!.length;
    assert.ok(Math.abs(circuit.profile.length - goal) <= 10);
    const held = { throttle: 0, brake: 1, steer: 0, handbrake: false };
    let sector = 0;
    for (let step = 0; step < 120 * 900 && !session.battle!.outcome; step++) {
      const before = rival.distance;
      // Keep the stationary observer inside the duel's separation limit while the AI drives.
      if (rival.distance - player.distance > 150) {
        player.distance = rival.distance - 60;
        model.place(0, player);
      }
      session.step(held, 1 / 120);
      assert.ok(Math.abs(rival.distance - before) < 5);
      if (sector < circuit.stages.length && rival.distance >= circuit.stages[sector].start) sector++;
    }
    assert.equal(sector, 5);
    assert.deepEqual(session.battle!.outcome, { winner: 1, reason: 'goal' });
    assert.ok(rival.distance >= goal);
  } finally {
    model.dispose();
    selectCircuit('coast');
  }
});
