import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, settleOutcome, stepBattle, type BattleState } from '../src/battle/rules.ts';
import { reasonText } from '../src/ui/battleResult.ts';
import type { GameEvent } from '../src/game.ts';

const STEP = 1 / 60;
const duel = (sp: [number, number] = [100, 100]) => {
  const battle = createBattle({ rule: 'sp', length: 5000, start: 0, spMax: [100, 100] });
  battle.sp = [...sp];
  return battle;
};
/** One step with the two cars `gap` apart (rival ahead when positive) and these events for each. */
const step = (battle: BattleState, events: [GameEvent[], GameEvent[]], gap = 0, at = 100) =>
  stepBattle(battle, [{ distance: at, scraping: false }, { distance: at + gap, scraping: false }], events, STEP);
const wall: GameEvent = { type: 'collision', kind: 'wall', severity: 1.2 };
const traffic: GameEvent = { type: 'collision', kind: 'traffic', severity: 1.2 };
const respawn: GameEvent = { type: 'respawn' };

test('R257: the player\'s SP run out by a crash is a loss, whoever leads and whatever hit', () => {
  for (const hit of [wall, traffic, respawn]) {
    for (const gap of [-30, 0.2, 30]) {
      const battle = duel([6, 70]);
      const out = step(battle, [[hit], []], gap);
      assert.deepEqual(battle.outcome, { winner: 1, reason: 'sp-zero' }, `${hit.type}/${hit.kind ?? ''} at ${gap} m`);
      assert.ok(out.some(event => event.type === 'outcome' && event.winner === 1));
      assert.equal(battle.sp[0], 0);
    }
  }
  // Ramming the rival with the blame on the player: the player pays, the rival does not.
  const rammed = duel([8, 70]);
  step(rammed, [[{ type: 'collision', kind: 'car', severity: 1.4, blame: 0.95 }], [{ type: 'collision', kind: 'car', severity: 1.4, blame: 0.05 }]], 1);
  assert.equal(rammed.sp[1], 70, 'the victim keeps its SP');
  assert.deepEqual(rammed.outcome, { winner: 1, reason: 'sp-zero' });
});

test('R257: the rival\'s SP run out is the player\'s win; both out together goes to whoever had more', () => {
  const battle = duel([70, 6]);
  step(battle, [[], [wall]], 20);
  assert.deepEqual(battle.outcome, { winner: 0, reason: 'sp-zero' });
  const both = duel([5, 9]);
  step(both, [[wall], [wall]]);
  assert.equal(both.outcome?.winner, 1, 'the rival had more going in');
});

test('R257: the result never shows the player a win with an empty SP bar, and says whose SP ran out', () => {
  // A wrong outcome from any path is settled from the bars.
  const battle = duel([0, 40]);
  battle.outcome = { winner: 0, reason: 'sp-zero' };
  assert.deepEqual(settleOutcome(battle), { winner: 1, reason: 'sp-zero' });
  const won = duel([40, 0]);
  won.outcome = { winner: 1, reason: 'sp-zero' };
  assert.deepEqual(settleOutcome(won), { winner: 0, reason: 'sp-zero' });
  const distance = duel([20, 60]);
  distance.outcome = { winner: 1, reason: 'distance' };
  assert.deepEqual(settleOutcome(distance), { winner: 1, reason: 'distance' });
  assert.equal(reasonText('sp-zero', false), 'YOUR SP ZERO');
  assert.equal(reasonText('sp-zero', true), 'RIVAL SP ZERO');
  assert.equal(reasonText('goal', true), 'FIRST TO GOAL');
});
