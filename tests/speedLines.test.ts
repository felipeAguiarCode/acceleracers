import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEED_LINES, clearAt, streakWeight } from '../src/render/speedLines';

test('anime speed lines: dense at the sides and in the sky, sparse over the road, middle and car kept clear', () => {
  const right = streakWeight(0), left = streakWeight(Math.PI), up = streakWeight(-Math.PI / 2), down = streakWeight(Math.PI / 2);
  assert.ok(right > 0.95 && left > 0.95 && up > 0.95, 'sides and sky');
  assert.ok(down < 0.2, `road below: ${down}`);
  assert.ok(down > 0, 'never fully empty');
  assert.ok(clearAt(Math.PI / 2) > clearAt(0) + 0.3, 'more clearance straight below (the car)');
  assert.ok(clearAt(0) >= SPEED_LINES.clearRadius && SPEED_LINES.tipFar < 1);
});
