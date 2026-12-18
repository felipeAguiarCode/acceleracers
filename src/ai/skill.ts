/**
 * How well each rival drives (R209, R218): from the rookie who barely knows the road to the boss, never impossible.
 * Reaction, how tidy the line is, how close to the limit it takes bends and brakes, how far ahead it reads the
 * traffic and how much room it leaves, how often it makes a mistake (about one every two km for a rookie, one every
 * thirty for the boss) and how hard it hunts the slipstream.
 *
 * The table holds each level's anchor; a rival's own skill is read at its rating between the anchors (two rivals of
 * a level never drive the same), then its kind of driving bends it: a wild one pushes harder and errs more, a clean
 * one barely errs, a grip one carries more speed through bends, a slipstream hunter sits in the draft…
 */
import { byRating, RIVAL_LEVELS, type RivalLevel, type RivalProfile, type RivalStyle } from '../battle/rivals';

export interface DriverSkill {
  /** Seconds before it reacts to something new. */
  reaction: number;
  /** Wander around its line (m). */
  lineNoise: number;
  /** Share of the bend's grip limit it uses. */
  cornerMargin: number;
  /** Share of the full braking it counts on. */
  brakeMargin: number;
  /** Seconds of traffic ahead it plans around. */
  trafficHorizon: number;
  /** Room it leaves beside a car (m). */
  clearance: number;
  /** Mistakes per km of duel. */
  mistakesPerKm: number;
  /** How hard it lines up behind the player for the slipstream (1: as anyone). */
  draftPull: number;
}

/** How much throttle and how late a driver shifts on a clear lap. The car's profile stays fixed. */
export function rivalPowerUse(rating: number): { throttle: number; shiftPoint: number } {
  const skill = Math.max(0, Math.min(1, rating / 100));
  return { throttle: .977 + .023 * skill, shiftPoint: .96 + .04 * skill };
}

export const SKILLS: Record<RivalLevel, DriverSkill> = {
  D: { reaction: 0.30, lineNoise: 0.86, cornerMargin: 0.87, brakeMargin: 0.71, trafficHorizon: 1.7, clearance: 1.05, mistakesPerKm: 0.38, draftPull: 1 },
  C: { reaction: 0.25, lineNoise: 0.68, cornerMargin: 0.90, brakeMargin: 0.77, trafficHorizon: 2.0, clearance: 0.9, mistakesPerKm: 0.24, draftPull: 1 },
  B: { reaction: 0.21, lineNoise: 0.47, cornerMargin: 0.93, brakeMargin: 0.83, trafficHorizon: 2.3, clearance: 0.75, mistakesPerKm: 0.15, draftPull: 1 },
  A: { reaction: 0.16, lineNoise: 0.29, cornerMargin: 0.96, brakeMargin: 0.88, trafficHorizon: 2.7, clearance: 0.65, mistakesPerKm: 0.085, draftPull: 1 },
  S: { reaction: 0.12, lineNoise: 0.15, cornerMargin: 0.98, brakeMargin: 0.93, trafficHorizon: 3.0, clearance: 0.55, mistakesPerKm: 0.042, draftPull: 1 },
  X: { reaction: 0.10, lineNoise: 0.08, cornerMargin: 0.99, brakeMargin: 0.95, trafficHorizon: 3.2, clearance: 0.5, mistakesPerKm: 0.025, draftPull: 1 },
};

/** What each kind of driving does to the skill (scales and offsets on top of the rating's skill). */
export const STYLE_SKILL: Record<RivalStyle, { reaction?: number; lineNoise?: number; corner?: number; brake?: number; clearance?: number; mistakes?: number; draftPull?: number }> = {
  drift: { lineNoise: 1.1 },
  grip: { lineNoise: 0.8, corner: 0.012 },
  block: { clearance: 0.85 },
  slip: { draftPull: 2 },
  launch: { reaction: 0.9 },
  wild: { lineNoise: 1.3, corner: 0.015, brake: 0.03, mistakes: 1.8 },
  clean: { lineNoise: 0.6, corner: -0.008, mistakes: 0.45 },
};

const field = (key: keyof DriverSkill) => Object.fromEntries(RIVAL_LEVELS.map(level => [level, SKILLS[level][key]])) as Record<RivalLevel, number>;

/** The rival's own skill: its rating between the level anchors, bent by its kind of driving. */
export function rivalSkill(profile: Pick<RivalProfile, 'rating' | 'style'>): DriverSkill {
  const at = (key: keyof DriverSkill) => byRating(field(key), profile.rating);
  const style = STYLE_SKILL[profile.style];
  return {
    reaction: at('reaction') * (style.reaction ?? 1),
    lineNoise: at('lineNoise') * (style.lineNoise ?? 1),
    cornerMargin: Math.min(0.992, at('cornerMargin') + (style.corner ?? 0)),
    brakeMargin: Math.min(0.97, at('brakeMargin') + (style.brake ?? 0)),
    trafficHorizon: at('trafficHorizon'),
    clearance: at('clearance') * (style.clearance ?? 1),
    mistakesPerKm: at('mistakesPerKm') * (style.mistakes ?? 1),
    draftPull: at('draftPull') * (style.draftPull ?? 1),
  };
}
