// circuit-shots (R310): the pictures on the CIRCUIT SELECT cards, captured from the game itself. For each circuit it
// starts a race, moves the car to the circuit's main stretch (the second course card's preview point, previewShare[1]),
// hides every page overlay (HUD, banners, top bar), lifts the lens over the car looking down the road and captures the
// frame; then writes dist/assets/ui/circuits/<id>.webp (480 × 270) with sharp. Night, as every circuit runs.
// options: --circuits=coast,touge,… (default all) --share=<0..1> (override the point) --ahead=<m> --up=<m> --look=<m>
//          --kmh=60 --write=false (only the captures in the output folder, for a look first)
//          --try=0.2,0.45,0.6 (captures at several shares of the race in one go, nothing written: to pick a point)
// Some circuits' card point is not the second course's: SHOT_SHARE (a tunnel, a gantry or a big sign was in the way).
// needs: npm run build first; npm install --prefix development (sharp)
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { startRace } from '../driver.mjs';

const ALL = ['coast', 'touge', 'sakura', 'kurotake', 'shiosai', 'miami', 'highway', 'underground', 'ghostline'];
/** The card's point (share of the race) where previewShare[1] does not show the circuit well. */
const SHOT_SHARE = {
  kurotake: 0.029, // the first sweep under the cedars with the moon visible
  sakura: 0.5, // the cherry trees, the lanterns and the hazy moon (the second course opens on a bare slope)
  shiosai: 0.62, // the suspension bridge with the moon on the sea (a chevron board filled the frame)
  miami: 0.22, // the palms, the sea and the skyline (the second course point is inside a tunnel)
  highway: 0.62, // the neon signs between the towers (an overhead gantry darkened the bottom)
  ghostline: 0.2, // the El with a train on it, the fire escapes and a shop sign (the second course point is the yard)
};
const project = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const target = join(project, 'dist', 'assets', 'ui', 'circuits');

export default async function circuitShots(game, { circuits, share, ahead = '3', up = '3.6', look = '70', kmh = '60', write = 'true', try: tries } = {}) {
  const ids = circuits ? String(circuits).split(',') : ALL;
  if (write !== 'false') mkdirSync(target, { recursive: true });
  for (const id of ids) {
    await startRace(game, { circuit: id, course: 'free' });
    await game.sleep(1200);
    const info = await game.debug('circuit');
    if (tries) {
      for (const point of String(tries).split(',').map(Number)) {
        await place(game, Math.round(info.total * point), { ahead, up, look, kmh });
        await game.shot(`try-${id}-${point}`, { png: true });
        await unplace(game);
      }
      continue;
    }
    const at = Math.round(info.total * (share !== undefined ? Number(share) : SHOT_SHARE[id] ?? info.previewShare[1] ?? 0.3));
    await place(game, at, { ahead, up, look, kmh });
    const file = await game.shot(`circuit-${id}`, { png: true });
    console.log(id, 'at', at, 'm of', Math.round(info.total), 'fps', await game.fps(1200));
    if (write !== 'false') {
      const out = join(target, `${id}.webp`);
      await sharp(file).resize(480, 270, { fit: 'cover' }).webp({ quality: 80 }).toFile(out);
      console.log('  ->', out);
    }
    await unplace(game);
  }
}

/** The car at `at` m, the overlays hidden and the lens lifted over it looking down the road. */
async function place(game, at, { ahead, up, look, kmh }) {
  await game.down('KeyW');
  await game.debug('teleport', at, Number(kmh), 3, 0);
  await game.sleep(1400);
  await game.up('KeyW');
  // The lens above and a little ahead of the car, looking far down the road: the car stays under the frame.
  await game.debug('view', { ahead: Number(ahead), up: Number(up), left: 0, lookAhead: Number(look), lookUp: -1.2 });
  await game.evaluate(`(() => {
      const style = document.createElement('style');
      style.id = 'circuit-shot-hide';
      style.textContent = 'body > *:not(#viewport) { visibility: hidden !important; }';
      document.head.append(style);
    })()`);
  await game.sleep(2200);
}

async function unplace(game) {
  await game.evaluate(`document.getElementById('circuit-shot-hide')?.remove()`);
  await game.debug('view', null);
}
