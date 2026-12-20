import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { circuitCourses, circuitGroup, circuitsForMode, selectCircuit } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { C1_INNER, C1_RING, C1_TUNNELS } from '../src/tracks/c1Inner';
import { createFlatSample, getRoadSample, roadPoint } from '../src/track';
import { frameRollingIntro, rollingIntroAt, type RollingShot } from '../src/render/rollingIntroCamera';
import { rollingIntroSoundsAt } from '../src/ui/rivalCard';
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

test('the rolling camera closes on the rival, keeps it in frame and reverses to show the pass', () => {
  selectCircuit('c1-inner');
  try {
    const player = createGame('toyota-supra', 'manual', 1);
    const rival = createGame('honda-nsx', 'auto', 2);
    for (const aspect of [4 / 3, 16 / 9]) for (const side of [-1, 1]) {
      const camera = new PerspectiveCamera(54, aspect, .1, 2000);
      player.lateral = side * 2;
      rival.lateral = -player.lateral;
      function frame(time: number, gap: number, framing?: Pick<RollingShot, 'variant' | 'pass'>) {
        player.distance = 500 + 50 * time;
        rival.distance = player.distance + gap;
        const road = getRoadSample(rival.distance);
        const subject = roadPoint(road, rival.lateral);
        frameRollingIntro(camera, { ...framing, time, passIn: 7 - time }, player, rival,
          roadPoint(getRoadSample(player.distance), player.lateral), subject);
        camera.updateMatrixWorld();
        const screen = subject.clone().project(camera);
        assert.ok(Math.abs(screen.x) < .85 && Math.abs(screen.y) < .8 && screen.z > 0 && screen.z < 1);
        return { range: camera.position.distanceTo(subject), heading: camera.getWorldDirection(new Vector3()).dot(road.forward) };
      }
      const opening = frame(0, -15);
      const close = frame(2.5, -1);
      assert.ok(opening.range > close.range * 2.5 && close.heading < -.45);
      assert.ok(frame(8.5, 7).heading > .7);
      const overhead = frame(2.5, -1, { variant: 'overhead' });
      const rear = frame(2.5, -1, { variant: 'rear-wheel' });
      assert.ok(Math.abs(overhead.heading) < .75 && rear.heading > .7);
      assert.ok(frame(8.5, 7, { variant: 'rear-wheel' }).heading > .7);
      for (let index = 0; index < 24; index++) {
        const framing = rollingIntroAt(index);
        frame(0, -15, framing);
        frame(1.2, -8, framing);
        frame(2.5, -1, framing);
        frame(7.1, 1, framing);
        frame(8.5, 7, framing);
      }
    }
  } finally { selectCircuit('coast'); }
});

test('rolling intros cycle through distinct camera combinations and engine and pass words', () => {
  const shots = Array.from({ length: 24 }, (_, index) => rollingIntroAt(index));
  assert.equal(new Set(shots.map(shot => shot.variant)).size, 8);
  assert.equal(new Set(shots.map(shot => shot.pass)).size, 3);
  assert.equal(new Set(shots.map(shot => `${shot.variant}/${shot.pass}`)).size, 24);
  const sounds = Array.from({ length: 143 }, (_, index) => rollingIntroSoundsAt(index));
  assert.equal(new Set(sounds.map(sound => sound.engine)).size, 11);
  assert.equal(new Set(sounds.map(sound => sound.pass)).size, 13);
  assert.equal(new Set(sounds.map(sound => `${sound.engine}/${sound.pass}`)).size, 143);
});

for (const id of ['c1-inner', 'wangan-west', 'yokohane-down', 'hanshin-run', 'kasumi-expressway', 'aonami-crossway', 'yukimine', 'valbrume', 'forja-solar']) test(`the rival drives every sector of ${id} and wins at its point-to-point finish`, async () => {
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
        rival: profile,
        oncoming: [],
        seed: 3,
      },
    );
    // A long thread uses the tracking shot, followed by the last three seconds of the actual grid approach.
    const conversation = 12;
    const total = conversation + ROLLING_START.countdown;
    session.rollToLine(total, conversation);
    const cruise = ROLLING_START.speed / 3.6;
    assert.equal(player.speed, ROLLING_START.speed);
    assert.ok(rival.distance < player.distance - 12 && Math.abs(rival.yawOffset) > .1);
    let previous = player.distance, previousRival = rival.distance, alongside = false;
    for (let left = total - .25; left > ROLLING_START.countdown; left -= .25) {
      session.rollToLine(left, conversation);
      assert.ok(Math.abs(player.distance - previous - cruise * .25) < .001);
      assert.ok(rival.distance - previousRival >= cruise * .25 - .001);
      assert.ok(player.speed === ROLLING_START.speed && rival.speed >= player.speed);
      assert.ok(player.distance >= circuit.track().start && rival.distance <= circuit.track().end);
      if (Math.abs(rival.distance - player.distance) < .1) alongside = true;
      previous = player.distance;
      previousRival = rival.distance;
    }
    assert.ok(alongside && rival.distance > player.distance);
    for (let left = ROLLING_START.countdown; left > 0; left -= .25) {
      session.rollToLine(left, conversation);
      assert.ok(Math.abs(player.distance + cruise * left) < .001);
      assert.equal(rival.distance - player.distance, ROLLING_START.rivalLead);
    }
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
    assert.equal(goal, circuit.profile.length);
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
    assert.equal(sector, circuit.stages.length);
    assert.deepEqual(session.battle!.outcome, { winner: 1, reason: 'goal' });
    assert.ok(rival.distance >= goal);
  } finally {
    model.dispose();
    selectCircuit('coast');
  }
});
