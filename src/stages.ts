/**
 * Stages of the selected circuit (OutRun-style: every run crosses all of them, a checkpoint at each boundary).
 * DOM-free and dependency-free: shared by the rules, the track geometry, the scenery and the HUD.
 *
 * The exports are live bindings: `setStages` (called by `selectCircuit` in circuits.ts) swaps them for another
 * circuit, and every module that imported them sees the new values.
 */
export const STAGE_LENGTH = 3500;

export interface Stage {
  id: string;
  name: string;
  jp: string;
  start: number;
  end: number;
  length: number;
}

/** The coast road (17.5 km): the first circuit and the reference for the result targets. */
export const COAST_STAGES: readonly Stage[] = [
  { id: 'riviera', name: 'Riviera Azzurra', jp: 'リヴィエラ・アッズーラ', start: 0, end: 3500, length: STAGE_LENGTH },
  { id: 'passo', name: 'Passo del Sole', jp: 'パッソ・デル・ソーレ', start: 3500, end: 7000, length: STAGE_LENGTH },
  { id: 'costa', name: 'Costa Dorata', jp: 'コスタ・ドラータ', start: 7000, end: 10500, length: STAGE_LENGTH },
  { id: 'scogliera', name: 'Scogliera del Vento', jp: 'スコリエラ・デル・ヴェント', start: 10500, end: 14000, length: STAGE_LENGTH },
  { id: 'capo', name: 'Capo Rosso', jp: 'カーポ・ロッソ', start: 14000, end: 17500, length: STAGE_LENGTH },
];

/** Distance the result targets (score, drift distance, missions) were written for: the whole coast road. */
export const REFERENCE_DISTANCE = 17500;

export let STAGES: readonly Stage[] = COAST_STAGES;

export let TOTAL_DISTANCE = STAGES[STAGES.length - 1].end;

/** Replace the stage list (consecutive stages from 0). */
export function setStages(stages: readonly Stage[]): void {
  STAGES = stages;
  TOTAL_DISTANCE = stages[stages.length - 1].end;
}

/** Stage index at a course distance (clamped to the last stage). */
export function stageAt(distance: number): number {
  for (let i = 0; i < STAGES.length; i++) if (distance < STAGES[i].end) return i;
  return STAGES.length - 1;
}
