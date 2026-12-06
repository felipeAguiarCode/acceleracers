/**
 * The DRAFTING counter (R292), after the style points of NFS Underground 2: the longer and the closer a car stays in
 * a slipstream, the more points. The run starts when the charge reaches the SLIPSTREAM skill's mark at speed, its
 * points climb with the charge (and a little faster near top speed), it survives a short dip out of the draft (the
 * car ahead changing lanes), and when the car pulls out the points are banked into the skill chain. A crash or a
 * run too short to count pays nothing.
 *
 * Pure: the skill chain (src/skills.ts) steps it, the HUD (src/ui/draftMeter.ts) shows it.
 */
import { SLIP } from './slipstream';

export const DRAFT_RUN = {
  /** Charge that counts as drafting (the SLIPSTREAM skill's mark) and the speed it needs (km/h). */
  charge: SLIP.skill,
  speed: 150,
  /** Seconds out of the draft that the run survives, its counter paused. */
  grace: 0.7,
  /** Seconds in the draft before the run pays anything. */
  minTime: 1.2,
  /** Points a second at full charge and `speed`; up to `fastBonus` more at `fastKmh`; at most `cap` a run. */
  rate: 140,
  fastKmh: 300,
  fastBonus: 0.6,
  cap: 3000,
  /** Shown and paid in steps of this many points. */
  step: 10,
} as const;

export interface DraftRun {
  active: boolean;
  /** Seconds in the draft this run (the grace not counted), and seconds out of it now. */
  time: number;
  out: number;
  /** Points so far, unrounded. */
  points: number;
}

export type DraftRunEvent =
  | { type: 'draft-start' }
  | { type: 'draft-bank'; points: number; time: number }
  | { type: 'draft-lost' };

export function createDraftRun(): DraftRun {
  return { active: false, time: 0, out: 0, points: 0 };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Points a second for a charge 0..1 at a speed (km/h); 0 outside the draft. */
export function draftRate(charge: number, speedKmh: number): number {
  if (charge < DRAFT_RUN.charge || speedKmh < DRAFT_RUN.speed) return 0;
  const fast = clamp((speedKmh - DRAFT_RUN.speed) / (DRAFT_RUN.fastKmh - DRAFT_RUN.speed), 0, 1);
  return DRAFT_RUN.rate * Math.min(1, charge) * (1 + DRAFT_RUN.fastBonus * fast);
}

/** The points as shown and paid: in steps, never over the cap. */
export function draftPoints(run: DraftRun): number {
  return Math.min(DRAFT_RUN.cap, Math.floor(run.points / DRAFT_RUN.step) * DRAFT_RUN.step);
}

/** True once the run has lasted long enough to pay. */
export function draftCounts(run: DraftRun): boolean {
  return run.time >= DRAFT_RUN.minTime && draftPoints(run) > 0;
}

/**
 * One step. `draft` is the car's slipstream charge 0..1, `broken` true while a crash stops the run (its points are
 * lost and no run starts).
 */
export function stepDraftRun(run: DraftRun, draft: number, speedKmh: number, dt: number, broken = false): DraftRunEvent[] {
  const inside = !broken && draft >= DRAFT_RUN.charge && speedKmh >= DRAFT_RUN.speed;
  const events: DraftRunEvent[] = [];
  if (!run.active) {
    if (!inside) return events;
    run.active = true;
    run.time = 0;
    run.out = 0;
    run.points = 0;
    events.push({ type: 'draft-start' });
  }
  if (inside) {
    run.out = 0;
    run.time += dt;
    run.points = Math.min(DRAFT_RUN.cap, run.points + draftRate(draft, speedKmh) * dt);
    return events;
  }
  run.out += dt;
  if (!broken && run.out < DRAFT_RUN.grace) return events;
  // The run is over: banked if it lasted, else gone.
  const points = draftPoints(run);
  const pays = !broken && draftCounts(run);
  events.push(pays ? { type: 'draft-bank', points, time: run.time } : { type: 'draft-lost' });
  run.active = false;
  run.time = 0;
  run.out = 0;
  run.points = 0;
  return events;
}
