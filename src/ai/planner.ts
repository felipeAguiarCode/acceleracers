/**
 * Where across the road the rival goes (R209), pure: a cost over a handful of candidate laterals (the lanes, the
 * gaps between them, the racing line and where it is now), against the cars it will reach inside its horizon.
 *
 * - Each car it will reach costs more the sooner it gets there, if the candidate (or the sweep toward it) would
 *   overlap it with the rival's clearance; oncoming cars close at both speeds.
 * - Staying near the racing line is cheap, changing the plan has a hysteresis, and the caller can add its own
 *   bias (defending the line, lining up a slipstream, keeping to its side while cruising).
 * - With a narrow gap only (two cars side by side), the candidate can be taken on two wheels: narrower, at a cost.
 * The result also says how fast it may close on whatever stays in its way (to follow when every path is shut).
 */
import { BRAKE_DECEL } from './line';

/** Half widths (m) of a car on four wheels, on two wheels (src/twoWheel.ts width 0.7) and of the traffic. */
export const CAR_HALF = 0.98;
export const LEAN_HALF = CAR_HALF * 0.7;

/** Something on the road: a traffic car or the other duel car. `speed` is m/s along the course (oncoming < 0). */
export interface Obstacle {
  distance: number;
  lateral: number;
  lateralSpeed?: number;
  speed: number;
  halfLength: number;
  halfWidth: number;
  fixed?: boolean;
  /** The other duel car (the caller may bias around it). */
  player?: boolean;
}

export interface PlanInput {
  distance: number;
  lateral: number;
  /** m/s. */
  speed: number;
  /**
   * Speed it wants to run (m/s): traffic is judged at this pace, so a slow car ahead keeps costing (and keeps the
   * speed capped) even once it has slowed down behind it.
   */
  desired?: number;
  halfLength: number;
  /** The racing line now (m). */
  line: number;
  /** The lateral it is heading for (hysteresis). */
  current: number;
  obstacles: readonly Obstacle[];
  /** Seconds ahead it plans around, and the room it leaves (m). */
  horizon: number;
  clearance: number;
  /** How fast it can move across the road (m/s); sliding sideways it is slow. Default from the speed. */
  lateralRate?: number;
  /** Its own half width now (m): wider than the car while it slides sideways. Default CAR_HALF. */
  half?: number;
  /** Farthest the car's centre may go from the middle (m). */
  roadHalf: number;
  candidates: readonly number[];
  /** Two wheels allowed now (fast enough, not drifting). */
  canLean: boolean;
  /** Share of full braking it counts on when following. */
  brakeMargin: number;
  /** Extra cost per candidate (defence, slipstream, cruising side). */
  bias?: (lateral: number) => number;
  hysteresis?: number;
  /** An early block may occupy the pursuer's future line. Cars already alongside still count as obstacles. */
  defending?: boolean;
}

export interface LaneChoice {
  lateral: number;
  cost: number;
  /** Take it on two wheels. */
  lean: boolean;
  /** Highest speed (m/s) that still stops short of what stays in its path (Infinity: nothing). */
  follow: number;
  /** Seconds to the first car in its path that still overlaps (Infinity: none). */
  ttc: number;
  /** Traffic part of the chosen cost: how risky even the best option is (0 = clear road). */
  risk: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

/**
 * Where across the road it is `t` seconds into a move toward `target`: after the wheel's lag it slides over at
 * the rate its speed allows (the path angle the steering asks for at most), so two lanes take twice as long.
 */
export function sweptLateral(input: { lateral: number; speed: number; lateralRate?: number }, target: number, t: number): number {
  const rate = input.lateralRate ?? clamp(3 + 0.08 * input.speed, 3, 9);
  const delta = target - input.lateral;
  return input.lateral + Math.sign(delta) * Math.min(Math.abs(delta), rate * Math.max(0, t - 0.15));
}

/**
 * When it meets an obstacle (s) and the gap along the road (m); null if it never does inside `horizon`. Ahead it
 * closes at `speed`; a car behind closes on it at that car's speed minus `actual` (its real speed: the traffic
 * never brakes, so slowing in front of a faster car is how a rear-end happens).
 */
export function reachTime(input: { distance: number; speed: number; halfLength: number; actual?: number }, obstacle: Obstacle, horizon: number): { t: number; gap: number } | null {
  const rel = obstacle.distance - input.distance;
  const gap = Math.abs(rel) - input.halfLength - obstacle.halfLength;
  if (gap <= 0) return { t: 0, gap: 0 };
  if (rel < 0) {
    const catching = obstacle.speed - (input.actual ?? input.speed);
    if (catching <= 0.5) return null;
    const t = gap / catching;
    return t <= horizon ? { t, gap } : null;
  }
  const closing = input.speed - obstacle.speed;
  if (closing <= 0.1) return null;
  const t = gap / closing;
  return t <= horizon ? { t, gap } : null;
}

/** How much a car at `lateral` (half width `half`) overlaps the obstacle with `clearance`: 0 clear .. 1 hit. */
export function overlap(lateral: number, half: number, obstacle: Obstacle, clearance: number, time = 0): number {
  const need = half + obstacle.halfWidth + clearance;
  const predicted = obstacle.lateral + clamp((obstacle.lateralSpeed ?? 0) * time, -3.5, 3.5);
  return smoothstep(-0.3, 0, need - Math.abs(lateral - predicted));
}

/** Lateral swept between `from` and `to` comes within `need` of `at`. */
function sweeps(from: number, to: number, at: number, need: number): boolean {
  const lo = Math.min(from, to) - need;
  const hi = Math.max(from, to) + need;
  return at > lo && at < hi;
}

/** The pace traffic is judged at: the speed it wants, never less than the speed it has. */
const atPace = (input: PlanInput) => ({ distance: input.distance, speed: Math.max(input.speed, input.desired ?? 0), halfLength: input.halfLength, actual: input.speed });

/**
 * Traffic cost of a candidate for a given half width. `minReach`: a car met sooner than this that still overlaps
 * makes the candidate impossible (a squeeze on two wheels needs time to line up).
 */
function trafficCost(input: PlanInput, target: number, half: number, clearance: number, minReach = 0): number {
  let cost = 0;
  const pace = atPace(input);
  const real = { distance: input.distance, speed: input.speed, halfLength: input.halfLength, actual: input.speed };
  for (const obstacle of input.obstacles) {
    // Two clocks: at its real speed (where it will be when it gets there: the crossing), and at the pace it wants
    // (a slow car in the lane it heads for keeps it from running there).
    const now = reachTime(real, obstacle, input.horizon);
    const later = reachTime(pace, obstacle, input.horizon);
    if (!now && !later) continue;
    const weight = obstacle.speed < 0 ? 18 : 12;
    if (now && now.t < 0.05) {
      // Alongside: it may not sweep across it.
      if (sweeps(input.lateral, target, obstacle.lateral, half + obstacle.halfWidth + clearance * 0.5)) cost += weight * 1.3;
      continue;
    }
    if (input.defending && obstacle.player && obstacle.distance < input.distance && (!now || now.t > 0.65)) continue;
    if (now && now.t < minReach && overlap(sweptLateral(input, target, now.t), half, obstacle, 0, now.t) > 0.5) return 100;
    let hit = 0;
    if (now) hit = Math.max(hit, (1 - now.t / input.horizon) * overlap(sweptLateral(input, target, now.t), half, obstacle, clearance, now.t));
    if (later) hit = Math.max(hit, (1 - later.t / input.horizon) * overlap(sweptLateral(input, target, later.t), half, obstacle, clearance, later.t));
    cost += weight * hit;
  }
  return cost;
}

/** Speed cap and time to the first car still in the way at `target`. */
export function pathLimit(input: PlanInput, target: number, half: number): { follow: number; ttc: number } {
  let follow = Infinity;
  let ttc = Infinity;
  const decel = BRAKE_DECEL * input.brakeMargin * 0.8;
  const pace = atPace(input);
  const real = { distance: input.distance, speed: input.speed, halfLength: input.halfLength, actual: input.speed };
  for (const obstacle of input.obstacles) {
    if (obstacle.distance < input.distance) continue; // a car behind is dodged, not braked for
    const now = reachTime(real, obstacle, input.horizon + 1);
    const later = reachTime(pace, obstacle, input.horizon + 1);
    const blocks = (r: { t: number } | null) => !!r && overlap(sweptLateral(input, target, r.t), half, obstacle, 0.1, r.t) >= 0.5;
    const reach = blocks(now) ? now : blocks(later) ? later : null;
    if (!reach) continue;
    ttc = Math.min(ttc, reach.t);
    const safe = 5 + 0.25 * Math.max(0, obstacle.speed);
    const room = Math.max(0, reach.gap - safe);
    // Oncoming: the gap closes at both speeds, so stop well before.
    const cap = obstacle.speed >= 0 ? Math.sqrt(obstacle.speed * obstacle.speed + 2 * decel * room) : Math.sqrt(2 * decel * room) * 0.5;
    follow = Math.min(follow, cap);
  }
  return { follow, ttc };
}

/** Every candidate's cost (debug). */
export function scoreCandidates(input: PlanInput): { lateral: number; base: number; traffic: number; lean: number }[] {
  return input.candidates.map(raw => {
    const lateral = clamp(raw, -input.roadHalf, input.roadHalf);
    const base = 0.4 * Math.abs(lateral - input.line) + 0.1 * Math.abs(lateral - input.lateral) + (input.bias?.(lateral) ?? 0);
    return { lateral, base, traffic: trafficCost(input, lateral, input.half ?? CAR_HALF, input.clearance), lean: trafficCost(input, lateral, LEAN_HALF, 0.1) };
  });
}

/**
 * Pick the lateral to drive at. The plan it already follows is kept unless another is clearly better (by the
 * hysteresis, or a quarter of its cost when every option is costly), so it commits to a move instead of
 * dithering between gaps.
 */
export function chooseLane(input: PlanInput): LaneChoice {
  const hysteresis = input.hysteresis ?? 0.8;
  const movingTraffic = input.obstacles.some(obstacle => !obstacle.fixed && !obstacle.player);
  let best: LaneChoice | null = null;
  let kept: LaneChoice | null = null;
  const seen = new Set<number>();
  for (const raw of input.candidates) {
    const lateral = clamp(raw, -input.roadHalf, input.roadHalf);
    const key = Math.round(lateral * 10);
    if (seen.has(key)) continue;
    seen.add(key);
    const base = 0.4 * Math.abs(lateral - input.line) + 0.1 * Math.abs(lateral - input.lateral) + (input.bias?.(lateral) ?? 0);
    const traffic = trafficCost(input, lateral, input.half ?? CAR_HALF, input.clearance);
    let choice: LaneChoice = { lateral, cost: base + traffic, lean: false, follow: Infinity, ttc: Infinity, risk: traffic };
    if (input.canLean && traffic > 2) {
      const leanTraffic = trafficCost(input, lateral, LEAN_HALF, 0.08, 0.70);
      if (2.4 + leanTraffic < traffic - 1.0) choice = { lateral, cost: base + 2.4 + leanTraffic, lean: true, follow: Infinity, ttc: Infinity, risk: leanTraffic };
    }
    if (movingTraffic) {
      const limit = pathLimit(input, lateral, choice.lean ? LEAN_HALF : input.half ?? CAR_HALF);
      const delay = Math.max(0, Math.max(input.speed, Math.min(input.desired ?? input.speed, input.speed + 12)) - limit.follow);
      choice = { ...choice, ...limit, cost: choice.cost + Math.min(8, delay * 0.46) };
    }
    if (!best || choice.cost < best.cost) best = choice;
    if (Math.abs(lateral - input.current) <= 0.5 && (!kept || choice.cost < kept.cost)) kept = choice;
  }
  let chosen = best ?? { lateral: clamp(input.current, -input.roadHalf, input.roadHalf), cost: 0, lean: false, follow: Infinity, ttc: Infinity, risk: 0 };
  if (kept && kept !== chosen && chosen.cost > kept.cost - Math.max(hysteresis, 0.25 * kept.cost)) chosen = kept;
  return movingTraffic ? chosen : { ...chosen, ...pathLimit(input, chosen.lateral, chosen.lean ? LEAN_HALF : input.half ?? CAR_HALF) };
}

/** Half width (m) of a car turned `yaw` (rad) to the road: a sliding car takes much more of the road. */
export function slideHalf(yaw: number, halfLength = 2.2): number {
  const a = Math.min(Math.abs(yaw), Math.PI / 2);
  return Math.max(CAR_HALF, halfLength * Math.sin(a) + CAR_HALF * Math.cos(a));
}

/** Candidate laterals: the lanes, the gaps between them, the racing line and the lateral it already heads for. */
export function candidates(lanes: readonly number[], line: number, current: number): number[] {
  const list = [...lanes, line, current];
  for (let i = 0; i + 1 < lanes.length; i++) list.push((lanes[i] + lanes[i + 1]) / 2);
  return list;
}
