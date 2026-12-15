import assert from 'node:assert/strict';
import test from 'node:test';
import { createCurveWarnings, measureCurveWarnings, warningDistance, type WarningTone } from '../src/curveWarnings';
import { wagonCut } from '../src/obstacles';
import { createTrack } from '../src/track';

const LENGTH = 4400;
const WIDTH = 5.5;
const road = (segments: readonly (readonly [number, number, number])[]) => createTrack({
  start: -200, end: LENGTH, step: 2, elevation: () => 0,
  heading: distance => segments.reduce((heading, [start, end, curvature]) =>
    heading - Math.max(0, Math.min(end, distance) - start) * curvature, 0),
});

test('curve warnings classify the radius independently of heading change and combine a close reversal', () => {
  const track = road([
    [350, 630, .0015], [850, 1018, -.0035], [1220, 1290, .0075],
    [1520, 1760, -.012], [2100, 2220, -.0065], [2250, 2370, .003],
  ]);
  const warnings = measureCurveWarnings(track, LENGTH, WIDTH);
  assert.deepEqual(warnings.map(({ tone, shape, left }) => [tone, shape, left]), [
    ['blue', 'gentle', false], ['yellow', 'bend', true], ['red', 'sharp', false],
    ['red', 'hairpin', true], ['red', 'chicane', true],
  ]);
  assert.ok(Math.abs(warnings[0].at - 350) <= 10, 'anticipation is measured from the entrance');
  assert.equal(measureCurveWarnings(road([[700, 715, .003]]), LENGTH, WIDTH).length, 0);
});

test('warning timing follows speed and holds after braking, with one sound until entry', () => {
  const track = road([[500, 650, .007]]);
  const [bend] = measureCurveWarnings(track, LENGTH, WIDTH);
  const tones: WarningTone[] = [];
  const warning = createCurveWarnings(tone => tones.push(tone));
  const step = (distance: number, speed: number) => warning.step({ track, length: LENGTH, finish: LENGTH, roadHalfWidth: WIDTH, distance, speed });
  assert.equal(warningDistance('blue', 300), 300 / 3.6 * 2);
  assert.equal(warningDistance('yellow', 300), 250);
  assert.equal(step(bend.at - 250, 120), null);
  assert.deepEqual(step(bend.at - 250, 300), bend);
  assert.deepEqual(step(bend.at - 249, 30), bend);
  assert.equal(step(bend.at, 100), null);
  assert.deepEqual(step(bend.at - 190, 300), bend);
  assert.deepEqual(tones, ['red']);
});

test('route and obstacle warnings use real course positions, with no warning beyond the finish', () => {
  const track = road([[485, 640, .007]]);
  const [bend] = measureCurveWarnings(track, LENGTH, WIDTH);
  const obstacle = wagonCut(bend.at + 12, 0, 'boxcar');
  const warning = createCurveWarnings(() => {});
  const step = (distance: number, finish = LENGTH) => warning.step({
    track, length: LENGTH, finish, roadHalfWidth: WIDTH, distance,
    speed: 220, forkAt: 290, obstacles: [obstacle],
  });
  assert.equal(step(132)?.shape, 'fork');
  assert.equal(step(315)?.shape, 'hazard');
  assert.equal(step(315, 450), null);
});

test('a circuit reuses its warnings on a new lap and gives a fresh sound', () => {
  const lap = 1100;
  const base = road([[290, 385, -.007]]);
  const track = { ...base, lapLength: lap, curvature: (at: number) => base.curvature(((at % lap) + lap) % lap) };
  const [bend] = measureCurveWarnings(track, LENGTH, WIDTH);
  const tones: WarningTone[] = [];
  const warning = createCurveWarnings(tone => tones.push(tone));
  const step = (distance: number) => warning.step({ track, length: LENGTH, finish: lap * 2, roadHalfWidth: WIDTH, distance, speed: 220 });
  assert.equal(step(120)?.at, bend.at);
  assert.equal(step(bend.at + 3), null);
  assert.equal(step(lap + 120)?.at, bend.at + lap);
  assert.deepEqual(tones, ['red', 'red']);
});
