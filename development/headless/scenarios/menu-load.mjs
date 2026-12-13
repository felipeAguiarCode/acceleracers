// Inspect the actual requests while opening the title, garage and track selector in a cold profile.
import assert from 'node:assert/strict';

export default async function menuLoad(game) {
  await game.waitFor(state => state.assetsReady, 90000);
  const assets = () => game.evaluate(`(() => {
    const resources = performance.getEntriesByType('resource');
    const paths = resources.map(entry => new URL(entry.name).pathname);
    return { elapsedMs: Math.round(performance.now()),
      bytes: resources.reduce((n,entry) => n+entry.encodedBodySize,0),
      vehicles: paths.filter(p=>/\\.glb$/.test(p)),
      photos: paths.filter(p=>p.includes('/assets/ui/circuits/')),
      portraits: paths.filter(p=>p.includes('/assets/ui/vehicles/')) };
  })()`);
  const frames = () => game.evaluate("window.__rossoDebug.three().renderer.info.render.frame");
  const startFrame = await frames();
  const title = await assets();
  console.log('title', title);
  assert.equal(title.vehicles.length,0);
  assert.equal(title.photos.length,0);
  assert.equal(title.portraits.length,0);
  await game.debug('panel', false);
  await game.debug('menus','track');
  await game.sleep(1300);
  const track = await assets();
  assert.ok(track.photos.length > 0 && track.photos.length <= 5);
  assert.ok(!track.photos.some(p=>p.includes('/time/')));
  const galleryRequests = () => game.evaluate(`performance.getEntriesByType('resource')
    .filter(entry => /\\/assets\\/ui\\/(?:menu-[^/]+|title-drift)\\.webp$/.test(new URL(entry.name).pathname)).length`);
  for (const screen of ['license', 'mode', 'arcade', 'maker', 'time', 'course', 'duel-settings', 'setup', 'options', 'controls', 'story']) {
    if (screen === 'maker') await game.evaluate("document.querySelector('.cab-action-print').decode()");
    const beforeMaker = screen === 'maker' ? await galleryRequests() : 0;
    await game.debug('menus', screen);
    await game.sleep(180);
    assert.equal((await game.debug('titleCover')).covered, true, screen);
    if (screen === 'mode' || screen === 'course') {
      await game.evaluate("document.querySelector('.cab-action-print').decode()");
      await game.shot(screen);
    }
    if (screen === 'maker') {
      const maker = () => game.evaluate("document.querySelector('.cab-maker.selected').dataset.brand");
      const first = await maker();
      await game.press('ArrowRight', 350);
      assert.notEqual(await maker(), first);
      assert.equal(await game.evaluate("!!document.querySelector('.cab-bg img, .cab-print-caption')"), false);
      assert.equal(await galleryRequests(), beforeMaker, 'browsing manufacturers should not fetch race photos');
      await game.shot('montadoras');
    }
    if (screen === 'course') {
      const selected = () => game.evaluate("document.querySelector('.cab-traffic-dial strong').textContent");
      const before = await selected();
      await game.press('ArrowRight', 300);
      assert.notEqual(await selected(), before);
      await game.shot('trafego');
    }
  }
  const prints = new Set();
  for (let i = 0; i < 20; i++) {
    await game.debug('menus', i % 2 === 0 ? 'mode' : 'course');
    const print = await game.evaluate(`(async () => {
      const photo = document.querySelector('.cab-action-print');
      await photo.decode();
      await new Promise(requestAnimationFrame);
      const caption = document.querySelector('.cab-print-caption');
      return { id: photo.dataset.shot, text: [...caption.children].map(part => part.textContent) };
    })()`);
    assert.ok(print.text.every(Boolean), 'each photograph carries its own caption');
    assert.ok(!prints.has(print.id), 'the entire roll runs before a photograph repeats');
    prints.add(print.id);
  }
  assert.equal(await frames(), startFrame);
  assert.deepEqual((await assets()).vehicles, []);
  console.log('Unique photographs:', prints.size, 'WebGL frames during menu navigation:', (await frames()) - startFrame);
  const showroom = () => game.evaluate(`(() => {
    const {scene} = window.__rossoDebug.three();
    const models = [];
    scene.traverseVisible(obj => {
      if (!obj.isGroup || !obj.userData.size) return;
      const colors = new Set();
      obj.traverseVisible(part => {
        if (part.isMesh) for (const mat of [].concat(part.material)) {
          if (mat.isMeshToonMaterial) colors.add('#' + mat.color.getHexString());
        }
      });
      models.push({name: obj.name.toUpperCase(), colors: [...colors]});
    });
    return {models, turntable: scene.getObjectByName('turntable-studio').visible,
      parking: scene.getObjectByName('parking-studio').visible,
      angle: scene.getObjectByName('turntable-top').rotation.y};
  })()`);
  async function waitModel(expected) {
    const until = Date.now() + 45000;
    let state;
    do {
      state = await showroom();
      if (state.models.length === 1 && state.models[0].name === expected) return state;
      await game.sleep(100);
    } while (Date.now() < until);
    assert.fail('Expected ' + expected + ' on stage, found ' + JSON.stringify(state));
  }
  const player = () => game.evaluate("Array.from(document.querySelector('.cab-strip-card.selected .cab-cc-label').children, n => n.textContent).join(' ').toUpperCase()");
  const rival = () => game.evaluate("document.querySelector('[data-r=rivalFacts] div:nth-child(2) dd').textContent");
  await game.debug('menus','car');
  const firstCar = await player();
  const car = await waitModel(firstCar);
  assert.ok(car.turntable && !car.parking);
  assert.equal((await assets()).vehicles.length, 1, 'only the selected car loads on a cold garage visit');
  await game.shot('garagem');
  assert.notEqual((await showroom()).angle, car.angle);
  for (const chip of [2, 0]) {
    const paint = await game.evaluate(`(() => {
      const button = document.querySelector('[data-paint="${chip}"]');
      button.click();
      return button.style.getPropertyValue('--paint').trim().toLowerCase();
    })()`);
    assert.ok((await showroom()).models[0].colors.includes(paint), 'paint on the displayed model: ' + paint);
  }
  await game.evaluate("document.querySelector('.cab-car-chev.next').click()");
  const nextCar = await player();
  assert.notEqual(nextCar, firstCar);
  await waitModel(nextCar);
  await game.debug('menus', 'rival');
  const firstRival = await rival();
  const bay = await waitModel(firstRival);
  assert.ok(bay.parking && !bay.turntable);
  const portraitReady = () => game.evaluate(`['[data-r=rivalFace]', '.cab-rival-card.selected'].every(selector => {
    const image = document.querySelector(selector + ' .has-photo img');
    return image?.naturalWidth && image.getBoundingClientRect().width > 0;
  })`);
  const deadline = Date.now() + 15000;
  while (!await portraitReady() && Date.now() < deadline) await game.sleep(100);
  assert.ok(await portraitReady(), 'the selected driver portrait has loaded');
  await game.shot('rivais');
  await game.press('ArrowRight', 350);
  const nextRival = await rival();
  assert.notEqual(nextRival, firstRival);
  await waitModel(nextRival);
  await game.debug('menus', 'car');
  await waitModel(nextCar);
  await game.debug('menus', 'maker');
  const after = await frames();
  await game.sleep(350);
  assert.equal(await frames(), after, 'leaving the showroom stops the 3D render loop');
  const loaded = (await assets()).vehicles;
  assert.ok(loaded.every(path => path.includes('/assets/models/') && !path.includes('-lod')), loaded.join(', '));
  console.log('Showrooms:', firstCar, nextCar, firstRival, nextRival, 'GLBs:', loaded);
}
