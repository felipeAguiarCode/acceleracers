/**
 * Slipstream (R208): tucked in behind a car going the same way, the air it pushes aside carries you. The charge
 * builds in about half a second and fades a little slower; at full charge the car gains up to +6% top speed and
 * more engine (`DRAFT_GAIN` in game.ts). Works behind same-direction traffic and behind the other duel car, for the
 * player and the rival alike, in the TIME ATTACK too. Pure: no DOM, no physics.
 */
import type { GameState } from './game';
import type { TrafficCar } from './traffic';

export const SLIP = {
  /** Longest nose-to-tail gap that still drafts (m). */
  range: 30,
  /** Half-width of the wake (m), right behind the car and at the far end of the range. */
  halfNear: 1.0,
  halfFar: 1.6,
  /** Seconds to build a full charge, and to lose it. */
  charge: 0.5,
  decay: 0.8,
  /** Speeds (km/h) over which the wake comes in. */
  speedFrom: 90,
  speedFull: 130,
  /** Sliding too far sideways spoils the tow (rad of slip). */
  maxSlip: 0.3,
  /** Charge that counts as "drafting" for the SLIPSTREAM skill. */
  skill: 0.6,
} as const;

/** A car that can make a wake: its middle along the course, lateral, speed and direction. */
export interface WakeSource {
  distance: number;
  lateral: number;
  /** km/h, positive. */
  speed: number;
  length: number;
  /** 1 = the follower's way, −1 = oncoming (no wake for us). */
  direction: 1 | -1;
}

/** The follower's side of the sum. */
export interface Follower {
  distance: number;
  lateral: number;
  speed: number;
  slip: number;
  car: { length: number };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

/** How much wake one source gives this follower now, 0..1: aligned, close and fast is 1. */
export function draftStrength(follower: Follower, source: WakeSource): number {
  if (source.direction < 0) return 0;
  if (Math.abs(follower.slip) > SLIP.maxSlip) return 0;
  const gap = (source.distance - source.length / 2) - (follower.distance + follower.car.length / 2);
  if (gap <= 0.5 || gap > SLIP.range) return 0;
  const share = gap / SLIP.range;
  const half = SLIP.halfNear + (SLIP.halfFar - SLIP.halfNear) * share;
  const offset = Math.abs(source.lateral - follower.lateral);
  if (offset >= half) return 0;
  const align = 1 - (offset / half) ** 2;
  const close = 1 - 0.65 * share;
  const speed = smoothstep(SLIP.speedFrom, SLIP.speedFull, follower.speed) * (0.5 + 0.5 * Math.min(1, source.speed / Math.max(1, follower.speed)));
  return clamp(align * close * speed, 0, 1);
}

/** The strongest wake among traffic and the other duel car (if any). */
export function bestWake(follower: Follower, traffic: readonly TrafficCar[], others: readonly WakeSource[] = []): number {
  let best = 0;
  for (const car of traffic) {
    // Cheap rejection first: only cars just ahead can tow.
    const delta = car.distance - follower.distance;
    if (delta < 0 || delta > SLIP.range + 8) continue;
    // A wreck tumbling or sliding to a stop (R338) makes no wake to tuck into.
    if (car.wreck?.mode === 'wreck') continue;
    best = Math.max(best, draftStrength(follower, car));
  }
  for (const other of others) best = Math.max(best, draftStrength(follower, other));
  return best;
}

/** A duel car as a wake source. */
export function wakeOf(state: GameState): WakeSource {
  return { distance: state.distance, lateral: state.lateral, speed: state.speed, length: state.car.length, direction: 1 };
}

/** Charge toward the wake's strength: up in `SLIP.charge` seconds, down in `SLIP.decay`. */
export function stepDraft(state: GameState, target: number, dt: number): void {
  const goal = clamp(target, 0, 1);
  const current = state.draft ?? 0;
  state.draft = goal > current ? Math.min(goal, current + dt / SLIP.charge) : Math.max(goal, current - dt / SLIP.decay);
}
