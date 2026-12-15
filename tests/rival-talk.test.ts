import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_RIVALS, rivalById } from '../src/battle/rivals.ts';
import { LINE_KINDS, LINE_MINIMUM, RIVAL_LINES, bubbles, variants, type Chat } from '../src/battle/lines.ts';
import { sentFrom } from './talk-helpers.ts';
import { showOffProfile } from '../src/ai/showOff.ts';
import { TALK, createTalk, createTalkMemory, phoneTimeline, pickLine, sayIntro, sayLine, stepTalk, talkFace, tauntSeconds, type TalkCue, type TalkEvent, type TalkInput, type TalkState } from '../src/battle/talk.ts';

const root = resolve(import.meta.dirname, '..');
const STEP = 1 / 60;
const duel = (over: Partial<TalkInput> = {}): TalkInput => ({ phase: 'duel', gap: 20, tier: 'confident', hold: false, ...over });

/** Run the talk engine for `seconds`, collecting the cues with their time. */
function run(talk: TalkState, seconds: number, view: (t: number) => TalkInput = () => duel(), events: (t: number) => TalkEvent[] = () => []) {
  const cues: { time: number; cue: TalkCue }[] = [];
  const start = talk.time;
  for (let t = 0; t < seconds; t += STEP) for (const cue of stepTalk(talk, view(start + t), events(start + t), STEP)) cues.push({ time: talk.time, cue });
  return cues;
}
/** One event at the first step at or after `at` (s on the talk clock). */
const once = (at: number, event: TalkEvent) => { let sent = false; return (t: number): TalkEvent[] => (!sent && t >= at ? (sent = true, [event]) : []); };

test('every rival has its own lines (R228–R233): the minimums of each kind, no repeats, sizes that fit the boxes', () => {
  assert.deepEqual(Object.keys(RIVAL_LINES).sort(), ALL_RIVALS.map(rival => rival.id).sort(), 'one set per rival, no strays');
  const forbidden = /\b(takumi|bunta|fujiwara|takahashi|keisuke|ryosuke|akina|akagi|myogi|usui|iketani|itsuki|akio|asakura|devil z|blackbird|shima|tatsuya|wangan|initial d|tag force|yu-?gi-?oh|project d|speed stars|red suns|tofu|toufu)\b/i;
  const seen = new Set<string>();
  for (const rival of ALL_RIVALS) {
    const lines = RIVAL_LINES[rival.id];
    for (const kind of LINE_KINDS) {
      const pool = lines[kind] as readonly Chat[];
      // The two who never show off need no lines for it (R237).
      const min = kind === 'show' && showOffProfile(rival).lead === null ? 0 : LINE_MINIMUM[kind];
      assert.ok(pool.length >= min, `${rival.id} ${kind}: ${pool.length}`);
      const texts = pool.map(chat => JSON.stringify(chat));
      assert.equal(new Set(texts).size, texts.length, `${rival.id} ${kind} repeats a line`);
      for (const chat of pool) {
        for (const text of variants(chat)) {
          assert.ok(text.trim().length > 0, `${rival.id} ${kind}: empty`);
          assert.ok(!forbidden.test(text), `${rival.id}: "${text}"`);
          const cap = kind === 'intro' ? 110 : kind === 'crash' ? 100 : kind === 'won' || kind === 'lost' ? 125 : 90;
          assert.ok(text.length <= cap, `${rival.id} ${kind} too long for its box: "${text}"`);
        }
      }
    }
    // Its own words: no intro shared with another rival.
    for (const chat of lines.intro) { const line = JSON.stringify(chat); assert.ok(!seen.has(line), `${rival.id} shares ${line}`); seen.add(line); }
  }
  // Some send a burst of messages, some keep it to one bubble (R230).
  const chatty = ALL_RIVALS.filter(rival => (['dominant', 'launch', 'chat', 'behind'] as const).every(kind => RIVAL_LINES[rival.id][kind].some(chat => bubbles(chat).length >= 2)));
  assert.ok(chatty.length >= 12, `${chatty.length} rivals send bursts`);
  assert.ok(RIVAL_LINES['trouble-double'].dominant.some(chat => bubbles(chat).length >= 3), 'the two troublemakers talk over each other');
});

test('picks are seeded and never the same line twice in a row for a rival, even across races', () => {
  const memory = createTalkMemory();
  const a = createTalk('silver-eye', 42, memory);
  let last = '';
  for (let i = 0; i < 200; i++) {
    const line = sayLine(a, 'crash');
    assert.notEqual(line, last);
    last = line;
  }
  // A rematch (a new talk with the same memory) does not open with the line it just said.
  const intro = JSON.stringify(pickLine(a, 'intro'));
  const b = createTalk('silver-eye', 42, memory);
  assert.notEqual(JSON.stringify(pickLine(b, 'intro')), intro);
  assert.ok(sayIntro(b).length >= 1);
  // Same seed, same memory state: the same lines.
  const c = createTalk('paty-swan', 7);
  const d = createTalk('paty-swan', 7);
  assert.deepEqual([pickLine(c, 'won'), pickLine(c, 'chat')], [pickLine(d, 'won'), pickLine(d, 'chat')]);
  // All its intros come up over a few races.
  const e = createTalk('mafuni', 3);
  assert.equal(new Set(Array.from({ length: 120 }, () => JSON.stringify(pickLine(e, 'intro')))).size, RIVAL_LINES.mafuni.intro.length);
});

test('crash taunt (R229): the player crashes hard enough → its big face a moment later; spaced out, capped, never during the crash shot', () => {
  const talk = createTalk('trouble-double', 11);
  let cues = run(talk, 6, () => duel(), once(4, { type: 'player-crash', severity: 0.7 }));
  const taunts = cues.filter(entry => entry.cue.type === 'taunt');
  assert.equal(taunts.length, 1);
  assert.ok(Math.abs(taunts[0].time - (4 + TALK.crash.delay)) < 0.05, `${taunts[0].time}`);
  const cue = taunts[0].cue as Extract<TalkCue, { type: 'taunt' }>;
  assert.ok(RIVAL_LINES['trouble-double'].crash.includes(cue.line));
  assert.equal(cue.seconds, tauntSeconds(cue.line));
  // A light scrape says nothing; another crash too soon says nothing.
  cues = run(talk, 4, () => duel(), once(talk.time + 0.5, { type: 'player-crash', severity: 0.2 }));
  assert.equal(cues.filter(entry => entry.cue.type === 'taunt').length, 0);
  cues = run(talk, 3, () => duel(), once(talk.time + 0.5, { type: 'player-crash', severity: 0.9 }));
  assert.equal(cues.filter(entry => entry.cue.type === 'taunt').length, 0, 'too soon after the last one');
  // Every crash for a long duel: at most the cap, each at least the gap apart.
  const busy = createTalk('silver-eye', 5);
  const all = run(busy, 200, () => duel(), t => (Math.round(t * 60) % 300 === 0 ? [{ type: 'player-crash', severity: 1 }] : [])).filter(entry => entry.cue.type === 'taunt');
  assert.equal(all.length, TALK.crash.max);
  for (let i = 1; i < all.length; i++) assert.ok(all[i].time - all[i - 1].time >= TALK.crash.gap - 0.05);
  // During the crash shot the clock holds; the taunt comes once the shot is over.
  const held = createTalk('mike-777', 9);
  run(held, 3);
  const shot = run(held, 3, () => duel({ hold: true }), once(held.time, { type: 'player-crash', severity: 1 }));
  assert.equal(shot.length, 0);
  const after = run(held, 2);
  assert.equal(after.filter(entry => entry.cue.type === 'taunt').length, 1);
  // Expressions: laughing, a cool one scoffing.
  assert.equal(talkFace(rivalById('trouble-double').temper, 'crash'), 'laugh');
  assert.equal(talkFace(rivalById('agent-wheel').temper, 'crash'), 'scoff');
  assert.equal(talkFace(rivalById('agent-wheel').temper, 'lost'), 'defeated');
});

test('phone (R230, R231): after its perfect launch, when dominant (once per spell), at random (behind lines when trailing); one at a time, capped', () => {
  // The launch: a message once the GO! has gone, even in the first seconds.
  const launch = createTalk('racer-v', 4);
  let cues = run(launch, 4, () => duel(), once(0, { type: 'rival-launch' }));
  const first = cues.find(entry => entry.cue.type === 'phone')!;
  assert.ok(first && (first.cue as Extract<TalkCue, { type: 'phone' }>).kind === 'launch');
  assert.ok(Math.abs(first.time - TALK.phone.launch) < 0.05);
  // Dominant: after the first seconds, a moment far ahead → one gloat; staying dominant → no second one.
  const lead = createTalk('baddie-annie', 8);
  lead.nextChat = 1e9;
  cues = run(lead, TALK.phone.first + 30, t => duel(t > 12 ? { tier: 'dominant', gap: 300 } : { tier: 'confident', gap: 40 }));
  const gloats = cues.filter(entry => entry.cue.type === 'phone');
  assert.equal(gloats.length, 1);
  const gloat = gloats[0].cue as Extract<TalkCue, { type: 'phone' }>;
  assert.equal(gloat.kind, 'dominant');
  assert.ok(gloats[0].time >= 12 + TALK.phone.dominant - 0.05);
  assert.ok(RIVAL_LINES['baddie-annie'].dominant.some(chat => sentFrom(chat, gloat.messages)), gloat.messages.join(' / '));
  // Out of it for a while and back: it gloats again.
  run(lead, TALK.phone.reset + 1, () => duel({ tier: 'pressure' }));
  cues = run(lead, TALK.phone.gap + 6, () => duel({ tier: 'dominant', gap: 300 }));
  assert.equal(cues.filter(entry => entry.cue.type === 'phone').length, 1);
  // Far ahead counts even when the face of the moment is another one (taunting after the player's crash).
  const far = createTalk('baddie-annie', 9);
  far.nextChat = 1e9;
  cues = run(far, TALK.phone.first + 6, () => duel({ tier: 'taunting', gap: TALK.phone.far + 20 }));
  assert.equal((cues.find(entry => entry.cue.type === 'phone')?.cue as Extract<TalkCue, { type: 'phone' }> | undefined)?.kind, 'dominant');
  // Random chatter over a long duel: spaced out, never overlapping, capped; trailing → its "behind" lines.
  const chat = createTalk('trouble-double', 21);
  const phones = run(chat, 700, t => duel({ tier: 'pressure', gap: t < 300 ? 30 : -80 })).filter(entry => entry.cue.type === 'phone');
  assert.equal(phones.length, TALK.phone.max);
  assert.ok(phones[0].time >= TALK.phone.first);
  for (let i = 1; i < phones.length; i++) {
    const before = phones[i - 1].cue as Extract<TalkCue, { type: 'phone' }>;
    assert.ok(phones[i].time >= phones[i - 1].time + before.seconds + TALK.phone.gap - 0.05, 'one at a time, with a gap');
  }
  for (const entry of phones) {
    const cue = entry.cue as Extract<TalkCue, { type: 'phone' }>;
    assert.equal(cue.kind, entry.time < 300 ? 'chat' : 'behind');
  }
  // A message waits for the crash cut-in to go.
  const both = createTalk('miss-brah', 2);
  both.nextChat = 1e9;
  const mixed = run(both, 8, () => duel(), t => [...once(0, { type: 'rival-launch' })(t), ...(Math.abs(t - 1) < STEP / 2 ? [{ type: 'player-crash', severity: 1 } as TalkEvent] : [])]);
  const taunt = mixed.find(entry => entry.cue.type === 'taunt');
  const phone = mixed.find(entry => entry.cue.type === 'phone');
  if (taunt && phone) assert.ok(phone.time >= taunt.time + (taunt.cue as Extract<TalkCue, { type: 'taunt' }>).seconds - 0.05);
  // Not on the grid, nothing after the outcome.
  const grid = createTalk('nana-f', 1);
  assert.equal(run(grid, 30, () => duel({ phase: 'grid' }), once(1, { type: 'player-crash', severity: 1 })).length, 0);
  const over = createTalk('nana-f', 1);
  run(over, 1, () => duel(), once(0.5, { type: 'outcome' }));
  assert.equal(run(over, 60, () => duel({ tier: 'dominant' }), once(1, { type: 'player-crash', severity: 1 })).length, 0);
});

test('phone timeline: rings, each bubble types then lands in turn, then the reading time', () => {
  const line = phoneTimeline(['KAI: cadê ele?', 'JIN: sei lá, ficou pra trás kkkkk', 'KAI: KKKKKK']);
  assert.equal(line.bubbles.length, 3);
  assert.equal(line.bubbles[0].typing, TALK.ring);
  for (let i = 0; i < 3; i++) {
    assert.ok(line.bubbles[i].lands > line.bubbles[i].typing);
    assert.ok(line.bubbles[i].lands - line.bubbles[i].typing <= TALK.typing.max * (1 + TALK.typing.jitter) + 1e-9);
    if (i) assert.ok(line.bubbles[i].typing >= line.bubbles[i - 1].lands + 0.35, 'never typed right away (R241)');
  }
  assert.ok(line.seconds > line.bubbles[2].lands + 1.5 && line.seconds < 14);
});

test('wiring (R228–R232): the story box with the license card, the cut-in and the phone in the duel HUD, the say on the result, the sounds', () => {
  const read = (...path: string[]) => readFileSync(resolve(root, ...path), 'utf8');
  const main = read('src', 'main.ts');
  assert.match(main, /sayIntro\(rivalTalk\)/);
  assert.match(main, /rivalCard\.say\(rivalSpeaker\(\), arrivalLines\)/);
  assert.match(main, /arrivalEnd = Math\.max\(ARRIVAL\.length, ARRIVAL\.cardAt \+ ARRIVAL_TALK_AT \+ introSeconds\(arrivalLines\)\)/);
  assert.match(main, /talkEvents\.push\(\{ type: 'player-crash'/);
  assert.match(main, /talkEvents\.push\(\{ type: 'rival-launch' \}\)/);
  assert.match(main, /sayLine\(rivalTalk, win \? 'lost' : 'won'\)/);
  assert.match(main, /hold: crashLeft > 0/);
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.rh\[data-phone\] \.rh-style/);
  assert.doesNotMatch(css, /\.rh\[data-phone\] \.rh-corner/);
  assert.match(css, /@keyframes tc-in/);
  assert.match(css, /\.rp-typing i/);
  assert.match(read('src', 'ui', 'rivalCard.ts'), /createIntroSms\(sound\)/);
  assert.match(read('src', 'ui', 'battleResult.ts'), /createStoryBox\('br-talk'/);
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.match(hud, /createTauntCutIn\(root/);
  assert.match(hud, /createRivalPhone\(root, hud/);
  const arcade = read('src', 'audio', 'arcade.ts');
  for (const cue of ['phone', 'message', 'talk', 'taunt']) assert.match(arcade, new RegExp(`case '${cue}'`));
  assert.match(arcade, /the rival's little theme while it talks/);
});
