/**
 * Base-track generator, command line (R286): `npm run track -- [options]`.
 *
 *   --style=touge|mountain|coast|city|highway|bridge|underground   (default mountain)
 *   --seed=<n>            same seed, same track (default 1)
 *   --name=<id>           circuit id and folder name (default <style>-<seed>)
 *   --stages=<n>          number of stages (default: the style's)
 *   --stage-length=<m>    length of every stage (default: the style's range, ≥ 3000 m)
 *   --names=A,B,C,D       stage names (original names only; default Trecho 1…)
 *   --batch=<n>           lay out n seeds from --seed and keep them side by side, to pick one
 *   --out=<dir>           default development/output/tracks
 *   --list                list the styles and motifs
 *
 * Writes, for each track, development/output/tracks/<name>/: preview.svg (+ preview.png when sharp is installed in
 * development/), summary.md, circuit.ts (the code to paste into src/circuits.ts) and plan.json (everything, to model on).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateTrack, MOTIFS, statsOf, STYLES, trackOf, type TrackStyle } from './generator.ts';
import { circuitSnippet, renderSvg, summaryText, svgToPng } from './render.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = Object.fromEntries(process.argv.slice(2).map(arg => {
  const [key, ...rest] = arg.replace(/^--/, '').split('=');
  return [key, rest.length ? rest.join('=') : 'true'];
}));

if (args.list) {
  for (const spec of Object.values(STYLES)) {
    console.log(`${spec.id.padEnd(9)} ${spec.label}`);
    console.log(`          ${spec.stages} trechos de ${spec.stageLength.join('–')} m · ${spec.lanes.length} faixas · raio ≥ ${spec.minRadius === 1e9 ? '∞' : spec.minRadius} m · folga ${spec.clearance} m`);
  }
  console.log(`\nmotivos: ${Object.keys(MOTIFS).join(', ')}`);
  process.exit(0);
}

const style = (args.style ?? 'mountain') as TrackStyle;
if (!STYLES[style]) { console.error(`estilo desconhecido: ${style} (${Object.keys(STYLES).join(', ')})`); process.exit(1); }
const seed = Number(args.seed ?? 1);
const batch = Math.max(1, Number(args.batch ?? 1));
const outRoot = resolve(root, args.out ?? join('development', 'output', 'tracks'));

for (let i = 0; i < batch; i++) {
  const s = seed + i;
  const id = args.name ? (batch > 1 ? `${args.name}-${s}` : args.name) : `${style}-${s}`;
  const t0 = performance.now();
  const plan = generateTrack({
    id, style, seed: s,
    stages: args.stages ? Number(args.stages) : undefined,
    stageLength: args['stage-length'] ? Number(args['stage-length']) : undefined,
    names: args.names ? String(args.names).split(',') : undefined,
  });
  const track = trackOf(plan);
  const stats = statsOf(plan);
  const dir = join(outRoot, id);
  mkdirSync(dir, { recursive: true });
  const svg = renderSvg(plan, stats, track);
  writeFileSync(join(dir, 'preview.svg'), svg);
  const png = await svgToPng(svg, join(dir, 'preview.png'));
  writeFileSync(join(dir, 'summary.md'), summaryText(plan, stats));
  writeFileSync(join(dir, 'circuit.ts'), circuitSnippet(plan, stats));
  writeFileSync(join(dir, 'plan.json'), `${JSON.stringify({ ...plan, stats: { ...stats, estimate: { ...stats.estimate, speed: undefined } } }, null, 1)}\n`);
  console.log(summaryText(plan, stats).split('\n').slice(0, 9).join('\n'));
  console.log(`→ ${dir}${png ? '' : '  (sem preview.png: npm install --prefix development)'}  [${Math.round(performance.now() - t0)} ms]\n`);
  if (stats.clearance.length) process.exitCode = 1;
}
