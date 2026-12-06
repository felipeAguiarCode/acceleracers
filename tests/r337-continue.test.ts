// R337: the arcade CONTINUE? after a lost duel or a TIME UP: GAME OVER, a huge 9 → 0 count, a credit continues (rev,
// same race), no credit drops a coin in first, tension music that speeds up and climbs, GAME OVER → MODE SELECT.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTINUE_TIMING, continueAt, continueCredit, continueHtml, continuePrompt, createContinueScreen, type ContinueHost } from '../src/ui/continueScreen';
import { CONTINUE_FIGURE, continueLayers, continueTempo, continueTranspose } from '../src/audio/continueMusic';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('R337: the timeline: the loss banner, then 9 → 0 one number a second, then GAME OVER, then out', () => {
  assert.deepEqual(continueAt(0).phase, 'banner');
  assert.equal(continueAt(CONTINUE_TIMING.banner - 0.01).phase, 'banner');
  const counts: number[] = [];
  for (let second = 0; second <= 10; second++) {
    const at = continueAt(CONTINUE_TIMING.banner + second + 0.5);
    if (at.phase === 'count') counts.push(at.count);
  }
  assert.deepEqual(counts, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0], 'ten numbers, one a second');
  assert.ok(Math.abs(continueAt(CONTINUE_TIMING.banner + 0.25).fraction - 0.25) < 1e-9, 'the ring drains through each second');
  const end = CONTINUE_TIMING.banner + 10;
  assert.equal(continueAt(end + 0.1).phase, 'gameover');
  assert.equal(continueAt(end + CONTINUE_TIMING.gameOver - 0.05).phase, 'gameover');
  assert.equal(continueAt(end + CONTINUE_TIMING.gameOver + 0.05).phase, 'done');
});

test('R337: the music speeds up, climbs a semitone a number and gains layers; the figure is not a rising chromatic run', () => {
  let tempo = 0, layers = 0;
  for (let count = 9; count >= 1; count--) {
    assert.ok(continueTempo(count) >= tempo, `tempo never drops (${count})`);
    assert.ok(continueLayers(count).length >= layers, `layers never drop (${count})`);
    assert.equal(continueTranspose(count), 9 - count);
    tempo = continueTempo(count);
    layers = continueLayers(count).length;
  }
  assert.equal(continueTempo(9), 120);
  assert.equal(continueTempo(1), 360, 'three times faster on the last number');
  assert.deepEqual(continueLayers(9), ['bass']);
  for (const layer of ['arp', 'hats', 'kick', 'brass', 'alarm', 'riser'] as const) assert.ok(continueLayers(1).includes(layer), layer);
  assert.ok(continueLayers(3).includes('alarm') && !continueLayers(5).includes('alarm'), 'the alarm only on the last numbers');
  assert.deepEqual(continueLayers(0), []);
  // An octave pedal falling to the tritone on the off-beats: never a run of rising semitones.
  const tops = CONTINUE_FIGURE.filter((_, index) => index % 2 === 1);
  assert.deepEqual([...tops], [12, 10, 7, 6]);
  assert.ok(tops.every((note, index) => index === 0 || note < tops[index - 1]), 'the line falls');
  assert.ok(CONTINUE_FIGURE.filter((_, index) => index % 2 === 0).every(note => note === 0), 'pedal on the root');
});

test('R337: the call and the credit line', () => {
  assert.equal(continuePrompt(2, 'ENTER'), 'PRESS ENTER TO CONTINUE');
  assert.equal(continuePrompt(0, 'A'), 'PRESS A TO INSERT A COIN');
  assert.equal(continueCredit(2), 'CREDIT 02');
  assert.equal(continueCredit(0), 'INSERT COIN');
  const html = continueHtml({ kind: 'duel', title: 'YOU LOSE', sub: 'YOUR SP ZERO · VS NAOMI', rival: { id: 'naomi', nick: 'NAOMI', line: '<b>Slow</b> & late' } }, 2, 'ENTER', 'ESC');
  for (const text of ['GAME OVER', 'CONTINUE?', 'コンティニュー', 'ゲームオーバー', 'CREDIT 02', 'PRESS ENTER TO CONTINUE', 'YOUR SP ZERO · VS NAOMI', 'ADIANTAR A CONTAGEM']) assert.ok(html.includes(text), text);
  assert.match(html, /data-r="digit">9</);
  assert.ok(html.includes('&lt;b&gt;Slow&lt;/b&gt; &amp; late'), 'the rival line is escaped');
  const time = continueHtml({ kind: 'timeup', title: 'TIME UP', sub: 'COSTA ROSSA · 4.2 / 12.9 KM', score: 'SCORE 123,456 · BEST 200,000' }, 0, 'A', 'B');
  assert.ok(time.includes('SCORE 123,456') && time.includes('INSERT COIN') && !time.includes('ct-rival'));
});

/** A root that is enough for the screen's logic (no DOM in the tests). */
function fakeRoot() {
  const classes = new Set(['hidden']);
  return {
    dataset: {} as Record<string, string>,
    innerHTML: '',
    classList: { add: (name: string) => classes.add(name), remove: (name: string) => classes.delete(name), contains: (name: string) => classes.has(name) },
    querySelector: () => null,
    addEventListener: () => undefined,
  } as unknown as HTMLElement;
}

function fakeHost(credits: number) {
  const log: string[] = [];
  let count = credits;
  const host: ContinueHost = {
    credits: () => count,
    continueRace: () => { count--; log.push('continue'); },
    insertCoin: () => { count += 3; log.push('coin'); },
    gameOver: () => log.push('gameover'),
    count: number => log.push(`n${number}`),
    sound: cue => log.push(`sound:${cue}`),
    confirmKey: () => 'ENTER',
    backKey: () => 'ESC',
  };
  return { host, log, credits: () => count };
}

const run = (screen: ReturnType<typeof createContinueScreen>, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) screen.update(1 / 60); };

test('R337: left alone the count runs 9 → 0 with its music, then GAME OVER and MODE SELECT, once', () => {
  const { host, log } = fakeHost(2);
  const screen = createContinueScreen(fakeRoot(), host);
  screen.show({ kind: 'timeup', title: 'TIME UP', sub: '' });
  assert.ok(screen.open);
  assert.deepEqual(log, ['sound:hit']);
  run(screen, 16);
  assert.deepEqual(log, ['sound:hit', 'n9', 'n8', 'n7', 'n6', 'n5', 'n4', 'n3', 'n2', 'n1', 'n0', 'sound:gameover', 'gameover']);
  assert.ok(!screen.open);
});

test('R337: with a credit ENTER continues (the credit spent, the resume sting); with none the first press drops a coin in', () => {
  const paid = fakeHost(2);
  const screen = createContinueScreen(fakeRoot(), paid.host);
  screen.show({ kind: 'duel', title: 'YOU LOSE', sub: '' });
  screen.handle('confirm');
  assert.equal(screen.debug().phase, 'banner', 'a press in the first half second is ignored (held keys from the race)');
  run(screen, 0.6);
  screen.handle('confirm');
  assert.equal(screen.debug().phase, 'count', 'a press during the banner jumps to the count');
  run(screen, 2.2);
  assert.equal(screen.debug().count, 7);
  screen.handle('confirm');
  assert.deepEqual(paid.log.slice(-2), ['sound:resume', 'continue']);
  assert.equal(paid.credits(), 1);
  assert.equal(screen.debug().phase, 'continue');
  run(screen, 12);
  assert.ok(!paid.log.includes('gameover'), 'the count stops once continued');

  const broke = fakeHost(0);
  const again = createContinueScreen(fakeRoot(), broke.host);
  again.show({ kind: 'timeup', title: 'TIME UP', sub: '' });
  run(again, 2);
  again.handle('confirm');
  assert.equal(broke.credits(), 3, 'the first press: a coin, three credits');
  assert.ok(!broke.log.includes('continue'));
  again.handle('confirm');
  assert.deepEqual(broke.log.slice(-2), ['sound:resume', 'continue']);
  assert.equal(broke.credits(), 2);
});

test('R337: ESC hurries the count a number at a time and skips the GAME OVER hold', () => {
  const { host, log } = fakeHost(1);
  const screen = createContinueScreen(fakeRoot(), host);
  screen.show({ kind: 'timeup', title: 'TIME UP', sub: '' });
  screen.handle('back');
  assert.equal(screen.debug().count, 9);
  for (let i = 0; i < 10; i++) screen.handle('back');
  assert.ok(log.includes('n0') && log.includes('sound:gameover'));
  screen.handle('back');
  assert.equal(log.at(-1), 'gameover');
  assert.ok(!log.includes('continue'));
});

test('R337: wired in the game: a lost duel and a TIME UP open it, GAME OVER goes to MODE SELECT, the race hides it', () => {
  const main = read('src', 'main.ts');
  assert.match(main, /if \(!finished\) \{\n\s+\/\/ TIME UP \(R337\)[\s\S]{0,200}continueScreen\.show\(\{\n\s+kind: 'timeup',/);
  assert.match(main, /if \(!win\) \{\n\s+\/\/ A lost duel \(R337\)[\s\S]{0,200}continueScreen\.show\(\{\n\s+kind: 'duel',/);
  assert.match(main, /gameOver: \(\) => returnToGarage\('mode'\),/);
  assert.match(main, /continueRace,\n\s+insertCoin: \(\) => \{ credits\.insert\(\); audio\.playUi\('credit'\); \},/); // R346: a coin that buys credits rings the new credits
  assert.match(main, /results\.hide\(\);\n\s+continueScreen\.hide\(\);\n\s+clearBattle\(\);/, 'startRace');
  assert.match(main, /results\.hide\(\);\n\s+continueScreen\.hide\(\);\n\s+closeCover\(\);/, 'returnToGarage');
  assert.match(main, /if \(intro\) \{\n(?:\s+\/\/ R348:[^\n]*\n\s+audio\.cutMenuMusic\(\);\n)?\s+audio\.playUi\('lets-race'\);\n\s+audio\.playRev\(selectedCar\);/, 'CONTINUE starts with the rev');
  const html = read('src', 'index.html');
  assert.match(html, /<link rel="stylesheet" href="\.\/styles\/continue\.css">/);
  assert.match(html, /<div id="continue-screen" class="ct-root hidden"/);
  const audio = read('src', 'audio.ts');
  assert.match(audio, /createContinueMusic\(kit, mixer\.jingles,/);
  const css = read('src', 'styles', 'continue.css');
  for (const selector of ['.ct-digit', '.ct-ask b', '.ct-over b', '.ct-credit em', '.ct-credit span', '.ct-tag b', '.ct-rival p b', '.ct-score', '.ct-keys']) {
    // The selector's own rule (at the start of a line), not a shared list that only ends with it.
    assert.ok(css.includes(`
${selector} {`), selector);
    const rule = css.slice(css.indexOf(`
${selector} {`));
    assert.match(rule.slice(0, rule.indexOf('}')), /white-space: nowrap/, `${selector} on one line`);
  }
  assert.match(css, /\.ct-slam b, \.ct-final b \{[^}]*white-space: nowrap/);
  assert.match(css, /z-index: 44;/, 'under the LET\'S RACE shutter');
});
