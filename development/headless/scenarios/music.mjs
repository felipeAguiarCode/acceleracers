// music: the eurobeat radio in a race (R289), muted like every headless run. Waits for the song to start, shoots the
// NOW PLAYING banner, follows the play head, then restarts the race (PAUSA → RECOMEÇAR) to check the next song starts
// from its intro. Logs the radio's state (song, position, decoded and pending songs) each step.
// options: --circuit=coast --course=free --races=2 (races in a row) --listen=10 (seconds followed per race; 200 follows a
//          whole song into the next one)
import { startRace } from '../driver.mjs';

export default async function music(game, { circuit = 'coast', course = 'free', races = '2', listen = '10' } = {}) {
  const radio = async () => (await game.evaluate('window.__rossoCoast.audio()'))?.music ?? null;
  const banner = () => game.evaluate(`(() => { const el = document.querySelector('.rh-np'); return el ? { on: el.classList.contains('on'), text: el.textContent.replace(/\\s+/g, ' ').trim() } : null; })()`);
  await startRace(game, { circuit, course });
  await game.down('KeyW');
  const titles = [];
  for (let race = 1; race <= Number(races); race++) {
    // From the second race on, catch the song as it starts (the banner shows for 5 s from the countdown).
    if (race > 1) await game.debug('restart');
    let state = null;
    for (let i = 0; i < 200; i++) {
      state = await radio();
      if (state?.playing && (race === 1 || state.position < 4)) break;
      await game.sleep(150);
    }
    if (!state?.playing) throw new Error(`race ${race}: the radio did not start (${JSON.stringify(state)})`);
    console.log(`race ${race} playing`, JSON.stringify(state), 'banner', JSON.stringify(await banner()));
    // The banner of a song that started under NOW LOADING comes when the screen leaves (R289).
    if (race > 1) {
      await game.waitFor(s => !s.loading, 30000);
      await game.sleep(400);
      const shown = await banner();
      console.log(`race ${race} after loading`, JSON.stringify(shown));
      if (!shown?.on || !shown.text.includes(state.track)) throw new Error(`race ${race}: no NOW PLAYING after the loading screen`);
    }
    await game.shot(`music-race${race}-now-playing`);
    titles.push(state.track);
    const start = state.position;
    const first = state.track;
    for (let t = 0; t < Number(listen); t += 2.5) {
      await game.sleep(2500);
      state = await radio();
      console.log(`  +${(t + 2.5).toFixed(1)} s`, JSON.stringify(state));
      // A long listen runs into the next song: shoot its banner.
      if (state.track !== first && state.position < 5) await game.shot(`music-race${race}-next-song`);
    }
    if (state.track !== first) { console.log(`race ${race}: ${first} → ${state.track}`); continue; }
    if (!(state.position > start + Number(listen) * 0.6)) throw new Error(`race ${race}: the play head did not move (${start} → ${state.position})`);
    if (state.ready.length > 1 && state.position < 100) throw new Error(`race ${race}: more than the playing song decoded early (${state.ready})`);
  }
  await game.up('KeyW');
  console.log('songs', JSON.stringify(titles), 'fps', await game.fps());
  if (new Set(titles).size !== titles.length) throw new Error('a new race did not move to the next song');
}
