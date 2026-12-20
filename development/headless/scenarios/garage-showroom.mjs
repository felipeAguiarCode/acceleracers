import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export default async function garage(game) {
  const click = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const visible = selector => game.evaluate(`!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
  const select = (selector, value) => game.evaluate(`(() => {
    const field = document.querySelector(${JSON.stringify(selector)});
    field.value = ${JSON.stringify(value)};
    if (!field.value) throw Error('Option not found');
    field.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  async function waitFor(condition, description) {
    const until = Date.now() + 20000;
    while (Date.now() < until) {
      const result = await (typeof condition === 'string' ? game.evaluate(condition) : condition());
      if (result) return result;
      await game.sleep(100);
    }
    throw Error(`Timed out waiting for ${description}`);
  }

  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('menus', 'mode');
  await game.press('ArrowLeft');
  const card = '[data-mode="garage"].selected';
  assert.ok(await visible(card));
  await click(card);
  await waitFor(() => visible('#garage-showroom'), 'Garage');
  await select('[data-showroom="brand"]', 'Lamborghini');
  await select('[data-showroom="model"]', 'lamborghini-diablo');
  await waitFor('!document.querySelector(\'[data-showroom="photo"]\').disabled', 'Diablo');
  assert.equal(await game.evaluate('localStorage.getItem("rosso-procedural-car")'), 'lamborghini-diablo');
  await select('[data-showroom-field="Skin"]', 'Corsa');
  const model = body => `(() => {
    let model;
    window.__rossoDebug.three().scene.traverseVisible(node => {
      if (!model && node.userData.originalVehicleSurface && node.name.includes('Diablo')) model = node;
    });
    if (model) { ${body} }
  })()`;
  await waitFor(model(`let match = false; model.traverseVisible(node => { if (node.material?.name === 'Corsa • body') match = true; }); return match;`), 'Corsa paint and livery');
  await click('[data-showroom-tab="parts"]');
  await game.shot('garage-parts');
  const rotation = name => model(`return model.getObjectByName(${JSON.stringify(name)})?.quaternion.toArray();`);
  const differs = (current, original) => current.some((value, i) => Math.abs(value - original[i]) > .08);
  async function move(name, action) {
    const original = await waitFor(rotation(name), name);
    await action();
    await waitFor(async () => differs(await game.evaluate(rotation(name)), original), `${name} motion`);
  }
  await move('Door_L', () => click('[data-showroom-part="doors"]'));
  await move('Engine', () => game.press('KeyJ'));
  const glass = model("return model.getObjectByName('Door_L')?.getObjectByName('Retractable glass')?.position.y;");
  const raised = await game.evaluate(glass);
  await click('[data-showroom-part="windows"]');
  await waitFor(async () => Math.abs((await game.evaluate(glass)) - raised) > .3, 'window opens');

  await game.evaluate(`(() => {
    let buttons = [], axes = [0, 0, 0, 0];
    window.garagePad = (next, sticks = [0, 0, 0, 0]) => { buttons = next; axes = sticks; };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [{
      index: 0, id: 'Xbox Test Controller', mapping: 'standard', connected: true, axes,
      buttons: Array.from({ length: 17 }, (_, index) => ({ pressed: buttons.includes(index), value: Number(buttons.includes(index)) })),
    }] });
  })()`);
  await game.sleep(200);
  await move('Popup_L', () => game.evaluate('window.garagePad([10, 13])'));
  await game.evaluate('window.garagePad([])');
  const position = () => game.evaluate('window.__rossoDebug.three().camera.position.toArray()');
  await click('[data-showroom-angle="top"]');
  await game.sleep(300);
  const overhead = await position();
  await click('[data-showroom-angle="studio"]');
  await waitFor(async () => differs(await position(), overhead), 'angle shortcut');
  const start = await position();
  await game.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 530, y: 355, button: 'left', buttons: 1, clickCount: 1 });
  await game.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 670, y: 380, button: 'left', buttons: 1 });
  await game.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 670, y: 380, button: 'left', clickCount: 1 });
  await waitFor(async () => differs(await position(), start), 'mouse orbit');
  const beforeWheel = await position();
  await game.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 530, y: 355, deltaX: 0, deltaY: -180 });
  await waitFor(async () => differs(await position(), beforeWheel), 'wheel zoom');
  const beforePinch = await position();
  await game.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, x: 500, y: 355 }, { id: 1, x: 640, y: 355 }] });
  await game.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 0, x: 460, y: 355 }, { id: 1, x: 690, y: 355 }] });
  await game.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await waitFor(async () => differs(await position(), beforePinch), 'pinch zoom');
  const beforePad = await position();
  await game.evaluate('window.garagePad([], [0, 0, .8, .2])');
  await waitFor(async () => differs(await position(), beforePad), 'right stick orbit');
  await game.evaluate('window.garagePad([])');
  await game.press('KeyZ');
  assert.equal(await visible('.gs-interface'), false);
  await click('[data-showroom="toggle"]');
  assert.equal(await visible('.gs-interface'), true);

  await click('[data-showroom-tab="setup"]');
  await click('[data-showroom-angle="studio"]');
  await game.sleep(400);
  await game.shot('garage-configuracao');
  await game.evaluate(`(() => {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = async function () {
      if (!this.hasAttribute('data-photo-download')) return click.call(this);
      const blob = await fetch(this.href).then(response => response.blob());
      const reader = new FileReader();
      reader.onload = () => { window.garageStill = reader.result; };
      reader.readAsDataURL(blob);
    };
  })()`);
  await game.press('KeyP');
  await waitFor(() => visible('#photo-mode'), 'studio Photo Mode');
  assert.equal(await visible('#garage-showroom'), false);
  assert.equal(await game.evaluate('document.querySelector(\'[data-photo-setting="camera"] option[value="player"]\').textContent'), 'Câmera do estúdio');
  await game.shot('garage-modo-foto');
  await click('[data-photo-action="capture"]');
  const still = await waitFor('window.garageStill', 'PNG export');
  assert.match(still, /^data:image\/png;base64,/);
  await writeFile(join(game.outDir, 'garage-foto.png'), Buffer.from(still.split(',')[1], 'base64'));
  await game.press('Escape');
  assert.equal(await visible('#garage-showroom'), true);
  assert.equal(await game.evaluate('document.querySelector(\'[data-showroom-field="Skin"]\').value'), 'Corsa');
  await click('[data-showroom-tab="parts"]');
  await move('Door_L', () => click('[data-showroom-part="doors"]'));
  await waitFor(async () => Math.abs((await game.evaluate(glass)) - raised) > .04, 'window position preserved after Photo Mode');
  await click('[data-showroom-part="windows"]');
  try {
    await waitFor(async () => Math.abs((await game.evaluate(glass)) - raised) < .02, 'window closes');
  } catch (error) {
    throw Error(`${error.message} (expected ${raised}, current ${await game.evaluate(glass)})`);
  }
  await game.press('Escape');
  assert.equal(await visible('#garage-showroom'), false);
  assert.ok(await visible(card));
  await game.shot('garage-card');
}
