import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS, selectCircuit } from '../src/circuits';
import { ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH, createFlatSample, getRoadSample, sceneryPoint } from '../src/track';
import { ROAD_CLEARANCE, createRoadClearance } from '../src/world/clearance';
import { setClearZones } from '../src/world/common';
import { tunnelClearZones } from '../src/world/tunnels';
import { PINE_RADIUS, PINE_ROAD_ROOM, forestPines } from '../src/world/touge';
import { buildMassif } from '../src/procedural/massif';

test('the clearance grid measures the distance to the nearest stretch of road exactly', () => {
  for (const circuit of CIRCUITS) {
    selectCircuit(circuit.id);
    const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
    const flat = createFlatSample();
    const points: [number, number][] = [];
    for (let s = -320; s <= TOTAL_LENGTH + 720; s += 1) { ROSSO_TRACK.sampleInto(s, flat); points.push([flat.x, flat.z]); }
    for (let k = 0; k < 40; k++) {
      const s = (k + 0.37) / 40 * TOTAL_LENGTH;
      const p = sceneryPoint(getRoadSample(s), (k % 2 ? 1 : -1) * (3 + (k * 7) % 50));
      const brute = Math.min(ROAD_CLEARANCE.reach, ...points.map(([x, z]) => Math.hypot(x - p.x, z - p.z)));
      assert.ok(Math.abs(clearance.distance(p.x, p.z) - brute) < 0.6, `${circuit.id} @${s.toFixed(0)}: ${clearance.distance(p.x, p.z)} vs ${brute}`);
    }
  }
});

test('a prop on the road is blocked, a verge prop on its own stretch is not', () => {
  selectCircuit('touge');
  const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
  for (const s of [500, 2200, 4100, 6500]) {
    const onRoad = sceneryPoint(getRoadSample(s), 2);
    assert.ok(clearance.blocksPlacement(onRoad.x, onRoad.z, s, 2, 1));
    const verge = sceneryPoint(getRoadSample(s), SHOULDER_HALF_WIDTH + 2.2);
    assert.ok(!clearance.blocksPlacement(verge.x, verge.z, s, SHOULDER_HALF_WIDTH + 2.2, 1));
  }
});

test('scenery clearance preserves headroom under canopies and rejects low overhangs', () => {
  const circuit = selectCircuit('sakura');
  const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
  const road = getRoadSample(7100);
  const width = circuit.profile.roadHalfWidth;
  const verge = sceneryPoint(road, -width - 2);
  assert.ok(clearance.blocksAtHeight(verge.x, verge.z, 3, verge.y + 1, verge.y + 2.2, width));
  assert.ok(!clearance.blocksAtHeight(verge.x, verge.z, 3, verge.y + 5, verge.y + 10, width));
  assert.ok(!clearance.blocksAtHeight(verge.x, verge.z, 0.5, verge.y + 1, verge.y + 2.2, width));
});

test('R188: no forest pine of Tsukimi Touge stands on or over the road, in a tunnel or on the hill over it', () => {
  const circuit = selectCircuit('touge');
  setClearZones(tunnelClearZones(circuit));
  const clearance = createRoadClearance(SHOULDER_HALF_WIDTH);
  const massif = buildMassif();
  const pines = forestPines(massif, clearance);
  assert.ok(pines.length > 5000, `the mountain keeps its forest (${pines.length})`);
  for (const pine of pines) {
    const gap = clearance.distance(pine.x, pine.z) - pine.height * PINE_RADIUS - SHOULDER_HALF_WIDTH;
    assert.ok(gap >= PINE_ROAD_ROOM - 1e-6, `pine at ${pine.x.toFixed(0)},${pine.z.toFixed(0)} only ${gap.toFixed(2)} m off the shoulder`);
  }
  // The old placement (the coarse 20 m distance field alone) let some stand on the road: the check is what keeps them off.
  const coarse = forestPines(massif, null).filter(pine => clearance.distance(pine.x, pine.z) < SHOULDER_HALF_WIDTH + pine.height * PINE_RADIUS);
  assert.ok(coarse.length > 0);
  // Shirakaba Tunnel (4300–4650 m) and the hill over it stay clear.
  for (const pine of pines) {
    const along = clearance.nearestAlong(pine.x, pine.z);
    if (along > 4290 && along < 4660) assert.ok(clearance.distance(pine.x, pine.z) > 40, `pine on the tunnel hill at ${along.toFixed(0)} m`);
  }
  setClearZones([]);
});
