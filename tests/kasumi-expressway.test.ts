import assert from 'node:assert/strict';
import test from 'node:test';
import { circuitCourses, circuitsForMode, tunnelAt } from '../src/circuits';
import { hasOncoming } from '../src/courses';
import { KASUMI_EXPRESSWAY } from '../src/tracks/kasumiExpressway';
import { KASUMI_THEME } from '../src/world/kasumiExpressway';
import { sceneryGeometry, SURFACE } from '../src/procedural/sceneryRecipes';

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

test('Kasumi buildings and freight props have self-contained procedural geometry', () => {
  assert.equal(new Set(KASUMI_THEME.models).size, KASUMI_THEME.models.length);
  const businessSurfaces = {
    business_glass: SURFACE.curtainWall,
    business_stone: SURFACE.companyBand,
    business_brick: SURFACE.factoryMasonry,
    business_freight: SURFACE.ribbed,
  } as const;
  for (const model of Object.keys(businessSurfaces)) assert.ok(KASUMI_THEME.models.includes(model), model);
  for (const name of KASUMI_THEME.models) {
    const geometry = sceneryGeometry(name);
    assert.ok(geometry?.index?.count, name);
    const surface = geometry.getAttribute('scenerySurface').array;
    if (name.includes('store')) assert.ok(surface.includes(SURFACE.shop), name);
    if (name.includes('warehouse') || name.includes('container')) assert.ok(surface.includes(SURFACE.ribbed), name);
    if (name in businessSurfaces) assert.ok(surface.includes(businessSurfaces[name as keyof typeof businessSurfaces]), name);
    geometry.dispose();
  }
});
