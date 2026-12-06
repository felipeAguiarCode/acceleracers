// draft: the slipstream's look and sound (R254, redone in the NFS Underground 2 spirit in R292). A CHALLENGE run at
// speed, the charge held by __rossoDebug.draft: shots with no draft, half and full charge, the DRAFTING counter
// climbing, and the bank when the draft ends. Reports the counter, the chain and the audio's tunnel level.
// options: --circuit=coast --at=1500 --kmh=230 --hold=3000 --lateral=0
import { startRace } from '../driver.mjs';

export default async function draft(game, { circuit = 'coast', at = 1500, kmh = 230, hold = 3000, lateral = 0 } = {}) {
  await startRace(game, { circuit, course: 'free' });
  await game.down('KeyW');
  await game.debug('teleport', Number(at), Number(kmh), 5, Number(lateral));
  await game.sleep(900);
  const meter = () => game.evaluate(`(() => {
    const el = document.querySelector('.dm');
    const s = window.__rossoCoast.getState();
    const a = window.__rossoCoast.audio?.();
    return {
      speed: Math.round(s.speed), draft: +(s.draft ?? 0).toFixed(2),
      shown: el ? el.classList.contains('on') : null, label: el?.querySelector('.dm-label')?.textContent ?? null,
      points: el?.querySelector('.dm-points')?.textContent ?? null, lit: el ? el.querySelectorAll('.dm-chev i.lit').length : null,
      banking: el ? el.classList.contains('banked') : null, score: s.score, tunnel: a?.tunnel ?? null,
    };
  })()`);
  console.log('none', JSON.stringify(await meter()));
  await game.shot('draft-0');
  await game.debug('draft', 0.5);
  await game.sleep(700);
  console.log('half', JSON.stringify(await meter()));
  await game.shot('draft-50');
  await game.debug('draft', 1);
  await game.sleep(Number(hold));
  console.log('full', JSON.stringify(await meter()));
  await game.shot('draft-100');
  await game.sleep(1200);
  console.log('full+', JSON.stringify(await meter()));
  await game.shot('draft-100b');
  console.log('fps-draft', await game.fps(2500));
  // Let go: the counter banks its points.
  await game.debug('draft', null);
  await game.sleep(1100);
  console.log('banked', JSON.stringify(await meter()));
  await game.shot('draft-bank');
  await game.sleep(1600);
  console.log('after', JSON.stringify(await meter()));
  await game.shot('draft-after');
  await game.up('KeyW');
  console.log('fps-free', await game.fps(2500));
  // Shader compile errors hide in the filtered noise: show any that come up.
  for (const entry of game.logs()) if (/Shader Error|ERROR:|CONTEXT_LOST/.test(entry.text)) console.log('log', entry.level, entry.text.slice(0, 900));
}
