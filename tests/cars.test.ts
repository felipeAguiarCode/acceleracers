import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CARS, carTitle, createGame, engineSoundOf, type GameEvent } from '../src/game';
import { TRAFFIC_CARS } from '../src/trafficFleet';
import { createTraffic } from '../src/traffic';
import { HANDLING, getHandling } from '../src/physics/handling';
import { ENGINE_PROFILES } from '../src/audio/engine';
import { paintMaterialOf } from '../src/content/vehicleRig';
import { carSurface } from '../src/render/carSurface';
import { isRearLens } from '../src/render/vehicleOptics';
import { STYLE_RANKS, createSkillChain, stepSkills } from '../src/skills';

const DIST = path.resolve(import.meta.dirname, '..', 'dist');

test('the garage has 104 cars from twenty-two makers, with unique ids and Ferrari first', () => {
  assert.equal(CARS.length, 104);
  assert.equal(new Set(CARS.map(car => car.id)).size, CARS.length);
  assert.equal(CARS[0].id, 'f40');
  assert.deepEqual([...new Set(CARS.map(car => car.brand))], ['Ferrari', 'Lamborghini', 'McLaren', 'Toyota', 'Chrysler', 'Ford', 'Dodge', 'Mitsubishi', 'Subaru', 'Fiat', 'Volkswagen', 'Pagani', 'Mazda', 'Nissan', 'Honda', 'Porsche', 'Miami Cab', 'Police', 'BMW', 'Koenigsegg', 'RUF', 'Mercedes-Benz']);
  assert.equal(CARS.filter(car => car.brand === 'Ferrari').length, 18);
  assert.equal(CARS.filter(car => car.brand === 'Nissan').length, 13);
  assert.equal(CARS.filter(car => car.brand === 'Mazda').length, 5);
  assert.equal(CARS.filter(car => car.brand === 'Lamborghini').length, 7);
  assert.equal(CARS.filter(car => car.brand === 'Police').length, 7);
  assert.deepEqual(CARS.filter(car => car.brand === 'BMW').map(car => car.id), ['bmw-m2', 'bmw-m4', 'bmw-m5', 'bmw-m3-e46', 'bmw-m3-e92']);
  assert.deepEqual(CARS.filter(car => car.brand === 'RUF').map(car => car.id), ['ruf-ctr', 'ruf-btr', 'ruf-scr']);
  for (const id of ['ferrari-laferrari', 'ferrari-f50', 'mclaren-artura', 'mclaren-gt']) assert.ok(CARS.some(car => car.id === id), id);
  for (const id of ['nissan-skyline-r33', 'honda-civic-ek9', 'honda-nsx-na2', 'ferrari-250gto', 'ferrari-enzo']) assert.ok(CARS.some(car => car.id === id), id);
  for (const id of ['ferrari-testarossa', 'ferrari-512tr', 'ferrari-288gto', 'ferrari-dino', 'ferrari-dino-gts', 'ferrari-166mm', 'lamborghini-countach', 'lamborghini-countach-qv', 'lamborghini-diablo', 'nissan-silvia-s13', 'nissan-180sx', 'mazda-rx7-fd', 'honda-nsx', 'porsche-930']) assert.ok(CARS.some(car => car.id === id), id);
  assert.ok(CARS.some(car => car.id === 'toyota-ae86' && car.name === 'Sprinter Trueno GT-APEX'));
});

test('the WMMT6 Toyota selection and the three guest cars have their gearboxes and complete gear changes', () => {
  const toyota = CARS.filter(car => car.brand === 'Toyota');
  assert.deepEqual(Object.fromEntries(toyota.map(car => [car.id.replace('toyota-', ''), car.gears])), {
    'trueno-zenki': 5, ae86: 5, supra: 6, '86-gt': 6, '2000gt': 5, 'celica-supra': 5,
    mr2: 5, chaser: 5, 'mark-ii': 5, soarer: 5,
  });
  for (const [id, gears, speed] of [['fiat-uno', 5, 282], ['volkswagen-fusca', 4, 276], ['pagani-zonda', 5, 325]] as const) {
    const car = CARS.find(entry => entry.id === id)!;
    assert.deepEqual([car.gears, car.maxSpeed], [gears, speed]);
  }
  for (const car of [...toyota, ...CARS.filter(car => ['Fiat', 'Volkswagen', 'Pagani'].includes(car.brand))]) {
    assert.equal(car.shiftSpeeds.length, car.gears - 1, car.id);
    assert.ok(car.shiftSpeeds.every((speed, i, shifts) => speed > (shifts[i - 1] ?? 0) && speed < car.maxSpeed), car.id);
    assert.ok(fs.existsSync(path.join(DIST, 'assets/ui/vehicles', car.id + '.webp')), car.id);
  }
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
    meshes: { primitives: { material?: number; attributes: { POSITION: number; NORMAL?: number } }[] }[];
    accessors: { count: number; min: number[]; max: number[] }[];
  };
}

function glbNodeNames(file: string): string[] {
  return (glbMetadata(file).nodes ?? []).map(node => node.name ?? '');
}

test('generated pop-up headlamps preserve their lens profile and normals at each detail level', () => {
  const ids = ['mazda-rx7-fc', 'mazda-rx7-fd', 'mazda-rx7-street', 'mazda-mx5-na', 'honda-nsx', 'honda-nsx-na2',
    'toyota-mr2', 'f40', 'ferrari-testarossa', 'ferrari-512tr', 'ferrari-288gto', 'toyota-2000gt', 'toyota-celica-supra',
    'lamborghini-countach', 'lamborghini-countach-qv', 'lamborghini-diablo', 'nissan-180sx', 'nissan-240sx', 'toyota-ae86', 'toyota-trueno-zenki'];
  const lowProfile: Record<string, number> = { 'honda-nsx': 0.23, 'honda-nsx-na2': 0.23, 'toyota-mr2': 0.24 };
  const twin = new Set(['ferrari-512tr', 'lamborghini-countach', 'lamborghini-countach-qv', 'lamborghini-diablo']);
  const round = new Set(['mazda-mx5-na', 'toyota-2000gt']);
  for (const car of CARS.filter(entry => ids.includes(entry.id))) {
    for (const suffix of ['', '-lod', '-lod-ultra']) {
      const file = path.join(DIST, car.modelPath.replace(/\.glb$/, `${suffix}.glb`));
      if (suffix === '-lod-ultra' && !fs.existsSync(file)) continue;
      const model = glbMetadata(file);
      const pods = model.nodes.filter(node => node.name?.endsWith('pop-up headlamp') && node.mesh !== undefined);
      assert.equal(pods.length, 2, file);
      for (const node of pods) {
        const primitives = model.meshes[node.mesh!].primitives;
        const expected = twin.has(car.id) ? 'Headlamp projector' : 'Pop-up headlamp lens';
        const lens = primitives.find(part => part.material !== undefined && model.materials[part.material].name === expected);
        assert.ok(lens, `${file}: ${node.name} has no ${expected}`);
        const { min, max } = model.accessors[lens.attributes.POSITION];
        const heightToWidth = (max[1] - min[1]) / (max[0] - min[0]);
        if (lowProfile[car.id]) {
          assert.ok(heightToWidth >= 0.14 && heightToWidth <= lowProfile[car.id], `${file}: lens aspect ${heightToWidth}`);
        }
        if (round.has(car.id)) assert.ok(Math.abs(heightToWidth - 1) < .05, `${file}: round lens aspect ${heightToWidth}`);
        for (const { attributes } of primitives) {
          assert.notEqual(attributes.NORMAL, undefined, `${file}: ${node.name}`);
          assert.equal(model.accessors[attributes.NORMAL!].count, model.accessors[attributes.POSITION].count, file);
        }
      }
    }
  }
  for (const id of ['mazda-rx7-veilside', 'nissan-sileighty', 'nissan-300zx', 'dodge-viper-gts', 'dodge-viper-acr']) {
    const car = CARS.find(entry => entry.id === id)!;
    const nodes = glbNodeNames(path.join(DIST, car.modelPath));
    assert.ok(nodes.every(name => !name.endsWith('pop-up headlamp')), `${id} uses fixed lights`);
  }
});

test('the linked Sketchfab cars match the original publications and ship their driving rigs', () => {
  const credits = JSON.parse(fs.readFileSync(path.join(DIST, 'assets/vehicle-credits.json'), 'utf8')) as {
    vehicles: { id: string; sourceUrl: string; original: { path: string } }[];
  };
  for (const [id, uid] of [
    ['toyota-trueno-zenki', 'a5737bf3cc9b4179a6e5ebe173ff70d9'],
    ['ford-gt', '57225a3eeb7b4adbada7c9ab7f711724'],
    ['toyota-2000gt', '5a9a443be8c645158a47989688241d3f'],
    ['toyota-celica-supra', 'b87e197f1b8e4b0da81da6d7f8f5655a'],
    ['chrysler-saratoga', '3fa89e6bf78b49aab111af4195efb6fe'],
    ['dodge-viper-gts', '2a125eb8b25e4a249aab9db8e465274a'],
    ['honda-integra-sj', 'e2615087f89a4c6083c7aa9132dafbe0'],
    ['honda-s2000', 'bbcc1cbb7f774b8ab9e94639a058e188'],
    ['nissan-silvia-s15', '2c3481e502c24d818d23a5eb2be8dac9'],
    ['subaru-impreza-gdb', 'd2a7a11fec074476a797fec81ac4b0e8'],
    ['mitsubishi-lancer-evo-vii', 'ee88ad9414884bdabaf0658943ac339b'],
    ['mazda-rx7-veilside', '25c8f83edab0404db891436c537d7087'],
    ['police-phoenix', 'fbd5b96599944932a71fc8c81291253c'],
  ]) {
    const record = credits.vehicles.find(vehicle => vehicle.id === id)!;
    assert.ok(record.sourceUrl.endsWith(uid));
    const bytes = fs.readFileSync(path.resolve(DIST, '..', record.original.path));
    const header = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
    assert.ok(header.asset.extras.source.endsWith(uid));
    const car = CARS.find(vehicle => vehicle.id === id)!;
    if (id === 'police-phoenix') { assert.equal(car.fixedPaint, true); continue; }
    assert.equal(!!car.fixedPaint, ['mitsubishi-lancer-evo-vii', 'mazda-rx7-veilside'].includes(id));
    const flatMaterials = ['subaru-impreza-gdb', 'honda-integra-sj', 'toyota-2000gt'].includes(id);
    for (const suffix of flatMaterials ? ['', '-lod'] : ['', '-lod', '-lod-ultra']) {
      const glb = glbMetadata(path.join(DIST, car.modelPath.replace('.glb', suffix + '.glb')));
      assert.ok(glb.materials.some(mat => isRearLens(mat.name ?? '', id)), id + suffix);
      assert.ok(glb.materials.some(mat => carSurface(mat.name ?? '', paintMaterialOf(car), id) === 'glass'));
      for (const corner of ['FL', 'FR', 'RL', 'RR']) {
        assert.ok(glb.nodes.some(node => node.name === 'rc_wheel_' + corner && node.mesh !== undefined), id + suffix + corner);
      }
    }
  }
});

test('recent imports and conversions credit the original artists and match the distributed driving rigs', () => {
  const { vehicles } = JSON.parse(fs.readFileSync(path.join(DIST, 'assets/vehicle-credits.json'), 'utf8')) as {
    vehicles: { id: string; sourceUrl: string; license: string; files: { role: string; url: string }[]; original: { path: string } }[];
  };
  for (const [id, uid] of [
    ['bmw-m3-e46', 'f1b00ff37d504629b10031da32bc7497'],
    ['mitsubishi-lancer-evo-ix', 'ee88ad9414884bdabaf0658943ac339b'],
    ['dodge-challenger-rt', '915d29c2e6af4ef8a48a93337835f3c8'],
    ['pagani-zonda-revolucion', '86a9a131abc74ceea43608851c759cc6'],
    ['koenigsegg-agera-rs', 'a30e098257254fcfa1323f2841e26d13'],
    ['honda-s800', 'fa6c6113f1e34d9baaff80b5b586a25d'],
    ['nissan-240sx', '8c653e23d1d74a5991c947e8a57887a3'],
    ['dodge-viper-acr', '2a125eb8b25e4a249aab9db8e465274a'],
    ['ruf-ctr', 'de1ffd344c41481892511f7fd332c136'],
    ['ruf-btr', '8568d9d14a994b9cae59499f0dbed21e'],
    ['ruf-scr', '8568d9d14a994b9cae59499f0dbed21e'],
    ['ferrari-laferrari', 'f976f75ed1b54269a573cd78cbb9f4fd'],
  ]) {
    const record = vehicles.find(vehicle => vehicle.id === id)!;
    assert.equal(record.license, 'CC BY 4.0', id);
    assert.ok(record.sourceUrl.endsWith(uid), id);
    const source = fs.readFileSync(path.resolve(DIST, '..', record.original.path));
    const { asset } = JSON.parse(source.subarray(20, 20 + source.readUInt32LE(12)).toString('utf8'));
    assert.ok(asset.extras.source.endsWith(uid), id);
    assert.ok(fs.statSync(path.join(DIST, 'assets/ui/vehicles', id + '.webp')).size > 0, id);
    const car = CARS.find(vehicle => vehicle.id === id)!;
    assert.equal(car.shiftSpeeds.length, car.gears - 1, id);
    for (const { url } of record.files) {
      const model = glbMetadata(path.join(DIST, url));
      assert.ok(model.materials.some(mat => carSurface(mat.name ?? '', paintMaterialOf(car), id) === 'glass'), url);
      if (id !== 'pagani-zonda-revolucion') assert.ok(model.materials.some(mat => isRearLens(mat.name ?? '', id)), url);
      if (id === 'ferrari-laferrari') assert.ok(model.materials.some(mat => mat.name === 'Headlamp projector'), url);
      assert.equal(model.nodes.filter(node => /^rc_wheel_[FR][LR]$/.test(node.name ?? '') && node.mesh !== undefined).length, 4, url);
    }
  }
});

test('the GT86 cabin panes and Barchetta stop lenses ship on the geometry', () => {
  for (const [id, material] of [['toyota-86-gt', 'cabin_windows'], ['ferrari-166mm', 'RC_Stop_Lens']]) {
    for (const suffix of id === 'toyota-86-gt' ? ['', '-lod', '-lod-ultra'] : ['', '-lod']) {
      const model = glbMetadata(path.join(DIST, 'assets/models', id + suffix + '.glb'));
      const nodes = model.nodes.filter(node => node.mesh !== undefined && model.meshes[node.mesh].primitives.some(p => model.materials[p.material!]?.name === material));
      assert.ok(nodes.length, id + suffix);
    }
  }
});

test('both compacts carry their own rims on all four wheel pivots, with separate glazing and brake lenses', () => {
  for (const [id, rim, hardware, glass, stop] of [
    ['fiat-uno', 'uno_pressed_steel', 'uno_wheel_hardware', 'Material.006', 'uno_stop_lens'],
    ['volkswagen-fusca', 'beetle_alloy', 'beetle_chrome', 'fusca_cabin_glass', 'fusca_stop_lens'],
  ]) {
    for (const suffix of ['', '-lod', '-lod-ultra']) {
      const model = glbMetadata(path.join(DIST, 'assets/models', id + suffix + '.glb'));
      const label = id + suffix;
      for (const corner of ['FL', 'FR', 'RL', 'RR']) {
        const wheel = model.nodes.find(node => node.name === 'rc_wheel_' + corner);
        assert.ok(wheel?.mesh !== undefined, label + ' ' + corner);
        const materials = model.meshes[wheel.mesh].primitives.map(p => model.materials[p.material!].name);
        assert.deepEqual(new Set(materials), new Set(['touring_tyre', rim, hardware]), label + ' ' + corner);
      }
      for (const name of [glass, stop]) {
        const index = model.materials.findIndex(mat => mat.name === name && (name !== glass || mat.alphaMode === 'BLEND'));
        assert.ok(index >= 0 && model.meshes.some(mesh => mesh.primitives.some(p => p.material === index)), label + ' ' + name);
      }
    }
  }
});

test('every selectable car has painted body geometry at every shipped detail level', () => {
  for (const car of CARS) {
    for (const detail of ['', '-lod', '-lod-ultra']) {
      const file = path.join(DIST, car.modelPath.replace('.glb', detail + '.glb'));
      if (detail === '-lod-ultra' && !fs.existsSync(file)) continue;
      const model = glbMetadata(file);
      const painted = model.nodes.some(node => node.mesh !== undefined && !node.name?.includes('wheel') &&
        model.meshes[node.mesh].primitives.some(prim => {
          const name = model.materials[prim.material!]?.name ?? '';
          return carSurface(name, paintMaterialOf(car), car.taxiBase ?? car.id) === 'paint';
        }));
      assert.ok(painted, car.id + detail);
    }
  }
});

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
    if (car.id === 'chrysler-saratoga') assert.equal(car.length, 5.573);
    else if (car.id === 'honda-s800') assert.equal(car.length, 3.335);
    else assert.ok(car.length > 3.5 && car.length < 5.5, `${car.id}: length ${car.length}`);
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
  const mazdas = ['mazda-rx7-fc', 'mazda-rx7-fd', 'mazda-rx7-veilside', 'mazda-rx7-street', 'mazda-mx5-na'];
  assert.deepEqual(ids.slice(ids.indexOf(mazdas[0]), ids.indexOf(mazdas[0]) + mazdas.length), mazdas);
  assert.deepEqual(CARS.filter(car => car.brand === 'Mazda').map(car => car.id), mazdas);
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
