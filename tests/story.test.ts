import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK_CARDS, ENDLESS, EPISODES, SIDE_ARCS, STORY_EPISODES, validateStoryContent } from '../src/battle/story';
import { episodeStatus, invitation, markStoryStarted, newCampaign, prepareStoryRun,
  settleStoryRun, storyBoard, storyPosition, type Campaign, type StoryOutcome } from '../src/battle/storyProgress';
import { createStoryStore } from '../src/battle/storySave';
import { ALL_RIVALS, rivalById } from '../src/battle/rivals';
import { createTalk, createTalkMemory, rollingIntro } from '../src/battle/talk';
import { PURSUIT_LINES } from '../src/battle/pursuitLines';
import { circuitsForMode, circuitCourses } from '../src/circuits';

test('the full campaign uses existing courses, traffic, rival profiles and compatible cars', () => {
  assert.deepEqual(validateStoryContent(), []);
  const circuits = circuitsForMode('race');
  for (const episode of STORY_EPISODES) {
    const circuit = circuits.find(c => c.id === episode.circuit);
    assert.ok(circuit);
    assert.ok(circuitCourses(circuit).some(c => c.id === episode.traffic));
    assert.equal(rivalById(episode.rival).id, episode.rival);
  }
  assert.equal(EPISODES.length, 100);
  assert.equal(SIDE_ARCS.flatMap(arc => arc.episodes).length, 36);
  assert.equal(ENDLESS.length, 10);
  for (const field of ['briefing', 'message', 'winLine', 'lossLine'] as const) {
    assert.equal(new Set(EPISODES.map(episode => episode[field])).size, 100, field);
  }
  assert.equal(new Set(BLACK_CARDS.map(card => card.rival)).size, 10);
  assert.equal(EPISODES[0].rival, EPISODES[11].rival);
  assert.equal(EPISODES[0].rival, EPISODES[31].rival);
  assert.notEqual(EPISODES[11].car, rivalById(EPISODES[11].rival).carId);
  assert.ok(validateStoryContent([{ ...STORY_EPISODES[0], requires: [STORY_EPISODES[0].id] }, ...STORY_EPISODES.slice(1)]).length);
});

const today = '2026-12-13T12:00:00Z';
const fresh = (car = 'trueno-ae86') => newCampaign('ROSSO', car, 'campaign', today);
function run(campaign: Campaign, episode: typeof EPISODES[number], outcome: StoryOutcome = 'win', metres = 12700) {
  const id = `${episode.id}-${Object.keys(campaign.receipts).length}`;
  const run = prepareStoryRun(campaign, episode, id);
  assert.ok(run);
  const launched = markStoryStarted(campaign, run);
  assert.equal(episodeStatus(launched, episode), 'racing');
  const result = settleStoryRun(launched, id, outcome, metres, today);
  assert.ok(result);
  assert.deepEqual(settleStoryRun(result.next, id, 'loss', 123456, today), result);
  return result.next;
}
test('nonlinear starts, losses, retries, and invites obey episode and REP requirements', () => {
  let profile = fresh();
  assert.equal(episodeStatus(profile, EPISODES[4]), 'locked');
  profile = run(profile, EPISODES[1], 'loss', 5432);
  assert.equal(profile.tuning.tp, 0);
  assert.equal(profile.metres, 5432);
  assert.equal(profile.rep, 0);
  profile = run(profile, EPISODES[3]);
  profile = run(profile, EPISODES[1]);
  profile = run(profile, EPISODES[0]);
  assert.equal(episodeStatus(profile, EPISODES[4]), 'locked');
  profile = run(profile, EPISODES[2]);
  assert.equal(episodeStatus(profile, EPISODES[4]), 'available');
  assert.equal(invitation({ ...profile, rep: 500 }, EPISODES[9]), 'rumored');
  for (const episode of EPISODES.slice(4, 9)) profile = run(profile, episode);
  assert.equal(profile.rep, 90);
  assert.equal(invitation(profile, EPISODES[9]), 'eligible');
});

test('each of the three starters can complete the full planned progression without extras or grind', () => {
  for (const car of ['f40', 'skyline-r34', 'trueno-ae86']) {
    let profile = fresh(car);
    for (const episode of EPISODES) {
      profile = run(profile, episode);
      const board = storyBoard(profile);
      assert.equal(board.length, 10);
      assert.equal(new Set(board.map(row => row.rival)).size, 10);
    }
    assert.equal(storyPosition(profile), 1);
    assert.equal(profile.cards.length, 10);
    assert.equal(profile.metres, 1270000);
    assert.equal(profile.rep, 1000);
    assert.equal(profile.clearedAt, today);
    assert.ok(profile.titles.includes('Undefeated Highway Dominator'));
    const codes = profile.cards.map(card => card.episode);
    profile = run(profile, EPISODES[9], 'loss');
    profile = run(profile, ENDLESS[0]);
    profile = run(profile, SIDE_ARCS[0].episodes[0]);
    assert.equal(storyPosition(profile), 1);
    assert.deepEqual(profile.cards.map(card => card.episode), codes);
    assert.ok(profile.titles.includes('Undefeated Highway Dominator'));
    assert.deepEqual(profile.tuning, fresh(car).tuning);
    assert.equal(profile.rankXP, 0);
  }
});

test('a saved setup cannot block a duel and rewards only advance the campaign and cosmetics', () => {
  const freshProfile = fresh();
  const legacy = { ...freshProfile, rankXP: 370, tuning: { bp: 10, bh: 9, ap: 0, extraPower: 0, pending: 1, tp: 80 } };
  const episode = EPISODES[0];
  assert.deepEqual(prepareStoryRun(legacy, episode, 'first'), prepareStoryRun(freshProfile, episode, 'first'));
  const result = run(legacy, episode);
  assert.deepEqual(result.tuning, legacy.tuning);
  assert.equal(result.rankXP, legacy.rankXP);
  assert.equal(result.receipts[Object.keys(result.receipts)[0]].tp, 0);
  const ready = { ...fresh(), dp: 80, encounters: { [EPISODES[0].id]: { starts: 1, wins: 0, losses: 1, last: 'loss' as const } } };
  const reward = run(ready, EPISODES[0]);
  assert.equal(reward.dp, 30);
  assert.equal(reward.paintUnlocked.length, 2);
});

test('every side arc and postgame rematch remains playable after the last card', () => {
  let profile = fresh();
  for (const episode of EPISODES) profile = run(profile, episode);
  const board = storyBoard(profile);
  const cards = structuredClone(profile.cards);
  for (const arc of SIDE_ARCS) {
    for (const episode of arc.episodes) profile = run(profile, episode);
    assert.ok(profile.titles.includes(arc.reward));
  }
  for (const episode of ENDLESS) profile = run(profile, episode);
  assert.equal(profile.cleared.length, 146);
  assert.equal(profile.rep, 1168);
  assert.ok(profile.titles.includes('Complete Legacy'));
  assert.deepEqual(storyBoard(profile), board);
  assert.deepEqual(profile.cards, cards);
});

test('save failures preserve prior state and an interrupted race is recovered once', () => {
  const keys = new Map([['rosso-best', '44'], ['rosso-story-v1-ROSSO', '2']]);
  let denyWrites = false;
  const storage = {
    getItem: (key: string) => keys.get(key) ?? null,
    setItem: (key: string, value: string) => { if (denyWrites) throw new Error('Storage full'); keys.set(key, value); },
  } as Storage;
  const store = createStoryStore(storage, () => 'ROSSO');
  const profile = store.create('skyline-r34');
  assert.equal(profile.legacyClears, 0);
  const run = prepareStoryRun(profile, EPISODES[0], 'active-race')!;
  store.update(saved => markStoryStarted(saved, run));
  const before = store.read().raw;
  denyWrites = true;
  assert.throws(() => store.interrupt(), /Storage full/);
  assert.equal(store.read().raw, before);
  denyWrites = false;
  store.interrupt();
  store.interrupt();
  assert.equal(store.read().campaign?.stats.abandoned, 1);
  assert.equal(store.read().campaign?.metres, 0);
  assert.equal(keys.get('rosso-best'), '44');
  assert.equal(keys.get('rosso-story-v1-ROSSO'), '2');
  store.create('f40', true);
  assert.equal(store.recover().car, 'skyline-r34');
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
