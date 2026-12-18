import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PINES } from '../src/procedural/trees';
import { vegetationSpecies } from '../src/procedural/vegetation';
import * as THREE from 'three';
import { CIRCUITS, SAKURA_BUMPS, circuitCourses, circuitTime, selectCircuit } from '../src/circuits';
import { COURSES } from '../src/courses';
import { STAGES } from '../src/stages';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH } from '../src/track';
import { createRoadClearance } from '../src/world/clearance';
import { blocksRoad, isCleared, keepClear, setClearZones, setRoadClearance, type Chunk, type Materials } from '../src/world/common';
import { tunnelClearZones } from '../src/world/tunnels';
import { alleyHairpins, sharpBends, wallSide, TOUGE_THEME } from '../src/world/touge';
import { SAKURA_SHRINES, SAKURA_THEME, lanternStretch, sakuraForest, sakuraMassif, sakuraPetalCarpet, sakuraRise, sakuraVerge, sakuraZone } from '../src/world/sakura';
import { PETALS, beamLight, createPetalCloud, stepPetals } from '../src/procedural/petals';
import { SHED, createShedPetal, shedLanding, shedRate, spawnShedPetal, stepShed } from '../src/procedural/petalShed';
import { CARPET, blowPetal, createCarpet, stepCarpet, type CarpetCar } from '../src/procedural/petalCarpet';
import { nearTunnel } from '../src/world/tunnels';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { createGame, getRpm, type GameState } from '../src/game';
import { createTraffic } from '../src/traffic';
import { getHandling } from '../src/physics/handling';
import { rivalById, rivalCar } from '../src/battle/rivals';
import { aiStep, createDriver } from '../src/ai/driver';

const sakura = () => CIRCUITS.find(circuit => circuit.id === 'sakura')!;
/** The six roadside cherry shapes (R273). */
const CHERRIES = ['sakura_tree_a', 'sakura_tree_b', 'sakura_tree_c', 'sakura_tree_d', 'sakura_tree_e', 'sakura_tree_f'];

/** Places and people of other works the circuit must not borrow (R268: original names only). */
const BORROWED = /akina|myogi|my[oō]gi|usui|irohazaka|haruna|happogahara|tsuchisaka|tofu|fujiwara|takahashi|takumi|redsuns|speed\s*stars|night\s*kids/i;

test('R268/R276: a whole new circuit: a 12.9 km downhill in four long stages, original names, no traffic, its own five runs', () => {
  const circuit = sakura();
  assert.equal(circuit.profile.length, 12900);
  assert.equal(circuit.stages.length, 4);
  circuit.stages.forEach((stage, i) => {
    // R276: long stages for linking drifts (about 3 km or more each).
    assert.ok(stage.length >= 3000 && stage.length <= 3600, `${stage.name}: ${stage.length} m`);
    if (i) assert.equal(stage.start, circuit.stages[i - 1].end);
  });
  // R275: two lanes each way, wide enough for two cars side by side in either direction, ready for traffic.
  assert.equal(circuit.lanes.length, 4, 'four lanes');
  assert.deepEqual(circuit.lanes.map(lane => Math.sign(lane)), [-1, -1, 1, 1], 'two each way');
  for (let i = 1; i < circuit.lanes.length; i++) assert.ok(circuit.lanes[i] - circuit.lanes[i - 1] >= 3.4, 'a car-and-a-half per lane');
  assert.ok(circuit.profile.roadHalfWidth >= 7 && circuit.profile.roadHalfWidth - Math.max(...circuit.lanes) >= 1.6, 'the outer lanes inside the edge');
  assert.ok(circuit.profile.railOffset > circuit.profile.roadHalfWidth + 1);
  assert.equal(circuit.trafficScale, 0);
  const courses = circuitCourses(circuit);
  assert.deepEqual(courses.map(course => course.id), COURSES.map(course => course.id));
  assert.equal(new Set(courses.map(course => course.name)).size, 5);
  const touge = circuitCourses(CIRCUITS.find(c => c.id === 'touge')!);
  for (const course of courses) {
    assert.ok(!COURSES.some(standard => standard.name === course.name) && !touge.some(other => other.name === course.name), `${course.id}: its own name (${course.name})`);
    assert.equal(course.flowLabel, 'DOWNHILL');
    assert.equal(course.densityLabel, 'ZERO');
    assert.ok(!/tr[aâ]nsito|carros/i.test(course.text), `${course.id}: ${course.text}`);
  }
  const clocks = courses.map(course => circuitTime(circuit, course.time));
  for (let i = 1; i < clocks.length; i++) {
    assert.ok(clocks[i].start < clocks[i - 1].start && clocks[i].bonus < clocks[i - 1].bonus, courses[i].id);
  }
  const words = [circuit.name, circuit.jp, circuit.tag, circuit.place, circuit.text, ...circuit.startBanner, ...circuit.finishBanner,
    ...circuit.stages.flatMap(stage => [stage.name, stage.jp]), ...circuit.tunnels.flatMap(tunnel => [tunnel.name, tunnel.jp]),
    ...courses.flatMap(course => [course.name, course.jp, course.text])].join(' | ');
  assert.ok(!BORROWED.test(words), `borrowed name in: ${words.match(BORROWED)?.[0]}`);
});

test('R268: down the mountain on a rugged road: a long drop, steep falls, crests, dips and kicks back uphill', () => {
  const track = sakura().track();
  const length = sakura().profile.length;
  assert.ok(track.elevation(0) - track.elevation(length) > 500, 'drops more than 500 m from the top to the valley');
  assert.ok(track.elevation(length) > 30, 'and ends above the river');
  let steepest = 0, kick = 0, crests = 0, previous = 0;
  for (let s = 0; s <= length; s += 2) {
    const grade = (track.elevation(s + 1) - track.elevation(s - 1)) / 2;
    steepest = Math.min(steepest, grade);
    kick = Math.max(kick, grade);
    if (previous > 0 && grade <= 0) crests++;
    previous = grade;
  }
  assert.ok(steepest < -0.13, `steepest fall ${(steepest * 100).toFixed(1)}%`);
  assert.ok(kick > 0.01, 'the road kicks back uphill here and there');
  assert.ok(crests >= 8, `${crests} blind crests`);
  assert.ok(SAKURA_BUMPS.length >= 20, 'crests and dips along the whole run');
  // Every stage goes down.
  for (const stage of sakura().stages) assert.ok(track.elevation(stage.start) > track.elevation(stage.end) + 40, stage.name);
});

test('R268: the curves follow the reference rhythm: S-bends on the ridge, five hairpins down the switchbacks, the loop at the foot', () => {
  selectCircuit('sakura');
  try {
    assert.equal(STAGES.length, 4);
    STAGES.forEach((stage, i) => assert.equal(sakuraZone((stage.start + stage.end) / 2), i, stage.name));
    const hairpins = alleyHairpins();
    assert.equal(hairpins.length, 5, 'five hairpins zig-zagging down the second stage');
    for (const bend of hairpins) assert.ok(bend.radius < 60, `hairpin at ${bend.apex}: R ${bend.radius.toFixed(0)}`);
    // Zig-zag: each hairpin turns the other way from the last.
    for (let i = 1; i < hairpins.length; i++) assert.notEqual(hairpins[i].sign, hairpins[i - 1].sign);
    const perStage = STAGES.map(stage => sharpBends().filter(bend => bend.apex >= stage.start && bend.apex < stage.end).length);
    assert.ok(perStage.every(n => n >= 1), `sharp bends per stage ${perStage}`);
    assert.ok(perStage[1] === Math.max(...perStage), 'the switchbacks are the twistiest stage');
    // Lots of turning on the ridge too (S-bends), not a straight.
    let turning = 0;
    for (let s = 0; s < STAGES[0].end; s += 5) turning += Math.abs(ROSSO_TRACK.curvature(s)) * 5;
    assert.ok(turning > Math.PI * 2, `${(turning * 180 / Math.PI).toFixed(0)}° of turning on the ridge`);
  } finally {
    selectCircuit('coast');
  }
});

test('R268: the roadside: a jagged rock cut on the mountain side, the drop on the other, tallest down the switchbacks', () => {
  selectCircuit('sakura');
  try {
    const cuts: number[][] = [[], [], [], []];
    let checked = 0;
    for (let s = 200; s < TOTAL_LENGTH - 300; s += 31) {
      const lean = wallSide(s);
      if (Math.abs(lean) < 0.95) continue;
      const wall: 1 | -1 = lean > 0 ? 1 : -1;
      const cut = sakuraRise(s, wall, 7) - sakuraRise(s, wall, 0.2);
      assert.ok(cut > 0.8, `cut at ${s}: ${cut.toFixed(2)}`);
      assert.ok(sakuraRise(s, -wall as 1 | -1, 6) < -2, `drop at ${s}`);
      cuts[sakuraZone(s)].push(cut);
      checked++;
    }
    assert.ok(checked > 50, `${checked} stretches checked`);
    const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
    const [ridge, switchbacks, night, valley] = cuts.map(mean);
    assert.ok(switchbacks > ridge && switchbacks > night && switchbacks > valley, cuts.map(mean).map(v => v.toFixed(2)).join(' '));
    // The verge follows the live road (the wide four-lane pass, R275), not the coast's.
    assert.ok(Math.abs(sakuraVerge() - (SHOULDER_HALF_WIDTH - 0.05)) < 1e-9 && sakuraVerge() > 7 && sakuraVerge() < 9);
  } finally {
    selectCircuit('coast');
  }
});

/** Every chunk of the pass, built in Node with stand-in materials (the textures need a canvas). */
function buildChunks(): Chunk[] {
  const circuit = selectCircuit('sakura');
  setClearZones(tunnelClearZones(circuit));
  setRoadClearance(createRoadClearance(SHOULDER_HALF_WIDTH));
  const stand = new THREE.MeshBasicMaterial();
  const materials = new Proxy({} as Materials, { get: (_target, key) => { const m = stand.clone(); m.name = String(key); return m; } });
  const chunks: Chunk[] = [];
  for (let start = -300; start < TOTAL_LENGTH + 300; start += 300) {
    const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start, end: start + 300, placements: Object.fromEntries(SAKURA_THEME.models.map(name => [name, []])) };
    keepClear(() => SAKURA_THEME.chunk(chunk, materials));
    chunks.push(chunk);
  }
  return chunks;
}

test('R268/R269: cherry trees all the way down (crowding the night cherry), lantern lines, the pagoda, petals on the road', () => {
  try {
    const chunks = buildChunks();
    const cherries = chunks.flatMap(chunk => CHERRIES.flatMap(model => chunk.placements[model]));
    // Kept on load like the loader does (off the road, out of the tunnels), with the trunk's footprint.
    const kept = cherries.filter(p => !isCleared(p.distance, p.lateral, p.height) && !blocksRoad(p.distance, p.lateral, 0.15 * p.scale));
    assert.ok(kept.length > 700, `${kept.length} cherry trees`);
    assert.ok(kept.length / cherries.length > 0.85, `${kept.length} of ${cherries.length} survive the road check`);
    const perZone = [0, 0, 0, 0];
    for (const p of kept) if (p.distance >= 0 && p.distance < TOTAL_LENGTH) perZone[sakuraZone(p.distance)] += 1 / STAGES[sakuraZone(p.distance)].length * 1000;
    assert.ok(perZone.every(n => n > 25), `cherries per km by stage ${perZone.map(n => n.toFixed(0))}`);
    assert.ok(perZone[2] === Math.max(...perZone), 'thickest in the night cherry');
    // Each of the six models is used (R273), none taking over.
    for (const model of CHERRIES) {
      const share = chunks.reduce((n, chunk) => n + chunk.placements[model].length, 0) / cherries.length;
      assert.ok(share > 0.1 && share < 0.25, `${model}: ${(share * 100).toFixed(0)}% of the cherries`);
    }
    // Trees stand on the ground drawn under them.
    for (const p of cherries) {
      const side: 1 | -1 = p.lateral > 0 ? 1 : -1;
      const d = Math.abs(p.lateral) - sakuraVerge();
      assert.ok(Math.abs(p.height - sakuraRise(p.distance, side, d)) < 1, `cherry at ${p.distance.toFixed(0)} floats`);
    }
    // Lantern lines only where they are strung, one lantern every 4 m on both sides.
    const lanterns = chunks.flatMap(chunk => chunk.placements.sakura_lantern);
    assert.ok(lanterns.length > 600, `${lanterns.length} paper lanterns`);
    assert.ok(lanterns.every(p => lanternStretch(p.distance - 2)), 'every lantern on a lantern stretch');
    assert.ok(lanterns.some(p => sakuraZone(p.distance) === 0) && lanterns.some(p => sakuraZone(p.distance) === 2), 'from the start and through the night cherry');
    // Their glows and the lit canopies are drawn as points.
    const names = new Set<string>();
    for (const chunk of chunks) chunk.detail.traverse(object => { if (object instanceof THREE.Points) names.add(object.name); });
    assert.ok(names.has('lantern-glow') && names.has('blossom-glow'), [...names].join(','));
    // Petals drifted along the road edges of every chunk; scattered over the road on the ridge and the night cherry.
    let drifts = 0, scatter = 0;
    for (const chunk of chunks) chunk.group.traverse(object => { if (object.name === 'petal-drift') drifts++; if (object.name === 'petal-scatter') scatter++; });
    assert.ok(drifts >= chunks.length * 2 && scatter > 0, `${drifts} drifts, ${scatter} scatters`);
    // One pagoda, far from every stretch of the road; the shrines.
    const pagodas = chunks.flatMap(chunk => chunk.placements.sakura_pagoda);
    assert.equal(pagodas.length, 1, 'one pagoda');
    assert.ok(Math.abs(pagodas[0].lateral) > 55 && sakuraZone(pagodas[0].distance) === 3, `pagoda at ${pagodas[0].distance}`);
    assert.ok(!blocksRoad(pagodas[0].distance, pagodas[0].lateral, 0.15 * pagodas[0].scale), 'the pagoda clear of the road');
    assert.equal(chunks.flatMap(chunk => chunk.placements.touge_torii).length, SAKURA_SHRINES.length + 1, 'a torii at the start and at each shrine');
  } finally {
    setClearZones([]);
    setRoadClearance(null);
    selectCircuit('coast');
  }
});

test('R273: varied trees: weeping cherries by the shrines, the terraces and along the pass, red maples, tall cedars', () => {
  try {
    const chunks = buildChunks();
    const all = (model: string) => chunks.flatMap(chunk => chunk.placements[model]);
    for (const model of ['sakura_weeping', 'sakura_maple_a', 'sakura_maple_b', 'sakura_cedar']) assert.ok(SAKURA_THEME.models.includes(model), `${model} loaded`);
    const weeping = all('sakura_weeping');
    // Over the start terrace, either side of every shrine, round the pagoda, and scattered along ridge and valley.
    assert.ok(weeping.filter(p => p.distance < -20).length >= 3, 'weeping cherries over the start terrace');
    for (const shrine of SAKURA_SHRINES) assert.ok(weeping.filter(p => Math.abs(p.distance - shrine) <= 13).length >= 2, `two by the shrine at ${shrine}`);
    const { pagoda } = sakuraMassif();
    assert.ok(weeping.some(p => Math.abs(p.distance - pagoda!.s) < 20 && Math.abs(p.lateral) > 50), 'round the pagoda');
    const along = weeping.filter(p => p.distance > 0 && Math.abs(p.lateral) < 30 && !SAKURA_SHRINES.some(s => Math.abs(p.distance - s) <= 13));
    assert.ok(along.length > 20, `${along.length} weeping cherries along the pass`);
    assert.ok(along.every(p => sakuraZone(p.distance) === 0 || sakuraZone(p.distance) === 3), 'along the ridge and the valley');
    assert.ok(weeping.every(p => p.scale >= 6 && p.scale <= 9.6), 'weeping cherries 6–9.5 m');
    // Red maples among the cherries and the pines, never in the night cherry (all blossom there).
    const maples = [...all('sakura_maple_a'), ...all('sakura_maple_b')];
    assert.ok(all('sakura_maple_a').length > 20 && all('sakura_maple_b').length > 20, `${maples.length} maples`);
    assert.ok(maples.every(p => sakuraZone(p.distance) !== 2), 'no maple in the night cherry');
    assert.ok(maples.every(p => p.scale >= 5 && p.scale <= 8), 'maples 5–8 m');
    // Cedars down the switchbacks (with the pines) and far up the slope elsewhere, taller than the cherries.
    const cedars = all('sakura_cedar');
    const pines = [...all('touge_pine_tall'), ...PINES.flatMap(all)];
    assert.ok(cedars.length > 80 && pines.length > 80, `${cedars.length} cedars, ${pines.length} pines`);
    assert.ok(cedars.filter(p => sakuraZone(p.distance) === 1).length > cedars.length / 2, 'mostly down the switchbacks');
    assert.ok(cedars.every(p => p.scale >= 12 && p.scale <= 20), 'cedars 12–20 m');
    // Every blossom tree sheds petals (R273); the maples and cedars don't.
    for (const model of [...CHERRIES, 'sakura_weeping']) assert.ok((SAKURA_THEME.canopies?.[model] ?? 0) > 0.4, `${model} sheds`);
    for (const model of ['sakura_maple_a', 'sakura_cedar', 'touge_pine_tall']) assert.equal(SAKURA_THEME.canopies?.[model], undefined);
    assert.equal(vegetationSpecies('sakura_weeping'), 'weeping');
    for (const model of CHERRIES) assert.equal(vegetationSpecies(model), 'cherry');
  } finally {
    setClearZones([]);
    setRoadClearance(null);
    selectCircuit('coast');
  }
});

test('R273: petals fall from the crowns, flutter on the breeze and settle on the road or at the foot of the tree, then go', () => {
  try {
    selectCircuit('sakura');
    // A tree 9 m left of the road at 2000 m: crown 6 m up, ground 0.4 m over the road.
    const s = 2000;
    const road = ROSSO_TRACK.sampleInto(s, { x: 0, y: 0, z: 0, heading: 0, curvature: 0, grade: 0 });
    const left = { x: Math.cos(road.heading), z: -Math.sin(road.heading) };
    const crown = [road.x + left.x * 9, road.y + 6.4, road.z + left.z * 9, 3, road.y + 0.4, s];
    let seed = 5;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const petals = Array.from({ length: 300 }, () => { const p = createShedPetal(); spawnShedPetal(p, crown, 0, random); return p; });
    for (const p of petals) {
      assert.equal(p.state, 1);
      assert.ok(Math.hypot(p.position.x - crown[0], p.position.y - crown[1], p.position.z - crown[2]) <= 3.01, 'born inside the crown');
      assert.ok(p.position.y <= crown[1] + 3 * 0.7 * 0.35 + 1e-6, 'not off the top of it');
    }
    const startY = petals.map(p => p.position.y);
    let landedRoad = 0, landedVerge = 0, downEarly = 0;
    for (let i = 0; i < 60 * 40; i++) {
      const before = petals.map(p => p.state);
      stepShed(petals, 1 / 60, i / 60);
      petals.forEach((p, j) => {
        if (before[j] === 1 && p.state === 2) {
          if (i < 120) downEarly++;
          const floor = shedLanding(p);
          assert.ok(Math.abs(p.position.y - floor) < 1e-6, 'lies on the ground');
          if (Math.abs(floor - SHED.restHeight - (road.y + 0.4)) < 1e-6) landedVerge++; else landedRoad++;
        }
      });
    }
    // Slow: hardly any down in the first two seconds; all of them down, lain a moment and gone within 40 s.
    assert.ok(downEarly < petals.length * 0.05, `${downEarly} down in the first two seconds`);
    assert.ok(petals.every(p => p.state === 0), 'every petal landed, lay a moment and went');
    assert.ok(landedRoad > 0 && landedVerge > 0, `some drift over the road (${landedRoad}), some fall by the tree (${landedVerge})`);
    assert.ok(startY.every(y => y > road.y + 2), 'they started high');
    // Bigger crowns and gusts shed more.
    assert.ok(shedRate(4, PETALS.wind) > shedRate(2, PETALS.wind));
    assert.ok(shedRate(3, PETALS.wind + PETALS.gust) > shedRate(3, PETALS.wind) * 1.5);
  } finally {
    selectCircuit('coast');
  }
});

test('R274: fallen petals lie thick through the night cherry and in drifts elsewhere, never in the tunnels', () => {
  try {
    selectCircuit('sakura');
    const night = STAGES[2];
    let full = 0, total = 0;
    for (let s = night.start + 80; s < night.end - 80; s += 5) { total++; if (sakuraPetalCarpet(s) > 0.6 || nearTunnel(sakura(), s, 12)) full++; }
    assert.ok(full / total > 0.95, 'a carpet through the night cherry');
    for (const zone of [0, 1, 3] as const) {
      const stage = STAGES[zone];
      let covered = 0, n = 0, peak = 0;
      for (let s = stage.start; s < stage.end; s += 5) { n++; const d = sakuraPetalCarpet(s); if (d > 0.05) covered++; peak = Math.max(peak, d); }
      const share = covered / n;
      assert.ok(share > 0.04 && share < 0.5, `stage ${zone + 1}: ${(share * 100).toFixed(0)}% strewn (drifts, not all of it)`);
      assert.ok(zone === 1 ? peak <= 0.36 : peak > 0.7, `stage ${zone + 1} peak ${peak.toFixed(2)}`);
    }
    for (const tunnel of sakura().tunnels) for (let s = tunnel.start; s <= tunnel.end; s += 10) assert.equal(sakuraPetalCarpet(s), 0, `none in ${tunnel.name}`);
    assert.equal(SAKURA_THEME.petalCarpet, sakuraPetalCarpet);
  } finally {
    selectCircuit('coast');
  }
});

test('R274: a passing car blows the petals up (higher and wider the faster it goes, more in a drift); they land and lie again', () => {
  try {
    selectCircuit('sakura');
    const edge = SHOULDER_HALF_WIDTH - 0.3;
    const still = { along: 0, across: 0 };
    const density = () => 1;
    const carpet = createCarpet(CARPET.count, 3);
    stepCarpet(carpet, 0, 1000, [], density, edge, still);
    const lying = carpet.petals.filter(p => p.state === 1);
    assert.ok(lying.length > 2000, `${lying.length} petals laid in the window`);
    assert.ok(lying.every(p => p.s >= 1000 - CARPET.behind && p.s <= 1000 + CARPET.ahead && Math.abs(p.lat) <= edge), 'in the window, on the road');
    assert.ok(lying.filter(p => Math.abs(p.lat) > edge - CARPET.edgeStrip).length > lying.length * 0.3, 'gathered along the edges');
    // The same petals under cars at different speeds, each driving half a second over them down the middle: the
    // fast one throws more of them, higher and further out.
    const burst = (kmh: number, drift: number) => {
      const c = createCarpet(CARPET.count, 3);
      stepCarpet(c, 0, 1000, [], density, edge, still);
      const speed = kmh / 3.6;
      const ever = new Set<number>();
      let peak = 0, wide = 0;
      for (let i = 0; i < 330; i++) {
        const cars: CarpetCar[] = i < 30 ? [{ distance: 1005 + speed * (i + 1) / 60, previous: 1005 + speed * i / 60, lateral: 0, speed, drift }] : [];
        stepCarpet(c, 1 / 60, 1000, cars, density, edge, still, i / 60);
        c.petals.forEach((p, j) => { if (p.state === 2) { ever.add(j); peak = Math.max(peak, p.h); wide = Math.max(wide, Math.abs(p.lat)); } });
      }
      return { peak, wide, blown: ever.size, landed: c.petals.every(p => p.state !== 2) };
    };
    const slow = burst(60, 0), fast = burst(200, 0), drift = burst(120, 1), grip = burst(120, 0);
    assert.ok(slow.blown > 15 && fast.blown > slow.blown * 2, `blown ${slow.blown} / ${fast.blown}`);
    assert.ok(fast.peak > slow.peak * 1.6 && fast.peak > 0.8 && fast.peak < 4, `peak ${slow.peak.toFixed(2)} → ${fast.peak.toFixed(2)} m`);
    assert.ok(fast.wide > slow.wide, `thrown wider ${slow.wide.toFixed(2)} → ${fast.wide.toFixed(2)}`);
    assert.ok(drift.blown > grip.blown && drift.peak > grip.peak, `drift ${drift.blown}/${drift.peak.toFixed(2)} vs grip ${grip.blown}/${grip.peak.toFixed(2)}`);
    assert.ok(slow.landed && fast.landed && drift.landed, 'all down again within five seconds');
    // Too slow, or passing beside them, blows nothing.
    const petal = { ...lying[0], axis: lying[0].axis.clone(), state: 1 as const, cooldown: 0, h: CARPET.restHeight };
    assert.equal(blowPetal(petal, { distance: petal.s, previous: petal.s, lateral: petal.lat, speed: 2, drift: 0 }, Math.random), false);
    assert.equal(blowPetal(petal, { distance: petal.s, previous: petal.s, lateral: petal.lat + 4, speed: 40, drift: 0 }, Math.random), false);
    assert.equal(blowPetal(petal, { distance: petal.s + 1, previous: petal.s + 0.3, lateral: petal.lat + 0.5, speed: 40, drift: 0 }, Math.random), true);
    // Petals left behind come back on the road ahead as the car drives on.
    for (let d = 1000; d < 1600; d += 1) stepCarpet(carpet, 1 / 60, d, [], density, edge, still);
    const laid = carpet.petals.filter(p => p.state !== 0);
    assert.ok(laid.length > 2000 && laid.every(p => p.s >= 1599 - CARPET.behind - 1), `${laid.length} laid round the car at 1600 m`);
    // None laid in a tunnel.
    const tunnel = sakura().tunnels[0];
    const inTunnel = createCarpet(400, 1);
    stepCarpet(inTunnel, 0, (tunnel.start + tunnel.end) / 2, [], sakuraPetalCarpet, edge, still);
    assert.equal(inTunnel.petals.filter(p => p.state !== 0 && p.s > tunnel.start && p.s < tunnel.end).length, 0, 'none in the tunnel');
  } finally {
    selectCircuit('coast');
  }
});

test('R268: no roadside piece stands on the asphalt; the far groves keep off the road and the pagoda terrace', () => {
  try {
    const chunks = buildChunks();
    const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
    const standing = new Set(['signLeft', 'signRight', 'signPost', 'lampPost', 'woodPost', 'reflector', 'reflectorWhite', 'uplight']);
    const seen = new Map<string, number>();
    const position = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    for (const chunk of chunks) {
      chunk.group.traverse((object) => {
        if (!(object instanceof THREE.InstancedMesh)) return;
        const name = (object.material as THREE.Material).name;
        if (!standing.has(name)) return;
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix);
          position.setFromMatrixPosition(matrix);
          const gap = clearance.distance(position.x, position.z);
          assert.ok(gap > ROAD_HALF_WIDTH + 0.3, `${name} only ${gap.toFixed(2)} m from the road centre (chunk ${chunk.start})`);
          seen.set(name, (seen.get(name) ?? 0) + 1);
        }
      });
    }
    for (const name of ['signLeft', 'signRight', 'lampPost', 'woodPost', 'uplight']) assert.ok((seen.get(name) ?? 0) > 0, `${name} placed`);
    const { massif, pagoda } = sakuraMassif();
    assert.ok(pagoda, 'the pagoda found its terrace');
    const forest = sakuraForest(massif, pagoda);
    assert.ok(forest.filter(tree => tree.kind === 'blossom').length > 400, 'pink groves over the mountain');
    assert.ok(forest.filter(tree => tree.kind === 'pine').length > 400, 'and dark pines');
    for (const tree of forest) {
      assert.ok(clearance.distance(tree.x, tree.z) > clearance.halfWidth + 2, 'a far tree on the road');
      assert.ok(Math.hypot(tree.x - pagoda!.x, tree.z - pagoda!.z) >= 30, 'a tree on the pagoda terrace');
    }
  } finally {
    setClearZones([]);
    setRoadClearance(null);
    selectCircuit('coast');
  }
});

test('R268: petals fall and tumble in a box round the camera, wrapping round as the car drives through them', () => {
  const camera = new THREE.Vector3(0, 10, 0);
  const petals = createPetalCloud(300, camera);
  const startY = petals.map(p => p.position.y);
  const startAngle = petals.map(p => p.angle);
  // Ten seconds driving at 180 km/h along +z.
  let fell = 0;
  for (let i = 0; i < 600; i++) {
    camera.z += 50 / 60;
    const before = petals.map(p => p.position.y);
    stepPetals(petals, 1 / 60, i / 60, camera);
    petals.forEach((p, k) => { if (p.position.y < before[k]) fell++; });
    for (const p of petals) {
      assert.ok(Math.abs(p.position.x - camera.x) <= PETALS.half + 1e-6 && Math.abs(p.position.z - camera.z) <= PETALS.half + 1e-6, 'inside the box');
      assert.ok(p.position.y >= camera.y - PETALS.below - 1e-6 && p.position.y <= camera.y + PETALS.above + 1e-6, 'inside the box (height)');
    }
  }
  assert.ok(fell / (600 * 300) > 0.95, 'they fall');
  assert.ok(petals.some((p, k) => p.position.y !== startY[k]) && petals.every((p, k) => p.angle !== startAngle[k]), 'and tumble');
  // The headlights catch the petals ahead of the car, not those behind or off to the side.
  const car = new THREE.Vector3(0, 0, 0);
  assert.ok(beamLight(new THREE.Vector3(0, 1, 10), car, 0) > 0.5);
  assert.equal(beamLight(new THREE.Vector3(0, 1, -10), car, 0), 0);
  assert.equal(beamLight(new THREE.Vector3(20, 1, 10), car, 0), 0);
  assert.ok(beamLight(new THREE.Vector3(10, 1, 0), car, Math.PI / 2) > 0.5, 'facing +x');
  // Only the cherry downhill has them.
  assert.equal(SAKURA_THEME.petals, true);
  assert.ok(!TOUGE_THEME.petals);
});

test('R268: two rivals duel down the cherry pass: no NaN, quick, rarely in the rail', async () => {
  const R = await initPhysics();
  selectCircuit('sakura');
  try {
    const ids = ['mike-777', 'agent-nitro'];
    const states: GameState[] = ids.map((id, i) => {
      const profile = rivalById(id);
      const state = createGame(profile.carId, 'auto', 11 + i, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
      state.speed = 90;
      state.gear = 3;
      state.rpm = getRpm(state);
      state.distance = 40 + i * 14;
      state.lateral = i ? -2.6 : 2.6;
      return state;
    });
    const traffic = createTraffic(5, { ...COURSES[0].traffic, count: 0 });
    const model = createDuelModel(R, ROSSO_TRACK);
    model.reset(states, traffic);
    const drivers = ids.map((id, i) => createDriver(rivalById(id), 41 + i));
    const start = states.map(s => s.distance);
    let walls = 0, respawns = 0;
    const seconds = 40, step = 1 / 120;
    for (let i = 0; i < seconds / step; i++) {
      const inputs = states.map((s, k) => aiStep(drivers[k], { self: s, other: states[1 - k], traffic: traffic.cars, track: ROSSO_TRACK, handling: getHandling(s.car.id), mode: 'duel', duelMeters: s.distance - start[k] }, step).input);
      const out = model.step(states, traffic, inputs, step);
      for (const events of out.events) for (const event of events) {
        if (event.type === 'collision' && event.kind === 'wall') walls++;
        if (event.type === 'respawn') respawns++;
      }
      for (const s of states) assert.ok(Number.isFinite(s.distance) && Number.isFinite(s.lateral) && Number.isFinite(s.speed), 'no NaN');
    }
    const km = states.reduce((sum, s, k) => sum + (s.distance - start[k]) / 1000, 0);
    const average = km / (2 * seconds) * 3600;
    assert.ok(average > 120, `average ${average.toFixed(0)} km/h down the pass`);
    assert.ok(walls <= 3 && respawns === 0, `${walls} rail hits, ${respawns} respawns in ${km.toFixed(2)} km`);
    model.dispose();
  } finally {
    selectCircuit('coast');
  }
});
