// The five collector cars in the game: garage (skins, wheel sets, moving parts, glass) and a race on each.
//   --cars=chicane,twin-mill   only these cars
//   --rule=race4               four-car race instead of the duel
import assert from 'node:assert/strict';
import { waitForRaceStart } from '../driver.mjs';

const fleet = [
  { id: 'celero-gt', brand: 'Hot Wheels', name: 'Celero GT', skins: ['Teku nº 01', 'Apex nº 9'], wheels: ['teku', 'apex'], ports: 2 },
  { id: 'chicane', brand: 'Hot Wheels', name: 'Chicane', skins: ['Team Colors', 'Sakura'], wheels: ['team', 'sakura'], ports: 2 },
  { id: 'hollowback', brand: 'Hot Wheels', name: 'Hollowback', skins: ['Acceleron', 'Rally nº 776'], wheels: ['pulse', 'rally'], ports: 8 },
  { id: 'twin-mill', brand: 'Hot Wheels', name: 'Twin Mill', skins: ['Teku', 'Metal Maniacs'], wheels: ['teku', 'metal'], ports: 8 },
  { id: 'porsche-917-rsai', brand: 'Concepts', name: '917-RS AI', skins: ['Gulf nº 20', 'Hippie nº 03'], wheels: ['gulf', 'hippie'], ports: 2 },
];

export default async function collectorImport(game, { cars, rule = 'sp' } = {}) {
  const chosen = cars ? fleet.filter(car => cars.split(',').includes(car.id)) : fleet;
  assert.ok(chosen.length, 'No car matches --cars');
  async function waitFor(expression, label, timeout = 40000) {
    const limit = Date.now() + timeout;
    while (Date.now() < limit) {
      const result = await game.evaluate(expression);
      if (result) return result;
      await game.sleep(100);
    }
    throw Error(`Timed out: ${label}`);
  }
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const select = (selector, value) => game.evaluate(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    field.value = ${JSON.stringify(value)};
    if (!field.value) throw Error('Option unavailable: ' + ${JSON.stringify(value)});
    field.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const scene = (name, code) => `(() => {
    let car;
    window.__rossoDebug.three().scene.traverseVisible(node => {
      if (!car && node.userData.originalVehicleSurface && node.name.includes(${JSON.stringify(name)})) car = node;
    });
    if (car) { ${code} }
  })()`;
  // Every rotated or moved group outside the wheels, and how many meshes show: enough to see a part move or a pane go.
  const pose = name => scene(name, `const pose = []; let shown = 0;
    car.traverse(node => { if (!node.isMesh && !/^(Wheel_|Hub_|Cooling_fan)/.test(node.name)) pose.push(...node.position.toArray(), node.rotation.x, node.rotation.y, node.rotation.z); });
    car.traverseVisible(node => { if (node.isMesh) shown++; });
    return { pose, shown };`);
  const moved = (a, b) => a.shown !== b.shown || a.pose.length !== b.pose.length || a.pose.some((value, i) => Math.abs(value - b.pose[i]) > .02);

  async function until(name, check, label) {
    const limit = Date.now() + 9000;
    while (Date.now() < limit) {
      if (check(await game.evaluate(pose(name)))) return;
      await game.sleep(150);
    }
    throw Error(`Timed out: ${label}`);
  }

  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('menus', 'mode');
  await game.press('ArrowLeft');
  await click('[data-mode="garage"].selected');
  await waitFor('!document.querySelector("#garage-showroom").hidden', 'Garage');
  let brand = '';
  for (const car of chosen) {
    const start = performance.now();
    if (car.brand !== brand) await select('[data-showroom="brand"]', car.brand);
    brand = car.brand;
    await select('[data-showroom="model"]', car.id);
    await waitFor(scene(car.name, `return ['FL','FR','RL','RR'].every(c => car.getObjectByName('Hub_' + c) && car.getObjectByName('Wheel_' + c));`), `${car.id} wheels`);
    const firstFrameMs = Math.round(performance.now() - start);
    await click('[data-showroom-tab="setup"]');
    await game.sleep(700);
    await game.shot(`${car.id}-original`);
    for (const [i, skin] of car.skins.entries()) {
      await select('[data-showroom-field="Skin"]', skin);
      await waitFor(scene(car.name, `return !!car.getObjectByName('Axles_${car.wheels[i]}');`), `${car.id} ${skin}`);
      await game.sleep(500);
      await game.shot(`${car.id}-${car.wheels[i]}`);
    }
    await click('[data-showroom-tab="parts"]');
    for (const [part, key] of [['doors', 'KeyH'], ['engine', 'KeyJ'], ['spoiler', 'KeyM'], ['glass', 'KeyL'], ['kit', 'KeyR']]) {
      const before = await game.evaluate(pose(car.name));
      await game.press(key);
      await until(car.name, pose => moved(before, pose), `${car.id}: ${part} moves`);
      if (part === 'spoiler') { await game.sleep(900); await game.shot(`${car.id}-open`); }
      await game.press(key);
      await until(car.name, pose => !moved(before, pose), `${car.id}: ${part} returns`);
    }
    console.log('garage', JSON.stringify({ id: car.id, firstFrameMs }));
  }
  await game.press('Escape');
  await game.debug('studioSetup', 1920, 'manual', 0);
  for (const { id, name, ports } of chosen) {
    await game.debug('battle', { rival: 'mike-777', rule, car: id, course: 'free' });
    await waitForRaceStart(game, { skipVersus: true });
    await game.debug('teleport', 560, 125, 3, 0);
    const wheel = scene(name, "return [car.getObjectByName('Wheel_RR').rotation.z];");
    const [angle] = await waitFor(wheel, `${id} on the road`);
    await waitFor(`Math.abs((${wheel})[0] - ${angle}) > .15`, `${id} wheels roll`);
    const hubs = scene(name, "return ['FL', 'FR'].map(c => car.getObjectByName('Hub_' + c).rotation.y);");
    await game.evaluate(`dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft', bubbles: true }))`);
    await waitFor(`(${hubs}).every(angle => Math.abs(angle) > .02)`, `${id} front wheels steer`, 8000);
    await game.evaluate(`dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft', bubbles: true }))`);
    const outlets = await waitFor(scene(name, `return car.parent.parent.getObjectByName('exhaust-flames')?.children
      .filter(port => port.visible).map(port => [port.position.x, port.rotation.y]);`), `${id} exhaust`);
    assert.equal(outlets.length, ports, id);
    if (ports === 8) assert.ok(outlets.every(([x, yaw]) => Math.sign(yaw) === -Math.sign(x) && Math.abs(yaw) > .5), `${id} side pipes`);
    const state = await game.getState();
    assert.equal(state.renderer.wheels.player, 4);
    console.log(rule, JSON.stringify({ id, fps: await game.fps(2000), memory: state.renderer.memory }));
    await game.shot(`${id}-race`);
  }
}
