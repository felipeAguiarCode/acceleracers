// R349: the result shows the total of drift points, only the drifts that went through (DRIFT CONFIRMADO): a drift lost
// in a crash never counts; the score itself is unchanged.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collide, createGame, endStep } from '../src/game.ts';
import type { GameInput, GameState } from '../src/game.ts';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const THROTTLE: GameInput = { throttle: 1, brake: 0, steer: 0.6, handbrake: false };
const STEP = 1 / 120;

function drifting(state: GameState, degrees: number, speed = 170): void {
  state.drifting = true;
  state.speed = speed;
  state.slip = degrees * Math.PI / 180;
  state.driftGrace = 0.55;
}

function run(state: GameState, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    state.elapsed += STEP;
    endStep(state, THROTTLE, STEP, 0, []);
  }
}

/** A drift held for `seconds`, then banked (too slow to go on). Returns the points it banked. */
function bank(state: GameState, seconds: number): number {
  drifting(state, 32);
  run(state, seconds);
  const before = state.totalDriftScore;
  state.speed = 30;
  run(state, STEP);
  return state.totalDriftScore - before;
}

test('R349: confirmed drifts add up in driftPoints; a drift lost in a crash does not', () => {
  const state = createGame('458', 'manual', 7);
  assert.equal(state.driftPoints, 0);
  const first = bank(state, 1.5);
  const second = bank(state, 1);
  assert.ok(first >= 25 && second >= 25, `${first} ${second}`);
  assert.equal(state.driftsBanked, 2);
  assert.equal(state.driftPoints, first + second);
  // A third drift ends in the wall: its combo is lost, the total stays.
  drifting(state, 32);
  run(state, 1.2);
  assert.ok(state.comboScore > 25, 'a combo was building');
  const score = state.score;
  collide(state, 'wall', 1);
  assert.equal(state.drifting, false);
  assert.equal(state.driftPoints, first + second, 'the lost drift is not in the total');
  assert.equal(state.score, score, 'the crash takes nothing from the score already made');
  // The score still holds the banked points as before (the total is only shown).
  assert.ok(state.score >= state.driftPoints);
});

test('R349: shown on the TIME ATTACK result (first plate, across both columns, rolling up with the total) and on the duel sheet', () => {
  const screen = read('src', 'ui', 'resultScreen.ts');
  assert.match(screen, /<div class="rs-wide" style="--i:0"><dt>DRIFT POINTS<small>PONTOS DE DRIFT · SÓ OS CONFIRMADOS<\/small><\/dt><dd><b data-r="drift-points">0<\/b> PTS<em>\$\{result\.drifts\}/);
  assert.match(screen, /drift\.textContent = Math\.round\(data\.score > 0 \? data\.driftPoints \* Math\.min\(1, value \/ data\.score\) : data\.driftPoints\)\.toLocaleString\('pt-BR'\);/);
  const main = read('src', 'main.ts');
  assert.match(main, /driftPoints: state\.driftPoints,\n    drifts: state\.driftsBanked,/);
  assert.match(main, /driftPoints: state\.driftPoints, drifts: state\.driftsBanked, elapsed: battle\.elapsed,/);
  assert.match(read('src', 'ui', 'battleResult.ts'), /single\('PONTOS DE DRIFT', `\$\{Math\.round\(data\.driftPoints\)\.toLocaleString\('pt-BR'\)\} pts · \$\{data\.drifts\}/);
  const css = read('src', 'styles', 'cabinet.css');
  assert.match(css, /\.rs-stats \.rs-wide \{ grid-column: 1 \/ -1;/);
  assert.match(read('src', 'game.ts'), /if \(points >= 25\) \{ state\.driftsBanked \+= 1; state\.driftPoints \+= points; \}/);
});
