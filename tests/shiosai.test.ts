// R287: Shiosai Skyway, a new circuit from the track generator: high Japanese bridges over the sea at night, many
// tight bends and circular areas (keyhole loops) that force the player and the OUTRUN rivals to drift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CIRCUITS, SHIOSAI_PIECES, circuitCourses, circuitTime, selectCircuit } from '../src/circuits';
import { COURSES } from '../src/courses';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH, getRoadSample, sceneryPoint } from '../src/track';
import { createRoadClearance } from '../src/world/clearance';
import { keepClear, setClearZones, setRoadClearance, type Chunk, type Materials } from '../src/world/common';
import { tunnelClearZones } from '../src/world/tunnels';
import { SEA_LEVEL, SHIOSAI_LOOPS, SHIOSAI_SPANS, SHIOSAI_THEME, loopCentre } from '../src/world/shiosai';
import { SKIES } from '../src/render/skies';
import { generateTrack, spanRanges, statsOf } from '../development/tracks/generator';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { createGame, getRpm, type GameState } from '../src/game';
import { createTraffic } from '../src/traffic';
import { getHandling } from '../src/physics/handling';
import { rivalById, rivalCar } from '../src/battle/rivals';
import { aiStep, createDriver } from '../src/ai/driver';

const shiosai = () => CIRCUITS.find(circuit => circuit.id === 'shiosai')!;
/** Places and people of other works the circuit must not borrow (original names only). */
const BORROWED = /wangan|shuto|rainbow\s*bridge|akashi|seto|tokyo\s*bay|aqua\s*line|bayshore|c1|daikoku|tatsumi|shibaura|yokohama|kobe/i;

test('R287: a whole new circuit: about 13 km in four stages of 3 km or more, at night, original names, no traffic, five runs', () => {
  const circuit = shiosai();
  assert.equal(circuit.profile.length, 13000);
  assert.equal(circuit.stages.length, 4);
  circuit.stages.forEach((stage, i) => {
    assert.ok(stage.length >= 3000 && stage.length <= 3600, `${stage.name}: ${stage.length} m`);
    if (i) assert.equal(stage.start, circuit.stages[i - 1].end);
  });
  // About the size of the Hanafubuki (12.9 km), the last circuit made before it.
  const sakura = CIRCUITS.find(c => c.id === 'sakura')!;
  assert.ok(Math.abs(circuit.profile.length - sakura.profile.length) < 600, 'about the same length as the last circuit');
  assert.equal(circuit.defaultTime, 'night');
  assert.equal(circuit.lanes.length, 4, 'four lanes, room to drift side by side');
  assert.ok(circuit.profile.railOffset > circuit.profile.roadHalfWidth + 1);
  assert.equal(circuit.trafficScale, 0);
  const courses = circuitCourses(circuit);
  assert.deepEqual(courses.map(course => course.id), COURSES.map(course => course.id));
  const others = CIRCUITS.filter(c => c.id !== 'shiosai').flatMap(c => circuitCourses(c).map(course => course.name));
  for (const course of courses) {
    assert.ok(!others.includes(course.name), `${course.id}: its own name (${course.name})`);
    assert.equal(course.flowLabel, 'BRIDGES');
    assert.equal(course.densityLabel, 'ZERO');
  }
  const clocks = courses.map(course => circuitTime(circuit, course.time));
  for (let i = 1; i < clocks.length; i++) assert.ok(clocks[i].start < clocks[i - 1].start && clocks[i].bonus < clocks[i - 1].bonus, courses[i].id);
  const words = [circuit.name, circuit.jp, circuit.tag, circuit.place, circuit.text, ...circuit.startBanner, ...circuit.finishBanner,
    ...circuit.stages.flatMap(stage => [stage.name, stage.jp]), ...circuit.tunnels.flatMap(tunnel => [tunnel.name, tunnel.jp]),
    ...courses.flatMap(course => [course.name, course.jp, course.text]), ...SHIOSAI_SPANS.map(span => span.name)].join(' | ');
  assert.ok(!BORROWED.test(words), `borrowed name in: ${words.match(BORROWED)?.[0]}`);
});

test('R287: made with the generator: the bridge style, seed 10, gives exactly the road in the game', () => {
  const plan = generateTrack({ style: 'bridge', seed: 10, id: 'shiosai' });
  assert.deepEqual(plan.pieces, SHIOSAI_PIECES);
  assert.deepEqual(plan.stages.map(stage => stage.length), shiosai().stages.map(stage => stage.length));
  const stats = statsOf(plan);
  assert.equal(stats.loops.reduce((a, b) => a + b, 0), SHIOSAI_LOOPS.length, 'eleven circular areas');
  assert.ok(stats.loops.every(count => count >= 2), `loops on every stage: ${stats.loops}`);
  assert.ok(stats.hairpins.reduce((a, b) => a + b, 0) >= 6, 'and hairpins between them');
  assert.equal(stats.clearance.length, 0, 'no pass too close');
  // The main spans of the world stand on the generator's span straights.
  const spans = spanRanges(plan);
  assert.equal(spans.length, SHIOSAI_SPANS.length);
  spans.forEach(([from, to], i) => {
    assert.ok(Math.abs(from - SHIOSAI_SPANS[i].from) < 3 && Math.abs(to - SHIOSAI_SPANS[i].to) < 3, `span ${i + 1}: ${from}-${to}`);
  });
});

test('R287: circular areas everywhere: constant-radius circles of 200° or more that keep the car sideways, plus tight bends', () => {
  selectCircuit('shiosai');
  try {
    for (const [from, to] of SHIOSAI_LOOPS) {
      let turned = 0;
      const radii: number[] = [];
      for (let s = from + 30; s <= to - 30; s += 2) radii.push(1 / Math.abs(ROSSO_TRACK.curvature(s)));
      for (let s = from; s < to; s += 2) turned += ROSSO_TRACK.curvature(s) * 2;
      const min = Math.min(...radii), max = Math.max(...radii);
      assert.ok(min >= 52 && max <= 70, `loop at ${from}: radius ${min.toFixed(0)}-${max.toFixed(0)} m`);
      assert.ok(max - min < 6, `loop at ${from}: a constant radius (${min.toFixed(1)}-${max.toFixed(1)} m)`);
      assert.ok(Math.abs(turned) * 180 / Math.PI >= 190, `loop at ${from}: turns ${(Math.abs(turned) * 180 / Math.PI).toFixed(0)}°`);
    }
    // Lots of tight bends: well over a third of the course is curved tighter than R 120 m.
    let tight = 0, total = 0;
    for (let s = 0; s < TOTAL_LENGTH; s += 5, total++) if (Math.abs(ROSSO_TRACK.curvature(s)) > 1 / 120) tight++;
    assert.ok(tight / total > 0.35, `${(tight / total * 100).toFixed(0)}% of the course in tight bends`);
    // Every stage has at least two circular areas.
    for (const stage of shiosai().stages) {
      const loops = SHIOSAI_LOOPS.filter(([from]) => from >= stage.start && from < stage.end).length;
      assert.ok(loops >= 2, `${stage.name}: ${loops} loops`);
    }
  } finally {
    selectCircuit('coast');
  }
});

test('R287: very high bridges: the deck 25 m or more over the sea, higher on the main spans, down onto the islands for the tunnels', () => {
  selectCircuit('shiosai');
  try {
    const circuit = shiosai();
    const onIsland = (s: number) => circuit.tunnels.some(tunnel => s > tunnel.start - 450 && s < tunnel.end + 450);
    let maxGrade = 0;
    for (let s = -300; s <= TOTAL_LENGTH + 300; s += 4) {
      const y = getRoadSample(s).position.y - SEA_LEVEL;
      if (!onIsland(s)) assert.ok(y >= 25, `deck only ${y.toFixed(1)} m over the sea at ${s}`);
      assert.ok(y > 8, `road ${y.toFixed(1)} m over the sea at ${s}`);
      if (s >= 0 && s <= TOTAL_LENGTH) maxGrade = Math.max(maxGrade, Math.abs(ROSSO_TRACK.grade(s)));
    }
    assert.ok(maxGrade < 0.075, `steepest grade ${(maxGrade * 100).toFixed(1)}%`);
    for (const span of SHIOSAI_SPANS) {
      const middle = (span.from + span.to) / 2;
      assert.ok(getRoadSample(middle).position.y - SEA_LEVEL >= 42, `${span.name}: ${getRoadSample(middle).position.y.toFixed(1)} m over the shipping lane`);
      // A straight main span (the towers and cables stand along it).
      for (let s = span.from + 30; s <= span.to - 30; s += 5) assert.ok(Math.abs(ROSSO_TRACK.curvature(s)) < 1 / 800, `${span.name}: straight at ${s}`);
      assert.ok(span.height >= 50, `${span.name}: towers ${span.height} m over the deck`);
    }
    assert.deepEqual(new Set(SHIOSAI_SPANS.map(span => span.kind)), new Set(['suspension', 'stayed']), 'suspension and cable-stayed spans');
    // The tunnels go through the islands, clear of the main spans and of the loops.
    assert.equal(circuit.tunnels.length, 2);
    for (const tunnel of circuit.tunnels) {
      const middle = (tunnel.start + tunnel.end) / 2;
      assert.ok(getRoadSample(middle).position.y - SEA_LEVEL < 22, `${tunnel.name}: down onto the island`);
      for (const span of SHIOSAI_SPANS) assert.ok(tunnel.end < span.from - 600 || tunnel.start > span.to + 600, `${tunnel.name} near ${span.name}`);
      for (const [from, to] of SHIOSAI_LOOPS) assert.ok(tunnel.end < from - 20 || tunnel.start > to + 20, `${tunnel.name} in a loop`);
    }
  } finally {
    selectCircuit('coast');
  }
});

/** Every chunk of the skyway, built in Node with stand-in materials (the textures need a canvas). */
function buildChunks(materials: Materials): Chunk[] {
  const chunks: Chunk[] = [];
  for (let start = -300; start < TOTAL_LENGTH + 300; start += 300) {
    const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start, end: start + 300, placements: Object.fromEntries(SHIOSAI_THEME.models.map(name => [name, []])) };
    keepClear(() => SHIOSAI_THEME.chunk(chunk, materials));
    chunks.push(chunk);
  }
  return chunks;
}

function instances(root: THREE.Object3D, name: string): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const matrix = new THREE.Matrix4();
  root.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh) || (object.material as THREE.Material).name !== name) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      const scale = new THREE.Vector3().setFromMatrixScale(matrix);
      if (scale.lengthSq() > 0) out.push(new THREE.Vector3().setFromMatrixPosition(matrix));
    }
  });
  return out;
}

test('R287: the skyway: deck, parapet, LED fascia (green on the loops), piers down to the sea, islands off the road, signs', () => {
  const circuit = selectCircuit('shiosai');
  setClearZones(tunnelClearZones(circuit));
  const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
  setRoadClearance(clearance);
  try {
    const stand = new THREE.MeshBasicMaterial();
    const materials = new Proxy({} as Materials, { get: (_target, key) => { const m = stand.clone(); m.name = String(key); return m; } });
    const chunks = buildChunks(materials);
    const root = new THREE.Group();
    for (const chunk of chunks) root.add(chunk.group, chunk.detail);
    const meshes = (name: string) => { let n = 0; root.traverse(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && (o.material as THREE.Material).name === name) n++; }); return n; };
    assert.ok(meshes('deck') > 40 && meshes('parapet') > 80, 'deck and parapets along the whole skyway');
    assert.ok(meshes('fasciaLoop') >= SHIOSAI_LOOPS.length * 2, 'the loops lit green on both sides');
    assert.ok(chunks.every(chunk => (chunk.guardrails?.length ?? 0) > 0 || circuit.tunnels.some(t => t.start <= chunk.start && t.end >= chunk.end)), 'parapets marked as guardrails');
    // Piers stand under their own road, from the sea up to the deck, never under another stretch.
    const piers = instances(root, 'pier');
    assert.ok(piers.length > 250, `${piers.length} pier parts`);
    for (const pier of piers) {
      const along = clearance.nearestAlong(pier.x, pier.z);
      assert.ok(Number.isFinite(along), 'a pier off the road');
      assert.ok(clearance.distance(pier.x, pier.z, [along - 250, along + 250]) > SHOULDER_HALF_WIDTH + 6, `a pier under another stretch at ${along.toFixed(0)}`);
    }
    for (const footing of instances(root, 'footing')) assert.ok(Math.abs(footing.y - SEA_LEVEL) < 1.5, 'footings at the sea');
    // No piers inside the tunnels or across the main spans (the towers carry those).
    for (const pier of piers) {
      const along = clearance.nearestAlong(pier.x, pier.z);
      for (const span of SHIOSAI_SPANS) assert.ok(along < span.from + 20 || along > span.to - 20 || Math.abs(along - span.from) < 20 || Math.abs(along - span.to) < 20, `a pier across ${span.name} at ${along.toFixed(0)}`);
    }
    // Islands: ground above the sea never reaches any stretch of the road; their props stand on the island.
    let ground = 0;
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh) || (object.material as THREE.Material).name !== 'terrain') return;
      const position = object.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) <= SEA_LEVEL) continue;
        ground++;
        assert.ok(clearance.distance(position.getX(i), position.getZ(i)) > 30, `island ground near the road (${position.getX(i).toFixed(0)}, ${position.getZ(i).toFixed(0)})`);
      }
    });
    assert.ok(ground > 200, `islands above the sea (${ground} vertices)`);
    let props = 0;
    for (const chunk of chunks) for (const [model, list] of Object.entries(chunk.placements)) for (const p of list) {
      props++;
      const point = sceneryPoint(getRoadSample(p.distance), p.lateral);
      assert.ok(clearance.distance(point.x, point.z) > ROAD_HALF_WIDTH + 20, `${model} near the road at ${p.distance.toFixed(0)}`);
    }
    assert.ok(props > 60, `${props} island props`);
    for (const name of ['touge_pine_tall', 'touge_house_a', 'touge_torii']) assert.ok(chunks.some(chunk => chunk.placements[name].length > 0), `${name} placed`);
    // Signs: a loop warning before every circular area, the bridges' name plates, guide gantries.
    assert.equal(instances(root, 'signLoop').length, SHIOSAI_LOOPS.length);
    assert.equal(instances(root, 'signLimit').length, SHIOSAI_LOOPS.length);
    SHIOSAI_SPANS.forEach((_, index) => assert.equal(instances(root, `plate-${index}`).length, 1));
    assert.equal(instances(root, 'guide-260').length + instances(root, 'guide-4780').length + instances(root, 'guide-9330').length, 3);
  } finally {
    setClearZones([]);
    setRoadClearance(null);
    selectCircuit('coast');
  }
});

test('R287: the view: sea, bridge towers and cables, navigation lights in every loop, fishing boats, islets, the coast lights', () => {
  selectCircuit('shiosai');
  try {
    const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
    const stand = new THREE.MeshBasicMaterial();
    const materials = new Proxy({} as Materials, { get: (_target, key) => { const m = stand.clone(); m.name = String(key); return m; } });
    const root = new THREE.Group();
    const hooks = SHIOSAI_THEME.background(root, materials);
    hooks.update?.(1.2, 0);
    // Towers rise from the sea to their full height over the deck.
    const towers = instances(root, 'tower');
    assert.ok(towers.length >= 20, `${towers.length} tower parts`);
    let tallest = 0;
    root.traverse(object => { if (object instanceof THREE.InstancedMesh && (object.material as THREE.Material).name === 'tower') { object.computeBoundingBox(); tallest = Math.max(tallest, object.boundingBox!.max.y); } });
    assert.ok(tallest - SEA_LEVEL > 90, `towers top out ${tallest.toFixed(0)} m over the sea`);
    assert.ok(instances(root, 'cable').length > 300, 'cables, stays and hangers');
    assert.ok(instances(root, 'beacon').length >= 10, 'red aviation lights on the towers');
    // A navigation light in the middle of every loop, clear of the road.
    const navs = instances(root, 'nav');
    assert.equal(navs.length, SHIOSAI_LOOPS.length);
    for (const loop of SHIOSAI_LOOPS) {
      const centre = loopCentre(loop);
      assert.ok(clearance.distance(centre.x, centre.z) > 45, `loop light at ${loop[0]} ${clearance.distance(centre.x, centre.z).toFixed(0)} m from the road`);
    }
    // Boats and islets keep well off the road.
    const boats = instances(root, 'hull');
    assert.ok(boats.length >= 40, `${boats.length} boat parts`);
    for (const boat of boats) assert.ok(clearance.distance(boat.x, boat.z) > 60, 'a boat by the road');
    const islets = instances(root, 'islet');
    assert.ok(islets.length >= 30, `${islets.length} islets`);
    for (const islet of islets) assert.ok(clearance.distance(islet.x, islet.z) >= 72, 'an islet by the road');
    // The mainland and its lights, the far bridge; the sea under it all.
    const names = new Set<string>();
    root.traverse(object => names.add(object.name));
    for (const name of ['shiosai-mainland', 'shiosai-coast-lights', 'shiosai-far-bridge']) assert.ok(names.has(name), name);
    let water = false;
    root.traverse(object => { if (object instanceof THREE.Mesh && object.material instanceof THREE.ShaderMaterial && Math.abs(object.position.y - SEA_LEVEL) < 1e-6) water = true; });
    assert.ok(water, 'the sea');
  } finally {
    selectCircuit('coast');
  }
});

test('R287: no petals or cherry trees (Hanafubuki only), and its own night sky that changes stage by stage', () => {
  assert.ok(!SHIOSAI_THEME.petals && !SHIOSAI_THEME.petalCarpet && !SHIOSAI_THEME.canopies, 'no petals');
  assert.ok(SHIOSAI_THEME.models.every(model => !/sakura|cherry|maple/.test(model)), 'no cherry trees');
  const sky = SKIES.shiosai;
  assert.ok(sky.base.glow[1] > sky.base.glow[0] * 3, 'a sea-green glow on the horizon');
  assert.ok(sky.base.moonColor[2] >= sky.base.moonColor[0], 'a silver moon');
  assert.ok(sky.base.cloudSpeed > SKIES.coast.base.cloudSpeed, 'the sea wind drives the clouds');
  assert.ok(sky.stages.filter(change => Object.keys(change).length).length === 4, 'every stage its own sky');
  const bay = { ...sky.base, ...sky.stages[3] };
  assert.ok(bay.cityGlow > sky.base.cityGlow && bay.city[1] > bay.city[0], 'Isaribi Bay: the fishing lamps light the haze green-white');
});

test('R287: two OUTRUN rivals drift round the circular areas: sideways most of each loop, quick, rarely in the parapet', async () => {
  const R = await initPhysics();
  selectCircuit('shiosai');
  try {
    const ids = ['mike-777', 'agent-nitro'];
    const states: GameState[] = ids.map((id, i) => {
      const profile = rivalById(id);
      const state = createGame(profile.carId, 'auto', 21 + i, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
      state.speed = 90;
      state.gear = 3;
      state.rpm = getRpm(state);
      state.distance = 1060 + i * 14;
      state.lateral = i ? -2.6 : 2.6;
      return state;
    });
    const traffic = createTraffic(5, { ...COURSES[0].traffic, count: 0 });
    const model = createDuelModel(R, ROSSO_TRACK);
    model.reset(states, traffic);
    const drivers = ids.map((id, i) => createDriver(rivalById(id), 51 + i));
    const start = states.map(s => s.distance);
    let walls = 0, respawns = 0;
    const inLoop = [0, 0], sideways = [0, 0];
    const seconds = 40, step = 1 / 120;
    for (let i = 0; i < seconds / step; i++) {
      const inputs = states.map((s, k) => aiStep(drivers[k], { self: s, other: states[1 - k], traffic: traffic.cars, track: ROSSO_TRACK, handling: getHandling(s.car.id), mode: 'duel', duelMeters: s.distance - start[k] }, step).input);
      const out = model.step(states, traffic, inputs, step);
      for (const events of out.events) for (const event of events) {
        if (event.type === 'collision' && event.kind === 'wall') walls++;
        if (event.type === 'respawn') respawns++;
      }
      states.forEach((s, k) => {
        assert.ok(Number.isFinite(s.distance) && Number.isFinite(s.lateral) && Number.isFinite(s.speed), 'no NaN');
        if (SHIOSAI_LOOPS.some(([from, to]) => s.distance > from + 20 && s.distance < to - 20)) {
          inLoop[k]++;
          if (s.drifting) sideways[k]++;
        }
      });
    }
    const km = states.reduce((sum, s, k) => sum + (s.distance - start[k]) / 1000, 0);
    const average = km / (2 * seconds) * 3600;
    assert.ok(average > 90, `average ${average.toFixed(0)} km/h over the bridges`);
    assert.ok(walls <= 4 && respawns === 0, `${walls} parapet hits, ${respawns} respawns in ${km.toFixed(2)} km`);
    for (let k = 0; k < 2; k++) {
      assert.ok(inLoop[k] > 0, `${ids[k]} reached a loop`);
      assert.ok(sideways[k] / inLoop[k] > 0.5, `${ids[k]} drifts ${(sideways[k] / inLoop[k] * 100).toFixed(0)}% of the loops`);
    }
    model.dispose();
  } finally {
    selectCircuit('coast');
  }
});
