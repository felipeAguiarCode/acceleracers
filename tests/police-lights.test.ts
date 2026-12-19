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

test('retired police models are absent from the playable garage', () => {
  assert.ok(CARS.every(car => car.brand !== 'Police' && !CAR_SIRENS[car.id]));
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
