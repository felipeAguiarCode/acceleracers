// R285 ("o nome da capa da revista aparece cortado"): the magazine names stay whole on the goal-photo cover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MAST_FILL, US_MAST_SIZE, fitSize } from '../src/ui/coverShot';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const css = read('src', 'styles', 'cover-sfx.css');
const rule = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, selector);
  return css.slice(start, css.indexOf('}', start));
};

test('fitSize keeps a masthead that fits and shrinks one that would run off the cover', () => {
  assert.equal(fitSize(11.2, 433, 451), 11.2, 'Saira at 1280x720: 96% of the header');
  assert.equal(fitSize(11.2, 0, 451), 11.2, 'not laid out yet');
  assert.equal(fitSize(11.2, 433, 0), 11.2, 'no box');
  // The old 15cqh masthead measured 580 px in a 451 px header ("ANGLE" cut).
  const size = fitSize(15, 580, 451);
  assert.ok(size < 15 && 580 * size / 15 <= 451 * MAST_FILL + 0.01, `${size}cqh fits`);
  assert.ok(MAST_FILL < 1 && MAST_FILL >= 0.9, 'room for the italic overhang and the shadow');
});

test('the STREET ANGLE masthead is one line, sized to fit and refitted by the cover', () => {
  const mast = rule('.mc-us-mast');
  assert.match(mast, /white-space: nowrap/);
  assert.match(mast, /align-self: flex-start/, 'its width is its text, so it can be measured');
  assert.match(mast, new RegExp(`font: italic 900 ${US_MAST_SIZE}cqh/`), 'CSS default = US_MAST_SIZE');
  assert.ok(US_MAST_SIZE <= 11.4, 'about 6.4 em of text in a header 93% of a 4:5 cover wide');
  const src = read('src', 'ui', 'coverShot.ts');
  assert.match(src, /<span class="mc-us-mast" data-fit="\$\{US_MAST_SIZE\}">STREET<b>ANGLE<\/b><\/span>/);
  assert.match(src, /fitMastheads\(root\);\n\s*void document\.fonts\?\.ready\.then\(\(\) => \{ if \(open\) fitMastheads\(root\); \}\);/);
});

test('the touge monthly footer keeps its numbers on one line and its barcode on the cover', () => {
  assert.match(rule('.mc-jp-foot b'), /white-space: nowrap/);
  assert.match(rule('.mc-jp-foot .mc-dvd'), /white-space: nowrap/);
  const barcode = rule('.mc-jp-foot .mc-barcode');
  assert.match(barcode, /flex: 0 1 auto/);
  assert.match(barcode, /overflow: hidden/);
  assert.match(rule('.mc-barcode i'), /flex: none/, 'bars keep their widths; the extra ones are hidden');
});
