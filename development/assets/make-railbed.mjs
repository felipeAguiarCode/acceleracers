// The track bed of the Ghost Line (R358): the whole road is railway, four tracks on ballast, one a lane.
// usage: node development/assets/make-railbed.mjs [ballast.jpg ballastAO.jpg ties.jpg out.webp]
//   defaults: source-assets/environment/ghost_ballast.jpg, ghost_ballast_ao.jpg, ghost_ties.jpg (ambientCG Rocks006
//   and Wood035, CC0) → dist/assets/environment/ghost_railbed.webp. Needs sharp (npm install --prefix development).
// The texture is two lanes wide and one lane long (8.2 × 4.1 m, 4 mm a pixel) and repeats seamlessly both ways: the
// game maps it so that its left half is lanes 1 and 3 and its right half lanes 2 and 4 (src/world/ghostline.ts,
// RAILBED). Each half has a track in its middle: wooden ties on crushed-stone ballast, the tie plates and the foot
// of the two rails; the rail heads themselves are drawn in 3D by the game. All the shading is baked (the world is
// drawn with a three-tone toon ramp, which would band a normal map).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [ballastPath, aoPath, woodPath, outPath] = process.argv.length > 2 ? process.argv.slice(2) : [
  path.join(root, 'source-assets/environment/ghost_ballast.jpg'),
  path.join(root, 'source-assets/environment/ghost_ballast_ao.jpg'),
  path.join(root, 'source-assets/environment/ghost_ties.jpg'),
  path.join(root, 'dist/assets/environment/ghost_railbed.webp'),
];

const LANE = 4.1;                         // m: one lane, one track
const W = 2048, H = 1024;                 // two lanes across, one lane along
const MPP = LANE / 1024;                  // 4 mm a pixel both ways
const px = metres => Math.round(metres / MPP);
const BALLAST = 512;                      // px of one ballast photo: 2.05 m, stones of 3-4 cm (Rocks006 has ~60 across)
const TIE = { length: px(2.59), width: px(0.23), spacing: 128 };   // 8'6" × 9" ties, 8 a lane length (0.51 m apart)
const RAIL = px(1.435 / 2);               // lane centre to rail centre (standard gauge)
const FOOT = px(0.075);                   // half the rail foot (0.15 m)
const PLATE = { across: px(0.36), along: px(0.2) };
const LANES = [{ centre: 512, phase: 22, seed: 11 }, { centre: 1536, phase: 86, seed: 47 }];

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise that repeats every `period` px in x (W) and y (H): `cells` cells across the tile. */
function periodicNoise(cellsX, cellsY, seed) {
  const grid = Array.from({ length: cellsX * cellsY }, (_, i) => hash(i * 7.31 + seed));
  return (x, y) => {
    const gx = (x / W) * cellsX, gy = (y / H) * cellsY;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const fx = gx - x0, fy = gy - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => grid[(((j % cellsY) + cellsY) % cellsY) * cellsX + (((i % cellsX) + cellsX) % cellsX)];
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

async function raw(file, size, grey = false) {
  let image = sharp(file).resize(size, size, { fit: 'fill' }).removeAlpha();
  if (grey) image = image.greyscale();
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { data, channels: info.channels, size };
}

const ballast = await raw(ballastPath, BALLAST);
const ao = await raw(aoPath, BALLAST, true);
const wood = await raw(woodPath, 1024);
const big = periodicNoise(8, 4, 3), mid = periodicNoise(32, 16, 9), fine = periodicNoise(128, 64, 21);
const out = new Float32Array(W * H * 3);

// 1. Ballast: the photo with its occlusion, a broad unevenness so the 2 m repeat does not show, oil between the
//    rails and rust along them.
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const bi = ((y % BALLAST) * BALLAST + (x % BALLAST));
    const occlusion = 0.45 + 0.55 * ao.data[bi] / 255;
    const tone = 0.8 + 0.32 * big(x, y) + 0.12 * (mid(x, y) - 0.5);
    let r = ballast.data[bi * 3] / 255 * occlusion * tone;
    let g = ballast.data[bi * 3 + 1] / 255 * occlusion * tone;
    let b = ballast.data[bi * 3 + 2] / 255 * occlusion * tone;
    const lane = x < 1024 ? LANES[0] : LANES[1];
    const dx = x - lane.centre;
    // Oil and grime dropped between the rails, patchy.
    const oil = Math.max(0, 1 - Math.abs(dx) / (RAIL - 10)) ** 0.6 * (0.35 + 0.4 * mid(x + 900, y));
    const keepOil = 1 - 0.55 * oil;
    r *= keepOil; g *= keepOil; b *= keepOil * 0.96;
    // Rust and brake dust along each rail.
    for (const side of [-1, 1]) {
      const d = (dx - side * RAIL) / 22;
      const rust = Math.exp(-d * d) * (0.35 + 0.35 * fine(x, y));
      r = r + (0.30 * occlusion - r) * rust;
      g = g + (0.19 * occlusion - g) * rust;
      b = b + (0.12 * occlusion - b) * rust;
    }
    const o = (y * W + x) * 3;
    out[o] = r; out[o + 1] = g; out[o + 2] = b;
  }
}

// 2. The ties of each track: crops of the old wood along each tie, creosote-dark, each a little different, set into
//    the ballast with a soft shadow round them; stones spilled over the ends of some.
function put(x, y, r, g, b, alpha = 1) {
  const xx = ((x % W) + W) % W, yy = ((y % H) + H) % H;
  const o = (yy * W + xx) * 3;
  out[o] += (r - out[o]) * alpha; out[o + 1] += (g - out[o + 1]) * alpha; out[o + 2] += (b - out[o + 2]) * alpha;
}
function darken(x, y, factor) {
  const xx = ((x % W) + W) % W, yy = ((y % H) + H) % H;
  const o = (yy * W + xx) * 3;
  out[o] *= factor; out[o + 1] *= factor; out[o + 2] *= factor;
}
for (const lane of LANES) {
  for (let k = 0; k < H / TIE.spacing; k++) {
    const seed = lane.seed * 100 + k;
    const y0 = lane.phase + k * TIE.spacing + Math.round((hash(seed) - 0.5) * 8);
    const left = Math.round(lane.centre - TIE.length / 2) + Math.round((hash(seed + 1) - 0.5) * 14);
    const right = Math.round(lane.centre + TIE.length / 2) + Math.round((hash(seed + 2) - 0.5) * 14);
    const skew = (hash(seed + 3) - 0.5) * 0.014;           // up to ±0.4°
    const shade = 0.36 + 0.22 * hash(seed + 4);            // creosote, darker or bleached
    const grey = hash(seed + 5) < 0.3 ? 0.35 : 0.1;        // some weathered to silver
    const ox = Math.floor(hash(seed + 6) * 1024), oy = Math.floor(hash(seed + 7) * 1024);
    const coverL = hash(seed + 8) < 0.45 ? 30 + hash(seed + 9) * 70 : 0;   // ballast over the left end (px)
    const coverR = hash(seed + 10) < 0.45 ? 30 + hash(seed + 11) * 70 : 0;
    // Shadow in the ballast round the tie (it sits a little proud of the stones).
    for (let x = left - 14; x <= right + 14; x++) {
      const yc = y0 + (x - lane.centre) * skew;
      for (let y = Math.floor(yc) - 14; y <= Math.ceil(yc) + TIE.width + 14; y++) {
        const dy = y < yc ? yc - y : Math.max(0, y - (yc + TIE.width));
        const dxe = x < left ? left - x : Math.max(0, x - right);
        const d = Math.hypot(dy, dxe);
        if (d > 0 && d < 14) darken(x, y, 1 - 0.38 * (1 - d / 14) ** 1.5);
      }
    }
    for (let x = left; x <= right; x++) {
      const yc = y0 + (x - lane.centre) * skew;
      const top = Math.round(yc);
      for (let y = top; y < top + TIE.width; y++) {
        const u = x - left, v = y - top;
        const wi = (((oy + v) % 1024) * 1024 + ((ox + u) % 1024)) * 3;
        let r = wood.data[wi] / 255, g = wood.data[wi + 1] / 255, b = wood.data[wi + 2] / 255;
        const l = 0.3 * r + 0.59 * g + 0.11 * b;
        r = (r + (l - r) * grey) * shade; g = (g + (l - g) * grey) * shade; b = (b + (l - b) * grey) * shade;
        // Rounded worn edges: darker on the long sides and the ends.
        const edge = Math.min(v, TIE.width - 1 - v, u, right - x);
        const bevel = edge < 4 ? 0.62 + 0.095 * edge : 1;
        // A split along the grain on some ties.
        const split = hash(seed + 12) < 0.35 && Math.abs(v - TIE.width * (0.3 + 0.4 * hash(seed + 13))) < 1.2 && u > 40 && u < TIE.length - 60 ? 0.45 : 1;
        // Ballast spilled over the ends: the stones show through where the noise says so.
        const fromEnd = Math.min(u, right - x);
        const spill = (u < coverL || right - x < coverR) && fine(x * 3, y * 3) > 0.35 + 0.5 * (fromEnd / 100) ? 1 : 0;
        if (spill) continue;
        put(x, y, r * bevel * split, g * bevel * split, b * bevel * split);
      }
    }
    // Tie plates and spikes under each rail.
    for (const side of [-1, 1]) {
      const xr = lane.centre + side * RAIL;
      const yc = y0 + (xr - lane.centre) * skew + TIE.width / 2;
      const rust = 0.75 + 0.5 * hash(seed + 20 + side);
      for (let x = xr - PLATE.across / 2; x <= xr + PLATE.across / 2; x++) {
        for (let y = Math.round(yc - PLATE.along / 2); y <= Math.round(yc + PLATE.along / 2); y++) {
          const edge = Math.min(x - (xr - PLATE.across / 2), xr + PLATE.across / 2 - x, y - (yc - PLATE.along / 2), yc + PLATE.along / 2 - y);
          const n = 0.85 + 0.3 * fine(x * 2, y * 2);
          const e = edge < 3 ? 0.6 : 1;
          put(x, y, 0.21 * rust * n * e, 0.16 * rust * n * e, 0.12 * rust * n * e);
        }
      }
      // Spike heads either side of the rail foot.
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const cx = xr + sx * (FOOT + 10), cy = Math.round(yc + sy * 12);
        for (let x = cx - 3; x <= cx + 3; x++) for (let y = cy - 3; y <= cy + 3; y++) put(x, y, 0.1, 0.085, 0.075);
      }
    }
  }
  // 3. The foot of each rail, the full length (the game draws the web and the head in 3D on top of it).
  for (const side of [-1, 1]) {
    const xr = lane.centre + side * RAIL;
    for (let y = 0; y < H; y++) {
      for (let x = xr - FOOT - 3; x <= xr + FOOT + 3; x++) {
        const d = Math.abs(x - xr);
        if (d > FOOT) { darken(x, y, 0.72 + 0.09 * (d - FOOT)); continue; }
        const n = 0.85 + 0.3 * fine(x * 3, y);
        const lit = d > FOOT - 3 ? 1.25 : 1;
        put(x, y, 0.2 * n * lit, 0.15 * n * lit, 0.115 * n * lit);
      }
    }
  }
}

const bytes = Buffer.alloc(W * H * 3);
let sum = 0;
for (let i = 0; i < out.length; i++) {
  const v = Math.max(0, Math.min(1, out[i]));
  bytes[i] = Math.round(v * 255);
}
for (let i = 0; i < W * H; i++) sum += (0.2126 * bytes[i * 3] + 0.7152 * bytes[i * 3 + 1] + 0.0722 * bytes[i * 3 + 2]) / 255;
fs.mkdirSync(path.dirname(outPath), { recursive: true });
await sharp(bytes, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 92, effort: 6 }).toFile(outPath);
console.log(`${path.relative(root, outPath)}: ${W}×${H}, ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB, mean luminance ${(sum / (W * H)).toFixed(3)} (sRGB)`);
