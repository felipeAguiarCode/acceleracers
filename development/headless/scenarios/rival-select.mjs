// rival-select (R340): RIVAL SELECT with every rival in the roster, one after the other, looking for text clipped by
// the screen's edges or cut inside the rival board (nick, katakana, facts, quote). Walks the menus of an OUTRUN game
// from the title to RIVAL SELECT, then steps right through the whole list; a screenshot of the rivals in --shots.
// options: --circuit=coast --gameType=sp|race --shots=monster-mochi,lady-knuckles,golden-hour,ivory-don
import { clippedText, withStorage } from '../driver.mjs';

export default async function rivalSelect(game, { circuit = 'coast', gameType = 'sp', shots = 'monster-mochi,lady-knuckles,golden-hour,thunder-lily,ivory-don,black-ledger' } = {}) {
  const wanted = new Set(String(shots).split(',').filter(Boolean));
  await game.sleep(1000);
  await withStorage(game, { 'rosso-circuit': circuit, 'rosso-course': 'free', 'rosso-driver-name': 'TESTE', 'rosso-game-type': gameType });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(3000);
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  for (let i = 0; i < 12; i++) {
    const screen = await game.screen();
    if (screen === 'rival') break;
    if (screen === 'setup') throw new Error('reached SETUP without RIVAL SELECT (is the duel available?)');
    await game.press('Enter', screen === 'maker' ? 2800 : 2200);
  }
  if (await game.screen() !== 'rival') throw new Error(`did not reach RIVAL SELECT (at ${await game.screen()})`);
  const count = await game.evaluate(`document.querySelectorAll('.cab-rival-card').length`);
  const ignore = ['.cab-watermark', '.cab-ring > :not(.selected)', '.cab-tab:not(.selected)'];
  const problems = [];
  const seen = [];
  for (let i = 0; i < count; i++) {
    await game.sleep(450);
    const nick = await game.evaluate(`document.querySelector('[data-r="rivalNick"]')?.textContent ?? ''`);
    const id = await game.evaluate(`document.querySelector('[data-r="rivalFace"]')?.dataset.face ?? ''`);
    seen.push(id);
    const clipped = [
      ...(await clippedText(game, '#garage', { boxSelector: 'body', ignore })),
      ...(await clippedText(game, '.cab-rival-board')).map(line => `[board] ${line}`),
    ];
    // One line each: the nick and the katakana line never wrap (two lines would push the facts down).
    const wraps = await game.evaluate(`(() => {
      const out = [];
      for (const key of ['rivalNick', 'rivalJp']) {
        const el = document.querySelector('[data-r="' + key + '"]');
        if (!el) continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top)));
        if (lines.size > 1) out.push(key + ' wraps into ' + lines.size + ' lines');
      }
      return out;
    })()`);
    clipped.push(...wraps);
    if (clipped.length) problems.push(`${id} (${nick}):\n  ${clipped.join('\n  ')}`);
    if (wanted.has(id)) await game.shot(`rival-${String(i).padStart(2, '0')}-${id}`);
    await game.press('ArrowRight', 120);
  }
  console.log('rivals', count, 'checked', new Set(seen).size);
  console.log(problems.length ? `clipped:\n${problems.join('\n')}` : 'no clipped text');
  if (problems.length) throw new Error(`${problems.length} rival(s) with clipped text`);
}
