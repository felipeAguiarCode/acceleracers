// controls (R336): the CONTROLS screen of the main menu. From MODE SELECT: the keyboard cards, a key remapped (and one
// taken from another action, which trades places), a refusal (another action's only key into an empty slot), DEL,
// PADRÃO; then JOYSTICK with a fake pad (Xbox, then a DualSense id): a button mapped with the pad itself (A starts the
// wait, LB is pressed), the unsaved-changes question on ESC, SALVAR, a reload, the saved keys back on the screen and in
// a race (the new throttle key drives, the old one no longer does). Text clipped at the screen's edges on each shot.
// options: --race=false skips the race check.
import { clippedText, startRace, withStorage } from '../driver.mjs';

const FAKE_PAD = `(() => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
  window.__fakePad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [window.__fakePad] });
  return true;
})()`;

/** What the screen shows: device, tabs, the chips of every card, the note, SALVAR's mark, the question. */
const READ = `(() => {
  const root = document.querySelector('.cab-ctl');
  if (!root) return null;
  const cards = {};
  for (const card of root.querySelectorAll('.cab-ctl-card')) cards[card.dataset.action] = [...card.querySelectorAll('.cab-ctl-chip b')].map(b => b.textContent);
  const selected = root.querySelector('.cab-ctl-chip.selected');
  return {
    device: root.dataset.device,
    on: root.querySelector('.cab-ctl-tab.on')?.dataset.device,
    inUse: root.querySelector('.cab-ctl-tab.inuse')?.dataset.device ?? null,
    pad: root.querySelector('[data-r="ctlPadText"]')?.textContent,
    cards,
    focus: selected ? selected.closest('.cab-ctl-card').dataset.action + '#' + selected.dataset.ctlSlot : (root.querySelector('.selected')?.className ?? ''),
    note: root.querySelector('[data-r="ctlNote"]')?.textContent,
    dirty: root.querySelector('[data-button="save"]')?.classList.contains('dirty'),
    changed: root.querySelectorAll('.cab-ctl-chip.changed').length,
    question: !root.querySelector('[data-r="ctlModal"]')?.hidden,
  };
})()`;

const STORAGE = `JSON.stringify({ bindings: localStorage.getItem('rosso-bindings'), pad: localStorage.getItem('rosso-pad-bindings'), device: localStorage.getItem('rosso-input-device') })`;

export default async function controls(game, { race = 'true' } = {}) {
  const tag = `${game.width}x${game.height}`;
  const report = (label, value) => console.log(`${label}:`, typeof value === 'string' ? value : JSON.stringify(value));
  const read = () => game.evaluate(READ);
  const clipped = async name => {
    const lines = await clippedText(game, '#garage', { boxSelector: 'body', ignore: ['.cab-watermark', '.cab-timer-ghost'] });
    // Inside the cards too: a label or a chip cut by its own card.
    for (const box of ['.cab-ctl-head', '.cab-ctl-cards', '.cab-ctl-buttons', '.cab-ctl-note']) lines.push(...(await clippedText(game, box)).map(line => `[${box}] ${line}`));
    console.log(`clipped ${name}:`, lines.length ? `\n  ${lines.join('\n  ')}` : 'ok');
  };
  const padPress = async (index, hold = 140) => {
    await game.evaluate(`(() => { const b = window.__fakePad.buttons[${index}]; b.pressed = true; b.value = 1; window.__fakePad.timestamp++; return true; })()`);
    await game.sleep(hold);
    await game.evaluate(`(() => { const b = window.__fakePad.buttons[${index}]; b.pressed = false; b.value = 0; window.__fakePad.timestamp++; return true; })()`);
    await game.sleep(220);
  };

  await game.sleep(800);
  await game.evaluate(`localStorage.removeItem('rosso-bindings'); localStorage.removeItem('rosso-pad-bindings'); localStorage.removeItem('rosso-input-device'); true`);
  await withStorage(game, { 'rosso-driver-name': 'TESTE', 'rosso-circuit': 'coast', 'rosso-course': 'free' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  const toControls = async () => {
    for (let i = 0; i < 6; i++) {
      if (await game.evaluate(`document.querySelector('.cab-mode.selected')?.dataset.mode`) === 'controls') break;
      await game.press('ArrowRight', 450);
    }
    report('mode medallion', await game.evaluate(`(() => { const m = document.querySelector('.cab-mode.selected'); return m ? m.dataset.mode + ' · ' + m.textContent.replace(/\\s+/g, ' ').trim() : null; })()`));
    await game.press('Enter', 1500);
    report('screen', await game.screen());
  };
  await toControls();
  report('opened', await read());
  await game.shot(`${tag}-01-keyboard`);
  await clipped('keyboard');

  // ACELERAR (third card), first chip: I instead of ↑.
  await game.press('ArrowDown', 200);
  await game.press('ArrowDown', 200);
  await game.press('Enter', 300);
  report('waiting', await read());
  await game.shot(`${tag}-02-waiting`);
  await game.press('KeyI', 400);
  report('throttle ← I', await read());
  // Second chip: Z, which was FREAR's: the two trade (FREAR gets X).
  await game.press('ArrowRight', 200);
  await game.press('Enter', 300);
  await game.press('KeyZ', 400);
  const traded = await read();
  report('throttle ← Z (trade)', { throttle: traded.cards.throttle, brake: traded.cards.brake, note: traded.note, changed: traded.changed });
  await game.shot(`${tag}-03-traded`);
  // → past the card crosses to the other column, same row: CÂMERA. Its second chip (empty) ← ESPAÇO, the TOQUE DE
  // DRIFT's only key: refused.
  await game.press('ArrowRight', 200);
  await game.press('ArrowRight', 200);
  report('focus after crossing', (await read()).focus);
  await game.press('ArrowRight', 200);
  await game.press('Enter', 300);
  await game.press('Space', 400);
  const refused = await read();
  report('camera#1 ← ESPAÇO (refused)', { focus: refused.focus, camera: refused.cards.camera, driftTap: refused.cards.driftTap, note: refused.note });
  // DEL on CÂMERA's only key: refused; on the throttle's third chip (W): emptied.
  await game.press('ArrowLeft', 200);
  await game.press('Delete', 300);
  report('DEL camera#0', { camera: (await read()).cards.camera, note: (await read()).note });
  await game.evaluate(`document.querySelector('.cab-ctl-card[data-action="throttle"] [data-ctl-slot="2"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); true`);
  await game.sleep(300);
  report('right click throttle#2', { throttle: (await read()).cards.throttle, note: (await read()).note });
  // A capture cancelled with ESC changes nothing.
  await game.press('Enter', 300);
  await game.press('Escape', 400);
  report('ESC during wait', { camera: (await read()).cards.camera, note: (await read()).note, screen: await game.screen() });
  // PADRÃO with the mouse: the keyboard draft back to the factory keys.
  await game.evaluate(`document.querySelector('[data-button="defaults"]').click(); true`);
  await game.sleep(400);
  const factory = await read();
  report('PADRÃO', { throttle: factory.cards.throttle, brake: factory.cards.brake, note: factory.note, dirty: factory.dirty });
  // The remap again, with the mouse this time (a click on the chip, then the key).
  await game.evaluate(`document.querySelector('.cab-ctl-card[data-action="throttle"] [data-ctl-slot="0"]').click(); true`);
  await game.sleep(300);
  await game.press('KeyI', 400);
  report('throttle ← I (mouse)', (await read()).cards.throttle);

  // JOYSTICK: no pad yet, then a fake Xbox pad.
  await game.press('KeyE', 900);
  report('joystick, no pad', await read());
  await game.shot(`${tag}-04-joystick-nopad`);
  await game.evaluate(FAKE_PAD);
  await game.sleep(900);
  report('joystick, xbox', await read());
  await game.shot(`${tag}-05-joystick-xbox`);
  await clipped('joystick');
  // With the pad: D-pad down to ACELERAR's second chip? The cursor starts on ACELERAR #0; A starts the wait, LB binds.
  await padPress(15);   // D-pad right: ACELERAR #1 (A)
  await padPress(14);   // back to #0 (RT)
  await padPress(0);    // A: wait for a button
  report('pad waiting', (await read()).note);
  await padPress(4);    // LB
  const padMapped = await read();
  report('pad throttle ← LB', { throttle: padMapped.cards.throttle, note: padMapped.note });
  // LB again, into REDUZIR MARCHA (B; the other column, same row): taken from ACELERAR, which gets B (the trade).
  await padPress(15);   // ACELERAR #1
  await padPress(15);   // other column: REDUZIR MARCHA #0
  await padPress(0);
  await padPress(4);
  const padTraded = await read();
  report('pad shiftDown ← LB (trade)', { focus: padTraded.focus, throttle: padTraded.cards.throttle, shiftDown: padTraded.cards.shiftDown, note: padTraded.note });
  // A DualSense: PlayStation names.
  await game.evaluate(`window.__fakePad.id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'; true`);
  await game.sleep(900);
  const sony = await read();
  report('joystick, dualsense', { pad: sony.pad, throttle: sony.cards.throttle, shiftDown: sony.cards.shiftDown, menus: sony.cards.menus });
  await game.shot(`${tag}-06-joystick-ps`);

  // ESC with changes: the question; ESC again stays.
  await game.press('Escape', 500);
  report('ESC with changes', { question: (await read()).question, screen: await game.screen() });
  await game.shot(`${tag}-07-question`);
  await clipped('question');
  await game.press('Escape', 400);
  report('ESC on the question', { question: (await read()).question, screen: await game.screen() });

  // SALVAR (mouse), then the storage.
  await game.evaluate(`document.querySelector('[data-button="save"]').click(); true`);
  await game.sleep(500);
  const saved = await read();
  report('SALVAR', { note: saved.note, dirty: saved.dirty, inUse: saved.inUse, changed: saved.changed });
  report('storage', await game.evaluate(STORAGE));
  await game.shot(`${tag}-08-saved`);
  // TÉCNICAS: the drift guide HOW TO PLAY used to open, with the saved keys.
  await game.evaluate(`document.querySelector('[data-button="guide"]').click(); true`);
  await game.sleep(500);
  report('TÉCNICAS', await game.evaluate(`(() => { const d = document.getElementById('info-dialog'); const kbd = [...d.querySelectorAll('.control-grid kbd')].map(k => k.textContent); return { open: d.open, eyebrow: d.querySelector('.eyebrow')?.textContent, throttleKeys: kbd[0], padThrottle: kbd[8] }; })()`));
  await game.press('Escape', 500);
  report('guide closed', await game.evaluate(`!document.getElementById('info-dialog').open`));
  await game.press('Escape', 1500);
  report('ESC after saving', await game.screen());
  report('errors before reload', (await game.errors()).length);

  // Reload: the saved keys come back on the screen.
  await game.navigate();
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);
  await game.evaluate(FAKE_PAD);
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  await toControls();
  const reloaded = await read();
  report('after reload', { device: reloaded.device, inUse: reloaded.inUse, throttle: reloaded.cards.throttle, shiftDown: reloaded.cards.shiftDown, dirty: reloaded.dirty });
  await game.press('KeyQ', 700);
  report('after reload, keyboard', (await read()).cards.throttle);
  // Back with the device tab changed but nothing kept: DESCARTAR.
  await game.press('Escape', 500);
  await game.press('ArrowRight', 200);
  await game.press('Enter', 1500);
  report('DESCARTAR', { screen: await game.screen(), storage: await game.evaluate(STORAGE) });
  report('errors', (await game.errors()).length);

  if (race === 'false') return;
  // In a race: I drives, ↑ no longer does.
  await startRace(game, { circuit: 'coast', course: 'free' });
  await game.sleep(1500);
  await game.down('ArrowUp');
  await game.sleep(2500);
  await game.up('ArrowUp');
  const byArrow = (await game.getState()).speed;
  await game.down('KeyI');
  await game.sleep(2500);
  await game.up('KeyI');
  const byI = (await game.getState()).speed;
  report('race speed km/h', { afterArrowUp: Math.round(byArrow), afterI: Math.round(byI) });
  report('errors at the end', (await game.errors()).length);
}
