import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARS, TAXIS, TAXI_MODE_AVAILABLE, carTitle, createGame, engineSoundOf, getRpm, shiftGear, type GameEvent } from '../src/game';
import { TRAFFIC_CARS } from '../src/trafficFleet';
import { createTraffic } from '../src/traffic';
import { getHandling } from '../src/physics/handling';
import { ENGINE_PROFILES } from '../src/audio/engine';
import { STYLE_RANKS, createSkillChain, stepSkills } from '../src/skills';
import { initPhysics } from '../src/physics/rapier';
import { createRapierModel } from '../src/physics/vehicle';
import { createTrack } from '../src/track';
import { vehicleEditions, vehicleOptions, vehicleSkins } from '../src/content/vehicleSetup';

const DIST = path.resolve(import.meta.dirname, '..', 'dist');
const SOURCE = path.resolve(import.meta.dirname, '..', 'source-assets/procedural-cars/vehicles');
function glbMetadata(file: string) {
  const bytes = fs.readFileSync(file);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')) as {
    nodes: { name?: string; mesh?: number; translation?: number[] }[];
    scene?: number;
    scenes: { extras?: { trafficRefined?: boolean } }[];
    materials: { name?: string; alphaMode?: string }[];
    meshes: { primitives: { material?: number; attributes: { POSITION: number; NORMAL?: number } }[] }[];
    accessors: { count: number; min: number[]; max: number[] }[];
  };
}

function glbNodeNames(file: string): string[] {
  return (glbMetadata(file).nodes ?? []).map(node => node.name ?? '');
}

test('traffic uses dedicated light models and their own dimensions, including large vehicles', () => {
  const traffic = createTraffic(73451, 24);
  assert.equal(new Set(traffic.cars.map(car => car.carId)).size, TRAFFIC_CARS.length);
  const credits = JSON.parse(fs.readFileSync(path.join(DIST, 'assets/vehicle-credits.json'), 'utf8')) as { vehicles: { id: string; files: { url: string; role: string }[] }[] };
  for (const car of TRAFFIC_CARS) {
    assert.ok(!CARS.some(garage => garage.id === car.id || garage.modelPath === car.modelPath), car.id);
    const file = path.join(DIST, car.modelPath);
    const model = glbMetadata(file);
    assert.ok(model.scenes[model.scene ?? 0]?.extras?.trafficRefined, `${car.id}: dimensions baked into the mesh`);
    const trim = model.nodes.find(node => node.name === 'Traffic details');
    assert.equal(model.meshes[trim?.mesh ?? -1]?.primitives.length, 1, `${car.id}: one batch for trim`);
    for (const label of ['FL', 'FR', 'RL', 'RR']) {
      const wheels = model.nodes.filter(node => node.name === `rc_wheel_${label}`);
      assert.equal(wheels.length, 1, `${car.id}: ${label}`);
      const wheel = wheels[0];
      assert.ok(wheel.mesh !== undefined && wheel.translation, `${car.id}: ${label} hub`);
      const bounds = model.meshes[wheel.mesh].primitives.map(primitive => model.accessors[primitive.attributes.POSITION]);
      const bottom = Math.min(...bounds.map(box => box.min[1]));
      const height = Math.max(...bounds.map(box => box.max[1])) - bottom;
      const depth = Math.max(...bounds.map(box => box.max[2])) - Math.min(...bounds.map(box => box.min[2]));
      assert.ok(Math.abs(height - depth) < 0.012, `${car.id}: ${label} circular tire`);
      assert.ok(Math.abs(bottom + wheel.translation[1]) < 0.012, `${car.id}: ${label} road contact`);
    }
    assert.ok(fs.statSync(file).size < 200_000, `${car.id}: instanced mesh budget`);
    assert.ok(credits.vehicles.find(entry => entry.id === car.id)?.files.some(asset => asset.url === `/${car.modelPath}` && asset.role === 'traffic'));
    const logical = traffic.cars.find(vehicle => vehicle.carId === car.id)!;
    assert.deepEqual([logical.width, logical.height, logical.length], [car.width, car.height, car.length]);
  }
  assert.ok(TRAFFIC_CARS.some(car => car.length >= 7 && car.width > 2.2));
});

test('the best style rank of the race survives the chain being lost', () => {
  const state = createGame('458', 'manual', 7);
  state.speed = 180;
  state.drifting = true;
  state.slip = 0.6;
  const chain = createSkillChain();
  assert.equal(chain.bestRank, -1);
  const kinds = ['brake', 'downshift', 'flick', 'button'] as const;
  for (let i = 0; i < 16; i++) {
    state.driftEntryKind = kinds[i % kinds.length];
    stepSkills(chain, state, null, [i % 2 ? { type: 'drift-transfer' } : { type: 'drift-start' }], 1 / 120);
    for (let t = 0; t < 0.5; t += 1 / 120) stepSkills(chain, state, null, [], 1 / 120);
  }
  const reached = chain.rank;
  assert.ok(reached >= 2, `rank ${reached}`);
  assert.equal(chain.bestRank, reached);
  const crash: GameEvent = { type: 'collision', message: 'x' };
  stepSkills(chain, state, null, [crash], 1 / 120);
  assert.ok(chain.rank < reached, `rank after crash ${chain.rank}`);
  assert.equal(chain.bestRank, reached);
  assert.ok(chain.bestRank < STYLE_RANKS.length);
});


test('the garage registers every original source once and the traffic fleet stays separate', () => {
  assert.equal(CARS.length, 31);
  assert.deepEqual(CARS.map(car => car.id).sort(), fs.readdirSync(SOURCE).sort());
  assert.equal(CARS[0].id, 'f40');
  assert.equal(TAXI_MODE_AVAILABLE, false);
  assert.equal(TAXIS.length, 0);
  for (const car of CARS) {
    assert.equal(car.modelPath, 'cars/' + car.id + '.js');
    assert.equal(car.procedural, true);
    assert.ok(fs.existsSync(path.join(SOURCE, car.id, 'src/car.ts')), car.id);
    assert.ok(ENGINE_PROFILES[engineSoundOf(car.id)], car.id);
    assert.ok(getHandling(car.id).wheelbase > 2, car.id);
    assert.equal(car.gears - 1, car.shiftSpeeds.length, car.id);
    assert.ok(car.shiftSpeeds.every((v, i, shifts) => !i || v > shifts[i - 1]), car.id);
  }
  assert.deepEqual(fs.readdirSync(path.join(DIST, 'assets/models')).sort(),
    TRAFFIC_CARS.map(car => path.basename(car.modelPath)).sort());
  assert.equal(carTitle(CARS.find(car => car.id === 'porsche-930')!), 'Porsche 911 Turbo 930');
  assert.deepEqual(vehicleSkins('porsche-917k').map(skin => skin.id), ['original', 'livery']);
  assert.ok(vehicleEditions('ferrari-enzo').some(edition => edition.id === 'display'));
  assert.ok(vehicleOptions('toyota-mr2-aw11').some(option => option.id === 'roof'));
});

test('all cars reach their last gear and stay within the arcade calibration', async () => {
  const physics = await initPhysics();
  const line = createTrack({ heading: () => 0, elevation: () => 0, start: -200, end: 4500 });
  const curve = createTrack({ heading: d => -.003 * Math.max(0, d), elevation: () => 0, start: -200, end: 1200 });
  const straight = createRapierModel(physics, line);
  const corner = createRapierModel(physics, curve);
  const times: number[] = [];
  const distances: number[] = [];
  for (const car of CARS) {
    for (const transmission of ['auto', 'manual'] as const) {
      const traffic = createTraffic(123, 0);
      const state = createGame(car.id, transmission, 123, 0, undefined, true);
      straight.reset(state, traffic);
      let time = 0;
      for (let step = 0; step < 3600; step++) {
        if (transmission === 'manual' && state.rpm >= car.shiftRpm && state.gear < car.gears) shiftGear(state, 1);
        straight.step(state, traffic, { throttle: 1, brake: 0, steer: 0, handbrake: false });
        if (!time && state.speed >= 200) time = (step + 1) / 120;
      }
      assert.ok(time > 0 && state.speed >= 310 && state.speed <= 324.01, car.id);
      assert.equal(state.gear, car.gears, car.id);
      times.push(time);
    }
    const traffic = createTraffic(123, 0);
    const state = createGame(car.id, 'manual', 123, 0, undefined, true);
    state.distance = 80;
    state.speed = 150;
    state.gear = 3;
    state.rpm = getRpm(state);
    corner.reset(state, traffic);
    for (let step = 0; step < 360; step++) {
      const steer = Math.max(-1, Math.min(1, -.22 - state.lateral * .08 + state.yawOffset * 1.5));
      const events = corner.step(state, traffic, { throttle: .4, brake: 0, steer, handbrake: false });
      assert.ok(events.every(event => event.type !== 'collision'), car.id);
    }
    distances.push(state.distance - 80);
  }
  for (const measures of [times, distances]) {
    measures.sort((a, b) => a - b);
    const median = (measures[Math.floor((measures.length - 1) / 2)] + measures[Math.floor(measures.length / 2)]) / 2;
    assert.ok(measures.every(value => Math.abs(value / median - 1) <= .05), JSON.stringify(measures));
  }
});
