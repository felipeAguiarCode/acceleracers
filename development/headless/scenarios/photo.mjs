// Photo mode entered through the pause, with keyboard, mouse and a standard gamepad.
import assert from 'node:assert/strict';
import { waitForRaceStart } from '../driver.mjs';

export default async function photo(game) {
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('race', { circuit: 'coast', car: 'f40', course: 'free' });
  await waitForRaceStart(game);
  await game.debug('teleport', 3140, 55, 3, 0);
  const running = await game.getState();
  await game.waitFor(state => state.frames >= running.frames + 22);
  await game.press('Escape', 450);
  const paused = await game.waitFor(state => state.mode === 'paused');
  const camera = () => game.evaluate(`(() => {
    const camera = window.__rossoDebug.three().camera;
    return { position: camera.position.toArray(), rotation: camera.quaternion.toArray(), fov: camera.fov };
  })()`);
  const original = await camera();
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const adjust = (key, value) => game.evaluate(`(() => {
    const field = document.querySelector('[data-photo-setting="${key}"]');
    if (typeof ${JSON.stringify(value)} === 'boolean') field.checked = ${JSON.stringify(value)};
    else field.value = ${JSON.stringify(String(value))};
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  const visible = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).getClientRects().length > 0`);
  const changed = (a, b, epsilon = .01) => a.some((value, i) => Math.abs(value - b[i]) > epsilon);
  const waitFor = async predicate => {
    const until = Date.now() + 10000;
    while (!(await predicate())) {
      if (Date.now() > until) throw Error('Waiting for photo interaction timed out');
      await game.sleep(100);
    }
  };

  const entry = await game.evaluate(`Array.from(document.querySelectorAll('.pz-button')).find(button => button.textContent.includes('MODO FOTO'))?.dataset.index`);
  assert.notEqual(entry, undefined);
  await click(`.pz-button[data-index="${entry}"]`);
  await waitFor(() => visible('#photo-mode'));
  await game.sleep(400);
  assert.equal(await visible('#hud'), false);
  assert.equal(await visible('#pause-overlay'), false);
  assert.deepEqual(await camera(), original);
  await game.shot('photo-player');

  await adjust('camera', 'free');
  await game.sleep(150);
  await game.down('KeyW');
  await game.sleep(500);
  await game.up('KeyW');
  assert.ok(changed((await camera()).position, original.position));
  const free = await camera();
  await game.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 500, y: 340, button: 'left', buttons: 1, clickCount: 1 });
  await game.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 575, y: 390, button: 'left', buttons: 1 });
  await game.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 575, y: 390, button: 'left', clickCount: 1 });
  await waitFor(async () => changed((await camera()).rotation, free.rotation));
  await adjust('zoom', 2);
  await waitFor(async () => (await camera()).fov < original.fov * .7);
  await adjust('zoom', 1);
  await click('[data-photo-action="recenter"]');
  await game.sleep(250);
  const focusPoint = { x: game.width * .5, y: game.height * .7, button: 'left', clickCount: 1 };
  await game.send('Input.dispatchMouseEvent', { type: 'mousePressed', buttons: 1, ...focusPoint });
  await game.send('Input.dispatchMouseEvent', { type: 'mouseReleased', buttons: 0, ...focusPoint });
  assert.equal(await game.evaluate(`document.querySelector('[data-photo-setting="focus"]').value`), 'manual');
  await adjust('portrait', true);
  await adjust('focus', 'manual');
  await adjust('focusDistance', 8);
  await adjust('aperture', 2.8);

  await game.evaluate(`(() => {
    const click = HTMLAnchorElement.prototype.click;
    window.photoDownloads = [];
    HTMLAnchorElement.prototype.click = function () {
      if (!this.hasAttribute('data-photo-download')) return click.call(this);
      return fetch(this.href).then(response => response.blob()).then(async blob => {
        const image = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, 1, 1);
        window.photoDownloads.push({ type: blob.type, size: blob.size, width: image.width, height: image.height,
          name: this.download, average: [...context.getImageData(0, 0, 1, 1).data] });
        image.close();
      });
    };
  })()`);
  await click('[data-photo-tab="frame"]');
  await adjust('ratio', '1:1');
  await adjust('grid', 'golden');
  assert.equal(await game.evaluate(`document.querySelector('[data-photo-grid]').dataset.grid`), 'golden');
  await adjust('level', true);
  assert.equal(await visible('[data-photo-level]'), true);
  await game.press('KeyH');
  assert.equal(await visible('[data-photo-panel]'), false);
  assert.equal(await visible('[data-photo-frame]'), false);
  await game.press('Space');
  await waitFor(() => game.evaluate('window.photoDownloads.length === 1'));
  await click('[data-photo-action="toggle"]');
  assert.equal(await visible('[data-photo-panel]'), true);
  await click('[data-photo-tab="image"]');
  await adjust('exposure', 1.7);
  await adjust('style', 'vibrant');
  await adjust('flash', 'on');
  await click('[data-photo-action="capture"]');
  await waitFor(() => game.evaluate('window.photoDownloads.length === 2'));
  const [first, bright] = await game.evaluate('window.photoDownloads');
  assert.equal(first.type, 'image/png');
  assert.match(first.name, /^rosso-coast-.*\.png$/);
  assert.equal(first.width, first.height);
  assert.ok(first.size > 10000);
  assert.ok(bright.average[0] + bright.average[1] + bright.average[2] > first.average[0] + first.average[1] + first.average[2]);
  await game.shot('photo-image');

  await click('[data-photo-tab="frame"]');
  await adjust('ratio', '4:3');
  await adjust('timer', 3);
  await click('[data-photo-action="capture"]');
  assert.equal(await visible('[data-photo-count]'), true);
  await waitFor(() => game.evaluate('window.photoDownloads.length === 3'));
  assert.equal(await visible('[data-photo-count]'), false);
  const timed = await game.evaluate('window.photoDownloads[2]');
  assert.ok(Math.abs(timed.width / timed.height - 4 / 3) < .002);
  await adjust('timer', 0);
  await game.evaluate(`(() => {
    window.photoPad = [];
    window.photoStick = [0, 0, 0, 0];
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{
      index: 0, id: 'Xbox Photo Test', connected: true, mapping: 'standard', axes: window.photoStick,
      buttons: Array.from({length: 17}, (_, i) => ({pressed: window.photoPad.includes(i), value: Number(window.photoPad.includes(i))})),
    }] });
  })()`);
  await game.sleep(280);
  const padAngle = await camera();
  await game.evaluate('window.photoStick[2] = .8');
  await waitFor(async () => changed((await camera()).rotation, padAngle.rotation));
  await game.evaluate('window.photoStick[2] = 0');
  const pad = async button => {
    await game.evaluate(`window.photoPad = [${button}]`);
    await game.sleep(240);
    await game.evaluate('window.photoPad = []');
    await game.sleep(160);
  };
  await pad(3);
  assert.equal(await visible('[data-photo-panel]'), false);
  await pad(1);
  await waitFor(() => visible('#pause-overlay'));
  assert.equal(await visible('#photo-mode'), false);
  assert.equal((await game.getState()).distance, paused.distance, 'the race stays frozen while composing and exporting');
  assert.deepEqual(await camera(), original, 'the gameplay camera is restored');
  await game.press('Escape', 250);
  await game.waitFor(state => state.mode === 'race');
  console.log('Photo mode: pause entry, player view, free flight, photographic settings, clean PNG, timer and gamepad exit verified.');
}
