import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

// Exercise shipped models through a cold garage. Pass --cars=id,id to inspect a batch.
export default async function carShowroom(game, { cars = 'fiat-uno,volkswagen-fusca,pagani-zonda', race = cars.split(',')[0], quality = 'low' }) {
  assert.ok(['low', 'high', 'ultra'].includes(quality));
  await withStorage(game, { 'rosso-quality': quality, ['rosso-load-' + quality]: '3' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  const ids = cars.split(',');
  const inspected = new Set();
  const titles = new Map();
  const snapshot = () => game.evaluate(`(() => {
    const {scene, renderer} = window.__rossoDebug.three();
    const models = [];
    scene.traverseVisible(obj => {
      if (!obj.isGroup || !obj.userData.size) return;
      const surfaces = new Set(), wheels = {};
      obj.traverse(part => {
        if (/^rc_wheel_[FR][LR]$/.test(part.name) && !part.parent?.name.startsWith('rc_wheel_')) wheels[part.name] = part.rotation.x;
        for (const mat of [].concat(part.material ?? [])) {
          if (mat.isMeshToonMaterial && mat.userData.carSurface && mat.customProgramCacheKey().includes('-car-')) surfaces.add(mat.userData.carSurface);
        }
      });
      models.push({ name: obj.name.toUpperCase(), surfaces: [...surfaces], wheels });
    });
    const files = performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(p => p.endsWith('.glb'));
    return { models, files, ratio: renderer.getPixelRatio() };
  })()`);
  for (const id of ids) {
    await game.debug('selectCar', id);
    await game.debug('menus', 'car');
    const title = await game.evaluate("Array.from(document.querySelector('.cab-strip-card.selected .cab-cc-label').children, n => n.textContent).join(' ').toUpperCase()");
    titles.set(id, title);
    let view, model;
    const deadline = Date.now() + 30000;
    do {
      view = await snapshot();
      model = view.models.find(m => m.name === title);
      if (model) break;
      await game.sleep(100);
    } while (Date.now() < deadline);
    assert.ok(model && view.models.length === 1, id + ': ' + JSON.stringify(view.models));
    inspected.add('/assets/models/' + id + '.glb');
    assert.deepEqual(new Set(view.files), inspected, 'only selected full-detail models should load');
    assert.equal(Object.keys(model.wheels).length, 4, id);
    assert.ok(model.surfaces.includes('paint') && model.surfaces.includes('glass'), id + ': ' + model.surfaces);
    if (id === 'pagani-zonda') assert.ok(model.surfaces.includes('carbon'));
    assert.ok(view.ratio >= { low: 1, high: 1.25, ultra: 1.5 }[quality], 'showroom resolution despite the saved race scale');
    await game.shot(id);
  }
  if (!race || race === 'off') return;
  assert.ok(titles.has(race), '--race must select one of --cars');
  await game.debug('race', { car: race, circuit: 'coast', course: 'free' });
  const deadline = Date.now() + 90000;
  while ((await game.getState()).mode !== 'race') {
    if (Date.now() >= deadline) throw Error('Race did not start');
    await game.debug('skipLoading');
    await game.debug('auditStart');
    await game.sleep(150);
  }
  await game.debug('teleport', 560, 75, 3, 0);
  await game.down('KeyW');
  try {
    const first = (await snapshot()).models.find(m => m.name === titles.get(race));
    const state = await game.getState();
    assert.equal(state.car, race);
    assert.ok(first);
    assert.equal(Object.keys(first.wheels).length, 4);
    await game.waitFor(s => s.distance > state.distance + 6 && s.mode === 'race', 15000);
    const next = (await snapshot()).models.find(m => m.name === first.name);
    for (const key of Object.keys(first.wheels)) assert.notEqual(next.wheels[key], first.wheels[key], key);
    await game.shot('corrida-' + race);
    console.log(ids.length + ' cars inspected in the showroom. Race car: ' + state.car);
  } finally { await game.up('KeyW'); }
}
