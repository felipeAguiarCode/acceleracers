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
import { HERITAGE_SKINS, heritageSkins } from '../src/content/heritageSkins';
import { paintChoices } from '../src/paints';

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
  assert.equal(CARS.length, 61);
  assert.deepEqual(CARS.map(car => car.id).sort(), fs.readdirSync(SOURCE).sort());
  assert.equal(CARS[0].id, 'f40');
  assert.equal(TAXI_MODE_AVAILABLE, false);
  assert.equal(TAXIS.length, 0);
  for (const car of CARS) {
    assert.equal(car.modelPath, 'cars/' + car.id + '.js');
    assert.equal(car.procedural, true);
    const jaguar = car.id === 'jaguar-vision-gt-coupe';
    assert.ok(fs.existsSync(path.join(SOURCE, car.id, jaguar ? 'src/main.ts' : 'src/car.ts')), car.id);
    assert.ok(jaguar ? fs.existsSync(path.join(DIST, 'assets/cars/jaguar-vision-gt-coupe.glb.gz')) && engineSoundOf(car.id) === 'electric'
      : ENGINE_PROFILES[engineSoundOf(car.id)], car.id);
    assert.ok(getHandling(car.id).wheelbase > 2, car.id);
    assert.equal(car.gears - 1, car.shiftSpeeds.length, car.id);
    assert.ok(car.shiftSpeeds.every((v, i, shifts) => !i || v > shifts[i - 1]), car.id);
  }
  assert.deepEqual(fs.readdirSync(path.join(DIST, 'assets/models')).sort(),
    TRAFFIC_CARS.map(car => path.basename(car.modelPath)).sort());
  assert.equal(carTitle(CARS.find(car => car.id === 'porsche-930')!), 'Porsche 911 Turbo 930');
  assert.deepEqual(vehicleSkins('porsche-917k').slice(0, 2).map(skin => skin.id), ['original', 'livery']);
  assert.ok(vehicleEditions('ferrari-enzo').some(edition => edition.id === 'display'));
  assert.ok(vehicleOptions('toyota-mr2-aw11').some(option => option.id === 'roof'));
});

test('the garage offers the supplied skins for each new car and distinct heritage designs for the earlier fleet', () => {
  const authored: Record<string, string[]> = {
    'bmw-m3-gtr-e46': ['wanted', 'motorsport'], 'alpine-vision-gt': ['gulf', 'noir'],
    'mercedes-amg-vision-gt': ['petrol', 'red'], 'jaguar-vision-gt-coupe': ['british', 'heritage'],
    'lambo-v12-vision-gt': ['arancio', 'corsa'], 'mazda-lm55-vision-gt': ['renown', 'soul'],
    'mclaren-ultimate-vision-gt': ['gulf', 'noir'], 'peugeot-l750r-vision-gt': ['heritage', 'krypto'],
    'celero-gt': ['teku', 'apex'], 'chicane': ['team', 'sakura'], 'hollowback': ['pulse', 'rally'], 'twin-mill': ['teku', 'metal'], 'porsche-917-rsai': ['gulf', 'hippie'],
    'eclipse-1995': ['brian', 'ralliart'], 'impreza-wrx': ['han', 'rally'], 'rx7-veilside': ['han', 'renown'],
    'skyline-r32': ['godzilla', 'calsonic'], 'skyline-r33': ['nismo', 'pennzoil'],
    'charger-1970': ['toretto'], 'civic-ek9': ['spoon', 'mugen'], 'fusca-1967': ['rally', 'black'], 'uno-mille': ['fiber', 'rescue'],
  };
  const options: Record<string, string[]> = {
    'bmw-m3-gtr-e46': ['wing', 'rims', 'rimsAlt'], 'alpine-vision-gt': ['wing', 'rims', 'rimsAlt'],
    'mercedes-amg-vision-gt': ['wing', 'rims', 'rimsAlt'], 'jaguar-vision-gt-coupe': [],
    'lambo-v12-vision-gt': ['wing', 'rims', 'rimsAlt'], 'mazda-lm55-vision-gt': ['wing', 'rims', 'rimsAlt'],
    'mclaren-ultimate-vision-gt': ['wing', 'rims', 'rimsAlt'], 'peugeot-l750r-vision-gt': ['wing', 'rims', 'rimsAlt'],
    'celero-gt': ['wing', 'rims', 'rimsAlt'], 'chicane': ['wing', 'rims', 'rimsAlt'], 'hollowback': ['wing', 'rims', 'rimsAlt'], 'twin-mill': ['wing', 'rims', 'rimsAlt'], 'porsche-917-rsai': ['wing', 'rims', 'rimsAlt'],
    'charger-1970': ['rims'], 'civic-ek9': ['wing', 'rims', 'rimsAlt'],
    'fusca-1967': ['roof', 'rims', 'rimsAlt'], 'uno-mille': ['ladder', 'rims', 'rimsAlt'],
  };
  assert.deepEqual(Object.keys(HERITAGE_SKINS).sort(), CARS.filter(car => !authored[car.id]).map(car => car.id).sort());
  const ids = new Set<string>();
  const labels = new Set<string>();
  const drawings = new Set<string>();
  for (const car of CARS) {
    assert.equal(vehicleSkins(car.id)[0].id, 'original');
    if (authored[car.id]) {
      const skins = vehicleSkins(car.id).slice(1);
      assert.deepEqual(skins.map(skin => skin.id), authored[car.id]);
      assert.ok(skins.every(skin => skin.fixedPaint));
      assert.deepEqual(vehicleOptions(car.id).map(option => option.id), options[car.id] ?? ['wing', 'rims']);
      assert.ok(vehicleEditions(car.id).some(edition => edition.id === 'display'));
      continue;
    }
    const designs = heritageSkins(car.id);
    assert.equal(designs.length, 2, car.id);
    assert.deepEqual(vehicleSkins(car.id).slice(-2), designs, car.id);
    for (const design of designs) {
      assert.ok(!ids.has(design.id) && !labels.has(design.label), design.id);
      const drawing = JSON.stringify([design.side, design.top]);
      assert.ok(!drawings.has(drawing), design.id);
      assert.ok(design.side.length > 0 && design.top.length > 0, design.id);
      for (const [ink] of [...design.side, ...design.top]) assert.ok(design.inks[ink], design.id);
      if (design.mark) assert.ok(design.inks[design.mark[4]], design.id);
      assert.deepEqual(paintChoices(car, { edition: 'original', skin: design.id, options: {} }), [null]);
      ids.add(design.id);
      labels.add(design.label);
      drawings.add(drawing);
    }
  }
  assert.equal(ids.size, 78);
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
