/**
 * What each rival says (R228–R233, R240–R243): a personality per driver, in its own words. All lines are the
 * project's own, written for each of the owner's characters (the ramen man talks broth, the gambler talks odds, the
 * agent reports by radio, the cat girl purrs…), in Brazilian Portuguese like the rest of the menus.
 *
 * - intro: before the race, as a text message over its license card (at least 8 each; some in two or three bubbles
 *   that scroll up, R238, R243);
 * - crash: when the player crashes, in the cut-in with its big face (at least 6 each, R229);
 * - the phone (R230, R231, R240): messages on its phone, a big repertoire per trigger, mostly needling, bragging or
 *   complaining: after its perfect launch, far ahead, trailing, now and then (chat), as it passes the player, as the
 *   player passes it, after its own crash, when the player hits it, when it hits the player, door to door, in the
 *   final stretch ahead, as it starts to show off. A message is one or more bubbles sent in a row; a bubble may come
 *   in a few versions, one picked when it is sent, and may carry the player's name, the gap or the distance left
 *   (R242), filled in at that moment.
 * - won / lost: on the result sheet (R232): it won (mocking, or "let's race again"), it lost.
 * DOM-free and seeded through src/battle/talk.ts; the tests check every rival's minimums.
 */
import { LINES_DC } from './lines/rookies';
import { LINES_BA } from './lines/middle';
import { LINES_SX } from './lines/top';
import { PHONE_D } from './lines/phone-d';
import { PHONE_C } from './lines/phone-c';
import { PHONE_B } from './lines/phone-b';
import { PHONE_A } from './lines/phone-a';
import { PHONE_S } from './lines/phone-s';
import { PHONE_X } from './lines/phone-x';
import { PASS_DC } from './lines/pass-dc';
import { PASS_BA } from './lines/pass-ba';
import { PASS_SX } from './lines/pass-sx';
import { PERSONAS } from './lines/persona';

/** One bubble: its text, or a few ways to say it (one is picked when it is sent, R242). */
export type Bubble = string | readonly string[];
/** One message: one bubble, or several sent in a row. */
export type Chat = string | readonly Bubble[];

/**
 * The passes by style (R259): it passed the player (pass…) or the player passed it (passed…), and how the one who
 * went by did it: flat out on grip (Speed), sideways in a drift (Drift) or up on two wheels (Two). Every line names
 * the way it happened. The plain `pass` / `passed` lines are what is left when a style has none.
 */
export const PASS_KINDS = ['passSpeed', 'passDrift', 'passTwo', 'passedSpeed', 'passedDrift', 'passedTwo'] as const;
export type PassKind = (typeof PASS_KINDS)[number];
export type PassLines = { readonly [K in PassKind]: readonly Chat[] };

/** The phone's triggers (R230, R231, R240, R259). */
export const PHONE_KINDS = ['launch', 'dominant', 'behind', 'chat', 'pass', 'passed', 'crashed', 'hit', 'rammed', 'close', 'final', 'show', ...PASS_KINDS] as const;
export type PhoneKind = (typeof PHONE_KINDS)[number];

/** The first set of lines (R228–R233), in src/battle/lines/{rookies,middle,top}.ts. */
export interface BaseLines {
  intro: readonly Chat[];
  crash: readonly string[];
  dominant: readonly Chat[];
  launch: readonly Chat[];
  chat: readonly Chat[];
  behind: readonly Chat[];
  won: readonly string[];
  lost: readonly string[];
}

/** The phone repertoire (R240–R243) in src/battle/lines/phone-*.ts, with more intros. */
export type PhoneExtra = { intro?: readonly Chat[] } & { readonly [K in Exclude<PhoneKind, PassKind>]: readonly Chat[] };

export type RivalLines = { intro: readonly Chat[]; crash: readonly string[]; won: readonly string[]; lost: readonly string[] } & { readonly [K in PhoneKind]: readonly Chat[] };

export type LineKind = keyof RivalLines;
export const LINE_KINDS: readonly LineKind[] = ['intro', 'crash', 'won', 'lost', ...PHONE_KINDS];
/** The fewest lines of each kind every rival must have (R228–R232, R240, R242). */
export const LINE_MINIMUM: Record<LineKind, number> = {
  intro: 8, crash: 6, won: 3, lost: 3,
  launch: 5, dominant: 9, behind: 8, chat: 13, pass: 6, passed: 6, crashed: 6, hit: 5, rammed: 4, close: 5, final: 4, show: 4,
  passSpeed: 4, passDrift: 4, passTwo: 4, passedSpeed: 4, passedDrift: 4, passedTwo: 4,
};

/**
 * The tokens a phone bubble (or an intro) may carry, filled in when it is sent (R242), and the kinds each makes
 * sense in: the player's name (from the license), the gap between the two (m) and the distance left in the duel.
 */
export const TOKENS = {
  player: [...PHONE_KINDS, 'intro'] as readonly LineKind[],
  gap: ['dominant', 'behind', 'show', 'final'] as readonly LineKind[],
  left: ['dominant', 'behind', 'final', 'chat', 'show', 'close'] as readonly LineKind[],
} as const;
export type TokenName = keyof typeof TOKENS;
export interface TokenValues { player: string; gap: number; left: number }

/** A gap or a distance as it reads in a message: "230 m", "2,4 km". */
export function metres(value: number): string {
  const m = Math.abs(value);
  if (m >= 1000) return `${(Math.round(m / 100) / 10).toFixed(1).replace('.', ',')} km`;
  return `${Math.max(10, Math.round(m / 10) * 10)} m`;
}

/** A bubble with its tokens filled in. */
export function fillTokens(text: string, values: TokenValues): string {
  return text
    .replace(/\{player\}/g, values.player)
    .replace(/\{gap\}/g, metres(values.gap))
    .replace(/\{left\}/g, metres(values.left));
}

function merge(base: BaseLines, extra: PhoneExtra | undefined, pass: PassLines | undefined): RivalLines {
  const none: readonly Chat[] = [];
  const more = (kind: PhoneKind) => [
    ...(kind in base ? base[kind as keyof BaseLines] as readonly Chat[] : none),
    ...((extra as Partial<Record<PhoneKind, readonly Chat[]>> | undefined)?.[kind] ?? none),
    ...((pass as Partial<Record<PhoneKind, readonly Chat[]>> | undefined)?.[kind] ?? none),
  ];
  const phone = Object.fromEntries(PHONE_KINDS.map(kind => [kind, more(kind)])) as unknown as { [K in PhoneKind]: readonly Chat[] };
  return { intro: [...base.intro, ...(extra?.intro ?? none)], crash: base.crash, won: base.won, lost: base.lost, ...phone };
}

const BASE: Readonly<Record<string, BaseLines>> = { ...LINES_DC, ...LINES_BA, ...LINES_SX };
const EXTRA: Readonly<Record<string, PhoneExtra>> = { ...PHONE_D, ...PHONE_C, ...PHONE_B, ...PHONE_A, ...PHONE_S, ...PHONE_X };
const PASS: Readonly<Record<string, PassLines>> = { ...PASS_DC, ...PASS_BA, ...PASS_SX };

/** Every rival's lines: the shared sheets merged, and the rivals with a sheet of their own (R261, R262) as they are. */
export const RIVAL_LINES: Readonly<Record<string, RivalLines>> = {
  ...Object.fromEntries(Object.entries(BASE).map(([id, base]) => [id, merge(base, EXTRA[id], PASS[id])])),
  ...PERSONAS,
};

/** A rival's lines (an unknown id gets the first rookie's, so a new sheet never breaks a race). */
export function rivalLines(id: string): RivalLines {
  return RIVAL_LINES[id] ?? RIVAL_LINES['mercant-man'];
}

/** A message as its bubbles: each bubble's version picked by `pick(count)` (the first one without it). */
export function bubbles(chat: Chat, pick: (count: number) => number = () => 0): string[] {
  if (typeof chat === 'string') return [chat];
  return chat.map(bubble => (typeof bubble === 'string' ? bubble : bubble[Math.min(bubble.length - 1, pick(bubble.length))]));
}

/** Every text a message may show (all the versions of every bubble): for the checks. */
export function variants(chat: Chat): string[] {
  if (typeof chat === 'string') return [chat];
  return chat.flatMap(bubble => (typeof bubble === 'string' ? [bubble] : [...bubble]));
}
