// bends (R341): list a circuit's bends, from the game's own centreline, to place scenes on one (the title picture
// drifts through a bend). A bend is a stretch where the curvature keeps one sign above --min (1/m) for at least --len m.
// usage: node --import tsx development/tracks/bends.ts --circuit=underground [--min=0.004] [--len=60] [--top=12]
import { selectCircuit } from '../../src/circuits';

const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, '').split('=')) as [string, string][]);
const id = args.circuit ?? 'coast';
const min = Number(args.min ?? 0.004);
const minLength = Number(args.len ?? 60);
const top = Number(args.top ?? 12);

selectCircuit(id);
// Read the track after selectCircuit: a destructured import would keep the coast's.
const trackModule = await import('../../src/track');
const track = trackModule.ROSSO_TRACK;
const total = trackModule.TOTAL_LENGTH;

type Bend = { start: number; end: number; side: 'right' | 'left'; radius: number; turn: number };
const bends: Bend[] = [];
let open: { start: number; sign: number; peak: number } | null = null;
for (let d = 0; d <= total; d += 2) {
  const k = track.curvature(d);
  const sign = Math.abs(k) >= min ? Math.sign(k) : 0;
  if (open && sign !== open.sign) {
    if (d - open.start >= minLength) {
      const turn = Math.abs(track.heading(open.start) - track.heading(d)) * 180 / Math.PI;
      bends.push({ start: open.start, end: d, side: open.sign > 0 ? 'right' : 'left', radius: Math.round(1 / open.peak), turn: Math.round(turn) });
    }
    open = null;
  }
  if (!open && sign) open = { start: d, sign, peak: 0 };
  if (open) open.peak = Math.max(open.peak, Math.abs(k));
}

console.log(`${id}: ${Math.round(total)} m, ${bends.length} bends of ${minLength} m+ above ${min}/m (radius under ${Math.round(1 / min)} m)`);
for (const bend of bends.sort((a, b) => b.turn - a.turn).slice(0, top)) {
  console.log(`  ${String(bend.start).padStart(6)}–${String(bend.end).padEnd(6)} m  ${bend.side.padEnd(5)}  ${String(bend.end - bend.start).padStart(4)} m  min radius ${String(bend.radius).padStart(4)} m  turn ${bend.turn}°`);
}
