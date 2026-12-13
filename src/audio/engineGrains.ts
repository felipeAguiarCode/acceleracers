import type { RpmMap } from './assets';
import { clamp } from './core';

export const GRAIN = 0.072;
export const HOP = GRAIN / 2;
export const MIN_RATE = 0.55;
export const MAX_RATE = 2.6;

export type CrankTrace = RpmMap & { crankCycles: number[] };
export interface GrainTiming { offset: number; rate: number; endRate: number }

export function hasCrankTrace(map: RpmMap): map is CrankTrace {
  return map.crankCycles?.length === map.curve.length;
}

export function valueAt(values: number[], hz: number, time: number): number {
  const position = clamp(time * hz, 0, values.length - 1);
  const index = Math.floor(position);
  const next = Math.min(index + 1, values.length - 1);
  return values[index] + (values[next] - values[index]) * (position - index);
}

/** Interpolate the stored crank position using the change in RPM between the two markers. */
export function cycleAt(trace: CrankTrace, time: number): number {
  const position = clamp(time * trace.curveHz, 0, trace.curve.length - 1);
  const index = Math.floor(position);
  const next = Math.min(index + 1, trace.curve.length - 1);
  const progress = position - index;
  const turns = trace.crankCycles[next] - trace.crankCycles[index];
  const acceleration = (trace.curve[next] - trace.curve[index]) / (240 * trace.curveHz);
  return trace.crankCycles[index] + turns * progress + acceleration * (progress ** 2 - progress);
}

/** Source position after playing with a linear playback-rate ramp. */
export function grainReadTime(timing: GrainTiming, elapsed: number): number {
  const ramp = (timing.endRate - timing.rate) * (elapsed / GRAIN);
  return timing.offset + elapsed * (timing.rate + ramp / 2);
}

/** Keep a grain on pitch through a source sweep and line up firing pulses at the centre of the overlap. */
export function tuneGrain(trace: CrankTrace, sourceTime: number, rpm: number, overlapCycle?: number): GrainTiming {
  const rpmAt = (time: number) => valueAt(trace.curve, trace.curveHz, time);
  const rateAt = (time: number) => clamp(rpm / Math.max(1, rpmAt(time)), MIN_RATE, MAX_RATE);
  const limit = (trace.curve.length - 1) / trace.curveHz - GRAIN * MAX_RATE;
  const tune = (offset: number): GrainTiming => {
    const rate = rateAt(offset);
    return { offset, rate, endRate: rateAt(offset + rate * GRAIN) };
  };

  let timing = tune(clamp(sourceTime, 0.05, limit));
  if (overlapCycle === undefined) return timing;
  for (let i = 0; i < 2; i++) {
    const centre = grainReadTime(timing, HOP / 2);
    const difference = overlapCycle - cycleAt(trace, centre);
    const delta = difference - Math.round(difference);
    timing = tune(clamp(timing.offset + delta * 120 / Math.max(1, rpmAt(centre)), 0.05, limit));
  }
  return timing;
}
