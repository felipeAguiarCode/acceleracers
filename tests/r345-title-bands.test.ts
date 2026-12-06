// R345: the title's bands are cut in irregular shapes, as the arcade racer titles of the 2000s cut theirs: the top
// band's lower edge in steps and slants (deep at the left, shallow over the logo, a step down at the right), the bottom
// band's top edge low at the left (the series mark), a raised tab in the middle (the credit) and a lower step at the
// right. The cabinet badge (ROSSO COAST) is gone from the bottom band.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const menu = read('src', 'ui', 'arcadeMenu.ts');
const css = read('src', 'styles', 'cabinet.css').replace(/\r\n/g, '\n');
const build = menu.slice(menu.indexOf('  function buildTitle(): string {'), menu.indexOf('  /** R341: the title\'s print is up'));
const titleCss = css.slice(css.indexOf('/* ---------- title (no frame) ----------'), css.indexOf('/* ---------- pause: over the frozen race ---------- */'));

/** The polygon() of a rule's clip-path, as its list of points. */
function polygon(selector: string): string[] {
  const at = titleCss.indexOf(`${selector} {\n`);
  assert.ok(at >= 0, `${selector} found`);
  const rule = titleCss.slice(at, titleCss.indexOf('\n}', at));
  const match = /clip-path: polygon\((.*)\);/.exec(rule);
  assert.ok(match, `${selector} is clipped to a polygon`);
  return match[1].split(/,\s*(?![^()]*\))/).map(point => point.trim());
}

test('R345: the cabinet badge is gone from the title: no ROSSO COAST in the bottom band, no badge rule', () => {
  assert.ok(build.length > 200, 'buildTitle found');
  assert.doesNotMatch(build, /cab-maker|TITLE_MAKER|ROSSO COAST/);
  assert.doesNotMatch(menu, /TITLE_MAKER/);
  // The badge's rule was a bare `.cab-maker`, which reached the MAKER SELECT cards too (they carry that class).
  assert.doesNotMatch(css, /^\.cab-maker \{/m);
  // The bottom band keeps the series mark, the credit with its coin and the legal line, in that order.
  const order = ['cab-title-foot', 'cab-series', 'cab-title-credit', 'cab-coin', 'cab-legal'];
  let at = 0;
  for (const name of order) {
    const next = build.indexOf(`class="${name}`, at);
    assert.ok(next > at, `${name} after the previous piece`);
    at = next;
  }
});

test('R345: the top band\'s lower edge steps and slants: deep at the left, shallow in the middle, a step at the right', () => {
  assert.match(titleCss, /--top-deep: calc\(var\(--u\) \* 9\.2\);\n  --top-mid: calc\(var\(--u\) \* 6\.4\);\n  --top-right: calc\(var\(--u\) \* 7\.8\);/);
  const body = polygon('.cab-title-top::before');
  assert.deepEqual(body.slice(0, 2), ['0 0', '100% 0']);
  // Every point under the top edge sits at one of the three depths: a staircase with slanted risers, not a straight line.
  const depths = body.slice(2).map(point => point.split(' ').slice(-1)[0]);
  assert.deepEqual([...new Set(depths)], ['var(--top-right)', 'var(--top-mid)', 'var(--top-deep)']);
  assert.ok(body.some(point => /calc\(70% \+ var\(--u\) \* 1\.4\)/.test(point)) && body.some(point => /calc\(31% \+ var\(--u\) \* 2\.8\)/.test(point)), 'slanted risers');
  // The warm light line under the edge follows the same outline, a little deeper; the band's shadow follows it too.
  const line = polygon('.cab-title-top::after');
  assert.equal(line.length, body.length);
  for (const point of line.slice(2)) assert.match(point, /\+ var\(--top-line\)\)$/);
  assert.match(titleCss, /\.cab-title-top \{[^}]*filter: drop-shadow\(/);
  assert.match(titleCss, /\.cab-title-top > \* \{ position: relative; z-index: 2; \}/);
});

test('R345: the bottom band\'s top edge: low step at the left for the series mark, a raised tab in the middle for the credit', () => {
  assert.match(titleCss, /--foot-low: calc\(var\(--u\) \* 6\.4\);\n  --foot-step: calc\(var\(--u\) \* 4\.8\);\n  --foot-right: calc\(var\(--u\) \* 3\.4\);/);
  const body = polygon('.cab-title-foot::before');
  assert.equal(body[0], '0 100%');
  assert.equal(body[body.length - 1], '100% 100%');
  const tops = body.slice(1, -1).map(point => point.split(' ').slice(-1)[0]);
  // Low at the left, a middle step, the raised tab at the band's top, a lower step at the right.
  assert.deepEqual(tops, ['var(--foot-low)', 'var(--foot-low)', 'var(--foot-step)', 'var(--foot-step)', '0', '0', 'var(--foot-right)', 'var(--foot-right)']);
  assert.deepEqual(polygon('.cab-title-foot::after'), body, 'the chrome bevel follows the same outline');
  assert.match(titleCss, /\.cab-title-foot::after \{\n  inset: calc\(var\(--foot-bevel\) \* -1\) 0 0;/);
  // The band is one unit taller than its variable (the tab rises over it); PRESS START stays clear of it.
  assert.match(titleCss, /\.cab-title-foot \{[^}]*height: calc\(var\(--title-foot\) \+ var\(--u\)\);/);
  // The series mark sits in the low left step, under its edge; the credit and its coin are centred in the tab.
  assert.match(titleCss, /\.cab-series \{[^}]*top: calc\(var\(--u\) \* 7\.6\);/);
  assert.match(titleCss, /\.cab-title-credit \{ position: absolute; left: 50%; top: calc\(var\(--u\) \* 2\.1\); translate: -50% 0; white-space: nowrap; \}/);
  assert.match(titleCss, /\.cab-coin \{[^}]*left: 50%;[^}]*margin-left: calc\(var\(--u\) \* -1\.7\);/);
});
