import { ALL_RIVALS, type RivalProfile } from './rivals';

export const PACK_COLORS = ['#ff6b88', '#5de2a7', '#ffd36b'] as const;
export const PACK_INTRO_SECONDS = 4.5;

/** The selected driver takes the first slot. Draw the rest without replacement. */
export function drawPack(selected: RivalProfile, random: () => number = Math.random): [RivalProfile, RivalProfile, RivalProfile] {
  const pool = ALL_RIVALS.filter(rival => rival.id !== selected.id);
  const pick = () => pool.splice(Math.floor(random() * pool.length), 1)[0];
  return [selected, pick(), pick()];
}

export interface PackRace {
  readonly finish: number;
  previous: number[];
  finishedAt: (number | null)[];
  order: number[];
  elapsed: number;
  place: number | null;
}

export function createPackRace(finish: number, positions: readonly number[]): PackRace {
  return { finish, previous: [...positions], finishedAt: positions.map(() => null), order: positions.map((_, i) => i), elapsed: 0, place: null };
}

/** Score crossings within the fixed physics step. A rival crossing never stops the player's clock. */
export function stepPackRace(race: PackRace, positions: readonly number[], dt: number): void {
  if (race.place !== null) return;
  const crossings: { slot: number; at: number }[] = [];
  for (let slot = 0; slot < positions.length; slot++) {
    if (race.finishedAt[slot] !== null || positions[slot] < race.finish) continue;
    const previous = race.previous[slot];
    const fraction = previous >= race.finish ? 0 : (race.finish - previous) / (positions[slot] - previous);
    crossings.push({ slot, at: race.elapsed + dt * fraction });
  }
  crossings.sort((a, b) => a.at - b.at || a.slot - b.slot);
  race.elapsed += dt;
  for (const { slot, at } of crossings) {
    race.finishedAt[slot] = at;
    if (slot === 0) { race.elapsed = at; break; }
  }
  race.order.sort((a, b) => {
    const first = race.finishedAt[a];
    const second = race.finishedAt[b];
    if (first === null && second === null) return positions[b] - positions[a] || a - b;
    if (first === null) return 1;
    if (second === null) return -1;
    return first - second || a - b;
  });
  if (race.finishedAt[0] !== null) race.place = race.order.indexOf(0) + 1;
  race.previous = [...positions];
}

/** Stagger both pairs of cars when the circuit has just three lanes. */
export function packRollingGap(slot: number, seconds: number): { gap: number; closing: number } {
  const duration = 2.75;
  const t = Math.max(0, Math.min(1, (seconds - slot * .65) / duration));
  const from = -12 - slot * 9;
  const to = [18, 12, 7][slot];
  return { gap: from + (to - from) * t * t * (3 - 2 * t), closing: (to - from) * 6 * t * (1 - t) / duration * 3.6 };
}
