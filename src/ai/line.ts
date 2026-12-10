/**
 * The rival's line and speed (R209), pure: where it wants to be across the road and how fast it can go.
 *
 * - Racing line: out before a bend, in at the apex, out again on the exit (the classic out-in-out), inside the
 *   road with room to spare.
 * - Corner speed: the grip (or drift) budget of the car on the bend's radius.
 * - Speed plan: the most it can carry now and still brake down for every bend in sight.
 */
import { ROAD_HALF_WIDTH, type Track } from '../track';

/** Braking of the cars at full pedal (85 km/h per s in integrateSpeed), m/s². */
export const BRAKE_DECEL = 85 / 3.6;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

/** Mean curvature over [from, to] metres ahead of `s` (5 m samples). */
export function meanCurvature(track: Track, s: number, from: number, to: number): number {
  let sum = 0;
  let count = 0;
  for (let d = s + from; d <= s + to; d += 5) { sum += track.curvature(clamp(d, track.start, track.end)); count++; }
  return count ? sum / count : 0;
}

/**
 * Target lateral (right-positive, m) of the racing line at `s`: inside of the bend at hand, outside of the one
 * coming (so the car swings out before turning in). `margin` keeps it off the rails.
 */
export function racingLine(track: Track, s: number, margin = 1.6, attack = 0): number {
  const width = ROAD_HALF_WIDTH - margin;
  const near = meanCurvature(track, s, 10, 40);
  const far = meanCurvature(track, s, 60, 120);
  const g = (k: number) => smoothstep(1 / 2000, 1 / 250, Math.abs(k));
  const inside = Math.sign(near) * g(near);
  const entry = Math.sign(far) * g(far);
  // In recovery, use more of the inside once committed and unwind to the outside on exit.
  const behind = attack > 0 ? meanCurvature(track, s, -65, -15) : 0;
  const exit = Math.sign(behind) * g(behind) * (1 - g(near));
  const setup = 0.7 * (1 - attack * g(near));
  return clamp(width * (inside - setup * entry - attack * 0.6 * exit), -width, width);
}

/** Highest speed (m/s) through a bend of curvature κ with a lateral budget (m/s²) and a margin. */
export function cornerSpeed(curvature: number, lateralBudget: number, margin: number): number {
  const k = Math.abs(curvature);
  if (k < 1e-5) return Infinity;
  return Math.sqrt(0.95 * lateralBudget * margin / k);
}

export interface SpeedPlan {
  /** Speed (m/s) it may carry now. */
  target: number;
  /** Where the binding bend is (m ahead) and its own speed. */
  at: number;
  corner: number;
}

/**
 * The most it can carry now: for every bend in the look-ahead, its corner speed plus what the brakes can shed
 * before it (after the reaction time), the lowest of them.
 */
export function planSpeed(track: Track, s: number, speed: number, options: {
  budget: (curvature: number, distance: number) => number; margin: number; brakeMargin: number; reaction: number; lookAhead?: number;
}): SpeedPlan {
  const look = options.lookAhead ?? clamp(speed * speed / (2 * BRAKE_DECEL * options.brakeMargin) + speed * 2, 60, 420);
  let target = Infinity;
  let at = 0;
  let corner = Infinity;
  const decel = 2 * BRAKE_DECEL * options.brakeMargin;
  for (let ahead = 0; ahead <= look; ahead += 5) {
    const d = clamp(s + ahead, track.start, track.end);
    const k = track.curvature(d);
    const vc = cornerSpeed(k, options.budget(k, d), options.margin);
    if (!Number.isFinite(vc)) continue;
    const room = Math.max(0, ahead - speed * options.reaction);
    const allowed = Math.sqrt(vc * vc + decel * room);
    if (allowed < target) { target = allowed; at = ahead; corner = vc; }
  }
  return { target, at, corner };
}
