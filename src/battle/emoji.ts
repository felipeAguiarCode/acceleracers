/**
 * Emojis in the rivals' messages (R278), as people type them on WhatsApp: some of each rival's phone messages and
 * intro texts carry one, in that rival's own register and fitting the moment (a smug face as it passes, a vein as
 * it is passed, a wince after its own crash, a wave hello…). Most land at the end of the last bubble, some after
 * the first, a few come doubled, and now and then one is sent alone as its own bubble (drawn bigger, like an
 * emoji-only message).
 *
 * Several sheets were written with emojis already (the rose girl, the cat girl, the fan…); this adds them to a
 * share of the messages written without, per rival: a lot for the chatty ones, a pinch for the cool ones and almost
 * none for the masked bosses. Every choice is read off the message's own text, so a line always comes out the same
 * way. DOM-free; applied in src/battle/talk.ts when a message is sent.
 */
import type { LineKind } from './lines';

/** What the message is about, for picking the emoji. */
export type EmojiMood = 'hello' | 'brag' | 'tease' | 'angry' | 'hurt' | 'any';

/** The messages that are texts (intro and phone), by the mood their emoji takes. */
export const EMOJI_MOOD: Record<Exclude<LineKind, 'crash' | 'won' | 'lost'>, EmojiMood> = {
  intro: 'hello',
  launch: 'brag', dominant: 'brag', show: 'brag', final: 'brag',
  pass: 'tease', passSpeed: 'tease', passDrift: 'tease', passTwo: 'tease', rammed: 'tease',
  passed: 'angry', passedSpeed: 'angry', passedDrift: 'angry', passedTwo: 'angry', hit: 'angry',
  crashed: 'hurt',
  // Trailing lines go from sulking to joking to promising a comeback: the rival's everyday ones.
  behind: 'any', close: 'any', chat: 'any',
};

export interface EmojiStyle {
  /** Share of its messages written without an emoji that get one. */
  add: number;
  /** Share of those where it comes doubled (two of it; three when sent alone). */
  double?: number;
  /** Share sent alone as its own bubble (phone messages of one or two bubbles only). */
  alone?: number;
  moods: Partial<Record<EmojiMood, readonly string[]>> & { any: readonly string[] };
}

/** Each rival's register (ids from src/battle/rivals.ts; a rival without one never adds any). */
export const EMOJI_STYLES: Readonly<Record<string, EmojiStyle>> = {
  // D: the ramen man, the rich girl (already all emojis), the two troublemakers.
  'mercant-man': { add: 0.12, moods: { any: ['🍜', '😄', '👍', '🙏'], brag: ['🍜', '😄', '💪'], angry: ['😤', '🍜'], hurt: ['😅', '🤕'], hello: ['🍜', '👋'] } },
  'rose-rivalz': { add: 0, moods: { any: [] } },
  'trouble-double': { add: 0.28, double: 0.5, alone: 0.14, moods: { any: ['😂', '🤪'], brag: ['😂', '🤣', '😜'], tease: ['😜', '🤪', '😂'], angry: ['😡', '👊'], hurt: ['😭', '😵'] } },
  // C: the sleepy drifter.
  mafuni: { add: 0.18, alone: 0.12, moods: { any: ['😴', '💤', '🥱'], brag: ['😪', '💤'], tease: ['🥱', '😴'], angry: ['😑', '😒'], hurt: ['😵', '💫'], hello: ['🥱', '😴'] } },
  // B: the taxi dad (thumbs up, of course), Rio, the actress, the sunglasses, the lucky mentor.
  'nash-rash': { add: 0.28, double: 0.35, moods: { any: ['👍', '🚕', '😂'], brag: ['🚕', '😎', '👍'], tease: ['😂', '👋'], angry: ['😠', '🙄'], hurt: ['😅', '🙏'], hello: ['👍', '🚕', '🙏'] } },
  'miss-brah': { add: 0.1, moods: { any: ['🤙', '🔥', '😎'], brag: ['🔥', '😎', '🏖️'], tease: ['😂', '🤙'], angry: ['😤', '🙄'], hurt: ['😭', '🤕'] } },
  'paty-swan': { add: 0.22, moods: { any: ['🎬', '✨', '📸'], brag: ['🌟', '📸', '😘'], tease: ['😘', '💋', '🎬'], angry: ['🙄', '😤'], hurt: ['😱', '🎬'], hello: ['🎬', '✨'] } },
  'baddie-annie': { add: 0.15, moods: { any: ['💅', '🕶️', '😎'], brag: ['😎', '💋', '💅'], tease: ['💋', '😏', '💅'], angry: ['🙄', '😒'], hurt: ['😒', '🙄'], hello: ['🕶️', '💋'] } },
  'mike-777': { add: 0.25, moods: { any: ['🎰', '🍀', '😎', '👀'], brag: ['🎰', '😎', '🍀'], tease: ['👊', '📚', '😏'], angry: ['😠', '👀'], hurt: ['😅', '🍀'], hello: ['🎰', '👊'] } },
  // A: the villain-arc girl, the scientist, the salaryman, the one-eyed.
  'angel-revenge': { add: 0.22, double: 0.25, alone: 0.1, moods: { any: ['💀', '🖤', '✨'], brag: ['😈', '💅', '✨'], tease: ['💀', '😈', '🙄'], angry: ['🙄', '💢', '🖤'], hurt: ['💀', '😭'], hello: ['🖤', '✨'] } },
  'nana-f': { add: 0.12, moods: { any: ['🧪', '🔬', '📊'], brag: ['📈', '🧪'], tease: ['🤓', '🧪'], angry: ['📉', '😤'], hurt: ['💥', '🧪'] } },
  'taichi-suzuki': { add: 0.18, moods: { any: ['👔', '☕', '😑'], brag: ['👍', '☕'], tease: ['🙇', '😑'], angry: ['😑', '💢'], hurt: ['😓', '☕'], hello: ['🙇', '👔'] } },
  'silver-eye': { add: 0.18, moods: { any: ['👁️', '😏'], brag: ['👁️', '😈', '😏'], tease: ['😏', '👁️', '🃏'], angry: ['💢', '😠'], hurt: ['😤'] } },
  // S: the tsundere agent, the precise one, the comeback, the theorist.
  'agent-nitro': { add: 0.3, alone: 0.12, moods: { any: ['🙄', '😒', '😳'], brag: ['😤', '😏'], tease: ['😏', '😤', '💨'], angry: ['💢', '😠', '😤'], hurt: ['😳', '😣', '💢'], hello: ['😤', '🙄', '😳'] } },
  'agent-wheel': { add: 0.08, moods: { any: ['📡', '🎯'], brag: ['🎯', '✔️'], tease: ['📏', '🎯'], angry: ['⚠️'], hurt: ['⚠️', '📡'], hello: ['📡'] } },
  'racer-v': { add: 0.2, moods: { any: ['🏁', '💪', '🙏'], brag: ['🔥', '🏁', '😤'], tease: ['😎', '💨'], angry: ['😤', '💢'], hurt: ['😣', '🙏'], hello: ['🏁', '🙏'] } },
  'akira-akimoto': { add: 0.12, moods: { any: ['📐', '📝'], brag: ['✔️', '📈'], tease: ['📐', '✔️'], angry: ['😑'], hurt: ['📉'], hello: ['📝'] } },
  // X: the masked ones barely; the cat girl already purrs in emojis.
  'no-name': { add: 0.06, moods: { any: ['🏁', '🌫️'] } },
  'unknown-girl': { add: 0, moods: { any: [] } },
  'nameless-leader': { add: 0.05, moods: { any: ['🌑'], brag: ['♟️', '🌑'] } },
  // R340, D: the snack boy (food and puppy eyes), the top student, the school queen, the skater, the yankee leader.
  'monster-mochi': { add: 0.32, double: 0.3, moods: { any: ['🍙', '😋', '🥺'], brag: ['😋', '🍙', '✨'], tease: ['😆', '🍡'], angry: ['😣', '💢'], hurt: ['😭', '🥺'], hello: ['👋', '🍙'] } },
  'straight-a': { add: 0.1, moods: { any: ['📚', '✏️', '👓'], brag: ['💯', '📚'], tease: ['👓', '📝'], angry: ['😠', '❗'], hurt: ['😰', '📉'], hello: ['🙇', '📚'] } },
  'golden-hour': { add: 0.3, double: 0.3, moods: { any: ['✨', '🕶️', '💛'], brag: ['💅', '✨', '👑'], tease: ['😘', '😏', '💛'], angry: ['😤', '🙄'], hurt: ['😩', '💔'], hello: ['💛', '✌️'] } },
  'kid-scratch': { add: 0.3, double: 0.4, moods: { any: ['🔥', '🛹', '🤙'], brag: ['🔥', '💥', '😎'], tease: ['😜', '🤙'], angry: ['😤', '👊'], hurt: ['🩹', '😵'], hello: ['🤙', '✌️'] } },
  'bancho-blaze': { add: 0.2, moods: { any: ['👊', '🔥', '🌸'], brag: ['🔥', '💪', '👊'], tease: ['😤', '👊'], angry: ['💢', '🔥'], hurt: ['🩹', '😤'], hello: ['👊', '🙇'] } },
  // C: the CEO's son, the family's driver, the gang leader, the rocker, the silent one, the younger brother, the tuner.
  'blue-chip': { add: 0.18, moods: { any: ['💼', '📈', '💸'], brag: ['📈', '💰', '🥂'], tease: ['💸', '😏'], angry: ['📉', '😠'], hurt: ['📉', '😱'], hello: ['💼', '🤝'] } },
  'aloha-tank': { add: 0.28, double: 0.3, moods: { any: ['🌺', '🤙', '😅'], brag: ['🌺', '💪', '😎'], tease: ['🤙', '😆'], angry: ['😠', '💢'], hurt: ['😭', '🙏'], hello: ['🌺', '🙇'] } },
  'thunder-lily': { add: 0.24, moods: { any: ['⚡', '🏍️', '🔥'], brag: ['⚡', '🔥', '😈'], tease: ['😜', '⚡'], angry: ['💢', '😡'], hurt: ['😣', '💥'], hello: ['⚡', '✌️'] } },
  'riff-raider': { add: 0.22, moods: { any: ['🎸', '🤘', '🎶'], brag: ['🤘', '🎸', '🔥'], tease: ['🎶', '😎'], angry: ['😠', '💢'], hurt: ['😵', '🎸'], hello: ['🤘', '🎸'] } },
  hush: { add: 0.05, moods: { any: ['🌧️', '🖤'] } },
  'slow-burn': { add: 0.14, moods: { any: ['😌', '💨', '🔧'], brag: ['😌', '💨'], tease: ['😏', '💨'], angry: ['😑'], hurt: ['😅', '🔧'], hello: ['✌️', '😌'] } },
  // B: the detective, the host, the gothic singer.
  gumshoe: { add: 0.12, moods: { any: ['🕵️', '☕', '🌧️'], brag: ['🕵️', '📁'], tease: ['🧐', '📁'], angry: ['😠'], hurt: ['☕', '😓'], hello: ['🕵️', '☕'] } },
  champagne: { add: 0.26, double: 0.3, moods: { any: ['🥂', '🌹', '✨'], brag: ['🥂', '👑', '✨'], tease: ['😘', '🌹'], angry: ['😤', '🙄'], hurt: ['💔', '🥀'], hello: ['🌹', '🥂'] } },
  requiem: { add: 0.14, moods: { any: ['🥀', '🕯️', '🖤'], brag: ['🕯️', '🥀'], tease: ['🥀', '😏'], angry: ['💢', '🖤'], hurt: ['🥀', '💔'], hello: ['🕯️', '🖤'] } },
  // A: the ex-works driver, the stunt rider, the enforcer, the sheriff.
  redline: { add: 0.12, moods: { any: ['🏁', '🔧', '👍'], brag: ['🏁', '✔️'], tease: ['😏', '🏁'], angry: ['😤'], hurt: ['😣', '🔧'], hello: ['🏁', '👍'] } },
  hornet: { add: 0.26, double: 0.35, moods: { any: ['🐝', '⚡', '🏍️'], brag: ['🐝', '😎', '⚡'], tease: ['🐝', '😜'], angry: ['💢', '😤'], hurt: ['🤕', '💥'], hello: ['🐝', '✌️'] } },
  'lady-knuckles': { add: 0.22, moods: { any: ['💅', '👊', '💰'], brag: ['👊', '💅', '😘'], tease: ['😘', '💅', '😏'], angry: ['💢', '👊'], hurt: ['😤', '💢'], hello: ['💋', '👊'] } },
  'tin-star': { add: 0.14, moods: { any: ['⭐', '🤠', '🚨'], brag: ['🤠', '⭐'], tease: ['🚨', '🤠'], angry: ['🚨', '😠'], hurt: ['😓', '🤠'], hello: ['🤠', '⭐'] } },
  // S: the Kurogane family at the top: the ledger keeper barely, the heir loud, the old don almost never.
  'black-ledger': { add: 0.06, moods: { any: ['📒', '🖋️'], brag: ['📒', '✔️'], tease: ['🖋️'], angry: ['📕'], hurt: ['📉'], hello: ['📒'] } },
  'gold-fang': { add: 0.24, moods: { any: ['👑', '💰', '😈'], brag: ['👑', '😈', '💰'], tease: ['😏', '💸', '😈'], angry: ['💢', '😠'], hurt: ['😤', '💢'], hello: ['👑', '😈'] } },
  'ivory-don': { add: 0.05, moods: { any: ['🎩'], brag: ['🎩', '🕰️'] } },
};

const PICTOGRAPH = /\p{Extended_Pictographic}/u;

/** The text has an emoji in it. */
export function hasEmoji(text: string): boolean {
  return PICTOGRAPH.test(text);
}

/** The text is only emojis (and spaces): sent like that, it shows bigger. */
export function emojiOnly(text: string): boolean {
  if (!hasEmoji(text)) return false;
  return text.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️\s]/gu, '') === '';
}

/** A steady value in [0, 1) read off a text (FNV-1a): the same message always decides the same way. */
function unit(text: string, salt: number): number {
  let h = (2166136261 ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

/**
 * The message's bubbles with this rival's emoji added, if this message gets one (the raw text, before the tokens
 * are filled in, decides: the player's name or the gap never change it). A message that already has one is left
 * as written.
 */
export function addEmoji(id: string, kind: LineKind, texts: readonly string[]): string[] {
  const out = [...texts];
  const style = EMOJI_STYLES[id];
  if (!style || !style.add || !(kind in EMOJI_MOOD) || !out.length || out.some(hasEmoji)) return out;
  const key = `${id}|${kind}|${out.join('\n')}`;
  if (unit(key, 1) >= style.add) return out;
  const mood = EMOJI_MOOD[kind as keyof typeof EMOJI_MOOD];
  const list = style.moods[mood]?.length ? style.moods[mood]! : style.moods.any;
  if (!list.length) return out;
  const emoji = list[Math.floor(unit(key, 2) * list.length)];
  const doubled = unit(key, 3) < (style.double ?? 0);
  const place = unit(key, 4);
  const alone = style.alone ?? 0.06;
  if (kind !== 'intro' && out.length < 3 && place < alone) {
    out.push(emoji.repeat(doubled ? 3 : 1));
    return out;
  }
  const at = out.length > 1 && place < alone + 0.22 ? 0 : out.length - 1;
  out[at] = `${out[at].trimEnd()} ${emoji.repeat(doubled ? 2 : 1)}`;
  return out;
}
