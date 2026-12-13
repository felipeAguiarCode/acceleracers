import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { circuitCourses, circuitsForMode } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { createFlatSample } from '../src/track';
import { JAPAN_EXPRESSWAYS, type ExpresswayId } from '../src/tracks/japanExpressways';
import { CARS } from '../src/game';

// Independent geographic checkpoints on the mapped carriageways, including one interior turn on each route.
const anchors: Record<ExpresswayId, [number, number, number][]> = {
  'wangan-west': [
    [0, 139.757713, 35.613084],
    [10000, 139.795, 35.536],
    [22000, 139.698, 35.472],
    [22944, 139.688992, 35.467461],
  ],
  'yokohane-down': [
    [0, 139.745011, 35.600209],
    [5000, 139.755, 35.561],
    [12000, 139.714, 35.512],
    [16028, 139.676218, 35.493588],
  ],
  'hanshin-run': [
    [0, 135.495306, 34.682055],
    [2000, 135.502, 34.695],
    [4000, 135.511, 34.681],
    [7371, 135.502855, 34.655723],
    [12881, 135.47351, 34.67525],
  ],
};

for (const circuit of JAPAN_EXPRESSWAYS)
  test(circuit.name + ' follows its carriageway in a one-way, open duel', () => {
    assert.ok(circuitsForMode('race').includes(circuit));
    for (const mode of [false, true, 'laps'] as const) assert.ok(!circuitsForMode(mode).includes(circuit));
    assert.ok(circuitCourses(circuit).every((course) => !hasOncoming(course.traffic)));
    const track = circuit.track(),
      points = anchors[circuit.id as ExpresswayId];
    assert.equal(track.lapLength, undefined);
    const start = track.sampleInto(0, createFlatSample());
    const [, lon, lat] = points[0];
    for (const [s, x, y] of points) {
      const point = track.sampleInto(s, createFlatSample());
      const error = Math.hypot(
        point.x - start.x - (lon - x) * 111320 * Math.cos((lat * Math.PI) / 180),
        point.z - start.z - (y - lat) * 110960,
      );
      assert.ok(error < 80, `${s} m is ${error.toFixed(1)} m from the geographic checkpoint`);
      assert.ok(Math.abs(track.project(point.x, point.z, s).distance - s) < 0.2);
    }
    assert.equal(points.at(-1)![0], circuit.profile.length);
  });

test('every bundled vehicle has a transparent garage portrait available without loading a model', () => {
  for (const car of CARS.filter((car) => !car.modelPath.startsWith('assets/mdk/'))) {
    const data = readFileSync(new URL('../dist/assets/ui/vehicles/' + car.id + '.webp', import.meta.url));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', car.id);
    assert.ok(data.includes(Buffer.from('ALPH')), car.id);
  }
});
