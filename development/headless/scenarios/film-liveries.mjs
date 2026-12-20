import assert from 'node:assert/strict';
import { waitForRaceStart } from '../driver.mjs';

const cars = [
  { id: 'skyline-r34', name: 'Skyline', original: '0546ba', base: 'a5b0ba' },
  { id: 'supra-mk4-a80', name: 'Supra Mk4', original: 'acb3bb', base: 'f44904' },
];

export default async function filmLiveries(game) {
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const openPanel = '[data-variant-panel]:not([hidden])';
  async function until(expression) {
    const deadline = performance.now() + 35000;
    while (performance.now() < deadline) {
      const result = await game.evaluate(expression);
      if (result) return result;
      await game.sleep(100);
    }
    throw Error(`Timed out: ${expression}`);
  }

  function inspect(name) {
    return `(() => {
      let model;
      window.__rossoDebug.three().scene.traverseVisible(node => {
        if (!model && node.userData.originalVehicleSurface && node.name.includes(${JSON.stringify(name)})) model = node;
      });
      if (!model) return null;
      const door = model.getObjectByName('Door_L');
      let paint;
      let attached = false;
      model.traverse(node => { if (node.material?.name === 'paint') paint = node.material; });
      door?.traverse(node => {
        if (node.material === paint && node.geometry?.getAttribute('vinylPosition')) attached = true;
      });
      return { base: paint?.color.getHexString(), texture: paint?.map?.name ?? null, attached, door: door?.quaternion.y };
    })()`;
  }

  for (const { id, name, original, base } of cars) {
    const view = inspect(name);
    await game.debug('selectCar', id);
    await game.debug('menus', 'variant');
    const stock = await until(view);
    assert.equal(stock.base, original);
    assert.equal(stock.texture, null);
    await click('[data-variant-group="0"]');
    await click(openPanel + ' [data-variant-choice="1"]');
    await until(`(${view})?.base === '${base}'`);
    const selected = await until(view);
    assert.equal(selected.texture, `Brian film livery · ${id}`);
    assert.ok(selected.attached, 'the print has coordinates on the articulated door');
    await game.shot(id + '-garagem');

    await game.press('KeyH');
    await until(`Math.abs((${view})?.door - ${selected.door}) > .2`);
    assert.equal((await until(view)).texture, selected.texture);
    await game.shot(id + '-porta');

    await click(openPanel + ' [data-variant-choice="0"]');
    await until(`(${view})?.texture === null && (${view})?.base === '${original}'`);
    await click(openPanel + ' [data-variant-choice="1"]');
    await click(openPanel + ' .cab-variant-return');
    await click('[data-variant-next]');
    await until("document.querySelector('#garage[data-screen=paint]') !== null");
    assert.equal(await game.evaluate("document.querySelectorAll('[data-swatch]').length"), 1);
    assert.equal(await game.evaluate(`JSON.parse(localStorage.getItem('rosso-procedural-variants'))[${JSON.stringify(id)}].skin`), 'brian');

    await game.debug('race', { car: id, circuit: 'coast', course: 'free', game: 'challenge' });
    for (let i = 0; i < 120 && (await game.getState()).loading; i++) {
      await game.debug('skipLoading');
      await game.sleep(100);
    }
    await waitForRaceStart(game);
    assert.equal((await until(view)).texture, selected.texture);
    await game.shot(id + '-pista');
  }
}
