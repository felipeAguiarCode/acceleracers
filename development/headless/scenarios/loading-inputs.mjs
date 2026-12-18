// Open a real Point-to-Point load and change attached devices while the guide is visible.
import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function loadingInputs(game) {
  const wheel = 'Logitech G29';
  const axis = index => ({ device: wheel, index, source: 'axes', rest: 0, end: 1 });
  await withStorage(game, {
    'rosso-racing-wheel-v1': JSON.stringify({ axes: { steering: axis(0), throttle: axis(2), brake: axis(1) },
      buttons: { shiftUp: { device: wheel, index: 6 }, shiftDown: { device: wheel, index: 5 } } }),
    'rosso-pad-bindings': JSON.stringify({ shiftUp: [3], shiftDown: [1] }),
  });
  await game.waitFor(s => s.assetsReady, 90000);
  await game.debug('panel', false);
  await game.evaluate(`window.testPads = [];
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.testPads });
    window.testPad = id => ({ id, index: 0, mapping: 'standard', connected: true, axes: [0,0,0,0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false, touched: false })) });
    void window.__rossoDebug.race({ game:'race', circuit:'c1-inner', course:'free' });`);
  const panel = () => game.evaluate("document.querySelector('.ld-controls')?.textContent");
  const check = async (device, mode) => {
    await game.evaluate(`window.testPads = ${device ? '[window.testPad(' + JSON.stringify(device) + ')]' : '[]'}; true`);
    await game.waitFor(s => s.loading && s.loadingMode === mode, 10000);
  };
  assert.match(await panel(), /TECLADO/);
  assert.equal(await game.evaluate("document.querySelector('.ld-controls')?.parentNode.querySelector('.face, .ld-story-entry') === null"), true);
  await check('DualSense Wireless Controller', 'gamepad');
  assert.match(await panel(), /SHIFT UP△/);
  await game.shot('loading-dualsense');
  await check(wheel, 'wheel');
  assert.match(await panel(), /AceleradorEixo 3/);
  assert.match(await panel(), /Subir marchaBotão 7/);
  await game.shot('loading-volante');
  await check(null, 'keyboard');
  assert.match(await panel(), /REAR VIEW/);
  const art = await game.evaluate(`document.querySelector('.ld-race-art').decode().then(() => ({
    width: document.querySelector('.ld-race-art').naturalWidth,
    layer: Number(getComputedStyle(document.querySelector('.ld-race-art')).zIndex),
  }))`);
  assert.ok(art.width > 0 && art.layer >= 0, 'The loading scene artwork is decoded and above its background');
  assert.ok(await game.evaluate(`
    document.querySelector('.ld-legend').getBoundingClientRect().bottom <=
      document.querySelector('.ld-controls').getBoundingClientRect().bottom + 1
  `), 'The keyboard legend fits inside the control panel');
  await game.shot('loading-teclado');
  await game.waitFor(s => !s.loading && s.mode === 'countdown', 90000);
}
