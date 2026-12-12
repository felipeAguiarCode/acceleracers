import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTUMN_LAP, AUTUMN_RING, RACE_LAPS, raceLap } from '../src/autumnRing';
import { circuitForMode, circuitsForMode, selectCircuit } from '../src/circuits';
import { createFlatSample } from '../src/track';
import { createBattleSession, gridLanes, placeOnGrid } from '../src/battle/session';
import { rivalById } from '../src/battle/rivals';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { getHandling } from '../src/physics/handling';
import { createGame } from '../src/game';
import { createTraffic } from '../src/traffic';

test('Race owns its catalogue and the timing line is continuous for either driver on every lap', () => {
  assert.deepEqual(circuitsForMode('laps').map(c => c.id), ['autumn-ring-mini','nurburgring-gp','monaco','suzuka']);
  const races = circuitsForMode('laps');
  assert.deepEqual(races.map(c => c.lapLength), [1281,5148,3337,5807]);
  for (const c of races) {
    for (const group of [false,true]) assert.notEqual(circuitForMode(c.id,group),c);
    const lap = c.lapLength!, track = c.track();
    assert.equal(c.profile.length,3*lap);
    for (const d of [-1,0,1,lap-0.5]) {
      const a = track.sampleInto(d,createFlatSample()), b = track.sampleInto(d+lap,createFlatSample());
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6,c.id+' timing seam');
    }
  }
  assert.equal(circuitForMode('coast', 'laps'), AUTUMN_RING);
  const t = AUTUMN_RING.track();
  const a = createFlatSample(), b = createFlatSample();
  let min = Infinity, max = -Infinity;
  for (let d = -10; d <= AUTUMN_LAP + 12; d += 2) {
    t.sampleInto(d, a); t.sampleInto(d + AUTUMN_LAP, b);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6);
    min = Math.min(min, a.y); max = Math.max(max, a.y);
    for (const hint of [d - 2, d + 2]) {
      const projected = t.project(b.x, b.z, hint + AUTUMN_LAP);
      assert.ok(Math.abs(projected.distance - d - AUTUMN_LAP) < 0.01);
    }
  }
  assert.ok(Math.abs(max - min - 16.2) < 0.01);
  assert.deepEqual([-1, 0, 1280.9, 1281, 2562, 3843].map(d => raceLap(d, AUTUMN_LAP)), [1,1,1,2,3,3]);
});

test('the two paths cross at Suzuka without contacting the other car or its rails', async () => {
  const course = selectCircuit('suzuka'), track = course.track();
  const model = createDuelModel(await initPhysics(),track);
  try {
    const distances = [2322.5,4691.25];
    const [under,over] = distances.map(s => track.sampleInto(s,createFlatSample()));
    assert.ok(Math.hypot(under.x-over.x,under.z-over.z)<0.1);
    assert.ok(over.y-under.y>10);
    const cars = distances.map(s => {
      const car = createGame('458','auto',1,0,undefined,true,{ rules:'battle' });
      car.distance=s-12; car.speed=72; car.gear=2; return car;
    });
    const traffic = createTraffic(1,0), coast = {throttle:0,brake:0,steer:0,handbrake:false};
    model.reset(cars,traffic);
    for (let frame=0; frame<135; frame++) {
      const update=model.step(cars,traffic,[coast,coast],1/120);
      assert.equal(update.contacts.length,0);
      for (const car of cars) assert.equal(car.scraping,false);
    }
    cars.forEach((car,i)=>assert.ok(car.distance>distances[i]+6));
  } finally { model.dispose(); selectCircuit('coast'); }
});

for (const entry of circuitsForMode('laps')) test('a real rival completes three laps of '+entry.name, async () => {
  const circuit = selectCircuit(entry.id), lap = circuit.lapLength!;
  const model = createDuelModel(await initPhysics(), circuit.track());
  try {
    const profile = rivalById('nana-f');
    const player = createGame('458', 'auto', 1, 0, undefined, true, { rules: 'battle' });
    const rival = createGame(profile.carId, profile.transmission, 2, 0, undefined, true, { rules: 'ai' });
    const traffic = createTraffic(2, 0);
    placeOnGrid(player, rival, gridLanes(circuit.lanes, []));
    model.reset([player, rival], traffic);
    const run = createBattleSession(model, player, rival, traffic, circuit.track(), getHandling(rival.car.id),
      { rule: 'laps', distance: 'short', difficulty: 'normal', rival: profile, rivalGrip: 1, oncoming: [], seed: 3 });
    run.go();
    assert.equal(run.battle!.length, RACE_LAPS * lap);
    const crossed = new Set<number>();
    for (let i = 0; i < 120 * Math.ceil(lap / 3) && !run.battle!.outcome; i++) {
      const before = rival.distance;
      run.step({ throttle: 0, brake: 1, steer: 0, handbrake: false }, 1/120);
      assert.ok(Math.abs(rival.distance - before) < 5, 'progress stays continuous at the line');
      crossed.add(raceLap(rival.distance, lap));
    }
    assert.deepEqual([...crossed], [1,2,3], 'rival distance '+rival.distance);
    assert.deepEqual(run.battle!.outcome, {winner: 1, reason: 'goal'});
  } finally {
    model.dispose(); selectCircuit('coast');
  }
});
