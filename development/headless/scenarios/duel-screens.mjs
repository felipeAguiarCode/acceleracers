// duel-screens (R298): the duel's own screens with the game's name in them, checked for clipped text: the NOW LOADING
// header, the VS screen and the result (VITÓRIA / DERROTA). Starts a CHALLENGE, then a duel with __rossoDebug.battle.
// options: --rule=race|sp --rival=agent-nitro --circuit=coast --win=1 (1: the rival wins: since R337 the CONTINUE?
//          screen comes instead of the sheet and is the one checked; 0: the player wins, and the sheet waits for the
//          magazine cover)
import { clippedText, startRace } from '../driver.mjs';

export default async function duelScreens(game, { rule = 'race', rival = 'agent-nitro', circuit = 'coast', win = '1' } = {}) {
  await startRace(game, { circuit, course: 'free' });
  await game.evaluate(`window.__rossoDebug.battle(${JSON.stringify({ rival, rule, course: 'free', difficulty: 'normal', distance: 'short' })})`);
  const report = {};
  let loadingShot = false, versusShot = false;
  for (let i = 0; i < 400; i++) {
    const state = await game.getState();
    if (state.loading && !loadingShot) {
      await game.sleep(600);
      await game.shot(`${rule}-loading`);
      report.loading = await clippedText(game, '.ld-root');
      loadingShot = true;
    }
    if (state.loading && state.loadingProgress >= 1) await game.debug('skipLoading');
    if (state.mode === 'arrival') await game.debug('battleSkipArrival');
    if (state.mode === 'versus') {
      if (!versusShot) {
        // The VS fills in over about 1.5 s.
        await game.sleep(1800);
        await game.shot(`${rule}-versus`);
        report.versus = await clippedText(game, '#versus-overlay', { boxSelector: 'body' });
        // The band's lines: one line each, inside the band and on screen (R298: the Japanese line wrapped and ran off the top).
        report.versusBand = await game.evaluate(`(() => {
          const band = document.querySelector('#versus-overlay .vs-band');
          if (!band) return null;
          const r = band.getBoundingClientRect();
          return { top: Math.round(r.top), height: Math.round(r.height), lines: [...band.querySelectorAll('b, small')].map(line => ({
            text: line.innerText, font: getComputedStyle(line).fontSize, fits: line.scrollWidth <= line.clientWidth + 1,
            rows: Math.round(line.getBoundingClientRect().height / parseFloat(getComputedStyle(line).lineHeight || getComputedStyle(line).fontSize)) })) };
        })()`);
        if (report.versusBand && (report.versusBand.top < 0 || report.versusBand.lines.some(line => !line.fits || line.rows > 1))) report.versus.push(`band ${JSON.stringify(report.versusBand)}`);
        versusShot = true;
      }
      await game.debug('battleSkipVersus');
    }
    if (state.mode === 'race') {
      const duel = await game.debug('battleState');
      if (duel?.phase === 'duel') break;
    }
    await game.sleep(200);
  }
  // The duel HUD at speed (R300: the POINT-TO-POINT position block at the top left), with the rival just ahead and behind.
  await game.down('KeyW');
  await game.sleep(2500);
  for (const [tag, gap] of [['behind', 25], ['ahead', -25]]) {
    await game.debug('setGap', gap);
    await game.sleep(1200);
    await game.shot(`${rule}-hud-${tag}`);
    report[`hud-${tag}`] = await clippedText(game, '#hud', { boxSelector: 'body' });
    // R340: the rival box's nick to the subpixel (scrollWidth rounds; a fraction over still ends in "…").
    const nick = await game.evaluate(`(() => {
      const el = document.querySelector('[data-k="rboxNick"]');
      if (!el || !el.clientWidth) return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
      return { text: el.textContent, font: getComputedStyle(el).fontSize, width: +(range.getBoundingClientRect().width / scale).toFixed(1), room: el.clientWidth };
    })()`);
    report[`nick-${tag}`] = nick;
    if (nick && nick.width > nick.room) report[`hud-${tag}`].push(`rival box nick "${nick.text}" ${nick.width}px > ${nick.room}px (ends in …)`);
    report[`pos-${tag}`] = await game.evaluate(`(() => { const pos = document.querySelector('.bh-pos'); return pos && getComputedStyle(pos).display !== 'none' ? pos.innerText.replace(/\s+/g, ' ').trim() : null; })()`);
    report[`bars-${tag}`] = await game.evaluate(`[...document.querySelectorAll('.bh-bar, .bh-tug')].filter(node => getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().width > 0).length`);
  }
  await game.up('KeyW');
  await game.sleep(500);
  await game.debug('battleEnd', Number(win), rule === 'race' ? 'goal' : 'distance');
  // The splash (YOU WIN / YOU LOSE), then the sheet with the title (VITÓRIA / DERROTA · the game · the reason). Since
  // R337 a lost duel opens the arcade CONTINUE? instead of the sheet: then that screen is the one checked.
  const continueShown = `(() => { const c = document.querySelector('#continue-screen'); return !!c && getComputedStyle(c).display !== 'none' && !c.classList.contains('hidden') && c.getBoundingClientRect().height > 0; })()`;
  let lost = false;
  for (let i = 0; i < 120; i++) {
    if (await game.evaluate(`!!document.querySelector('#battle-result:not(.hidden) .br-title')`)) break;
    if (await game.evaluate(continueShown)) { lost = true; break; }
    await game.sleep(250);
  }
  await game.sleep(1500);
  if (lost) {
    await game.shot(`${rule}-continue`);
    report.result = await clippedText(game, '#continue-screen', { boxSelector: 'body' });
    report.continueRival = await game.evaluate(`document.querySelector('#continue-screen [data-face]')?.dataset.face ?? null`);
  } else {
    await game.shot(`${rule}-result`);
    report.result = await clippedText(game, '#battle-result', { boxSelector: 'body' });
    report.resultTitle = await game.evaluate(`document.querySelector('#battle-result .br-title')?.innerText ?? null`);
    if (!report.resultTitle) report.result.push('neither the result sheet nor CONTINUE? showed');
  }
  console.log('report', JSON.stringify(report));
  const cut = ['loading', 'versus', 'hud-behind', 'hud-ahead', 'result'].flatMap(key => (report[key] ?? []).map(line => `${key}: ${typeof line === 'string' ? line : JSON.stringify(line)}`));
  if (cut.length) throw new Error(`clipped text:\n${cut.join('\n')}`);
}
