// menus: every screen from the title to the setup, one screenshot each, with any text clipped by the screen's edges.
// options: --circuit=coast --gameType=challenge|sp|race
import { clippedText, withStorage } from '../driver.mjs';

export default async function menus(game, { circuit = 'coast', gameType = 'challenge' } = {}) {
  await game.sleep(1000);
  await withStorage(game, { 'rosso-circuit': circuit, 'rosso-course': 'free', 'rosso-driver-name': 'TESTE', 'rosso-game-type': gameType });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(3000);
  await game.shot(`${circuit}-00-title`);
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  for (let i = 1; i < 12; i++) {
    const screen = await game.screen();
    await game.shot(`${circuit}-${String(i).padStart(2, '0')}-${screen}`);
    // By design: the big outline watermark behind each screen bleeds off the right edge, and the carousels' side cards
    // peek in at the screen edges (only the chosen card must be whole).
    // R307: the ARCADE game cards behind the front one are dimmed on purpose and may run off the edges.
    const clipped = await clippedText(game, '#garage', { boxSelector: 'body', ignore: ['.cab-watermark', '.cab-ring > :not(.selected)', '.cab-maker:not(.selected)', '.cab-strip-card:not(.selected)', '.cab-tab:not(.selected)', '.cab-selection-card:not(.selected)', '.cab-timer-ghost'] });
    // Text cut inside its own card (R309–R311: the front game card, the circuit board, the car's stats card).
    const card = { arcade: '.cab-selection-card.selected', track: '.cab-track-board', course: '.cab-course-board', car: '.cab-spec' }[screen];
    if (card) clipped.push(...(await clippedText(game, card)).map(line => `[${card}] ${line}`));
    console.log(screen, clipped.length ? `\n  ${clipped.join('\n  ')}` : 'ok');
    if (screen === 'setup') break;
    await game.press('Enter', screen === 'maker' ? 2800 : 2200);
  }
}
