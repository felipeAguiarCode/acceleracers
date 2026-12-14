import test from 'node:test';
import assert from 'node:assert/strict';
import { BLACK_CARDS, ENDLESS, EPISODES, SIDE_ARCS, STORY_EPISODES, validateStoryContent } from '../src/battle/story';
import { applyUpgrade, episodeStatus, invitation, markStoryStarted, newCampaign, prepareStoryRun, profileOf, redistribute,
  settleStoryRun, storyBoard, storyPosition, storyRaceCar, storyRivalTune, storySetup, tuningStep, type Campaign, type StoryOutcome } from '../src/battle/storyProgress';
import { createStoryStore } from '../src/battle/storySave';
import { CARS } from '../src/game';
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
const fresh = (car = 'toyota-ae86') => newCampaign('ROSSO', car, 'campaign', today);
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
function install(campaign: Campaign) {
  while (campaign.tuning.pending) {
    const next = applyUpgrade(campaign, campaign.tuning.bp <= campaign.tuning.bh ? 'power' : 'handling');
    assert.notEqual(next, campaign);
    campaign = next;
  }
  return campaign;
}

test('nonlinear starts, losses, retries, and invites obey episode and REP requirements', () => {
  let profile = fresh();
  assert.equal(episodeStatus(profile, EPISODES[4]), 'locked');
  profile = run(profile, EPISODES[1], 'loss', 5432);
  assert.equal(profile.tuning.tp, 50);
  assert.equal(profile.metres, 5432);
  assert.equal(profile.rep, 0);
  profile = install(run(profile, EPISODES[3]));
  profile = install(run(profile, EPISODES[1]));
  profile = install(run(profile, EPISODES[0]));
  assert.equal(episodeStatus(profile, EPISODES[4]), 'locked');
  profile = install(run(profile, EPISODES[2]));
  assert.equal(episodeStatus(profile, EPISODES[4]), 'available');
  assert.equal(invitation({ ...profile, rep: 500 }, EPISODES[9]), 'rumored');
  for (const episode of EPISODES.slice(4, 9)) profile = install(run(profile, episode));
  assert.equal(profile.rep, 90);
  assert.equal(invitation(profile, EPISODES[9]), 'eligible');
});

test('each of the three starters can complete the full planned progression without extras or grind', () => {
  const milestones = new Map([[10, 10], [20, 20], [30, 25], [40, 30], [50, 31], [60, 32], [80, 33], [100, 34]]);
  for (const car of ['f40', 'bmw-m2', 'toyota-ae86']) {
    let profile = fresh(car);
    for (const episode of EPISODES) {
      profile = install(run(profile, episode));
      if (milestones.has(episode.order)) assert.equal(tuningStep(profile.tuning), milestones.get(episode.order));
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
    assert.equal(tuningStep(profile.tuning), 34);
  }
});

test('replays use the current curve, catch-up stops at its cap, and paint has its own balance', () => {
  let profile = fresh();
  for (const episode of EPISODES.slice(0, 41)) profile = install(run(profile, episode));
  const replay = run(profile, EPISODES[0]);
  assert.equal(replay.tuning.tp - profile.tuning.tp, 10);
  assert.equal(replay.rep, profile.rep);
  const behind = { ...profile, tuning: { bp: 10, bh: 9, ap: 0, extraPower: 0, pending: 0, tp: 80 } };
  const catchup = run(behind, EPISODES[0]);
  assert.equal(catchup.tuning.pending, 1);
  assert.equal(catchup.tuning.tp, 0);
  const ready = { ...fresh(), dp: 80, encounters: { [EPISODES[0].id]: { starts: 1, wins: 0, losses: 1, last: 'loss' as const } } };
  const reward = run(ready, EPISODES[0]);
  assert.equal(reward.dp, 30);
  assert.equal(reward.paintUnlocked.length, 2);
});

test('every side arc and postgame rematch remains playable after the last card', () => {
  let profile = fresh();
  for (const episode of EPISODES) profile = install(run(profile, episode));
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

test('redistributing a session setup conserves points and leaves every base car intact', () => {
  assert.deepEqual([-7, -6, -3, -2, 2, 3, 6, 7].map(profileOf), ['HG', 'G', 'G', 'B', 'B', 'D', 'D', 'DG']);
  for (const car of CARS.filter(item => ['f40', 'bmw-m2', 'toyota-ae86'].includes(item.id))) {
    const profile = fresh(car.id);
    assert.deepEqual(storyRaceCar(car, storySetup(car, profile.tuning)), car);
    const max = { ...profile, tuning: { ...profile.tuning, bp: 10, bh: 10, ap: 14, extraPower: 14 } };
    const grip = redistribute(max, 0);
    assert.equal(tuningStep(grip.tuning), 34);
    assert.equal(storySetup(car, max.tuning).profile, 'DG');
    assert.equal(storySetup(car, grip.tuning).profile, 'HG');
    assert.ok(storySetup(car, grip.tuning).grip > storySetup(car, max.tuning).grip);
    const changed = storyRaceCar(car, storySetup(car, max.tuning));
    assert.ok(changed.acceleration > car.acceleration);
    assert.notEqual(changed.shiftSpeeds, car.shiftSpeeds);
    assert.deepEqual(storyRaceCar(car, storySetup(car, max.tuning)), changed);
  }
});

test('Story opponents tune at campaign milestones and use their own Power/Handling balance', () => {
  for (const [episode, expected] of [[1, 0], [11, 10], [21, 20], [41, 30], [61, 32], [100, 33]]) {
    const result = storyRivalTune(EPISODES[episode - 1], 'clean');
    assert.equal(result.power + result.handling, expected);
  }
  const earlyArc = SIDE_ARCS[0];
  const side = storyRivalTune(earlyArc.episodes[2], 'clean');
  const unlockedAfter = storyRivalTune(EPISODES[earlyArc.afterChapter * 10], 'clean');
  assert.deepEqual(side, unlockedAfter);
  const speed = storyRivalTune(ENDLESS[0], 'launch');
  const grip = storyRivalTune(ENDLESS[0], 'grip');
  assert.equal(grip.power + grip.handling, 34);
  assert.ok(speed.top > grip.top && speed.accel > grip.accel && grip.grip > speed.grip);
});

test('save failures preserve prior state and an interrupted race is recovered once', () => {
  const keys = new Map([['rosso-best', '44'], ['rosso-story-v1-ROSSO', '2']]);
  let denyWrites = false;
  const storage = {
    getItem: (key: string) => keys.get(key) ?? null,
    setItem: (key: string, value: string) => { if (denyWrites) throw new Error('Storage full'); keys.set(key, value); },
  } as Storage;
  const store = createStoryStore(storage, () => 'ROSSO');
  const profile = store.create('bmw-m2');
  assert.equal(profile.legacyClears, 2);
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
  assert.equal(store.recover().car, 'bmw-m2');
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
