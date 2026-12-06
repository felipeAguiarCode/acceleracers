// R329/R330: sharper car textures without touching the models. The runtime cars (dist/assets/models) carry their
// textures shrunk to 512 px (player) and 128 px (LOD: traffic, thumbnails, the duel rival's stand-in), which on the
// high quality looked compressed. This tool puts each texture back at a higher resolution from the car's own source
// file (source-assets/models/<id>.glb) and leaves everything else byte for byte as it was: the Draco geometry, the
// wheels, the materials, the node tree. Only the images change.
//
// The texture is found by its picture, not by its name (the pipelines renamed, merged and dropped materials): each
// runtime image is compared with every source image of the same shape, first as 32×32 thumbnails, then the best
// candidates at the runtime size, block by block (16 px). A texture that was edited before packing (lettering painted
// over, a livery baked in, a blanked poster) differs in some block and is left as it is, so nothing that was removed
// on purpose comes back. Only the maps the game draws are raised (colour, emissive, alpha, normal: src/render/toon.ts);
// the rest stay as they are.
//
// usage: node development/models/upgrade-textures.mjs <modelsDir> <sourceDir> <outDir> [--hi=1024] [--lod=256] [--lod-only]
//          [--budget=64] [--quality=95] [--only=id,id] [--survey]
//   --hi / --lod: the largest side (px) for the player and the LOD files (never above the source's own size);
//   --budget: GPU megabytes of textures per player car (RGBA with mipmaps; never below what the car had); over it, the
//   largest maps (normals first) step down one size at a time until it fits; --survey: print and write nothing.
// A drawn map whose source has no more pixels is encoded again from the source at its own size (R334: the packing's
// WebP at quality 80–82 showed blocks). Writes the upgraded files and textures.json (per file: maps raised, recoded,
// kept and why, GPU MB and KB before → after) to
// outDir; copy the files to dist/assets/models after looking at them in the game.
// Install the tools once: npm install --prefix development. Sources are data: decoded as images, never run.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const hit = args.find(arg => arg.startsWith(`--${name}=`)); return hit ? hit.slice(name.length + 3) : fallback; };
const [modelsDir, sourceDir, outDir] = args.filter(arg => !arg.startsWith('--'));
if (!modelsDir || !sourceDir || !outDir) throw new Error('usage: upgrade-textures.mjs <modelsDir> <sourceDir> <outDir> [--hi=1024] [--lod=256] [--budget=64] [--quality=95] [--only=id,id] [--survey]');
const HI = Number(flag('hi', 1024));
const LOD = Number(flag('lod', 256));
const LOD_ONLY = process.argv.includes('--lod-only');
const BUDGET = Number(flag('budget', 64)) * 1024 * 1024;
const QUALITY = Number(flag('quality', 95));
const ONLY = flag('only', '').split(',').filter(Boolean);
const SURVEY = args.includes('--survey');
/** Same picture: mean difference over the image and worst 16 px block, in 0–255 levels per channel. */
const MATCH = { thumb: 10, mean: 4.5, block: 14 };
/** The maps MeshToonMaterial draws (src/render/toon.ts), so the ones worth raising. */
const DRAWN = new Set(['baseColorTexture', 'emissiveTexture', 'normalTexture']);

function readGlb(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen;
  const bin = binStart < buf.length ? buf.subarray(binStart + 8, binStart + 8 + buf.readUInt32LE(binStart)) : Buffer.alloc(0);
  return { json, bin };
}

/** Writes the GLB with some bufferViews' bytes replaced; every view is laid out again in order (4-byte aligned). */
function writeGlb(file, json, bin, replaced) {
  const parts = [];
  let offset = 0;
  for (const [index, view] of json.bufferViews.entries()) {
    const bytes = replaced.get(index) ?? bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { parts.push(Buffer.alloc(pad)); offset += pad; }
    view.byteOffset = offset;
    view.byteLength = bytes.length;
    parts.push(bytes);
    offset += bytes.length;
  }
  const tail = (4 - (offset % 4)) % 4;
  if (tail) parts.push(Buffer.alloc(tail));
  const body = Buffer.concat(parts);
  json.buffers[0].byteLength = body.length;
  let text = Buffer.from(JSON.stringify(json), 'utf8');
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + text.length + 8 + body.length, 8);
  const chunk = (length, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(length, 0); b.writeUInt32LE(type, 4); return b; };
  fs.writeFileSync(file, Buffer.concat([header, chunk(text.length, 0x4e4f534a), text, chunk(body.length, 0x004e4942), body]));
}

const viewBytes = (glb, image) => {
  const view = glb.json.bufferViews[image.bufferView];
  return glb.bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
};

/** Which drawn map slots use each image (through textures and materials). */
function slotsOf(json) {
  const slots = new Map();
  const textureImage = index => {
    const texture = json.textures?.[index];
    return texture?.extensions?.EXT_texture_webp?.source ?? texture?.extensions?.KHR_texture_basisu?.source ?? texture?.source;
  };
  const note = (info, slot) => {
    if (!info) return;
    const image = textureImage(info.index);
    if (image === undefined) return;
    if (!slots.has(image)) slots.set(image, new Set());
    slots.get(image).add(slot);
  };
  for (const material of json.materials ?? []) {
    note(material.pbrMetallicRoughness?.baseColorTexture, 'baseColorTexture');
    note(material.pbrMetallicRoughness?.metallicRoughnessTexture, 'metallicRoughnessTexture');
    note(material.normalTexture, 'normalTexture');
    note(material.emissiveTexture, 'emissiveTexture');
    note(material.occlusionTexture, 'occlusionTexture');
  }
  return slots;
}

const raw = async (input, width, height) => (await sharp(input).ensureAlpha().resize(width, height, { fit: 'fill' }).raw().toBuffer());

/** Mean and worst-block difference of two RGBA buffers of the same size (levels 0–255). */
function difference(a, b, width, height, block = 16) {
  const bw = Math.ceil(width / block), bh = Math.ceil(height / block);
  const sums = new Float64Array(bw * bh), counts = new Uint32Array(bw * bh);
  let total = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    // Colour channels weighed by alpha (a hidden texel's colour does not matter), alpha itself as a channel.
    const alpha = Math.max(a[i + 3], b[i + 3]) / 255;
    const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3 * alpha + Math.abs(a[i + 3] - b[i + 3]);
    const cell = Math.floor(y / block) * bw + Math.floor(x / block);
    sums[cell] += d; counts[cell]++; total += d;
  }
  let worst = 0;
  for (let c = 0; c < sums.length; c++) worst = Math.max(worst, sums[c] / counts[c]);
  return { mean: total / (width * height), block: worst };
}

const gpuBytes = (width, height) => width * height * 4 * 4 / 3;

async function sourceImages(id) {
  const file = path.join(sourceDir, `${id}.glb`);
  if (!fs.existsSync(file)) return [];
  const glb = readGlb(file);
  const images = [];
  for (const [index, image] of (glb.json.images ?? []).entries()) {
    if (image.bufferView === undefined) continue;
    const bytes = viewBytes(glb, image);
    try {
      const meta = await sharp(bytes).metadata();
      images.push({ index, bytes, width: meta.width, height: meta.height, thumb: await raw(bytes, 32, 32) });
    } catch { /* not an image sharp can read (KTX2…): skipped */ }
  }
  return images;
}

async function upgrade(id, lod, sources) {
  const name = `${id}${lod ? '-lod' : ''}.glb`;
  const glb = readGlb(path.join(modelsDir, name));
  const slots = slotsOf(glb.json);
  const cap = lod ? LOD : HI;
  const plans = [];
  let kept = { unmatched: 0, undrawn: 0, small: 0 };
  for (const [index, image] of (glb.json.images ?? []).entries()) {
    if (image.bufferView === undefined) continue;
    const used = slots.get(index) ?? new Set();
    const bytes = viewBytes(glb, image);
    const meta = await sharp(bytes).metadata();
    const plan = { index, image, width: meta.width, height: meta.height, slots: [...used] };
    if (![...used].some(slot => DRAWN.has(slot))) { kept.undrawn++; plans.push(plan); continue; }
    // Candidates: same shape, at least as large; best thumbnails first, then the exact check at the runtime size.
    const thumb = await raw(bytes, 32, 32);
    const ratio = meta.width / meta.height;
    const ranked = sources
      .filter(source => Math.abs(source.width / source.height - ratio) < 0.01 && source.width >= meta.width)
      .map(source => ({ source, thumb: difference(thumb, source.thumb, 32, 32, 32).mean }))
      .filter(entry => entry.thumb < MATCH.thumb)
      .sort((a, b) => a.thumb - b.thumb)
      .slice(0, 4);
    const mine = await raw(bytes, meta.width, meta.height);
    for (const { source } of ranked) {
      const theirs = await raw(source.bytes, meta.width, meta.height);
      const diff = difference(mine, theirs, meta.width, meta.height);
      if (diff.mean < MATCH.mean && diff.block < MATCH.block) { plan.source = source; plan.diff = diff; break; }
    }
    if (!plan.source) { kept.unmatched++; plans.push(plan); continue; }
    const side = Math.min(cap, plan.source.width);
    plan.target = [side, Math.round(side / ratio)];
    // R334: a map with no larger source is still encoded again from the source at the same size (the packing's
    // WebP at quality 80–82 left blocky artefacts).
    if (plan.target[0] <= meta.width) { plan.target = [meta.width, meta.height]; plan.recode = true; kept.small++; }
    plans.push(plan);
  }
  // The player car's budget (never below what the car already had): over it, the largest raised maps (normals first)
  // step down by half until it fits.
  const total = () => plans.reduce((sum, plan) => sum + gpuBytes(...(plan.target ?? [plan.width, plan.height])), 0);
  const limit = Math.max(BUDGET, plans.reduce((sum, plan) => sum + gpuBytes(plan.width, plan.height), 0));
  if (!lod) {
    for (let guard = 0; guard < 200 && total() > limit; guard++) {
      const raised = plans.filter(plan => plan.target && !plan.recode && plan.target[0] > plan.width);
      if (!raised.length) break;
      raised.sort((a, b) => (b.target[0] * b.target[1] + (b.slots.includes('normalTexture') ? 1e9 : 0)) - (a.target[0] * a.target[1] + (a.slots.includes('normalTexture') ? 1e9 : 0)));
      const plan = raised[0];
      plan.target = [Math.round(plan.target[0] / 2), Math.round(plan.target[1] / 2)];
      if (plan.target[0] <= plan.width) { plan.target = [plan.width, plan.height]; plan.recode = true; }
    }
  }
  const before = plans.reduce((sum, plan) => sum + gpuBytes(plan.width, plan.height), 0);
  const replaced = new Map();
  if (!SURVEY) {
    for (const plan of plans) {
      if (!plan.target) continue;
      const mime = plan.image.mimeType ?? 'image/webp';
      let pipeline = sharp(plan.source.bytes).resize(plan.target[0], plan.target[1], { fit: 'fill' });
      pipeline = mime === 'image/png' ? pipeline.png({ compressionLevel: 9 }) : mime === 'image/jpeg' ? pipeline.jpeg({ quality: QUALITY }) : pipeline.webp({ quality: QUALITY, alphaQuality: 100, effort: 5 });
      replaced.set(plan.image.bufferView, await pipeline.toBuffer());
    }
    writeGlb(path.join(outDir, name), glb.json, glb.bin, replaced);
  }
  const raisedPlans = plans.filter(plan => plan.target && !plan.recode);
  const recoded = plans.filter(plan => plan.recode).length;
  const bytesBefore = fs.statSync(path.join(modelsDir, name)).size;
  const bytesAfter = SURVEY ? null : fs.statSync(path.join(outDir, name)).size;
  return {
    file: name, images: plans.length, raised: raisedPlans.length, recoded, ...kept,
    sizes: raisedPlans.map(plan => `${plan.width}→${plan.target[0]}`).join(' '),
    gpuMB: [+(before / 1048576).toFixed(1), +(total() / 1048576).toFixed(1)],
    kb: [Math.round(bytesBefore / 1024), bytesAfter === null ? null : Math.round(bytesAfter / 1024)],
    worst: raisedPlans.length ? +Math.max(...raisedPlans.map(plan => plan.diff.block)).toFixed(1) : 0,
  };
}

fs.mkdirSync(outDir, { recursive: true });
const ids = fs.readdirSync(modelsDir).filter(file => file.endsWith('.glb') && !file.endsWith('-lod.glb')).map(file => file.slice(0, -4)).filter(id => !ONLY.length || ONLY.includes(id)).sort();
const report = [];
for (const id of ids) {
  const sources = await sourceImages(id);
  // --lod-only (R335): just the LOD files, e.g. the ULTRA quality's traffic set (--lod=512, saved as <id>-lod-ultra.glb).
  for (const lod of LOD_ONLY ? [true] : [false, true]) {
    if (!fs.existsSync(path.join(modelsDir, `${id}${lod ? '-lod' : ''}.glb`))) continue;
    const row = await upgrade(id, lod, sources);
    report.push(row);
    console.log(`${row.file.padEnd(34)} images ${String(row.images).padStart(2)} raised ${String(row.raised).padStart(2)} recoded ${String(row.recoded).padStart(2)} (kept: ${row.unmatched} edited/unmatched, ${row.undrawn} not drawn)  GPU ${row.gpuMB[0]} → ${row.gpuMB[1]} MB  file ${row.kb[0]} → ${row.kb[1] ?? '?'} KB  worst block ${row.worst}`);
  }
}
if (!SURVEY) fs.writeFileSync(path.join(outDir, 'textures.json'), JSON.stringify(report, null, 2));
