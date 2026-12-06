// R258: the patrol cars' light bars light up, red and blue, on each model's own bar, without real lights.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CARS } from '../src/game.ts';
import { CAR_SIRENS } from '../src/carLights.ts';
import { SIREN, sirenLevel } from '../src/render/sirenLights.ts';

const root = resolve(import.meta.dirname, '..', 'src');
const read = (...parts: string[]) => readFileSync(resolve(root, ...parts), 'utf8');

test('R258: every police car has its light bar measured, on its roof (the Phoenix on its pillar lamps); no other car has one', () => {
  const police = CARS.filter(car => car.brand === 'Police');
  assert.equal(police.length, 7);
  for (const car of CARS) assert.equal(!!CAR_SIRENS[car.id], car.brand === 'Police', car.id);
  for (const car of police) {
    const bar = CAR_SIRENS[car.id];
    assert.ok(bar.lamps.length >= 2, car.id);
    for (const lamp of bar.lamps) {
      assert.ok(lamp.y > 1 && lamp.y < 1.95, `${car.id}: lamp ${lamp.y} m up`);
      assert.ok(Math.abs(lamp.x) < 0.95, `${car.id}: lamp ${lamp.x} m across`);
      assert.ok(Math.abs(lamp.z) < car.length / 2 - 1, `${car.id}: lamp at z ${lamp.z}, over the cabin`);
      // Red on the car's left half (+x), blue on its right, as the bars are painted.
      if (lamp.tone === 'red' && lamp.x !== 0) assert.ok(lamp.x > 0, `${car.id}: red on the left`);
      if (lamp.tone === 'blue') assert.ok(lamp.x < 0, `${car.id}: blue on the right`);
    }
    assert.ok(bar.lamps.some(lamp => lamp.tone === 'red') && bar.lamps.some(lamp => lamp.tone === 'blue'), `${car.id}: red and blue`);
  }
  // The bars differ from model to model (measured, not one spot for all).
  assert.equal(new Set(police.map(car => JSON.stringify(CAR_SIRENS[car.id].lamps[0]))).size >= 6, true);
});

test('R258: red and blue take turns: the beacons sweep in opposite phase, the strobes never flash both at once', () => {
  const step = 1 / 240;
  for (const style of ['rotor', 'strobe'] as const) {
    let both = 0, red = 0, blue = 0;
    for (let t = 0; t < 2; t += step) {
      const r = sirenLevel(style, 'red', 0, t), b = sirenLevel(style, 'blue', style === 'rotor' ? 0.5 : 0, t);
      if (r > 0.8) red++;
      if (b > 0.8) blue++;
      if (r > 0.8 && b > 0.8) both++;
      assert.ok(r >= SIREN.idle - 1e-9 && r <= 1 && b >= SIREN.idle - 1e-9 && b <= 1);
    }
    assert.ok(red > 0 && blue > 0, `${style}: each colour flashes`);
    assert.equal(both, 0, `${style}: never both at full at once`);
  }
  // The white strobes flash between the colours.
  let white = 0;
  for (let t = 0; t < 2; t += step) if (sirenLevel('strobe', 'white', 0, t) === 1 && sirenLevel('strobe', 'red', 0, t) < 1 && sirenLevel('strobe', 'blue', 0, t) < 1) white++;
  assert.ok(white > 0);
});

test('R258: sprites and a road wash on both cars, no real light added, dark when there is no car', () => {
  const lights = read('render', 'sirenLights.ts');
  assert.ok(!/new THREE\.\w*Light\(/.test(lights), 'no real light (no recompiles)');
  assert.match(lights, /blending: THREE\.AdditiveBlending/);
  const renderer = read('renderer.ts');
  assert.match(renderer, /tilt\.add\(sirens\.lamps\)/);
  assert.match(renderer, /shadow\.add\(sirens\.wash\)/);
  assert.match(renderer, /rivalTilt\.add\(rivalSirens\.lamps\)/);
  assert.match(renderer, /rivalShadow\.add\(rivalSirens\.wash\)/);
  assert.match(renderer, /\n {4}sirens\.set\(CAR_SIRENS\[car\.id\] \?\? null\)/);
  assert.match(renderer, /rivalSirens\.set\(CAR_SIRENS\[car\.id\] \?\? null\)/);
  assert.match(renderer, /sirens\.update\(performance\.now\(\) \/ 1000, lamps, true\)/);
  assert.match(renderer, /rivalSirens\.update\(now, lamps, true\)/);
  assert.match(renderer, /sirens\.update\(0, 0, false\)/);
  assert.match(renderer, /rivalSirens\.update\(0, 0, false\)/);
});
