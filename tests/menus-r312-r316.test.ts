// R312: the ARCADE MODE cards lean with the wheel again; R313: the model's short name over each car of the car
// select's strip; R314: the pause in the main menus' look; R315: a bigger chosen medallion on the MODE SELECT; R316:
// only the driver's licence card in the menus' top-left corner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CARS } from '../src/game';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('R312 (R321, R333): the wheel keeps its lights; the lean it gave the game cards and the ring is gone, and the kick', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  const cabinet = read('src', 'styles', 'cabinet.css');
  // R321 took the lean off the game cards, R333 off the MODE SELECT's ring too: nothing reads the wheel's angle.
  assert.doesNotMatch(menu, /data-lean|--lean/);
  assert.match(menu, /<div class="cab-games" data-r="games">/);
  assert.doesNotMatch(cabinet, /\.cab-games \{[^}]*rotate\(calc\(var\(--lean/);
  // The wheel keeps the turn with the live input, the spin glow and the LEDs; R333 dropped the kick on each move.
  for (const part of [/setProperty\('--steer'/, /setProperty\('--spin'/, /node\.dataset\.turn = String\(leds\.side\)/]) assert.match(menu, part);
  assert.doesNotMatch(menu, /kickWheel/);
});

test('R313: every car has a short model name, with no maker, unique within its maker and short enough for its card', () => {
  assert.ok(CARS.length >= 49);
  const seen = new Map<string, Set<string>>();
  for (const car of CARS) {
    assert.ok(car.short, `${car.id} has a short name`);
    assert.equal(car.short, car.short.toUpperCase(), `${car.id}: capitals`);
    assert.ok(car.short.length <= 11, `${car.id}: "${car.short}" is short`);
    assert.ok(!car.short.includes(car.brand.toUpperCase()), `${car.id}: no maker in "${car.short}"`);
    const names = seen.get(car.brand) ?? new Set<string>();
    assert.ok(!names.has(car.short), `${car.id}: "${car.short}" is not repeated in ${car.brand}`);
    names.add(car.short);
    seen.set(car.brand, names);
  }
  const short = (id: string) => CARS.find(car => car.id === id)?.short;
  assert.equal(short('f40'), 'F40');
  assert.equal(short('mclaren-f1lm'), 'F1 LM');
  assert.equal(short('toyota-ae86'), 'AE86');
});

test('R313: the strip shows the short name over each card in plain letters, the cards a little wider', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  const css = read('src', 'styles', 'wangan.css');
  assert.match(menu, /<button class="cab-strip-card cab-cc"[^`]*\n\s*<span class="cab-strip-name">\$\{escape\(car\.short\)\}<\/span>/);
  const name = /\.cab-root \.cab-strip-name \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(name, /bottom: 100%;/, 'over the card');
  assert.match(name, /white-space: nowrap;/);
  assert.match(name, /background: none;/, 'no box');
  // R320: the width follows the strip's pitch (14.8u less the 1.2u gap on a 16:9 screen: 13.6u).
  assert.match(css, /\.cab-root \.cab-strip-card \{[^}]*width: calc\(var\(--u\) \* \(var\(--strip-step, 14\.8\) - 1\.2\)\);/, 'wider than the 11.4u of R311');
  assert.ok(14.8 - 1.2 > 11.4);
  assert.match(css, /\.cab-root \.cab-strip-card\.selected \.cab-strip-name \{ color: #e5001f;/);
});

test('R314 (R331): the pause keeps the menus\' palette and shared parts; wangan.css styles it; the result keeps its look', () => {
  const pause = read('src', 'ui', 'pauseMenu.ts');
  const css = read('src', 'styles', 'wangan.css');
  // R331 replaced the R314 layout (silver paper, plates, breadcrumb) with the frozen race under a black film; the pause
  // keeps the menus' palette and shared parts (keys, pill, line icons) through `.cab-pause`.
  assert.match(pause, /<div class="cab-pause pz-root" role="dialog" aria-modal="true" aria-labelledby="pz-title" data-view="main">/);
  assert.match(css, /^\.cab-root:not\(\[data-screen='title'\]\), \.cab-pause \{/m, 'the palette reaches the pause');
  for (const part of ['.cab-top::before', '.cab-steps li.now', '.cab-row.selected', '.cab-keys', '.cab-k', '.cab-board']) {
    assert.ok(css.includes(`:is(.cab-root, .cab-pause) ${part}`), part);
  }
  assert.doesNotMatch(css, /\.cab-pause \.cab-bg-shade|\.cab-pause \.cab-pages/, 'R331: no silver paper and no breadcrumb any more');
  assert.match(css, /^\.pz-film \{ position: absolute; inset: 0; background: radial-gradient\(/m, 'R331: the black film over the frozen race');
  assert.doesNotMatch(css, /\.rs-root/);
});

test('R315: the chosen medallion of the MODE SELECT is much bigger and the others step out to make room', () => {
  const css = read('src', 'styles', 'wangan.css');
  assert.match(css, /\.cab-root\[data-screen='mode'\] \.cab-ring > \.cab-cc\.selected \{ transform: translateX\(0\) scale\(1\.6\); \}/);
  assert.match(css, /transform: translateX\(calc\(var\(--slot, 0\) \/ max\(1, var\(--dist, 1\)\) \* \(var\(--u\) \* 31 \+ \(var\(--dist, 1\) - 1\) \* var\(--u\) \* 24\)\)\) scale\(\.8\);/);
  // The outer medallion (2 slots out: 55u, 8.4u radius) stays inside a 4:3 screen (133u wide, 66.5u each side).
  assert.ok(31 + 24 + 21 * 0.8 / 2 < 133 / 2);
});

test('R316: the top-left corner holds the driver\'s licence only: no car card, no circuit and course bars', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  for (const gone of ['cab-carcard', 'carCard', 'barCircuit', 'barCourse', 'withCar']) assert.ok(!menu.includes(gone), gone);
  assert.match(menu, /\$\{playerCard\(\)\}\n/);
  for (const sheet of ['cabinet.css', 'wangan.css']) assert.doesNotMatch(read('src', 'styles', sheet), /\.cab-carcard|\.cab-bar \{/, sheet);
});
