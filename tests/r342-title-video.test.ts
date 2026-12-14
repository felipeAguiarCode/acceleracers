// R342: the title's background is a video: ten seconds of the F40 and AGENT NITRO's RX-7 holding a drift side by side
// down the underground expressway's tube, seen from ahead, captured from the game on a virtual clock and looped where
// the frames match best (the seam blended), over the print, which is its first frame and its poster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const menu = read('src', 'ui', 'arcadeMenu.ts');
const css = read('src', 'styles', 'cabinet.css');
const ui = (name: string) => resolve(project, 'dist', 'assets', 'ui', name);

/** Duration (s) and picture size of an MP4 (the movie header and the first track header). */
function mp4Info(file: string): { seconds: number; width: number; height: number } {
  const data = readFileSync(file);
  assert.equal(data.toString('ascii', 4, 8), 'ftyp');
  const mvhd = data.indexOf('mvhd');
  const tkhd = data.indexOf('tkhd');
  assert.ok(mvhd > 0 && tkhd > 0, 'movie and track headers');
  assert.equal(data[mvhd + 4], 0, 'version 0 movie header');
  const seconds = data.readUInt32BE(mvhd + 20) / data.readUInt32BE(mvhd + 16);
  assert.equal(data[tkhd + 4], 0, 'version 0 track header');
  return { seconds, width: data.readUInt32BE(tkhd + 80) >>> 16, height: data.readUInt32BE(tkhd + 84) >>> 16 };
}

test('R342: the title plays a muted looping video over the print (its poster), none when motion is reduced', () => {
  assert.match(menu, /export const TITLE_VIDEO = \{ mp4: 'assets\/ui\/title-drift\.mp4', webm: 'assets\/ui\/title-drift\.webm' \};/);
  // In the print's own layer, over the image: the poster is the print, so the change is not seen when it starts.
  assert.match(menu, /<div class="cab-title-photo" aria-hidden="true"><img src="\$\{TITLE_PHOTO\}" alt="" decoding="async" draggable="false">\$\{titleVideo\(\)\}<\/div>/);
  const video = /<video class="cab-title-video"[^>]*>/.exec(menu)?.[0] ?? '';
  for (const attribute of ['poster="${TITLE_PHOTO}"', ' autoplay', ' muted', ' loop', ' playsinline', ' disablepictureinpicture', ' tabindex="-1"']) assert.ok(video.includes(attribute), attribute);
  assert.doesNotMatch(video, /controls/);
  // H.264 first (hardware decoding everywhere), AV1 for a browser without it; no VP9 (this machine's Chrome failed to
  // decode it). A video that fails goes away and leaves the print.
  assert.match(menu, /<source src="\$\{TITLE_VIDEO\.mp4\}" type='video\/mp4; codecs="avc1.640032"'><source src="\$\{TITLE_VIDEO\.webm\}" type='video\/webm; codecs="av01\.0\.08M\.08"'><\/video>/);
  assert.match(menu, /video\.addEventListener\('error', \(\) => video\.remove\(\), \{ once: true \}\);/);
  assert.match(menu, /function titleVideo\(\): string \{\n    if \(reducedMotion\(\)\) return '';/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.cab-title-video \{ display: none; \}/);
  // Started once the title is built, muted as a property too (the autoplay rule reads it); a refusal leaves the print.
  assert.match(menu, /if \(screen === 'title'\) playTitleVideo\(\);/);
  assert.match(menu, /video\.muted = true;\n    video\.play\(\)\?\.catch\(/);
  // The same framing, tint and slow push as the print, the video over it.
  assert.match(css, /\.cab-title-photo :is\(img, video\) \{\r?\n  display: block;/);
  assert.match(css, /\.cab-title-photo video \{ position: absolute; inset: 0; \}/);
});

test('R342: the video files: about ten seconds of 1920 × 1080, light enough for a title (MP4 H.264 and WebM AV1)', () => {
  const webm = ui('title-drift.webm');
  const mp4 = ui('title-drift.mp4');
  for (const file of [webm, mp4]) assert.ok(existsSync(file), file);
  const head = readFileSync(webm).subarray(0, 64);
  assert.equal(head.readUInt32BE(0), 0x1a45dfa3, 'EBML header');
  assert.ok(head.includes(Buffer.from('webm')), 'webm doctype');
  assert.ok(readFileSync(webm).subarray(0, 4096).includes(Buffer.from('V_AV1')), 'AV1 track');
  assert.ok(readFileSync(mp4).subarray(0, 1 << 20).includes(Buffer.from('avcC')), 'H.264 track');
  const info = mp4Info(mp4);
  assert.ok(info.seconds >= 9.6 && info.seconds <= 10.5, `${info.seconds.toFixed(2)} s`);
  assert.deepEqual({ width: info.width, height: info.height }, { width: 1920, height: 1080 });
  for (const file of [webm, mp4]) assert.ok(statSync(file).size < 8 * 1024 * 1024, `${file}: ${(statSync(file).size / 1048576).toFixed(1)} MB`);
});

test('R342: the local server sends the video with its type and in byte ranges (a browser seeks back to loop it)', async () => {
  const serve = read('scripts', 'serve.mjs');
  assert.match(serve, /'\.webm': 'video\/webm', '\.mp4': 'video\/mp4'/);
  const port = 18342 + Math.floor(Math.random() * 400);
  const child = spawn(process.execPath, [resolve(project, 'scripts', 'serve.mjs')], { env: { ...process.env, ROSSO_PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise<void>((done, fail) => {
      const timer = setTimeout(() => fail(new Error('server did not start')), 8000);
      child.stdout.on('data', chunk => { if (String(chunk).includes(`localhost:${port}`)) { clearTimeout(timer); done(); } });
      child.on('exit', code => { clearTimeout(timer); fail(new Error(`server exited ${code}`)); });
    });
    const size = statSync(ui('title-drift.webm')).size;
    const part = await fetch(`http://127.0.0.1:${port}/assets/ui/title-drift.webm`, { headers: { Range: 'bytes=0-15' } });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-type'), 'video/webm');
    assert.equal(part.headers.get('content-range'), `bytes 0-15/${size}`);
    assert.equal((await part.arrayBuffer()).byteLength, 16);
    const whole = await fetch(`http://127.0.0.1:${port}/assets/ui/title-drift.mp4`, { method: 'HEAD' });
    assert.equal(whole.status, 200);
    assert.equal(whole.headers.get('content-type'), 'video/mp4');
    assert.equal(whole.headers.get('accept-ranges'), 'bytes');
    const beyond = await fetch(`http://127.0.0.1:${port}/assets/ui/title-drift.webm`, { headers: { Range: `bytes=${size}-` } });
    assert.equal(beyond.status, 416);
  } finally {
    child.kill();
  }
});

test('R342: the video is made by a headless scenario that can run again: virtual clock, scripted drift, camera car, loop search', () => {
  const scenario = read('development', 'headless', 'scenarios', 'title-video.mjs');
  // The page's clock on a virtual one: every frame is 1/30 s of game time, whatever its capture costs.
  assert.match(scenario, /window\.requestAnimationFrame = cb => \{ queue\.push\(cb\); return queue\.length; \};/);
  assert.match(scenario, /performance\.now = \(\) => tv\.now;/);
  assert.match(scenario, /extra: \{ 'rosso-quality': 'ultra' \}/);
  assert.match(scenario, /rival: 'agent-nitro', car: 'ferrari-f40'/);
  // Both cars scripted through the game's own rules; the lens on the road, ahead of them, looking back.
  assert.match(scenario, /dbg\.drive\(p, r\);/);
  assert.match(scenario, /rail: \{ lateral: lens, lookLateral: lens \}/);
  // The loop: the best start and length, the seam blended, both encodings and the poster written next to the print.
  assert.match(scenario, /for \(let length = loop - slack; length <= loop \+ slack; length\+\+\)/);
  assert.match(scenario, /const mix = w \* w \* \(3 - 2 \* w\);/);
  assert.match(scenario, /'libx264'/);
  assert.match(scenario, /'libaom-av1'/);
  assert.doesNotMatch(scenario, /'libvpx-vp9'/);
  assert.match(scenario, /const poster = join\(outDir, 'title-drift\.webp'\);/);
  // The debug hooks it needs, only with ?debug: scripted inputs for both cars and the camera car.
  assert.match(read('src', 'main.ts'), /drive\(player\?: GameInput \| null, rival\?: GameInput \| null\) \{/);
  assert.match(read('src', 'main.ts'), /const own = debugDrive \?\? input;/);
  assert.match(read('src', 'battle', 'session.ts'), /const rivalDriving = rivalOverride \?\? ai\.input;/);
  assert.match(read('src', 'renderer.ts'), /if \(debugCamera\?\.rail\) \{/);
});

test('R342: the 3D scene is not drawn under the opaque print and video of the title (it took the GPU from the video)', () => {
  const main = read('src', 'main.ts');
  assert.match(menu, /coversScene: \(\) => !inShowroom\(\) && !\(screen === 'story' && story\.previewing\) && built === screen && !root\.classList\.contains\('hidden'\),/);
  assert.match(main, /const covered = loading\.active \|\| \(titleCover && mode === 'garage' && !!menu\?\.coversScene\(\)\);\r?\n  sceneCovered = covered;\r?\n  if \(!covered\) renderer\.render\(/); // R344: the performance overlay reads sceneCovered
  // The A/B switch, debug only.
  assert.match(main, /titleCover\(on\?: boolean\) \{ if \(on !== undefined\) titleCover = on;/);
  assert.ok(existsSync(resolve(project, '.docs', 'technical', 'title-video-cover.md')));
});
