import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { circuitCourses, circuitsForMode, selectCircuit } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { createGame } from '../src/game';
import { initPhysics } from '../src/physics/rapier';
import { createDuelModel } from '../src/physics/vehicle';
import { createFlatSample } from '../src/track';
import { AONAMI_CROSSWAY, AONAMI_GUIDES, AONAMI_STACK } from '../src/tracks/aonamiCrossway';
import { createTraffic } from '../src/traffic';

test('Aonami runs below sea level and over its own lower deck in a point-to-point duel', () => {
  const circuit = AONAMI_CROSSWAY;
  assert.ok(circuitsForMode('race').includes(circuit));
  for (const mode of [false, true, 'laps'] as const) assert.ok(!circuitsForMode(mode).includes(circuit));
  assert.ok(circuitCourses(circuit).every(course => !hasOncoming(course.traffic)));
  assert.equal(circuit.lanes.length, 3);
  const track = circuit.track();
  const low = track.sampleInto(AONAMI_STACK.lower, createFlatSample()), high = track.sampleInto(AONAMI_STACK.upper, createFlatSample());
  assert.ok(Math.hypot(high.x - low.x, high.z - low.z) < 2);
  assert.ok(high.y - low.y > 27);
  assert.ok(track.multilevel);
  for (const station of [AONAMI_STACK.lower, AONAMI_STACK.upper]) assert.ok(Math.abs(track.project(low.x, low.z, station).distance - station) < 3);
  assert.ok(track.elevation(12240) < -8 && track.elevation(15700) > 43);
  for (let d = 0; d <= circuit.profile.length; d += 10) assert.ok(Math.abs(track.grade(d)) < 0.06, `${d} m`);
  for (const [i, [start, end]] of AONAMI_GUIDES.entries()) {
    assert.ok(start >= (AONAMI_GUIDES[i - 1]?.[1] ?? 0) && end > start && end <= circuit.profile.length);
  }
});

test('Aonami traffic colliders follow both deck heights', async () => {
  const circuit = selectCircuit(AONAMI_CROSSWAY.id);
  const model = createDuelModel(await initPhysics(), circuit.track());
  try {
    const cars = [createGame('f40', 'auto'), createGame('toyota-ae86', 'auto')];
    const levels = [AONAMI_STACK.lower, AONAMI_STACK.upper];
    const traffic = createTraffic(112, 2);
    for (const [i, state] of cars.entries()) {
      state.distance = levels[i];
      Object.assign(traffic.cars[i], { distance: levels[i] + 32, previousDistance: levels[i] + 32, lateral: 0 });
    }
    model.reset(cars, traffic);
    const translations: number[] = [];
    model.world.bodies.forEach(body => { if (body.isKinematic() && body.isEnabled()) translations.push(body.translation().y); });
    for (const distance of levels) {
      const expected = circuit.track().elevation(distance + 32) + 0.6;
      assert.ok(translations.some(y => Math.abs(y - expected) < 0.025), `${expected} m: ${translations}`);
    }
  } finally {
    model.dispose();
    selectCircuit('coast');
  }
});

test('Aonami cargo ship, tugboat and buoy carry their textures locally', () => {
  for (const file of ['aonami_cargo', 'aonami_tug', 'aonami_buoy']) {
    const data = readFileSync(new URL(`../dist/assets/environment/${file}.glb`, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'glTF', file);
    const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
    assert.ok(json.images.length > 0, file);
    assert.ok(json.images.every((image: { bufferView?: number; uri?: string }) =>
      image.bufferView !== undefined && image.uri === undefined), file);
  }
});
