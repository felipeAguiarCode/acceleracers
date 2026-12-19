import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';
import { PAINTS, paintChoices } from '../src/paints.ts';
import { DISTANCE_METERS } from '../src/battle/session.ts';
import { CARS } from '../src/game.ts';

const root = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => fs.readFileSync(resolve(root, ...parts), 'utf8');
const rule = (css: string, selector: string) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `${selector} rule`);
  return css.slice(at, css.indexOf('}', at));
};

test('R250/R255: two thin SP bars on the top line, the counter in the gap between them, names under them', () => {
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.match(hud, /class="bh-bar bh-bar-player"><i data-k="playerFill">/);
  assert.match(hud, /<b class="bh-sp">SP<\/b>/);
  assert.match(hud, /class="bh-bar bh-bar-rival"><i data-k="rivalFill">/);
  // Order in the markup: player bar, the gap (counter, then a small SP), rival bar, then the names (under the bars).
  const order = ['bh-bar-player', 'bh-mid', 'bh-counter', 'bh-sp', 'bh-bar-rival', 'bh-name-player', 'bh-name-rival'].map(name => hud.indexOf(name));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.ok(!hud.includes('bh-ticks'), 'no tick marks on the thin bars');
  const css = read('src', 'styles', 'battle.css');
  // R255: no counter row over the bars any more; the bars are the first row, the counter sits in the gap.
  assert.match(rule(css, '.bh-top'), /grid-template-areas: 'pbar mid rbar' 'pname \. rname'/);
  assert.match(rule(css, '.bh-top'), /top: 10px/);
  assert.match(rule(css, '.bh-mid'), /grid-area: mid; justify-self: center/);
  assert.ok(!/grid-area: counter/.test(css), 'the counter is not over the bars');
  const height = Number(/height: (\d+)px/.exec(rule(css, '.bh-bar'))?.[1]);
  assert.ok(height > 0 && height <= 10, `thin bar (${height}px)`);
  // Each bar is pinned at the middle and empties toward its outer end.
  assert.match(rule(css, '.bh-bar-player > i'), /transform-origin: right center/);
  assert.match(rule(css, '.bh-bar-rival > i'), /transform-origin: left center/);
  // R255: the player's from light blue (outer end) to black (the gap), the rival's from black (the gap) to light red.
  const blue = /linear-gradient\(90deg, (#[0-9a-f]{6})[^)]*?(#[0-9a-f]{6})\)/.exec(rule(css, '.bh-bar-player > i'));
  const red = /linear-gradient\(90deg, (#[0-9a-f]{6})[^)]*?(#[0-9a-f]{6})\)/.exec(rule(css, '.bh-bar-rival > i'));
  assert.ok(blue && red);
  const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const [br, bg, bb] = rgb(blue[1]);
  assert.ok(bb > 200 && bb > br + 60 && bg > 150, `light blue outer end (${blue[1]})`);
  assert.equal(blue[2], '#000000', 'black at the gap');
  assert.equal(red[1], '#000000', 'black at the gap');
  const [rr, rg, rb] = rgb(red[2]);
  assert.ok(rr > 220 && rr > rg + 60 && rr > rb + 60 && rg > 100, `light red outer end (${red[2]})`);
  assert.match(rule(css, '.bh-name-rival'), /justify-self: end/);
  // The rival's box is untouched: still right under the bar, at the right.
  assert.match(rule(css, '.bh-rbox'), /top: 86px; right: max\(20px, calc\(50vw - 590px\)\)/);
  // POINT-TO-POINT (R300): nothing on the top line; the position block replaces it (tests/hud-p2p.test.ts).
  assert.match(css, /\.bh\[data-rule='race'\] \.bh-top, \.bh\[data-rule='race'\] \.bh-remain \{ display: none; \}/);
});

test('R248: both Point-to-Point modes share the rival marker with a gold V-chevron and diamond', () => {
  const hud = read('src', 'ui', 'battleHud.ts');
  const marker = /function rivalMarkerArt[\s\S]*?<\/svg>/.exec(hud)?.[0] ?? '';
  assert.match(hud, /data-k="marker">\$\{rivalMarkerArt\(\)\}/);
  assert.match(hud, /marker\.innerHTML = rivalMarkerArt\(`-pack-\$\{i\}`\)/);
  assert.match(marker, /<text class="bhm-r"[^>]*>R<\/text>/);
  assert.match(marker, /class="bhm-v" d="M3 35h13l16 17 16-17h13L32 69z"/, 'a V pointing down');
  assert.match(marker, /class="bhm-d"/, 'the diamond in its notch');
  assert.ok(!hud.includes('markerDistance'), 'no distance under it, as in the reference (the counter has the gap)');
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.bh-marker \.bhm-r \{[^}]*fill: var\(--marker-letter-fill\)/);
  assert.match(css, /\.bh-marker \.bhm-v, \.bh-marker \.bhm-d \{[^}]*fill: var\(--marker-arrow-fill\)/);
  assert.match(rule(css, '.bh-pack-marker'), /--marker-letter: var\(--pack-color\)/);
  assert.match(marker, /id="bhm-r\$\{suffix\}"[^]*#e42275/);
  assert.match(marker, /id="bhm-v\$\{suffix\}"[^]*#ffcf36/);
  assert.match(marker, /class="bhm-glint"/);
});

test('R251: in the race the phone is the bare handset, at the right under the rival box', () => {
  const talk = read('src', 'ui', 'rivalTalk.ts');
  assert.match(talk, /<div class="rp-phone">\$\{PHONE_GLYPH\}<\/div>/);
  assert.match(talk, /sms-ring phone-badge/, 'the intro phone over the license keeps its badge');
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.rp \{ align-items: flex-end; \}/);
  assert.match(rule(css, '.rp-list'), /align-items: flex-end/);
  // Same right edge as the rival box.
  assert.match(css, /\.rp \{ --rival-ink[^}]*right: max\(20px, calc\(50vw - 590px\)\)/);
});

test('paint selection lists the named palette in its own screen and preserves fixed liveries', () => {
  assert.equal(new Set(PAINTS.map(paint => paint.name)).size, PAINTS.length);
  const fixed = { ...CARS[0], procedural: false, fixedPaint: true };
  assert.deepEqual(paintChoices(fixed!), [null]);
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /'maker', 'car', 'variant', 'paint', 'rival'/);
  assert.match(menu, /data-r="paintName" aria-live="polite"/);
  assert.match(menu, /host\.setView\(\{ shot: 'turntable', paint:/);
  assert.match(rule(read('src', 'styles', 'wangan.css'), '.cab-paint-swatches'), /display: flex/);
});

test('R249: the duel distances are longer, and the screens read them from one place', () => {
  assert.equal(DISTANCE_METERS.short, 5000);
  assert.equal(DISTANCE_METERS.medium, 9000);
  for (const file of [read('src', 'main.ts'), read('src', 'ui', 'arcadeMenu.ts')]) {
    assert.match(file, /DISTANCE_METERS\.short \/ 1000\} KM/);
    assert.ok(!/'3 KM'|'6 KM'/.test(file));
  }
});

test('R340: the rival box shows a long nick whole (LADY KNUCKLES, TROUBLE & DOUBLE): it shrinks to the box, never "…"', () => {
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.match(hud, /const NICK_BASE_PX = 21;/);
  assert.match(rule(read('src', 'styles', 'battle.css'), '.bh-rbox-info b'), /21px\/1 'Saira'.*white-space: nowrap/);
  // The text's own width to the subpixel (a range), since scrollWidth rounds and a fraction over still shows "…".
  assert.match(hud, /const fitNick = \(\) => \{[\s\S]*?range\.selectNodeContents\(nick\)[\s\S]*?need\(\) > room - 1 && size > NICK_MIN_PX/);
  // Measured when the duel starts, again when the fonts arrive and whenever the box gets a size (hidden while loading).
  assert.match(hud, /fitNick\(\);\n\s*void document\.fonts\?\.ready\.then\(fitNick\);/);
  assert.match(hud, /new ResizeObserver\(fitNick\)\.observe\(el\.rboxNick\)/);
  // The VS plates too (TROUBLE & DOUBLE ran past its plate at 1024×768), step by step down to half the size.
  const versus = read('src', 'ui', 'versusScreen.ts');
  assert.match(versus, /const fitPlates = \(root: HTMLElement\) => fitLines\(root\.querySelectorAll<HTMLElement>\('\.vs-info b'\), 0\.5\);/);
  assert.match(versus, /fitBand\(band\);\n\s*fitPlates\(root\);/);
  assert.match(versus, /fitBand\(band\); fitPlates\(root\);/);
});
