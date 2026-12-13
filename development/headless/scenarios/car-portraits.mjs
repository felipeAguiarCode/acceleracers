import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

export default async function carPortraits(game, { cars }) {
  if (!cars) throw Error('Pass --cars=id,id to capture the specified models.');
  await game.waitFor(state => state.assetsReady, 90000);
  for (const id of cars.split(',')) {
    if (!/^[a-z0-9-]+$/.test(id)) throw Error('Invalid car ID: ' + id);
    const png = await game.debug('carPortrait', id);
    const picture = sharp(Buffer.from(png.split(',')[1], 'base64'));
    const { channels } = await picture.clone().stats();
    if (channels.length !== 4 || channels[3].min !== 0 || channels[3].max !== 255) throw Error('Empty or opaque portrait: ' + id);
    await writeFile('dist/assets/ui/vehicles/' + id + '.webp', await picture.webp({ quality: 94 }).toBuffer());
  }
}
