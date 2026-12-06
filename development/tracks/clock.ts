/**
 * Clock check (R305, the lesson of R287): a whole AI run of each circuit given, in Node with the game's physics, timed
 * stage by stage and set against the clocks of each of its courses (the ratio clock ÷ AI time; compare it with a circuit
 * of the same kind). With --traffic, one run per course in that course's traffic.
 *
 *   node --import tsx development/tracks/clock.ts underground highway [--traffic]
 */
import { initPhysics } from '../../src/physics/rapier';
import { createDuelModel } from '../../src/physics/vehicle';
import { createGame, getRpm, type GameState } from '../../src/game';
import { createTraffic } from '../../src/traffic';
import { getHandling } from '../../src/physics/handling';
import { rivalById, rivalCar } from '../../src/battle/rivals';
import { aiStep, createDriver } from '../../src/ai/driver';
import { COURSES } from '../../src/courses';
import * as C from '../../src/circuits';
import * as T from '../../src/track';
import * as S from '../../src/stages';

const R = await initPhysics();
const withTraffic = process.argv.includes('--traffic');
for (const id of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
  C.selectCircuit(id);
  const circuit = C.getCircuit(id);
  for (const run of withTraffic ? C.circuitCourses(circuit) : [null]) {
  const profile = rivalById('mike-777');
  const state: GameState = createGame(profile.carId, 'auto', 11, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
  state.speed = 0; state.gear = 1; state.rpm = getRpm(state); state.distance = 0; state.lateral = 0;
  const other: GameState = createGame(profile.carId, 'auto', 12, 0, undefined, false, { rules: 'ai', car: rivalCar(profile) });
  other.distance = -5000; other.lateral = 0;
  const traffic = createTraffic(5, run ? run.traffic : { ...COURSES[0].traffic, count: 0 });
  const model = createDuelModel(R, T.ROSSO_TRACK);
  model.reset([state], traffic);
  const driver = createDriver(profile, 41);
  const step = 1 / 120;
  let t = 0, walls = 0, top = 0, hits = 0;
  const splits: number[] = [];
  const lines = S.STAGES.map(s => s.end);
  while (state.distance < T.TOTAL_LENGTH && t < 900) {
    const input = aiStep(driver, { self: state, other, traffic: traffic.cars, track: T.ROSSO_TRACK, handling: getHandling(state.car.id), mode: 'duel', duelMeters: state.distance }, step).input;
    const out = model.step([state], traffic, [input], step);
    for (const e of out.events[0]) { if (e.type === 'collision' && e.kind === 'wall') walls++; else if (e.type === 'collision') hits++; }
    t += step; top = Math.max(top, state.speed);
    while (splits.length < lines.length && state.distance >= lines[splits.length]) splits.push(t);
  }
  model.dispose();
  const stageTimes = splits.map((s, i) => s - (i ? splits[i - 1] : 0));
  if (run) {
    const time = C.circuitTime(circuit, run.time);
    const total = time.start + time.bonus * (S.STAGES.length - 1);
    const worst = Math.min(...splits.map((x, i) => (time.start + time.bonus * i) / x));
    console.log(`${id} ${run.id.padEnd(6)} ${run.traffic.count} cars: ${t.toFixed(1)} s, avg ${(T.TOTAL_LENGTH / t * 3.6).toFixed(0)} km/h, car hits ${hits}, walls ${walls}; clock ${time.start}/${time.bonus} = ${total} s, ratio ${(total / t).toFixed(2)}, tightest ${worst.toFixed(2)}`);
    continue;
  }
  console.log(`${id}: ${t.toFixed(1)} s for ${(T.TOTAL_LENGTH / 1000).toFixed(1)} km, avg ${(T.TOTAL_LENGTH / t * 3.6).toFixed(0)} km/h, top ${top.toFixed(0)}, walls ${walls}`);
  console.log(`  stages: ${stageTimes.map(x => x.toFixed(1)).join(' / ')}`);
  for (const course of C.circuitCourses(circuit)) {
    const time = C.circuitTime(circuit, course.time);
    const total = time.start + time.bonus * (S.STAGES.length - 1);
    const firstRatio = time.start / stageTimes[0];
    const worst = Math.min(...stageTimes.map((x, i) => (time.start + time.bonus * i) / splits[i]));
    console.log(`  ${course.id.padEnd(6)} ${course.traffic.count ?? 0} cars clock ${time.start}/${time.bonus} total ${total} s  ratio total ${(total / t).toFixed(2)}  first ${firstRatio.toFixed(2)}  tightest cumulative ${worst.toFixed(2)}`);
  }
}
}
