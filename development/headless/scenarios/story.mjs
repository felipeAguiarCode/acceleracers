import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function story(game) {
  await withStorage(game, { 'rosso-driver-name': 'HISTORIA', 'rosso-story-v1-HISTORIA': '0' });
  await game.waitFor(s => s.assetsReady && !s.mobileWarning, 90000);
  await game.debug('panel', false);
  const go = async (key, target) => {
    await game.tap(key);
    const end = Date.now() + 15000;
    while (await game.screen() !== target && Date.now() < end) await game.sleep(80);
    assert.equal(await game.screen(), target);
    await game.sleep(400);
  };
  await game.press('Digit1', 600);
  await go('Enter', 'mode');
  await game.press('ArrowRight', 350);
  await go('Enter', 'story');
  await game.shot('episodios');
  await game.press('ArrowRight', 300);
  await game.press('Enter', 250);
  assert.equal(await game.screen(), 'story');
  assert.match(await game.evaluate("document.querySelector('[data-r=episodeStatus]').textContent"), /BLOQUEADO/);
  await game.press('ArrowLeft', 300);
  await go('Enter', 'maker');
  await go('Enter', 'car');
  await go('Enter', 'setup');
  await game.press('ArrowDown', 180);
  await game.tap('Enter');
  await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.startTime > 0, 90000);
  const battle = await game.debug('battleState');
  assert.match(battle.talk.intro[0], /caldo/);
  await game.waitFor(s => s.mode === 'race', 90000);
  await game.sleep(1300);
  await game.shot('navegacao');
  const hud = await game.evaluate(`(() => {
    const phone = document.querySelector('.rh-map').getBoundingClientRect();
    const box = document.querySelector('.rh-gearbox').getBoundingClientRect();
    return { above: phone.height > phone.width && phone.bottom <= box.top, corner: getComputedStyle(document.querySelector('.rh-corner')).display };
  })()`);
  assert.deepEqual(hud, { above: true, corner: 'none' });
  await game.evaluate("window.__rossoDebug.teleport(3100, 110); window.__rossoDebug.setGap(5)");
  const radioDeadline = Date.now() + 8000;
  let radio;
  while (!(radio = (await game.debug('battleState')).talk.showing.taunt) && Date.now() < radioDeadline) await game.sleep(80);
  assert.match(radio, /janela acesa/);
  await game.debug('battleEnd', 0, 'goal');
  await game.waitFor(s => s.mode === 'result', 30000);
  assert.equal(await game.evaluate("localStorage.getItem('rosso-story-v1-HISTORIA')"), '1');
  const sheetDeadline = Date.now() + 25000;
  while (!await game.evaluate("!!document.querySelector('.br-actions')") && Date.now() < sheetDeadline) {
    if (await game.evaluate("!!document.querySelector('#cover-overlay:not(.hidden)')")) await game.tap('Enter');
    await game.sleep(300);
  }
  assert.match(await game.evaluate("document.querySelector('.br-actions .selected')?.textContent ?? ''"), /EPISÓDIOS/);
  await go('Enter', 'story');
  assert.match(await game.evaluate("document.querySelector('[data-r=episodeTitle]').textContent"), /Oito e seis/);
  await game.press('ArrowLeft', 250);
  assert.match(await game.evaluate("document.querySelector('[data-r=episodeStatus]').textContent"), /REJOGAR/);
}
