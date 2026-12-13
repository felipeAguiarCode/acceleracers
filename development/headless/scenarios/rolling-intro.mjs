import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

// The original ringing phone on the Point-to-Point roll-in. Seed 2 gives Nana a three-bubble conversation.
export default async function rollingIntro(game, { circuit = 'c1-inner', course = 'free' } = {}) {
  await withStorage(game, { 'rosso-rival': 'nana-f', 'rosso-track-lighting': 'night', 'rosso-driver-name': 'ROSSO' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('studioSetup', 2, 'manual', 0, 'high');
  await game.debug('race', { game: 'race', circuit, car: 'toyota-supra', course });
  const ring = await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.speed > 0, 60000);
  assert.equal(ring.speed, 180);
  assert.ok(await game.evaluate("!!document.querySelector('.rc-rolling .sms.ringing')"));
  const portrait = ".rc-rolling .rc-speaker[data-face='nana-f'] img";
  await game.sleep(250);
  assert.ok(await game.evaluate(`document.querySelector("${portrait}")?.naturalWidth > 0`));
  assert.match(await game.evaluate("document.querySelector('.rc-intro-name').textContent"), /Nana F\..*Honda NSX/i);
  await game.shot('telefone', { png: true });
  const { intro: lines, arrivalEnd } = (await game.debug('battleState')).talk;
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
  assert.ok(await game.evaluate(`(() => {
    const face = document.querySelector("${portrait}").getBoundingClientRect();
    const bubble = document.querySelector('${stack} .sms-card:last-child').getBoundingClientRect();
    return face.width > 0 && face.left >= 0 && face.right <= bubble.left && bubble.right <= innerWidth;
  })()`));
  await game.shot('conversa', { png: true });
  const moving = await game.getState();
  assert.ok(moving.mode === 'countdown' && moving.distance > ring.distance);
  assert.equal((await game.debug('battleState')).battle, null);
  await game.waitFor(s => s.startTime >= arrivalEnd - 1);
  await game.shot('ultrapassagem', { png: true });
  const countdown = await game.waitFor(s => s.mode === 'countdown' && s.startLight === 3);
  assert.equal(countdown.speed, 180);
  assert.equal(await game.evaluate("document.querySelector('.rc-slot').childElementCount"), 0);
  await game.waitFor(s => s.mode === 'race' && s.battle?.phase === 'duel');

  const handset = await game.evaluate(`(() => {
    const map = document.querySelector('.rh-map').getBoundingClientRect();
    const gearbox = document.querySelector('.rh-gearbox').getBoundingClientRect();
    return { aspect: map.height / map.width, gap: gearbox.top - map.bottom };
  })()`);
  assert.ok(handset.aspect > 1.9 && handset.aspect < 2 && handset.gap >= 10);
  await game.sleep(900);
  await game.shot('gps', { png: true });

  await game.debug('restart');
  await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.startTime > 1);
  await game.press('Enter', 100);
  const skipped = await game.getState();
  assert.ok(skipped.startTime < 3 && skipped.mode === 'countdown');
  assert.equal(await game.evaluate("!!document.querySelector('.rc-rolling')"), true);
  await game.waitFor(s => s.mode === 'race');
  console.log('Ringing, typing, three messages, pause/resume, countdown, restart and mandatory intro passed.');
}
