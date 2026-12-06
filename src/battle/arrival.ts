/**
 * Before the start lights of a duel (R212): the rival's arrival, in the spirit of the street-racing games where the
 * rival pulls up next to you at the line. The player's car waits at the start line; the rival comes up from behind
 * flat out, brakes hard in a smoking slide that swings it into its own grid slot, stops level with the player,
 * flashes its headlights and blips the throttle while its license card shows. Then the start lights and the
 * ProStreet-style launch (the same as the TIME ATTACK's), where the rival gets its own start by its level.
 *
 * Pure: the timeline and the poses only. main.ts plays it (the renderer's 'arrival' view, the sounds, the card).
 */
import { LAUNCH } from '../game';
import { byRating, type RivalLevel, type RivalProfile } from './rivals';

export const ARRIVAL = {
  /** km/h on the approach, seconds flat out, then seconds braking to a stop at the line. */
  speed: 165,
  cruise: 1.1,
  brake: 2.3,
  /** Peak slide angle (rad) in the braking, how far (m) inside its slot the rival comes up and swings past it. */
  slide: 0.58,
  inside: 0.8,
  swing: 0.45,
  /** After the stop: the headlight flash, two throttle blips (s from the start), the license card. */
  flashAt: 3.65,
  blips: [4.15, 4.8] as const,
  cardAt: 3.55,
  /** The whole scene (s) and when the player may skip it. */
  length: 6.6,
  skipAfter: 0.8,
  /** Camera: the head-on approach until this long into the braking, then the tracking shot alongside its slide,
   * then the close shot of the rival this long before the stop (s). */
  slideCut: 0.12,
  cutBefore: 0.45,
} as const;

/** Seconds from the start of the scene to the stop at the line. */
export const ARRIVAL_STOP = ARRIVAL.cruise + ARRIVAL.brake;
/** Metres behind the line where the rival shows up (flat out, then a steady stop at the line). */
export const ARRIVAL_FROM = (ARRIVAL.speed / 3.6) * (ARRIVAL.cruise + ARRIVAL.brake / 2);

export type ArrivalShot = 'approach' | 'slide' | 'stop';

export interface ArrivalPose {
  distance: number;
  lateral: number;
  /** km/h */
  speed: number;
  /** Body angle to the road (rad, + nose right) and the slide the effects read. */
  yawOffset: number;
  slip: number;
  drifting: boolean;
  steering: number;
  brake: number;
  throttle: number;
  /** Revs as a share of the redline (0: idle). */
  revs: number;
  shot: ArrivalShot;
  stopped: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smooth = (value: number) => { const k = clamp(value, 0, 1); return k * k * (3 - 2 * k); };

/** Where the rival is `time` s into the scene, arriving at `line` in the slot at `lane` (`side`: +1 right of the player). */
export function arrivalPose(time: number, line: number, lane: number, side: 1 | -1): ArrivalPose {
  const v0 = ARRIVAL.speed / 3.6;
  const t = clamp(time, 0, ARRIVAL.length);
  const braking = t > ARRIVAL.cruise;
  const u = clamp((t - ARRIVAL.cruise) / ARRIVAL.brake, 0, 1);
  const stopped = t >= ARRIVAL_STOP;
  // Flat out, then a steady stop: speed falls linearly to zero at the line.
  const cruised = v0 * Math.min(t, ARRIVAL.cruise);
  const brakeDistance = v0 * ARRIVAL.brake / 2;
  const distance = line - ARRIVAL_FROM + cruised + brakeDistance * (1 - (1 - u) * (1 - u));
  const speed = braking ? v0 * (1 - u) * 3.6 : ARRIVAL.speed;
  // Comes up a little inside its slot, swings out past it in the slide and settles into it.
  const s = smooth(u);
  const lateral = lane + side * (-ARRIVAL.inside * (1 - s) + ARRIVAL.swing * Math.sin(Math.PI * s) * (1 - 0.6 * s));
  // The slide: the nose swings toward the slot, then a small counter-swing before it settles at the stop.
  const yawOffset = braking ? side * ARRIVAL.slide * (Math.sin(Math.PI * Math.min(1, u * 1.15)) - 0.22 * Math.sin(Math.PI * clamp((u - 0.7) / 0.3, 0, 1))) : 0;
  const drifting = braking && !stopped && Math.abs(yawOffset) > 0.1 && speed > 20;
  // Revs: near the top flat out; blips on the two downshifts; idle at the stop with two angry blips after it.
  let revs = braking ? 0.82 - 0.6 * u : 0.86;
  for (const at of [0.22, 0.48]) revs += 0.22 * Math.max(0, 1 - Math.abs(u - at) / 0.06);
  let throttle = braking ? 0 : 1;
  if (stopped) {
    revs = 0; // idle (main.ts never shows less than the idle)
    throttle = 0;
    for (const at of ARRIVAL.blips) {
      const k = Math.max(0, 1 - Math.abs(t - at - 0.12) / 0.16);
      revs = Math.max(revs, 0.78 * k);
      throttle = Math.max(throttle, k > 0 ? 1 : 0);
    }
  }
  return {
    distance, lateral, speed, yawOffset, slip: yawOffset, drifting, steering: braking && !stopped ? -side * 0.6 * Math.sin(Math.PI * u) : 0,
    brake: braking && !stopped ? 1 : 0, throttle, revs: clamp(revs, 0, 1),
    shot: t < ARRIVAL.cruise + ARRIVAL.slideCut ? 'approach' : t < ARRIVAL_STOP - ARRIVAL.cutBefore ? 'slide' : 'stop', stopped,
  };
}

/** How sure a rival's launch is (R212): spread (share of the redline) of its revs at the green, by level. */
export const LAUNCH_SPREAD: Record<RivalLevel, number> = { D: 0.11, C: 0.09, B: 0.07, A: 0.05, S: 0.036, X: 0.03 };
/** A rival's own spread (R218): read at its rating; a starter (style 'launch') is far surer. */
export function launchSpread(rival: Pick<RivalProfile, 'rating' | 'style'>): number {
  return byRating(LAUNCH_SPREAD, rival.rating) * (rival.style === 'launch' ? 0.55 : 1);
}

/**
 * The revs (share of the redline) the rival holds for the green: aimed at the middle of the PERFECT slot, off by
 * a normal error of its level's spread (two uniform numbers in, Box–Muller). C rivals nail it about one start in
 * five, S rivals about one in two.
 */
export function rivalLaunchShare(spread: RivalLevel | number, u1: number, u2: number): number {
  const aim = (LAUNCH.perfect[0] + LAUNCH.perfect[1]) / 2;
  const normal = Math.sqrt(-2 * Math.log(Math.max(1e-6, u1))) * Math.cos(2 * Math.PI * u2);
  return clamp(aim + normal * (typeof spread === 'number' ? spread : LAUNCH_SPREAD[spread]), 0.3, 0.99);
}

/**
 * The rival's pedal at the start lights: angry blips under the red, then from the yellow the steady pedal that
 * holds its chosen revs (revInPlace climbs to idle + pedal · (1.04 · redline − idle)).
 */
export function rivalLaunchPedal(time: number, yellowAt: number, share: number, redline: number): number {
  if (time < yellowAt) return 0.3 + 0.62 * Math.max(0, Math.sin(2 * Math.PI * 1.55 * time));
  return clamp((share * redline - LAUNCH.idle) / (redline * 1.04 - LAUNCH.idle), 0, 1);
}

/**
 * The VS screen's roll-in (R220): both cars come up together from behind the camera, side by side, braking evenly
 * to a stop at their grid slots, as the VS is drawn. `back`: metres behind its slot each car starts (the rival a
 * little further back so they arrive level, not in step); `seconds`: until they stop.
 */
export const VERSUS_ROLL = { seconds: 2.1, back: 14, rivalBack: 15 } as const;

export interface RollPose {
  /** Metres still to go to the slot (0 once stopped). */
  behind: number;
  /** km/h. */
  speed: number;
  /** Brake pedal: on through the roll, off once stopped. */
  brake: number;
  stopped: boolean;
}

/** Constant deceleration from `back` metres out to a stop at the slot in VERSUS_ROLL.seconds. */
export function versusRoll(time: number, back: number = VERSUS_ROLL.back): RollPose {
  const u = Math.max(0, Math.min(1, time / VERSUS_ROLL.seconds));
  const left = 1 - u;
  return {
    behind: back * left * left,
    speed: ((2 * back * left) / VERSUS_ROLL.seconds) * 3.6,
    brake: u < 1 ? 0.75 : 0,
    stopped: u >= 1,
  };
}
