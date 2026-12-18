import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIRCHES } from '../src/procedural/trees';
import * as THREE from 'three';
import { CIRCUITS, circuitCourses, circuitTime, selectCircuit } from '../src/circuits';
import { COURSES } from '../src/courses';
import { STAGES } from '../src/stages';
import { getRoadSample, roadPoint, ROAD_HALF_WIDTH, SHOULDER_HALF_WIDTH, TOTAL_LENGTH } from '../src/track';
import { createRoadClearance } from '../src/world/clearance';
import { blocksRoad, isCleared, keepClear, setClearZones, setRoadClearance, type Chunk, type Materials } from '../src/world/common';
import { tunnelClearZones } from '../src/world/tunnels';
import { TOUGE_THEME, tougeVerge, alleyHairpins, roadsideRise, sharpBends, tougeZone, wallSide } from '../src/world/touge';
import { buildMassif, massifHeight } from '../src/procedural/massif';

const touge = () => CIRCUITS.find(circuit => circuit.id === 'touge')!;

test('R244: the five runs of the pass are their own downhill courses, the clock tightening with the level', () => {
  const courses = circuitCourses(touge());
  assert.deepEqual(courses.map(course => course.id), COURSES.map(course => course.id), 'the same five slots');
  assert.equal(new Set(courses.map(course => course.name)).size, 5, 'five names');
  for (const course of courses) {
    assert.ok(!COURSES.some(standard => standard.name === course.name), `${course.id}: its own name (${course.name})`);
    assert.equal(course.flowLabel, 'DOWNHILL', course.id);
    assert.equal(course.densityLabel, 'ZERO', course.id);
    // No traffic and four stages: nothing in the text about cars on the road or "five stages".
    assert.ok(!/tr[aâ]nsito|carros|cinco trechos|cinco est/i.test(course.text), `${course.id}: ${course.text}`);
    assert.equal(Math.round(course.traffic.count * touge().trafficScale), 0, `${course.id}: no traffic`);
  }
  const clocks = courses.map(course => circuitTime(touge(), course.time));
  for (let i = 1; i < clocks.length; i++) {
    assert.ok(clocks[i].start < clocks[i - 1].start, `${courses[i].id}: less start time than ${courses[i - 1].id}`);
    assert.ok(clocks[i].bonus < clocks[i - 1].bonus, `${courses[i].id}: less bonus than ${courses[i - 1].id}`);
  }
  // The coast keeps the standard courses.
  assert.deepEqual(circuitCourses(CIRCUITS.find(circuit => circuit.id === 'coast')!), COURSES);
});

test('R244: four stages, four looks; the five hairpins of the alley are where the boards count them', () => {
  const circuit = selectCircuit('touge');
  try {
    assert.equal(STAGES.length, 4);
    STAGES.forEach((stage, i) => assert.equal(tougeZone((stage.start + stage.end) / 2), i, stage.name));
    const hairpins = alleyHairpins();
    assert.equal(hairpins.length, 5, 'five hairpins in Hairpin Alley');
    const alley = STAGES[1];
    for (const bend of hairpins) assert.ok(bend.apex > alley.start && bend.apex < alley.end, `hairpin at ${bend.apex}`);
    assert.ok(sharpBends().length > hairpins.length, 'other sharp bends get mirrors and lights too');
    assert.equal(circuit.id, 'touge');
  } finally {
    selectCircuit('coast');
  }
});

test('the mountain terrain stays below the lower road at the Hairpin Alley switchbacks', () => {
  selectCircuit('touge');
  try {
    const terrain = buildMassif();
    for (let s = 3950; s <= 4110; s += 2) {
      const sample = getRoadSample(s);
      for (const lateral of [-ROAD_HALF_WIDTH, -2.7, 0, 2.7, ROAD_HALF_WIDTH]) {
        const road = roadPoint(sample, lateral);
        assert.ok(massifHeight(terrain, road.x, road.z) < road.y - 0.1, `${s} m at ${lateral} m lateral`);
      }
    }
  } finally {
    selectCircuit('coast');
  }
});

test('R244: the roadside rises up the cut on the mountain side and falls away on the valley side', () => {
  selectCircuit('touge');
  try {
    assert.ok(Math.abs(tougeVerge() - (SHOULDER_HALF_WIDTH - 0.05)) < 1e-9, 'terrain overlaps the active shoulder');
    let checked = 0;
    const cuts: number[][] = [[], [], [], []];
    for (let s = 200; s < TOTAL_LENGTH - 400; s += 37) {
      const lean = wallSide(s);
      if (Math.abs(lean) < 0.95) continue;
      const wall: 1 | -1 = lean > 0 ? 1 : -1;
      // The cut climbs from the verge; the drop on the other side goes below the road.
      const cut = roadsideRise(s, wall, 6) - roadsideRise(s, wall, 0.2);
      assert.ok(cut > 0.5, `cut at ${s}`);
      assert.ok(roadsideRise(s, -wall as 1 | -1, 6) < -2, `drop at ${s}`);
      for (const d of [0, 0.5, 1, 3, 6, 10]) assert.ok(Number.isFinite(roadsideRise(s, wall, d)) && Number.isFinite(roadsideRise(s, -wall as 1 | -1, d)));
      cuts[tougeZone(s)].push(cut);
      checked++;
    }
    assert.ok(checked > 40, `${checked} stretches checked`);
    // Tallest cuts in Hairpin Alley, low stone walls by the lake.
    const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
    const [summit, alley, forest, lake] = cuts.map(mean);
    assert.ok(alley > summit && alley > forest && summit > lake && forest > lake, cuts.map(mean).map(v => v.toFixed(2)).join(' '));
  } finally {
    selectCircuit('coast');
  }
});

/** Every chunk of the pass, built in Node with stand-in materials (the textures need a canvas). */
function buildChunks(): Chunk[] {
  const circuit = selectCircuit('touge');
  setClearZones(tunnelClearZones(circuit));
  setRoadClearance(createRoadClearance(SHOULDER_HALF_WIDTH));
  const stand = new THREE.MeshBasicMaterial();
  const materials = new Proxy({} as Materials, { get: (_target, key) => { const m = stand.clone(); m.name = String(key); return m; } });
  const chunks: Chunk[] = [];
  for (let start = -300; start < TOTAL_LENGTH + 300; start += 300) {
    const chunk: Chunk = { group: new THREE.Group(), detail: new THREE.Group(), start, end: start + 300, placements: Object.fromEntries(TOUGE_THEME.models.map(name => [name, []])) };
    keepClear(() => TOUGE_THEME.chunk(chunk, materials));
    chunks.push(chunk);
  }
  return chunks;
}

test('R244: no new roadside piece stands on the asphalt, and the downloaded scenery survives the road check', () => {
  let chunks: Chunk[] = [];
  try {
    chunks = buildChunks();
    const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
    // Things that stand on the ground: posts, signs, mirrors, snow poles, arrow boards, reflectors.
    const standing = new Set(['signLeft', 'signRight', 'signLimit', 'signRocks', 'signDeer', 'signPost', 'mirrorFrame', 'mirrorGlass', 'lampPost', 'snowPole', 'arrowBoard', 'woodPost', 'reflector', 'reflectorWhite']);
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
    for (const name of ['signLeft', 'signLimit', 'signRocks', 'signDeer', 'mirrorFrame', 'lampPost', 'snowPole']) assert.ok((seen.get(name) ?? 0) > 0, `${name} placed`);
    // The models are filtered on load like this (props on the road or in a tunnel dropped): most must survive.
    const kept = new Map<string, number>();
    for (const chunk of chunks) for (const [model, placements] of Object.entries(chunk.placements)) {
      const ok = placements.filter(p => !isCleared(p.distance, p.lateral, p.height) && !blocksRoad(p.distance, p.lateral, 0.2 * p.scale));
      kept.set(model, (kept.get(model) ?? 0) + ok.length);
    }
    const birchModels = ['touge_birch', ...BIRCHES];
    for (const id of birchModels) assert.ok((kept.get(id) ?? 0) > 0, `${id} placed`);
    const birchCount = birchModels.reduce((sum, id) => sum + (kept.get(id) ?? 0), 0);
    assert.ok(birchCount > 150, `a birch forest (${birchCount})`);
    for (const model of ['touge_maple', 'touge_susuki', 'touge_reeds', 'touge_cattail', 'touge_dock', 'touge_boat']) assert.ok((kept.get(model) ?? 0) > 0, `${model} placed`);
    // The birches stand in the forest stage.
    const birches = chunks.flatMap(chunk => birchModels.flatMap(id => chunk.placements[id]));
    const inForest = birches.filter(p => tougeZone(p.distance) === 2).length;
    assert.ok(inForest / birches.length > 0.7, `${inForest} of ${birches.length} birches in Shirakaba Forest`);
    // Trees and grass stand on the ground they are drawn on (the verge rise), never floating over a drop.
    for (const chunk of chunks) for (const model of [...birchModels, 'touge_maple', 'touge_susuki']) for (const p of chunk.placements[model]) {
      const side: 1 | -1 = p.lateral > 0 ? 1 : -1;
      const d = Math.abs(p.lateral) - tougeVerge();
      assert.ok(Math.abs(p.height - roadsideRise(p.distance, side, d)) < 1.5, `${model} at ${p.distance.toFixed(0)} floats`);
    }
  } finally {
    setClearZones([]);
    setRoadClearance(null);
    selectCircuit('coast');
  }
});
