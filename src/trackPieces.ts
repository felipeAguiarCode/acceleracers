/**
 * Building blocks of a course centreline, shared by the circuits (circuits.ts) and the base-track generator
 * (development/tracks): a road made of straights and arcs, an elevation integrated from a grade, and stages cut by
 * length. Pure (no DOM, no three.js): the tests and the tools import it directly.
 */
import type { Stage } from './stages';

/** One piece of road: a straight of `straight` m, then an arc of `radius` m turning `degrees` (+ right). */
export type Piece = readonly [straight: number, radius: number, degrees: number];

export const DEG = Math.PI / 180;

export const smoothstep = (a: number, b: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Length of road the pieces cover: every straight plus every arc. */
export const piecesLength = (pieces: readonly Piece[]) => pieces.reduce((sum, [straight, radius, degrees]) => sum + straight + radius * Math.abs(degrees) * DEG, 0);

/**
 * Heading function of a road made of straights and arcs. Curvature is piecewise constant, then box-filtered
 * over `transition` m: the filter keeps every bend's total turn and gives clothoid-like entries and exits.
 */
export function pieceHeading(start: number, end: number, pieces: readonly Piece[], transition = 36, initialHeading = 0): (distance: number) => number {
  const count = Math.ceil(end - start) + 2;
  const curvature = new Float64Array(count);
  let cursor = 0;
  for (const [straight, radius, degrees] of pieces) {
    cursor += straight;
    const length = radius * Math.abs(degrees) * DEG;
    const kappa = Math.sign(degrees) / radius;
    for (let i = Math.round(cursor); i < Math.min(count, Math.round(cursor + length)); i++) curvature[i] = kappa;
    cursor += length;
  }
  const half = Math.max(1, Math.round(transition / 2));
  const prefix = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) prefix[i + 1] = prefix[i] + curvature[i];
  const smoothed = new Float64Array(count);
  for (let i = 0; i < count; i++) smoothed[i] = (prefix[Math.min(count, i + half + 1)] - prefix[Math.max(0, i - half)]) / (half * 2 + 1);
  const headings = new Float64Array(count);
  headings[0] = initialHeading;
  // Right-positive curvature: the heading decreases through a right-hand bend.
  for (let i = 1; i < count; i++) headings[i] = headings[i - 1] - (smoothed[i - 1] + smoothed[i]) / 2;
  return (distance: number) => {
    const x = Math.min(count - 1.000001, Math.max(0, distance - start));
    const i = Math.floor(x);
    return headings[i] + (headings[i + 1] - headings[i]) * (x - i);
  };
}

/** Elevation from a grade function, integrated on a 1 m table. */
export function gradeElevation(start: number, end: number, top: number, grade: (distance: number) => number): (distance: number) => number {
  const count = Math.ceil(end - start) + 2;
  const heights = new Float64Array(count);
  heights[0] = top;
  for (let i = 1; i < count; i++) heights[i] = heights[i - 1] + grade(start + i - 0.5);
  return (distance: number) => {
    const x = Math.min(count - 1.000001, Math.max(0, distance - start));
    const i = Math.floor(x);
    return heights[i] + (heights[i + 1] - heights[i]) * (x - i);
  };
}

/** Stages of the same length, in order. */
export const stagesOf = (length: number, list: readonly [id: string, name: string, jp: string][]): Stage[] =>
  list.map(([id, name, jp], index) => ({ id, name, jp, start: index * length, end: (index + 1) * length, length }));

/** Stages of their own lengths, back to back from 0. */
export function stagesByLength(list: readonly [id: string, name: string, jp: string, length: number][]): Stage[] {
  let start = 0;
  return list.map(([id, name, jp, length]) => {
    const stage = { id, name, jp, start, end: start + length, length };
    start += length;
    return stage;
  });
}
