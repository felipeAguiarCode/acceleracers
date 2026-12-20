// The main menu and Arcade share a selection deck of in-game photos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { GAME_LABEL } from '../src/ui/arcadeMenu';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('each module and arcade game has a short caption and its own local WebP still', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  const modules = ['arcade', 'story', 'license', 'options', 'controls', 'credits', 'garage'];
  const photos = new Set<string>();
  for (const [section, ids] of [['mode', modules], ['game', Object.keys(GAME_LABEL).filter(id => id !== 'heart')]] as const) {
    for (const id of ids) {
      const caption = new RegExp(`\\{ id: '${id}', (?:label: '[^']+', )?text: '([^']+)' \\}`).exec(menu)?.[1] ?? '';
      assert.match(caption, /^.{12,54}\.$/, `${id} has a short caption`);
      const image = readFileSync(resolve(project, 'dist', 'assets', 'ui', 'modes', `${section}-${id}.webp`));
      assert.equal(image.toString('ascii', 8, 12), 'WEBP');
      const still = image.toString('base64');
      assert.ok(!photos.has(still), `${id} has a unique still`);
      photos.add(still);
    }
  }
});

test('the main menu and Arcade use the same photo covers with a wordmark and caption', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /mode: buildSelection, arcade: buildSelection/);
  assert.match(menu, /<span class="cab-selection-photo">\s*<img src="assets\/ui\/modes\/[^>]+>\s*<span class="cab-mode-wordmark"><i class="cab-mode-emblem"[^>]*><\/i>\$\{name\}<\/span>\s*<\/span>\s*\$\{caption\}/);
  assert.match(menu, /Requer o modelo de física completo/);
  assert.match(menu, /if \(slot === 0\) confirm\(\); else move\(slot < 0 \? 'left' : 'right'\);/);
});

test('R308: CHALLENGE is called TIME ATTACK wherever the player sees it; the id stays challenge', () => {
  assert.equal(GAME_LABEL.challenge, 'TIME ATTACK');
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) {
    // The magazine's headline "THE CHALLENGE GOES ON" is an English phrase, not the mode's name.
    const text = read(file).replace(/THE CHALLENGE GOES ON/g, '');
    assert.doesNotMatch(text, /\bCHALLENGE\b|チャレンジ|'Challenge'/, file);
  }
});

test('R298: the race duel is called POINT-TO-POINT wherever the player sees it; its id stays race (saved choices keep working)', () => {
  assert.equal(GAME_LABEL.race, 'POINT-TO-POINT');
  assert.match(read('src', 'main.ts'), /rule === 'race' \? 'ポイント・トゥ・ポイント' : 'アウトラン'/);
  // No old name left in the game's code, styles or page.
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) {
    assert.doesNotMatch(read(file), /RACE BATTLE|Race Battle|race battle|レースバトル/, file);
  }
});

test('R302: the SP duel is called OUTRUN wherever the player sees it, described as other games do; id, rules and SP stay', () => {
  assert.equal(GAME_LABEL.sp, 'OUTRUN');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(read('src', 'main.ts'), /: 'アウトラン',/);
  assert.match(read('src', 'ui', 'battleResult.ts'), /data\.rule === 'sp' \? 'OUTRUN' : 'POINT-TO-POINT'/);
  // The saved choice keeps its id.
  assert.match(menu, /\{ id: 'sp', /);
  // No old name left in the game's code, styles or page (the lowercase history notes say "SP battle").
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) assert.doesNotMatch(read(file), /SP BATTLE|SP Battle|SPバトル/, file);
});
