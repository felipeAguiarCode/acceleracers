// menu-music (R347, R348, R349, R351), in sequence:
//   the title: GRAPHICS in the bottom band, ALTA when nothing is saved; → ULTRA, → LEVE (wraps), ← back, a click on a
//   quality; saved in rosso-quality and back after a reload;
//   the menus' song: nothing before the first key, then playing on the title (the track, its position moving, the
//   music bus level), still the same start on MODE SELECT;
//   LET'S RACE (debug menuStart, as START does): the song dives to silence by the slam and is let go; the call's voices;
//   the race: no menu song, the radio's song instead; drifts banked and one lost in the wall, then GOAL: the result's
//   DRIFT POINTS equals the confirmed drifts; back in the menus the song plays again from the top.
// Text clipped at the title's edges and on the result sheet. With sound since R350 (--mute to silence the run).
import { clippedText } from '../driver.mjs';

const GRAPHICS = `(() => {
  const el = document.querySelector('.cab-graphics');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { on: el.querySelector('.cab-graphics-opt.on')?.textContent ?? null, options: [...el.querySelectorAll('.cab-graphics-opt')].map(b => b.textContent), wait: el.classList.contains('wait'),
    box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, saved: localStorage.getItem('rosso-quality') };
})()`;
const AUDIO = `(() => { const a = window.__rossoCoast.audio(); if (!a) return null; return { state: a.state, level: +a.level.toFixed(4), music: a.buses ? +(a.buses.music ?? 0).toFixed(4) : null, voices: a.voices, menu: a.menu, radio: { playing: a.music.playing, track: a.music.track } }; })()`;

export default async function menuMusic(game) {
  const problems = [];
  const tag = `${game.width}x${game.height}`;
  const report = (label, value) => console.log(`${label}:`, typeof value === 'string' ? value : JSON.stringify(value));
  const audio = () => game.evaluate(AUDIO);
  const graphics = () => game.evaluate(GRAPHICS);
  const cut = async (label, root, ignore = []) => {
    const lines = await clippedText(game, root, { boxSelector: 'body', ignore });
    console.log(`clipped ${label}:`, lines.length ? `\n  ${lines.join('\n  ')}` : 'ok');
    if (lines.length) problems.push(`${label}: clipped text`);
  };

  await game.sleep(800);
  await game.evaluate(`localStorage.removeItem('rosso-quality'); localStorage.setItem('rosso-driver-name', 'TESTE'); true`);
  await game.navigate();
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2500);

  // ---- R351: GRAPHICS on the title ----
  const first = await graphics();
  report('graphics (nothing saved)', first);
  if (!first || first.on !== 'ALTA' || first.options.join(',') !== 'LEVE,ALTA,ULTRA' || first.wait || !first.inside) problems.push(`graphics default: ${JSON.stringify(first)}`);
  report('audio before any key', await audio());
  await game.shot(`${tag}-01-title`);
  await cut('title', '#garage', ['.cab-watermark', '.cab-timer-ghost']);
  const steps = [];
  for (const [key, expect, saved] of [['ArrowRight', 'ULTRA', 'ultra'], ['ArrowRight', 'LEVE', 'low'], ['ArrowLeft', 'ULTRA', 'ultra'], ['ArrowLeft', 'ALTA', 'high']]) {
    await game.press(key, 500);
    const shown = await graphics();
    steps.push(`${key} → ${shown?.on} (${shown?.saved})`);
    if (shown?.on !== expect || shown?.saved !== saved) problems.push(`${key}: ${JSON.stringify(shown)}`);
    if (expect === 'ULTRA' && key === 'ArrowRight') await game.shot(`${tag}-02-title-ultra`);
  }
  report('graphics keys', steps.join(' · '));
  await game.evaluate(`document.querySelector('.cab-graphics-opt[data-gfx="low"]').click(); true`);
  await game.sleep(400);
  const clicked = await graphics();
  report('graphics click LEVE', clicked);
  if (clicked?.on !== 'LEVE' || clicked?.saved !== 'low') problems.push(`click: ${JSON.stringify(clicked)}`);
  await game.navigate();
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2000);
  const reloaded = await graphics();
  report('graphics after a reload', reloaded);
  if (reloaded?.on !== 'LEVE') problems.push(`after a reload: ${JSON.stringify(reloaded)}`);
  await game.evaluate(`document.querySelector('.cab-graphics-opt[data-gfx="high"]').click(); true`);
  await game.sleep(400);

  // ---- R347: the menus' song ----
  report('audio before any key (reloaded)', await audio());
  await game.press('ArrowUp', 300); // a key that changes nothing on the title: it opens the audio device
  const samples = [];
  for (let i = 0; i < 8; i++) { await game.sleep(500); samples.push(await audio()); }
  const playing = samples[samples.length - 1];
  report('menu song on the title', samples.map(s => s && `${s.menu.playing ? '▶' : '·'} ${s.menu.track ?? '—'} ${s.menu.position} s · music ${s.music} · out ${s.level}`).join(' | '));
  if (!playing?.menu?.playing || !playing.menu.track) problems.push(`the menu song does not play on the title: ${JSON.stringify(playing?.menu)}`);
  const moved = samples.filter(Boolean).map(s => s.menu.position);
  if (!(moved[moved.length - 1] > moved[2] + 1)) problems.push(`the song's position does not move: ${moved.join(', ')}`);
  await game.press('Enter', 900); // a coin
  await game.press('Enter', 1800); // PRESS START → MODE SELECT (the name is saved)
  for (let i = 0; i < 20 && (await game.screen()) !== 'mode'; i++) await game.sleep(250);
  await game.sleep(1500);
  const mode = await audio();
  report(`menu song on ${await game.screen()}`, mode?.menu);
  if (!mode?.menu?.playing || mode.menu.starts !== 1) problems.push(`MODE SELECT: ${JSON.stringify(mode?.menu)}`);
  await game.shot(`${tag}-03-mode`);

  // ---- R348: LET'S RACE cuts it ----
  const before = await audio();
  const started = await game.debug('menuStart');
  const dive = [];
  const t0 = Date.now();
  for (let i = 0; i < 14; i++) {
    const s = await audio();
    dive.push(`${Date.now() - t0} ms: ${s.menu.alive ? (s.menu.cut ? 'cut' : 'on') : 'gone'} · voices ${s.voices} · out ${s.level}`);
    if (i === 3) await game.shot(`${tag}-04-lets-race`);
    await game.sleep(90);
  }
  report('LET\'S RACE (started ' + started + ')', dive.join(' | '));
  const after = await audio();
  report('after LET\'S RACE', after.menu);
  if (after.menu.cuts !== 1 || after.menu.alive) problems.push(`the cut: ${JSON.stringify(after.menu)}`);
  if (!(after.voices >= 0) || before.menu.cuts !== 0) problems.push('voices');

  // ---- the race: no menu song; drifts, one lost; GOAL; DRIFT POINTS ----
  for (let i = 0; i < 150; i++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'race') break;
    await game.sleep(200);
  }
  await game.down('KeyW');
  await game.sleep(4000);
  const banks = [];
  for (let n = 0; n < 2; n++) {
    await game.down('KeyD');
    await game.tap('KeyS', 180);
    await game.sleep(1700);
    await game.up('KeyD');
    await game.sleep(1600);
    banks.push(await game.debug('driftTotals'));
  }
  // A third drift into the wall: lost.
  await game.down('KeyA');
  await game.tap('KeyS', 180);
  await game.sleep(900);
  const lostCombo = (await game.debug('driftTotals')).combo;
  await game.debug('railHit', 1);
  await game.sleep(300);
  await game.up('KeyA');
  const totals = await game.debug('driftTotals');
  report('drifts', { banks, lostCombo, totals });
  const race = await audio();
  report('audio in the race', { menu: race.menu, radio: race.radio });
  if (race.menu.alive) problems.push('the menu song is alive in the race');
  await game.up('KeyW');
  await game.debug('finish', true);
  await game.sleep(4500);
  await game.press('Enter', 300);
  for (let i = 0; i < 40 && await game.evaluate(`document.querySelector('#result-overlay')?.classList.contains('hidden') !== false`); i++) await game.sleep(200);
  await game.sleep(4200);
  const sheet = await game.evaluate(`(() => { const p = document.querySelector('.rs-wide'); return p ? { text: p.textContent.replace(/\\s+/g, ' ').trim(), value: p.querySelector('[data-r="drift-points"]')?.textContent } : null; })()`);
  report('result DRIFT POINTS', sheet);
  const shown = Number(String(sheet?.value ?? '').replace(/\./g, ''));
  if (!sheet || shown !== totals.driftPoints) problems.push(`result: ${JSON.stringify(sheet)} vs ${totals.driftPoints}`);
  await game.shot(`${tag}-05-result`);
  await cut('result', '#result-overlay', ['.cab-watermark']);

  // ---- back in the menus: the song again from the top ----
  await game.debug('menus', 'mode');
  await game.sleep(3000);
  const back = await audio();
  report('back in the menus', back.menu);
  if (!back.menu.playing || back.menu.starts !== 2) problems.push(`back in the menus: ${JSON.stringify(back.menu)}`);

  console.log('problems', problems.length ? `\n  ${problems.join('\n  ')}` : 'none');
  if (problems.length) throw new Error(`${problems.length} problem(s)`);
}
