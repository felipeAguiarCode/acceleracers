// R335: the ULTRA graphics quality: nothing in a race drawn compressed or cut down (resolution, multisampling, shadow,
// traffic maps, generated textures), whatever the machine pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { QUALITIES, QUALITY_LABEL, ULTRA, baseQuality, nextQuality, parseQuality } from '../src/render/quality';
import { HIGH_LOAD_STEPS, LOAD_STEPS, ULTRA_LOAD_STEPS, loadSteps } from '../src/render/frameGovernor';
import { CANVAS_DETAIL_MAX, canvasTexture, getCanvasDetail, setCanvasDetail } from '../src/world/common';
import { CARS } from '../src/game';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('R335: three qualities, saved and walked lightest first; ULTRA counts as the high one for the two-level parts', () => {
  assert.deepEqual(QUALITIES, ['low', 'high', 'ultra']);
  assert.deepEqual(QUALITIES.map(quality => QUALITY_LABEL[quality]), ['LOW', 'HIGH', 'ULTRA']);
  assert.equal(parseQuality('ultra'), 'ultra');
  assert.equal(parseQuality('low'), 'low');
  assert.equal(parseQuality('high'), 'high');
  assert.equal(parseQuality('anything'), 'high', 'old or broken saves stay on the high quality');
  assert.equal(parseQuality(null), 'high');
  assert.equal(baseQuality('ultra'), 'high');
  assert.equal(baseQuality('low'), 'low');
  assert.equal(nextQuality('low'), 'high');
  assert.equal(nextQuality('high'), 'ultra');
  assert.equal(nextQuality('ultra'), 'low');
  const main = read('src', 'main.ts');
  assert.match(main, /let quality: Quality = parseQuality\(getSaved\('rosso-quality', 'high'\)\);/);
  assert.match(main, /setQuality\(nextQuality\(quality\)\)/, 'the toolbar button walks the three');
  for (const menu of ['pauseMenu.ts', 'arcadeMenu.ts']) assert.match(read('src', 'ui', menu), /QUALITIES\.map\(each => QUALITY_LABEL\[each\]\)/, `${menu}: the three in OPTIONS`);
});

test('R335: on ULTRA the governor has nothing to take away and stays on step 0', () => {
  assert.equal(ULTRA_LOAD_STEPS.length, LOAD_STEPS.length);
  for (const step of ULTRA_LOAD_STEPS) assert.deepEqual(step, { scale: 1, msaa: 8, reach: 1, hudBlur: true, smoke: 1 });
  assert.equal(loadSteps('ultra'), ULTRA_LOAD_STEPS);
  assert.equal(loadSteps('high'), HIGH_LOAD_STEPS);
  assert.ok(ULTRA_LOAD_STEPS[0].msaa >= HIGH_LOAD_STEPS[0].msaa);
  const main = read('src', 'main.ts');
  assert.match(main, /const judged = quality !== 'ultra' && !raceLoading/, 'not judged on ULTRA');
  assert.match(main, /clampStep\(next === 'ultra' \? 0 :/, 'a saved step never applies to ULTRA');
});

test('R335: ULTRA draws above ALTA: 1.5×–2× the screen, the GPU\'s samples up to 8×, a 4096 shadow map', () => {
  assert.ok(ULTRA.renderMin > 1.25 && ULTRA.renderMax >= ULTRA.renderMin);
  assert.equal(ULTRA.msaa, 8);
  assert.equal(ULTRA.shadowMap, 4096);
  const renderer = read('src', 'renderer.ts');
  assert.match(renderer, /export const RENDER_RATIO = \{ ultraMin: ULTRA\.renderMin, ultraMax: ULTRA\.renderMax, highMin: 1\.25,/);
  assert.match(renderer, /export const shadowMapSize = \(quality: Quality\) => \(quality === 'ultra' \? ULTRA\.shadowMap : SHADOW_MAP_SIZE\);/);
  assert.match(renderer, /const msaaFor = \(samples: number\) => Math\.min\(samples, renderer\.capabilities\.maxSamples \|\| 4\);/);
  assert.match(renderer, /post\?\.setSamples\(msaaFor\(load\.msaa\)\);/);
  assert.match(renderer, /const extent = turntable \? TURNTABLE_SHADOW_EXTENT : SHADOW_EXTENT;/, 'the showroom fits its shadow map to the platform');
  assert.match(renderer, /const texel = \(extent \* 2\) \/ sun\.shadow\.mapSize\.x;/, 'the shadow snapping follows the active camera and map size');
  // Everything the high quality turns on (post, flare, traffic range) is on for ULTRA too.
  assert.doesNotMatch(renderer, /quality === 'high'(?!\s*\?)/);
});

test('R335: the generated textures are drawn at twice the resolution on ULTRA, capped, with per-pixel noise laid in unsmoothed', () => {
  const calls: string[] = [];
  // One 2D context per canvas, like a browser (the texture's and its scratch canvas each have their own).
  const contexts: { imageSmoothingEnabled: boolean }[] = [];
  const newContext = (scratch: boolean) => {
    const context = {
      imageSmoothingEnabled: true,
      scale(x: number, y: number) { calls.push(`scale ${x} ${y}`); },
      putImageData(data: { width: number }) { if (!scratch) calls.push(`put ${data.width}`); },
      drawImage(_: unknown, dx: number, dy: number) { calls.push(`draw ${dx} ${dy} smooth ${this.imageSmoothingEnabled}`); },
      fillRect() { calls.push('fill'); },
    };
    contexts.push(context);
    return context;
  };
  const canvases: { width: number; height: number }[] = [];
  const fakeDocument = { createElement: () => { const index = canvases.length; let context: ReturnType<typeof newContext> | undefined; const canvas = { width: 0, height: 0, getContext: () => (context ??= newContext(false)) }; void index; canvases.push(canvas); return canvas; } };
  const saved = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = fakeDocument;
  try {
    setCanvasDetail(1);
    canvasTexture(256, 128, ctx => ctx.fillRect(0, 0, 1, 1));
    assert.deepEqual([canvases[0].width, canvases[0].height], [256, 128], 'ALTA: as drawn');
    assert.deepEqual(calls, ['fill']);
    setCanvasDetail(ULTRA.canvasDetail);
    assert.equal(getCanvasDetail(), 2);
    calls.length = 0;
    canvasTexture(256, 128, ctx => ctx.putImageData({ width: 256 } as ImageData, 0, 0));
    const ultra = canvases.at(-2)!;
    assert.deepEqual([ultra.width, ultra.height], [512, 256], 'ULTRA: twice the pixels');
    // The pixels land on a scratch canvas at the logical size, then go through the scale, nearest-neighbour.
    assert.deepEqual(calls, ['scale 2 2', 'put 256', 'draw 0 0 smooth false'], 'noise goes through the scale, nearest-neighbour');
    assert.ok(contexts.every(context => context.imageSmoothingEnabled), 'smoothing restored');
    canvasTexture(1024, 307, () => undefined);
    const sign = canvases.at(-2)!;
    assert.deepEqual([sign.width, sign.height], [CANVAS_DETAIL_MAX, 614], 'a 1024 sign doubles up to the cap');
    canvasTexture(2048, 64, () => undefined);
    assert.equal(canvases.at(-1)!.width, CANVAS_DETAIL_MAX, 'never past the cap (no scaling, so no scratch canvas)');
  } finally {
    setCanvasDetail(1);
    (globalThis as { document?: unknown }).document = saved;
  }
  // The sign draws in its logical size (it used to read the canvas' own size).
  assert.match(read('src', 'world', 'common.ts'), /const width = size, height = Math\.round\(size \* 0\.3\);/);
  // The next race rebuilds the circuit if the generated texture resolution changed.
  assert.match(read('src', 'renderer.ts'), /if \(worldCircuit === CIRCUIT && worldDetail === getCanvasDetail\(\)\) return circuitBuild;/);
  assert.match(read('src', 'main.ts'), /await Promise\.all\(\[\s+renderer\.setCircuit\(\),\s+renderer\.setCar\(selectedCar, true, storyRun \? storyCarColor\(storyRun\.campaign\) : undefined\),\s+\]\);/);
});

/** The GLB's images (WebP widths) and its non-image buffer views. */
function glb(file: string) {
  const buf = readFileSync(resolve(project, 'dist', 'assets', 'models', file));
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'));
  const bin = buf.subarray(28 + jsonLength);
  const imageViews = new Set((json.images ?? []).map((image: { bufferView: number }) => image.bufferView));
  const view = (index: number) => { const v = json.bufferViews[index]; return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength); };
  const widths = (json.images ?? []).map((image: { bufferView: number }) => {
    const data = view(image.bufferView);
    const kind = data.toString('ascii', 12, 16);
    return kind === 'VP8 ' ? data.readUInt16LE(26) & 0x3fff : kind === 'VP8L' ? (data.readUInt32LE(21) & 0x3fff) + 1 : 1 + data.readUIntLE(24, 3);
  }) as number[];
  const geometry = json.bufferViews.map((_: unknown, index: number) => (imageViews.has(index) ? null : view(index)));
  return { json, widths, geometry };
}

test('R335: the ULTRA traffic files are the LOD files with 512 px maps only, credited', () => {
  const credits = JSON.parse(read('dist', 'assets', 'vehicle-credits.json')) as { vehicles: { files: { url: string; role: string; bytes: number }[] }[] };
  let files = 0;
  for (const car of CARS) {
    const name = car.modelPath.split('/').pop()!.replace('.glb', '');
    if (!existsSync(resolve(project, 'dist', 'assets', 'models', `${name}-lod-ultra.glb`))) continue;
    files++;
    const lod = glb(`${name}-lod.glb`);
    const ultra = glb(`${name}-lod-ultra.glb`);
    assert.equal(ultra.widths.length, lod.widths.length, `${name}: same images`);
    assert.ok(Math.max(...ultra.widths) <= 512 || Math.max(...ultra.widths) === Math.max(...lod.widths), `${name}: maps up to 512 px`);
    assert.ok(ultra.widths.every((width, index) => width >= lod.widths[index]), `${name}: no map smaller than on ALTA`);
    assert.deepEqual(JSON.stringify(ultra.json.textures), JSON.stringify(lod.json.textures), `${name}: image i is image i`);
    ultra.geometry.forEach((view: Buffer | null, index: number) => {
      const other = lod.geometry[index] as Buffer | null;
      assert.ok(view === null ? other === null : !!other && view.equals(other), `${name}: geometry view ${index} identical`);
    });
    const entry = credits.vehicles.flatMap(vehicle => vehicle.files).find(file => file.url === `/assets/models/${name}-lod-ultra.glb`);
    assert.ok(entry && entry.role === 'lod-ultra', `${name}: credited`);
    assert.equal(entry!.bytes, readFileSync(resolve(project, 'dist', 'assets', 'models', `${name}-lod-ultra.glb`)).length);
  }
  assert.ok(files >= 40, `${files} ULTRA traffic files`);
  assert.equal(Math.max(...glb('honda-nsx-lod-ultra.glb').widths), ULTRA.lodTexture);
  const renderer = read('src', 'renderer.ts');
  assert.match(renderer, /loader\.loadAsync\(`\.\/\$\{car\.modelPath\.replace\('\.glb', '-lod-ultra\.glb'\)\}`\)/);
  assert.match(renderer, /texture\.dispose\(\);\n    texture\.source = source;\n    texture\.needsUpdate = true;/, 'a new size needs a new GPU texture');
});
