import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, CIRCUIT, circuitTime, selectCircuit } from '../src/circuits';
import { STAGES, TOTAL_DISTANCE } from '../src/stages';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, createFlatSample } from '../src/track';
import { LANES } from '../src/traffic';
import { COURSES } from '../src/courses';
import { CARS, createChallenge, createGame } from '../src/game';
import { PAINTS, paintChoices, paintColor } from '../src/paints';

test('every circuit is a clean, continuous road: stages back to back, no part of it crossing another', () => {
  for (const circuit of CIRCUITS) {
    const { stages, profile } = circuit;
    assert.equal(stages[0].start, 0, circuit.id);
    for (let i = 1; i < stages.length; i++) assert.equal(stages[i].start, stages[i - 1].end, `${circuit.id}: stage ${i}`);
    assert.equal(stages[stages.length - 1].end, profile.length, circuit.id);
    assert.equal(circuit.previewShare.length, COURSES.length, `${circuit.id}: a preview spot per course`);
    const track = circuit.track();
    const sample = createFlatSample();
    const points: { x: number; z: number; d: number }[] = [];
    for (let d = 0; d <= profile.length; d += 20) { track.sampleInto(d, sample); points.push({ x: sample.x, z: sample.z, d }); }
    let gap = Infinity;
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      if (points[j].d - points[i].d < 400) continue;
      gap = Math.min(gap, Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z));
    }
    // Both roadsides plus a margin for scenery between two passes of the road.
    assert.ok(gap > profile.railOffset * 2 + 40, `${circuit.id}: closest pass ${gap.toFixed(1)} m`);
  }
});

test('the touge runs downhill on a narrow two-lane road; Miami keeps four lanes', () => {
  const touge = CIRCUITS.find(circuit => circuit.id === 'touge')!;
  const track = touge.track();
  assert.ok(track.elevation(0) - track.elevation(touge.profile.length) > 200, 'drops more than 200 m');
  assert.equal(touge.lanes.length, 2);
  assert.ok(touge.profile.roadHalfWidth < 6.5);
  // A pure drift downhill: no traffic on any course of the touge.
  assert.equal(touge.trafficScale, 0);
  for (const course of COURSES) assert.equal(Math.round(course.traffic.count * touge.trafficScale), 0, course.id);
  assert.equal(CIRCUITS.find(circuit => circuit.id === 'miami')!.lanes.length, 4);
});

test('selecting a circuit swaps the stages, track, road width and lanes everyone reads', () => {
  try {
    selectCircuit('touge');
    assert.equal(CIRCUIT.id, 'touge');
    assert.equal(STAGES.length, 4);
    assert.equal(TOTAL_DISTANCE, 8000);
    assert.equal(ROAD_HALF_WIDTH, 5.6);
    assert.equal(LANES.length, 2);
    assert.ok(ROSSO_TRACK.elevation(0) > 250);
    selectCircuit('miami');
    assert.equal(STAGES.length, 5);
    assert.equal(TOTAL_DISTANCE, 15000);
    assert.equal(LANES.length, 4);
    // Unknown ids fall back to the coast.
    selectCircuit('nowhere');
    assert.equal(CIRCUIT.id, 'coast');
  } finally {
    selectCircuit('coast');
  }
  assert.equal(TOTAL_DISTANCE, 17500);
  const time = circuitTime(CIRCUITS.find(circuit => circuit.id === 'touge')!, { start: 100, bonus: 60 });
  assert.ok(time.start < 100 && time.bonus < 60);
});

test('the free run has no traffic at all and the most time', () => {
  const free = COURSES.find(course => course.id === 'free')!;
  assert.equal(free.level, 0);
  assert.equal(free.traffic.count, 0);
  assert.ok(COURSES.every(course => course.time.start <= free.time.start));
});

test('paint: factory colour first, then the palette; fixed-paint cars keep their factory colour', () => {
  for (const car of CARS) {
    const choices = paintChoices(car);
    assert.equal(choices[0], null);
    assert.equal(choices.length, car.fixedPaint ? 1 : PAINTS.length + 1);
    assert.equal(paintColor(car, null), car.color);
    assert.equal(paintColor(car, '#123456'), car.color, 'colours outside the palette are ignored');
    assert.equal(paintColor(car, PAINTS[3].color), car.fixedPaint ? car.color : PAINTS[3].color);
  }
});

test('free run (no traffic) never draws a mission that needs traffic', () => {
  const traffic = new Set(['overtake', 'near-miss', 'near-miss-any']);
  const free = COURSES.find(course => course.traffic.count === 0)!;
  const draws = (noTraffic: boolean) => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const state = createGame(CARS[0].id, 'manual', seed, 2, free.time, noTraffic);
      assert.equal(state.noTraffic, noTraffic);
      kinds.add(state.challenge.kind);
      for (let i = 0; i < 25; i++) { state.challenge = createChallenge(state); kinds.add(state.challenge.kind); }
    }
    return [...kinds];
  };
  const free_ = draws(true);
  assert.ok(free_.length >= 5, free_.join(','));
  assert.ok(free_.every(kind => !traffic.has(kind)), free_.join(','));
  // With traffic the same draws do reach the traffic missions.
  assert.ok(draws(false).some(kind => traffic.has(kind)));
});
