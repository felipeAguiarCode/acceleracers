// continue: the arcade CONTINUE? after a loss (R337). A TIME UP and a lost duel open it; it counts 9 → 0 one number
// a second with its music; ENTER with a credit runs the same race again (the duel: the same rival); with no credit
// the first ENTER drops a coin in and the second continues; left alone it shows GAME OVER and goes to MODE SELECT.
// Each screen is checked for text cut by the window and for blocks overlapping each other.
// options: --rival=naomi --full=true (false: only the screens, the count hurried with ESC, for other resolutions)
import { clippedText, startRace } from '../driver.mjs';

const BLOCKS = ['.ct-slam', '.ct-tag', '.ct-over', '.ct-ask', '.ct-count', '.ct-credit', '.ct-rival', '.ct-score', '.ct-keys', '.ct-final'];

/** Visible blocks whose boxes overlap (the ring's square counts as the count's box). */
async function overlaps(game) {
  return game.evaluate(`(() => {
    const boxes = ${JSON.stringify(BLOCKS)}.map(sel => [sel, document.querySelector('#continue-screen ' + sel)])
      .filter(([, el]) => el && el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0)
      .map(([sel, el]) => [sel, el.getBoundingClientRect()]);
    const out = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, ra] = boxes[i], [b, rb] = boxes[j];
      const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (x > 1 && y > 1) out.push(a + ' × ' + b + ' ' + x.toFixed(0) + '×' + y.toFixed(0) + 'px');
    }
    return out;
  })()`);
}

async function check(game, label) {
  const cut = await clippedText(game, '#continue-screen', { boxSelector: 'body' });
  const over = await overlaps(game);
  console.log(`${label}: clipped ${cut.length ? cut.join(' | ') : 'ok'}; overlaps ${over.length ? over.join(' | ') : 'none'}`);
  return cut.length + over.length;
}

const view = game => game.debug('continueState');
const music = async game => (await game.evaluate('window.__rossoCoast.audio()'))?.continue ?? null;

async function waitFor(game, test, timeout = 10000, step = 100) {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await test();
    if (value) return value;
    if (Date.now() > end) return null;
    await game.sleep(step);
  }
}

/** From a started duel to its 'duel' phase (loading, arrival, VS skipped). */
async function toDuel(game) {
  for (let i = 0; i < 400; i++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'arrival') await game.debug('battleSkipArrival');
    if (state.mode === 'versus') await game.debug('battleSkipVersus');
    if (state.mode === 'race') {
      const duel = await game.debug('battleState');
      if (duel?.phase === 'duel') return duel;
    }
    await game.sleep(200);
  }
  throw new Error('the duel did not start');
}

/** ENTER on the count: the race (or duel) starts again behind the LET'S RACE shutter. */
async function continueNow(game, label) {
  const before = await view(game);
  await game.press('Enter', 150);
  const after = await view(game);
  console.log(`${label}: ENTER at ${before.count} with ${before.credits} credit(s) → phase ${after.phase}, credits ${after.credits}`);
  const started = await waitFor(game, async () => { const s = await game.getState(); if (s.loading) await game.debug('skipLoading'); return (s.mode === 'countdown' || s.mode === 'race' || s.mode === 'arrival' || s.mode === 'versus') && s; }, 30000, 200);
  const closed = await view(game);
  console.log(`${label}: race again (mode ${started?.mode}, ${started ? Math.round(started.distance) : '?'} m), screen open ${closed.open}`);
  return after.credits;
}

export default async function continueScenario(game, { rival = 'naomi', full = 'true' } = {}) {
  const thorough = full !== 'false';
  let problems = 0;
  await startRace(game, { circuit: 'coast', course: 'free' });
  // R352: a coin is one credit, and the start spent it: two coins (the coin key) give the two credits the flow below
  // spends, as the old three-credit coin left after the start.
  for (let coin = 0; coin < 2; coin++) await game.press('Digit1', 350);
  console.log('credits after the start', (await view(game)).credits);

  // 1) TIME UP.
  await game.debug('finish', false);
  await game.sleep(500);
  console.log('time up', JSON.stringify(await view(game)));
  await game.shot('timeup-banner');
  problems += await check(game, 'time up banner');
  await waitFor(game, async () => (await view(game)).phase === 'count');
  await game.sleep(350);
  await game.shot('timeup-count');
  problems += await check(game, 'time up count');
  if (thorough) {
    // One number a second: the times the number changes.
    const changes = [];
    let last = (await view(game)).count;
    const t0 = Date.now();
    while (Date.now() - t0 < 4200) {
      const now = await view(game);
      if (now.count !== last) { changes.push([now.count, Date.now() - t0]); last = now.count; }
      await game.sleep(40);
    }
    const gaps = changes.slice(1).map(([, at], index) => at - changes[index][1]);
    console.log('numbers', changes.map(([n, at]) => `${n}@${at}ms`).join(' '), 'gaps', gaps.join('/'));
    console.log('music at', last, JSON.stringify(await music(game)));
    await waitFor(game, async () => (await view(game)).count <= 3, 6000);
    await game.sleep(400);
    await game.shot('timeup-late');
    console.log('music late', JSON.stringify(await music(game)));
  }
  await continueNow(game, 'time up');
  await waitFor(game, async () => (await game.getState()).mode === 'race', 30000, 200);

  // 2) A lost duel, continued with a credit: the same rival again.
  await game.debug('battle', { rival, rule: 'sp', course: 'free', difficulty: 'normal', distance: 'full' });
  const duel = await toDuel(game);
  await game.debug('battleEnd', 1, 'sp-zero');
  await waitFor(game, async () => (await view(game)).open);
  await game.sleep(500);
  await game.shot('duel-banner');
  problems += await check(game, 'duel banner');
  await waitFor(game, async () => (await view(game)).phase === 'count');
  await game.sleep(700);
  await game.shot('duel-count');
  problems += await check(game, 'duel count');
  console.log('duel', JSON.stringify(await view(game)), 'rival on screen', await game.evaluate(`document.querySelector('#continue-screen [data-face]')?.dataset.face ?? null`));

  if (!thorough) {
    // Other resolutions: hurry to GAME OVER with ESC and check it, then MODE SELECT.
    // ESC only while it counts: one more lands in MODE SELECT and goes back to the title.
    for (let i = 0; i < 12 && (await view(game)).phase === 'count'; i++) await game.press('Escape', 120);
    await game.sleep(700);
    await game.shot('gameover');
    problems += await check(game, 'game over');
    await waitFor(game, async () => (await game.getState()).mode === 'garage', 8000);
    console.log('after GAME OVER: mode', (await game.getState()).mode, 'screen', await game.screen());
    console.log(`problems ${problems}`);
    return;
  }

  let credits = await continueNow(game, 'duel');
  const again = await toDuel(game);
  console.log(`duel again: rival car ${again.rival.car} (before ${duel.rival.car}), same ${again.rival.car === duel.rival.car}`);

  // 3) No credit left: the first ENTER drops a coin in, the second continues.
  while (credits > 0) {
    // Spend what is left on CONTINUEs until the box is empty.
    await game.debug('battleEnd', 1, 'distance');
    await waitFor(game, async () => (await view(game)).phase === 'count');
    credits = await continueNow(game, 'spend');
    await toDuel(game);
  }
  await game.debug('battleEnd', 1, 'left-behind');
  await waitFor(game, async () => (await view(game)).phase === 'count');
  await game.sleep(500);
  console.log('no credit', JSON.stringify(await view(game)));
  await game.shot('nocredit-count');
  problems += await check(game, 'no credit');
  await game.press('Enter', 400);
  console.log('after the coin', JSON.stringify(await view(game)));
  await game.shot('nocredit-coin');
  await continueNow(game, 'after the coin');
  await toDuel(game);

  // 4) Left alone: 9 → 0, GAME OVER, MODE SELECT.
  await game.debug('battleEnd', 1, 'sp-zero');
  await waitFor(game, async () => (await view(game)).open, 8000, 50);
  const opened = Date.now();
  await waitFor(game, async () => (await view(game)).phase === 'gameover', 16000, 100);
  const overAt = Date.now() - opened;
  await game.sleep(900);
  await game.shot('gameover');
  problems += await check(game, 'game over');
  console.log('game over music', JSON.stringify(await music(game)));
  await waitFor(game, async () => (await game.getState()).mode === 'garage', 8000);
  const garageAt = Date.now() - opened;
  await game.sleep(1500);
  console.log(`left alone: GAME OVER after ${overAt} ms, MODE SELECT after ${garageAt} ms; mode ${(await game.getState()).mode}, screen ${await game.screen()}, continue open ${(await view(game)).open}`);
  await game.shot('mode-select');
  console.log(`problems ${problems}`);
}
