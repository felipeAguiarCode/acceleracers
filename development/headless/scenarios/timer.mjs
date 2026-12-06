// timer (R317): the menus' SELECT TIME clock with the cabinets' effects. Opens the MODE SELECT (40 s) and stays there
// until the clock runs out, reading the clock as it goes: the spin-in when the screen opens, the red arc (--left), the
// count animation on a new second (the number's punch, the afterimage, the light's lap), the hurry of the last ten
// seconds (bigger punch, ring flash), the red of the last five, the shake of the last three and the flash at zero,
// after which the cabinet must take the choice (the ARCADE MODE screen opens). Screenshots of each moment.
// No options. Takes about 50 s.
import { withStorage } from '../driver.mjs';

const read = game => game.evaluate(`(() => {
  const clock = document.querySelector('#garage .cab-timer');
  if (!clock) return null;
  const time = clock.querySelector('[data-r="time"]');
  const ghost = clock.querySelector('[data-r="timeGhost"]');
  return {
    screen: document.getElementById('garage')?.dataset.screen ?? null,
    time: time?.textContent ?? null,
    ghost: ghost?.textContent ?? null,
    left: getComputedStyle(clock).getPropertyValue('--left').trim(),
    classes: [...clock.classList].filter(name => name !== 'cab-timer').join(' '),
    scale: time ? getComputedStyle(time).scale : null,
    ghostOpacity: ghost ? Number(getComputedStyle(ghost).opacity).toFixed(2) : null,
    running: clock.getAnimations({ subtree: true }).filter(a => a.playState === 'running').map(a => a.animationName).sort().join(' '),
  };
})()`);

/** Waits for the next second on the clock and returns the state `after` ms past it (or null if the screen changed). */
async function nextCount(game, after) {
  const start = await read(game);
  for (let i = 0; i < 200; i++) {
    await game.sleep(15);
    const now = await read(game);
    if (!now || now.screen !== 'mode') return null;
    if (now.time !== start.time) {
      if (after) await game.sleep(after);
      return read(game);
    }
  }
  return null;
}

async function untilTime(game, seconds) {
  for (let i = 0; i < 600; i++) {
    const now = await read(game);
    if (!now || now.screen !== 'mode') return now;
    if (Number(now.time) <= seconds) return now;
    await game.sleep(100);
  }
  return read(game);
}

export default async function timer(game) {
  const failures = [];
  const log = (label, value) => console.log(label, JSON.stringify(value));
  await game.sleep(1000);
  await withStorage(game, { 'rosso-circuit': 'coast', 'rosso-course': 'free', 'rosso-driver-name': 'TESTE', 'rosso-game-type': 'challenge' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);
  await game.press('Enter', 900);
  await game.press('Enter', 250);
  for (let i = 0; i < 20 && await game.screen() !== 'mode'; i++) await game.sleep(100);
  if (await game.screen() !== 'mode') throw new Error(`did not reach the mode select (at ${await game.screen()})`);

  // Opening: the clock spins in.
  const open = await read(game);
  log('open', open);
  await game.shot('timer-1-open');
  if (!open.running.includes('wm-timer-in')) failures.push(`no spin-in when the screen opens (${open.running})`);

  // A count: the new number punches in, the old one is the afterimage, the light starts its lap.
  const punch = await nextCount(game, 40);
  log('count +40ms', punch);
  await game.shot('timer-2-count');
  await game.sleep(400);
  const settled = await read(game);
  log('count +440ms', settled);
  if (!punch) failures.push('no count');
  else {
    if (!(Number(punch.scale) > 1.05)) failures.push(`the new number did not punch in (scale ${punch.scale})`);
    if (punch.ghost !== String(Number(punch.time) + 1)) failures.push(`the afterimage is not the previous number (${punch.ghost} after ${punch.time})`);
    if (!/wm-count-in\b/.test(punch.running) || !/wm-count-out/.test(punch.running) || !/wm-timer-spark/.test(punch.running)) failures.push(`count animations missing (${punch.running})`);
    if (/hurry|low|last/.test(punch.classes)) failures.push(`hurry too early (${punch.classes})`);
  }
  if (settled && (settled.scale !== 'none' && Math.abs(Number(settled.scale) - 1) > 0.01)) failures.push(`the number did not settle (scale ${settled.scale})`);
  if (settled && Number(settled.ghostOpacity) > 0.05) failures.push(`the afterimage did not fade (${settled.ghostOpacity})`);
  const arcBefore = Number(settled?.left);
  if (!(arcBefore > 0.85 && arcBefore < 1)) failures.push(`the arc does not show the time left (${settled?.left})`);

  // The last ten seconds: hurry.
  await untilTime(game, 10);
  const hurry = await nextCount(game, 60);
  log('hurry +60ms', hurry);
  await game.shot('timer-3-hurry');
  if (!hurry || !/hurry/.test(hurry.classes)) failures.push(`no hurry in the last ten seconds (${hurry?.classes})`);
  else {
    if (!/wm-count-in-hurry/.test(hurry.running) || !/wm-timer-flash/.test(hurry.running)) failures.push(`hurry animations missing (${hurry.running})`);
    if (!(Number(hurry.left) < 0.26)) failures.push(`the arc did not empty (${hurry.left} at ${hurry.time} s)`);
  }
  console.log('fps in the hurry', await game.fps(2000));

  // The last five (red) and the last three (shake).
  await untilTime(game, 4);
  const last = await nextCount(game, 60);
  log('last +60ms', last);
  await game.shot('timer-4-last');
  if (!last || !/low/.test(last.classes) || !/last/.test(last.classes)) failures.push(`no red / shake in the last seconds (${last?.classes})`);
  else if (!/wm-timer-shake/.test(last.running)) failures.push(`no shake (${last.running})`);

  // Zero: the clock flashes and the cabinet takes the choice.
  let out = null;
  for (let i = 0; i < 80; i++) {
    const now = await read(game);
    if (now && /out/.test(now.classes)) { out = now; break; }
    if (now && now.screen !== 'mode') break;
    await game.sleep(40);
  }
  log('zero', out);
  await game.shot('timer-5-zero');
  if (!out) failures.push('no flash at zero');
  await game.sleep(2500);
  const after = await game.screen();
  console.log('after zero', after);
  if (after !== 'arcade') failures.push(`time up did not take the choice (at ${after})`);
  console.log('summary', JSON.stringify({ failures }));
  if (failures.length) throw new Error(failures.join('\n'));
}
