import assert from 'node:assert/strict';
import test from 'node:test';
import { createPackRace, drawPack, packRollingGap, PACK_INTRO_SECONDS, stepPackRace } from '../src/battle/packRace';
import { rivalById } from '../src/battle/rivals';

test('the selected rival keeps slot R1 and the two random rivals are distinct', () => {
  const selected = rivalById('nana-f');
  const rivals = drawPack(selected, () => 0);
  assert.equal(rivals[0], selected);
  assert.equal(new Set(rivals.map(rival => rival.id)).size, 3);
});

test('Point-to-Point 4 records each place when the player crosses', () => {
  for (let ahead = 0; ahead <= 3; ahead++) {
    const race = createPackRace(100, [90, 90, 90, 90]);
    const others = Array.from({ length: 3 }, (_, i) => i < ahead ? 105 : 94);
    stepPackRace(race, [92, ...others], 1);
    assert.equal(race.place, null);
    assert.equal(race.finishedAt.slice(1).filter(at => at !== null).length, ahead);
    stepPackRace(race, [108, ...others], 1);
    assert.equal(race.place, ahead + 1);
    assert.equal(race.elapsed, 1.5);
    stepPackRace(race, [111, 120, 120, 120], 1);
    assert.equal(race.place, ahead + 1);
  }
});

test('crossings in the same frame are timed separately, with slots breaking exact ties', () => {
  const race = createPackRace(100, [95, 90, 95, 97]);
  stepPackRace(race, [105, 112, 105, 104], 1);
  assert.equal(race.place, 3);
  assert.deepEqual(race.order, [3, 1, 0, 2]);
  assert.deepEqual(race.finishedAt, [.5, 10 / 22, null, 3 / 7]);
});

test('the three rolling passes finish before the countdown and sharing a lane leaves space', () => {
  for (let slot = 0; slot < 3; slot++) {
    assert.ok(packRollingGap(slot, 0).gap < 0);
    assert.ok(packRollingGap(slot, PACK_INTRO_SECONDS).gap > 0);
    assert.equal(packRollingGap(slot, PACK_INTRO_SECONDS).closing, 0);
  }
  for (let t = 0; t <= PACK_INTRO_SECONDS; t += .05) {
    assert.ok(packRollingGap(0, t).gap - packRollingGap(2, t).gap >= 5);
  }
});
