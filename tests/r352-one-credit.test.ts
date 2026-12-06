// R352: one coin is one credit now (it was three since R177): nine coins fill the box, and the rate reads
// "1 COIN · 1 CREDIT" wherever the cabinet prints it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { COIN_CREDITS, MAX_CREDITS, coinRate, createCreditBox } from '../src/ui/credits.ts';
import { CREDITS_RING } from '../src/audio/arcade.ts';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('R352: a coin adds one credit; a race spends one; nine coins fill the box', () => {
  assert.equal(COIN_CREDITS, 1);
  const box = createCreditBox();
  assert.equal(box.insert(), 1);
  assert.ok(box.spend());
  assert.equal(box.count, 0);
  assert.ok(!box.spend(), 'one race per coin');
  for (let coins = 1; coins <= 12; coins++) assert.equal(box.insert(), Math.min(MAX_CREDITS, coins));
  // The new-credits ring keeps one pip per credit bought: one.
  assert.equal(CREDITS_RING.pips, 1);
});

test('R352: the rate in the singular on the title, the setup without credits and the result without credits', () => {
  assert.equal(coinRate(), '1 COIN · 1 CREDIT');
  assert.equal(coinRate(' = '), '1 COIN = 1 CREDIT');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /<span class="cab-coin-rate">\$\{coinRate\(\)\}<\/span>/);
  assert.match(menu, /`\$\{CIRCUIT\.name\} · \$\{creditLabel\(credits\.count\)\}` : coinRate\(\)\);/);
  assert.match(read('src', 'ui', 'resultScreen.ts'), /`INSERT COIN · \$\{coinRate\(' = '\)\}`/);
  for (const file of [['ui', 'arcadeMenu.ts'], ['ui', 'resultScreen.ts']]) assert.doesNotMatch(read('src', ...file), /3 CREDITS|COIN_CREDITS\} CREDITS/);
});
