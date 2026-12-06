// memory: what the game holds in memory over a long session (R294). Goes round every circuit --laps times, each
// circuit with a car of its own (so every race changes car: each brings its detailed model and its engine
// recordings; and a circuit's laps compare like with like), drives each race for
// --drive seconds at speed (the music plays, the traffic runs, the effects fire), then forces two garbage collections
// and reads:
// - the page's V8 heap (`Runtime.getHeapUsage`): the JS objects, and apart from them the ArrayBuffer backing stores
//   (vertex arrays, decoded audio, image data handed to JS);
// - the renderer's resources (`getState().renderer.memory`): geometries and textures alive on the GPU, the detailed
//   car models loaded, the toon material cache, and from R294 the estimated bytes of each kind;
// - the audio (`__rossoCoast.audio()`): decoded clips and songs and, from R294, their bytes;
// - the DOM (`Memory.getDOMCounters`): nodes and event listeners;
// - the operating system's numbers for the Chrome processes (processMemory.mjs, Windows): private bytes of the
//   renderer (the page: JS, decoded audio, images) and of the GPU process (the GPU's copies of buffers and textures).
// Then compares each circuit's laps: a session that keeps growing from lap to lap leaks. The first lap of a circuit
// comes before the first visit to the others and to their cars, so what is made once (compiled code, shader programs,
// caches filled on a first visit) lands between lap 1 and lap 2; it is reported apart ("first visit"), and the session
// is judged from lap --from (2 when there are 3 laps or more) to the last.
//
// With --meter (the default) the page runs with `?debug&meter`: the GPU memory meter (src/render/gpuMeter.ts: the
// bytes WebGL was asked for, by kind) and the leak census (geometries still on the GPU that nothing uses), at the
// cost of a `gl.getParameter` call per allocation; --meter=false measures the game exactly as players run it.
// With --snapshots, a heap snapshot after each race (heapSummary.mjs) says what the JS heap holds by constructor, and
// the report lists what grew on each circuit from one lap to the next (a few seconds per snapshot).
// options: --laps=3 --course=expert --drive=8 --circuits=coast,touge,sakura,shiosai,miami,highway --cars=cycle|<id>
//          --label= (in the report) --tolerance=8 (MB of growth allowed per circuit, lap --from → last) --meter=true
//          --snapshots=false --from=2
// Writes memory.json and memory.md to the output folder. Fails when a circuit grows past the tolerance or its GPU
// resources keep growing.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withStorage } from '../driver.mjs';
import { processMemory } from '../processMemory.mjs';
import { diffSummaries, heapSummary } from '../heapSummary.mjs';

const CIRCUITS = ['coast', 'touge', 'sakura', 'shiosai', 'miami', 'highway'];
const CARS = ['f40', 'aventador', 'toyota-ae86', 'mclaren-f1lm', 'ferrari-roma', 'lamborghini-huracan', '458'];
/** Where each circuit is driven (m along the course). */
const SPOT = { coast: 1500, touge: 2500, sakura: 3000, shiosai: 2000, miami: 7900, highway: 4000 };
const mb = bytes => +(bytes / 1048576).toFixed(1);

export default async function memory(game, { laps = 3, course = 'expert', drive = 8, circuits = CIRCUITS.join(','), cars = 'cycle', label = '', tolerance = 8, meter = 'true', snapshots = 'false', from } = {}) {
  const circuitList = String(circuits).split(',');
  const metered = String(meter) !== 'false';
  const snapshotting = String(snapshots) !== 'false';
  const fromLap = Math.min(Number(laps), Number(from ?? (Number(laps) >= 3 ? 2 : 1)));
  /** Heap summaries by `lap:circuit` (--snapshots). */
  const summaries = new Map();
  await game.sleep(800);
  if (metered && !game.url.includes('meter')) game.url = `${game.url}${game.url.includes('?') ? '&' : '?'}meter`;
  await withStorage(game, { 'rosso-driver-name': 'MEMORY' });
  await game.navigate(game.url);
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(1500);
  await game.send('HeapProfiler.enable');
  const ready = async () => {
    for (let i = 0; i < 600; i++) {
      const state = await game.getState();
      if (state.loading) await game.debug('skipLoading');
      if (state.mode === 'race' && !state.loading) return state;
      await game.sleep(200);
    }
    throw new Error('the race did not start');
  };
  const rows = [];
  const measure = async (lap, circuit, car) => {
    for (let i = 0; i < 2; i++) { await game.send('HeapProfiler.collectGarbage'); await game.sleep(400); }
    const heap = await game.send('Runtime.getHeapUsage');
    const dom = await game.send('Memory.getDOMCounters').catch(() => null);
    const state = await game.getState();
    const audio = await game.evaluate('window.__rossoCoast.audio ? window.__rossoCoast.audio() : null');
    const proc = processMemory(game.pid);
    const memory = state.renderer?.memory ?? {};
    const leaks = metered ? await game.debug('leaks').catch(() => null) : null;
    const row = {
      lap, circuit, car,
      heap: mb(heap.usedSize), heapTotal: mb(heap.totalSize), backing: mb(heap.backingStorageSize ?? 0), embedder: mb(heap.embedderHeapUsedSize ?? 0),
      geometries: memory.geometries, textures: memory.textures, hiResCars: memory.hiResCars, toonMaterials: memory.toonMaterials,
      gpuBytes: memory.bytes ?? null, leaks,
      audio: audio ? { loaded: audio.loaded, bytes: audio.bytes ?? null, music: audio.music ? { ready: audio.music.ready, pending: audio.music.pending, bytes: audio.music.bytes ?? null, mode: audio.music.mode ?? null } : null } : null,
      nodes: dom?.nodes ?? null, listeners: dom?.jsEventListeners ?? null,
      renderer: proc?.byType.renderer?.private ?? null, gpu: proc?.byType['gpu-process']?.private ?? null, chrome: proc?.private ?? null,
    };
    rows.push(row);
    if (snapshotting) summaries.set(`${lap}:${circuit}`, await heapSummary(game));
    const audioText = row.audio ? `audio ${row.audio.loaded} clips${row.audio.bytes != null ? ` ${mb(row.audio.bytes)} MB` : ''}, music ${JSON.stringify(row.audio.music?.ready ?? [])}${row.audio.music?.bytes != null ? ` ${mb(row.audio.music.bytes)} MB` : ''}` : 'audio -';
    const gpu = row.gpuBytes?.gpu;
    const gpuText = gpu ? `  webgl ${mb(gpu.total)} MB (buffers ${mb(gpu.buffers)}, images ${mb(gpu.images)}, targets ${mb(gpu.targets)}, renderbuffers ${mb(gpu.renderbuffers)}; ${gpu.counts.buffers} buf ${gpu.counts.textures} tex)  js copies: arrays ${mb(row.gpuBytes.cpuCopies)} MB, images ${mb(row.gpuBytes.images)} MB` : '';
    const leakText = leaks ? `  leaked geometries ${leaks.leaked}${leaks.groups.length ? ` (${leaks.groups.slice(0, 3).map(group => `${group.count}× ${group.kind}`).join('; ')})` : ''}` : '';
    console.log(`lap ${lap} ${circuit.padEnd(8)} ${car.padEnd(22)} heap ${String(row.heap).padStart(6)} MB  buffers ${String(row.backing).padStart(6)} MB  geo ${row.geometries} tex ${row.textures} hi-res ${row.hiResCars} toon ${row.toonMaterials}  ${audioText}  nodes ${row.nodes}  renderer ${row.renderer} MB  gpu ${row.gpu} MB  chrome ${row.chrome} MB${gpuText}${leakText}`);
    return row;
  };

  // The title screen, before any race.
  await measure(0, 'title', '-');
  let race = 0;
  for (let lap = 1; lap <= laps; lap++) {
    for (const [index, circuit] of circuitList.entries()) {
      const car = cars === 'cycle' ? CARS[index % CARS.length] : cars;
      race++;
      await game.debug('race', { circuit, course, car });
      await ready();
      await game.down('KeyW');
      await game.debug('teleport', SPOT[circuit] ?? 1500, 200, 5, 0);
      await game.sleep(drive * 1000);
      await game.up('KeyW');
      await measure(lap, circuit, car);
    }
  }

  // Lap --from against the last, circuit by circuit (the same car each lap: the comparison is what stays behind),
  // and the first visit (lap 1 → lap --from) apart.
  const lines = [];
  let growing = 0;
  const signed = (value, digits = 1) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
  for (const circuit of circuitList) {
    const first = rows.find(row => row.circuit === circuit && row.lap === 1);
    const settled = rows.find(row => row.circuit === circuit && row.lap === fromLap);
    const last = rows.filter(row => row.circuit === circuit).at(-1);
    if (!first || !settled || !last || settled === last) continue;
    const grow = (key, a = settled) => (last[key] ?? 0) - (a[key] ?? 0);
    const heapGrowth = grow('heap') + grow('backing');
    const firstVisit = (settled.heap + settled.backing) - (first.heap + first.backing);
    const rendererGrowth = grow('renderer');
    const resources = grow('geometries') + grow('textures');
    // The operating system's numbers move by tens of MB with the allocators' caches: reported, not judged.
    const bad = heapGrowth > tolerance || resources > 8;
    if (bad) growing++;
    lines.push(`${circuit.padEnd(8)} lap ${fromLap} → ${last.lap}: heap+buffers ${signed(heapGrowth)} MB  geo ${signed(grow('geometries'), 0)} tex ${signed(grow('textures'), 0)}  renderer ${signed(rendererGrowth)} MB  gpu ${signed(grow('gpu'))} MB${bad ? '  GROWS' : ''}${fromLap > 1 ? `   (first visit, lap 1 → ${fromLap}: heap+buffers ${signed(firstVisit)} MB, geo ${signed(settled.geometries - first.geometries, 0)})` : ''}`);
  }
  // What the JS heap gained on each circuit, lap after lap, by constructor (--snapshots).
  const heapLines = [];
  if (snapshotting) {
    const kb = bytes => `${bytes >= 0 ? '+' : ''}${(bytes / 1024).toFixed(0)} KB`;
    for (const circuit of circuitList) {
      for (let lap = 2; lap <= laps; lap++) {
        const before = summaries.get(`${lap - 1}:${circuit}`);
        const after = summaries.get(`${lap}:${circuit}`);
        if (!before || !after) continue;
        const { total, rows: grown } = diffSummaries(before, after, 8);
        heapLines.push(`${circuit} lap ${lap - 1} → ${lap}: ${kb(total)} in all; ${grown.map(entry => `${entry.kind} ${entry.count >= 0 ? '+' : ''}${entry.count} (${kb(entry.bytes)})`).join(', ')}`);
      }
    }
    console.log(`--- JS heap growth by constructor ---\n${heapLines.join('\n')}`);
  }
  const peak = key => Math.max(...rows.map(row => row[key] ?? 0));
  const summary = `peak heap ${peak('heap')} MB, buffers ${peak('backing')} MB, renderer ${peak('renderer')} MB, gpu process ${peak('gpu')} MB, chrome ${peak('chrome')} MB`;
  console.log(`--- lap ${fromLap} → last lap ---\n${lines.join('\n')}\n${summary}`);
  const md = [
    `# memory ${label}`.trim(), '',
    '| lap | circuit | car | heap MB | buffers MB | geo | tex | hi-res | audio MB | music MB | webgl MB | leaked geo | renderer MB | gpu MB | chrome MB |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(row => `| ${row.lap} | ${row.circuit} | ${row.car} | ${row.heap} | ${row.backing} | ${row.geometries ?? ''} | ${row.textures ?? ''} | ${row.hiResCars ?? ''} | ${row.audio?.bytes != null ? mb(row.audio.bytes) : ''} | ${row.audio?.music?.bytes != null ? mb(row.audio.music.bytes) : ''} | ${row.gpuBytes?.gpu ? mb(row.gpuBytes.gpu.total) : ''} | ${row.leaks?.leaked ?? ''} | ${row.renderer ?? ''} | ${row.gpu ?? ''} | ${row.chrome ?? ''} |`),
    '', '```', ...lines, summary, '```', '',
    ...(heapLines.length ? ['## JS heap growth by constructor', '', '```', ...heapLines, '```', ''] : []),
  ].join('\n');
  writeFileSync(join(game.outDir, 'memory.json'), JSON.stringify({ label, laps, course, from: fromLap, rows, growth: lines, heapGrowth: heapLines }, null, 2));
  writeFileSync(join(game.outDir, 'memory.md'), md);
  if (growing) throw new Error(`${growing} circuit(s) hold more memory on the last lap than on lap ${fromLap}`);
}
