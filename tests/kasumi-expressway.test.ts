import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { circuitCourses, circuitsForMode, tunnelAt } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { KASUMI_EXPRESSWAY } from '../src/tracks/kasumiExpressway';
import { KASUMI_THEME } from '../src/world/kasumiExpressway';

test('Kasumi serves the open-road modes with three one-way lanes and two covered stretches', () => {
  const circuit = KASUMI_EXPRESSWAY;
  for (const mode of [false, 'race'] as const) assert.ok(circuitsForMode(mode).includes(circuit));
  for (const mode of [true, 'laps'] as const) assert.ok(!circuitsForMode(mode).includes(circuit));
  assert.equal(circuit.defaultTime, 'night');
  assert.equal(circuit.lanes.length, 3);
  assert.ok(circuitCourses(circuit).every(course => !hasOncoming(course.traffic)));
  assert.equal(circuit.tunnels.length, 2);
  for (const { start, end } of circuit.tunnels) {
    assert.equal(tunnelAt((start + end) / 2, circuit), 1);
    assert.equal(tunnelAt(end + 60, circuit), 0);
  }

  const track = circuit.track();
  let maxGrade = 0, tightestBend = 0;
  for (let s = 0; s <= circuit.profile.length; s += 5) {
    maxGrade = Math.max(maxGrade, Math.abs(track.grade(s)));
    tightestBend = Math.max(tightestBend, Math.abs(track.curvature(s)));
  }
  assert.ok(maxGrade > 0.02 && maxGrade < 0.035);
  assert.ok(tightestBend > 1 / 120 && tightestBend < 1 / 95);
});

test('Kasumi buildings, street scenery and freight props have self-contained GLB textures', () => {
  assert.equal(new Set(KASUMI_THEME.models).size, 10);
  for (const name of KASUMI_THEME.models) {
    const data = readFileSync(new URL(`../dist/assets/environment/${name}.glb`, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'glTF', name);
    assert.equal(data.readUInt32LE(8), data.length, name);
    const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
    assert.ok(json.images.length > 0, name);
    assert.ok(json.images.every((image: { bufferView?: number; uri?: string }) =>
      image.bufferView !== undefined && image.uri === undefined), name);
    assert.ok(json.buffers.every((buffer: { uri?: string }) => buffer.uri === undefined), name);
  }
});
