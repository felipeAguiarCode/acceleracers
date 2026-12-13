// garage (R311): the car select's turntable garage. From the title to the car select, then captures the car turning
// (now, +3 s, +6 s), the next cars, switching manufacturers through Maker Select and the frames per second; any text cut inside
// the stats card and any sideways scroll of the menu. It all fits in the screen's 30 s SELECT TIME.
// R320: first the strip's loop: the cards in view reach both screen edges on a full-width bar, the first car has the last
// one on its left, ← from the first car goes to the last with no card flying across the screen (the largest move of a
// visible card in one frame, against the slot's width), and the ≫ arrow comes back to the first.
// options: --steps=2 (cars to step through) --makers=3 (manufacturers to visit, a capture each)
import { clippedText, withStorage } from '../driver.mjs';

const stripState = game => game.evaluate(`(() => {
  const cards = [...document.querySelectorAll('#garage .cab-strip-card')];
  const shown = cards.filter(card => getComputedStyle(card).visibility !== 'hidden');
  const rects = shown.map(card => card.getBoundingClientRect()).filter(rect => rect.right > 0 && rect.left < innerWidth);
  const strip = document.querySelector('#garage .cab-strip');
  const bar = strip ? strip.getBoundingClientRect() : null;
  const at = slot => cards.findIndex(card => card.dataset.slot === String(slot));
  const arrows = [...document.querySelectorAll('#garage .cab-strip .cab-arrow')].map(arrow => { const r = arrow.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
  return {
    count: cards.length, selected: cards.findIndex(card => card.classList.contains('selected')),
    inView: rects.length, left: Math.round(Math.min(...rects.map(r => r.left))), right: Math.round(Math.max(...rects.map(r => r.right))),
    width: innerWidth, bar: bar && [Math.round(bar.left), Math.round(bar.right)], barLine: strip ? getComputedStyle(strip, '::before').width : null,
    leftOfSelected: at(-1), rightOfSelected: at(1), arrows,
    slotPx: Math.round(Math.min(innerHeight, innerWidth * 1.7778) / 100 * 14.8),
  };
})()`);

const watchFlight = game => game.evaluate(`(window.__stripFlight = new Promise(resolve => {
  const cards = [...document.querySelectorAll('#garage .cab-strip-card')];
  const x = card => getComputedStyle(card).visibility === 'hidden' ? null : card.getBoundingClientRect().left;
  let last = cards.map(x), maxStep = 0, frames = 0;
  const t0 = performance.now();
  const step = () => {
    const now = cards.map(x);
    now.forEach((value, i) => { if (value !== null && last[i] !== null) maxStep = Math.max(maxStep, Math.abs(value - last[i])); });
    last = now; frames++;
    if (performance.now() - t0 < 700) requestAnimationFrame(step); else resolve({ maxStep: Math.round(maxStep), frames });
  };
  requestAnimationFrame(step);
}), true)`);

/** R320: the looping full-width strip. */
async function stripLoop(game) {
  const failures = [];
  let state = await stripState(game);
  // To the first car of the list, the short way round.
  const steps = state.selected > state.count / 2 ? state.count - state.selected : -state.selected;
  for (let i = 0; i < Math.abs(steps); i++) await game.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft', 110);
  await game.sleep(500);
  state = await stripState(game);
  console.log('strip at the first car', JSON.stringify(state));
  await game.shot('strip-1-first');
  if (state.selected !== 0) failures.push(`not at the first car (${state.selected})`);
  if (state.leftOfSelected !== state.count - 1) failures.push(`the last car is not left of the first (${state.leftOfSelected})`);
  if (state.left > 0 || state.right < state.width) failures.push(`the cards do not reach both edges (${state.left}…${state.right} of ${state.width})`);
  if (!state.bar || state.bar[0] > 0 || state.bar[1] < state.width) failures.push(`the bar is not full width (${state.bar})`);
  await watchFlight(game);
  await game.tap('ArrowLeft', 60);
  await game.sleep(120);
  await game.shot('strip-2-wrap');
  const flight = await game.evaluate('window.__stripFlight');
  state = await stripState(game);
  console.log('strip ← from the first', JSON.stringify({ ...flight, selected: state.selected, left: state.left, right: state.right }));
  if (state.selected !== state.count - 1) failures.push(`← from the first did not go to the last (${state.selected})`);
  // A normal slide is one slot (plus the chosen card's growth), even when the car swap leaves only a few frames for it;
  // a card going round the loop on screen would cross dozens of slots.
  if (flight.maxStep > 2 * state.slotPx) failures.push(`a card flew across the screen (${flight.maxStep} px in a frame, slot ${state.slotPx} px)`);
  if (state.left > 0 || state.right < state.width) failures.push(`after the wrap the cards do not reach both edges (${state.left}…${state.right})`);
  const next = await game.evaluate(`(() => { const r = document.querySelector('#garage .cab-strip .cab-arrow.next')?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await game.send('Input.dispatchMouseEvent', { type, x: next.x, y: next.y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  await game.sleep(500);
  state = await stripState(game);
  console.log('strip ≫ click', JSON.stringify({ selected: state.selected }));
  if (state.selected !== 0) failures.push(`the ≫ arrow did not loop back to the first (${state.selected})`);
  await game.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none', buttons: 0, clickCount: 0 });
  return failures;
}

export default async function garage(game, { steps = '2', makers = '3' } = {}) {
  await game.sleep(1000);
  await withStorage(game, { 'rosso-circuit': 'coast', 'rosso-course': 'free', 'rosso-driver-name': 'TESTE', 'rosso-game-type': 'challenge' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  for (let i = 0; i < 10 && await game.screen() !== 'car'; i++) await game.press('Enter', 2200);
  if (await game.screen() !== 'car') throw new Error(`did not reach the car select (at ${await game.screen()})`);
  await game.sleep(600);
  const loopFailures = await stripLoop(game);
  for (const t of [0, 3, 6]) {
    if (t) await game.sleep(3000);
    await game.shot(`car-turn-${t}s`);
  }
  const stats = (await game.getState()).renderer;
  console.log('fps on the car select', await game.fps(3000), 'calls', stats.calls, 'tris', stats.triangles);
  // R320: the strip's own cost, same moment: the FPS with it hidden, then shown again.
  await game.evaluate(`document.querySelector('#garage .cab-strip').style.display = 'none'`);
  const hidden = await game.fps(3000);
  await game.evaluate(`document.querySelector('#garage .cab-strip').style.display = ''`);
  console.log('fps strip hidden', hidden, 'shown again', await game.fps(3000));
  for (let i = 1; i <= Number(steps); i++) {
    await game.press('ArrowRight', 1800);
    await game.shot(`car-next-${i}`);
  }
  for (let i = 1; i <= Number(makers); i++) {
    const brands = () => game.evaluate("[...new Set(Array.from(document.querySelectorAll('.cab-strip-card'), card => card.dataset.brand))]");
    const before = await brands();
    await game.press('KeyE', 200);
    if (before.length !== 1 || (await brands())[0] !== before[0]) throw Error('Shoulder navigation changed manufacturer inside the showroom');
    await game.evaluate("document.querySelector('[data-return-maker]').click()");
    await game.sleep(900);
    if (await game.screen() !== 'maker') throw Error('Back from the showroom did not open Maker Select');
    await game.press('ArrowRight', 350);
    await game.press('Enter', 1100);
    if (await game.screen() !== 'car' || (await brands()).length !== 1 || (await brands())[0] === before[0]) throw Error('Manufacturer confirmation did not open its own showroom');
    await game.shot(`maker-next-${i}`);
  }
  // Still on the car select (its 30 s SELECT TIME would take the car and move on, and the checks below would read nothing).
  if (await game.screen() !== 'car') loopFailures.push(`the SELECT TIME ran out before the end (at ${await game.screen()}): fewer --makers`);
  // The whole menu must never scroll sideways (R311: the maker tab row used to drag it along in 4:3).
  console.log('menu scrolled', await game.evaluate(`document.getElementById('garage').scrollLeft + document.scrollingElement.scrollLeft`));
  const cut = await clippedText(game, '.cab-spec');
  console.log('stats card', cut.length ? `\n  ${cut.join('\n  ')}` : 'ok');
  // R313: the short model name over every card of the strip, measured in the card's own width (all 49, not only the
  // ones in view): wider than its card, or touching the next card's name, is a fail.
  const names = await game.evaluate(`(() => {
    const cards = [...document.querySelectorAll('.cab-strip-card')];
    const rows = cards.map(card => {
      const name = card.querySelector('.cab-strip-name');
      return { name: name?.textContent ?? '', width: name?.scrollWidth ?? 0, card: card.offsetWidth, gap: parseFloat(getComputedStyle(card.parentElement).columnGap) || 0, box: name ? getComputedStyle(name).backgroundColor : '' };
    });
    const widest = rows.reduce((a, b) => (b.width / b.card > a.width / a.card ? b : a), rows[0]);
    return { count: rows.length, missing: rows.filter(row => !row.name).length, over: rows.filter(row => row.width > row.card).map(row => row.name + ' ' + row.width + '/' + row.card), touching: rows.filter(row => row.width > row.card + row.gap).length, boxed: rows.filter(row => row.box !== 'rgba(0, 0, 0, 0)').length, widest: widest && widest.name + ' ' + widest.width + '/' + widest.card + ' px' };
  })()`);
  console.log('strip names', JSON.stringify(names));
  if (names.missing || names.over.length || names.boxed) loopFailures.push(`strip names: ${JSON.stringify(names)}`);
  console.log('summary', JSON.stringify({ failures: loopFailures }));
  if (loopFailures.length) throw new Error(loopFailures.join(' | '));
}
