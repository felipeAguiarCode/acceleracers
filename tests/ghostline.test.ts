// R357: Ghost Line, an avenue of a made-up American city at night under an elevated train line, very straight and flat,
// through an abandoned station, with wagons standing on the road (solid: the cars hit them, the rivals and the
// traffic go round them). R358: the road is railway, not asphalt: a track in every lane on ties and ballast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { CIRCUITS, GHOSTLINE_CROSSINGS, GHOSTLINE_LANES, GHOSTLINE_STATION, GHOSTLINE_TRACKS, GHOSTLINE_WAGONS, circuitCourses, circuitTime, selectCircuit } from '../src/circuits';
import { COUPLER, ROAD_OBSTACLES, WAGONS, insideObstacle, obstacleBetween } from '../src/obstacles';
import { STAGES } from '../src/stages';
import { RAIL_OFFSET, ROAD_HALF_WIDTH, ROSSO_TRACK, TOTAL_LENGTH, getRoadSample } from '../src/track';
import { LANES, createTraffic, resetTraffic, stepTraffic } from '../src/traffic';
import { getRibbon, type Chunk, type Materials } from '../src/world/common';
import { EL, GHOSTLINE_THEME, GHOST_LIGHT, RAILBED, SHED_SHAPE, TRAINS, elLateral, flickerAt, ghostZone, trainCarAt, trainOf } from '../src/world/ghostline';
import { SKIES } from '../src/render/skies';
import { createAtmosphere } from '../src/render/atmosphere';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { createGame, getRpm, type GameState } from '../src/game';
import { COURSES } from '../src/courses';
import { getHandling } from '../src/physics/handling';
import { rivalById, rivalCar } from '../src/battle/rivals';
import { aiStep, createDriver } from '../src/ai/driver';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const ghostline = () => CIRCUITS.find(circuit => circuit.id === 'ghostline')!;
/** Real places, lines and the game the request pointed at: the circuit borrows none (original names only). */
const BORROWED = /new york|nyc|manhattan|brooklyn|bronx|queens|harlem|coney|\bmta\b|bayview|olympic city|rockport|palmont|need for speed|\bnfs\b|underground 2/i;

/** Runs `body` with the Ghost Line selected (the track, lanes and wagons are module state), then back to the coast. */
async function onGhostLine<T>(body: () => T | Promise<T>): Promise<T> {
  selectCircuit('ghostline');
  try {
    return await body();
  } finally {
    selectCircuit('coast');
  }
}

test('R357: a new circuit: 13.1 km in four stages of 3.2-3.3 km in daylight, four lanes, original names', () => {
  const circuit = ghostline();
  assert.equal(circuit.name, 'GHOST LINE');
  assert.equal(circuit.profile.length, 13100);
  assert.equal(circuit.stages.length, 4);
  circuit.stages.forEach((stage, i) => {
    assert.ok(stage.length >= 3000 && stage.length <= 3600, `${stage.name}: ${stage.length} m (long stages, R276)`);
    if (i) assert.equal(stage.start, circuit.stages[i - 1].end);
  });
  assert.deepEqual(circuit.stages.map(stage => stage.name), ['Rivet Avenue', 'Boxcar Yard', 'Vesper St. Station', 'Last Stop']);
  assert.equal(circuit.defaultTime, 'day');
  assert.deepEqual([...circuit.lanes!], [-6.15, -2.05, 2.05, 6.15]);
  assert.equal(circuit.tunnelHill, false, 'no hill over the station: a shed in the city');
  assert.deepEqual(circuit.tunnels.map(t => [t.start, t.end]), [[GHOSTLINE_STATION.start, GHOSTLINE_STATION.end]], 'the station shed is the only covered stretch');
  for (const text of [circuit.name, circuit.jp, circuit.tag, circuit.place, circuit.text, ...circuit.startBanner, ...circuit.finishBanner, ...circuit.tunnels.map(t => `${t.name} ${t.jp}`), ...circuit.stages.map(s => `${s.name} ${s.jp}`), ...circuitCourses(circuit).map(c => `${c.name} ${c.jp} ${c.text}`)]) {
    assert.doesNotMatch(text, BORROWED, text);
  }
  assert.equal(circuit.obstacles, GHOSTLINE_WAGONS, 'the circuit carries its wagons');
});

test('R357: five runs in the coast traffic, the clocks with the coast margins over a whole AI run (183.4 s)', () => {
  const circuit = ghostline();
  const runs = circuitCourses(circuit);
  assert.deepEqual(runs.map(run => run.id), ['free', 'easy', 'normal', 'hard', 'expert']);
  assert.equal(runs[0].traffic.count, 0, 'the empty line: only the wagons in the way');
  const totals = runs.map(run => { const time = circuitTime(circuit, run.time); return time.start + time.bonus * (circuit.stages.length - 1); });
  // development/tracks/clock.ts: 183.4 s with no traffic; the ratio clock ÷ AI time like the coast's (1.50 … 1.92).
  const ai = 183.4;
  assert.deepEqual(totals, [340, 287, 282, 282, 274]);
  totals.forEach((total, i) => assert.ok(total / ai >= 1.45 && total / ai <= 1.9, `${runs[i].id}: ratio ${(total / ai).toFixed(2)}`));
  for (let i = 2; i < totals.length; i++) assert.ok(totals[i] <= totals[i - 1], 'the clock tightens with the level');
});

test('R357: very straight and flat: long runs, a few gentle sweepers, a road within half a metre of level', async () => {
  await onGhostLine(() => {
    let straight = 0, total = 0, run = 0, longest = 0, longRuns = 0, sharpest = 0;
    for (let d = 0; d <= TOTAL_LENGTH; d += 5) {
      const curvature = Math.abs(ROSSO_TRACK.curvature(d));
      sharpest = Math.max(sharpest, curvature);
      total += 5;
      if (curvature < 1 / 1500) { straight += 5; run += 5; } else { if (run >= 800) longRuns++; longest = Math.max(longest, run); run = 0; }
    }
    if (run >= 800) longRuns++;
    longest = Math.max(longest, run);
    assert.ok(straight / total > 0.8, `${(100 * straight / total).toFixed(0)}% nearly straight`);
    assert.ok(longRuns >= 5, `${longRuns} runs of 800 m or more`);
    assert.ok(longest >= 1000, `the longest run: ${longest} m`);
    assert.ok(1 / sharpest >= 300, `the tightest bend R ${(1 / sharpest).toFixed(0)} m: nothing tight`);
    let low = Infinity, high = -Infinity, steepest = 0;
    for (let d = -300; d <= TOTAL_LENGTH + 700; d += 2) {
      const y = ROSSO_TRACK.elevation(d);
      low = Math.min(low, y); high = Math.max(high, y);
      steepest = Math.max(steepest, Math.abs(ROSSO_TRACK.elevation(d + 2) - y) / 2);
    }
    assert.ok(high - low <= 0.65, `level within ${(high - low).toFixed(2)} m`);
    assert.ok(steepest < 0.005, `the steepest grade ${(steepest * 100).toFixed(2)}%`);
  });
});

test('R357/R358: the wagons stand on the tracks of the road, in the station above all; three lanes always free, room between them', () => {
  const wagons = GHOSTLINE_WAGONS;
  const cars = wagons.reduce((sum, wagon) => sum + wagon.cars, 0);
  assert.equal(cars, 24, `${cars} wagons in ${wagons.length} cuts`);
  for (const wagon of wagons) {
    const { length, halfWidth } = WAGONS[wagon.kind];
    assert.ok(Math.abs(wagon.end - wagon.start - (wagon.cars * length + (wagon.cars - 1) * COUPLER)) < 1e-9, 'the cut is as long as its wagons');
    assert.equal(wagon.halfWidth, halfWidth);
    assert.ok(GHOSTLINE_LANES.includes(wagon.lateral), 'in the middle of a lane');
    assert.ok(GHOSTLINE_TRACKS.some(track => track.lateral === wagon.lateral && wagon.start >= track.start && wagon.end <= track.end), `the wagon at ${wagon.start.toFixed(0)} m stands on a track`);
    assert.ok(Math.abs(wagon.lateral) + wagon.halfWidth < RAIL_OFFSET, 'on the road, not in the railing');
  }
  // The station: a wagon every 120-150 m through its throat and shed, one lane taken at a time.
  const station = wagons.filter(wagon => wagon.start > GHOSTLINE_STATION.start - 600 && wagon.end < GHOSTLINE_STATION.end + 400);
  assert.ok(station.length >= 10, `${station.length} cuts in and round the station`);
  assert.ok(wagons.filter(wagon => wagon.start > GHOSTLINE_STATION.start && wagon.end < GHOSTLINE_STATION.end).length >= 5, 'five or more under the shed');
  const sorted = [...wagons].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i].start - sorted[i - 1].end;
    assert.ok(gap >= 100, `${gap.toFixed(0)} m between the wagons at ${sorted[i - 1].end.toFixed(0)} and ${sorted[i].start.toFixed(0)} m`);
  }
  for (let d = 0; d <= 13100; d += 1) {
    const blocked = GHOSTLINE_LANES.filter(lane => insideObstacle(d, lane, 0.1, 0, wagons)).length;
    assert.ok(blocked <= 1, `${blocked} lanes taken at ${d} m`);
  }
  // Nothing on the start, the stage gates or the goal.
  for (const line of [0, ...ghostline().stages.map(stage => stage.end)]) {
    for (const wagon of wagons) assert.ok(wagon.end < line - 150 || wagon.start > line + 150, `a wagon by the line at ${line} m`);
  }
  // R358: the whole road is railway: one track in every lane, from the lead-in before the start to past the goal
  // (the last chunk of scenery ends 600 m after it).
  const goal = ghostline().stages[ghostline().stages.length - 1].end;
  assert.equal(GHOSTLINE_TRACKS.length, GHOSTLINE_LANES.length, 'one track a lane');
  for (const lane of GHOSTLINE_LANES) assert.ok(GHOSTLINE_TRACKS.some(track => track.lateral === lane && track.start <= -300 && track.end >= goal + 600), `a track in lane ${lane} the whole way`);
  assert.equal(GHOSTLINE_CROSSINGS.length, 3, 'three grade crossings of the yard');
});

test('R357: the selected circuit sets the wagon list; the other circuits have none', async () => {
  assert.equal(ROAD_OBSTACLES.length, 0, 'the coast: no wagons');
  await onGhostLine(() => {
    assert.equal(ROAD_OBSTACLES.length, GHOSTLINE_WAGONS.length);
    assert.deepEqual([...LANES], [...GHOSTLINE_LANES]);
    const first = ROAD_OBSTACLES[0];
    assert.equal(obstacleBetween(first.start - 50, first.start + 1, first.lateral, 1), first);
    assert.equal(obstacleBetween(first.start - 50, first.start + 1, first.lateral + 4.1, 1), null, 'the next lane is clear');
  });
  for (const id of ['touge', 'underground']) {
    selectCircuit(id);
    assert.equal(ROAD_OBSTACLES.filter(obstacle => obstacle.kind !== 'divider').length, 0, id);
  }
  selectCircuit('coast');
});

test('R357: a car driven into a wagon hits it (VAGÃO, the clock pays a second) and never passes through it', async () => {
  const R = await initPhysics();
  await onGhostLine(() => {
    const wagon = GHOSTLINE_WAGONS.find(w => w.start > 7000 && w.kind === 'subway')!;
    const state = createGame('f40', 'auto', 7, 0, undefined, true);
    state.distance = wagon.start - 60;
    state.lateral = wagon.lateral;
    state.speed = 140;
    state.gear = 4;
    state.rpm = getRpm(state);
    const traffic = createTraffic(5, { ...COURSES[0].traffic, count: 0 });
    const model = createDuelModel(R, ROSSO_TRACK);
    model.reset([state], traffic);
    const messages: string[] = [];
    let paid = 0;
    let inside = 0;
    const step = 1 / 120;
    for (let i = 0; i < 4 / step; i++) {
      const before = state.timeLeft;
      const out = model.step([state], traffic, [{ throttle: 0.7, brake: 0, steer: 0, handbrake: false }], step);
      for (const event of out.events[0]) if (event.type === 'collision' && event.obstacle) { messages.push(event.message ?? ''); paid = before - state.timeLeft; }
      if (state.distance > wagon.start + 1.5 && state.distance < wagon.end - 1.5 && Math.abs(state.lateral - wagon.lateral) < wagon.halfWidth + 0.6) inside++;
      assert.ok(Number.isFinite(state.distance) && Number.isFinite(state.lateral), 'no NaN');
    }
    model.dispose();
    assert.ok(messages.length >= 1, 'the hit was felt');
    assert.match(messages[0], /^VAGÃO · −1s$/, 'the HUD note of a challenge run');
    assert.ok(paid > 0.99 && paid < 1.05, `the second off the clock: ${paid.toFixed(3)} s`);
    assert.equal(inside, 0, 'never inside the wagon');
  });
});

test('R357: the traffic never appears in a wagon or drives into one, in every course of the circuit', async () => {
  await onGhostLine(() => {
    for (const run of circuitCourses(ghostline()).slice(1)) {
      const traffic = createTraffic(11, run.traffic);
      const state: GameState = createGame('458', 'auto', 3, 0, undefined, false);
      state.distance = 6400;
      resetTraffic(traffic, 11, state.distance);
      const step = 1 / 60;
      let checks = 0;
      for (let i = 0; i < 40 / step; i++) {
        state.distance += 50 * step;
        stepTraffic(traffic, state, step, false);
        for (const car of traffic.cars) {
          if (car.wreck) continue;
          checks++;
          assert.ok(!insideObstacle(car.distance, car.lateral, 0.85, 0), `${run.id}: a car in a wagon at ${car.distance.toFixed(0)} m, lateral ${car.lateral.toFixed(2)} (${(i * step).toFixed(1)} s)`);
        }
      }
      assert.ok(checks > 1000, `${run.id}: ${checks} checks`);
      // Through the station (6.4 → 8.4 km) the player passed the wagons with the traffic around.
      assert.ok(state.distance > GHOSTLINE_STATION.end);
    }
  });
});

test('R357: two rivals race through the station throat and shed: round every wagon, flat out between them', async () => {
  const R = await initPhysics();
  await onGhostLine(() => {
    const ids = ['mike-777', 'agent-nitro'];
    const states: GameState[] = ids.map((id, i) => {
      const profile = rivalById(id);
      const state = createGame(profile.carId, 'auto', 11 + i, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
      state.speed = 220;
      state.gear = 5;
      state.rpm = getRpm(state);
      state.distance = 6500 + i * 14;
      state.lateral = i ? -2.05 : 2.05;
      return state;
    });
    const traffic = createTraffic(5, { ...COURSES[0].traffic, count: 0 });
    const model = createDuelModel(R, ROSSO_TRACK);
    model.reset(states, traffic);
    const drivers = ids.map((id, i) => createDriver(rivalById(id), 41 + i));
    const start = states.map(s => s.distance);
    let hits = 0, respawns = 0;
    const step = 1 / 120;
    for (let i = 0; i < 40 / step && Math.min(...states.map(s => s.distance)) < 8500; i++) {
      const inputs = states.map((s, k) => aiStep(drivers[k], { self: s, other: states[1 - k], traffic: traffic.cars, track: ROSSO_TRACK, handling: getHandling(s.car.id), mode: 'duel', duelMeters: s.distance - start[k] }, step).input);
      const out = model.step(states, traffic, inputs, step);
      for (const events of out.events) for (const event of events) {
        if (event.type === 'collision' && event.obstacle) hits++;
        if (event.type === 'respawn') respawns++;
      }
    }
    model.dispose();
    assert.ok(Math.min(...states.map(s => s.distance)) >= 8500, `both clear the station (${states.map(s => `${s.distance.toFixed(1)} m at ${s.speed.toFixed(1)} km/h`).join(', ')}, ${hits} wagon hits)`);
    assert.ok(hits <= 1 && respawns === 0, `${hits} wagon hits, ${respawns} respawns past eleven wagons`);
  });
});

test('R357: the theme: the wagons drawn where the physics has them, the yard off the road, the El clear of the road', async () => {
  await onGhostLine(() => {
    const theme = GHOSTLINE_THEME;
    assert.deepEqual([...theme.onRoad!], ['ghost_subway_car', 'ghost_boxcar', 'ghost_tank_car'], 'the full models stand on the road');
    for (const model of [...theme.onRoad!, ...theme.onRoad!.map(name => `${name}-lod`)]) {
      assert.ok(theme.models.includes(model), model);
      assert.ok(existsSync(resolve(project, 'dist', 'assets', 'environment', `${model}.glb`)), `${model}.glb in the game`);
    }
    for (const texture of ['ghost_bricks_a.webp', 'ghost_bricks_b.webp']) assert.ok(existsSync(resolve(project, 'dist', 'assets', 'environment', texture)), texture);
    assert.equal(theme.guardrails, false, 'a sidewalk railing of its own');
    assert.ok(theme.tunnels && theme.tunnelAir && theme.cityLight, 'the shed, its air and the light of the city');
    const materials = new Proxy({} as Materials, { get: (target, key: string) => (target[key] ??= new THREE.MeshBasicMaterial({ name: key })) });
    const onRoad: { distance: number; lateral: number; model: string }[] = [];
    const yard: { distance: number; lateral: number; model: string }[] = [];
    let shed = 0;
    for (let start = -300; start < TOTAL_LENGTH + 600; start += 300) {
      const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start, end: start + 300, placements: Object.fromEntries(theme.models.map(name => [name, []])) };
      chunk.group.add(chunk.detail);
      theme.chunk(chunk, materials);
      theme.tunnels!(chunk, ghostline(), materials);
      for (const [model, placements] of Object.entries(chunk.placements)) {
        for (const p of placements) (model.endsWith('-lod') ? yard : onRoad).push({ distance: p.distance, lateral: p.lateral, model });
      }
      chunk.group.traverse(object => { if (object.name === 'vesper-platform') shed++; });
      if (start <= GHOSTLINE_STATION.start + 100 && start + 300 > GHOSTLINE_STATION.start + 100) {
        assert.ok(chunk.guardrails?.some(mesh => mesh.name === 'vesper-face'), 'the platform faces count as the guardrail');
      }
    }
    // Every wagon of the physics drawn once per car, on its side of the road (scenery lateral = −gameplay lateral).
    assert.equal(onRoad.length, 24);
    for (const wagon of GHOSTLINE_WAGONS) {
      const drawn = onRoad.filter(p => p.distance > wagon.start && p.distance < wagon.end);
      assert.equal(drawn.length, wagon.cars, `the cut at ${wagon.start.toFixed(0)} m`);
      for (const p of drawn) {
        assert.equal(p.lateral, -wagon.lateral);
        assert.equal(p.model, { subway: 'ghost_subway_car', boxcar: 'ghost_boxcar', tank: 'ghost_tank_car' }[wagon.kind]);
      }
    }
    // The yard: strings of wagons on its tracks, left of the road in stage 2, clear of the grade crossings.
    assert.ok(yard.length >= 60 && yard.length <= 400, `${yard.length} wagons in the yard`);
    for (const car of yard) {
      assert.ok(car.lateral >= 16 && car.lateral <= 44, `yard wagon at lateral ${car.lateral}`);
      assert.equal(ghostZone(car.distance), 'yard');
      for (const crossing of GHOSTLINE_CROSSINGS) assert.ok(Math.abs(car.distance - crossing.at) >= 40, `a wagon on the crossing at ${crossing.at} m`);
    }
    assert.equal(shed, 3, 'the shed spans three chunks (7350-8050 m), two platforms each');
    // The El: beside the road at 14.5 m from the middle, over it only in its two crossovers and out round the shed.
    let crossings = 0;
    for (let s = -280; s < TOTAL_LENGTH + 760; s += 5) {
      const L = elLateral(s);
      if (L > 0 !== elLateral(s + 5) > 0) crossings++;
      const over = (s > 1000 && s < 1300) || (s > 10500 && s < 10800);
      if (!over) assert.ok(Math.abs(L) - EL.half >= RAIL_OFFSET + 1, `the El's columns off the road at ${s} m (${L.toFixed(1)})`);
      if (s > GHOSTLINE_STATION.start - 10 && s < GHOSTLINE_STATION.end + 10) assert.ok(Math.abs(L) - EL.half > SHED_SHAPE.wall + 4, 'round the station shed');
    }
    assert.equal(crossings, 2, 'it crosses over the road twice');
    assert.ok(EL.deck - 0.75 - 0.6 > 6, 'the girders well over the roofs of the cars where it crosses');
  });
});

test('R357: trains run both ways on the El, the station lamps flicker out of step, the lights stay under the bloom', () => {
  const directions = new Set(Array.from({ length: TRAINS.count }, (_, i) => trainOf(i).direction));
  assert.deepEqual([...directions].sort(), [-1, 1]);
  for (let i = 0; i < TRAINS.count; i++) {
    const train = trainOf(i);
    assert.ok(train.speed >= TRAINS.speed[0] && train.speed <= TRAINS.speed[1]);
    const a = trainCarAt(i, 0, 10), b = trainCarAt(i, 1, 10);
    if (a !== null && b !== null) assert.ok(Math.abs(Math.abs(a - b) - TRAINS.pitch) < 1e-6, 'cars coupled at their pitch');
    const later = trainCarAt(i, 0, 11);
    if (a !== null && later !== null && Math.abs(later - a) < 100) assert.ok(Math.abs(later - a - train.direction * train.speed) < 1e-6, 'moving its way');
  }
  const levels = Array.from({ length: 600 }, (_, k) => flickerAt(0, k / 30));
  assert.ok(levels.every(level => level >= 0 && level <= 1));
  assert.ok(levels.filter(level => level === 1).length > 300, 'mostly lit');
  assert.ok(levels.filter(level => level < 0.6).length > 20, 'with stutters and dark moments');
  const other = Array.from({ length: 600 }, (_, k) => flickerAt(1, k / 30));
  assert.ok(levels.some((level, k) => level !== other[k]), 'the groups out of step');
  const threshold = createAtmosphere().get({ warmth: 0, night: 1 }).bloomThreshold;
  for (const [name, glow] of Object.entries({ windows: GHOST_LIGHT.windows, shops: GHOST_LIGHT.shops, signs: GHOST_LIGHT.signs, flicker: GHOST_LIGHT.flicker, bulb: GHOST_LIGHT.bulb, train: GHOST_LIGHT.train, flood: GHOST_LIGHT.flood })) {
    assert.ok(glow + 0.07 < threshold, `${name}: ${(glow + 0.07).toFixed(2)} < bloom ${threshold}`);
  }
  const sky = SKIES.ghostline;
  assert.ok(sky, 'its own night sky');
  assert.ok((sky.stages ?? []).filter(stage => Object.keys(stage).length).length >= 3, 'changes per stage');
  assert.ok(sky.placement.moon.elevation <= 15, 'the moon low');
});

test('R358: the road is railway, not asphalt: ties and ballast in every lane, the rails in 3D, no road paint', async () => {
  // The theme's road material takes the place of the asphalt, with the bed texture made from the CC0 maps.
  assert.equal(RAILBED.file, 'ghost_railbed.webp');
  const bed = resolve(project, 'dist', 'assets', 'environment', RAILBED.file);
  assert.ok(existsSync(bed), 'the bed texture in the game');
  assert.ok(statSync(bed).size < 1.5 * 1024 * 1024, `the bed texture is ${(statSync(bed).size / 1024).toFixed(0)} KB`);
  const webp = readFileSync(bed);
  assert.equal(webp.toString('latin1', 0, 4) + webp.toString('latin1', 8, 12), 'RIFFWEBP', 'a WebP');
  for (const source of ['ghost_ballast.jpg', 'ghost_ballast_ao.jpg', 'ghost_ties.jpg']) assert.ok(existsSync(resolve(project, 'source-assets', 'environment', source)), source);
  assert.ok(existsSync(resolve(project, 'development', 'assets', 'make-railbed.mjs')), 'the tool that makes it');
  const theme = read('src', 'world', 'ghostline.ts');
  assert.match(theme, /road: new THREE\.MeshStandardMaterial\(\{ color: RAILBED\.tint, map: railBedTexture\(\)/, 'the road material of the theme');
  // The rail bed and Forja Solar have their own surface markings.
  assert.equal(GHOSTLINE_THEME.roadPaint, false, 'no lane dashes, edge lines or centre lines');
  for (const file of readdirSync(resolve(project, 'src', 'world'))) {
    if (['ghostline.ts', 'forjaSolar.ts', 'common.ts'].includes(file)) continue;
    const text = read('src', 'world', file);
    assert.doesNotMatch(text, /^\s*(?:roadPaint|road)\s*:/m, `${file}: keeps asphalt and road markings`);
  }
  await onGhostLine(() => {
    // The texture's tracks under the lanes: the road's uv is (lateral, distance) / 7 m, scaled by RAILBED.repeat.
    const road = getRibbon(0, 10, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH);
    const uv = road.getAttribute('uv');
    // (a Float32 attribute)
    assert.ok(Math.abs(uv.getX(0) - -ROAD_HALF_WIDTH / 7) < 1e-6 && Math.abs(uv.getY(uv.count - 1) - 10 / 7) < 1e-6, 'the road uv the mapping assumes');
    const frac = (v: number) => v - Math.floor(v);
    const texX = (sceneryLateral: number) => frac(sceneryLateral / 7 * RAILBED.repeat[0]);
    const halves = GHOSTLINE_LANES.map(lane => texX(-lane));
    for (const [index, x] of halves.entries()) {
      assert.ok(RAILBED.trackU.some(u => Math.abs(u - x) < 1e-9), `lane ${index + 1} on a track of the texture (u ${x.toFixed(4)})`);
      if (index > 0) assert.notEqual(x, halves[index - 1], 'neighbouring lanes on different halves (different ties)');
      // The texture's rail feet (made at ±gauge from each half's middle, 2048 px across 8.2 m) under the 3D rails.
      for (const g of [-EL.gauge, EL.gauge]) {
        const expected = x + Math.round(1.435 / 2 / (4.1 / 1024)) / 2048 * Math.sign(g);
        assert.ok(Math.abs(texX(-GHOSTLINE_LANES[index] + g) - expected) < 1.5 / 2048, `the rail foot of lane ${index + 1} under its rail`);
      }
    }
    assert.ok(Math.abs(RAILBED.repeat[1] * RAILBED.length - 7) < 1e-9, 'one lane length of bed per repeat');
    // The rails of every lane the whole way, the rail heads at railTop; the wagons on them.
    const materials = new Proxy({} as Materials, { get: (target, key: string) => (target[key] ??= new THREE.MeshBasicMaterial({ name: key })) });
    for (let start = -300; start < TOTAL_LENGTH + 600; start += 300) {
      const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start, end: start + 300, placements: Object.fromEntries(GHOSTLINE_THEME.models.map(name => [name, []])) };
      chunk.group.add(chunk.detail);
      GHOSTLINE_THEME.chunk(chunk, materials);
      const count = (name: string) => chunk.group.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && (o.material as THREE.Material).name === name).reduce((sum, mesh) => sum + mesh.count, 0);
      const rails = GHOSTLINE_LANES.length * 2 * (300 / 10);
      assert.ok(count('railHead') >= rails && count('railWeb') >= rails, `${count('railHead')} rail heads in the chunk at ${start} m`);
      const heads = chunk.group.children.find((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && (o.material as THREE.Material).name === 'railHead')!;
      const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
      heads.getMatrixAt(0, matrix);
      matrix.decompose(position, quaternion, scale);
      const top = position.y + scale.y / 2 - getRoadSample(chunk.start + 5).position.y;
      assert.ok(Math.abs(top - RAILBED.railTop) < 0.02, `the rail heads ${top.toFixed(3)} m over the road`);
      for (const model of GHOSTLINE_THEME.onRoad!) for (const p of chunk.placements[model]) assert.equal(p.height, RAILBED.railTop, 'a wagon on the rails');
    }
  });
  assert.ok(RAILBED.railTop < 0.08, 'low enough that a tyre crossing a rail hides it (the car drives on the same flat road)');
});

test('R357: the wagons and the bricks are free assets, credited everywhere, with the licence note and the changes', () => {
  const note = read('source-assets', 'environment', 'ghostline.license.txt');
  const models = [
    ['Subway Car (R62A)', 'Subin', 'subway-car-r62a-eeccd33aab144e76937c1ebdbc1faa74'],
    ['Railroad Car', 'Alana G', 'railroad-car-ad43e7cb927c4c2ab9951bae44f5d1f4'],
    ['Graffiti Railway Tank', 'Yaroslav Dubovikov', 'graffiti-railway-tank-dda4e35b3d0444ce837f6db3819bd2a0'],
  ];
  for (const file of ['ghost_subway_car.glb', 'ghost_boxcar.glb', 'ghost_tank_car.glb', 'ghost_bricks_a.jpg', 'ghost_bricks_b.jpg']) {
    assert.ok(existsSync(resolve(project, 'source-assets', 'environment', file)), `source copy ${file}`);
    assert.ok(note.includes(file), `the note lists ${file}`);
  }
  assert.match(note, /CC BY 4\.0/);
  assert.match(note, /CC0/);
  assert.match(note, /blurred/, 'the marks taken off the tank');
  const credits = { md: read('docs', 'credits.md'), licenses: read('LICENSES.md'), txt: read('dist', 'assets', 'CREDITS.txt'), game: read('src', 'main.ts') };
  for (const [title, author, page] of models) {
    assert.ok(note.includes(title) && note.includes(author) && note.includes(page), `${title} in the note`);
    for (const [where, text] of Object.entries(credits)) {
      assert.ok(text.includes(title), `${title} in ${where}`);
      assert.ok(text.includes(author), `${author} in ${where}`);
    }
    for (const where of ['md', 'licenses', 'txt'] as const) assert.ok(credits[where].includes(page), `${title}'s page in ${where}`);
  }
  for (const where of ['md', 'licenses', 'txt'] as const) assert.match(credits[where], /Bricks101/);
  assert.match(credits.game, /ambientCG/);
  // R358: the ballast and the ties of the track bed (CC0 ambientCG), with the copies and the note.
  for (const file of ['ghost_ballast.jpg', 'ghost_ballast_ao.jpg', 'ghost_ties.jpg', 'ghost_railbed.webp']) assert.ok(note.includes(file), `the note lists ${file}`);
  for (const id of ['Rocks006', 'Wood035']) {
    assert.ok(note.includes(`https://ambientcg.com/view?id=${id}`), `${id} in the note`);
    for (const where of ['md', 'licenses', 'txt'] as const) assert.ok(credits[where].includes(id), `${id} in ${where}`);
  }
});
