import preset from './rubberBandPresets.json';
import { DEFAULT_HANDICAP, type HandicapTuning } from './handicap';

export { RIVAL_COMEBACK } from './handicap';

export type BoostPolicy = 'off' | 'battle' | 'shadow';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (x: number) => { const t = unit(x); return t * t * (3 - 2 * t); };
const approach = (value: number, target: number, dt: number, time: number) =>
  value + (target - value) * -Math.expm1(-dt / time);

/** Interpolate the fixed rival profile between the five assistance anchors. */
function accelerationLimit(rating: number, limits: readonly number[]): number {
  const level = unit(rating / 100) * (limits.length - 1);
  const lower = Math.floor(level);
  const upper = Math.min(lower + 1, limits.length - 1);
  return limits[lower] + (limits[upper] - limits[lower]) * (level - lower);
}

type BoostReason = 'inactive' | 'off' | 'invalid' | 'collision' | 'unsafe' | 'coasting' | 'leader' | 'dead-zone' | 'start' | 'closing' | 'catch-up' | 'comeback' | 'final-stretch' | 'final-lock';
const neutral = (reason: BoostReason = 'inactive') => ({
  target: 0, intensity: 0, comeback: 0, cap: 0, accel: 1, top: 1, recovery: 0, availability: 1, engaged: false, reason,
});
type BoostState = ReturnType<typeof neutral>;

export function createRubberBand() {
  return { elapsed: 0, gapM: 0, pace: 0, finishSeconds: Infinity, closestFinishSeconds: Infinity,
    finalScale: 1, rivalPursuit: false, player: neutral(), rival: neutral() };
}
export type RubberBand = ReturnType<typeof createRubberBand>;

export interface BoostCompetitor {
  distance: number;
  speedMps: number;
  unsafe?: boolean;
  /** Ghosting or a loss of control that must suppress all catch-up. */
  recovering?: boolean;
  /** False when the driver lifts or brakes. The handicap ramps up on acceleration. */
  requestingPower?: boolean;
}

export interface BandInput {
  player: BoostCompetitor;
  rival: BoostCompetitor;
  finish: number;
  lapLength?: number;
  rivalRating: number;
  policy: BoostPolicy;
  active: boolean;
  tuning?: HandicapTuning;
}

export function resetRubberBand(band: RubberBand, reason: BoostReason = 'inactive'): void {
  band.elapsed = 0;
  band.gapM = 0;
  band.pace = 0;
  band.finishSeconds = Infinity;
  band.closestFinishSeconds = Infinity;
  band.finalScale = 1;
  band.rivalPursuit = false;
  band.player = neutral(reason);
  band.rival = neutral(reason);
}

/** Physical speed loss is already resolved by the vehicle model. Limit only the boost available after a hit. */
export function limitBoostAfterImpact(state: BoostState, severity: number, scrape: boolean): void {
  const availability = severity >= 1.1 ? 0 : severity >= 0.85 ? 0.25 : severity >= 0.50 ? 0.60 : scrape ? 1 : 0.80;
  if (availability >= 1) return;
  state.availability = Math.min(state.availability, availability);
  state.recovery = Math.max(state.recovery, 0.28 + (1 - availability) * 0.72);
}

function updateBoost(car: BoostCompetitor, other: BoostCompetitor, state: BoostState, tuning: HandicapTuning, limit: number, deadline: number, start: number, dt: number, pursuit = 0): BoostState {
  const { minSpeedMps, closingStartMps, closingFullMps, minClosingFactor, neutralM, engageM, releaseM,
    saturationM, riseS, fallS, recoveryS, topBonus, comebackAccelBonus, comebackTopBonus } = tuning;
  const recovery = car.recovering ? Math.max(state.recovery, 0.35) : Math.max(0, state.recovery - dt);
  const availability = car.recovering ? 0 : recovery > 0 ? state.availability : unit(state.availability + dt / recoveryS);
  const gap = other.distance - car.distance;
  const engaged = state.engaged ? gap > releaseM : gap >= engageM;
  const unsafe = car.unsafe || car.speedMps < minSpeedMps;
  const coasting = car.requestingPower === false;
  const distanceShare = unit((gap - neutralM) / (saturationM - neutralM));
  const closing = unit((car.speedMps - other.speedMps - closingStartMps) / (closingFullMps - closingStartMps));
  const demand = engaged && !unsafe && !coasting ? (1 - (1 - distanceShare) ** 2.5) * (1 - (1 - minClosingFactor) * closing) : 0;
  const target = deadline > 0 && !car.recovering ? demand * start : 0;
  const filtered = approach(state.intensity, target, dt, target >= state.intensity ? riseS : fallS);
  const canceled = gap <= 0 || car.recovering || deadline === 0;
  const intensity = canceled || (target === 0 && filtered < preset.epsilon) ? 0 : filtered;
  // Keep some extra headroom while the rival is closing a large lead at top speed.
  const closingMps = car.speedMps - other.speedMps;
  const chaseTarget = coasting ? 0 : pursuit * start * (1 - 0.75 * smoothstep((closingMps - 9) / 7));
  const comeback = canceled || unsafe || pursuit === 0 ? 0 : approach(state.comeback, chaseTarget, dt, chaseTarget >= state.comeback ? riseS : fallS);
  const applied = unsafe || coasting ? 0 : intensity * availability * deadline;
  const extra = coasting ? 0 : comeback * availability * deadline;
  const reason = deadline === 0 ? 'final-lock' : availability < 1 ? 'collision' : unsafe ? 'unsafe'
    : gap <= 0 ? 'leader' : start === 0 ? 'start' : !engaged || distanceShare === 0 ? 'dead-zone' : coasting ? 'coasting'
      : deadline < 1 ? 'final-stretch' : extra > preset.epsilon ? 'comeback' : closing > 0 ? 'closing' : 'catch-up';
  return {
    target, intensity, comeback, cap: limit, recovery, availability, engaged, reason,
    accel: 1 + limit * applied + comebackAccelBonus * extra,
    top: 1 + topBonus * applied + comebackTopBonus * extra,
  };
}

const validCar = ({ distance, speedMps }: BoostCompetitor) => Number.isFinite(distance) && Number.isFinite(speedMps);

/** Estimate time to the finish from the leader's road speed. Lock the phase once it advances. */
export function stepRubberBand(band: RubberBand, input: BandInput, dt: number): void {
  if (!input.active) return resetRubberBand(band);
  if (input.policy === 'off') return resetRubberBand(band, 'off');
  const { player, rival, finish, lapLength, rivalRating } = input;
  const gap = rival.distance - player.distance;
  if ((input.policy !== 'battle' && input.policy !== 'shadow') ||
      !validCar(player) || !validCar(rival) || !Number.isFinite(finish) || !Number.isFinite(gap) || !Number.isFinite(rivalRating) ||
      (lapLength !== undefined && (!Number.isFinite(lapLength) || lapLength <= 0 || Math.abs(gap) >= lapLength)) ||
      !Number.isFinite(dt) || dt < 0 || dt > preset.maxTickS) return resetRubberBand(band, 'invalid');
  const leader = gap > 0 ? rival : player;
  if (leader.distance >= finish) return resetRubberBand(band);
  if (dt === 0) return;

  const tuning = input.tuning ?? DEFAULT_HANDICAP;
  const { approachS, lockS, startGraceS, startRampS, comebackEngageM: chaseAt, comebackReleaseM: endChaseAt } = tuning;
  band.elapsed += dt;
  band.gapM = gap;
  const speed = Math.max(22, leader.speedMps);
  band.pace = band.pace ? approach(band.pace, speed, dt, 1.2) : speed;
  band.finishSeconds = (finish - leader.distance) / band.pace;
  band.closestFinishSeconds = Math.min(band.closestFinishSeconds, band.finishSeconds);
  band.finalScale = smoothstep((band.closestFinishSeconds - lockS) / (approachS - lockS));
  const start = unit((band.elapsed - startGraceS) / startRampS);
  band.rivalPursuit = -gap > (band.rivalPursuit ? endChaseAt : chaseAt) && band.finalScale > 0;
  const pursuit = band.rivalPursuit ? smoothstep((-gap - endChaseAt) / (chaseAt - endChaseAt)) : 0;
  band.player = updateBoost(player, rival, band.player, tuning, tuning.playerScale * accelerationLimit(rivalRating, preset.playerCaps), band.finalScale, start, dt);
  band.rival = updateBoost(rival, player, band.rival, tuning, tuning.rivalScale * accelerationLimit(rivalRating, preset.rivalCaps), band.finalScale, start, dt, pursuit);
}
