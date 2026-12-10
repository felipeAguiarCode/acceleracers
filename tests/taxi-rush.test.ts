import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TrafficConfig } from '../src/courses';
import { CARS, TAXIS, carForMode, createGame, endStep, type GameEvent, type GameState } from '../src/game';
import { createTaxiRush, taxiFrame, type TaxiEvent } from '../src/taxiRush';
import { taxiStars } from '../src/ui/taxiStars';

const stages = Array.from({ length: 5 }, (_, index) => ({
  id: String(index), name: `Stage ${index + 1}`, jp: '', start: index * 1000, end: (index + 1) * 1000, length: 1000,
}));
const empty: TrafficConfig = { count: 0, spacing: 85, speed: [70, 90], oncomingLanes: [], oncomingShare: 0, oncomingSpeed: [0, 0] };
const collision: GameEvent = { type: 'collision', kind: 'traffic', severity: 1.2 };
const deg = (value: number) => value * Math.PI / 180;

function race(traffic = empty, straight = true, stageLead?: (stage: number) => number) {
  const mode = createTaxiRush({
    stages, straight, curvature: s => Math.sin(s / 20) * 0.002, lanes: [-2, 2], edgeLineOffset: 4, obstacles: [], traffic, maxSpeed: 250, stageLead,
  });
  const state = createGame('miami-cab', 'auto', 1, 0, undefined, !traffic.count, { rules: 'heart' });
  state.speed = 200;
  const events: TaxiEvent[] = [];
  return {
    mode, state, events,
    drive(distance: number, data: Partial<GameState> = {}, actions: GameEvent[] = []) {
      const before = taxiFrame(state);
      const dt = Math.max(1 / 120, (distance - state.distance) / (Math.max(1, state.speed) / 3.6));
      state.elapsed += dt;
      Object.assign(state, data, { distance });
      mode.step(before, state, dt, actions, event => events.push(event));
      return mode.view(distance, state.elapsed);
    },
  };
}

test('Taxi Rush restricts car selection to the current taxi fleet', () => {
  assert.deepEqual(TAXIS.map(car => car.id), ['taxi-redline', 'taxi-fairlady', 'miami-cab', 'taxi-pearl', 'taxi-f40', 'taxi-f50', 'taxi-bmw-m5', 'taxi-v12-express']);
  assert.equal(carForMode('taxi-boulevard', true).id, 'taxi-fairlady');
  assert.equal(carForMode('taxi-fastback', true).id, 'taxi-fairlady');
  assert.equal(carForMode('taxi-diablo', true).id, 'taxi-f40');
  assert.equal(carForMode('f40', true).id, 'miami-cab');
  assert.equal(carForMode('f40', false).id, 'f40');
  for (const car of TAXIS.filter(car => car.taxiBase)) {
    const base = CARS.find(entry => entry.id === car.taxiBase)!;
    assert.equal(car.modelPath, base.modelPath);
    assert.equal(car.powerPs, base.powerPs);
    assert.equal(carForMode(car.id, true), car);
  }
});

test('the final fraction occupies its own star slot after the full stars', () => {
  const stars = taxiStars(3.5);
  const fills = [...stars.matchAll(/--fill:([\d.]+)%/g)].map(match => Number(match[1]));
  assert.deepEqual(fills, [100, 100, 100, 50, 0]);
});

test('a request counts only during its window and can show fractional stars', () => {
  const run = race();
  assert.equal(run.drive(44).phase, 'waiting');
  assert.equal(run.drive(80).phase, 'ready');
  assert.equal(run.drive(175).progress, 0);
  const driving = run.drive(181);
  assert.equal(driving.phase, 'active');
  assert.ok(Math.abs(driving.progress - 1 / (210 * 0.85)) < 1e-10);
  assert.equal(driving.average, null);
  assert.equal(run.drive(400).phase, 'result');
  run.drive(400);
  assert.deepEqual(run.mode.result().stages[0].requests, [5]);
  assert.deepEqual(run.events, ['announce', 'start', 'complete']);
});

test('angle requests count only drift distance inside the displayed angle band', () => {
  const run = race(empty, false);
  assert.equal(run.drive(550).title, 'DRIFT AT 35°');
  assert.equal(run.drive(700, { drifting: true, slip: deg(24) }).progress, 0);
  assert.equal(run.drive(710, { slip: deg(41) }).progress, 0);
  const valid = run.drive(720, { slip: deg(-35) });
  assert.ok(valid.progress > 0 && valid.progress < 1);
  assert.equal(run.drive(730, { drifting: false }).progress, valid.progress);
  assert.equal(run.drive(740, { drifting: true, lateral: 5 }).progress, valid.progress);
  assert.equal(run.drive(750, { drifting: true, lateral: 0, slip: deg(1) }).progress, valid.progress);
  assert.equal(run.drive(890, { slip: deg(-35) }).progress, 1);
});

test('the score request uses only clean drifts started and banked inside the zone', () => {
  const run = race(empty, false);
  const start: GameEvent = { type: 'drift-start' };
  const bank: GameEvent = { type: 'drift-bank', value: 200 };
  assert.match(run.drive(1100).title, /BANK .* DRIFT PTS/);
  run.drive(1170, { drifting: true }, [start]);
  assert.equal(run.drive(1190, { drifting: false, score: 9000 }, [bank]).progress, 0);
  run.drive(1200, { drifting: true }, [start]);
  assert.equal(run.drive(1210, { score: 20000, comboScore: 8000 }).progress, 0);
  const valid = run.drive(1220, { drifting: false }, [bank]);
  assert.ok(valid.progress > 0 && valid.progress < 1);
  run.drive(1380, { drifting: true }, [start]);
  assert.equal(run.drive(1390, { drifting: false }, [{ ...bank, value: 9000 }]).progress, valid.progress);
});

test('traffic events outside the zone and unfinished requests do not count', () => {
  const run = race({ ...empty, count: 12 });
  assert.equal(run.drive(80, { carsPassed: 1 }).title, 'PASS THE TRAFFIC');
  assert.equal(run.drive(181).progress, 0);
  assert.equal(run.drive(190, { carsPassed: 2 }).progress, 1);
  assert.equal(run.drive(430, { carsPassed: 3, status: 'failed' }).average, null);
  assert.deepEqual(run.mode.result().stages[0].requests, []);
});

test('a collision voids the entire clean drift score request', () => {
  const run = race(empty, false);
  assert.match(run.drive(2100).title, /BANK 50,000 WITHOUT A HIT/);
  run.drive(2130, { drifting: true }, [{ type: 'drift-start' }]);
  assert.ok(run.drive(2140, { drifting: false }, [{ type: 'drift-bank', value: 8000 }]).progress > 0);
  assert.match(run.drive(2150, {}, [collision]).detail, /REQUEST FAILED/);
  run.drive(2160, { drifting: true }, [{ type: 'drift-start' }]);
  assert.equal(run.drive(2170, { drifting: false }, [{ type: 'drift-bank', value: 12_000 }]).progress, 0);
  run.drive(2270);
  assert.equal(run.mode.result().stages[2].requests[0], 0);
});

test('an angle score request banks only the points built inside the specified angle band', () => {
  const run = race(empty, false);
  assert.match(run.drive(3100).title, /BANK 55,000 PTS AT 30°/);
  run.drive(3130, { drifting: true, slip: deg(20), comboScore: 1000 }, [{ type: 'drift-start' }]);
  run.drive(3140, { slip: deg(30), comboScore: 5000 });
  run.drive(3150, { slip: deg(38), comboScore: 8000 });
  assert.equal(run.drive(3160, { drifting: false, comboScore: 0 }, [{ type: 'drift-bank', value: 8000 }]).progress, 24_000 / 55_000);
});

test('each checkpoint rates the completed stage and the run averages stages equally', () => {
  const run = race();
  const first = run.drive(1000);
  assert.equal(first.stageRating?.stage, 1);
  assert.equal(first.stageRating?.stars, 2.5);
  assert.equal(first.average, 2.5);
  assert.equal(run.mode.result().stages[1].stars, null);
  for (let distance = 1005; distance <= 5000; distance += 5) run.drive(distance, { speed: distance > 2000 ? 0 : 195, lateral: 5 });
  const result = run.mode.result();
  assert.ok(result.stages.every(stage => stage.stars !== null));
  assert.equal(result.stages[4].stars, 1);
  assert.equal(result.average, result.stages.reduce((sum, stage) => sum + stage.stars!, 0) / 5);
  assert.equal(run.events.filter(event => event === 'rating').length, 5);
  run.drive(5000);
  assert.equal(run.events.filter(event => event === 'rating').length, 5);
});

test('collisions lower the current stage rating without changing earlier ratings', () => {
  const clean = race();
  const hit = race();
  clean.drive(1000);
  hit.drive(1000);
  hit.drive(1050, {}, [collision, collision]);
  clean.drive(2000);
  hit.drive(2000);
  assert.equal(hit.mode.result().stages[0].stars, clean.mode.result().stages[0].stars);
  assert.ok(hit.mode.result().stages[1].stars! < clean.mode.result().stages[1].stars!);
  assert.equal(hit.events.filter(event => event === 'penalty').length, 1);
});

test('a traffic run rotates through the request families without consecutive repeats', () => {
  const run = race({ ...empty, count: 12 }, false);
  const requests: string[] = [];
  for (let distance = 1; distance <= 5000; distance += 8) {
    const view = run.drive(distance);
    if (view.phase === 'ready' && view.title !== requests.at(-1)) requests.push(view.title);
  }
  assert.ok(new Set(requests).size >= 10, requests.join(', '));
  assert.ok(requests.some(title => title.startsWith('DRIFT AT')));
  assert.ok(requests.some(title => title.endsWith('DRIFT PTS')));
  assert.ok(requests.some(title => title === 'CLOSE CALL'));
});

test('the next passenger request waits for the connector to end', () => {
  const run = race(empty, true, stage => stage ? 300 : 0);
  run.drive(990);
  assert.equal(run.drive(1005).stageRating?.stage, 1);
  assert.equal(run.drive(1300).phase, 'waiting');
  assert.equal(run.drive(1340).phase, 'ready');
  assert.equal(run.drive(1430).phase, 'active');
});

test('Taxi Rush keeps the checkpoints and suppresses Time Attack mission rewards', () => {
  const state = createGame('miami-cab', 'auto', 1, 0, { start: 80, bonus: 35 }, true, { rules: 'heart' });
  const mission = state.challenge;
  state.distance = 3500;
  const events = endStep(state, { throttle: 0, brake: 0, steer: 0, handbrake: false }, 1 / 120, 0, []);
  assert.equal(state.stageIndex, 1);
  assert.equal(state.timeLeft, 115);
  assert.equal(state.challenge, mission);
  assert.equal(state.challengesCompleted, 0);
  assert.deepEqual(events.map(event => event.type), ['checkpoint']);
});
