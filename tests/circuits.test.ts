import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, CIRCUIT, circuitCourses, circuitsForMode, circuitTime, selectCircuit } from '../src/circuits';
import { STAGES, TOTAL_DISTANCE } from '../src/stages';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, createFlatSample } from '../src/track';
import { LANES } from '../src/traffic';
import { COURSES } from '../src/courses';
import { CARS, createChallenge, createGame } from '../src/game';
import { PAINTS, paintChoices, paintColor } from '../src/paints';

test('every full-course point-to-point duel has three usable lanes or more and ten physical kilometres', () => {
  try {
    assert.deepEqual(circuitsForMode('race').map(circuit => circuit.id),
      CIRCUITS.filter(circuit => !circuit.heartRoad && !circuit.lapLength).map(circuit => circuit.id));
    for (const choice of circuitsForMode('race')) {
      const circuit = selectCircuit(choice.id, 'race');
      assert.equal(circuit, choice);
      assert.equal(TOTAL_DISTANCE, circuit.profile.length);
      assert.ok(LANES.length >= 3, circuit.id);
      for (const [i, lane] of LANES.entries()) {
        assert.ok(Math.abs(lane) + 1.4 <= circuit.profile.roadHalfWidth, circuit.id);
        if (i) assert.ok(lane - LANES[i - 1] >= 3, circuit.id);
      }
      const sample = createFlatSample();
      let previous = { ...ROSSO_TRACK.sampleInto(0, sample) }, metres = 0;
      for (let end = 10; end < TOTAL_DISTANCE + 10; end += 10) {
        ROSSO_TRACK.sampleInto(Math.min(TOTAL_DISTANCE, end), sample);
        metres += Math.hypot(sample.x - previous.x, sample.z - previous.z);
        previous = { ...sample };
      }
      assert.ok(metres >= 10000, circuit.id + ' ' + metres);
    }
    assert.equal(selectCircuit('touge', false).profile.length, 8000);
    assert.equal(LANES.length, 2);
  } finally { selectCircuit('coast'); }
});

test('every circuit is a clean, continuous road: stages back to back, no part of it crossing another', () => {
  for (const circuit of CIRCUITS) {
    const { stages, profile } = circuit;
    assert.equal(stages[0].start, 0, circuit.id);
    for (let i = 1; i < stages.length; i++) assert.equal(stages[i].start, stages[i - 1].end, `${circuit.id}: stage ${i}`);
    assert.equal(stages[stages.length - 1].end, profile.length, circuit.id);
    // A preview spot per course the circuit offers (R305: the underground has no expert course).
    assert.equal(circuit.previewShare.length, circuitCourses(circuit).length, `${circuit.id}: a preview spot per course`);
    assert.ok(circuitCourses(circuit).length >= 4 && circuitCourses(circuit).length <= COURSES.length, circuit.id);
    const track = circuit.track();
    const sample = createFlatSample();
    const points: { x: number; y: number; z: number; d: number }[] = [];
    const physicalLength = circuit.lapLength ?? profile.length;
    for (let d = 0; d <= physicalLength; d += 20) { track.sampleInto(d, sample); points.push({ x: sample.x, y: sample.y, z: sample.z, d }); }
    let gap = Infinity;
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const along = points[j].d - points[i].d;
      if (along < 400 || (circuit.lapLength && physicalLength - along < 400)) continue;
      if (track.multilevel && Math.abs(points[i].y - points[j].y) > 5) continue;
      gap = Math.min(gap, Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z));
    }
    // Both roadsides plus a margin for scenery between two passes of the road.
    const margin = circuit.lapLength && circuit.id !== 'autumn-ring-mini' ? 12 : 40;
    assert.ok(gap > profile.railOffset * 2 + margin, `${circuit.id}: closest pass ${gap.toFixed(1)} m`);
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

test('the new mountain switchbacks reverse direction twice outside the tunnel approaches', () => {
  const routes = {
    touge: [[4820, 5450]],
    sakura: [[930, 1490], [10090, 10590]],
    kurotake: [[2860, 3290], [4014, 4400], [9020, 9400]],
    yukimine: [[6125, 6605]],
  } as const;
  for (const [id, pairs] of Object.entries(routes)) {
    const circuit = CIRCUITS.find(entry => entry.id === id)!;
    const track = circuit.track();
    for (const [start, end] of pairs) {
      const label = `${id} at ${start} m`;
      assert.ok(circuit.tunnels.every(tunnel => end <= tunnel.start - 32 || start >= tunnel.end + 32), label);
      const bends: number[] = [];
      for (let s = start; s < end; s += 2) {
        const turn = track.curvature(s) * 2;
        if (Math.abs(turn) < 0.002) continue;
        if (Math.sign(bends.at(-1) ?? 0) === Math.sign(turn)) bends[bends.length - 1] += turn;
        else bends.push(turn);
      }
      const hairpins = bends.filter(turn => Math.abs(turn) >= 2.5);
      assert.equal(hairpins.length, 2, label);
      assert.ok(hairpins[0] * hairpins[1] < 0, label);
    }
  }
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
    if (car.id === 'jaguar-vision-gt-coupe') { assert.deepEqual(choices, [null]); continue; }
    assert.ok(choices.length > 1);
    assert.equal(paintColor(car, null), car.color);
    assert.equal(paintColor(car, '#123456'), car.color, 'colours outside the palette are ignored');
    assert.equal(paintColor(car, choices[1]!.color), choices[1]!.color);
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

test('R192: the Neon Highway is a dead-straight six-lane run of five stages with its own five courses', async () => {
  const { circuitCourses, circuitCourse, HIGHWAY_LANES } = await import('../src/circuits');
  const { MAX_TRAFFIC } = await import('../src/courses');
  const { createTraffic, lanesFor } = await import('../src/traffic');
  const highway = CIRCUITS.find(circuit => circuit.id === 'highway')!;
  assert.ok(highway, 'the circuit exists');
  assert.equal(highway.stages.length, 5);
  assert.equal(highway.lanes.length, 6);
  const track = highway.track();
  // Pure straight: no curvature anywhere, the heading never changes.
  for (let d = -200; d <= highway.profile.length + 500; d += 10) {
    assert.ok(Math.abs(track.curvature(d)) < 1e-9, `curvature at ${d}`);
    assert.ok(Math.abs(track.heading(d) - track.heading(0)) < 1e-9, `heading at ${d}`);
  }
  const courses = circuitCourses(highway);
  assert.deepEqual(courses.map(course => course.id), COURSES.map(course => course.id), 'the same five slots');
  const [free, light, lightWrong, heavy, heavyWrong] = courses;
  assert.equal(free.traffic.count, 0, 'zero traffic');
  assert.ok(light.traffic.count > 0 && light.traffic.count < heavy.traffic.count, 'light traffic, then heavy');
  assert.ok(!light.traffic.wrongWay && !heavy.traffic.wrongWay, 'light and heavy go the player\'s way');
  assert.equal(light.traffic.oncomingLanes.length, 0);
  assert.ok(lightWrong.traffic.wrongWay && heavyWrong.traffic.wrongWay, 'the wrong-way runs');
  assert.equal(lightWrong.traffic.count, light.traffic.count);
  assert.equal(heavyWrong.traffic.count, heavy.traffic.count);
  for (const course of courses) assert.ok(course.traffic.count <= MAX_TRAFFIC, `${course.id}: fits the traffic instances`);
  // The other circuits keep the standard courses.
  const coast = CIRCUITS.find(circuit => circuit.id === 'coast')!;
  assert.deepEqual(circuitCourses(coast), COURSES);
  // On the highway, wrong way: every car comes at the player, spread over all six lanes.
  selectCircuit('highway');
  try {
    assert.deepEqual(LANES, HIGHWAY_LANES);
    const traffic = createTraffic(4242, circuitCourse('expert').traffic);
    assert.ok(traffic.cars.every(car => car.direction === -1));
    assert.equal(new Set(traffic.cars.map(car => car.lane)).size, 6);
    assert.deepEqual(lanesFor(circuitCourse('expert').traffic, -1), [0, 1, 2, 3, 4, 5]);
    const oneWay = createTraffic(4242, circuitCourse('hard').traffic);
    assert.ok(oneWay.cars.every(car => car.direction === 1));
    assert.equal(circuitCourse('normal').name, 'WRONG WAY');
  } finally {
    selectCircuit('coast');
  }
});
