// developer (R344): OPTIONS › DEVELOPER and its performance overlay.
//   Main menu: MODE SELECT → OPTIONS (six groups, DEVELOPER last) → DEVELOPER: the two rows, MEDIDOR DE DESEMPENHO
//   stepped through FPS, FPS + MS, COMPLETO with the overlay over the menu at each level, POSIÇÃO through the four
//   corners; the choice saved (rosso-dev-perf); a reload brings it back (on the title, where the 3D is not drawn).
//   A race with the full overlay; the pause's DEVELOPER tab (six tabs fit) with its two cards.
//   FPS without and with the overlay (A/B/A/B at the same spot of the race, --fps=2500 ms each, 0 skips).
// Text clipped at the screen's edge, in the option rows and in the overlay, on each screen.
import { clippedText, startRace } from '../driver.mjs';

const OVERLAY = `(() => {
  const el = document.querySelector('.perf-overlay');
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  const lines = [...el.querySelectorAll('.perf-fps, .perf-line:not([hidden])')].map(n => n.textContent);
  const graph = el.querySelector('.perf-graph');
  return { corner: el.dataset.corner, level: el.dataset.level, box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, lines, graph: !!graph && getComputedStyle(graph).display !== 'none' };
})()`;

export default async function developer(game, { fps = '2500' } = {}) {
  const problems = [];
  const tag = `${game.width}x${game.height}`;
  const overlay = () => game.evaluate(OVERLAY);
  const cut = async (label, root = 'body', ignore = ['.cab-watermark', '.cab-timer-ghost']) => {
    const lines = await clippedText(game, root, { boxSelector: 'body', ignore });
    const own = (await overlay()) ? await clippedText(game, '.perf-overlay') : [];
    const all = [...lines, ...own.map(line => `[overlay] ${line}`)];
    console.log(`clipped ${label}:`, all.length ? `\n  ${all.join('\n  ')}` : 'ok');
    if (all.length) problems.push(`${label}: clipped text`);
  };
  const report = (label, value) => console.log(`${label}:`, typeof value === 'string' ? value : JSON.stringify(value));

  await game.sleep(800);
  await game.evaluate(`localStorage.removeItem('rosso-dev-perf'); localStorage.removeItem('rosso-dev-perf-corner'); localStorage.setItem('rosso-driver-name', 'TESTE'); true`);
  await game.navigate();
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);
  report('off by default', { overlay: await overlay(), saved: await game.evaluate(`localStorage.getItem('rosso-dev-perf')`) });
  if (await overlay()) problems.push('the overlay is on by default');

  // MODE SELECT → OPTIONS.
  await game.press('Enter', 900);
  await game.press('Enter', 1800);
  for (let i = 0; i < 20 && (await game.screen()) !== 'mode'; i++) await game.sleep(250);
  const picked = [];
  for (let i = 0; i < 8; i++) {
    const mode = await game.evaluate(`document.querySelector('.cab-mode.selected')?.dataset.mode ?? null`);
    picked.push(mode);
    if (mode === 'options') break;
    await game.press('ArrowRight', 600);
  }
  report('mode select', `${await game.screen()} · ${picked.join(' → ')}`);
  if (picked[picked.length - 1] !== 'options') throw new Error('OPTIONS not reached on MODE SELECT');
  await game.press('Enter', 1500);
  const groups = await game.evaluate(`[...document.querySelectorAll('.cab-row.cab-page')].map(row => row.dataset.group + ' · ' + row.querySelector('span').textContent)`);
  report('groups', groups);
  if (groups.length !== 6 || !/^developer · DEVELOPER/.test(groups[5] ?? '')) problems.push(`groups: ${groups.join(' | ')}`);
  await game.shot(`${tag}-01-groups`);
  await cut('groups', '#garage');
  for (let i = 0; i < 5; i++) await game.press('ArrowDown', 220);
  await game.press('Enter', 1200);
  const rows = await game.evaluate(`[...document.querySelectorAll('.cab-options-body .cab-row:not(.cab-row-back)')].map(row => row.querySelector('span').textContent + ' = ' + (row.querySelector('[data-opt]')?.textContent ?? ''))`);
  report('developer rows', rows);
  if (rows.length !== 2) problems.push(`developer rows: ${rows.join(' | ')}`);
  for (const [step, name] of [[1, 'fps'], [2, 'fps-ms'], [3, 'full']]) {
    await game.press('ArrowRight', 1100);
    const shown = await overlay();
    const value = await game.evaluate(`document.querySelector('.cab-options-body [data-opt="0"]')?.textContent`);
    report(`level ${step} (${value})`, shown);
    if (!shown || Number(shown.level) !== step || !shown.inside) problems.push(`level ${step}: ${JSON.stringify(shown)}`);
    await game.shot(`${tag}-02-menu-${name}`);
  }
  await cut('developer rows (full overlay)', '#garage');
  // POSIÇÃO: the four corners.
  await game.press('ArrowDown', 250);
  const corners = [];
  for (let i = 0; i < 4; i++) {
    await game.press('ArrowRight', 500);
    const shown = await overlay();
    corners.push(`${await game.evaluate(`document.querySelector('.cab-options-body [data-opt="1"]')?.textContent`)} → ${shown?.corner} ${JSON.stringify(shown?.box)}`);
    if (!shown?.inside) problems.push(`corner ${shown?.corner} out of the screen`);
    await game.shot(`${tag}-03-corner-${shown?.corner}`);
  }
  report('corners', corners);
  const saved = await game.evaluate(`({ level: localStorage.getItem('rosso-dev-perf'), corner: localStorage.getItem('rosso-dev-perf-corner') })`);
  report('saved', saved);
  if (saved.level !== '3' || saved.corner !== '0') problems.push(`saved ${JSON.stringify(saved)}`);

  // A reload: the overlay comes back, on the title (the 3D is not drawn there, R342).
  await game.navigate();
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(3000);
  const title = await overlay();
  report('after a reload (title)', title);
  if (!title || title.level !== '3' || !title.lines.some(line => /3D NÃO DESENHADO/.test(line))) problems.push(`after a reload: ${JSON.stringify(title)}`);
  await game.shot(`${tag}-04-title`);

  // A race with the full overlay (startRace reloads: the saved level holds).
  await startRace(game, { circuit: 'coast', course: 'free' });
  await game.down('ArrowUp');
  await game.sleep(2500);
  const race = await overlay();
  report('race', race);
  if (!race || race.level !== '3' || !race.graph) problems.push(`race: ${JSON.stringify(race)}`);
  await game.shot(`${tag}-05-race`);
  await cut('race', '#hud', []);
  await game.up('ArrowUp');

  // The pause: the DEVELOPER tab.
  await game.press('Escape', 900);
  await game.press('ArrowRight', 250);
  await game.press('ArrowRight', 250);
  await game.press('Enter', 900);
  for (let i = 0; i < 6; i++) {
    if (await game.evaluate(`document.querySelector('.pz-tab.on, .pz-tab[aria-selected="true"], .pz-tab.selected')?.dataset.tab`) === 'developer') break;
    await game.press('KeyE', 400);
  }
  const tabs = await game.evaluate(`[...document.querySelectorAll('.pz-tab')].map(tab => { const r = tab.getBoundingClientRect(); return tab.dataset.tab + (r.right > innerWidth || r.left < 0 ? ' (OUT)' : ''); })`);
  const cards = await game.evaluate(`[...document.querySelectorAll('.pz-card')].map(card => card.querySelector('.pz-card-title b')?.textContent + ' = ' + (card.querySelector('[data-value]')?.textContent ?? ''))`);
  report('pause tabs', tabs);
  report('pause developer cards', cards);
  if (tabs.length !== 6 || tabs.some(tab => /OUT/.test(tab))) problems.push(`pause tabs: ${tabs.join(' | ')}`);
  if (cards.length !== 2 || !/MEDIDOR DE DESEMPENHO/.test(cards[0] ?? '')) problems.push(`pause cards: ${cards.join(' | ')}`);
  await game.shot(`${tag}-06-pause`);
  await cut('pause', '#pause-overlay', []);
  await game.press('Escape', 400);
  await game.press('Escape', 400);
  await game.press('Escape', 900);

  // FPS without and with the overlay, at the same spot (the car parked, A/B/A/B).
  const ms = Number(fps);
  if (ms > 0) {
    const spot = await game.getState();
    await game.debug('teleport', spot.distance + 300, 0, 1, 0);
    await game.sleep(1200);
    const rounds = [];
    for (const level of [0, 3, 0, 3]) {
      await game.debug('perf', level);
      await game.sleep(700);
      rounds.push([level, await game.fps(ms)]);
    }
    const mean = level => rounds.filter(([each]) => each === level).reduce((sum, [, value]) => sum + value, 0) / 2;
    report('fps A/B (level, fps)', rounds.map(([level, value]) => `${level}:${value}`).join(' '));
    report('fps without / with', `${mean(0).toFixed(1)} / ${mean(3).toFixed(1)}`);
    const shown = await game.debug('perf');
    report('overlay stats', shown.stats);
    report('overlay cost', `${shown.paints} paints, ${shown.paintMs.toFixed(3)} ms each on average, longest ${shown.paintMaxMs.toFixed(2)} ms (4 a second)`);
  }

  console.log('problems', problems.length ? `\n  ${problems.join('\n  ')}` : 'none');
  if (problems.length) throw new Error(`${problems.length} problem(s)`);
}
