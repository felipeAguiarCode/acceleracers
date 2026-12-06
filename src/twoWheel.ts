/**
 * Two-wheel driving: Midnight Club-style lean onto the two wheels of one side, felt the OutRun 2 way. It is a
 * driving technique on top of the existing handling, not a new vehicle model: the car keeps its speed and its
 * steering, its collision box gets narrower (the strategic gain: slip through gaps in the traffic), and handling
 * takes small penalties while it leans.
 *
 * Controls: hold the modifier (keyboard Left Shift; gamepad right stick, since LB/RB/X/B already shift gears and
 * LB→RB is the shift flick) and give a direction: the first deliberate direction picks the side and locks it.
 * The direction can then be released, the wheel keeps steering, and letting go of the modifier ends the move.
 * To change sides, come back down and lean again the other way.
 *
 * Phases: normal → entering → active ⇄ unstable → exiting → normal, and unstable → failed → exiting on a severe
 * hit or when the balance runs out. Balance is assisted and mostly automatic: calm driving restores it, hard
 * direction changes, very tight corners at speed, extreme braking, rail contact and impacts take it away. It
 * never drains with time and nothing is random, so a clean driver can stay up for as long as they like.
 *
 * Pure (no DOM, no Three.js): the physics step drives it, the renderer, camera, effects, audio and vibration read
 * it. Right-positive like the rest of the rules: side +1 leans onto the right wheels (the left ones lift).
 */

export type TwoWheelPhase = 'normal' | 'entering' | 'active' | 'unstable' | 'exiting' | 'failed';
export type TwoWheelEvent = 'two-wheel-start' | 'two-wheel-land' | 'two-wheel-fail';

const DEG = Math.PI / 180;

export const TWO_WHEEL = {
  /** Lean only from this speed; it ends by itself below `offKmh` (hysteresis: no flapping near the limit). */
  minKmh: 60,
  offKmh: 40,
  /** Body angle (rad): ~40° held, never past 45° even when it wobbles. */
  angle: 40 * DEG,
  maxAngle: 45 * DEG,
  /** Transition times (s): up, down, a quick drop when a drift takes over, and the whole failure (lurch + drop). */
  enterTime: 0.25,
  exitTime: 0.2,
  quickExitTime: 0.12,
  failTime: 0.4,
  /** Share of the failure spent lurching on two wheels before the drop. */
  failLurch: 0.38,
  /** Relative to normal driving, at full lean (applied progressively with the lean). */
  width: 0.7,
  accel: 0.95,
  brake: 0.9,
  steer: 0.85,
  grip: 0.85,
  /** A stick/analog direction counts as deliberate past this (small involuntary moves never lean the car). */
  directionThreshold: 0.55,
  /** Balance (1 = rock steady): below `unstableBelow` the car wobbles hard, back to active above `stableAbove`. */
  unstableBelow: 0.55,
  stableAbove: 0.72,
  /** Balance regained per second while driving calmly. */
  recoverRate: 0.85,
  /** Smoothed wheel rate (per s) above which steering is "aggressive"; balance lost per unit over it. */
  steerRateFree: 1.7,
  steerRateLoss: 0.2,
  /** Lateral acceleration (m/s²) a lean takes calmly; over it the car loads up (very tight corners at speed). */
  cornerFree: 7.5,
  cornerLoss: 0.07,
  /** Corners alone can make the car wobble but never knock it down (only down to this balance). */
  cornerFloor: 0.4,
  brakeLoss: 0.45,
  railLoss: 0.9,
  /** Impacts: below `moderate` severity a light knock, below `severe` a hard one, from `severe` it falls. */
  impact: { moderate: 0.5, severe: 0.95, light: 0.28, hard: 0.62 },
  /** Visual wobble amplitude (rad) steady and at the edge of failure, and its rate (Hz). */
  wobble: { steady: 1.1 * DEG, unstable: 4.5 * DEG, rate: 2.4, unstableRate: 5.5 },
};

export interface TwoWheelState {
  phase: TwoWheelPhase;
  /** +1 on the right wheels, −1 on the left ones, 0 when flat. */
  side: number;
  /** Lean progress 0 (four wheels) .. 1 (fully on two). */
  lean: number;
  /** Balance 0..1. */
  balance: number;
  /** Visual wobble around the held angle (rad), and its phase. */
  wobble: number;
  wobblePhase: number;
  /** Decaying knock from impacts (rad), added to the wobble. */
  knock: number;
  phaseTime: number;
  /** Apparent underbody scrape 0..1 (sparks, grind): entry weight transfer, wobbling down to the limit, impacts. */
  scrape: number;
  /** Landing strength 0..1 of the last return to four wheels (renderer bounce, camera kick), and the side it left. */
  landing: number;
  lastSide: number;
  /** Seconds since the last landing. */
  sinceLanding: number;
  /** Highest lean of the current move (a lean dropped half way lands softer). */
  peak: number;
  exitTime: number;
  /** A forced end (fail, drift, too slow, loss of control) waits for the modifier to be released. */
  needsRelease: boolean;
  modifierWas: boolean;
  directionWas: number;
  lastSteering: number;
  steerRate: number;
}

export interface TwoWheelInput {
  /** Modifier held. */
  modifier: boolean;
  /** Deliberate direction now: −1 left, +1 right, 0 none (or both at once). */
  direction: number;
  speedKmh: number;
  /** Smoothed wheel −1..1. */
  steering: number;
  brake: number;
  drifting: boolean;
  /** A new lean may start (race running, not right after a crash or a respawn). Holding one never needs it. */
  controllable: boolean;
  /** Lateral acceleration now (m/s², any sign). */
  lateralAccel: number;
  /** Touching a guard rail. */
  scraping: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smoothstep = (a: number, b: number, value: number) => { const t = clamp((value - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createTwoWheel(): TwoWheelState {
  return {
    phase: 'normal', side: 0, lean: 0, balance: 1, wobble: 0, wobblePhase: 0, knock: 0, phaseTime: 0, scrape: 0,
    landing: 0, lastSide: 0, sinceLanding: 10, peak: 0, exitTime: TWO_WHEEL.exitTime, needsRelease: false,
    modifierWas: false, directionWas: 0, lastSteering: 0, steerRate: 0,
  };
}

/** Back to four wheels at once (restart, respawn, car change); a held modifier must be released first. */
export function resetTwoWheel(state: TwoWheelState, needsRelease = true): void {
  Object.assign(state, createTwoWheel(), { needsRelease, modifierWas: state.modifierWas });
}

/** On two wheels (or on the way up / about to fall). */
export function isLeaning(state: TwoWheelState): boolean {
  return state.phase === 'entering' || state.phase === 'active' || state.phase === 'unstable' || state.phase === 'failed';
}

/** Eased lean 0..1: quick off the mark (the response is immediate even though the motion is progressive). */
export function leanAmount(state: TwoWheelState): number {
  const t = clamp(state.lean, 0, 1);
  return 1 - (1 - t) * (1 - t);
}

/** Instability 0 (steady) .. 1 (about to fall). */
export function instability(state: TwoWheelState): number {
  return state.phase === 'failed' ? 1 : clamp((TWO_WHEEL.stableAbove - state.balance) / TWO_WHEEL.stableAbove, 0, 1);
}

/** Collision width share: 1 on four wheels, down to TWO_WHEEL.width fully leaned, in step with the body. */
export function widthScale(state: TwoWheelState): number {
  return 1 - (1 - TWO_WHEEL.width) * leanAmount(state);
}

/** Handling shares while leaning (all 1 on four wheels): acceleration, braking, steering, lateral grip. */
export function handlingScale(state: TwoWheelState): { accel: number; brake: number; steer: number; grip: number } {
  const lean = leanAmount(state);
  return {
    accel: 1 - (1 - TWO_WHEEL.accel) * lean,
    brake: 1 - (1 - TWO_WHEEL.brake) * lean,
    steer: 1 - (1 - TWO_WHEEL.steer) * lean,
    grip: 1 - (1 - TWO_WHEEL.grip) * lean,
  };
}

/** Right-positive body roll (rad) to draw: the held angle plus the wobble, scaled by the lean, never past 45°. */
export function bodyAngle(state: TwoWheelState): number {
  if (state.side === 0) return 0;
  const angle = clamp(TWO_WHEEL.angle + state.wobble + state.knock, 0, TWO_WHEEL.maxAngle);
  return state.side * leanAmount(state) * angle;
}

function setPhase(state: TwoWheelState, phase: TwoWheelPhase): void {
  state.phase = phase;
  state.phaseTime = 0;
}

function beginExit(state: TwoWheelState, time: number, forced: boolean): void {
  if (state.phase === 'exiting' || state.phase === 'normal') return;
  setPhase(state, 'exiting');
  state.exitTime = time;
  if (forced) state.needsRelease = true;
}

/** A hit while leaning: a light knock wobbles it, a hard one unsettles it, a severe one knocks it down. */
export function twoWheelImpact(state: TwoWheelState, severity: number): TwoWheelEvent[] {
  if (!isLeaning(state) || state.phase === 'failed') return [];
  const config = TWO_WHEEL.impact;
  state.knock += (severity >= config.moderate ? 4 : 2) * DEG * (Math.sign(Math.sin(state.wobblePhase)) || 1);
  state.scrape = Math.max(state.scrape, Math.min(1, 0.5 + severity * 0.5));
  if (severity >= config.severe) return fail(state);
  state.balance = clamp(state.balance - (severity >= config.moderate ? config.hard : config.light), 0, 1);
  if (state.balance <= 0) return fail(state);
  if (state.balance < TWO_WHEEL.unstableBelow && state.phase === 'active') setPhase(state, 'unstable');
  return [];
}

function fail(state: TwoWheelState): TwoWheelEvent[] {
  setPhase(state, 'failed');
  state.balance = 0;
  state.needsRelease = true;
  state.scrape = 1;
  return ['two-wheel-fail'];
}

/** One fixed step of the lean. Returns the events of this step (lean start, landing, failure). */
export function stepTwoWheel(state: TwoWheelState, input: TwoWheelInput, dt: number): TwoWheelEvent[] {
  const events: TwoWheelEvent[] = [];
  if (!(dt > 0)) return events;
  state.phaseTime += dt;
  state.sinceLanding += dt;
  const direction = Math.abs(input.direction) >= 0.5 ? Math.sign(input.direction) : 0;
  const modifierEdge = input.modifier && !state.modifierWas;
  const directionEdge = direction !== 0 && direction !== state.directionWas;
  if (!input.modifier) state.needsRelease = false;
  state.modifierWas = input.modifier;
  state.directionWas = direction;
  // Wheel rate, lightly smoothed (a keyboard ramp is quick but steady; a slalom flick is not).
  const rate = Math.abs(input.steering - state.lastSteering) / dt;
  state.steerRate += (rate - state.steerRate) * (1 - Math.exp(-14 * dt));
  state.lastSteering = input.steering;

  // Start: the modifier and a deliberate direction, one of them just now, above the minimum speed.
  if (state.phase === 'normal') {
    if (input.modifier && !state.needsRelease && direction !== 0 && (modifierEdge || directionEdge)
      && input.speedKmh >= TWO_WHEEL.minKmh && !input.drifting && input.controllable) {
      setPhase(state, 'entering');
      state.side = direction;
      state.lastSide = direction;
      state.balance = 1;
      state.knock = 0;
      state.peak = 0;
      // The weight transfer drops the sill toward the road for a moment.
      state.scrape = Math.max(state.scrape, 0.55);
      events.push('two-wheel-start');
    }
  }

  // Ends: letting go of the modifier, a drift taking over (quick), too slow or out of control.
  if (state.phase === 'entering' || state.phase === 'active' || state.phase === 'unstable') {
    if (input.drifting) beginExit(state, TWO_WHEEL.quickExitTime, true);
    else if (!input.modifier) beginExit(state, TWO_WHEEL.exitTime, false);
    else if (input.speedKmh < TWO_WHEEL.offKmh) beginExit(state, TWO_WHEEL.exitTime, true);
  }

  switch (state.phase) {
    case 'entering':
      state.lean = Math.min(1, state.lean + dt / TWO_WHEEL.enterTime);
      if (state.lean >= 1) setPhase(state, state.balance < TWO_WHEEL.unstableBelow ? 'unstable' : 'active');
      break;
    case 'active':
    case 'unstable':
      state.lean = 1;
      break;
    case 'failed':
      // Lurch on two wheels for a moment, then the forced drop (the rest of the failure time).
      if (state.phaseTime >= TWO_WHEEL.failTime * TWO_WHEEL.failLurch) {
        setPhase(state, 'exiting');
        state.exitTime = TWO_WHEEL.failTime * (1 - TWO_WHEEL.failLurch);
        state.needsRelease = true;
        state.balance = 0;
      }
      break;
    case 'exiting':
      state.lean = Math.max(0, state.lean - dt / state.exitTime);
      break;
    default:
      break;
  }
  state.peak = Math.max(state.peak, state.lean);

  // Balance: calm driving restores it; aggressive inputs, tight corners, extreme braking and the rail take it.
  if (state.phase === 'entering' || state.phase === 'active' || state.phase === 'unstable') {
    const sensitive = 1 + 0.8 * smoothstep(240, 330, input.speedKmh);
    const steerLoad = Math.max(0, state.steerRate - TWO_WHEEL.steerRateFree) * TWO_WHEEL.steerRateLoss * sensitive;
    const cornerLoad = state.balance > TWO_WHEEL.cornerFloor ? Math.max(0, Math.abs(input.lateralAccel) - TWO_WHEEL.cornerFree) * TWO_WHEEL.cornerLoss : 0;
    const brakeLoad = input.brake > 0.85 && input.speedKmh > 120 ? TWO_WHEEL.brakeLoss : 0;
    const railLoad = input.scraping ? TWO_WHEEL.railLoss : 0;
    const load = steerLoad + cornerLoad + brakeLoad + railLoad;
    const recover = TWO_WHEEL.recoverRate * Math.max(0, 1 - load * 2.5);
    state.balance = clamp(state.balance + (recover - load) * dt, 0, 1);
    if (state.balance <= 0) events.push(...fail(state));
    else if (state.phase === 'active' && state.balance < TWO_WHEEL.unstableBelow) setPhase(state, 'unstable');
    else if (state.phase === 'unstable' && state.balance >= TWO_WHEEL.stableAbove) setPhase(state, 'active');
  }

  // Wobble: a small sway when steady, a big rocking near the edge (deterministic, no random falls).
  const shaky = instability(state);
  const amplitude = TWO_WHEEL.wobble.steady + (TWO_WHEEL.wobble.unstable - TWO_WHEEL.wobble.steady) * shaky;
  state.wobblePhase += dt * Math.PI * 2 * (TWO_WHEEL.wobble.rate + (TWO_WHEEL.wobble.unstableRate - TWO_WHEEL.wobble.rate) * shaky);
  if (state.wobblePhase > Math.PI * 200) state.wobblePhase -= Math.PI * 200;
  state.wobble = isLeaning(state) ? amplitude * Math.sin(state.wobblePhase) : 0;
  state.knock *= Math.exp(-6 * dt);

  // Apparent scrape: the sill touches down when the sway reaches the limit, when unsettled, on entry and impacts.
  const atLimit = isLeaning(state) && TWO_WHEEL.angle + state.wobble + state.knock > TWO_WHEEL.maxAngle - 1.2 * DEG ? 0.55 : 0;
  const unsettled = isLeaning(state) ? 0.75 * shaky * shaky : 0;
  state.scrape = Math.max(atLimit, unsettled, state.scrape * Math.exp(-3.5 * dt));
  if (!isLeaning(state) && state.phase !== 'exiting') state.scrape = state.scrape < 0.02 ? 0 : state.scrape;

  // Landing.
  if (state.phase === 'exiting' && state.lean <= 0) {
    state.landing = clamp(state.peak * (state.balance <= 0 ? 1 : 0.65), 0, 1);
    state.sinceLanding = 0;
    setPhase(state, 'normal');
    state.side = 0;
    state.wobble = 0;
    state.knock = 0;
    state.balance = 1;
    state.peak = 0;
    events.push('two-wheel-land');
  }
  return events;
}
