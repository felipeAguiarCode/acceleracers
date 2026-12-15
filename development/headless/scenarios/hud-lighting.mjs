// Exercise the pause HUD through its real controls, then drive through track lights at night.
import assert from 'node:assert/strict';

export default async function hudLighting(game) {
  async function race(gameType, circuit) {
    await game.waitFor(s => s.assetsReady, 90000);
    await game.debug('race', { game: gameType, circuit, course: 'free' });
    await game.debug('skipLoading');
    if (gameType === 'laps') {
      await game.waitFor(s => s.mode === 'arrival', 90000);
      await game.debug('battleSkipArrival');
      await game.waitFor(s => s.mode === 'versus', 90000);
      await game.debug('battleSkipVersus');
    }
    const s = await game.waitFor(s => !s.loading && ['countdown','race'].includes(s.mode), 90000);
    if (s.mode === 'countdown') await game.debug('auditStart');
    await game.waitFor(s => s.mode === 'race', 90000);
    await game.debug('panel', false);
  }
  const click = async (selector, text) => {
    const ok = await game.evaluate(`(() => { const button = [...document.querySelectorAll(${JSON.stringify(selector)})].find(b => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!button) return false; button.click(); return true; })()`);
    assert.ok(ok, 'Missing control ' + text);
    await game.sleep(130);
  };
  const display = selector => game.evaluate('getComputedStyle(document.querySelector(' + JSON.stringify(selector) + ')).display');
  const set = async (label, value) => {
    if (await game.evaluate('!!document.querySelector(".pz-root[data-page=hud]")')) {
      await click('.pz-hud-row', label);
      await game.press(value === 'ON' ? 'ArrowRight' : 'ArrowLeft');
      return;
    }
    await click('.pz-card', label); await click('.pz-choice', value); await game.press('Escape');
  };
  await race('challenge', 'coast');
  await game.press('Escape');
  await game.waitFor(s => s.mode === 'paused');
  await click('.pz-button', 'HUD');
  await game.shot('pause-hud');
  const hudValue = label => game.evaluate(
    `[...document.querySelectorAll('.pz-hud-row')].find(card => card.querySelector('span').textContent === ${JSON.stringify(label)})?.querySelector('[data-value]').textContent`);
  assert.equal(await hudValue('DRIFT BOX SYSTEM'), 'OFF');
  assert.equal(await hudValue('CURVE WARNING SYSTEM'), 'ON');
  await set('DRIFT BOX SYSTEM', 'ON');
  assert.equal(await hudValue('DRIFT BOX SYSTEM'), 'ON');
  assert.equal(await hudValue('CURVE WARNING SYSTEM'), 'OFF');
  await set('CURVE WARNING SYSTEM', 'OFF');
  assert.equal(await hudValue('CURVE WARNING SYSTEM'), 'OFF');
  await set('CURVE WARNING SYSTEM', 'ON');
  assert.equal(await hudValue('CURVE WARNING SYSTEM'), 'ON');
  assert.equal(await hudValue('DRIFT BOX SYSTEM'), 'OFF');
  assert.equal(await game.evaluate("localStorage.getItem('rosso-hud-assist')"), 'corner');
  await set('CURVE WARNING SYSTEM', 'OFF');
  await set('SPEEDOMETER', 'OFF');
  assert.equal(await display('.rh-tach-readout > strong'), 'none');
  assert.notEqual(await display('.rh-gear'), 'none');
  await set('MINIMAP', 'OFF');
  assert.equal(await display('.rh-map'), 'none');
  await set('MINIMAP', 'ON');
  assert.notEqual(await display('.rh-map'), 'none');
  assert.equal(await display('.rh-tach-readout > strong'), 'none');
  await click('.pz-tab', 'DISPLAY');
  await set('TIME OF DAY', 'NIGHT');
  await game.press('Escape'); await game.press('Escape');
  await game.waitFor(s => s.mode === 'race');
  const lightsAt = async (distance, label) => {
    await game.debug('teleport', distance, 0, 1, 0);
    const frame = (await game.getState()).frames;
    const s = await game.waitFor(s => s.frames > frame + 1 && s.renderer.lighting.lamps.length > 0, 20000);
    assert.ok(s.renderer.lighting.lamps.length <= 6);
    await game.shot(label);
    console.log(label, s.renderer.lighting.fixtures, 'sources;', s.renderer.lighting.lamps.length, 'active');
    return s.renderer.lighting.lamps.map(l => l.position);
  };
  const a = await lightsAt(320, 'coast-mast');
  const b = await lightsAt(480, 'coast-next-mast');
  assert.notDeepEqual(a,b);
  await game.evaluate('setTimeout(() => location.reload(), 20); true');
  await game.sleep(1200);
  await race('taxi','cassino-laguna');
  assert.equal(await display('.rh-tach-readout > strong'), 'none');
  assert.notEqual(await display('.rh-map'), 'none');
  await lightsAt(380, 'laguna-lamps');
  await race('challenge','underground');
  await lightsAt(490, 'tunnel-tubes');
  await race('laps','monaco');
  await lightsAt(4, 'monaco-grid-night');
  assert.equal((await game.getState()).renderer.rival.visible, true);
  await game.press('Escape');
  await game.waitFor(s => s.mode === 'paused');
  await click('.pz-button','OPTIONS');
  await click('.pz-tab','DISPLAY');
  await set('TIME OF DAY','DAY');
  await game.press('Escape'); await game.press('Escape');
  await game.waitFor(s => s.mode === 'race');
  await lightsAt(1750, 'monaco-day-tunnel');
}
