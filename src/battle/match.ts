/**
 * Performance matching (R206): on EASY and NORMAL the rival's car keeps its look, sound and gearbox but runs on
 * numbers taken from the player's car, a little under or over by the rival's level, so any pairing is a fair duel.
 * On HARD the rival's car runs on its own, real numbers (a classic against a hypercar is hopeless, as in life).
 */
import type { CarConfig } from '../game';
import { getHandling } from '../physics/handling';
import type { Difficulty } from './rubberBand';
import type { RivalLevel } from './rivals';

/** Share above or below the player's car by level. */
export const MATCH_OFFSET: Record<'easy' | 'normal', Record<RivalLevel, number>> = {
  easy: { D: -0.07, C: -0.05, B: -0.03, A: -0.015, S: 0, X: 0.01 },
  normal: { D: -0.045, C: -0.03, B: -0.01, A: 0, S: 0.015, X: 0.025 },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export interface MatchedCar {
  car: CarConfig;
  /** Base grip multiplier (the rubber band works on top of it). */
  grip: number;
}

export function matchCar(rival: CarConfig, player: CarConfig, difficulty: Difficulty, level: RivalLevel): MatchedCar {
  if (difficulty === 'hard') return { car: rival, grip: 1 };
  const offset = MATCH_OFFSET[difficulty][level];
  const maxSpeed = player.maxSpeed * (1 + offset);
  const k = maxSpeed / rival.maxSpeed;
  const car: CarConfig = {
    ...rival,
    maxSpeed,
    acceleration: player.acceleration * (1 + 1.5 * offset),
    shiftSpeeds: rival.shiftSpeeds.map(speed => speed * k),
  };
  const grip = clamp(getHandling(player.id).gripAccel / getHandling(rival.id).gripAccel, 0.9, 1.12) * (1 + 0.5 * offset);
  return { car, grip };
}
