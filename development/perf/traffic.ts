/**
 * Traffic physics benchmark and equivalence check (R295): the real Rapier model in Node, the real circuits and
 * courses, scripted drives that meet the traffic every way the game does (cruise, flat out, slow, stopped, drifts
 * between cars, lane changes through dense traffic, crashes, wrong way, a two-car duel, restarts and circuit
 * changes). For each run: the time of a physics step (mean, p99), the bodies and colliders in the world, the pool's
 * counters, and a signature of everything the player can feel (positions, speed, collisions, near misses, cars
 * passed, score, the traffic itself), sampled every half second.
 *
 * With the traffic pool on and off (TRAFFIC_POOL.enabled), the same seeds and inputs must give the same signature:
 * the pool changes how the game works inside, never how it plays.
 *
 * One thing can still tell two runs apart, and it is the physics engine's, not the pool's: when a car meets two
 * colliders in the same step (two rail segments at once), Rapier solves the two contacts in the order its broad
 * phase finds them, and that order follows the shape of its tree of every collider in the world. Any change to the
 * world does it, the pool's fewer bodies as much as one unrelated box 9 km away. So a run that differs is run once
 * more without the pool but with that box (the control): when the game without the pool parts from itself at the
 * same moment or sooner, the difference is the engine's contact order (reported as ENGINE ORDER), not a change of
 * the game; otherwise the run fails. development/perf/traffic-diverge.ts shows the step and the contacts.
 *
 * node --import tsx development/perf/traffic.ts [--runs=all|name,name] [--seconds=60] [--pool=both|on|off] [--repeat=3]
 * Writes development/output/perf-traffic/<stamp>.json and prints a table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { CIRCUITS, selectCircuit, circuitCourse } from '../../src/circuits.ts';
import { createGame, shiftGear, type GameEvent, type GameInput, type GameState } from '../../src/game.ts';
import { ROSSO_TRACK } from '../../src/track.ts';
import { createTraffic, resetTraffic, configureTraffic, type TrafficState } from '../../src/traffic.ts';
import type { TrafficConfig } from '../../src/courses.ts';
import { initPhysics } from '../../src/physics/rapier.ts';
import { createDuelModel, createRapierModel, PHYSICS_STEP, type DuelModel, type PhysicsModel } from '../../src/physics/vehicle.ts';

const args = Object.fromEntries(process.argv.slice(2).map(arg => { const [key, ...value] = arg.replace(/^--/, '').split('='); return [key, value.join('=') || 'true']; }));
const R = await initPhysics();
const poolModule = await import('../../src/physics/trafficPool.ts').catch(() => null);
const POOL = poolModule?.TRAFFIC_POOL as { enabled: boolean } | undefined;

type Script = (t: number, state: GameState, step: number) => GameInput;
interface Run {
  name: string;
  circuit: string;
  course: string;
  car?: string;
  /** Traffic of its own (wrong way). */
  traffic?: (config: TrafficConfig) => TrafficConfig;
  script: Script;
  /** A two-car duel: the rival's input. */
  rival?: Script;
  /** Restart the race every this many seconds (same seed, from the start). */
  restartEvery?: number;
  /** Change circuit every this many seconds (cycling through every circuit with traffic). */
  circuitEvery?: number;
  seconds?: number;
}

const idle: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
// GameState.speed is km/h; steer +1 turns right (lateral and yawOffset grow).
/** Lane changes through the traffic: steer toward a lane that moves every few seconds. */
const weave = (period: number, amplitude: number): Script => (t, state) => {
  const lanes = [-6.15, -2.05, 2.05, 6.15];
  const target = lanes[Math.floor(t / period) % lanes.length] * amplitude;
  return { throttle: 1, brake: 0, steer: Math.max(-0.6, Math.min(0.6, (target - state.lateral) * 0.08 - state.yawOffset * 0.9)), handbrake: false };
};
const RUNS: Run[] = [
  { name: 'cruise', circuit: 'coast', course: 'normal', script: (t, state) => ({ ...idle, throttle: state.speed < 150 ? 1 : 0, steer: -state.yawOffset - state.lateral * 0.05 }) },
  { name: 'flat-out', circuit: 'highway', course: 'expert', script: weave(5, 1) },
  { name: 'slow', circuit: 'coast', course: 'expert', script: (t, state) => ({ ...idle, throttle: state.speed < 40 ? 0.6 : 0, steer: -state.yawOffset - (state.lateral - 2.05) * 0.1 }) },
  { name: 'stopped', circuit: 'coast', course: 'expert', script: (t, state) => (t < 3 ? { ...idle, throttle: 1 } : { ...idle, brake: 1, steer: -state.yawOffset * 0.5 }) },
  { name: 'drift', circuit: 'coast', course: 'expert', script: (t, state) => ({ throttle: 1, brake: t % 4 < 0.12 ? 1 : 0, steer: Math.sin(t * 0.8) > 0 ? 1 : -1, handbrake: false }) },
  { name: 'dense-weave', circuit: 'miami', course: 'expert', script: weave(2.2, 1) },
  { name: 'crash', circuit: 'coast', course: 'expert', script: (t, state) => ({ ...idle, throttle: 1, steer: Math.max(-1, Math.min(1, (((Math.floor(t / 3) % 2) ? -6.15 : 6.15) - state.lateral) * 0.6)) }) },
  { name: 'wrong-way', circuit: 'coast', course: 'expert', traffic: config => ({ ...config, wrongWay: true }), script: weave(4, 1) },
  { name: 'touge', circuit: 'touge', course: 'expert', script: (t, state) => ({ throttle: state.speed < 120 ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, -state.yawOffset * 2 - state.lateral * 0.2)), handbrake: false }) },
  { name: 'reverse', circuit: 'coast', course: 'expert', script: (t, state) => (t % 12 < 6 ? { ...idle, throttle: 1, steer: -state.yawOffset } : { ...idle, throttle: 1, steer: 1, handbrake: t % 12 < 7 }) },
  { name: 'duel', circuit: 'miami', course: 'expert', script: weave(3, 1), rival: weave(4.5, 1) },
  { name: 'restarts', circuit: 'coast', course: 'expert', script: weave(3, 1), restartEvery: 12 },
  { name: 'circuits', circuit: 'coast', course: 'expert', script: weave(3, 1), circuitEvery: 15 },
];

interface Signature { lines: string[]; collisions: number; nearMisses: number; passed: number; respawns: number }
const r3 = (value: number) => Math.round(value * 1000) / 1000;

function stateLine(state: GameState, traffic: TrafficState): string {
  const cars = traffic.cars.map(car => `${car.index}:${r3(car.distance)}:${car.lane}:${car.direction}`).join(',');
  return `d${r3(state.distance)} l${r3(state.lateral)} v${r3(state.speed)} y${r3(state.yawOffset)} s${r3(state.slip)} p${state.carsPassed} sc${Math.round(state.score)} st${state.status} | ${cars}`;
}

function drive(run: Run, seconds: number, control = false): { stepMs: number[]; bodies: number; colliders: number; maxBodies: number; signature: Signature; pool: unknown } {
  const course = () => circuitCourse(run.course);
  let circuitIndex = CIRCUITS.findIndex(circuit => circuit.id === run.circuit);
  const withTraffic = CIRCUITS.filter(circuit => circuit.trafficScale > 0);
  const configFor = () => {
    const base = course().traffic;
    const circuit = CIRCUITS[circuitIndex];
    const scaled = circuit.trafficScale === 1 ? base : { ...base, count: Math.round(base.count * circuit.trafficScale), spacing: base.spacing / Math.max(0.1, circuit.trafficScale) };
    return run.traffic ? run.traffic(scaled) : scaled;
  };
  selectCircuit(CIRCUITS[circuitIndex].id);
  const seed = 4242;
  const newState = () => createGame(run.car ?? 'f40', 'auto', seed, 0, { start: 3600, bonus: 0 }, false, { wrongWay: !!run.traffic });
  let states = [newState()];
  if (run.rival) { const rival = newState(); rival.lateral = 2.05; states.push(rival); }
  const traffic = createTraffic(seed, configFor());
  const models: { single: PhysicsModel | null; duel: DuelModel | null } = { single: null, duel: null };
  const build = () => {
    models.single?.dispose(); models.duel?.dispose();
    models.single = run.rival ? null : createRapierModel(R, ROSSO_TRACK);
    models.duel = run.rival ? createDuelModel(R, ROSSO_TRACK) : null;
    // The control: one static box far from any road (it changes nothing but the broad phase's tree).
    if (control) (models.single ?? models.duel)!.world.createCollider(R.ColliderDesc.cuboid(1, 1, 1).setTranslation(9000, -50, 9000));
  };
  const model = () => (models.single ?? models.duel)!;
  const reset = () => {
    resetTraffic(traffic, seed, states[0].distance);
    if (models.single) models.single.reset(states[0], traffic); else models.duel!.reset(states, traffic);
  };
  build();
  reset();
  const signature: Signature = { lines: [], collisions: 0, nearMisses: 0, passed: 0, respawns: 0 };
  const stepMs: number[] = [];
  let maxBodies = 0;
  const steps = Math.round(seconds / PHYSICS_STEP);
  const count = (events: GameEvent[]) => {
    for (const event of events) {
      if (event.type === 'collision') signature.collisions++;
      if (event.type === 'near-miss') signature.nearMisses++;
      if (event.type === 'respawn') signature.respawns++;
    }
  };
  for (let i = 0; i < steps; i++) {
    const t = i * PHYSICS_STEP;
    if (run.restartEvery && i > 0 && i % Math.round(run.restartEvery / PHYSICS_STEP) === 0) {
      signature.passed += states[0].carsPassed;
      states = states.map(newState);
      reset();
    }
    if (run.circuitEvery && i > 0 && i % Math.round(run.circuitEvery / PHYSICS_STEP) === 0) {
      signature.passed += states[0].carsPassed;
      const next = withTraffic[(withTraffic.indexOf(CIRCUITS[circuitIndex]) + 1) % withTraffic.length];
      circuitIndex = CIRCUITS.indexOf(next);
      selectCircuit(next.id);
      configureTraffic(traffic, configFor());
      states = states.map(newState);
      build();
      reset();
    }
    const inputs = states.map((state, index) => (index === 0 ? run.script : run.rival!)(t, state, i));
    const start = performance.now();
    if (models.single) count(models.single.step(states[0], traffic, inputs[0]));
    else { const result = models.duel!.step(states, traffic, inputs); for (const events of result.events) count(events); }
    stepMs.push(performance.now() - start);
    if (i === 300) for (const state of states) if (state.transmission === 'manual') shiftGear(state, 1);
    maxBodies = Math.max(maxBodies, model().world.bodies.len());
    if (i % 60 === 0) signature.lines.push(states.map(state => stateLine(state, traffic)).join(' || '));
  }
  signature.passed += states[0].carsPassed;
  const world = model().world;
  const report = model().trafficPool?.(traffic.cars.length) ?? null;
  const pool = report && { capacity: report.capacity, peak: report.peakActive, expansions: report.expansions, recycled: report.recycled, bindings: report.bindings };
  const result = { stepMs, bodies: world.bodies.len(), colliders: world.colliders.len(), maxBodies, signature, pool };
  models.single?.dispose(); models.duel?.dispose();
  selectCircuit('coast');
  return result;
}

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { mean: +mean.toFixed(4), p50: +sorted[Math.floor(sorted.length * 0.5)].toFixed(4), p99: +sorted[Math.floor(sorted.length * 0.99)].toFixed(4), max: +sorted[sorted.length - 1].toFixed(3) };
}

const seconds = Number(args.seconds ?? 60);
const repeat = Math.max(1, Number(args.repeat ?? 1));
const selected = args.runs && args.runs !== 'all' ? RUNS.filter(run => String(args.runs).split(',').includes(run.name)) : RUNS;
const modes = !POOL ? ['off'] : args.pool === 'on' ? ['on'] : args.pool === 'off' ? ['off'] : ['off', 'on'];
const report: Record<string, unknown>[] = [];
let mismatches = 0;
console.log(`traffic physics: ${selected.length} runs × ${seconds} s, pool ${POOL ? modes.join('/') : 'n/a (before R295)'}, best of ${repeat}`);
for (const run of selected) {
  const byMode: Record<string, ReturnType<typeof drive> & { step: ReturnType<typeof stats> }> = {};
  for (const mode of modes) {
    if (POOL) POOL.enabled = mode === 'on';
    let best: (ReturnType<typeof drive> & { step: ReturnType<typeof stats> }) | null = null;
    for (let k = 0; k < repeat; k++) {
      const result = drive(run, run.seconds ?? seconds);
      const step = stats(result.stepMs);
      if (!best || step.mean < best.step.mean) best = { ...result, step };
    }
    byMode[mode] = best!;
  }
  const firstDifference = (a: string[], b: string[]) => { const index = a.findIndex((line, i) => line !== b[i]); return index < 0 && a.length !== b.length ? Math.min(a.length, b.length) : index; };
  const parted = modes.length < 2 ? -1 : firstDifference(byMode.off.signature.lines, byMode.on.signature.lines);
  const same = parted < 0;
  let verdict = same ? 'SAME' : 'DIFFERENT';
  let controlAt = -1;
  if (!same) {
    if (POOL) POOL.enabled = false;
    const controlRun = drive(run, run.seconds ?? seconds, true);
    controlAt = firstDifference(byMode.off.signature.lines, controlRun.signature.lines);
    if (controlAt >= 0 && controlAt <= parted) verdict = 'ENGINE ORDER';
    else mismatches++;
    const at = (index: number) => `${(index * 60 * PHYSICS_STEP).toFixed(1)} s`;
    console.log(`  ${run.name}: with the pool from ${at(parted)}; without the pool plus one far box from ${controlAt < 0 ? 'never' : at(controlAt)} → ${verdict}\n    off ${byMode.off.signature.lines[parted]?.slice(0, 150)}\n    on  ${byMode.on.signature.lines[parted]?.slice(0, 150)}`);
  }
  for (const mode of modes) {
    const r = byMode[mode];
    const sig = r.signature;
    console.log(`${run.name.padEnd(12)} ${mode.padEnd(3)} step ${r.step.mean.toFixed(4)} ms (p99 ${r.step.p99.toFixed(4)})  bodies ${String(r.bodies).padStart(3)} (max ${String(r.maxBodies).padStart(3)}) colliders ${String(r.colliders).padStart(4)}  hits ${sig.collisions} near ${sig.nearMisses} passed ${sig.passed} respawns ${sig.respawns}${r.pool ? `  pool ${JSON.stringify(r.pool)}` : ''}${modes.length > 1 && mode === 'on' ? `  ${verdict}` : ''}`);
    report.push({ run: run.name, circuit: run.circuit, course: run.course, mode, step: r.step, bodies: r.bodies, maxBodies: r.maxBodies, colliders: r.colliders, collisions: sig.collisions, nearMisses: sig.nearMisses, passed: sig.passed, respawns: sig.respawns, pool: r.pool, same, verdict, partedAt: parted < 0 ? null : +(parted * 60 * PHYSICS_STEP).toFixed(1), controlAt: controlAt < 0 ? null : +(controlAt * 60 * PHYSICS_STEP).toFixed(1) });
  }
}
const out = resolve(join(import.meta.dirname, '..', 'output', 'perf-traffic'));
mkdirSync(out, { recursive: true });
const file = join(out, `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}${args.label ? `-${args.label}` : ''}.json`);
writeFileSync(file, JSON.stringify({ date: new Date().toISOString(), seconds, repeat, pool: !!POOL, report }, null, 2));
console.log(`${mismatches ? `FAIL: ${mismatches} run(s) differ with the pool on` : modes.length > 1 ? 'PASS: the same game with the pool on and off (ENGINE ORDER: the game without the pool parts from itself there too)' : 'done'} · ${file}`);
if (mismatches) process.exitCode = 1;
