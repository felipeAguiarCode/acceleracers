import presets from './rubberBandPresets.json';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];
export type BoostPolicy = 'off' | 'battle' | 'shadow';

const { minSpeedMps, closingStartMps, closingFullMps, minClosingFactor, startGraceS, startRampS, maxTickS, epsilon } = presets.common;
const MAX_ACCELERATION_BONUS = 0.48;
type Preset = (typeof presets.difficulty)[Difficulty];

function validPreset(value: Preset): boolean {
  return Object.values(value).every(Number.isFinite) && value.deadZoneM >= 0 && value.saturationM > value.deadZoneM &&
    value.accelBonus >= 0 && value.accelBonus <= MAX_ACCELERATION_BONUS && value.riseS > 0 && value.fallS > 0 &&
    value.fadeM > 0 && value.cooldownS >= 0 && value.recoveryS > 0;
}

const VALID_PRESETS = new Set(DIFFICULTIES.filter(difficulty => validPreset(presets.difficulty[difficulty])));
const VALID_COMMON = Object.values(presets.common).every(Number.isFinite) && minSpeedMps > 0 &&
  closingFullMps > closingStartMps && minClosingFactor >= 0 && minClosingFactor <= 1 &&
  startGraceS >= 0 && startRampS > 0 && maxTickS > 0 && epsilon > 0 && epsilon < 1;

type BoostReason = 'inactive' | 'off' | 'invalid' | 'collision' | 'unsafe' | 'leader' | 'dead-zone' | 'start' | 'finish-fade' | 'closing' | 'catch-up';
const neutral = (reason: BoostReason = 'inactive') => ({ target: 0, intensity: 0, accel: 1, recovery: Infinity, reason });
type BoostState = ReturnType<typeof neutral>;

export function createRubberBand() {
  return { elapsed: 0, gapM: 0, player: neutral(), rival: neutral() };
}
export type RubberBand = ReturnType<typeof createRubberBand>;

export interface BoostCompetitor {
  distance: number;
  speedMps: number;
  unsafe?: boolean;
  recovering?: boolean;
  /** From the session's P/H coefficients. */
  handicap?: number;
}

export interface BandInput {
  player: BoostCompetitor;
  rival: BoostCompetitor;
  finish: number;
  lapLength?: number;
  difficulty: Difficulty;
  policy: BoostPolicy;
  active: boolean;
}

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (x: number) => { const t = unit(x); return t * t * (3 - 2 * t); };

export function resetRubberBand(band: RubberBand, reason: BoostReason = 'inactive'): void {
  band.elapsed = 0;
  band.gapM = 0;
  band.player = neutral(reason);
  band.rival = neutral(reason);
}

function updateBoost(car: BoostCompetitor, other: BoostCompetitor, state: BoostState, config: Preset, elapsed: number, finish: number, dt: number): BoostState {
  if (car.recovering) return { ...neutral('collision'), recovery: 0 };
  const recovery = state.recovery + dt;
  if (recovery < config.cooldownS) return { ...neutral('collision'), recovery };
  if (car.unsafe || other.unsafe || other.recovering || Math.min(car.speedMps, other.speedMps) < minSpeedMps) {
    return { ...neutral('unsafe'), recovery };
  }

  const gap = other.distance - car.distance;
  const demand = smoothstep((gap - config.deadZoneM) / (config.saturationM - config.deadZoneM));
  const closing = unit((car.speedMps - other.speedMps - closingStartMps) / (closingFullMps - closingStartMps));
  const start = unit((elapsed - startGraceS) / startRampS);
  const end = unit((finish - car.distance) / config.fadeM);
  const target = demand * (1 - (1 - minClosingFactor) * closing) * start * end;
  const time = target >= state.intensity ? config.riseS : config.fallS;
  const filtered = state.intensity + (target - state.intensity) * -Math.expm1(-dt / time);
  const intensity = target === 0 && filtered <= epsilon ? 0 : filtered;
  const bonus = Math.min(MAX_ACCELERATION_BONUS, config.accelBonus * (car.handicap ?? 1));
  const accel = 1 + bonus * intensity * unit((recovery - config.cooldownS) / config.recoveryS);
  const reason = gap <= 0 ? 'leader' : demand === 0 ? 'dead-zone' : start === 0 ? 'start'
    : end < 1 ? 'finish-fade' : closing > 0 ? 'closing' : 'catch-up';
  return { target, intensity, accel, recovery, reason };
}

const validCar = ({ distance, speedMps, handicap = 1 }: BoostCompetitor) =>
  Number.isFinite(distance) && Number.isFinite(speedMps) && Number.isFinite(handicap) && handicap >= 0;

/** Both drivers use the same route snapshot. The adapter decides whether to apply the acceleration command. */
export function stepRubberBand(band: RubberBand, input: BandInput, dt: number): void {
  if (!input.active) return resetRubberBand(band);
  if (input.policy === 'off') return resetRubberBand(band, 'off');
  const { player, rival, finish, lapLength, difficulty } = input;
  const gap = rival.distance - player.distance;
  if (!VALID_COMMON || !VALID_PRESETS.has(difficulty) || (input.policy !== 'battle' && input.policy !== 'shadow') ||
      !validCar(player) || !validCar(rival) || !Number.isFinite(finish) || !Number.isFinite(gap) ||
      (lapLength !== undefined && (!Number.isFinite(lapLength) || lapLength <= 0 || Math.abs(gap) >= lapLength)) ||
      !Number.isFinite(dt) || dt < 0 || dt > maxTickS) return resetRubberBand(band, 'invalid');
  if (Math.max(player.distance, rival.distance) >= finish) return resetRubberBand(band);
  if (dt === 0) return;

  band.elapsed += dt;
  band.gapM = gap;
  const config = presets.difficulty[difficulty];
  band.player = updateBoost(player, rival, band.player, config, band.elapsed, finish, dt);
  band.rival = updateBoost(rival, player, band.rival, config, band.elapsed, finish, dt);
}
