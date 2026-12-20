// R346: the coin key. 1 on the keyboard (top row or numpad) drops a coin in anywhere, three credits a coin up to the
// box's limit, with the coin falling and an arcade new-credits sound; it types on the license and belongs to the
// remap while a key is being captured; no action can have it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { COIN_KEY, DEFAULT_BINDINGS, createInput, loadBindings } from '../src/input.ts';
import { COIN_NOTICE_SECONDS, coinNoticeText, createCoinSlot, type CoinKeyEvent } from '../src/ui/coinSlot.ts';
import { COIN_CREDITS, MAX_CREDITS, createCreditBox } from '../src/ui/credits.ts';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

function key(code: string, extra: Partial<CoinKeyEvent> = {}) {
  const event = { code, prevented: 0, stopped: 0, ...extra } as CoinKeyEvent & { prevented: number; stopped: number };
  event.preventDefault = () => { event.prevented++; };
  event.stopImmediatePropagation = () => { event.stopped++; };
  return event;
}

function slot(options: { accepts?: () => boolean; counterShown?: boolean; initial?: number } = {}) {
  const credits = createCreditBox(options.initial ?? 0);
  const sounds: string[] = [];
  const coin = createCoinSlot({ credits, accepts: options.accepts ?? (() => true), sound: cue => sounds.push(cue), counterShown: () => options.counterShown ?? false }, null);
  return { credits, sounds, coin };
}

test('R346: 1 on the top row or the numpad is the coin key; nothing else is', () => {
  for (const code of ['Digit1', 'Numpad1']) assert.ok(COIN_KEY.test(code), code);
  for (const code of ['Digit2', 'Numpad2', 'Digit0', 'KeyI', 'Enter', 'F1', 'Digit11']) assert.ok(!COIN_KEY.test(code), code);
});

test('R346/R352: a coin buys one credit (R352; three before), up to the limit; a held key is one coin; a full box sends the coin back', () => {
  assert.equal(COIN_CREDITS, 1);
  assert.equal(MAX_CREDITS, 9);
  const { credits, sounds, coin } = slot();
  const first = key('Digit1');
  assert.equal(coin.handleKey(first), true);
  assert.equal(credits.count, 1);
  assert.deepEqual(sounds, ['credit']);
  // The slot takes the key from every other listener (the title's "any key", the race, the menus).
  assert.equal(first.prevented, 1);
  assert.equal(first.stopped, 1);
  // Held down: the repeats are taken too, but buy nothing.
  const held = key('Digit1', { repeat: true });
  assert.equal(coin.handleKey(held), true);
  assert.equal(held.stopped, 1);
  assert.equal(credits.count, 1);
  assert.equal(coin.handleKey(key('Numpad1')), true);
  assert.equal(credits.count, 2);
  // Nine coins fill the box.
  for (let n = 3; n <= MAX_CREDITS; n++) { coin.handleKey(key('Digit1')); assert.equal(credits.count, n); }
  // At the limit the coin comes back: the error buzz, no credit.
  assert.equal(coin.insert(), 'full');
  assert.equal(credits.count, MAX_CREDITS);
  assert.deepEqual(sounds, [...Array(MAX_CREDITS).fill('credit'), 'error']);
  // Short of the limit, a coin still goes in and the box stops at its limit.
  const partial = slot({ initial: MAX_CREDITS - 1 });
  assert.equal(partial.coin.insert(), 'in');
  assert.equal(partial.credits.count, MAX_CREDITS);
  assert.deepEqual(partial.sounds, ['credit']);
});

test('R346: the key types on the license, belongs to a remap, and other keys pass untouched', () => {
  let typing = true;
  const { credits, sounds, coin } = slot({ accepts: () => !typing });
  const typed = key('Digit1');
  assert.equal(coin.handleKey(typed), false);
  assert.equal(typed.stopped, 0, 'the license gets its 1');
  assert.equal(credits.count, 0);
  typing = false;
  const other = key('Digit2');
  assert.equal(coin.handleKey(other), false);
  assert.equal(other.prevented + other.stopped, 0);
  // A field that takes text keeps the key.
  assert.equal(coin.handleKey(key('Digit1', { target: { tagName: 'INPUT' } as unknown as EventTarget })), false);
  assert.equal(coin.handleKey(key('Digit1')), true);
  assert.equal(credits.count, 1);
  assert.deepEqual(sounds, ['credit']);
});

test('R346: no action can have the coin key: the pause\'s rebind waits past it, CONTROLS refuses it, a saved binding loses it', async () => {
  const controller = createInput({ getGamepads: () => [] });
  const pending = controller.rebind('throttle');
  controller.handleKeyDown({ code: 'Digit1' });
  controller.handleKeyDown({ code: 'Numpad1' });
  assert.equal(controller.capturing, true, 'still waiting for a key');
  controller.handleKeyDown({ code: 'KeyI' });
  assert.equal(await pending, 'KeyI');
  assert.deepEqual(controller.bindings.throttle, ['KeyI']);
  // CONTROLS (R336) gets the key reported and refuses it with a note, as it does the browser's keys.
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /if \(typeof value === 'string' && COIN_KEY\.test\(value\)\) \{ host\.playUi\('error'\); ctlNote\(`\$\{keyLabel\(value\)\} INSERTS COINS · CHOOSE ANOTHER KEY`, 'warn'\);/);
  // A binding saved before R346 with the 1 key loses it; left with nothing, the action falls back to its default.
  const store = new Map<string, string>([['rosso-bindings', JSON.stringify({ throttle: ['Digit1', 'KeyI'], camera: ['Numpad1'] })]]);
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (name: string) => store.get(name) ?? null, setItem: (name: string, value: string) => void store.set(name, value) };
  try {
    const loaded = loadBindings();
    assert.deepEqual(loaded.throttle, ['KeyI']);
    assert.deepEqual(loaded.camera, DEFAULT_BINDINGS.camera);
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});

test('R346: the notice: CREDIT 03 where no counter is on screen, MAX when the box is full', () => {
  assert.equal(coinNoticeText(3, false), 'CREDIT 03');
  assert.equal(coinNoticeText(9, true), 'CREDIT 09 · MAX');
  const css = read('src', 'styles', 'hud.css');
  assert.match(css, new RegExp(`\\.coin-notice\\.show \\{ animation: coin-notice-life ${COIN_NOTICE_SECONDS}s `));
  assert.match(css, /\.coin-notice \{[^}]*position: fixed;[^}]*z-index: 60;[^}]*white-space: nowrap;[^}]*pointer-events: none;/);
  const source = read('src', 'ui', 'coinSlot.ts');
  assert.match(source, /if \(!host\.counterShown\(\)\) showNotice\(count, false\);/);
  assert.match(source, /host\.sound\('error'\);\n      showNotice\(host\.credits\.count, true\);/);
});

test('R346: wired in the game: capture-phase listener after the audio unlock, guards, every coin with the new-credits sound', () => {
  const main = read('src', 'main.ts');
  const unlock = main.indexOf("window.addEventListener('keydown', unlockAudio, true);");
  const slotAt = main.indexOf("window.addEventListener('keydown', event => { coinSlot.handleKey(event); }, true);");
  assert.ok(unlock > 0 && slotAt > unlock, 'the slot listens in the capture phase, after the audio unlock');
  assert.match(main, /accepts: \(\) => !photoMenu\.active && !garageShowroom\.active && !controls\.capturing && !\(mode === 'garage' && menu\?\.screen === 'license' && !garageRoot\.classList\.contains\('hidden'\)\),/);
  assert.match(main, /counterShown: \(\) => \(mode === 'garage' && !garageRoot\.classList\.contains\('hidden'\)\) \|\| results\.open \|\| continueScreen\.open,/);
  assert.match(main, /credits\.onChange\(\(\) => continueScreen\.refreshCredits\(\)\);/);
  // Every coin that buys credits rings the new credits (ENTER on the title, CONTINUE, the result's CONTINUE).
  assert.match(main, /credits\.insert\(\);\n  audio\.playUi\('credit'\);/);
  assert.match(main, /insertCoin: \(\) => \{ credits\.insert\(\); audio\.playUi\('credit'\); \},/);
  assert.match(read('src', 'ui', 'arcadeMenu.ts'), /function insertCoin\(\): void \{\n    credits\.insert\(\);\n    host\.playUi\('credit'\);/);
  assert.match(read('src', 'ui', 'resultScreen.ts'), /credits\.insert\(\);\n      host\.playUi\('credit'\);/);
  // The sound: the recorded coin falling, then the ring (a pip per credit, a run, bells), synthesized as a fallback too.
  const arcade = read('src', 'audio', 'arcade.ts');
  assert.match(arcade, /case 'credit':\n          \/\/ R346[^\n]*\n          coinDrop\(true\);/);
  assert.match(arcade, /if \(credits\) creditsRing\(now \+ COIN\.chimeAt\);/);
  assert.match(arcade, /synthCoin\(now, !credits\); if \(credits\) creditsRing\(now \+ 0\.36\);/);
  assert.match(arcade, /export const CREDITS_RING = \{ pips: COIN_CREDITS, step: 0\.075 \};/);
});
