import test from 'node:test';
import assert from 'node:assert/strict';
import { circuitForMode, circuitGroup, circuitTime, circuitCourses, tunnelAt } from '../src/circuits';
import { alpineSnowBankHeight } from '../src/procedural/alpine/snowBanks';
import { snowRoofAt } from '../src/procedural/snowfall';
import { VALBRUME, VALBRUME_GALLERY, VALBRUME_TUNNEL, valbrumePlan } from '../src/tracks/valbrume';
import { piecesLength } from '../src/trackPieces';
import { speedEnvelope, suggestClocks } from '../development/tracks/generator';

test('Valbrume generates repeatable three-lane sectors and uses the mountain clocks', () => {
  const layout = valbrumePlan();
  assert.deepEqual(valbrumePlan(), layout);
  assert.notDeepEqual(valbrumePlan(42), layout);
  assert.deepEqual(VALBRUME.stages.map(stage => stage.length), [3000, 3000, 3000, 3000]);
  assert.equal(VALBRUME.lanes.length, 3);
  layout.forEach((sector, index) => {
    assert.ok(sector.every(([straight, radius]) => straight > 0 && radius > 0));
    assert.ok(Math.abs(piecesLength(sector) - VALBRUME.stages[index].length) < 1e-6);
  });
  assert.deepEqual(layout[1].filter(piece => Math.abs(piece[2]) > 160).map(piece => Math.sign(piece[2])), [1, -1, 1, -1]);
  for (const mode of ['challenge', 'sp', 'race', 'race4'])
    assert.equal(circuitForMode('valbrume', circuitGroup(mode)).id, 'valbrume');
  const estimate = speedEnvelope(VALBRUME.track(), VALBRUME.stages, undefined, VALBRUME.profile.gradeShare);
  const clocks = suggestClocks(estimate.stages, 'mountain');
  for (const course of circuitCourses(VALBRUME)) {
    assert.equal(course.traffic.count * VALBRUME.trafficScale, 0);
    assert.deepEqual(circuitTime(VALBRUME, course.time), clocks[course.id].play);
  }
});

test('Valbrume keeps packed snow along the whole route with banks beyond the shoulder', () => {
  const road = VALBRUME.track();
  assert.ok(road.elevation(7600) - road.elevation(0) > 250);
  assert.ok(road.elevation(7600) - road.elevation(12000) > 110);
  for (let s = 0; s < 12000; s += 8) {
    assert.ok(Math.abs(road.grade(s)) <= .065, 'grade at ' + s);
    assert.ok(Math.abs(road.grade(s + 8) - road.grade(s)) < .002, 'smooth grade at ' + s);
  }
  assert.equal(VALBRUME.snowfall, true);
  assert.equal(VALBRUME.packedSnow, true);
  for (const stage of VALBRUME.stages) for (const side of [-1, 1]) {
    const distance = stage.start + stage.length / 2;
    assert.equal(alpineSnowBankHeight(distance, .65, side), 0);
    assert.ok(alpineSnowBankHeight(distance, 3.25, side) > .5);
    assert.equal(alpineSnowBankHeight(distance, 12, side), 0);
  }
  for (const shelter of [VALBRUME_GALLERY, VALBRUME_TUNNEL]) {
    const middle = (shelter.start + shelter.end) / 2;
    assert.equal(snowRoofAt(shelter, middle), 1);
    assert.equal(snowRoofAt(shelter, shelter.end + 25), 0);
    for (let s = shelter.start; s < shelter.end; s += 4) assert.ok(Math.abs(road.curvature(s)) < .003);
  }
  assert.equal(tunnelAt((VALBRUME_GALLERY.start + VALBRUME_GALLERY.end) / 2, VALBRUME), 0);
});
