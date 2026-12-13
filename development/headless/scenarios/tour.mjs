// tour: captures along a circuit, at speed with the chase camera, for before/after comparisons of scenery and light.
// options: --circuit=miami --at=1500,7900 (course distances, m) --lateral=0 --side=1 (also a roadside view)
//          --fps (frames per second at each point) --tag=<file prefix> --course=free
//          --kmh=120 --gear=3 (speed and gear at each point: --kmh=300 --gear=6 shows the speed effects, R305)
//          --gameType=race (for circuits exclusive to Point-to-Point)
import { startRace } from '../driver.mjs';

export default async function tour(game, { circuit = 'coast', at = '300', lateral = '0', side, fps, tag, course = 'free', kmh = '120', gear = '3', gameType = 'challenge' } = {}) {
  const prefix = tag ?? circuit;
  if (gameType === 'race') {
    await game.waitFor(s => s.assetsReady, 90000);
    await game.debug('race', { circuit, course, game: gameType });
    await game.debug('skipLoading');
    await game.waitFor(s => s.mode === 'race', 90000);
    const active = await game.debug('circuit');
    if (active.id !== circuit) throw new Error(`Unexpected circuit ${active.id} for ${circuit}`);
  } else await startRace(game, { circuit, course });
  await game.sleep(1500);
  for (const d of String(at).split(',').map(Number)) {
    await game.down('KeyW');
    await game.debug('teleport', d, Number(kmh), Number(gear), Number(lateral));
    await game.sleep(1600);
    await game.shot(`${prefix}-d${d}`);
    if (fps) {
      const s = await game.getState();
      console.log('d', d, 'fps', await game.fps(), 'calls', s.renderer.calls, 'tris', s.renderer.triangles);
    }
    if (side) {
      await game.up('KeyW');
      await game.debug('teleport', d, 10, 1, Number(lateral));
      await game.sleep(900);
      await game.debug('view', { ahead: -2, up: 3, left: -7 * Number(side), lookAhead: 30 });
      await game.sleep(2200);
      await game.shot(`${prefix}-d${d}-side`);
      await game.debug('view', null);
    }
  }
  await game.up('KeyW');
}
