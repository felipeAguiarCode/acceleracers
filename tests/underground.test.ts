// R305: Infinita Underground Expressway, an endless tube under the city at night: long straights, a few short rough
// bends, four traffic levels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CIRCUITS, TUNNEL_RUSH, UNDERGROUND_BUMPS, circuitCourse, circuitCourses, selectCircuit, tunnelAt, tunnelRushAt } from '../src/circuits';
import { COURSES } from '../src/courses';
import { STAGES } from '../src/stages';
import { RAIL_OFFSET, ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH } from '../src/track';
import { LANES } from '../src/traffic';
import { createRoadClearance } from '../src/world/clearance';
import { setRoadClearance, type Chunk, type Materials } from '../src/world/common';
import { TUBE, TUBE_STAGES, UNDERGROUND_AIR, UNDERGROUND_THEME, cityTowers } from '../src/world/underground';
import { SKIES } from '../src/render/skies';
import { SPEED_LINES } from '../src/render/speedLines';
import { POST } from '../src/render/post';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { createGame, getRpm, type GameState } from '../src/game';
import { createTraffic } from '../src/traffic';
import { getHandling } from '../src/physics/handling';
import { rivalById, rivalCar } from '../src/battle/rivals';
import { aiStep, createDriver } from '../src/ai/driver';

const underground = () => CIRCUITS.find(circuit => circuit.id === 'underground')!;
/** Places of other works the circuit must not borrow (original names only). */
const BORROWED = /wangan|shuto|c1|yaesu|bayshore|tokyo|midnight club|ridge racer|burnout/i;

test('R305: a new circuit: 13.8 km in four long stages at night, three one-way lanes, original names', () => {
  const circuit = underground();
  assert.equal(circuit.name, 'INFINITA UNDERGROUND EXPRESSWAY');
  assert.equal(circuit.profile.length, 13800);
  assert.equal(circuit.stages.length, 4);
  circuit.stages.forEach((stage, i) => {
    assert.ok(stage.length >= 3000 && stage.length <= 3600, `${stage.name}: ${stage.length} m (long stages, R276)`);
    if (i) assert.equal(stage.start, circuit.stages[i - 1].end);
    assert.doesNotMatch(`${stage.name} ${stage.jp}`, BORROWED);
  });
  assert.equal(circuit.defaultTime, 'night');
  assert.deepEqual([...circuit.lanes!], [-3.6, 0, 3.6]);
  assert.equal(circuit.profile.railOffset, 7.6);
  assert.equal(circuit.profile.gradeShare, 1, 'the dives and the kicks slow and speed the car');
  for (const text of [circuit.name, circuit.jp, circuit.place, circuit.text, ...circuit.startBanner, ...circuit.finishBanner, ...circuit.tunnels.map(t => `${t.name} ${t.jp}`)]) {
    assert.doesNotMatch(text, BORROWED, text);
  }
});

test('R305: four runs, one per traffic level: none, light, intermediate and heavy; no fifth run (a saved expert falls back to heavy)', () => {
  const circuit = underground();
  const runs = circuitCourses(circuit);
  assert.deepEqual(runs.map(run => run.id), ['free', 'easy', 'normal', 'hard']);
  const counts = runs.map(run => run.traffic.count);
  assert.equal(counts[0], 0, 'no traffic');
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] > counts[i - 1], `more traffic each level: ${counts.join(' < ')}`);
  assert.ok(counts[3] >= 3 * counts[1], 'heavy is a lot more than light');
  assert.deepEqual(runs.map(run => run.densityLabel), ['ZERO', 'LIGHT', 'MEDIUM', 'HEAVY']);
  for (const run of runs.slice(1)) assert.deepEqual([...(run.traffic.oncomingLanes ?? [])], [], `${run.name}: one way`);
  // The spacing tightens with the level (heavy: the three lanes full).
  const spacing = runs.slice(1).map(run => run.traffic.spacing ?? 0);
  assert.ok(spacing[0] > spacing[1] && spacing[1] > spacing[2], spacing.join(' > '));
  assert.equal(circuitCourse('expert', circuit).id, 'hard');
  assert.equal(circuit.previewShare.length, runs.length);
  // Other circuits keep their five runs.
  for (const other of CIRCUITS.filter(c => c.id !== 'underground')) assert.equal(circuitCourses(other).length, COURSES.length, other.id);
});

test('R305: long straight runs and few bends; each stage has one short rough S (R 160-260 m)', () => {
  selectCircuit('underground');
  try {
    let straight = 0, total = 0, run = 0, longest = 0, longRuns = 0;
    const tight: number[] = [];
    for (let d = 0; d <= TOTAL_LENGTH; d += 5) {
      const curvature = Math.abs(ROSSO_TRACK.curvature(d));
      total += 5;
      if (curvature < 1 / 1500) { straight += 5; run += 5; } else { if (run >= 800) longRuns++; longest = Math.max(longest, run); run = 0; }
      if (curvature > 1 / 300) tight.push(d);
    }
    if (run >= 800) longRuns++;
    longest = Math.max(longest, run);
    assert.ok(straight / total > 0.75, `${(100 * straight / total).toFixed(0)}% nearly straight`);
    // Measured: 1.37, 1.27, 2.67, 2.87 and 2.83 km between the bends.
    assert.ok(longRuns >= 5, `${longRuns} runs of 800 m or more`);
    assert.ok(longest >= 2500, `the longest run: ${longest} m`);
    // The tight bends come in short clusters (the rough S's), one per stage.
    const clusters: number[][] = [];
    for (const d of tight) { const last = clusters.at(-1); if (last && d - last.at(-1)! < 150) last.push(d); else clusters.push([d]); }
    assert.ok(clusters.length >= 4 && clusters.length <= 6, `${clusters.length} clusters of tight bends`);
    // Short against the runs: two arcs of about 200 m back to back (the S), at most 600 m of tight bends.
    for (const cluster of clusters) assert.ok(cluster.at(-1)! - cluster[0] < 600, `a short rough section at ${cluster[0]} m: ${cluster.at(-1)! - cluster[0]} m`);
    for (const stage of STAGES) assert.ok(clusters.some(c => c[0] >= stage.start && c[0] < stage.end), `${stage.name}: its rough S`);
    let sharpest = 0;
    for (let d = 0; d <= TOTAL_LENGTH; d += 2) sharpest = Math.max(sharpest, Math.abs(ROSSO_TRACK.curvature(d)));
    assert.ok(1 / sharpest >= 160, `the tightest bend R ${(1 / sharpest).toFixed(0)} m`);
  } finally {
    selectCircuit('coast');
  }
});

test('R305: the rough sections jolt the road (dip, kick, dip), the middle stages dive under the river and the canal, the tube stays under the street', () => {
  const circuit = underground();
  const track = circuit.track();
  // Each rough S is a dip, a kick and a dip within 500 m: at least 3.5 m between the lowest and highest point.
  const jolts = UNDERGROUND_BUMPS.filter(([, height, half]) => half < 100);
  assert.ok(jolts.length >= 12, `${jolts.length} jolts`);
  for (const [at] of jolts.filter(([, height]) => height > 0)) {
    let low = Infinity, high = -Infinity;
    for (let d = at - 250; d <= at + 250; d += 5) { const y = track.elevation(d); low = Math.min(low, y); high = Math.max(high, y); }
    assert.ok(high - low >= 3.5, `the jolt at ${at} m: ${(high - low).toFixed(1)} m`);
  }
  const dives = UNDERGROUND_BUMPS.filter(([, height, half]) => half > 250);
  assert.equal(dives.length, 2, 'the river and the canal');
  assert.ok(dives[0][0] > circuit.stages[1].start + 350 && dives[0][0] < circuit.stages[1].end - 350, 'the river dive in the middle of stage 2');
  assert.ok(dives[1][0] > circuit.stages[2].start + 350 && dives[1][0] < circuit.stages[2].end - 350, 'the canal dive in the middle of stage 3');
  // From the portal to the exit the tube's ceiling passes under the street; the start and the goal are in open cuts.
  const [tube] = circuit.tunnels;
  for (let d = tube.start; d <= tube.end; d += 10) assert.ok(track.elevation(d) + TUBE.ceiling < TUBE.street + 0.05, `ceiling under the street at ${d} m`);
  assert.ok(track.elevation(60) > -3, 'the start line is in a shallow cut');
  assert.ok(track.elevation(TOTAL_LENGTH - 35) > -3 || track.elevation(circuit.profile.length - 35) > -3, 'so is the goal');
  // Grades a car can take flat out (the steepest pitch of the jolts and the ramps).
  let steepest = 0;
  for (let d = 0; d <= circuit.profile.length; d += 2) steepest = Math.max(steepest, Math.abs(track.elevation(d + 2) - track.elevation(d)) / 2);
  assert.ok(steepest < 0.09, `the steepest grade ${(steepest * 100).toFixed(1)}%`);
});

test('R305: one endless tube with the speed rush: extra blur and speed lines inside it, nothing on other circuits', () => {
  const circuit = underground();
  const [tube] = circuit.tunnels;
  assert.ok(tube.end - tube.start > 13000);
  assert.equal(tunnelAt((tube.start + tube.end) / 2, circuit), 1);
  assert.equal(tunnelRushAt(7000, circuit), 1);
  assert.equal(tunnelRushAt(0, circuit), 0);
  assert.equal(tunnelRushAt(TOTAL_LENGTH + 300, circuit), 0);
  for (const other of CIRCUITS.filter(c => c.id !== 'underground')) {
    for (const t of other.tunnels) assert.equal(tunnelRushAt((t.start + t.end) / 2, other), 0, `${other.id}: no rush in its tunnels`);
  }
  assert.ok(TUNNEL_RUSH.blur > 0 && TUNNEL_RUSH.blur <= 0.3, 'within the blur boost the post pass takes');
  assert.ok(POST.speedBlur.start <= 200);
  assert.ok(SPEED_LINES.tunnelBoost > 0 && SPEED_LINES.tunnelBoost <= 0.3);
});

test('R305: the tube: kerb face on the physics rail, walls and ceiling clear of the cars, four stage looks, gates hung under the ceiling', () => {
  selectCircuit('underground');
  try {
    assert.equal(TUBE.kerb, RAIL_OFFSET, 'the cars scrape the kerb, not thin air');
    assert.ok(TUBE.gutter >= SHOULDER_HALF_WIDTH - 1e-9 && TUBE.wall > TUBE.kerb && TUBE.chamfer < TUBE.wall);
    assert.ok(TUBE.ceiling >= 6 && TUBE.wallTop < TUBE.ceiling);
    assert.ok(TUBE.ceiling - TUBE.fan.radius * 2 - 0.25 > 4.5, 'the jet fans hang well over the roofs of the cars');
    assert.ok(TUBE.light.spacing <= 3, 'a fixture every 3 m: the strobe streams into lines at speed');
    assert.equal(TUBE_STAGES.length, STAGES.length, 'a look per stage');
    // Every lane is between the kerbs.
    for (const lane of LANES) assert.ok(Math.abs(lane) + 1 < TUBE.kerb, `lane ${lane}`);
    const theme = UNDERGROUND_THEME;
    assert.equal(theme.guardrails, false, 'no guardrail: the walkway kerb is the wall');
    assert.equal(underground().wallNote, 'WALL HIT', 'a hit on the side is called a wall hit');
    assert.equal(underground().streetLevel, TUBE.street, 'the card measures the depth from the street the cuts climb to');
    assert.equal(theme.reflectors, false);
    assert.equal(theme.kerbs, false);
    assert.equal(theme.models.length, 0, 'everything drawn in code (no downloaded asset)');
    assert.ok(theme.tunnels, 'the theme draws its tube');
    assert.ok(theme.reach! < 1, 'the haze hides what is beyond it: shorter draw distance');
    const [tube] = underground().tunnels;
    for (const stage of STAGES.slice(1)) {
      assert.ok(stage.start > tube.start && stage.start < tube.end, `${stage.name}: its gate is in the tube`);
      assert.equal(theme.roofAt!(stage.start), TUBE.ceiling, `${stage.name}: hung under the ceiling`);
    }
    assert.equal(theme.roofAt!(60), null, 'the start gate stands in the open cut');
    assert.equal(theme.roofAt!(TOTAL_LENGTH), null, 'so does the goal');
    // The haze: its own colour per stage, closing in well before the draw distance.
    const air = UNDERGROUND_AIR;
    const colours = STAGES.map(stage => air.fog(stage.start + stage.length / 2, new THREE.Color()).getHexString());
    assert.equal(new Set(colours).size, STAGES.length, colours.join(' '));
    assert.ok(air.near < air.far && air.far < 900 * theme.reach!, `haze ${air.near}-${air.far} m`);
    // The tube of one chunk deep inside: two rows of fixtures every 3 m, fans, exits, SOS niches.
    const materials = new Proxy({} as Materials, { get: (target, key: string) => (target[key] ??= new THREE.MeshBasicMaterial({ name: key })) });
    const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start: 4200, end: 4500, placements: {} };
    chunk.group.add(chunk.detail);
    theme.tunnels!(chunk, underground(), materials);
    const count = (group: THREE.Group, name: string) => {
      let n = 0;
      group.traverse(object => { if ((object as THREE.Mesh).material && ((object as THREE.Mesh).material as THREE.Material).name === name) n += object instanceof THREE.InstancedMesh ? object.count : 1; });
      return n;
    };
    assert.equal(count(chunk.group, 'tubeLight1'), 200, 'two rows of 100 fixtures in 300 m (stage 2 colours)');
    assert.ok(count(chunk.group, 'tubePool1') >= 49, 'a pool of light on the road every 6 m');
    assert.ok(count(chunk.detail, 'tubeFan') >= 2, 'a pair of jet fans');
    assert.ok(count(chunk.detail, 'tubeExit') >= 2, 'green emergency exits');
    assert.ok(count(chunk.detail, 'tubeSos') >= 6, 'red SOS niches');
    assert.ok(count(chunk.group, 'tubeWall1') === 2 && count(chunk.group, 'tubeCeiling') === 1, 'the walls and the ceiling');
    assert.equal(count(chunk.group, 'cutWall'), 0, 'no open cut inside');

    const checkpointChunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start: 3300, end: 3600, placements: {} };
    theme.tunnels!(checkpointChunk, underground(), materials);
    assert.equal(count(checkpointChunk.detail, 'tubeFan'), 0, 'the fan pair at 3500 m must leave the checkpoint sign visible');
  } finally {
    selectCircuit('coast');
  }
});

test('R305: the towers round the open cuts never stand on the road (R188), and the circuit has its own sky with changes per stage', () => {
  selectCircuit('underground');
  try {
    setRoadClearance(createRoadClearance(SHOULDER_HALF_WIDTH));
    const towers = cityTowers();
    assert.ok(towers.length >= 20, `${towers.length} towers`);
    for (const tower of towers) assert.ok(Math.abs(tower.lateral) - Math.hypot(tower.width, tower.deep) / 2 > TUBE.wall, `tower at ${tower.distance} m clear of the cut`);
    const [tube] = underground().tunnels;
    for (const tower of towers) assert.ok(tower.distance < tube.start + 600 || tower.distance > tube.end - 800, 'only round the open cuts');
  } finally {
    setRoadClearance(null);
    selectCircuit('coast');
  }
  const sky = SKIES.underground;
  assert.ok(sky, 'its own night sky');
  assert.ok(Object.keys(sky.stages ?? {}).length >= 3, 'changes per stage');
});

test('R305: two rivals race through a rough S and the river dive: no NaN, flat out on the straights, rarely in the wall', async () => {
  const R = await initPhysics();
  selectCircuit('underground');
  try {
    const ids = ['mike-777', 'agent-nitro'];
    const states: GameState[] = ids.map((id, i) => {
      const profile = rivalById(id);
      const state = createGame(profile.carId, 'auto', 11 + i, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
      state.speed = 220;
      state.gear = 5;
      state.rpm = getRpm(state);
      state.distance = 4900 + i * 14;
      state.lateral = i ? -3.6 : 3.6;
      return state;
    });
    const traffic = createTraffic(5, { ...COURSES[0].traffic, count: 0 });
    const model = createDuelModel(R, ROSSO_TRACK);
    model.reset(states, traffic);
    const drivers = ids.map((id, i) => createDriver(rivalById(id), 41 + i));
    const start = states.map(s => s.distance);
    let walls = 0, respawns = 0, top = 0;
    const seconds = 30, step = 1 / 120;
    for (let i = 0; i < seconds / step; i++) {
      const inputs = states.map((s, k) => aiStep(drivers[k], { self: s, other: states[1 - k], traffic: traffic.cars, track: ROSSO_TRACK, handling: getHandling(s.car.id), mode: 'duel', duelMeters: s.distance - start[k] }, step).input);
      const out = model.step(states, traffic, inputs, step);
      for (const events of out.events) for (const event of events) {
        if (event.type === 'collision' && event.kind === 'wall') walls++;
        if (event.type === 'respawn') respawns++;
      }
      for (const s of states) { assert.ok(Number.isFinite(s.distance) && Number.isFinite(s.lateral) && Number.isFinite(s.speed), 'no NaN'); top = Math.max(top, s.speed); }
    }
    const km = states.reduce((sum, s, k) => sum + (s.distance - start[k]) / 1000, 0);
    const average = km / (2 * seconds) * 3600;
    // From 4.9 km: the river dive (5.42 km) and the rough S of stage 2 (6.2-6.65 km).
    assert.ok(Math.min(...states.map(s => s.distance)) > 6700, 'both cleared the rough S');
    assert.ok(average > 200, `average ${average.toFixed(0)} km/h`);
    assert.ok(top > 260, `top ${top.toFixed(0)} km/h`);
    assert.ok(walls <= 3 && respawns === 0, `${walls} wall hits, ${respawns} respawns in ${km.toFixed(2)} km`);
    model.dispose();
  } finally {
    selectCircuit('coast');
  }
});
