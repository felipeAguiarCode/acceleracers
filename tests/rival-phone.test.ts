// R240–R243: the phone's triggers, the live conversation (typing before every bubble, the message sound), the
// variations, the intro in several bubbles scrolling up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RIVAL_LINES, fillTokens, metres, type Chat } from '../src/battle/lines.ts';
import {
  INTRO_SMS, TALK, createTalk, createTalkMemory, introSeconds, introTimeline, pauseSeconds, phoneTimeline, pickLine, sayIntro, sayMessage, stepTalk, typingSeconds,
  type PhoneKind, type TalkCue, type TalkEvent, type TalkInput, type TalkState,
} from '../src/battle/talk.ts';
import { sentFrom } from './talk-helpers.ts';

const root = resolve(import.meta.dirname, '..');
const read = (...path: string[]) => readFileSync(resolve(root, ...path), 'utf8');
const STEP = 1 / 60;
const duel = (over: Partial<TalkInput> = {}): TalkInput => ({ phase: 'duel', gap: 40, tier: 'confident', hold: false, left: 2400, ...over });
type Phone = Extract<TalkCue, { type: 'phone' }>;

function run(talk: TalkState, seconds: number, view: (t: number) => TalkInput = () => duel(), events: (t: number) => TalkEvent[] = () => []) {
  const cues: { time: number; cue: TalkCue }[] = [];
  const start = talk.time;
  for (let t = 0; t < seconds; t += STEP) for (const cue of stepTalk(talk, view(start + t), events(start + t), STEP)) cues.push({ time: talk.time, cue });
  return cues;
}
const once = (at: number, event: TalkEvent) => { let sent = false; return (t: number): TalkEvent[] => (!sent && t >= at ? (sent = true, [event]) : []); };
/** Several timed events (each sent once). */
const all = (...list: ((t: number) => TalkEvent[])[]) => (t: number) => list.flatMap(events => events(t));
const phones = (cues: { time: number; cue: TalkCue }[]) => cues.filter(entry => entry.cue.type === 'phone') as { time: number; cue: Phone }[];
/** A talk past the first seconds, with the random chatter out of the way. */
function quiet(id: string, seed = 1): TalkState {
  const talk = createTalk(id, seed, createTalkMemory(), 'ZECA');
  talk.nextChat = 1e9;
  run(talk, TALK.phone.first + 1);
  return talk;
}

test('triggers (R240): each moment of the duel gets its own message, a moment later, from its own repertoire', () => {
  const cases: [TalkEvent, PhoneKind, Partial<TalkInput>?][] = [
    [{ type: 'pass' }, 'pass'],
    [{ type: 'passed' }, 'passed', { gap: -5 }],
    [{ type: 'rival-crash', severity: 0.8 }, 'crashed'],
    [{ type: 'contact', blame: 0.1, severity: 0.6 }, 'hit'],
    [{ type: 'contact', blame: 0.9, severity: 0.6 }, 'rammed'],
    [{ type: 'show' }, 'show', { gap: 200 }],
    [{ type: 'final' }, 'final', { gap: 60 }],
    [{ type: 'final' }, 'behind', { gap: -60 }],
  ];
  for (const [event, kind, view] of cases) {
    for (const id of ['miss-brah', 'trouble-double', 'nana-f', 'nameless-leader']) {
      const talk = quiet(id, 5);
      const at = talk.time + 0.5;
      const got = phones(run(talk, 14, () => duel(view), once(at, event)));
      assert.ok(got.length >= 1, `${id}: ${event.type} → a message`);
      assert.equal(got[0].cue.kind, kind, `${id}: ${event.type}`);
      assert.ok(got[0].time >= at + TALK.triggers[kind].delay - 0.05, 'it reads the road, then types');
      assert.ok(RIVAL_LINES[id][kind].some(chat => sentFrom(chat, got[0].cue.messages)), `${id} ${kind}: ${got[0].cue.messages.join(' / ')}`);
    }
  }
  // Door to door a while: one needle per spell.
  const close = quiet('silver-eye', 3);
  let got = phones(run(close, 20, () => duel({ gap: 4 })));
  assert.equal(got.length, 1);
  assert.equal(got[0].cue.kind, 'close');
  // A light touch or a scrape says nothing; a shared bump neither.
  const light = quiet('angel-revenge', 2);
  got = phones(run(light, 10, () => duel(), all(once(light.time + 0.5, { type: 'contact', blame: 0.1, severity: 0.1 }), once(light.time + 1, { type: 'contact', blame: 0.5, severity: 0.9 }), once(light.time + 1.5, { type: 'rival-crash', severity: 0.2 }))));
  assert.equal(got.length, 0);
});

test('triggers (R240): a stronger one takes a weaker one\'s place, a stale one is dropped, cooldowns, one phone at a time, capped', () => {
  // pass (5) waiting, then final (7): the final one goes.
  const strong = quiet('trouble-double', 4);
  let got = phones(run(strong, 12, () => duel({ gap: 50 }), all(once(strong.time + 0.3, { type: 'pass' }), once(strong.time + 0.6, { type: 'final' }))));
  assert.equal(got[0].cue.kind, 'final');
  // final waiting, then a weaker close: the final one stays.
  const keep = quiet('trouble-double', 4);
  got = phones(run(keep, 12, () => duel({ gap: 50 }), all(once(keep.time + 0.3, { type: 'final' }), once(keep.time + 0.5, { type: 'show' }))));
  assert.equal(got[0].cue.kind, 'final');
  // Busy phone: nothing while a message is on screen; a trigger that waits too long is old news.
  const busy = quiet('mike-777', 6);
  run(busy, 0.1, () => duel(), once(busy.time, { type: 'pass' }));
  run(busy, TALK.triggers.pass.delay + 0.2);
  const crashAt = busy.time + 0.1;
  const free = busy.phoneEnd + TALK.phone.gap;
  got = phones(run(busy, free - busy.time + 2, () => duel(), once(crashAt, { type: 'rival-crash', severity: 1 })));
  assert.ok(got.every(entry => entry.time >= free - 0.05), 'not while the last one is on screen, nor in the gap after it');
  assert.equal(got.length, free > crashAt + TALK.triggers.crashed.delay + TALK.stale ? 0 : 1, 'stale once it waited too long');
  // Cooldown: passing again right away says nothing new.
  const again = quiet('baddie-annie', 7);
  got = phones(run(again, 40, () => duel(), all(once(again.time + 0.5, { type: 'pass' }), once(again.time + 0.5 + TALK.triggers.pass.cooldown - 4, { type: 'pass' }), once(again.time + 0.5 + TALK.triggers.pass.cooldown + 12, { type: 'pass' }))));
  assert.equal(got.filter(entry => entry.cue.kind === 'pass').length, 2, 'the second pass inside the cooldown says nothing, the third after it does');
  // A busy duel: every message after the last one's gone plus the gap, never more than the cap.
  const lively = createTalk('trouble-double', 9, createTalkMemory(), 'ZECA');
  const cycle: TalkEvent[] = [{ type: 'pass' }, { type: 'passed' }, { type: 'rival-crash', severity: 1 }, { type: 'contact', blame: 0.1, severity: 0.8 }, { type: 'show' }];
  const events = (t: number): TalkEvent[] => {
    const k = Math.round(t / STEP);
    return k % 300 === 0 ? [cycle[(k / 300) % cycle.length]] : [];
  };
  got = phones(run(lively, 900, t => duel({ gap: Math.sin(t / 30) * 200 }), events));
  assert.equal(got.length, TALK.phone.max);
  for (let i = 1; i < got.length; i++) assert.ok(got[i].time >= got[i - 1].time + got[i - 1].cue.seconds + TALK.phone.gap - 0.05);
  assert.ok(new Set(got.map(entry => entry.cue.kind)).size >= 3, 'a mix of moments');
});

test('variations (R242): versions and tokens are filled in when sent; recent lines are held back, across races too', () => {
  assert.equal(metres(234), '230 m');
  assert.equal(metres(-81), '80 m');
  assert.equal(metres(2440), '2,4 km');
  assert.equal(fillTokens('Ei {player}, {gap} e faltam {left}', { player: 'ZECA', gap: 152, left: 980 }), 'Ei ZECA, 150 m e faltam 980 m');
  // Every rival: a message sent never shows a token or a nested choice.
  for (const id of Object.keys(RIVAL_LINES)) {
    const talk = createTalk(id, 3, createTalkMemory(), 'ZECA');
    talk.values = { player: 'ZECA', gap: 230, left: 1500 };
    for (const kind of ['dominant', 'behind', 'chat', 'final'] as const) {
      for (let i = 0; i < 12; i++) for (const text of sayMessage(talk, kind)) assert.ok(!/[{}]/.test(text), `${id}: "${text}"`);
    }
    for (let i = 0; i < 6; i++) assert.ok(sayIntro(talk).every(text => !/[{}]/.test(text)));
  }
  // A message with versions comes out in more than one way.
  const withVersions = (Object.values(RIVAL_LINES['miss-brah']).flat() as Chat[]).filter(chat => typeof chat !== 'string' && chat.some(bubble => typeof bubble !== 'string'));
  assert.ok(withVersions.length >= 5);
  const kind = (Object.keys(RIVAL_LINES['miss-brah']) as (keyof typeof RIVAL_LINES['miss-brah'])[]).find(key => (RIVAL_LINES['miss-brah'][key] as readonly Chat[]).includes(withVersions[0]))!;
  const ways = new Set<string>();
  const sender = createTalk('miss-brah', 11);
  for (let i = 0; i < 400 && ways.size < 2; i++) {
    const sent = kind === 'intro' ? sayIntro(sender) : (['crash', 'won', 'lost'] as string[]).includes(kind) ? [] : sayMessage(sender, kind as PhoneKind);
    if (sentFrom(withVersions[0], sent)) ways.add(sent.join(' / '));
  }
  assert.ok(ways.size >= 2, `versions: ${[...ways].join(' | ')}`);
  // Recent picks: no line again within half its pool, and the memory carries into the rematch.
  const memory = createTalkMemory();
  const a = createTalk('paty-swan', 2, memory);
  const pool = RIVAL_LINES['paty-swan'].chat.length;
  const picks = Array.from({ length: 60 }, () => JSON.stringify(pickLine(a, 'chat')));
  const window = Math.floor(pool / 2);
  for (let i = window; i < picks.length; i++) assert.ok(!picks.slice(i - window, i).includes(picks[i]), `repeat at ${i}`);
  const b = createTalk('paty-swan', 2, memory);
  assert.ok(!picks.slice(-window).includes(JSON.stringify(pickLine(b, 'chat'))), 'not in the rematch either');
  assert.equal(new Set(picks).size, pool, 'over a few races the whole repertoire comes out');
});

test('a live conversation (R241): every next bubble is read, then typed for a while, never at once; the sound per bubble', () => {
  for (const texts of [['Passei!', 'Tchau 👋'], ['KAI: cadê ele?', 'JIN: sei lá, ficou pra trás', 'KAI: KKKKKK', 'JIN: pior que é']]) {
    const line = phoneTimeline(texts);
    line.bubbles.forEach((bubble, i) => {
      assert.ok(bubble.lands - bubble.typing >= 0.8, `typing for a while: ${bubble.lands - bubble.typing}`);
      if (i) assert.ok(bubble.typing - line.bubbles[i - 1].lands >= 0.35, 'a pause to read before typing again');
    });
  }
  assert.ok(typingSeconds('x'.repeat(70)) > typingSeconds('oi'), 'a long one takes longer to type');
  assert.ok(pauseSeconds('x'.repeat(70)) >= pauseSeconds('oi') - 0.6);
  // The UI: a "typing…" bubble before each one, the message sound as each lands, at most three, the oldest scrolling up.
  const ui = read('src', 'ui', 'rivalTalk.ts');
  assert.match(ui, /typing\.className = 'rp-bubble rp-typing'/);
  assert.match(ui, /add\(node, typing\);[\s\S]*?sound\?\.\('message'\)/);
  assert.match(ui, /export const PHONE_VISIBLE = 3/);
  assert.match(ui, /function glide\(/);
  const arcade = read('src', 'audio', 'arcade.ts');
  assert.match(arcade, /case 'message':\s*\/\/ A bubble lands \(R241\): a messenger-style "pop-pop"/);
});

test('the intro in several bubbles (R243): the first as the ring ends, the next typed below it, the earlier gliding up', () => {
  const one = introTimeline(['Só uma.']);
  assert.equal(one.bubbles[0].lands, INTRO_SMS.ring);
  const three = introTimeline(['Primeira mensagem.', 'Segunda, um pouco maior que a outra.', 'Terceira!']);
  assert.equal(three.bubbles[0].lands, INTRO_SMS.ring);
  for (let i = 1; i < 3; i++) {
    assert.ok(three.bubbles[i].typing >= three.bubbles[i - 1].lands + 0.35);
    assert.ok(three.bubbles[i].lands - three.bubbles[i].typing >= 0.8);
  }
  assert.ok(introSeconds(['Primeira mensagem.', 'Segunda, um pouco maior que a outra.', 'Terceira!']) > introSeconds('Terceira!') + 2, 'the scene waits for all of them');
  const ui = read('src', 'ui', 'rivalTalk.ts');
  assert.match(ui, /typing\.className = 'sms-card sms-typing'/);
  assert.match(ui, /old\.classList\.add\('sms-old'\)/);
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.sms-stack \{[^}]*flex-direction: column/);
  assert.match(css, /\.sms-card\.sms-old \{[^}]*scale: \.94/);
  assert.match(css, /\.sms \{[^}]*bottom: calc\(100% \+ 22px\)/, 'anchored above the card: a new one below pushes the others up');
  const main = read('src', 'main.ts');
  assert.match(main, /talkEvents\.push\(\{ type: 'rival-crash'/);
  assert.match(main, /talkEvents\.push\(\{ type: 'contact', blame/);
  // R259: the pass carries how it happened (speed, drift, two wheels), from the car that went by.
  assert.match(main, /talkEvents\.push\(\{ type: event\.leader === 1 \? 'pass' : 'passed', style: passStyle\(/);
  assert.match(main, /talkEvents\.push\(\{ type: 'final' \}\)/);
  assert.match(main, /talkEvents\.push\(\{ type: 'show' \}\)/);
  assert.match(main, /createTalk\(profile\.id, .*, storyRun \? createTalkMemory\(\) : talkMemory, driverName\(\)\)/);
  assert.match(main, /left: session\.battle\?\.remain/);
});
