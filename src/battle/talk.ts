import { PURSUIT_LINES } from './pursuitLines';
/**
 * The rival talks (R228–R233, R240–R243): which of its lines (src/battle/lines.ts) comes out, and when.
 *
 * - Before the race, its intro as text messages over its license card: the phone rings, the first one lands, and
 *   the next ones (some send two or three) are typed one after the other, the earlier ones scrolling up (R243).
 *   After the race, a line on the result sheet (mocking or "let's race again" when it won, its own kind of loser's
 *   line when it lost).
 * - In the duel, `stepTalk` turns the frame's events and the duel's state into cues:
 *   - taunt (R229): the player crashed (rail or traffic, hard enough): its big face in a cut-in with a mocking line,
 *     a moment after the hit, never while the crash shot plays, with a gap between two and a few per duel;
 *   - phone (R230, R231, R240): a message on its phone (ringing, then each bubble "typing…" for a while and landing
 *     with the message sound, R241): after its perfect launch, as it passes the player or is passed, after its own
 *     crash, when the player hits it or it hits the player, door to door for a while, in the final stretch (ahead:
 *     gloating; behind: its trailing lines), as it starts to show off, when it has been far ahead a while (once per
 *     spell), and now and then at random (chat; its trailing lines when behind). A trigger waits a moment (it reads
 *     the road, then types) and goes stale if the phone stays busy; a stronger one takes a weaker one's place. One
 *     phone at a time, spaced out, a dozen at most per duel: only a part of the repertoire comes out in a race.
 * Every pick is seeded and avoids the lines that rival said recently (the memory outlives a race, R242); a bubble's
 * versions are picked and its tokens (the player's name, the gap, the distance left) filled in as it is sent; some
 * messages carry the rival's emojis, WhatsApp style (R278, src/battle/emoji.ts).
 * DOM-free; the HUD shows the cues (src/ui/rivalTalk.ts).
 */
import { bubbles, fillTokens, rivalLines, type Chat, type LineKind, type PhoneKind, type RivalLines, type TokenValues } from './lines';
import type { MoodTier } from './mood';
import { addEmoji } from './emoji';
import type { Expression } from './faces';
import type { Temper } from './rivals';

export type { PhoneKind } from './lines';

export const TALK = {
  /** The story box types this many characters a second (R228). */
  typeRate: 42,
  /** A phone message (R230, R241): the ringing (s); each bubble "typing…" (base + per character, capped, ± a share
   * by the text); the pause after a bubble lands before the next one's typing (reading it: base + per character of
   * the one that landed, capped, ± jitter); the reading time after the last one. */
  ring: 1.1,
  typing: { base: 0.95, perChar: 0.034, max: 2.6, jitter: 0.15 },
  between: { base: 0.55, perChar: 0.012, max: 1.5, jitter: 0.3 },
  read: { base: 1.9, perChar: 0.03, max: 3.8 },
  /** The crash taunt (R229): how hard a crash must be, the wait after the hit, the hold after the text is out, the gap
   * between two and the most per duel. */
  crash: { severity: 0.45, delay: 0.6, hold: 2.3, gap: 15, max: 4 },
  /**
   * The phone (R231, R240): no message before this far into the duel (the launch one excepted); the gap (s) after
   * one goes before the next; the most per duel; the random chatter's interval (s); how long it must stay dominant,
   * how long out of it before it may gloat again; the launch message's wait after the green (the GO! goes first);
   * the gap (m) past which a random message is a trailing one; it counts as dominant when its mood says so or when
   * it is this far ahead (m), whatever face the moment gives it.
   */
  phone: { first: 8, gap: 6, max: 12, chat: [20, 38] as const, dominant: 2.2, reset: 5, launch: 1.9, behind: -25, far: 150 },
  /**
   * The triggers (R240): how strong each is (a stronger one replaces a weaker one waiting), its cooldown (s) and
   * the reaction time before the phone rings (s); a trigger waiting longer than `stale` is dropped. Door to door:
   * this close (m) for this long (s), once per spell (apart `reset` s ends one). A crash must be this hard to text
   * about, a contact this hard, with the rival's share of the blame deciding who complains.
   */
  triggers: {
    launch: { priority: 6, cooldown: 0, delay: 1.9 },
    final: { priority: 7, cooldown: 0, delay: 1.2 },
    crashed: { priority: 6, cooldown: 14, delay: 1.3 },
    hit: { priority: 6, cooldown: 12, delay: 1 },
    rammed: { priority: 5, cooldown: 14, delay: 1.1 },
    pass: { priority: 5, cooldown: 16, delay: 1.2 },
    passed: { priority: 5, cooldown: 16, delay: 1.4 },
    // The passes by style (R259): as the plain ones, sharing their cooldown (one family each way).
    passSpeed: { priority: 5, cooldown: 16, delay: 1.2 },
    passDrift: { priority: 5, cooldown: 16, delay: 1.2 },
    passTwo: { priority: 5, cooldown: 16, delay: 1.2 },
    passedSpeed: { priority: 5, cooldown: 16, delay: 1.4 },
    passedDrift: { priority: 5, cooldown: 16, delay: 1.4 },
    passedTwo: { priority: 5, cooldown: 16, delay: 1.4 },
    show: { priority: 4, cooldown: 25, delay: 0.9 },
    dominant: { priority: 4, cooldown: 0, delay: 0 },
    close: { priority: 3, cooldown: 20, delay: 0.6 },
    behind: { priority: 2, cooldown: 0, delay: 0 },
    chat: { priority: 1, cooldown: 0, delay: 0 },
  } satisfies Record<PhoneKind, { priority: number; cooldown: number; delay: number }>,
  stale: 7,
  close: { gap: 12, seconds: 3, reset: 6 },
  crashed: 0.35,
  contact: { severity: 0.25, hit: 0.4, rammed: 0.6 },
} as const;

/** Seconds to type a line in the story box. */
export function typeSeconds(text: string): number {
  return text.length / TALK.typeRate;
}

/** A steady wobble in [−1, 1] read off a text: the natural variation of a conversation, the same every time. */
function wobble(text: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 2001) / 1000 - 1;
}

/** Seconds of "typing…" before a bubble lands (R241). */
export function typingSeconds(text: string): number {
  const t = TALK.typing;
  return Math.min(t.max, t.base + text.length * t.perChar) * (1 + t.jitter * wobble(text, 7));
}

/** Seconds between a bubble landing and the next one's "typing…" (R241): reading it, then picking the phone up again. */
export function pauseSeconds(landed: string): number {
  const b = TALK.between;
  return Math.max(0.35, Math.min(b.max, b.base + landed.length * b.perChar) + b.jitter * wobble(landed, 3));
}

/**
 * The intro messages (R238, R239, R243): over the license card the phone rings first (a minimalist handset
 * shaking, its ring waves), then the first text lands as a floating message; the next ones are typed and land one
 * after the other below it, the earlier ones scrolling up; the last stays to be read.
 */
export const INTRO_SMS = { ring: 1.2, read: { base: 1.8, perChar: 0.03, max: 4.6 } } as const;

/** When each bubble of a message starts typing and lands (s from the ring), and when it all goes. */
export interface PhoneTimeline {
  bubbles: { text: string; typing: number; lands: number }[];
  seconds: number;
}

/** The intro's timeline: the first bubble lands as the ring ends; the others type in turn. */
export function introTimeline(lines: readonly string[]): PhoneTimeline {
  let clock: number = INTRO_SMS.ring;
  const list = lines.map((text, index) => {
    if (index === 0) return { text, typing: clock, lands: clock };
    const typing = clock + pauseSeconds(lines[index - 1]);
    const lands = typing + typingSeconds(text);
    clock = lands;
    return { text, typing, lands };
  });
  const last = list[list.length - 1];
  const read = Math.min(INTRO_SMS.read.max, INTRO_SMS.read.base + (last?.text.length ?? 0) * INTRO_SMS.read.perChar);
  return { bubbles: list, seconds: (last?.lands ?? INTRO_SMS.ring) + read };
}

/** Seconds from the ring to the end of the intro's reading time. */
export function introSeconds(lines: string | readonly string[]): number {
  return introTimeline(typeof lines === 'string' ? [lines] : lines).seconds;
}

/** Seconds the crash taunt stays: typed, then held. */
export function tauntSeconds(line: string): number {
  return typeSeconds(line) + TALK.crash.hold;
}

/** The phone's timeline (R230, R241): the ring; each bubble "typing…", landing, read before the next is typed. */
export function phoneTimeline(texts: readonly string[]): PhoneTimeline {
  let clock: number = TALK.ring;
  const list = texts.map((text, index) => {
    const typing = index === 0 ? clock : clock + pauseSeconds(texts[index - 1]);
    const lands = typing + typingSeconds(text);
    clock = lands;
    return { text, typing, lands };
  });
  const last = list[list.length - 1];
  const read = Math.min(TALK.read.max, TALK.read.base + (last?.text.length ?? 0) * TALK.read.perChar);
  return { bubbles: list, seconds: (last?.lands ?? TALK.ring) + read };
}

/** The lines each rival said recently, per kind ("id:kind" → indexes, latest last): kept across races (R242). */
export type TalkMemory = Map<string, number[]>;
export function createTalkMemory(): TalkMemory {
  return new Map();
}
/** How many recent picks of a kind are kept (each pick avoids up to half the pool of them). */
const RECENT = 12;

export type TalkCue =
  | { type: 'taunt'; line: string; seconds: number }
  | { type: 'phone'; kind: PhoneKind; messages: string[]; seconds: number };

export type TalkEvent =
  | { type: 'player-crash'; severity: number; guardRail?: boolean }
  | { type: 'rival-launch' }
  /** Its own crash (rail or traffic). */
  | { type: 'rival-crash'; severity: number }
  /** It took the lead from the player / the player took it, and how the one going by did it (R259). */
  | { type: 'pass'; style?: PassStyle }
  | { type: 'passed'; style?: PassStyle }
  /** The two cars touched: its share of the blame (0 the player's fault … 1 its own). */
  | { type: 'contact'; blame: number; severity: number }
  /** It starts to show off (R236). */
  | { type: 'show' }
  /** The final stretch begins. */
  | { type: 'final' }
  | { type: 'outcome' };

export interface TalkInput {
  tauntsOnly?: boolean;
  phase: 'grid' | 'duel' | 'result';
  /** Rival distance − player distance (m). */
  gap: number;
  tier: MoodTier;
  /** Hold every cue (the crash shot is playing). */
  hold: boolean;
  /** Metres of duel left (the messages' {left}). */
  left?: number;
}

export interface TalkState {
  id: string;
  lines: RivalLines;
  memory: TalkMemory;
  rng: number;
  /** What the tokens read now: the player's name, the gap, the distance left. */
  values: TokenValues;
  /** Seconds into the duel (held with the cues). */
  time: number;
  crashAt: number;
  crashes: number;
  taunt: { at: number; line: string } | null;
  tauntUntil: number;
  /** The trigger waiting for the phone (R240): when it may ring, until when it is still worth sending. */
  pending: { kind: PhoneKind; at: number; until: number } | null;
  /** The message being sent now (debug and tests). */
  phone: { kind: PhoneKind; messages: string[] } | null;
  phoneEnd: number;
  phones: number;
  /** When each trigger may fire again. */
  cooldown: Partial<Record<PhoneKind, number>>;
  nextChat: number;
  dominantFor: number;
  calmFor: number;
  gloated: boolean;
  closeFor: number;
  apartFor: number;
  closeSaid: boolean;
  done: boolean;
  /** The last cue given (debug and tests). */
  last: TalkCue | null;
}

function random(talk: TalkState): number {
  let x = talk.rng || 0x9e3779b9;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  talk.rng = x;
  return x / 4294967296;
}

export function createTalk(id: string, seed: number, memory: TalkMemory = createTalkMemory(), player = 'GUEST'): TalkState {
  const talk: TalkState = {
    id, lines: rivalLines(id), memory, rng: (seed >>> 0) || 0x2545f491, values: { player, gap: 0, left: 0 }, time: 0,
    crashAt: -Infinity, crashes: 0, taunt: null, tauntUntil: 0,
    pending: null, phone: null, phoneEnd: -Infinity, phones: 0, cooldown: {}, nextChat: 0, dominantFor: 0, calmFor: 0, gloated: false,
    closeFor: 0, apartFor: 0, closeSaid: false, done: false, last: null,
  };
  talk.nextChat = TALK.phone.first + 4 + random(talk) * 12;
  return talk;
}

/** A line of `kind`, never one this rival said recently (up to half the pool is held back, R242). */
export function pickLine<K extends LineKind>(talk: TalkState, kind: K): RivalLines[K][number] {
  const pool = talk.lines[kind] as readonly RivalLines[K][number][];
  const key = `${talk.id}:${kind}`;
  const recent = talk.memory.get(key) ?? [];
  const avoid = new Set(recent.slice(-Math.min(RECENT, Math.floor(pool.length / 2))));
  const fresh = pool.map((_, index) => index).filter(index => !avoid.has(index));
  const choices = fresh.length ? fresh : pool.map((_, index) => index);
  const index = choices[Math.floor(random(talk) * choices.length)];
  talk.memory.set(key, [...recent, index].slice(-RECENT));
  return pool[index];
}

/** A message's bubbles as sent now: each bubble's version picked, the rival's emoji added when this message gets one
 * (R278, WhatsApp style), the tokens filled in (R242). */
function send(talk: TalkState, chat: Chat, kind: LineKind): string[] {
  return addEmoji(talk.id, kind, bubbles(chat, count => Math.floor(random(talk) * count))).map(text => fillTokens(text, talk.values));
}

/** A story line (crash taunt, result). */
export function sayLine(talk: TalkState, kind: 'crash' | 'won' | 'lost'): string {
  return pickLine(talk, kind);
}

/** The intro (R243): its bubbles. */
export function sayIntro(talk: TalkState): string[] {
  return send(talk, pickLine(talk, 'intro'), 'intro');
}

export function rollingIntro(talk: TalkState, storyLine?: string): string[] {
  const opening = sayIntro(talk);
  const choices = PURSUIT_LINES[talk.id];
  const key = talk.id + '/pursuit';
  const previous = talk.memory.get(key)?.[0];
  const index = previous === undefined ? Math.floor(random(talk) * choices.length) : 1 - previous;
  talk.memory.set(key, [index]);
  return [...(storyLine ? [storyLine, ...opening.slice(0, 1)] : opening.slice(0, 2)), choices[index]];
}

/** A phone message's bubbles. */
export function sayMessage(talk: TalkState, kind: PhoneKind): string[] {
  return send(talk, pickLine(talk, kind), kind);
}

/** The face it says a line with: talking before the race, laughing at a crash (a cool one just scoffs). */
export function talkFace(temper: Temper, kind: 'intro' | 'crash' | 'won' | 'lost'): Expression {
  if (kind === 'lost') return 'defeated';
  if (kind === 'intro') return temper.cool >= 0.8 ? 'smirk' : temper.cocky >= 0.8 ? 'smug' : 'talk';
  if (kind === 'crash') return temper.cool >= 0.8 ? 'scoff' : 'laugh';
  return temper.cool >= 0.8 ? 'smirk' : 'laugh';
}

/** How a pass was made (R259): up on two wheels, sideways in a drift, or flat out on grip. */
export type PassStyle = 'speed' | 'drift' | 'two';

/** The style of the car going by at the moment of the pass: two wheels first (a lean can come out of a drift). */
export function passStyle(car: { twoWheel: boolean; drifting: boolean }): PassStyle {
  return car.twoWheel ? 'two' : car.drifting ? 'drift' : 'speed';
}

const PASS_KIND: Record<'pass' | 'passed', Record<PassStyle, PhoneKind>> = {
  pass: { speed: 'passSpeed', drift: 'passDrift', two: 'passTwo' },
  passed: { speed: 'passedSpeed', drift: 'passedDrift', two: 'passedTwo' },
};

/** The phone trigger for a pass: its own style's lines, the plain ones when a rival has none for it. */
export function passKind(lines: RivalLines, who: 'pass' | 'passed', style: PassStyle | undefined): PhoneKind {
  const kind = style ? PASS_KIND[who][style] : who;
  return lines[kind].length ? kind : who;
}

/** The family a trigger's cooldown is shared with: every pass by the rival, every pass by the player. */
function family(kind: PhoneKind): readonly PhoneKind[] {
  if (kind === 'pass' || kind.startsWith('pass') && !kind.startsWith('passed')) return ['pass', ...Object.values(PASS_KIND.pass)];
  if (kind.startsWith('passed')) return ['passed', ...Object.values(PASS_KIND.passed)];
  return [kind];
}

/** A trigger asks for the phone (R240): it waits its reaction time, unless a stronger one is already waiting. */
function trigger(talk: TalkState, kind: PhoneKind): void {
  const rule = TALK.triggers[kind];
  if (talk.phones >= TALK.phone.max || talk.time < (talk.cooldown[kind] ?? -Infinity)) return;
  if (!talk.lines[kind].length) return;
  if (talk.pending && TALK.triggers[talk.pending.kind].priority > rule.priority && talk.time < talk.pending.until) return;
  talk.pending = { kind, at: talk.time + rule.delay, until: talk.time + rule.delay + TALK.stale };
}

/** One frame of the duel: the cues to show now. */
export function stepTalk(talk: TalkState, input: TalkInput, events: readonly TalkEvent[], dt: number): TalkCue[] {
  if (talk.done) return [];
  if (input.phase === 'result' || events.some(event => event.type === 'outcome')) {
    talk.done = true;
    talk.taunt = talk.pending = talk.phone = null;
    return [];
  }
  if (input.phase !== 'duel') return [];
  if (!input.hold) talk.time += dt;
  const time = talk.time;
  talk.values = { ...talk.values, gap: input.gap, left: input.left ?? talk.values.left };
  for (const event of events) {
    if (event.type === 'rival-launch') trigger(talk, 'launch');
    else if (event.type === 'player-crash') {
      if (event.severity >= TALK.crash.severity && !talk.taunt && talk.crashes < TALK.crash.max && time - talk.crashAt >= TALK.crash.gap) {
        talk.crashAt = time;
        talk.crashes++;
        talk.taunt = { at: time + TALK.crash.delay, line: sayLine(talk, 'crash') };
      }
    } else if (event.type === 'rival-crash') { if (event.severity >= TALK.crashed) trigger(talk, 'crashed'); }
    else if (event.type === 'contact') {
      if (event.severity >= TALK.contact.severity) {
        if (event.blame <= TALK.contact.hit) trigger(talk, 'hit');
        else if (event.blame >= TALK.contact.rammed) trigger(talk, 'rammed');
      }
    } else if (event.type === 'pass' || event.type === 'passed') trigger(talk, passKind(talk.lines, event.type, event.style));
    else if (event.type === 'show') trigger(talk, 'show');
    else if (event.type === 'final') trigger(talk, input.gap > 0 ? 'final' : 'behind');
  }
  const cues: TalkCue[] = [];
  if (!input.hold && talk.taunt && time >= talk.taunt.at) {
    const cue: TalkCue = { type: 'taunt', line: talk.taunt.line, seconds: tauntSeconds(talk.taunt.line) };
    talk.tauntUntil = time + cue.seconds;
    talk.taunt = null;
    cues.push(cue);
  }
  if (input.tauntsOnly) return cues;
  // Dominance (R231): a gloat once it has been far ahead a moment; again only after a spell out of it.
  if (input.tier === 'dominant' || input.gap >= TALK.phone.far) { talk.dominantFor += dt; talk.calmFor = 0; }
  else { talk.calmFor += dt; talk.dominantFor = 0; if (talk.calmFor >= TALK.phone.reset) talk.gloated = false; }
  if (talk.dominantFor >= TALK.phone.dominant && !talk.gloated && time >= TALK.phone.first) {
    talk.gloated = true;
    trigger(talk, 'dominant');
  }
  // Door to door (R240): close a while → one needle; apart a while ends the spell.
  if (Math.abs(input.gap) < TALK.close.gap) { talk.closeFor += dt; talk.apartFor = 0; }
  else { talk.apartFor += dt; talk.closeFor = 0; if (talk.apartFor >= TALK.close.reset) talk.closeSaid = false; }
  if (talk.closeFor >= TALK.close.seconds && !talk.closeSaid && time >= TALK.phone.first) {
    talk.closeSaid = true;
    trigger(talk, 'close');
  }
  // Now and then: chatter, or its trailing lines when behind.
  if (time >= talk.nextChat) {
    if (!talk.pending && time - talk.phoneEnd >= TALK.phone.gap) {
      trigger(talk, input.gap < TALK.phone.behind ? 'behind' : 'chat');
      talk.nextChat = time + TALK.phone.chat[0] + random(talk) * (TALK.phone.chat[1] - TALK.phone.chat[0]);
    } else talk.nextChat = Math.max(talk.nextChat, time + 3);
  }
  if (talk.pending && time > talk.pending.until) talk.pending = null;
  if (input.hold) return cues;
  // A message waits for its reaction time, the cut-in to go and the last message to be off the screen (with a gap;
  // the launch one excepted from the first seconds).
  const pending = talk.pending;
  if (pending && time >= pending.at && time >= talk.tauntUntil && time - talk.phoneEnd >= TALK.phone.gap
    && (time >= TALK.phone.first || pending.kind === 'launch') && talk.phones < TALK.phone.max) {
    const messages = sayMessage(talk, pending.kind);
    const seconds = phoneTimeline(messages).seconds;
    cues.push({ type: 'phone', kind: pending.kind, messages, seconds });
    talk.phone = { kind: pending.kind, messages };
    talk.phoneEnd = time + seconds;
    talk.phones++;
    for (const kind of family(pending.kind)) talk.cooldown[kind] = time + TALK.triggers[pending.kind].cooldown;
    talk.pending = null;
  }
  if (cues.length) talk.last = cues[cues.length - 1];
  return cues;
}
