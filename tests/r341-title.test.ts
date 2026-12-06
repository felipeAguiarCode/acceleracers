// R341: the title framed as the arcade racers of the 2000s framed theirs (a dark band with a grid on top, an amber print
// under a fine grid, the big logo with its Japanese line, a light band at the bottom with the cabinet's own badge and
// the series mark), over a print of the game itself: two cars drifting through a bend, seen from ahead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const menu = read('src', 'ui', 'arcadeMenu.ts');
const css = read('src', 'styles', 'cabinet.css');
const build = menu.slice(menu.indexOf('  function buildTitle(): string {'), menu.indexOf('  /** R341: the title\'s print is up'));
const titleCss = css.slice(css.indexOf('/* ---------- title (no frame) ----------'), css.indexOf('/* ---------- pause: over the frozen race ---------- */'));

/** Width and height of a WebP (lossy VP8, lossless VP8L or extended VP8X). */
function webpSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  assert.equal(data.toString('ascii', 0, 4), 'RIFF');
  assert.equal(data.toString('ascii', 8, 12), 'WEBP');
  const chunk = data.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') { const bits = data.readUInt32LE(21); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }; }
  if (chunk === 'VP8X') return { width: data.readUIntLE(24, 3) + 1, height: data.readUIntLE(27, 3) + 1 };
  throw new Error(`unknown WebP chunk ${chunk}`);
}

test('R341: the title is built in bands: top (HI-SCORE, coin rate), logo with its Japanese line, PRESS START, bottom (series, credit, legal; the badge left in R345)', () => {
  assert.ok(build.length > 200, 'buildTitle found');
  const order = ['cab-title-photo', 'cab-title-shade', 'cab-title-top', 'cab-hiscore', 'cab-coin-rate', 'cab-logo', 'cab-title-jp', 'cab-title-start', 'cab-press', 'cab-loadbar', 'cab-title-foot', 'cab-series', 'cab-title-credit', 'cab-legal'];
  let at = 0;
  for (const name of order) {
    const next = build.indexOf(`class="${name}`, at);
    assert.ok(next > at, `${name} after the previous piece`);
    at = next;
  }
  assert.match(build, /<img src="\$\{TITLE_PHOTO\}" alt="" decoding="async" draggable="false">/);
  assert.match(build, /<p class="cab-title-jp" lang="ja">\$\{GAME_TITLE_JP\}<\/p>/);
  assert.match(menu, /export const GAME_TITLE_JP = 'ミッドナイト・マイアミ・ドリフト';/);
  assert.match(menu, /export const TITLE_SERIES = \{ label: 'SERIES', number: '#1' \};/);
  // The behaviour stays: the press button confirms, the coin drops in the slot, the credit is the cabinet's.
  assert.match(build, /<button class="cab-press\$\{ready \? '' : ' wait'\}" data-r="press" data-confirm="1">\$\{pressText\(\)\}<\/button>/);
  assert.match(build, /<div class="cab-title-credit">\$\{creditHtml\(\)\}<i class="cab-coin" data-r="coin" aria-hidden="true"><\/i><\/div>/);
  assert.match(menu, /if \(!credits\.count\) \{ insertCoin\(\); return; \}/);
  assert.match(menu, /decide\('\.cab-press', \(\) => goTo\(localStorage\.getItem\(DRIVER_NAME_KEY\) \? 'mode' : 'license'\)\);/);
  // The blue rays turning behind the logo are gone with the night road.
  assert.doesNotMatch(build, /cab-title-rays/);
  assert.doesNotMatch(css, /cab-title-rays|@keyframes cab-rays/);
});

test('R341: original marks only: no maker, game or series name of the reference on the title', () => {
  for (const text of [build, titleCss]) assert.doesNotMatch(text, /namco|bandai|wangan|maximum tune|湾岸|マキシマム/i);
  assert.doesNotMatch(menu, /TITLE_MAKER = '[^']*(namco|wangan)/i);
});

test('R341: the look: grid on the top band, the print in amber under a fine grid and a warm vignette, a light band with a chrome edge', () => {
  assert.match(titleCss, /\.cab-root\[data-screen='title'\] \{ background: #000; --title-top: calc\(var\(--u\) \* 8\); --title-foot: calc\(var\(--u\) \* 11\.5\); \}/);
  // The print: cover, framed so both cars stay whole in 4:3, tinted, slowly pushing in; an amber wash multiplied over it.
  assert.match(titleCss, /object-fit: cover;\r?\n  object-position: 66% 62%;\r?\n  filter: sepia\(\.4\) saturate\(1\.4\) contrast\(1\.12\) brightness\(1\.05\);/);
  assert.match(titleCss, /cab-title-push 26s ease-in-out infinite alternate/);
  assert.match(titleCss, /\.cab-title-photo::after \{[\s\S]*?mix-blend-mode: multiply;/);
  // The fine grid (3.2u) and the vignette on the shade; the top band's own grid (1.6u) and its chrome and amber edge.
  assert.match(titleCss, /linear-gradient\(rgba\(44, 16, 0, \.26\) 1px, transparent 1px\) 0 0 \/ calc\(var\(--u\) \* 3\.2\) calc\(var\(--u\) \* 3\.2\)/);
  assert.match(titleCss, /radial-gradient\(ellipse 82% 78% at 58% 52%, transparent 50%, rgba\(46, 14, 0, \.5\) 100%\)/);
  assert.match(titleCss, /\.cab-title-top \{[\s\S]*?linear-gradient\(rgba\(255, 150, 40, \.16\) 1px, transparent 1px\) 0 0 \/ calc\(var\(--u\) \* 1\.6\)/);
  assert.match(titleCss, /\.cab-title-top::after \{\r?\n  inset[\s\S]*?rgba\(255, 214, 140, 1\)[\s\S]*?#f3f1ec/);
  assert.match(titleCss, /\.cab-title-foot \{[\s\S]*?linear-gradient\(180deg, #f6f4f0, #dcd8d1 58%, #c9c4bb\)/);
  // The Japanese line: black, outlined in white, on one line (R345 took the red badge away).
  assert.match(titleCss, /\.cab-title-jp \{[\s\S]*?white-space: nowrap;\r?\n  color: #111;/);
  // The credit stays dark (empty: red) on the silver, over the cabinet face of R319 that the menus' sheet gives every credit.
  assert.match(titleCss, /\.cab-root \.cab-title-credit \.cab-credit \{ font-size: calc\(var\(--u\) \* 2\.8\); color: #24221f;/);
  assert.match(titleCss, /\.cab-root \.cab-title-credit \.cab-credit\.empty \{ color: #c8101c;/);
  for (const name of ['.cab-hiscore', '.cab-coin-rate', '.cab-series']) assert.match(titleCss, new RegExp(`\\${name} \\{[^}]*white-space: nowrap`), `${name} on one line`);
});

test('R341: the print is the game\'s own, 1920 × 1080, made by a headless scenario that can run again', () => {
  assert.match(menu, /export const TITLE_PHOTO = 'assets\/ui\/title-drift\.webp';/);
  const file = resolve(project, 'dist', 'assets', 'ui', 'title-drift.webp');
  assert.ok(existsSync(file), 'dist/assets/ui/title-drift.webp');
  assert.deepEqual(webpSize(file), { width: 1920, height: 1080 });
  const scenario = read('development', 'headless', 'scenarios', 'title-shot.mjs');
  assert.match(scenario, /const target = join\(project, 'dist', 'assets', 'ui', 'title-drift\.webp'\);/);
  assert.match(scenario, /extra: \{ 'rosso-quality': 'ultra' \}/);
  assert.match(scenario, /road: true/);
  assert.match(scenario, /body > \*:not\(#viewport\) \{ visibility: hidden !important; opacity: 0 !important; \}/);
  // The lens on the road's heading (a drifting body would swing it), a debug-only option.
  assert.match(read('src', 'renderer.ts'), /const frameYaw = debugCamera\.road \? pose\.heading : yaw;/);
  // The 2D backdrop stops once the print covers it.
  assert.match(menu, /if \(screen === 'title' && !ready && !titlePhotoShown\(\)\) drawScene\(/);
});
