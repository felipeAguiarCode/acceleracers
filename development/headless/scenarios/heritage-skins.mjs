import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { waitForRaceStart } from '../driver.mjs';

const garage = new URL('../../../source-assets/procedural-cars/vehicles/', import.meta.url);
const visiblePanel = '[data-variant-panel]:not([hidden])';

export default async function heritageSkins(game, { cars, shots = 'all', race = false } = {}) {
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  const ids = typeof cars === 'string' ? cars.split(',') : readdirSync(garage);
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const inventory = [];
  async function until(expression, description) {
    const end = performance.now() + 30000;
    while (performance.now() < end) {
      const result = await game.evaluate(expression);
      if (result) return result;
      await game.sleep(95);
    }
    throw Error(`Timed out: ${description}`);
  }
  const paintMaps = `(() => {
    const cars = [];
    window.__rossoDebug.three().scene.traverseVisible(node => {
      if (node.userData.originalVehicleSurface) cars.push(node);
    });
    if (cars.length !== 1) return null;
    const maps = new Set();
    cars[0].traverseVisible(node => {
      for (const material of [node.material].flat()) {
        if (material?.map?.name?.startsWith('heritage-')) {
          if (!node.geometry?.getAttribute('vinylPosition')) throw Error('Artwork is missing its paint coordinates');
          maps.add(material.map.name);
        }
      }
    });
    return [...maps];
  })()`;

  const choices = `Array.from(document.querySelectorAll('${visiblePanel} [data-variant-choice][aria-pressed]'))`;
  async function openSkins(id) {
    await game.debug('selectCar', id);
    await game.debug('menus', 'variant');
    const group = await until(`Array.from(document.querySelectorAll('[data-variant-group]'))
      .find(button => button.querySelector('b')?.textContent === 'Skin')?.dataset.variantGroup`, `Skin group for ${id}`);
    await click(`[data-variant-group="${group}"]`);
  }

  for (const id of ids) {
    await openSkins(id);
    const history = [];
    for (const offset of [-2, -1]) {
      const option = `${choices}.at(${offset})`;
      const label = await until(`${option}?.textContent.trim()`, `skin choice for ${id}`);
      await game.evaluate(`${option}.click()`);
      const skin = await until(`JSON.parse(localStorage.getItem('rosso-procedural-variants') || '{}')[${JSON.stringify(id)}]?.skin?.startsWith('heritage-') &&
        JSON.parse(localStorage.getItem('rosso-procedural-variants'))[${JSON.stringify(id)}].skin`, `saved skin for ${id}`);
      await until(`(${paintMaps})?.includes(${JSON.stringify(skin)})`, `rendered paint for ${id} / ${label}`);
      if (shots === 'all') {
        await until("!document.querySelector('.cab-car-loading.on')", `showroom ready for ${id}`);
        await game.sleep(200);
        await game.shot(`${id}-${history.length + 1}`);
      }
      history.push({ skin, label });
    }
    assert.notEqual(history[0].skin, history[1].skin, id);
    await game.evaluate(`${choices}[0].click()`);
    await until(`(${paintMaps})?.length === 0`, `restored original paint for ${id}`);
    inventory.push(...history.map(skin => ({ id, ...skin })));
  }
  assert.equal(new Set(inventory.map(record => record.skin)).size, ids.length * 2);
  console.log(`Rendered and restored ${inventory.length} skins on ${ids.length} cars.`);

  if (race) {
    const racer = inventory.find(record => record.id === 'skyline-r34');
    assert.ok(racer, 'the Skyline is required for the race check');
    await openSkins(racer.id);
    await game.evaluate(`${choices}.at(-2).click()`);
    await until(`(${paintMaps})?.includes(${JSON.stringify(racer.skin)})`, 'Skyline preview');
    await game.debug('race', { car: racer.id, circuit: 'coast', course: 'free', game: 'challenge' });
    for (let i = 0; i < 120 && (await game.getState()).loading; i++) {
      await game.debug('skipLoading');
      await game.sleep(100);
    }
    await waitForRaceStart(game);
    await until(`(${paintMaps})?.includes(${JSON.stringify(racer.skin)})`, 'Skyline race paint');
    const door = `(() => {
      let door;
      window.__rossoDebug.three().scene.traverseVisible(node => {
        if (node.userData.originalVehicleSurface) door = node.getObjectByName('Door_L');
      });
      if (!door) return null;
      let marked = false;
      door.traverse(child => {
        if (child.geometry?.hasAttribute('vinylPosition') && child.material?.map?.name === ${JSON.stringify(racer.skin)}) marked = true;
      });
      return marked ? { rotation: door.quaternion.y } : null;
    })()`;
    const closed = await until(door, 'skin coordinates on the race car door');
    await game.press('KeyH');
    await until(`Math.abs((${door})?.rotation - ${closed.rotation}) > .2`, 'skin travels with the door');
    await game.shot('skyline-r34-race');
  }
}
