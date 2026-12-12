import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARS, carTitle, createGame, engineSoundOf, type GameEvent } from '../src/game';
import { TRAFFIC_CARS } from '../src/trafficFleet';
import { createTraffic } from '../src/traffic';
import { HANDLING, getHandling } from '../src/physics/handling';
import { ENGINE_PROFILES } from '../src/audio/engine';
import { STYLE_RANKS, createSkillChain, stepSkills } from '../src/skills';

const DIST = path.resolve(import.meta.dirname, '..', 'dist');

test('the garage has 68 cars from eleven makers, with unique ids and Ferrari first', () => {
  assert.equal(CARS.length, 68);
  assert.equal(new Set(CARS.map(car => car.id)).size, CARS.length);
  assert.equal(CARS[0].id, 'f40');
  assert.deepEqual([...new Set(CARS.map(car => car.brand))], ['Ferrari', 'Lamborghini', 'McLaren', 'Toyota', 'Mazda', 'Nissan', 'Honda', 'Porsche', 'Miami Cab', 'Police', 'BMW']);
  assert.equal(CARS.filter(car => car.brand === 'Ferrari').length, 18);
  assert.equal(CARS.filter(car => car.brand === 'Nissan').length, 9);
  assert.equal(CARS.filter(car => car.brand === 'Mazda').length, 4);
  assert.equal(CARS.filter(car => car.brand === 'Lamborghini').length, 7);
  assert.equal(CARS.filter(car => car.brand === 'Police').length, 7);
  assert.deepEqual(CARS.filter(car => car.brand === 'BMW').map(car => car.id), ['bmw-m2', 'bmw-m4', 'bmw-m5']);
  for (const id of ['ferrari-360-spider', 'ferrari-f50', 'mclaren-artura', 'mclaren-gt']) assert.ok(CARS.some(car => car.id === id), id);
  for (const id of ['nissan-skyline-r33', 'honda-civic-ek9', 'honda-nsx-na2', 'ferrari-250gto', 'ferrari-enzo']) assert.ok(CARS.some(car => car.id === id), id);
  for (const id of ['ferrari-testarossa', 'ferrari-512tr', 'ferrari-288gto', 'ferrari-dino', 'ferrari-dino-gts', 'ferrari-166mm', 'lamborghini-countach', 'lamborghini-countach-qv', 'lamborghini-diablo', 'nissan-silvia-s13', 'nissan-180sx', 'mazda-rx7-fd', 'honda-nsx', 'porsche-930']) assert.ok(CARS.some(car => car.id === id), id);
  assert.ok(CARS.some(car => car.id === 'toyota-ae86' && car.name === 'Sprinter Trueno GT-APEX'));
});

/** Read the metadata of a binary glTF without unpacking its geometry. */
function glbMetadata(file: string) {
  const bytes = fs.readFileSync(file);
  const length = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')) as {
    nodes: { name?: string; mesh?: number; translation?: number[] }[];
    scene?: number;
    scenes: { extras?: { trafficRefined?: boolean } }[];
    materials: { name?: string; alphaMode?: string }[];
    meshes: { primitives: { material?: number; attributes: { POSITION: number } }[] }[];
    accessors: { min: number[]; max: number[] }[];
  };
}

function glbNodeNames(file: string): string[] {
  return (glbMetadata(file).nodes ?? []).map(node => node.name ?? '');
}

test('the Diablo SV retains its windows and spins only the authored wheel parts at every detail level', () => {
  for (const suffix of ['', '-lod', '-lod-ultra']) {
    const model = glbMetadata(path.join(DIST, 'assets', 'models', 'lamborghini-diablo' + suffix + '.glb'));
    const glass = model.materials.findIndex(m => m.name === 'Glas_MAT' && m.alphaMode === 'BLEND');
    assert.ok(glass >= 0 && model.meshes.some(m => m.primitives.some(p => p.material === glass)), 'glazing ' + suffix);
    for (const corner of ['FL', 'FR', 'RL', 'RR']) {
      const node = model.nodes.find(n => n.name === 'rc_wheel_' + corner);
      assert.ok(node?.mesh !== undefined);
      for (const part of model.meshes[node.mesh].primitives) {
        assert.equal(model.materials[part.material!].name, 'Wheel_MAT', 'bodywork must stay fixed');
      }
    }
  }
});

test('the Japanese cars, the classics and the Objaverse batch ship four separate wheel nodes (they spin in game) and a repaintable body', () => {
  for (const id of ['toyota-ae86', 'toyota-supra', 'nissan-skyline-r34', 'nissan-silvia-s13', 'ferrari-testarossa', 'ferrari-512tr', 'ferrari-288gto', 'ferrari-dino', 'ferrari-dino-gts', 'ferrari-166mm', 'lamborghini-countach', 'lamborghini-countach-qv',
    'mazda-rx7-fc', 'mazda-rx7-fd', 'mazda-rx7-street', 'mazda-mx5-na', 'nissan-fairlady-240z', 'nissan-skyline-r32', 'nissan-silvia-s14', 'nissan-180sx', 'nissan-sileighty', 'nissan-300zx', 'honda-nsx', 'porsche-930']) {
    const car = CARS.find(candidate => candidate.id === id)!;
    for (const file of [car.modelPath, car.modelPath.replace('.glb', '-lod.glb')]) {
      const names = glbNodeNames(path.join(DIST, file));
      for (const wheel of ['FL', 'FR', 'RL', 'RR']) assert.ok(names.includes(`rc_wheel_${wheel}`), `${file}: rc_wheel_${wheel}`);
      const bytes = fs.readFileSync(path.join(DIST, file));
      assert.ok(bytes.includes(Buffer.from('"rc_paint"')), `${file}: paint material`);
    }
    assert.ok(!car.fixedPaint);
  }
});

test('the 911 (race livery), the Diablo SV, the yellow cab and the police cars spin four wheels and keep their baked paint', () => {
  for (const id of ['porsche-911', 'lamborghini-diablo', 'miami-cab', ...CARS.filter(car => car.brand === 'Police').map(car => car.id)]) {
    const car = CARS.find(candidate => candidate.id === id)!;
    assert.ok(car.fixedPaint, `${id}: the livery is in the texture`);
    for (const file of [car.modelPath, car.modelPath.replace('.glb', '-lod.glb')]) {
      const names = glbNodeNames(path.join(DIST, file));
      for (const wheel of ['FL', 'FR', 'RL', 'RR']) assert.ok(names.includes(`rc_wheel_${wheel}`), `${file}: rc_wheel_${wheel}`);
    }
  }
});

test('every car model (player and LOD) has exactly one node per wheel, so every car, rival and traffic car spins its wheels', () => {
  for (const car of CARS) {
    for (const file of [car.modelPath, car.modelPath.replace('.glb', '-lod.glb')]) {
      const names = glbNodeNames(path.join(DIST, file));
      for (const wheel of ['FL', 'FR', 'RL', 'RR']) assert.equal(names.filter(name => name === `rc_wheel_${wheel}`).length, 1, `${file}: rc_wheel_${wheel}`);
    }
  }
});

test('every car has its own handling, an engine sound and both model files', () => {
  for (const car of CARS) {
    assert.ok(HANDLING[car.id], `${car.id}: handling`);
    assert.equal(getHandling(car.id), HANDLING[car.id]);
    assert.ok(ENGINE_PROFILES[engineSoundOf(car.id)], `${car.id}: engine sound ${engineSoundOf(car.id)}`);
    for (const file of [car.modelPath, car.modelPath.replace('.glb', '-lod.glb')]) {
      const bytes = fs.readFileSync(path.join(DIST, file));
      assert.equal(bytes.subarray(0, 4).toString('latin1'), 'glTF', `${file} is a binary glTF`);
    }
    // Coupés and supercars are 4 to 5 m long, the 1948 barchetta 3.6 m; the American sedans (cab, police) up to 5.4 m.
    assert.ok(car.length > 3.5 && car.length < 5.5, `${car.id}: length ${car.length}`);
    // A game built on any car starts and runs its gearbox.
    const state = createGame(car.id, 'auto', 3);
    assert.equal(state.car.id, car.id);
  }
});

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

test('car titles do not repeat a word shared by the brand and the name', () => {
  const title = (id: string) => carTitle(CARS.find(car => car.id === id)!);
  assert.equal(title('miami-cab'), 'Miami Cab 2001');
  assert.equal(title('police-saba'), "Police Saba V12 '95");
  assert.equal(title('porsche-911'), 'Porsche 911 Carrera RS');
  assert.equal(carTitle({ brand: 'Cab', name: 'Cab' }), 'Cab Cab');
});

test('the Lexyc16 AE86 ships without the fictional shop lettering and with blank plates', () => {
  const bytes = fs.readFileSync(path.join(DIST, 'assets/models/toyota-ae86.glb'));
  assert.ok(!bytes.includes(Buffer.from('tofu_shop')), 'door lettering removed');
  const credits = JSON.parse(fs.readFileSync(path.join(DIST, 'assets/vehicle-credits.json'), 'utf8')) as { vehicles: { id: string; artist: string; license: string }[] };
  for (const id of ['toyota-ae86', 'mazda-rx7-fd', 'nissan-skyline-r32', 'honda-nsx', 'porsche-930']) {
    const entry = credits.vehicles.find(vehicle => vehicle.id === id)!;
    assert.equal(entry.artist, 'Lexyc16');
    assert.equal(entry.license, 'CC BY 4.0');
  }
  assert.equal(credits.vehicles.find(vehicle => vehicle.id === 'ferrari-166mm')!.artist, 'SantyFrow');
  // The 1972 Dino 246 GTS (targa spider) is a conversion of Pajac14's CC BY Dino 246: credited to the same author.
  const gts = credits.vehicles.find(vehicle => vehicle.id === 'ferrari-dino-gts')!;
  assert.equal(gts.artist, 'Pajac14');
  assert.equal(gts.license, 'CC BY 4.0');
  assert.equal(credits.vehicles.filter(vehicle => CARS.some(car => car.id === vehicle.id)).length, CARS.length);
});

test('R246: the MX-5 NA (Lexyc16) and the street RX-7 FD (wallon) are realistic, credited, light enough and free of tyre-brand lettering', () => {
  const credits = JSON.parse(fs.readFileSync(path.join(DIST, 'assets/vehicle-credits.json'), 'utf8')) as { vehicles: { id: string; artist: string; license: string; sourceUrl: string; files: { role: string; triangles: number; bytes: number }[] }[] };
  const ids = credits.vehicles.map(vehicle => vehicle.id);
  // Listed next to the other rotary Mazdas, like the garage.
  assert.deepEqual(ids.slice(ids.indexOf('mazda-rx7-fc'), ids.indexOf('mazda-rx7-fc') + 4), ['mazda-rx7-fc', 'mazda-rx7-fd', 'mazda-rx7-street', 'mazda-mx5-na']);
  assert.deepEqual(CARS.filter(car => car.brand === 'Mazda').map(car => car.id), ['mazda-rx7-fc', 'mazda-rx7-fd', 'mazda-rx7-street', 'mazda-mx5-na']);
  for (const [id, artist] of [['mazda-mx5-na', 'Lexyc16'], ['mazda-rx7-street', 'wallon']] as const) {
    const entry = credits.vehicles.find(vehicle => vehicle.id === id)!;
    assert.equal(entry.artist, artist);
    assert.equal(entry.license, 'CC BY 4.0');
    assert.match(entry.sourceUrl, /^https:\/\/sketchfab\.com\/3d-models\//);
    const player = entry.files.find(file => file.role === 'player')!;
    const lod = entry.files.find(file => file.role === 'lod')!;
    // Detailed (no toy car), yet no heavier than the other player models; a light LOD for traffic and previews.
    assert.ok(player.triangles > 40000 && player.triangles < 90000, `${id}: ${player.triangles} triangles`);
    assert.ok(lod.triangles < 12000 && lod.bytes < 120000, `${id}: LOD ${lod.triangles} triangles`);
    assert.ok(fs.existsSync(path.join(DIST, '..', 'source-assets', 'models', `${id}.license.txt`)), `${id}: licence note`);
    const car = CARS.find(candidate => candidate.id === id)!;
    assert.ok(HANDLING[id], `${id}: own handling`);
    assert.ok(!car.fixedPaint, `${id}: repaintable`);
  }
  assert.equal(engineSoundOf('mazda-rx7-street'), 'rotary');
  assert.equal(engineSoundOf('mazda-mx5-na'), 'i4');
  // The roadster is the lightest, slowest Mazda; the street FD a little quicker than the stock one.
  const stat = (id: string) => CARS.find(car => car.id === id)!;
  assert.ok(stat('mazda-mx5-na').maxSpeed < stat('mazda-rx7-fc').maxSpeed && stat('mazda-mx5-na').length < 4);
  assert.ok(stat('mazda-rx7-street').maxSpeed > stat('mazda-rx7-fd').maxSpeed);
  const note = fs.readFileSync(path.join(DIST, '..', 'source-assets', 'models', 'mazda-rx7-street.license.txt'), 'utf8');
  assert.match(note, /tyre-maker lettering/);
});
