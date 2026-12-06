import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_FX, queueFeedLine, sameSkill, type FeedLine } from '../src/ui/hud';

const skill = (label: string, value: number): FeedLine => ({ label, points: `+${value}`, tone: 'drift', value });

test('skill feed: the same skill again stacks on its line (×N, points add up) instead of queueing a new one', () => {
  const queue: FeedLine[] = [];
  queueFeedLine(queue, skill('DRIFT', 100));
  queueFeedLine(queue, skill('DRIFT', 100));
  queueFeedLine(queue, skill('DRIFT', 100));
  assert.equal(queue.length, 1);
  assert.equal(queue[0].count, 3);
  assert.equal(queue[0].value, 300);
  queueFeedLine(queue, skill('SHIFT FLICK', 350));
  assert.equal(queue.length, 2, 'a different skill takes its own line');
  // Notes and hype lines never stack.
  assert.equal(sameSkill({ label: 'NEAR MISS', points: '', tone: 'note' }, { label: 'NEAR MISS', points: '', tone: 'note' }), false);
});

test('skill feed never falls behind: oldest plain skills drop when lines pile up, hype lines stay', () => {
  const queue: FeedLine[] = [];
  queueFeedLine(queue, { label: 'GREAT!', points: '', tone: 'hype hype-1' });
  for (const name of ['A', 'B', 'C', 'D', 'E']) queueFeedLine(queue, skill(name, 100));
  assert.equal(queue.length, SKILL_FX.maxQueued);
  assert.equal(queue[0].label, 'GREAT!');
  assert.deepEqual(queue.slice(1).map(line => line.label), ['D', 'E']);
});
