/**
 * Duel rules (R204), pure: who is ahead, the SP drain of the car behind, what hits cost, and how a duel ends.
 *
 * - OUTRUN (called SP battle until R302): the car behind loses SP, faster the bigger the gap (none while it keeps close). Walls, traffic and
 *   causing a car-to-car hit cost SP; nothing gives it back. SP at zero loses; when the distance runs out the
 *   bigger SP share wins (a tie goes to the car ahead).
 * - POINT-TO-POINT: first across the finish (the crossing is interpolated inside the step); a lead of over 1 km
 *   settles it early (LEFT BEHIND).
 * Car 0 is the player, car 1 the rival.
 */
import type { GameEvent } from '../game';

export type BattleRule = 'sp' | 'race' | 'laps';
export type BattleReason = 'sp-zero' | 'distance' | 'goal' | 'left-behind';

export const BATTLE = {
  /**
   * No drain this close (m). R249: as in the Tokyo Xtreme Racer games, a car that keeps on the leader's bumper loses
   * (almost) nothing; it takes a real gap to bleed the gauge, and only a big one ends the duel quickly.
   */
  deadZone: 20,
  /**
   * Drain of the car behind: base + extra·((gap − deadZone)/(span − deadZone))^power SP/s, the gap capped at `span`.
   * 100 SP last about 3.5 min at 40 m, 1 min 45 s at 100 m, 40 s at 200 m, 14 s at 400 m and 10 s at 500 m or more
   * (before R249: 43 s at 50 m, 23 s at 100 m, 8 s at 250 m).
   */
  drainBase: 0.4,
  drainExtra: 9.6,
  drainSpan: 500,
  drainPower: 1.6,
  /** Hit costs: base + per-severity. */
  wall: [4, 10] as const,
  traffic: [6, 14] as const,
  car: [5, 15] as const,
  /** Guard-rail scraping, SP per second. */
  scrape: 1.5,
  respawn: 12,
  /** Share of SP under which the bar pulses red. */
  low: 0.25,
  /** Share of the distance left that is the final stretch. */
  finalStretch: 0.15,
  /** RACE: a lead this long ends the race (m). */
  leftBehind: 1000,
  /** RACE: the tug-of-war bar is full at this lead (m). */
  tugSpan: 150,
} as const;

export interface BattleSetup {
  rule: BattleRule;
  /** Distance of the duel (m), from `start`. */
  length: number;
  /** Where the duel starts along the course (m). */
  start: number;
  /** SP each car starts with. */
  spMax: [number, number];
}

export interface BattleOutcome { winner: 0 | 1; reason: BattleReason }

export type BattleEvent =
  | { type: 'sp-hit'; car: 0 | 1; amount: number; cause: 'wall' | 'traffic' | 'car' | 'respawn' }
  | { type: 'lead-change'; leader: 0 | 1 }
  | { type: 'sp-low'; car: 0 | 1 }
  | { type: 'final-stretch' }
  | { type: 'outcome'; winner: 0 | 1; reason: BattleReason };

export interface BattleState {
  rule: BattleRule;
  start: number;
  finish: number;
  length: number;
  sp: [number, number];
  spMax: [number, number];
  /** Rival distance − player distance (m): positive when the rival is ahead. */
  gap: number;
  leader: 0 | 1;
  elapsed: number;
  /** Distance left for the car ahead (m). */
  remain: number;
  /** Longest lead each car held (m). */
  maxLead: [number, number];
  /** Hits that cost SP (walls, traffic, contacts caused). */
  hits: [number, number];
  contacts: number;
  finalStretch: boolean;
  lowWarned: [boolean, boolean];
  previous: [number, number];
  outcome: BattleOutcome | null;
}

/** What the rules need of each car this step. */
export interface BattleCar { distance: number; scraping: boolean }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0: number, edge1: number, value: number) => { const t = clamp((value - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

export function createBattle(setup: BattleSetup): BattleState {
  return {
    rule: setup.rule, start: setup.start, finish: setup.start + setup.length, length: setup.length,
    sp: [...setup.spMax] as [number, number], spMax: [...setup.spMax] as [number, number],
    gap: 0, leader: 0, elapsed: 0, remain: setup.length, maxLead: [0, 0], hits: [0, 0], contacts: 0,
    finalStretch: false, lowWarned: [false, false], previous: [setup.start, setup.start], outcome: null,
  };
}

/** SP per second lost by the car behind at this gap (m). */
export function spDrain(gap: number): number {
  const g = Math.abs(gap);
  if (g < BATTLE.deadZone) return 0;
  const reach = (Math.min(g, BATTLE.drainSpan) - BATTLE.deadZone) / (BATTLE.drainSpan - BATTLE.deadZone);
  return BATTLE.drainBase + BATTLE.drainExtra * reach ** BATTLE.drainPower;
}

/** SP a hit costs. `blame` only matters for car-to-car contact: the car that was hit pays nothing. */
export function hitCost(kind: 'wall' | 'traffic' | 'car', severity: number, blame = 1): number {
  const [base, per] = BATTLE[kind];
  const cost = base + per * clamp(severity, 0, 1.6);
  return kind === 'car' ? cost * smoothstep(0.3, 0.7, blame) : cost;
}

/** Share of SP left (0..1). */
export const spShare = (battle: BattleState, car: 0 | 1) => battle.spMax[car] > 0 ? battle.sp[car] / battle.spMax[car] : 0;

/** RACE: the tug-of-war, −1 (rival far ahead) .. +1 (player far ahead). */
export const tugOfWar = (battle: BattleState) => clamp(-battle.gap / BATTLE.tugSpan, -1, 1);

/**
 * The outcome as the result screen must show it (R257): an SP ZERO always goes to the car that still has SP, so a
 * player whose SP ran out (a crash, the drain, a respawn) can never be shown the win, whatever path set it.
 */
export function settleOutcome(battle: BattleState): BattleOutcome {
  const outcome = battle.outcome ?? { winner: battle.leader, reason: 'distance' as BattleReason };
  if (outcome.reason !== 'sp-zero') return outcome;
  const [player, rival] = battle.sp;
  if (player <= 0 && rival > 0) return { winner: 1, reason: 'sp-zero' };
  if (rival <= 0 && player > 0) return { winner: 0, reason: 'sp-zero' };
  return outcome;
}

/** Clamp a duel length to the course: it must end before the road does. */
export function battleLength(requested: number, start: number, courseEnd: number): number {
  return Math.max(500, Math.min(requested, courseEnd - 10 - start));
}

/** One fixed step of the rules, after both cars moved. `events` are each car's game events this step. */
export function stepBattle(battle: BattleState, cars: [BattleCar, BattleCar], events: [GameEvent[], GameEvent[]], dt: number): BattleEvent[] {
  const out: BattleEvent[] = [];
  if (battle.outcome) return out;
  battle.elapsed += dt;
  const [player, rival] = cars;
  battle.gap = rival.distance - player.distance;
  const leader: 0 | 1 = battle.gap > 0 ? 1 : 0;
  if (leader !== battle.leader && Math.abs(battle.gap) > 0.5) {
    battle.leader = leader;
    out.push({ type: 'lead-change', leader });
  }
  const lead = Math.abs(battle.gap);
  battle.maxLead[battle.leader] = Math.max(battle.maxLead[battle.leader], lead);
  const ahead = Math.max(player.distance, rival.distance);
  battle.remain = Math.max(0, battle.finish - ahead);
  if (!battle.finalStretch && battle.remain <= battle.length * BATTLE.finalStretch) {
    battle.finalStretch = true;
    out.push({ type: 'final-stretch' });
  }

  // Car-to-car contacts (both cars get the event; count it once).
  for (const event of events[0]) if (event.type === 'collision' && event.kind === 'car') battle.contacts += 1;

  if (battle.rule === 'sp') {
    const before: [number, number] = [battle.sp[0], battle.sp[1]];
    const lose = (car: 0 | 1, amount: number) => { battle.sp[car] = Math.max(0, battle.sp[car] - amount); };
    // The car behind bleeds SP.
    lose(battle.leader === 0 ? 1 : 0, spDrain(battle.gap) * dt);
    for (const car of [0, 1] as const) {
      if (cars[car].scraping) lose(car, BATTLE.scrape * dt);
      for (const event of events[car]) {
        let amount = 0;
        let cause: 'wall' | 'traffic' | 'car' | 'respawn' | null = null;
        if (event.type === 'collision' && event.kind) {
          amount = hitCost(event.kind, event.severity ?? 1, event.blame ?? 1);
          cause = event.kind;
        } else if (event.type === 'respawn') {
          amount = BATTLE.respawn;
          cause = 'respawn';
        }
        if (cause && amount > 0.05) {
          lose(car, amount);
          battle.hits[car] += 1;
          out.push({ type: 'sp-hit', car, amount: Math.round(amount), cause });
        }
      }
      if (!battle.lowWarned[car] && spShare(battle, car) <= BATTLE.low) {
        battle.lowWarned[car] = true;
        out.push({ type: 'sp-low', car });
      }
    }
    const zero = battle.sp.map(sp => sp <= 0);
    if (zero[0] || zero[1]) {
      // Both out in the same step: whoever had more going in wins.
      const winner: 0 | 1 = zero[0] && zero[1] ? (before[0] / battle.spMax[0] >= before[1] / battle.spMax[1] ? 0 : 1) : zero[0] ? 1 : 0;
      battle.outcome = { winner, reason: 'sp-zero' };
    } else if (battle.remain <= 0) {
      const share0 = spShare(battle, 0);
      const share1 = spShare(battle, 1);
      const winner: 0 | 1 = Math.abs(share0 - share1) < 1e-6 ? battle.leader : share0 > share1 ? 0 : 1;
      battle.outcome = { winner, reason: 'distance' };
    }
  } else {
    // RACE: first across the line, the crossing interpolated inside the step.
    const crossing = (car: 0 | 1) => {
      const from = battle.previous[car];
      const to = cars[car].distance;
      if (to < battle.finish || from >= battle.finish) return Infinity;
      return to > from ? (battle.finish - from) / (to - from) : 0;
    };
    const t0 = crossing(0);
    const t1 = crossing(1);
    if (t0 !== Infinity || t1 !== Infinity) battle.outcome = { winner: t0 <= t1 ? 0 : 1, reason: 'goal' };
    else if (battle.rule === 'race' && lead > BATTLE.leftBehind) battle.outcome = { winner: battle.leader, reason: 'left-behind' };
  }
  battle.previous = [player.distance, rival.distance];
  if (battle.outcome) out.push({ type: 'outcome', ...battle.outcome });
  return out;
}
