// R309: the main menus in the look of the Japanese highway racing cabinets' select screens (wangan.css); R310: the
// CIRCUIT SELECT with in-game prints of each circuit's main stretch over its map; R311: the car select's turntable garage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { CIRCUITS } from '../src/circuits';
import { circuitShot, circuitTimeShot } from '../src/ui/arcadeMenu';
import { TIMES_OF_DAY } from '../src/render/atmosphere';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('Every circuit ships distinct in-game stills for all selectable times', () => {
  assert.deepEqual(TIMES_OF_DAY, ['night', 'day', 'cycle']);
  for (const circuit of CIRCUITS) {
    const shots: Buffer[] = TIMES_OF_DAY.map(time => readFileSync(resolve(project, 'dist', circuitTimeShot(circuit.id, time))));
    for (const shot of shots) assert.equal(shot.toString('ascii', 8, 12), 'WEBP', circuit.id);
    assert.equal(new Set(shots.map(shot => shot.toString('base64'))).size, 3, circuit.id);
  }
});
test('R309: the Wangan sheet is loaded after the others and styles every menu screen but the title', () => {
  const html = read('src', 'index.html');
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/styles\/([\w-]+)\.css">/g)].map(match => match[1]);
  assert.equal(links.at(-1), 'wangan', 'loaded last, over cabinet.css and battle.css');
  assert.ok(links.indexOf('cabinet') < links.indexOf('wangan'));
  const css = read('src', 'styles', 'wangan.css');
  // Scoped to the menus and (R314) the pause; the result (.rs-root) keeps its look and the title its own.
  assert.match(css, /^\.cab-root:not\(\[data-screen='title'\]\), \.cab-pause \{/m);
  assert.doesNotMatch(css, /\.rs-root/);
  // The palette: charcoal glass, chrome ring, red gel, yellow, teal.
  for (const name of ['--wm-panel', '--wm-ring', '--wm-red-gel', '--wm-yellow', '--wm-teal', '--wm-chev', '--wm-chev-red']) assert.match(css, new RegExp(`${name}:`), name);
});

test('R309: title bar with the Japanese call, the round TIME badge and the control pill with teal separators', () => {
  const css = read('src', 'styles', 'wangan.css');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  // The bar: the Japanese call first, then the screen's name.
  assert.match(menu, /<div class="cab-top-title"><b class="cab-top-ask">\$\{prompt\.jp\}<\/b><h2>\$\{heading\.title\}<\/h2>/);
  assert.match(css, /:is\(\.cab-root, \.cab-pause\) \.cab-top::before \{/);
  // TIME: a round badge (14.6u), the word TIME over the red digits.
  const timer = /\.cab-root \.cab-timer \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(timer, /width: calc\(var\(--u\) \* 14\.6\);/);
  assert.match(timer, /height: calc\(var\(--u\) \* 14\.6\);/);
  assert.match(css, /\.cab-root \.cab-timer::before \{ content: 'TIME';/);
  // The control pill: one row of keys, a teal stroke between two calls.
  assert.match(css, /:is\(\.cab-root, \.cab-pause\) \.cab-keys \{\s*display: flex;/);
  assert.match(css, /:is\(\.cab-root, \.cab-pause\) \.cab-hint-key \+ \.cab-hint-key::before \{ content: '';/);
});

test('R309: the heavy Japanese gothic M PLUS 1p (OFL) is subset, declared and credited everywhere', () => {
  const css = read('src', 'styles', 'wangan.css');
  assert.match(css, /--wm-jp: 'M PLUS 1p',/);
  const manifest = JSON.parse(read('assets.manifest.json')) as { id: string; license: string; output: string; process?: { subset?: string } }[];
  const font = manifest.find(entry => entry.id === 'font-mplus1p-extrabold');
  assert.ok(font, 'in the asset manifest');
  assert.equal(font.license, 'OFL-1.1');
  assert.equal(font.process?.subset, 'latin+ui-ja');
  assert.ok(existsSync(resolve(project, font.output)), 'the subset ships');
  assert.ok(statSync(resolve(project, font.output)).size < 120_000, 'a small subset, not the whole font');
  assert.ok(existsSync(resolve(project, 'dist', 'assets', 'licenses', 'MPLUS1p-OFL.txt')), 'its licence ships');
  assert.match(read('dist', 'assets', 'fonts', 'fonts.css'), /font-family: 'M PLUS 1p';/);
  assert.match(read('docs', 'credits.md'), /\*\*M PLUS 1p\*\* ExtraBold \(The M\+ Project Authors\)/);
  assert.match(read('LICENSES.md'), /\| M PLUS 1p ExtraBold \(subconjunto com os caracteres usados\) \| SIL OFL 1\.1 \|/);
  assert.match(read('dist', 'assets', 'CREDITS.txt'), /"M PLUS 1p ExtraBold" by The M\+ Project Authors/);
  assert.match(read('src', 'main.ts'), /Dela Gothic One, M PLUS 1p, Yuji Syuku/, 'the in-game credits');
});

test('R310: CIRCUIT SELECT cards carry an in-game print of each circuit, the map and the facts below', () => {
  // A print per circuit, captured from the game by development/headless/scenarios/circuit-shots.mjs (480 × 270 webp).
  assert.ok(existsSync(resolve(project, 'development', 'headless', 'scenarios', 'circuit-shots.mjs')));
  for (const circuit of CIRCUITS) {
    const file = resolve(project, 'dist', circuitShot(circuit.id));
    assert.ok(existsSync(file), `print of ${circuit.id}`);
    const bytes = readFileSync(file);
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', `${circuit.id} is a webp`);
    // Lossy (VP8) or extended (VP8X) WebP: the frame's size from its header.
    const chunk = bytes.subarray(12, 16).toString('ascii');
    const size = chunk === 'VP8X' ? [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1] : [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    assert.equal(chunk.startsWith('VP8'), true, `${circuit.id}: ${chunk}`);
    assert.deepEqual(size, [480, 270], `${circuit.id} is 480 × 270`);
  }
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /<img class="cab-track-shot" data-shot="\$\{circuitShot\(circuit\.id\)\}" alt="" draggable="false" decoding="async">/);
  assert.ok(menu.includes(".cab-track:not(.far) img[data-shot]:not([src])"));
  // The card: the Japanese name on top, the length at the foot; the chosen one's tag in the yellow label.
  assert.match(menu, /<em>\$\{km\(circuit\.lapLength \?\? circuit\.profile\.length\)\} KM<\/em><b>\$\{escape\(circuit\.jp\)\}<\/b>/);
  // The board: name, place, the circuit's text, the facts and the map (grey plate, red route).
  assert.match(menu, /<div class="cab-track-side"><p class="cab-track-text" data-r="trackText"><\/p><dl class="cab-facts" data-r="trackFacts"><\/dl><\/div>\s*<div class="cab-track-map"><canvas width="900" height="420" data-r="trackMap"><\/canvas><\/div>/);
  assert.match(menu, /setText\('trackText', circuit\.text\);/);
  const css = read('src', 'styles', 'wangan.css');
  assert.match(css, /\.cab-track-map \{ position: relative;[^}]*background: radial-gradient\(ellipse at 50% 40%, #e9ebee/);
  assert.match(css, /\.cab-root \.cab-track-map canvas \{[^}]*transform: rotateX\(28deg\)/);
  // The route on the map is red with yellow stage marks.
  assert.match(menu, /'#ff2a44'/);
});

test('R311: the car select is a turntable garage: the car turns on a lit platform in a closed studio', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  // Maker select: the garage with the platform empty; car select: the car on it.
  assert.match(menu, /host\.setView\(\{ shot: 'turntable', hideCar: true \}\);/);
  assert.match(menu, /host\.setView\(\{ shot: 'turntable' \}\);/);
  // ≪ ≫ at the car's sides change the car (they reuse the strip's buttons).
  assert.match(menu, /<button type="button" class="cab-car-chev prev" data-strip="-1"/);
  assert.match(menu, /<button type="button" class="cab-car-chev next" data-strip="1"/);
  const renderer = read('src', 'renderer.ts');
  assert.match(renderer, /shot: 'title' \| 'scenery' \| 'battle' \| 'showroom' \| 'course' \| 'rival' \| 'turntable';/);
  // The car parks in the middle and turns (about 21 s a turn); the world, the sky and the petals leave the studio.
  assert.match(renderer, /const TURNTABLE = \{ speed: 0\.3,/);
  assert.match(renderer, /turntableSpin = \(turntableSpin \+ TURNTABLE\.speed \* dt\) % \(Math\.PI \* 2\);/);
  // R332: the RIVAL SELECT's parking bay hides them too (studioOn = the turntable or the bay).
  assert.match(renderer, /const studioOn = garage \|\| parked;/);
  assert.match(renderer, /world\.root\.visible = sky\.mesh\.visible = !studioOn;/);
  assert.match(renderer, /active: world\.petals && !studioOn, camera,/);
  assert.match(renderer, /density: studioOn \? null : world\.petalCarpet,/);
  // The stage lights stay put while their parent (the car) turns.
  assert.match(renderer, /const spin = garage \? turntableSpin : 0;/);
  assert.match(renderer, /showroomKey\.position\.copy\(STUDIO_KEY\)\.applyAxisAngle\(UP, -spin\);/);
  // A 4:3 screen backs the lens off so the car keeps its share of the width.
  assert.match(renderer, /const narrowness = \(\) => Math\.max\(1, \(16 \/ 9\) \/ camera\.aspect\);/);
  const studio = read('src', 'render', 'turntableStudio.ts');
  assert.match(studio, /export const TURNTABLE_RADIUS = 3\.4;/);
  for (const part of ['floor', 'wall', 'ceiling', 'ring-light', 'drum', 'plate', 'led', 'floor-ring']) assert.match(studio, new RegExp(`'${part}'`), part);
  // Everything self-coloured and out of the fog, so the hour of the circuit never changes the studio.
  assert.match(studio, /new THREE\.MeshBasicMaterial\(\{ fog: false, \.\.\.options \}\)/);
});

test('R311: the stats card at left, the thumbnails below; the maker tabs scroll alone (no sideways scroll of the menu)', () => {
  const css = read('src', 'styles', 'wangan.css');
  assert.match(css, /\.cab-root\[data-screen='car'\] :is\(\.cab-player, \.cab-prompt\) \{ display: none; \}/);
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.doesNotMatch(menu, /\.scrollIntoView\??\.?\(/, 'scrollIntoView dragged the whole menu sideways in 4:3');
  assert.match(menu, /tabRow\.scrollLeft \+= tabBox\.left \+ tabBox\.width \/ 2 - \(rowBox\.left \+ rowBox\.width \/ 2\);/);
  // The rival's board takes the top-left corner of RIVAL SELECT (the driver's card used to cover it).
  // R327: and the band with the rival count went too.
  assert.match(css, /\.cab-root\[data-screen='rival'\] :is\(\.cab-player, \.cab-prompt\) \{ display: none; \}/);
});
