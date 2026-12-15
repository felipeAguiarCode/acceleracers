/**
 * One fixed simulation step, independent of which vehicle model runs it:
 * - `rapier` (default): planar Rapier world with the OutRun-style drift director (src/physics/*).
 * - `legacy`: the original road-space model, kept for comparison (`?model=legacy`).
 */
import { stepGame, type GameEvent, type GameInput, type GameState } from './game';
import { ROAD_HALF_WIDTH, ROSSO_TRACK, type Track } from './track';
import { stepAirScrapes, stepTraffic, type TrafficState } from './traffic';
import { initPhysics } from './physics/rapier';
import { createDuelModel, createRapierModel, type DuelModel, type PhysicsDebug, type TrafficPoolReport } from './physics/vehicle';

export type PhysicsModelName = 'rapier' | 'legacy';

export interface Simulation {
  readonly model: PhysicsModelName;
  /** Call after creating a race state (new race, car change, return to the garage). */
  reset(state: GameState, traffic: TrafficState): void;
  step(state: GameState, traffic: TrafficState, input: GameInput, dt: number): GameEvent[];
  debug(): PhysicsDebug | null;
  /** Rebuild for the selected circuit (rails follow the new centreline and road width). */
  setTrack(track: Track): void;
  /**
   * The two-car world of the OUTRUN (R204), built on first use for the current circuit and kept until the
   * circuit changes; null on the legacy model (the battle needs the physics engine).
   */
  duel(): DuelModel | null;
  /**
   * R295: the traffic pool of the world in use (the duel's in an OUTRUN): counters and each car's zone; null on
   * the legacy model or with the pool off.
   */
  trafficPool(logical: number, battle: boolean): TrafficPoolReport | null;
}

export function createLegacySimulation(): Simulation {
  const contacts = new Set<number>();
  return {
    model: 'legacy',
    reset() { /* road-space state needs no setup */ },
    step(state, traffic, input, dt) {
      const before = { distance: state.distance, lateral: state.lateral };
      const halfWidth = ROAD_HALF_WIDTH + (ROSSO_TRACK.roadWiden?.(state.distance) ?? 0);
      const events = stepGame(state, input, dt, { curvature: ROSSO_TRACK.curvature(state.distance), halfWidth });
      events.push(...stepTraffic(traffic, state, dt));
      contacts.clear();
      for (const event of events) if (event.type === 'collision' && event.kind === 'traffic' && event.other !== undefined) contacts.add(event.other);
      stepAirScrapes(traffic, state, before, 0.84, contacts, events);
      return events;
    },
    debug: () => null,
    setTrack() { /* reads the live centreline every step */ },
    duel: () => null,
    trafficPool: () => null,
  };
}

export async function createSimulation(model: PhysicsModelName): Promise<Simulation> {
  if (model === 'legacy') return createLegacySimulation();
  const R = await initPhysics();
  let physics: ReturnType<typeof createRapierModel> | null = null;
  let built = ROSSO_TRACK;
  const solo = () => physics ??= createRapierModel(R, built);
  let duel: DuelModel | null = null;
  return {
    model: 'rapier',
    reset: (state, traffic) => solo().reset(state, traffic),
    step: (state, traffic, input, dt) => solo().step(state, traffic, input, dt),
    debug: () => physics?.debug() ?? null,
    setTrack(track) {
      if (track === built) return;
      physics?.dispose();
      physics = null;
      duel?.dispose();
      duel = null;
      built = track;
    },
    duel: () => (duel ??= createDuelModel(R, built)),
    trafficPool: (logical, battle) => (battle ? duel : physics)?.trafficPool(logical) ?? null,
  };
}

/** `?model=legacy` selects the old model; anything else runs Rapier. */
export function requestedModel(search: string): PhysicsModelName {
  return new URLSearchParams(search).get('model') === 'legacy' ? 'legacy' : 'rapier';
}
