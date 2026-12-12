import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

// The original ringing phone on the Point-to-Point roll-in. Seed 2 gives Nana a three-bubble conversation.
export default async function rollingIntro(game) {
  await withStorage(game, { 'rosso-rival': 'nana-f', 'rosso-track-lighting': 'night', 'rosso-driver-name': 'ROSSO' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('studioSetup', 2, 'manual', 0, 'high');
  await game.debug('race', { game: 'race', circuit: 'c1-inner', car: 'toyota-supra', course: 'free' });
  const ring = await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.speed > 0, 60000);
  assert.ok(await game.evaluate("!!document.querySelector('.rc-rolling .sms.ringing')"));
  const lines = (await game.debug('battleState')).talk.intro;
  assert.equal(lines.length, 3);
  await game.press('Escape', 100);
  const paused = await game.getState();
  assert.equal(paused.mode, 'paused');
  assert.equal(await game.evaluate("getComputedStyle(document.querySelector('.rc-rolling')).visibility"), 'hidden');
  await game.sleep(350);
  assert.equal((await game.getState()).startTime, paused.startTime);
  await game.press('Escape', 100);

  const stack = '.rc-rolling .sms-stack';
  async function waitForBubbles(selector, count) {
    const deadline = Date.now() + 25000;
    while (await game.evaluate(`document.querySelectorAll('${stack} ${selector}').length`) !== count) {
      if (Date.now() > deadline) throw new Error(`Did not see ${count} ${selector}`);
      await game.sleep(45);
    }
  }
  await waitForBubbles('.sms-typing', 1);
  await game.shot('digitando', { png: true });
  await waitForBubbles('.sms-text', lines.length);
  assert.deepEqual(await game.evaluate(`Array.from(document.querySelectorAll('${stack} .sms-text'), p => p.textContent)`), lines);
  await game.sleep(550);
  await game.shot('conversa', { png: true });
  const moving = await game.getState();
  assert.ok(moving.mode === 'countdown' && moving.distance > ring.distance);
  assert.equal((await game.debug('battleState')).battle, null);
  const countdown = await game.waitFor(s => s.mode === 'countdown' && s.startLight === 3);
  assert.equal(countdown.speed, 120);
  assert.equal(await game.evaluate("document.querySelector('.rc-slot').childElementCount"), 0);
  await game.waitFor(s => s.mode === 'race' && s.battle?.phase === 'duel');

  await game.debug('restart');
  await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.startTime > 1);
  await game.press('Enter', 100);
  const skipped = await game.getState();
  assert.equal(skipped.startLight, 3);
  assert.equal(await game.evaluate("!!document.querySelector('.rc-rolling')"), false);
  await game.waitFor(s => s.mode === 'race');
  console.log('Ringing, typing, three messages, pause/resume, countdown, restart and skip passed.');
}
