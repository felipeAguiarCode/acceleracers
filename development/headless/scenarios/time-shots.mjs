// Photograph each circuit with its actual race lighting. The cycle card shows dusk during the run.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { placeForPhoto } from '../driver.mjs';

const stretches = {
  coast: 320, touge: 1900, yukimine: 580, valbrume: 7170, 'forja-solar': 10330, sakura: 2900, kurotake: 6940, shiosai: 8800,
  miami: 3600, highway: 7200, underground: 155, ghostline: 2600, 'c1-inner': 355, 'kasumi-expressway': 940, 'aonami-crossway': 2285, 'wangan-west': 21524, 'yokohane-down': 7048, 'hanshin-run': 1760,
  'lunar-coast': 450, 'night-observatory': 430, 'cassino-laguna': 380,
  'autumn-ring-mini': 380, 'nurburgring-gp': 530, monaco: 1480, suzuka: 730,
};
const pointToPoint = new Set(['c1-inner','wangan-west','yokohane-down','hanshin-run','aonami-crossway']);
const taxi = new Set(['lunar-coast', 'night-observatory', 'cassino-laguna']);
const laps = new Set(['autumn-ring-mini', 'nurburgring-gp', 'monaco', 'suzuka']);
const target = new URL('../../../dist/assets/ui/circuits/time/', import.meta.url);

export default async function timeShots(game, { circuits = Object.keys(stretches).join(',') } = {}) {
  mkdirSync(target, { recursive: true });
  await game.waitFor(s => s.assetsReady, 90000);
  await game.evaluate(`document.head.appendChild(document.createElement('style')).textContent =
    'body > :not(#viewport), #viewport > :not(canvas) { display: none !important; }'`);
  for (const id of circuits.split(',')) {
    await game.debug('race', { circuit: id, course: 'free', game: laps.has(id) ? 'laps' : pointToPoint.has(id) ? 'race' : taxi.has(id) ? 'taxi' : 'challenge' });
    await game.debug('skipLoading');
    if (laps.has(id)) {
      await game.waitFor(s => s.mode === 'arrival', 90000);
      await game.debug('battleSkipArrival');
      await game.waitFor(s => s.mode === 'versus', 90000);
      await game.debug('battleSkipVersus');
    }
    const state = await game.waitFor(s => !s.loading && (s.mode === 'countdown' || s.mode === 'race'), 90000);
    if (state.mode === 'countdown') await game.debug('auditStart');
    await game.waitFor(s => s.mode === 'race', 90000);
    const track = await game.debug('circuit');
    assert.equal(track.id, id);
    await game.debug('view', { ahead: 4, up: 3.6, left: 0, lookAhead: 65, lookUp: -0.4, road: true });
    for (const time of ['night', 'day', 'cycle']) {
      await game.debug('lighting', time);
      const at = time === 'cycle' ? Math.round(track.total * (id === 'c1-inner' ? .603 : .665)) : stretches[id];
      await placeForPhoto(game, at);
      const frame = (await game.getState()).frames;
      await game.waitFor(s => s.frames >= frame + 6 && Math.abs(s.distance - at) < 8, 30000);
      const file = await game.shot(id + '-' + time, { png: true });
      await sharp(file).resize(960, 540, { fit: 'cover' }).webp({ quality: 80 }).toFile(fileURLToPath(new URL(id + '-' + time + '.webp', target)));
    }
    await game.debug('view', null);
    console.log(id, '3 photos');
  }
}
