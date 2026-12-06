// heap: who keeps what grows in the JS heap over a long session (R294). Goes round --circuits --rounds times (each
// circuit with a car of its own, driving --drive s), takes a heap snapshot after round --from and after the last one,
// and compares them twice: by constructor, and by retainer path (heapSummary.mjs byRetainer: the arrays' element
// stores and the ArrayBuffers summed by the path that reaches them from the roots). A growing cache or history then
// shows by name (`RaceRenderer.marks[]`, `ƒupdate<history>`…). The memory scenario says *whether* the heap grows;
// this one says *where*. Runs with `?debug` only (no meter), as players run the game plus the debug hooks.
// options: --circuits=coast,touge,sakura,shiosai,miami,highway --rounds=4 --from=2 --drive=8 --course=expert --depth=5 --top=25
// Writes heap.md and heap.json to the output folder.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withStorage } from '../driver.mjs';
import { byRetainer, diffSummaries, summarize, takeSnapshot } from '../heapSummary.mjs';

const CARS = ['f40', 'aventador', 'toyota-ae86', 'mclaren-f1lm', 'ferrari-roma', 'lamborghini-huracan', '458'];
const SPOT = { coast: 1500, touge: 2500, sakura: 3000, shiosai: 2000, miami: 7900, highway: 4000 };

export default async function heap(game, { circuits = 'coast,touge,sakura,shiosai,miami,highway', rounds = 4, from = 2, drive = 8, course = 'expert', depth = 5, top = 25 } = {}) {
  const circuitList = String(circuits).split(',');
  await game.sleep(800);
  await withStorage(game, { 'rosso-driver-name': 'HEAP' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(1500);
  const ready = async () => {
    for (let i = 0; i < 600; i++) {
      const state = await game.getState();
      if (state.loading) await game.debug('skipLoading');
      if (state.mode === 'race' && !state.loading) return;
      await game.sleep(200);
    }
    throw new Error('the race did not start');
  };
  let before = null;
  let after = null;
  for (let round = 1; round <= Number(rounds); round++) {
    for (const [index, circuit] of circuitList.entries()) {
      await game.debug('race', { circuit, course, car: CARS[index % CARS.length] });
      await ready();
      await game.down('KeyW');
      await game.debug('teleport', SPOT[circuit] ?? 1500, 200, 5, 0);
      await game.sleep(Number(drive) * 1000);
      await game.up('KeyW');
    }
    if (round !== Number(from) && round !== Number(rounds)) continue;
    const snapshot = await takeSnapshot(game);
    const taken = { kinds: summarize(snapshot), paths: byRetainer(snapshot, { depth: Number(depth) }) };
    const heapUsage = await game.send('Runtime.getHeapUsage');
    console.log(`round ${round}: heap ${(heapUsage.usedSize / 1048576).toFixed(1)} MB, ${taken.kinds.size} kinds, ${taken.paths.size} retainer paths`);
    if (round === Number(from)) before = taken; else after = taken;
  }
  if (!before || !after) throw new Error('--from must be below --rounds');
  const kb = bytes => `${bytes >= 0 ? '+' : ''}${(bytes / 1024).toFixed(1)} KB`;
  const kinds = diffSummaries(before.kinds, after.kinds, Number(top));
  const paths = diffSummaries(before.paths, after.paths, Number(top));
  const kindLines = kinds.rows.map(row => `${kb(row.bytes).padStart(12)}  ${String(row.count >= 0 ? `+${row.count}` : row.count).padStart(7)}  ${row.kind}`);
  const pathLines = paths.rows.map(row => `${kb(row.bytes).padStart(12)}  ${String(row.count >= 0 ? `+${row.count}` : row.count).padStart(7)}  ${row.kind}`);
  console.log(`--- round ${from} → ${rounds}: ${kb(kinds.total)} in all ---\nby constructor:\n${kindLines.join('\n')}\nby retainer path:\n${pathLines.join('\n')}`);
  writeFileSync(join(game.outDir, 'heap.json'), JSON.stringify({ circuits: circuitList, rounds, from, total: kinds.total, kinds: kinds.rows, paths: paths.rows }, null, 2));
  writeFileSync(join(game.outDir, 'heap.md'), [`# heap, round ${from} → ${rounds} (${circuitList.join(', ')})`, '', `${kb(kinds.total)} in all`, '', '## By constructor', '', '```', ...kindLines, '```', '', '## By retainer path', '', '```', ...pathLines, '```', ''].join('\n'));
}
