import assert from 'node:assert/strict';
import { test } from 'node:test';
import { circuitCourses, circuitsForMode } from '../src/circuits';
import { KUROTAKE } from '../src/kurotake';
import { COAST_PROFILE } from '../src/track';

test('Kurotake is a long, closed-road daytime descent for the regular modes', () => {
  assert.ok(circuitsForMode(false).includes(KUROTAKE));
  assert.ok(!circuitsForMode(true).includes(KUROTAKE));
  assert.equal(KUROTAKE.defaultTime, 'day');
  assert.equal(KUROTAKE.trafficScale, 0);
  assert.equal(KUROTAKE.lanes.length, 2);
  assert.equal(KUROTAKE.stages.length, 5);
  assert.ok(KUROTAKE.profile.length > COAST_PROFILE.length);
  const track = KUROTAKE.track();
  for (const stage of KUROTAKE.stages) {
    assert.ok(stage.length >= 3000);
    const drop = track.elevation(stage.start) - track.elevation(stage.end);
    assert.ok(drop > 85, `${stage.id}: descent ${drop.toFixed(1)} m`);
  }
  const clocks = circuitCourses(KUROTAKE).map(course => course.time);
  for (let i = 1; i < clocks.length; i++) {
    assert.ok(clocks[i].start < clocks[i - 1].start);
    assert.ok(clocks[i].bonus < clocks[i - 1].bonus);
  }
});

test('every stage offers sustained curves in both directions with room to transition', () => {
  const track = KUROTAKE.track();
  for (const stage of KUROTAKE.stages) {
    let side = 0, links = 0, bendMetres = 0;
    for (let s = stage.start; s < stage.end; s += 5) {
      const curve = track.curvature(s);
      assert.ok(Math.abs(track.grade(s)) <= 0.125, `grade at ${s} m`);
      if (Math.abs(curve) < 1 / 320) continue;
      bendMetres += 5;
      if (side && Math.sign(curve) !== side) links++;
      side = Math.sign(curve);
    }
    assert.ok(links >= 6, `${stage.id}: ${links} direction changes`);
    assert.ok(bendMetres > stage.length * 0.52, `${stage.id}: ${bendMetres} m of sustained curves`);
  }
});
