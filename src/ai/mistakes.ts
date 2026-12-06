/**
 * The rival's rare mistakes (R209): a Poisson process per km of duel at the level's rate (C about one every three
 * km, S about one every twenty), half again as likely with the player right behind (pressure), never in the first
 * 400 m, one at a time. Each one is short and recoverable; only the traffic misjudgement can end in a hit.
 * Pure: the driver rolls them with its own seeded generator.
 */
export type MistakeKind = 'late-brake' | 'wide' | 'slow-reaction' | 'over-angle' | 'misjudge';
export const MISTAKE_KINDS: readonly MistakeKind[] = ['late-brake', 'wide', 'slow-reaction', 'over-angle', 'misjudge'];

export interface Mistake { kind: MistakeKind; time: number }

/** How long each lasts (s). */
export const MISTAKE_TIME: Record<MistakeKind, number> = { 'late-brake': 4, wide: 3, 'slow-reaction': 2, 'over-angle': 1.2, misjudge: 3 };

export const MISTAKES = {
  /** No mistakes before this far into the duel (m). */
  graceMeters: 400,
  /** Rate factor with the player within `pressureRange` m behind. */
  pressure: 1.5,
  pressureRange: 20,
} as const;

/** What a mistake does to the driving while it lasts. */
export interface MistakeEffect {
  /** Corner speed it believes in (late braking: too fast into the next bend). */
  cornerScale: number;
  /** Metres it drifts toward the outside of the bend. */
  wide: number;
  reactionScale: number;
  /** Extra drift wheel (too much angle, a wobble on the way out). */
  intoExtra: number;
  clearanceScale: number;
  horizonScale: number;
}

export const NO_MISTAKE: MistakeEffect = { cornerScale: 1, wide: 0, reactionScale: 1, intoExtra: 0, clearanceScale: 1, horizonScale: 1 };

export function mistakeEffect(mistake: Mistake | null): MistakeEffect {
  if (!mistake || mistake.time <= 0) return NO_MISTAKE;
  switch (mistake.kind) {
    case 'late-brake': return { ...NO_MISTAKE, cornerScale: 1.12 };
    case 'wide': return { ...NO_MISTAKE, wide: 2.6 };
    case 'slow-reaction': return { ...NO_MISTAKE, reactionScale: 2 };
    case 'over-angle': return { ...NO_MISTAKE, intoExtra: 0.4 };
    case 'misjudge': return { ...NO_MISTAKE, clearanceScale: 0, horizonScale: 0.4, reactionScale: 1.8 };
  }
}

/** Probability of a mistake over `meters` of duel. */
export function mistakeChance(perKm: number, meters: number, pressured: boolean): number {
  const rate = perKm * (pressured ? MISTAKES.pressure : 1) * Math.max(0, meters) / 1000;
  return 1 - Math.exp(-rate);
}

/** Which mistake, from a uniform 0..1 (a drift makes too much angle possible). */
export function pickMistake(r: number, drifting: boolean): MistakeKind {
  const kinds: MistakeKind[] = drifting ? ['over-angle', 'wide', 'late-brake', 'misjudge', 'slow-reaction'] : ['late-brake', 'wide', 'slow-reaction', 'misjudge'];
  return kinds[Math.min(kinds.length - 1, Math.floor(r * kinds.length))];
}
