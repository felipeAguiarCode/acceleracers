import type { GameEvent, GameState } from './game';

export const PICKUP_SECONDS = 7.6;
export const CALL_AT = 0.7;
export const SMS_AT = 6.1;
export const PICKUP_CALLS = [
  { id: 'curb', line: "Taxi! I'm right here by the curb. Can you take me across town?" },
  { id: 'shift', line: "My shift starts soon. Can you pick me up under the streetlight?" },
  { id: 'last-train', line: "I just missed the last train. Got room for one?" },
  { id: 'camera', line: "See the camera bag? That's me. Pull over, let's go!" },
  { id: 'friends', line: "My friends got there first. Can you swing by and pick me up?" },
  { id: 'luggage', line: "I'm the one with the suitcase. Mind giving me a lift?" },
  { id: 'rain', line: "I left my umbrella at home. Perfect timing, taxi!" },
  { id: 'tickets', line: "I've got the tickets and the show starts soon. That's my cab!" },
] as const;

const CONDITIONS = ['rail', 'drift', 'traffic', 'clean'] as const;
export const TRIP_TIP = 25_000;

export function createTrip(seed: number, hasTraffic = true) {
  const kind = CONDITIONS[seed % (hasTraffic ? CONDITIONS.length : 2)];
  const target = kind === 'drift' ? 85_000 + (Math.floor(seed / 4) % 8) * 5_000 : 0;
  const instruction = {
    rail: 'Please keep the cab off the guardrails.',
    drift: `Bank ${target.toLocaleString('en-US')} drift points before you drop me off.`,
    traffic: 'Please get me there without hitting another car.',
    clean: 'Keep clear of the traffic and the guardrails all the way.',
  }[kind];
  const label = { rail: 'Avoid guardrails', traffic: 'Avoid other cars', clean: 'Avoid cars and guardrails', drift: 'Bank drift points' }[kind];
  let failed = false;
  let banked = 0;
  let settled = false;
  let earned = 0;
  return {
    call: PICKUP_CALLS[Math.floor(seed / 11) % PICKUP_CALLS.length],
    update(state: Pick<GameState, 'driftPoints' | 'taxiRailContact' | 'taxiTrafficContact'>, events: readonly GameEvent[]) {
      if (settled) return;
      banked = state.driftPoints;
      const rail = state.taxiRailContact || events.some(e => e.type === 'collision' && e.kind === 'wall' && !e.obstacle);
      const traffic = state.taxiTrafficContact || events.some(e => e.type === 'collision' && (e.kind === 'traffic' || e.kind === 'car'));
      if ((rail && (kind === 'rail' || kind === 'clean')) || (traffic && (kind === 'traffic' || kind === 'clean'))) failed = true;
    },
    settle(state: Pick<GameState, 'score' | 'status'>) {
      if (settled || state.status === 'running') return;
      settled = true;
      if (state.status === 'finished' && !failed && banked >= target) {
        earned = TRIP_TIP;
        state.score += earned;
      }
    },
    view() { return { kind, label, instruction, target, banked, failed, earned, bonus: TRIP_TIP }; },
  };
}

export type TripView = ReturnType<ReturnType<typeof createTrip>['view']>;
