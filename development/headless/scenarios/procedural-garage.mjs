import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { waitForRaceStart, withStorage } from '../driver.mjs';

const defaults = 'f40,porsche-917k,ferrari-enzo,toyota-mr2-aw11,zonda-f';

export default async function proceduralGarage(game, { cars = defaults, race = 'toyota-mr2-aw11' } = {}) {
  const palettes = JSON.parse(readFileSync(new URL('../../../source-assets/procedural-cars/palettes.json', import.meta.url)));
  const savedColor = palettes['porsche-917k'][2].swatch;
  await withStorage(game, {
    'rosso-quality': 'low', 'rosso-game-type': 'heart', 'rosso-best': '12345',
    'rosso-procedural-variants': JSON.stringify({ 'porsche-917k': { edition: 'livery', options: {} } }),
    'rosso-procedural-paints': JSON.stringify({ 'porsche-917k': savedColor }),
  });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.evaluate("document.querySelector('.mw-root:not([hidden]) .mw-go')?.click()");
  let state = await game.getState();
  assert.equal(state.load.quality, 'ultra');
  assert.equal(state.gameType, 'challenge');
  const snapshots = () => game.evaluate(`(() => {
    const {scene, renderer} = window.__rossoDebug.three();
    const models = [];
    scene.traverseVisible(model => {
      if (!model.userData.originalVehicleSurface) return;
      const wheels = {};
      model.traverse(node => {
        if (/^Wheel_[FR][LR]$/.test(node.name)) wheels[node.name] = node.rotation.z;
      });
      models.push({ name: model.name, wheels, door: model.getObjectByName('Door_L')?.quaternion.toArray() });
    });
    const resources = performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname);
    return {models, resources, ratio: renderer.getPixelRatio()};
  })()`);

  for (const id of cars.split(',')) {
    await game.debug('selectCar', id);
    await game.debug('menus', 'car');
    let view;
    for (let i = 0; i < 120; i++) {
      view = await snapshots();
      if (view.models.length === 1 && view.resources.includes(`/cars/${id}.js`)) break;
      await game.sleep(100);
    }
    assert.ok(view.models.length === 1, id);
    assert.equal(Object.keys(view.models[0].wheels).length, 4, id);
    assert.ok(view.ratio >= 1.5, id);
    assert.ok(!view.resources.some(file => /\/models\/(?!traffic-).+\.glb$/.test(file)), id);
    await game.shot(id);
  }

  await game.debug('selectCar', 'porsche-917k');
  await game.debug('menus', 'variant');
  const openPanel = '[data-variant-panel]:not([hidden])';
  async function waitForDom(expression) {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (await game.evaluate(expression)) return;
      await game.sleep(100);
    }
    assert.fail(expression);
  }
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const visibleCar = name => `(() => {
    let visible = false;
    window.__rossoDebug.three().scene.traverseVisible(model => {
      if (model.userData.originalVehicleSurface && model.name.includes(${JSON.stringify(name)})) visible = true;
    });
    return visible;
  })()`;
  assert.equal(await game.evaluate("document.querySelector('#garage .cab-bg-shade') === null"), true);
  await waitForDom(visibleCar('917K'));
  assert.equal(await game.evaluate("document.querySelector('[data-r=variantValue0]').textContent"), 'Adesivada');
  await click('[data-variant-next]');
  await waitForDom("document.querySelector('[data-swatch=\"3\"][aria-pressed=\"true\"]') !== null");
  await game.debug('menus', 'variant');
  await game.sleep(500);
  await game.shot('917k-variantes');
  await click('[data-variant-group="0"]');
  await click(`${openPanel} [data-variant-choice="0"]`);
  await game.press('ArrowDown');
  await waitForDom(`document.querySelector('${openPanel} [data-variant-choice="1"].selected') !== null`);
  await game.press('Enter');
  await waitForDom(`document.querySelector('${openPanel} [data-variant-choice="1"][aria-pressed="true"]') !== null`);
  await game.shot('917k-menu-flutuante');
  await game.press('Escape');
  await waitForDom(`document.querySelector('${openPanel}') === null`);
  assert.equal(await game.screen(), 'variant');
  assert.equal(await game.evaluate("document.querySelector('[data-r=variantValue0]').textContent"), 'Adesivada');
  await click('[data-variant-next]');
  for (let i = 0; i < 50 && await game.screen() !== 'paint'; i++) await game.sleep(100);
  assert.equal(await game.screen(), 'paint');
  assert.equal(await game.evaluate("document.querySelector('#garage .cab-bg-shade') === null"), true);
  assert.equal(await game.evaluate("document.querySelectorAll('[data-swatch]').length"), 7);
  await click('[data-swatch="1"]');
  await waitForDom(`document.querySelector('[data-swatch="1"][aria-pressed="true"]') !== null`);
  await game.sleep(350);
  await game.shot('917k-adesivada');
  await click('[data-confirm-paint]');
  await waitForDom(`document.querySelector('#garage[data-screen="track"]') !== null`);

  await game.debug('selectCar', 'toyota-mr2-aw11');
  await game.debug('menus', 'variant');
  await waitForDom(visibleCar('MR2'));
  await click('[data-variant-group="1"]');
  await click(`${openPanel} [data-variant-choice="1"]`);
  await waitForDom(`document.querySelector('${openPanel} [aria-pressed="true"]').textContent.includes('Painéis removidos')`);
  await click(`${openPanel} .cab-variant-return`);
  assert.equal(await game.evaluate("document.querySelector('[data-r=variantValue1]').textContent"), 'Painéis removidos');
  await click('[data-variant-group="2"]');
  await click(`${openPanel} [data-variant-choice="1"]`);
  await click(`${openPanel} .cab-variant-return`);
  await waitForDom("document.querySelector('[data-r=variantValue2]').textContent === 'Sport'");
  await waitForDom(visibleCar('MR2'));
  await game.shot('mr2-opcionais');

  if (race === 'off') return;
  await game.debug('race', { car: race, circuit: 'coast', course: 'free', game: 'race4' });
  for (let i = 0; i < 100 && (await game.getState()).loading; i++) {
    await game.debug('skipLoading');
    await game.sleep(100);
  }
  await waitForRaceStart(game);
  assert.ok(await game.evaluate("document.querySelector('#vehicle-actions') === null"), 'vehicle actions have no buttons in the race');
  state = await game.getState();
  assert.equal(state.car, race);
  assert.equal(state.renderer.wheels.player, 4);
  assert.equal(state.renderer.wheels.rival, 4);
  const before = (await snapshots()).models.find(model => model.name.includes('MR2'));
  assert.ok(before?.door, 'MR2 door pivot');
  await game.debug('teleport', 560, 95, 3, 0);
  await game.down('KeyW');
  try {
    await game.press('KeyH', 1100);
    const open = (await snapshots()).models.find(model => model.name.includes('MR2'));
    assert.notDeepEqual(open.door, before.door, 'door moves in a live race');
    for (const [wheel, angle] of Object.entries(before.wheels)) assert.notEqual(open.wheels[wheel], angle, wheel);
    assert.equal(await game.evaluate("localStorage.getItem('rosso-best')"), '12345');
    await game.shot('corrida-de-quatro');
    const gpu = await game.evaluate(`(() => {
      const gl = window.__rossoDebug.three().renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    })()`);
    const { calls, triangles, buffer, memory } = (await game.getState()).renderer;
    console.log(JSON.stringify({ cars, gpu, fps: await game.fps(3000), calls, triangles, buffer, memory }));
  } finally { await game.up('KeyW'); }
}
