// coin-key (R346; one credit a coin since R352): the coin key, 1 on the top row or the numpad, anywhere in the game.
// In order:
//   title (no driver saved): 1 → CREDIT 01 and still on the title (the coin is not also the "any key" that starts),
//   numpad 1 → 02; PRESS → the license, where 1 types (no coin); the name finished → MODE SELECT, seven coins → 09,
//   1 again → the box is full (MAX notice, no credit); CONTROLS: a key capture refuses 1 with its note and buys
//   nothing; a race (its start spent the reload's coin): 1 → 01 with the CREDIT notice at the bottom, the race going
//   on; the pause: 1 → 02 with the notice; the GOAL cover: 03 with the notice; the result: 1 → its counter follows,
//   no notice; R → the same race; TIME UP → CONTINUE?: 1 during the count → its counter and call follow and the count
//   goes on; GAME OVER: 1 → its counter follows (no notice).
// Each step logs the credits, where the game is, the notice and the active audio voices just after the key (the coin
// falling and the new-credits ring schedule more voices than the old chime). Captures of the notices.
import { clippedText, startRace, withStorage } from '../driver.mjs';

const CREDIT = `(() => {
  const shown = [...document.querySelectorAll('[data-r="credit"], #continue-screen .ct-credit')].filter(el => el.checkVisibility?.() && el.getBoundingClientRect().width > 0).map(el => el.textContent.trim());
  const notice = document.querySelector('.coin-notice');
  const visible = notice && notice.classList.contains('show') && Number(getComputedStyle(notice).opacity) > 0.05;
  return { shown, notice: visible ? notice.textContent : null, full: !!notice?.classList.contains('full') };
})()`;

export default async function coinKey(game) {
  const problems = [];
  const tag = `${game.width}x${game.height}`;
  const voices = async () => (await game.evaluate('window.__rossoCoast.audio?.()'))?.voices ?? null;
  const coins = async () => (await game.debug('continueState'))?.credits;
  const look = () => game.evaluate(CREDIT);
  /** One key, then what changed: credits (from the CONTINUE? host, which reads the box), voices, screen, notice. */
  async function step(label, code, { expect, notice = undefined, wait = 140 } = {}) {
    const before = await coins();
    const quiet = await voices();
    await game.press(code, wait);
    const after = await coins();
    const sound = await voices();
    const view = await look();
    const state = await game.getState();
    const where = state.mode === 'garage' ? `garage/${await game.screen()}` : state.mode;
    console.log(`${label}: ${code} → credits ${before} → ${after}; ${where}; counter ${JSON.stringify(view.shown)}; notice ${view.notice ?? '—'}; voices ${quiet} → ${sound}`);
    if (expect !== undefined && after !== expect) problems.push(`${label}: credits ${after}, expected ${expect}`);
    if (notice === false && view.notice) problems.push(`${label}: a notice where a counter is on screen`);
    if (typeof notice === 'string' && view.notice !== notice) problems.push(`${label}: notice ${view.notice}, expected ${notice}`);
    return { before, after, view, where, sound, quiet };
  }

  // Title with no driver saved (PRESS goes to the license).
  await game.sleep(800);
  await game.evaluate(`localStorage.removeItem('rosso-driver-name'); true`);
  await withStorage(game, { 'rosso-circuit': 'coast', 'rosso-course': 'free', 'rosso-game-type': 'challenge' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2600);
  if ((await game.screen()) !== 'title') throw new Error(`not on the title (${await game.screen()})`);
  // The first key also opens the audio device: the coin's voices come a moment later.
  const first = await step('title', 'Digit1', { expect: 1, notice: false, wait: 900 });
  const press = await game.evaluate(`document.querySelector('.cab-press')?.textContent`);
  const drop = await game.evaluate(`document.querySelector('.cab-coin')?.classList.contains('drop')`);
  console.log('title after the coin:', JSON.stringify({ press, drop, screen: await game.screen() }));
  if (first.where !== 'garage/title') problems.push(`the coin left the title (${first.where})`);
  if (!/TO START/.test(press ?? '') || !drop) problems.push('title: PRESS … TO START / coin drop missing');
  if (!(first.sound > first.quiet)) problems.push('title: no sound voices after the coin');
  await game.shot(`${tag}-01-title`);
  await step('title (numpad)', 'Numpad1', { expect: 2, notice: false });

  // The license: 1 types.
  await game.press('Enter', 1600);
  if ((await game.screen()) !== 'license') problems.push(`PRESS did not open the license (${await game.screen()})`);
  const typed = await step('license', 'Digit1', { expect: 2, wait: 300 });
  const name = await game.evaluate(`document.querySelector('[data-r="name"]')?.textContent.replace(/\\s+/g, '')`);
  console.log('license name after 1:', JSON.stringify(name));
  if (!/^1/.test(name ?? '')) problems.push(`the license did not get its 1 (${name})`);
  if (typed.after !== typed.before) problems.push('a coin went in on the license');
  for (const code of ['KeyC', 'KeyO', 'KeyI', 'KeyN']) await game.press(code, 200);
  await game.press('Enter', 2000);
  console.log('after the name:', await game.screen());

  // MODE SELECT: seven coins (one credit each, R352), then the box full.
  for (let credit = 3; credit <= 9; credit++) await step(`mode select (${credit})`, 'Digit1', { expect: credit, notice: false, wait: 260 });
  const full = await step('mode select (full)', 'Digit1', { expect: 9, notice: 'CREDIT 09 · MAX', wait: 250 });
  await game.shot(`${tag}-02-full`);
  if (!full.view.full) problems.push('full: the notice is not marked full');

  // CONTROLS: the capture refuses 1.
  for (let i = 0; i < 6; i++) {
    if (await game.evaluate(`document.querySelector('.cab-mode.selected')?.dataset.mode`) === 'controls') break;
    await game.press('ArrowRight', 450);
  }
  await game.press('Enter', 1500);
  await game.press('ArrowDown', 200);
  await game.press('ArrowDown', 200);
  await game.press('Enter', 300);
  const waiting = await game.evaluate(`document.querySelector('[data-r="ctlNote"]')?.textContent`);
  const capture = await step('controls capture', 'Digit1', { expect: 9, wait: 400 });
  const note = await game.evaluate(`document.querySelector('[data-r="ctlNote"]')?.textContent`);
  const throttle = await game.evaluate(`[...document.querySelectorAll('.cab-ctl-card[data-action="throttle"] .cab-ctl-chip b')].map(b => b.textContent)`);
  console.log('controls:', JSON.stringify({ waiting, note, throttle }));
  await game.shot(`${tag}-03-controls`);
  if (!/TECLA DA FICHA/.test(note ?? '')) problems.push(`CONTROLS did not refuse 1 (${note})`);
  if (throttle.includes('1')) problems.push('1 went onto an action');
  const cut = await clippedText(game, '.cab-ctl-note');
  if (cut.length) problems.push(`the CONTROLS note is cut: ${cut.join(' | ')}`);
  void capture;

  // A race (a reload empties the box: the start puts a coin in and spends a credit).
  await startRace(game, { circuit: 'coast', course: 'free' });
  await game.down('ArrowUp');
  await game.sleep(1500);
  const race = await step('race', 'Digit1', { expect: 1, notice: 'CREDIT 01', wait: 450 });
  await game.shot(`${tag}-04-race`);
  const going = await game.getState();
  if (race.where !== 'race' || going.mode !== 'race') problems.push(`the race stopped (${going.mode})`);
  await game.up('ArrowUp');

  // The pause.
  await game.press('Escape', 900);
  const paused = await step('pause', 'Digit1', { expect: 2, notice: 'CREDIT 02', wait: 450 });
  await game.shot(`${tag}-05-pause`);
  if (paused.where !== 'paused') problems.push(`not in the pause (${paused.where})`);
  await game.press('Escape', 900);

  // The GOAL's magazine cover has no counter: the notice; then the result sheet, with its own counter.
  await game.debug('finish', true);
  await game.sleep(4500);
  await step('cover shot', 'Digit1', { expect: 3, notice: 'CREDIT 03', wait: 450 });
  await game.shot(`${tag}-06-cover`);
  await game.press('Enter', 300);
  for (let i = 0; i < 40 && await game.evaluate(`document.querySelector('#result-overlay')?.classList.contains('hidden') !== false`); i++) await game.sleep(200);
  await game.sleep(4200);
  await step('result sheet', 'Digit1', { expect: 4, notice: false, wait: 400 });
  await game.shot(`${tag}-06-result`);
  await game.press('KeyR', 200);
  for (let i = 0; i < 150; i++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'race') break;
    await game.sleep(200);
  }
  console.log('after R:', (await game.getState()).mode, 'credits', await coins());

  // TIME UP → CONTINUE?: a coin during the count (R spent one: 3).
  await game.debug('finish', false);
  for (let i = 0; i < 60 && (await game.debug('continueState')).phase !== 'count'; i++) await game.sleep(150);
  const count = (await game.debug('continueState')).count;
  const during = await step('continue count', 'Digit1', { expect: 4, notice: false, wait: 400 });
  const after = await game.debug('continueState');
  console.log('continue after the coin:', JSON.stringify({ count, after: after.count, phase: after.phase, prompt: after.prompt }));
  await game.shot(`${tag}-07-continue`);
  if (after.phase !== 'count') problems.push(`the coin changed the count (${after.phase})`);
  void during;

  // GAME OVER (ESC hurries the count): its counter follows, no notice.
  for (let i = 0; i < 12 && (await game.debug('continueState')).phase === 'count'; i++) await game.press('Escape', 120);
  await game.sleep(400);
  const over = (await game.debug('continueState')).phase;
  const gameOver = await step(`game over (${over})`, 'Digit1', { expect: 5, notice: false, wait: 250 });
  await game.shot(`${tag}-08-gameover`);
  void gameOver;

  console.log('problems', problems.length ? `\n  ${problems.join('\n  ')}` : 'none');
  if (problems.length) throw new Error(`${problems.length} problem(s)`);
}
