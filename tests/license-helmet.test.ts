// R280: the helmet on the driver license card is the owner's sprite (white with pink stripes), not a drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('the license card portrait shows the helmet sprite', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  const file = /LICENSE_HELMET_FILE = '([^']+)'/.exec(menu)?.[1];
  assert.equal(file, 'assets/ui/license-helmet.webp');
  assert.match(menu, /const PORTRAIT = `<img src="\$\{LICENSE_HELMET_FILE\}"/);
  assert.match(menu, /<span class="cab-player-face">\$\{PORTRAIT\}<\/span>/);
  assert.doesNotMatch(menu, /cab-helmet|cab-face-bg/, 'the old SVG helmet is gone');
  const css = read('src', 'styles', 'cabinet.css');
  assert.match(css, /\.cab-player-face img \{[^}]*object-fit: contain/);
});

test('the sprite is shipped light, its original kept, and credited as project art', () => {
  const webp = resolve(project, 'dist', 'assets', 'ui', 'license-helmet.webp');
  assert.ok(existsSync(webp));
  assert.ok(statSync(webp).size < 60_000, 'a light WebP');
  assert.ok(existsSync(resolve(project, 'source-assets', 'ui', 'license-helmet.png')));
  assert.match(read('docs', 'credits.md'), /capacete[^\n]*arte própria do projeto[^\n]*license-helmet/);
  assert.match(read('dist', 'assets', 'CREDITS.txt'), /License card helmet[^\n]*the project's own artwork/);
});
