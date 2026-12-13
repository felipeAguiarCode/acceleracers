import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generatedEngineId, type AudioIndex } from '../src/audio/assets';
import { chooseGrain } from '../src/audio/engine';
import { cycleAt, GRAIN, grainReadTime, hasCrankTrace, HOP, tuneGrain, valueAt } from '../src/audio/engineGrains';
import { CARS } from '../src/game';

const engineFolder = new URL('../dist/assets/audio/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('engine/generated/index.json', engineFolder), 'utf8')) as AudioIndex;

test('every catalog vehicle has a distinct generated take with valid race and garage cues', () => {
  const files = new Map(index.files.map(file => [file.id, file]));
  const hashes = new Set<string>();
  assert.equal(index.files.length, CARS.length);
  for (const car of CARS) {
    const asset = files.get(generatedEngineId(car.id));
    assert.ok(asset?.rpmMap && asset.rev, car.id);
    assert.equal(asset.file, `engine/generated/${car.id}.mp3`);
    assert.equal(asset.rpmMap.redlineRpm, car.redline);
    assert.equal(asset.rpmMap.curve.length, asset.duration * asset.rpmMap.curveHz);
    assert.ok(hasCrankTrace(asset.rpmMap), car.id);
    assert.equal(asset.rpmMap.loadCurve?.length, asset.rpmMap.curve.length);
    assert.ok(asset.rpmMap.crankCycles.every((cycle, i, cycles) => i === 0 || cycle > cycles[i - 1]), car.id);
    assert.equal(Math.max(...asset.rpmMap.curve), car.redline);
    const preview = asset.rpmMap.curve.slice(asset.rev.start * asset.rpmMap.curveHz, asset.rev.end * asset.rpmMap.curveHz);
    assert.equal(Math.max(...preview), car.redline);
    assert.ok(asset.rev.start >= 0 && asset.rev.end <= asset.duration && asset.rev.start < asset.rev.end, car.id);
    for (const load of ['on', 'off']) {
      const segments = asset.rpmMap.segments.filter(segment => segment.load === load);
      assert.ok(segments.some(segment => segment.rpmStart === car.redline || segment.rpmEnd === car.redline), car.id);
    }
    hashes.add(createHash('sha256').update(readFileSync(new URL(asset.file, engineFolder))).digest('hex'));
  }
  assert.equal(hashes.size, CARS.length);
});

test('loaded and coasting grains at the same RPM keep pitch and align their firing pulses', () => {
  for (const id of ['f40', 'volkswagen-fusca', 'mazda-rx7-fd', 'ferrari-12cilindri']) {
    const trace = index.files.find(file => file.id === generatedEngineId(id))?.rpmMap;
    assert.ok(trace && hasCrankTrace(trace));
    const target = trace.redlineRpm * 0.66;
    const points = trace.curve.map((rpm, step) => ({
      rpm, time: step / trace.curveHz, load: trace.loadCurve![step], source: 0, penalty: 0,
    })).filter(point => point.rpm > 0);
    const loaded = chooseGrain(points.filter(point => point.load >= 0.68), target, 1);
    const coast = chooseGrain(points.filter(point => point.load <= 0.24), target, 0);
    assert.ok(loaded && loaded.point.load > 0.8, id);
    assert.ok(coast && coast.point.load < 0.2, id);

    const first = tuneGrain(trace, loaded.point.time, target);
    const overlapCycle = cycleAt(trace, grainReadTime(first, HOP * 1.5));
    const second = tuneGrain(trace, coast.point.time, target, overlapCycle);
    const difference = cycleAt(trace, grainReadTime(second, HOP / 2)) - overlapCycle;
    assert.ok(Math.abs(difference - Math.round(difference)) < 0.015, `${id}: firing phase`);
    for (const grain of [first, second]) {
      const startRpm = valueAt(trace.curve, trace.curveHz, grain.offset) * grain.rate;
      const endRpm = valueAt(trace.curve, trace.curveHz, grainReadTime(grain, GRAIN)) * grain.endRate;
      assert.ok(Math.abs(startRpm - target) < target * 0.025, `${id}: start pitch`);
      assert.ok(Math.abs(endRpm - target) < target * 0.025, `${id}: end pitch`);
    }
  }
});
