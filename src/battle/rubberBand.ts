/**
 * Rubber banding for the OUTRUN (R206), in the modern way: invisible, bounded and honest.
 *
 * The rival never teleports and never goes impossibly fast: a small PI controller on the gap (in seconds, so it
 * means the same at 120 and at 300 km/h) nudges its performance — top speed, engine and grip — a few percent up
 * when it trails and down when it leads, with a dead zone, a leaky anti-windup integral, a rate limit, caps per
 * difficulty and rival level, and a fade over the last stretch so the end of the duel is decided at the wheel.
 * On EASY the player gets the same kind of quiet help when trailing; on NORMAL and HARD only the rival is banded.
 * Pure: no DOM, no physics.
 */
import type { RivalLevel } from './rivals';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export const RUBBER = {
  /** Gap dead zone (s) and the speed floor (m/s) used to turn metres into seconds. */
  deadZone: 0.28,
  speedFloor: 15,
  /** PI gains on the gap error (per s of gap) and the integral (per s·s). */
  kp: 0.058,
  ki: 0.009,
  /** Seconds of relative motion to account for before adding power. */
  closingLookAhead: 1.2,
  /** Integral leak time constant (s) and clamp (s·s). */
  leak: 8,
  integralMax: 3,
  /** How fast the output may move (per s). */
  rate: 0.032,
  /** Fade over the last share of the distance, and the ramp-in after the start (s). */
  fadeFrom: 0.90,
  rampIn: 3.5,
  /** Help (rival behind) and hindrance (rival ahead) caps per difficulty. */
  help: { easy: 0.044, normal: 0.085, hard: 0.115 } as Record<Difficulty, number>,
  hinder: { easy: 0.10, normal: 0.034, hard: 0.014 } as Record<Difficulty, number>,
  /** Level scaling of the caps: better rivals get more help and less hindrance. */
  helpLevel: { D: 0.55, C: 0.70, B: 0.85, A: 1, S: 1.15, X: 1.25 } satisfies Record<RivalLevel, number> as Record<RivalLevel, number>,
  hinderLevel: { D: 1.5, C: 1.3, B: 1.1, A: 1, S: 0.8, X: 0.6 } satisfies Record<RivalLevel, number> as Record<RivalLevel, number>,
  /** How the output spreads over top speed, engine and grip. */
  share: { top: 0.60, accel: 1.45, grip: 0.40 },
  /** Absolute limits of each multiplier. */
  limits: { top: [-0.06, 0.072], accel: [-0.18, 0.16], grip: [-0.05, 0.04] } as Record<'top' | 'accel' | 'grip', readonly [number, number]>,
  /** EASY: the player's quiet help when trailing (cap, gain, integral gain, threshold in s). */
  playerShare: { top: 0.42, accel: 1.35, grip: 0.45 },
  playerCap: 0.04,
  playerGain: 0.04,
  playerKi: 0.008,
  playerFrom: 0.5,
} as const;

export interface Perf { top: number; accel: number; grip: number }
export const NEUTRAL: Perf = { top: 1, accel: 1, grip: 1 };

export interface RubberBand {
  /** Rival output (−hinder .. +help) and its integral. */
  u: number;
  integral: number;
  /** Player output (EASY only, 0 .. playerCap) and its integral. */
  uPlayer: number;
  integralPlayer: number;
  /** Seconds since the duel started (ramp-in). */
  time: number;
  /** Last gap in seconds (rival ahead > 0), for the debug overlay. */
  tau: number;
}

export function createRubberBand(): RubberBand {
  return { u: 0, integral: 0, uPlayer: 0, integralPlayer: 0, time: 0, tau: 0 };
}

export interface BandInput {
  playerDistance: number;
  rivalDistance: number;
  /** km/h. */
  playerSpeed: number;
  rivalSpeed: number;
  /** Share of the duel distance covered (0..1). */
  progress: number;
  difficulty: Difficulty;
  level: RivalLevel;
  /** The rival just crashed (collision cooldown or respawn ghost): no help until it recovers. */
  rivalHurt: boolean;
  /** False in the cruise, the challenge and the countdown: the band waits for the duel. */
  active: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };
const toward = (value: number, target: number, step: number) => value + clamp(target - value, -step, step);

/** Multipliers for a band output: spread over top speed, engine and grip, inside the absolute limits. */
export function perfFor(u: number, share: Perf = RUBBER.share): Perf {
  const limit = (key: 'top' | 'accel' | 'grip') => 1 + clamp(share[key] * u, RUBBER.limits[key][0], RUBBER.limits[key][1]);
  return { top: limit('top'), accel: limit('accel'), grip: limit('grip') };
}

/** One step: updates the band and returns the rival's and the player's multipliers. */
export function stepRubberBand(band: RubberBand, input: BandInput, dt: number): { rival: Perf; player: Perf } {
  if (!input.active) {
    band.u = toward(band.u, 0, RUBBER.rate * dt * 4);
    band.uPlayer = toward(band.uPlayer, 0, RUBBER.rate * dt * 4);
    band.integral = band.integralPlayer = 0;
    band.time = 0;
    return { rival: perfFor(band.u), player: perfFor(band.uPlayer, RUBBER.playerShare) };
  }
  band.time += dt;
  const speed = Math.max(RUBBER.speedFloor, (input.playerSpeed + input.rivalSpeed) / 2 / 3.6);
  const tau = (input.rivalDistance - input.playerDistance) / speed;
  band.tau = tau;
  const gapRate = (input.rivalSpeed - input.playerSpeed) / 3.6 / speed;
  const projected = Math.max(0, Math.abs(tau) + Math.sign(tau) * gapRate * RUBBER.closingLookAhead);
  const error = Math.sign(tau) * Math.max(0, Math.min(projected, Math.abs(tau) * 1.35) - RUBBER.deadZone);
  const help = RUBBER.help[input.difficulty] * RUBBER.helpLevel[input.level];
  const hinder = RUBBER.hinder[input.difficulty] * RUBBER.hinderLevel[input.level];
  const fade = (1 - smoothstep(RUBBER.fadeFrom, 1, input.progress)) * smoothstep(0, RUBBER.rampIn, band.time);
  const leak = Math.exp(-dt / RUBBER.leak);
  // Anti-windup: the integral only grows while the output is not pinned against a cap in the same direction.
  const raw = -(RUBBER.kp * error + RUBBER.ki * band.integral);
  const saturated = (raw >= help && error < 0) || (raw <= -hinder && error > 0);
  const reset = input.rivalHurt || Math.abs(tau) <= RUBBER.deadZone || (band.integral * error < 0);
  band.integral = reset ? 0 : clamp(band.integral * leak + (saturated ? 0 : error * dt), -RUBBER.integralMax, RUBBER.integralMax);
  const engagement = smoothstep(RUBBER.deadZone, 1.25, Math.abs(tau));
  let target = clamp(-(RUBBER.kp * error + RUBBER.ki * band.integral), -hinder, help) * fade * engagement;
  if (input.rivalHurt) {
    target = Math.min(target, 0);
    band.u = Math.min(band.u, 0);
  }
  band.u = toward(band.u, target, RUBBER.rate * dt);

  // EASY: the player gets quiet help while trailing, never while ahead.
  if (input.difficulty === 'easy') {
    const trail = Math.max(0, tau - RUBBER.playerFrom);
    band.integralPlayer = trail > 0 ? clamp(band.integralPlayer * leak + trail * dt, 0, RUBBER.integralMax) : 0;
    const playerTarget = tau > RUBBER.playerFrom
      ? clamp(RUBBER.playerGain * trail + RUBBER.playerKi * band.integralPlayer, 0, RUBBER.playerCap) * fade
      : 0;
    band.uPlayer = toward(band.uPlayer, playerTarget, RUBBER.rate * dt);
  } else {
    band.integralPlayer = 0;
    band.uPlayer = toward(band.uPlayer, 0, RUBBER.rate * dt);
  }
  return { rival: perfFor(band.u), player: perfFor(band.uPlayer, RUBBER.playerShare) };
}
