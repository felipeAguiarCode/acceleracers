// R351: GRAPHICS on the title: the three qualities (LEVE, ALTA, ULTRA), ALTA by default, ← / → or a click, the same
// saved setting as OPTIONS › DISPLAY › GRÁFICOS.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QUALITIES, QUALITY_LABEL, parseQuality } from '../src/render/quality.ts';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('R351: three qualities, ALTA when nothing is saved', () => {
  assert.deepEqual(QUALITIES.map(each => QUALITY_LABEL[each]), ['LEVE', 'ALTA', 'ULTRA']);
  assert.equal(parseQuality(null as unknown as string), 'high');
  assert.equal(parseQuality('nonsense'), 'high');
  assert.match(read('src', 'main.ts'), /let quality: Quality = parseQuality\(getSaved\('rosso-quality', 'high'\)\);/);
});

test('R351: the title builds GRAPHICS in the bottom band, one button per quality, the saved one on', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /<div class="cab-title-credit">\$\{creditHtml\(\)\}<i class="cab-coin" data-r="coin" aria-hidden="true"><\/i><\/div>\n        \$\{graphicsHtml\(\)\}/);
  assert.match(menu, /<span class="cab-graphics-cap"><b>GRAPHICS<\/b><i lang="ja">画質<\/i><kbd class="cab-k">← →<\/kbd><\/span>/);
  assert.match(menu, /QUALITIES\.map\(each => `<button type="button" class="cab-graphics-opt\$\{each === current \? ' on' : ''\}" data-gfx="\$\{each\}" role="radio"/);
  // ← / → on the title step it (↑ / ↓ do nothing), a click on a quality or a chevron too; the error blip while loading.
  assert.match(menu, /if \(screen === 'title'\) \{\n      \/\/ R351: ← \/ → change GRAPHICS; ↑ \/ ↓ do nothing here\.\n      if \(!vertical\) stepGraphics\(step\);\n      return;\n    \}/);
  assert.match(menu, /function chooseGraphics\(next: Quality\): void \{\n    if \(!ready\) \{ host\.playUi\('error'\); return; \}\n    if \(next === host\.quality\.get\(\)\) return;\n    host\.quality\.set\(next\);/);
  assert.match(menu, /for \(const option of qa\('\[data-gfx\]'\)\) option\.addEventListener\('click'/);
  assert.match(menu, /for \(const step of qa\('\[data-gfx-step\]'\)\) step\.addEventListener\('click'/);
  // On the title, ← / → (the arrows, A / D, the D-pad, the stick) reach the menu instead of dropping a coin; any other
  // key or button still drops the coin / starts.
  const main = read('src', 'main.ts');
  assert.match(main, /if \(menu\?\.screen === 'title'\) \{\n\s+const side = edges\.find\(edge => edge === 'left' \|\| edge === 'right'\);\n\s+if \(side\) menu\.handle\(side\);\n\s+else if \(edges\.includes\('anyButton'\)\) menu\.handle\('start'\);/);
  // The same setting as OPTIONS (host.quality → setQuality → rosso-quality).
  assert.match(main, /setSaved\('rosso-quality', next\);/);
  const css = read('src', 'styles', 'cabinet.css');
  assert.match(css, /\.cab-graphics \{\r?\n  position: absolute;\r?\n  right: calc\(var\(--u\) \* 3\.5\);\r?\n  top: calc\(var\(--foot-right\) \+ var\(--u\) \* 1\.2\);/);
  assert.match(css, /\.cab-root \.cab-graphics-opt\.on \{ color: #fff; background: linear-gradient\(180deg, #ff3b3b, #c8101c 60%, #8e0a12\);/);
});
