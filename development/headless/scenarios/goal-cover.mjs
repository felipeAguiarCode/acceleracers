// goal-cover: a real race finished on the spot (window.__rossoDebug.finish), photographed on the goal magazine cover.
// The magazine is drawn at random by the game (its Math.random is bound when the page loads), so the scenario finishes
// runs until it has seen both magazines (at most --tries).
// options: --circuit=coast --driver=WWWWWWWW --tries=6
import { startRace } from '../driver.mjs';

export default async function goalCover(game, { circuit = 'coast', driver = 'WWWWWWWW', tries = '6' } = {}) {
  await startRace(game, { circuit, driver });
  await game.sleep(3000);
  const seen = new Set();
  for (let run = 1; run <= Number(tries) && seen.size < 2; run++) {
    await game.debug('finish', true, 4);
    let open = false;
    for (let i = 0; i < 50 && !open; i++) { await game.sleep(200); open = await game.evaluate(`!!document.querySelector('#cover-overlay.visible .mc-cover')`); }
    if (!open) throw new Error('the goal cover did not open');
    await game.sleep(1400);
    const style = await game.evaluate(`document.querySelector('#cover-overlay .mc-cover').classList.contains('mc-jp') ? 'jp' : 'us'`);
    const mast = await game.evaluate(`(() => { const m = document.querySelector('#cover-overlay .mc-us-mast, #cover-overlay .mc-jp-mast'); return m.textContent + ' ' + m.offsetWidth + '/' + m.parentElement.clientWidth + ' px'; })()`);
    console.log(`run ${run}: ${style} · ${mast}`);
    if (!seen.has(style)) await game.shot(`goal-${style}`);
    seen.add(style);
    if (seen.size === 2) break;
    // Results, then CONTINUE (R) for the next run; out of credits the game goes back to the title: a new coin.
    await game.press('Enter', 1500);
    await game.press('KeyR', 600);
    let racing = false;
    for (let i = 0; i < 60 && !racing; i++) {
      const state = await game.getState();
      racing = state.mode === 'countdown' || state.mode === 'race';
      if (state.loading) await game.debug('skipLoading');
      await game.sleep(200);
    }
    if (!racing) await startRace(game, { circuit, driver });
    await game.sleep(3500);
  }
  console.log('magazines seen:', [...seen].join(', '));
}
