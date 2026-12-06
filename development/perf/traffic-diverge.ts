/**
 * Where two physics runs part (R295): the same drive with the traffic pool off and on, stepped side by side in two
 * worlds; stops at the first step where the player's body differs by a single bit and prints what was touching it
 * then (rails, traffic: which car, which body) in each world.
 *
 * node --import tsx development/perf/traffic-diverge.ts [--circuit=highway] [--course=expert] [--seconds=40] [--script=weave] [--period=5] [--duel]
 *   [--control]: both worlds without the pool, the second with one static collider 9 km away from the road (how
 *   much the engine's results depend on an unrelated change to the world: the broad phase's tree, the contact order)
 */
import { selectCircuit, circuitCourse } from '../../src/circuits.ts';
import { createGame, type GameInput, type GameState } from '../../src/game.ts';
import { ROSSO_TRACK } from '../../src/track.ts';
import { createTraffic } from '../../src/traffic.ts';
import { initPhysics } from '../../src/physics/rapier.ts';
import { createDuelModel, createRapierModel, PHYSICS_STEP, type DuelModel, type PhysicsModel } from '../../src/physics/vehicle.ts';
import { TRAFFIC_POOL } from '../../src/physics/trafficPool.ts';

const args = Object.fromEntries(process.argv.slice(2).map(arg => { const [key, ...value] = arg.replace(/^--/, '').split('='); return [key, value.join('=') || 'true']; }));
const R = await initPhysics();
selectCircuit(String(args.circuit ?? 'highway'));
const course = circuitCourse(String(args.course ?? 'expert'));
const lanes = [-6.15, -2.05, 2.05, 6.15];
const scripts: Record<string, (t: number, state: GameState) => GameInput> = {
  weave: (t, state) => ({ throttle: 1, brake: 0, steer: Math.max(-0.6, Math.min(0.6, (lanes[Math.floor(t / Number(args.period ?? 5)) % 4] - state.lateral) * 0.08 - state.yawOffset * 0.9)), handbrake: false }),
  crash: (t, state) => ({ throttle: 1, brake: 0, steer: Math.max(-1, Math.min(1, (((Math.floor(t / 3) % 2) ? -6.15 : 6.15) - state.lateral) * 0.6)), handbrake: false }),
};
const script = scripts[String(args.script ?? 'weave')];

const duel = args.duel === 'true';
function world(pool: boolean) {
  TRAFFIC_POOL.enabled = pool;
  const state = createGame('f40', 'auto', 4242, 0, { start: 3600, bonus: 0 });
  const rival = createGame('f40', 'auto', 4242, 0, { start: 3600, bonus: 0 });
  rival.lateral = 2.05;
  const traffic = createTraffic(4242, course.traffic);
  const model: PhysicsModel | DuelModel = duel ? createDuelModel(R, ROSSO_TRACK) : createRapierModel(R, ROSSO_TRACK);
  if (duel) (model as DuelModel).reset([state, rival], traffic); else (model as PhysicsModel).reset(state, traffic);
  const step = (input: GameInput, rivalInput: GameInput) => (duel ? (model as DuelModel).step([state, rival], traffic, [input, rivalInput]).events.flat() : (model as PhysicsModel).step(state, traffic, input));
  return { pool, state, rival, traffic, model, step };
}
const control = args.control === 'true';
const a = world(false);
const b = world(!control);
if (control) b.model.world.createCollider(R.ColliderDesc.cuboid(1, 1, 1).setTranslation(9000, -50, 9000));
/** A Rapier handle is a float holding the arena slot (low 32 bits) and its generation (high 32 bits). */
const slot = (handle: number) => { const words = new Uint32Array(new Float64Array([handle]).buffer); return `${words[0]}${words[1] ? `g${words[1]}` : ''}`; };
type Body = ReturnType<PhysicsModel['world']['getRigidBody']>;
/** The driven cars' bodies (dynamic), in creation order: the player, then the rival. */
const drivers = (model: PhysicsModel | DuelModel) => { const found: Body[] = []; model.world.forEachRigidBody(body => { if (body.isDynamic()) found.push(body); }); return found.sort((x, y) => x.handle - y.handle); };
const touching = (run: ReturnType<typeof world>) => drivers(run.model).map((body, index) => `${index ? 'rival' : 'player'}: ${touchingOf(run, body)}`).join(' / ');
const touchingOf = (run: ReturnType<typeof world>, body: Body) => {
  const out: string[] = [];
  run.model.world.contactPairsWith(body.collider(0), other => {
    const parent = other.parent();
    const kind = parent && parent.isKinematic() ? 'traffic' : parent && parent.isDynamic() ? 'car' : 'rail';
    let manifolds = 0;
    run.model.world.contactPair(body.collider(0), other, manifold => { manifolds += manifold.numSolverContacts(); });
    if (manifolds) out.push(`${kind}#${slot(other.handle)}${parent ? ` at ${parent.translation().z.toFixed(2)}` : ` at ${other.translation().z.toFixed(1)}`} (${manifolds} pts)`);
  });
  return out.join(', ') || 'nothing';
};
const steps = Math.round(Number(args.seconds ?? 40) / PHYSICS_STEP);
let previous = { a: '', b: '' };
for (let i = 0; i < steps; i++) {
  const t = i * PHYSICS_STEP;
  const rivalScript = (state: GameState) => ({ throttle: 1, brake: 0, steer: Math.max(-0.6, Math.min(0.6, (lanes[Math.floor(t / 4.5) % 4] - state.lateral) * 0.08 - state.yawOffset * 0.9)), handbrake: false });
  TRAFFIC_POOL.enabled = false;
  const ea = a.step(script(t, a.state), rivalScript(a.rival));
  TRAFFIC_POOL.enabled = !control;
  const eb = b.step(script(t, b.state), rivalScript(b.rival));
  const pose = (body: Body) => [body.translation().x, body.translation().z, body.linvel().x, body.linvel().z, body.angvel().y];
  const sa = drivers(a.model).flatMap(pose);
  const sb = drivers(b.model).flatMap(pose);
  const now = { a: touching(a), b: touching(b) };
  if (sa.some((value, k) => value !== sb[k])) {
    console.log(`first difference at step ${i} (${t.toFixed(3)} s), distance ${a.state.distance.toFixed(2)}`);
    console.log(`  off: ${sa.map(value => value.toPrecision(12)).join(' ')}`);
    console.log(`  on:  ${sb.map(value => value.toPrecision(12)).join(' ')}`);
    console.log(`  touching before  off: ${previous.a} | on: ${previous.b}`);
    console.log(`  touching now     off: ${now.a} | on: ${now.b}`);
    console.log(`  events off ${JSON.stringify(ea.map(e => e.type))} on ${JSON.stringify(eb.map(e => e.type))}`);
    const report = control ? null : b.model.trafficPool(b.traffic.cars.length);
    if (report) console.log(`  pool: capacity ${report.capacity}, bound ${report.active}, expansions ${JSON.stringify(report.log)}`);
    process.exit(0);
  }
  previous = now;
}
console.log(`identical for ${steps} steps`);
