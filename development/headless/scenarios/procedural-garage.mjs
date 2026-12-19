import assert from 'node:assert/strict';
import { waitForRaceStart, withStorage } from '../driver.mjs';

const defaults = 'f40,porsche-917k,ferrari-enzo,toyota-mr2-aw11,zonda-f';

export default async function proceduralGarage(game, { cars = defaults, race = 'toyota-mr2-aw11' } = {}) {
  await withStorage(game, { 'rosso-quality': 'low', 'rosso-game-type': 'heart', 'rosso-best': '12345' });
  await game.waitFor(state => state.assetsReady, 90000);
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

  if (race === 'off') return;
  await game.debug('selectCar', 'porsche-917k');
  await game.debug('menus', 'variant');
  await game.evaluate("document.querySelector('[data-variant=\"1\"]').click()");
  assert.equal(await game.evaluate("document.querySelector('[data-variant=\"1\"]').getAttribute('aria-pressed')"), 'true');
  await game.evaluate("Array.from(document.querySelectorAll('[data-variant]')).at(-1).click()");
  for (let i = 0; i < 50 && await game.screen() !== 'paint'; i++) await game.sleep(100);
  assert.equal(await game.screen(), 'paint');
  assert.equal(await game.evaluate("document.querySelectorAll('[data-swatch]').length"), 7);
  await game.shot('917k-adesivada');

  await game.debug('race', { car: race, circuit: 'coast', course: 'free', game: 'race4' });
  for (let i = 0; i < 100 && (await game.getState()).loading; i++) {
    await game.debug('skipLoading');
    await game.sleep(100);
  }
  await waitForRaceStart(game);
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
