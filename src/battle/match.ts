/**
 * Match stock performance before applying either car's tuning. Each rival keeps a bounded share of its own
 * power and top speed and the original spacing between gears. HARD runs the stock cars as configured.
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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const MATCH = {
  easy: { keepStock: 0.22, top: 0.06, accel: 0.09 },
  normal: { keepStock: 0.42, top: 0.11, accel: 0.15 },
};

export interface TuneAllocation { power: number; handling: number }

/** Rosso's P/H anchors. Above P10/H10, total bars set the coefficient up to the 30-bar plateau. */
export function tuningCoefficient({ power, handling }: TuneAllocation): number {
  const total = power + handling;
  if (total > 20) return lerp(1.22, 1.32, clamp((total - 20) / 10, 0, 1));
  const h = handling / 10;
  return lerp(lerp(1, 1.06, h), lerp(1.14, 1.22, h), power / 10);
}

/** In a duel each driver's factor is the other driver's coefficient divided by the group mean. */
export function tuningHandicap(player: TuneAllocation, rival: TuneAllocation): readonly [number, number] {
  const playerQ = tuningCoefficient(player);
  const rivalQ = tuningCoefficient(rival);
  const mean = (playerQ + rivalQ) / 2;
  return [rivalQ / mean, playerQ / mean];
}

export interface MatchedCar {
  car: CarConfig;
  /** Base grip multiplier (the rubber band works on top of it). */
  grip: number;
}

export function matchCar(rival: CarConfig, player: CarConfig, difficulty: Difficulty, level: RivalLevel): MatchedCar {
  if (difficulty === 'hard') return { car: rival, grip: 1 };
  const offset = MATCH_OFFSET[difficulty][level];
  const balance = MATCH[difficulty];
  const topRatio = clamp((rival.maxSpeed / player.maxSpeed - 1) * balance.keepStock, -balance.top, balance.top);
  const accelRatio = clamp((rival.acceleration / player.acceleration - 1) * balance.keepStock, -balance.accel, balance.accel);
  const maxSpeed = player.maxSpeed * (1 + offset + topRatio);
  const k = maxSpeed / rival.maxSpeed;
  const car: CarConfig = {
    ...rival,
    maxSpeed,
    acceleration: player.acceleration * (1 + 1.5 * offset + accelRatio),
    shiftSpeeds: rival.shiftSpeeds.map(speed => speed * k),
  };
  const gripDelta = getHandling(player.id).gripAccel / getHandling(rival.id).gripAccel - 1;
  const grip = 1 + clamp(gripDelta * (1 - balance.keepStock), -0.045, 0.045);
  return { car, grip };
}
