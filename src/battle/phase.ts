/**
 * Phases of a duel (R212), pure:
 *
 * - grid: both cars wait side by side at the start line. Meanwhile main.ts runs the VS screen, the rival's arrival
 *   (it pulls up furious next to the player, and its license card shows) and the start lights; nothing moves.
 * - duel: from the green (`go`) the rules run; the session ends it with an outcome.
 * - result: a short hold, then the result screens.
 */
export type BattlePhase = 'grid' | 'duel' | 'result';

export const PHASE = {
  /** Hold after the outcome before the result screens (s). */
  resultHold: 2.5,
} as const;

export type PhaseEvent = { type: 'result-ready' };

export interface PhaseState {
  phase: BattlePhase;
  /** Seconds in the current phase. */
  time: number;
}

export function createPhase(): PhaseState {
  return { phase: 'grid', time: 0 };
}

export interface PhaseInput {
  /** The duel has an outcome. */
  outcome: boolean;
}

export function enterPhase(state: PhaseState, phase: BattlePhase): void {
  state.phase = phase;
  state.time = 0;
}

/** One fixed step (the green itself is the session's `go`). */
export function stepPhase(state: PhaseState, input: PhaseInput, dt: number): PhaseEvent[] {
  const out: PhaseEvent[] = [];
  state.time += dt;
  if (state.phase === 'duel' && input.outcome) enterPhase(state, 'result');
  else if (state.phase === 'result' && state.time >= PHASE.resultHold && state.time - dt < PHASE.resultHold) out.push({ type: 'result-ready' });
  return out;
}
