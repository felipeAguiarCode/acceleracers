/**
 * One fixed simulation step, independent of which vehicle model runs it:
 * - `rapier` (default): planar Rapier world with the OutRun-style drift director (src/physics/*).
 * - `legacy`: the original road-space model, kept for comparison (`?model=legacy`).
 */
import { stepGame, type GameEvent, type GameInput, type GameState } from './game';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, type Track } from './track';
import { stepTraffic, type TrafficState } from './traffic';
import { initPhysics } from './physics/rapier';
import { createRapierModel, type PhysicsDebug } from './physics/vehicle';

export type PhysicsModelName = 'rapier' | 'legacy';

export interface Simulation {
  readonly model: PhysicsModelName;
  /** Call after creating a race state (new race, car change, return to the garage). */
  reset(state: GameState, traffic: TrafficState): void;
  step(state: GameState, traffic: TrafficState, input: GameInput, dt: number): GameEvent[];
  debug(): PhysicsDebug | null;
  /** Rebuild for the selected circuit (rails follow the new centreline and road width). */
  setTrack(track: Track): void;
}

export function createLegacySimulation(): Simulation {
  return {
    model: 'legacy',
    reset() { /* road-space state needs no setup */ },
    step(state, traffic, input, dt) {
      const events = stepGame(state, input, dt, { curvature: ROSSO_TRACK.curvature(state.distance), halfWidth: ROAD_HALF_WIDTH });
      events.push(...stepTraffic(traffic, state, dt));
      return events;
    },
    debug: () => null,
    setTrack() { /* reads the live centreline every step */ },
  };
}

export async function createSimulation(model: PhysicsModelName): Promise<Simulation> {
  if (model === 'legacy') return createLegacySimulation();
  const R = await initPhysics();
  let physics = createRapierModel(R, ROSSO_TRACK);
  let built = ROSSO_TRACK;
  return {
    model: 'rapier',
    reset: (state, traffic) => physics.reset(state, traffic),
    step: (state, traffic, input, dt) => physics.step(state, traffic, input, dt),
    debug: () => physics.debug(),
    setTrack(track) {
      if (track === built) return;
      physics.dispose();
      physics = createRapierModel(R, track);
      built = track;
    },
  };
}

/** `?model=legacy` selects the old model; anything else runs Rapier. */
export function requestedModel(search: string): PhysicsModelName {
  return new URLSearchParams(search).get('model') === 'legacy' ? 'legacy' : 'rapier';
}
