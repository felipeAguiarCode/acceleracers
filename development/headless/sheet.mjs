// usage: node sheet.mjs <out.jpg> <cols> <width> <img...>  (contact sheet with the file names)
import sharp from 'sharp';
import { basename } from 'node:path';
const [out, colsArg, widthArg, ...files] = process.argv.slice(2);
const cols = Number(colsArg), w = Number(widthArg), h = Math.round(w * 9 / 16);
const rows = Math.ceil(files.length / cols);
const tiles = [];
for (let i = 0; i < files.length; i++) {
  // Fitted whole, never cropped: a 4:3 capture keeps its top and bottom (R298), with black bars at the sides.
  const img = await sharp(files[i]).resize(w, h, { fit: 'contain', background: '#000' }).toBuffer();
  const label = Buffer.from(`<svg width="${w}" height="22"><rect width="100%" height="100%" fill="rgba(0,0,0,.6)"/><text x="6" y="16" font-size="15" fill="#fff" font-family="sans-serif">${basename(files[i])}</text></svg>`);
  tiles.push({ input: img, left: (i % cols) * w, top: Math.floor(i / cols) * h }, { input: label, left: (i % cols) * w, top: Math.floor(i / cols) * h });
}
await sharp({ create: { width: cols * w, height: rows * h, channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 82 }).toFile(out);
console.log('sheet', out);
