import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function balance(game) {
  await withStorage(game, { 'rosso-driver-name': 'BALANCE', 'rosso-game-type': 'race',
    'rosso-point-to-point-circuit': 'wangan-west' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);

  async function selectBoost(enable) {
    await game.debug('menus', 'options');
    await game.sleep(700);
    await game.press('Enter', 700);
    const value = "Array.from(document.querySelectorAll('#garage [data-row]')).find(row => row.textContent.includes('CATCH-UP BOOST')).querySelector('[data-opt]').textContent";
    assert.equal(await game.evaluate(value), enable ? 'OFF' : 'ON');
    await game.press('ArrowDown', 120);
    await game.press('ArrowDown', 120);
    await game.press(enable ? 'ArrowRight' : 'ArrowLeft', 150);
    assert.equal(await game.evaluate(value), enable ? 'ON' : 'OFF');
    assert.equal(await game.evaluate("localStorage.getItem('rosso-battle-boost')"), String(enable));
  }

  async function duel(policy) {
    await game.debug('battle', { rival: 'blue-chip', car: 'toyota-soarer', rule: 'race', course: 'free' });
    for (let attempt = 0; attempt < 220; attempt++) {
      const state = await game.getState();
      if (state.loading) await game.debug('skipLoading');
      if (state.mode === 'arrival') await game.debug('battleSkipArrival');
      if (state.mode === 'versus') await game.debug('battleSkipVersus');
      if (state.mode === 'race') break;
      await game.sleep(150);
    }
    assert.equal((await game.debug('circuit')).id, 'wangan-west');
    assert.equal((await game.debug('battleState')).phase, 'duel');
    const input = { throttle: 0.7, brake: 0, steer: 0, handbrake: false };
    await game.evaluate(`window.__rossoDebug.teleport(740, 160, 4); window.__rossoDebug.setGap(250); window.__rossoDebug.drive(${JSON.stringify(input)}, ${JSON.stringify(input)});`);
    let maxAccel = 1;
    let maxTop = 1;
    for (let sample = 0; sample < 24; sample++) {
      const state = await game.debug('battleState');
      assert.equal(state.band.policy, policy);
      assert.equal(state.player.perf.grip, 1);
      assert.equal(state.rival.perf.accel, 1);
      assert.equal(state.rival.perf.top, 1);
      maxAccel = Math.max(maxAccel, state.player.perf.accel);
      maxTop = Math.max(maxTop, state.player.perf.top);
      if (policy === 'battle' && maxAccel > 1.015) break;
      await game.sleep(450);
    }
    assert.ok(policy === 'battle' ? maxAccel > 1.015 && maxAccel <= 1.25 : maxAccel === 1, `${policy}: ${maxAccel}`);
    assert.ok(policy === 'battle' ? maxTop > 1 && maxTop <= 1.03 : maxTop === 1, `${policy}: ${maxTop}`);
    if (policy === 'battle') {
      const { total } = await game.debug('circuit');
      await game.evaluate(`window.__rossoDebug.teleport(${total - 360}, 315, 6); window.__rossoDebug.setGap(-240)`);
      await game.sleep(350);
      const locked = await game.debug('battleState');
      assert.equal(locked.band.finalScale, 0);
      assert.equal(locked.rival.perf.accel, 1);
      assert.equal(locked.rival.perf.top, 1);
      assert.equal(locked.player.perf.accel, 1);
      await game.shot('final-lock', { png: true });
    }
    console.log(`${policy}: player acceleration ${maxAccel.toFixed(3)}, top speed ${maxTop.toFixed(3)}`);
    await game.debug('drive', null, null);
  }

  await duel('battle');
  await selectBoost(false);
  await duel('off');
}
