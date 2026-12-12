import test from 'node:test';
import assert from 'node:assert/strict';
import { EPISODES, clearedEpisodes } from '../src/battle/story';
import { ALL_RIVALS, rivalById } from '../src/battle/rivals';
import { createTalk, createTalkMemory, rollingIntro } from '../src/battle/talk';
import { PURSUIT_LINES } from '../src/battle/pursuitLines';
import { circuitsForMode, circuitCourses } from '../src/circuits';

test('each episode has a selectable full course, traffic settings and its own opponent', () => {
  const circuits = circuitsForMode('race');
  for (const episode of EPISODES) {
    const circuit = circuits.find(c => c.id === episode.circuit);
    assert.ok(circuit);
    assert.ok(circuitCourses(circuit).some(c => c.id === episode.traffic));
    assert.equal(rivalById(episode.rival).id, episode.rival);
  }
  assert.equal(new Set(EPISODES.map(ep => ep.rival)).size, EPISODES.length);
  for (const invalid of ['NaN', 'Infinity', '2.5', '-4', '']) assert.equal(clearedEpisodes(invalid), 0);
  assert.equal(clearedEpisodes('2'), 2);
  assert.equal(clearedEpisodes('100'), EPISODES.length);
});

test('every rival, including the masked drivers, alternates personal pursuit challenges on rematches', () => {
  const memory = createTalkMemory();
  for (const rival of ALL_RIVALS) {
    const first = rollingIntro(createTalk(rival.id, 4, memory)).at(-1)!;
    const replay = rollingIntro(createTalk(rival.id, 4, memory), 'Briefing do episódio');
    assert.ok(PURSUIT_LINES[rival.id].includes(first));
    assert.equal(replay[0], 'Briefing do episódio');
    assert.ok(PURSUIT_LINES[rival.id].includes(replay.at(-1)!));
    assert.notEqual(first, replay.at(-1));
  }
});
