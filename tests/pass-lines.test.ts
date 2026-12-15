// R259: six phone triggers for the passes, by who went by and how (speed, drift, two wheels), each with its own
// lines for every rival, naming the way it happened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LINE_MINIMUM, PASS_KINDS, PHONE_KINDS, RIVAL_LINES, type Chat, type PassKind } from '../src/battle/lines.ts';
import { ALL_RIVALS as RIVALS } from '../src/battle/rivals.ts';
import { TALK, createTalk, createTalkMemory, passKind, passStyle, stepTalk, type TalkCue, type TalkEvent, type TalkInput, type TalkState } from '../src/battle/talk.ts';
import { sentFrom } from './talk-helpers.ts';

/** The words that say how a pass happened (lower case, matched inside the text). */
const HOW = {
  Speed: ['reta', 'velocidade', 'motor', 'potência', 'vácuo', 'pé embaixo', 'acelera', 'giro', 'marcha', 'cavalos', 'freada', 'freei', 'frear', 'traçado', 'no braço', 'grip', 'km/h', 'cronômetro'],
  Drift: ['drift', 'de lado', 'derrap', 'deslizando', 'contraesterço', 'fumaça', 'sideways'],
  Two: ['duas rodas', '2 rodas', 'sobre duas', 'em duas', 'empinad', 'inclinad', 'de pé'],
} as const;
const styleOf = (kind: PassKind) => kind.replace(/^passed|^pass/, '') as keyof typeof HOW;
/** Every way a message can be sent (one version of each bubble picked). */
function sendings(chat: Chat): string[] {
  if (typeof chat === 'string') return [chat];
  let out = [''];
  for (const bubble of chat) {
    const versions = typeof bubble === 'string' ? [bubble] : bubble;
    out = out.flatMap(text => versions.map(version => `${text} ${version}`));
  }
  return out;
}

test('R259: six pass triggers, every rival with at least four lines for each', () => {
  assert.deepEqual([...PASS_KINDS], ['passSpeed', 'passDrift', 'passTwo', 'passedSpeed', 'passedDrift', 'passedTwo']);
  for (const kind of PASS_KINDS) {
    assert.ok((PHONE_KINDS as readonly string[]).includes(kind), `${kind} is a phone trigger`);
    assert.ok(LINE_MINIMUM[kind] >= 4);
    assert.ok(TALK.triggers[kind], `${kind} has its timing`);
  }
  assert.equal(RIVALS.length, 41, 'the whole roster (38 + the two masked + the boss; R339: six left, R340: twenty-two came, R343: BACKFIRE left)');
  for (const rival of RIVALS) {
    for (const kind of PASS_KINDS) {
      const lines = RIVAL_LINES[rival.id][kind];
      assert.ok(lines.length >= 4, `${rival.id} ${kind}: ${lines.length}`);
      assert.equal(new Set(lines.map(chat => JSON.stringify(chat))).size, lines.length, `${rival.id} ${kind}: no repeats`);
    }
  }
});

test('R259: every pass line says how it happened, whichever versions are sent', () => {
  for (const rival of RIVALS) {
    for (const kind of PASS_KINDS) {
      const words = HOW[styleOf(kind)];
      for (const chat of RIVAL_LINES[rival.id][kind]) {
        for (const text of sendings(chat)) {
          const low = text.toLowerCase();
          assert.ok(words.some(word => low.includes(word)), `${rival.id} ${kind} names the way: "${text}"`);
        }
      }
    }
  }
});

test('R259: the style of a pass comes from the car going by; each style has its own trigger', () => {
  assert.equal(passStyle({ twoWheel: false, drifting: false }), 'speed');
  assert.equal(passStyle({ twoWheel: false, drifting: true }), 'drift');
  assert.equal(passStyle({ twoWheel: true, drifting: true }), 'two', 'a lean out of a drift is two wheels');
  const lines = RIVAL_LINES['mafuni'];
  assert.equal(passKind(lines, 'pass', 'speed'), 'passSpeed');
  assert.equal(passKind(lines, 'pass', 'drift'), 'passDrift');
  assert.equal(passKind(lines, 'pass', 'two'), 'passTwo');
  assert.equal(passKind(lines, 'passed', 'speed'), 'passedSpeed');
  assert.equal(passKind(lines, 'passed', 'drift'), 'passedDrift');
  assert.equal(passKind(lines, 'passed', 'two'), 'passedTwo');
  assert.equal(passKind(lines, 'pass', undefined), 'pass', 'no style: the plain lines');
  assert.equal(passKind({ ...lines, passDrift: [] }, 'pass', 'drift'), 'pass', 'a style with no lines falls back to the plain ones');
  // main sends the style of the car that went by: the rival when it took the lead, the player when they did.
  const main = readFileSync(resolve(import.meta.dirname, '..', 'src', 'main.ts'), 'utf8');
  assert.match(main, /const by = event\.leader === 1 \? session\.rival : state;/);
  assert.match(main, /const style = passStyle\(\{ twoWheel: isLeaning\(by\.twoWheel\), drifting: by\.drifting \}\)/);
  assert.match(main, /battleHud\.rivalPass\(style,/);
});

const STEP = 1 / 60;
const duel = (over: Partial<TalkInput> = {}): TalkInput => ({ phase: 'duel', gap: 40, tier: 'confident', hold: false, left: 2400, ...over });
/** A talk past its first seconds, the random chatter out of the way. */
function quiet(id: string, seed: number): TalkState {
  const talk = createTalk(id, seed, createTalkMemory(), 'ZECA');
  talk.nextChat = 1e9;
  for (let t = 0; t < TALK.phone.first + 1; t += STEP) stepTalk(talk, duel(), [], STEP);
  return talk;
}
function phoneAfter(talk: TalkState, event: TalkEvent, view: Partial<TalkInput>): Extract<TalkCue, { type: 'phone' }> | null {
  let sent = false;
  for (let t = 0; t < 14; t += STEP) {
    for (const cue of stepTalk(talk, duel(view), sent ? [] : [event], STEP)) if (cue.type === 'phone') return cue;
    sent = true;
  }
  return null;
}

test('R259: a pass of each kind sends a message from its own pool, for every rival', () => {
  const cases: [TalkEvent, PassKind, Partial<TalkInput>][] = [
    [{ type: 'pass', style: 'speed' }, 'passSpeed', { gap: 4 }],
    [{ type: 'pass', style: 'drift' }, 'passDrift', { gap: 4 }],
    [{ type: 'pass', style: 'two' }, 'passTwo', { gap: 4 }],
    [{ type: 'passed', style: 'speed' }, 'passedSpeed', { gap: -4 }],
    [{ type: 'passed', style: 'drift' }, 'passedDrift', { gap: -4 }],
    [{ type: 'passed', style: 'two' }, 'passedTwo', { gap: -4 }],
  ];
  for (const rival of RIVALS) {
    for (const [event, kind, view] of cases) {
      const cue = phoneAfter(quiet(rival.id, 7), event, view);
      assert.ok(cue, `${rival.id}: ${kind} → a message`);
      assert.equal(cue.kind, kind, rival.id);
      assert.ok(RIVAL_LINES[rival.id][kind].some(chat => sentFrom(chat, cue.messages)), `${rival.id} ${kind}: ${cue.messages.join(' / ')}`);
    }
  }
});
