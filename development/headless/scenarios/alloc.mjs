// alloc: how much garbage a race makes (R294). Console racing games of the Burnout 3 and Need for Speed era kept
// their race loop free of allocations: nothing new per frame, everything from pools made at load, so no collector
// pause could cost a frame. This measures the same thing in the browser: while a race runs (cruising through the
// traffic, a drift with smoke and sparks, or a duel), V8's sampling heap profiler records every allocation, the
// collected ones too, and the report gives the allocation rate (MB/s, KB per frame) and the functions that allocate
// most (by their own bytes), with the source position. Build with `node scripts/build.mjs --profile` first for
// readable names (then build normally again).
//
// options: --circuit=coast --course=expert --scene=cruise|drift|duel --seconds=10 --at=1500 --kmh=220 --top=20
// Writes alloc.json to the output folder.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withStorage } from '../driver.mjs';

export default async function alloc(game, { circuit = 'coast', course = 'expert', scene = 'cruise', seconds = 10, at = 1500, kmh = 220, top = 20 } = {}) {
  await game.sleep(800);
  await withStorage(game, { 'rosso-driver-name': 'ALLOC' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(1200);
  if (scene === 'duel') await game.debug('battle', { rival: 'agent-nitro', course });
  else await game.debug('race', { circuit, course });
  for (let i = 0; i < 600; i++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (scene === 'duel') { await game.debug('battleSkipArrival'); await game.debug('battleSkipVersus'); }
    if (state.mode === 'race' && !state.loading && (scene !== 'duel' || (await game.debug('battleState'))?.phase === 'duel')) break;
    await game.sleep(200);
  }
  await game.down('KeyW');
  await game.debug('teleport', at, kmh, 5, 0);
  if (scene === 'drift') { await game.down('KeyD'); await game.sleep(150); await game.tap('KeyS', 180); }
  await game.sleep(3000);
  const frames0 = (await game.getState()).frames;
  await game.send('HeapProfiler.enable');
  await game.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const started = Date.now();
  if (scene === 'drift') {
    // Keep drifting: release and catch the slide every few seconds.
    for (let t = 0; t < seconds; t += 3) { await game.sleep(Math.min(3, seconds - t) * 1000); await game.tap('KeyS', 160); }
  } else await game.sleep(seconds * 1000);
  const { profile } = await game.send('HeapProfiler.stopSampling');
  const elapsed = (Date.now() - started) / 1000;
  const frames = (await game.getState()).frames - frames0;
  await game.up('KeyW');
  await game.up('KeyD');

  const byFunction = new Map();
  let total = 0;
  const walk = node => {
    const self = node.selfSize ?? 0;
    total += self;
    if (self) {
      const frame = node.callFrame;
      const where = frame.url ? `${frame.url.replace(/^.*\//, '')}:${frame.lineNumber + 1}:${frame.columnNumber + 1}` : '(native)';
      const key = `${frame.functionName || '(anonymous)'} ${where}`;
      byFunction.set(key, (byFunction.get(key) ?? 0) + self);
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(profile.head);
  const rate = total / elapsed;
  const rows = [...byFunction].sort((a, b) => b[1] - a[1]).slice(0, top).map(([name, bytes]) => ({ name, kbPerSecond: +(bytes / elapsed / 1024).toFixed(1), share: +(bytes / total * 100).toFixed(1) }));
  console.log(`${scene} on ${circuit}: ${(rate / 1048576).toFixed(2)} MB/s allocated, ${(total / Math.max(1, frames) / 1024).toFixed(1)} KB per frame (${frames} frames in ${elapsed.toFixed(1)} s)`);
  for (const row of rows) console.log(`  ${String(row.kbPerSecond).padStart(8)} KB/s ${String(row.share).padStart(5)}%  ${row.name}`);
  writeFileSync(join(game.outDir, 'alloc.json'), JSON.stringify({ scene, circuit, course, seconds: elapsed, frames, bytes: total, mbPerSecond: +(rate / 1048576).toFixed(3), kbPerFrame: +(total / Math.max(1, frames) / 1024).toFixed(2), top: rows }, null, 2));
}
