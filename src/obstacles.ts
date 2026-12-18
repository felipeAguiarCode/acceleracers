/**
 * Wagons standing on the road (R357, the Ghost Line): old freight and subway cars left on the street tracks of the
 * yard and the abandoned station. Each one is a solid box the driven cars hit (physics/vehicle.ts), that the
 * rivals plan around (ai/driver.ts) and that the traffic steers around and never appears inside (traffic.ts).
 *
 * The selected circuit's list is a live binding (`selectCircuit` sets it). Pure and DOM-free.
 */

/** The kinds of wagon (the models the theme draws), their length (m) and half width (m). */
export const WAGONS = {
  subway: { length: 15.5, halfWidth: 1.35 },
  boxcar: { length: 10.5, halfWidth: 1.6 },
  tank: { length: 12.05, halfWidth: 1.35 },
} as const;
export type WagonKind = keyof typeof WAGONS;
export const wagonModel: Record<WagonKind, string> = { subway: 'ghost_subway_car', boxcar: 'ghost_boxcar', tank: 'ghost_tank_car' };
/** Gap between two coupled wagons (m). */
export const COUPLER = 0.9;

/** One wagon, or a cut of coupled ones, on the road: course distances of its two ends, its middle, its half width. */
export interface RoadObstacle {
  start: number;
  end: number;
  lateral: number;
  halfWidth: number;
  kind: WagonKind | 'divider';
  /** Oriented collision box when the authored prop is rotated relative to the road. */
  box?: { width: number; length: number; angle: number };
  model?: string;
  /** Coupled wagons in the cut (1 or more). */
  cars: number;
}

/** A cut of `cars` wagons of one kind whose middle stands at `centre` (course distance) over `lateral`. */
export function wagonCut(centre: number, lateral: number, kind: WagonKind, cars = 1): RoadObstacle & { kind: WagonKind } {
  const { length, halfWidth } = WAGONS[kind];
  const total = cars * length + (cars - 1) * COUPLER;
  return { start: centre - total / 2, end: centre + total / 2, lateral, halfWidth, kind, cars };
}

/** The wagons on the selected circuit's road, ordered by distance (live binding). */
export let ROAD_OBSTACLES: readonly RoadObstacle[] = [];

export function setRoadObstacles(list: readonly RoadObstacle[] | undefined): void {
  ROAD_OBSTACLES = [...(list ?? [])].sort((a, b) => a.start - b.start);
}

/**
 * The first wagon that a body `halfWidth` wide at `lateral` meets between `from` and `to` (course distances, either
 * order), with `margin` m of room on every side; null when the way is clear.
 */
export function obstacleBetween(from: number, to: number, lateral: number, halfWidth: number, margin = 0, list: readonly RoadObstacle[] = ROAD_OBSTACLES): RoadObstacle | null {
  const lo = Math.min(from, to), hi = Math.max(from, to);
  let found: RoadObstacle | null = null;
  for (const wagon of list) {
    if (wagon.end + margin < lo || wagon.start - margin > hi) continue;
    if (Math.abs(wagon.lateral - lateral) >= wagon.halfWidth + halfWidth + margin) continue;
    if (!found || (to >= from ? wagon.start < found.start : wagon.end > found.end)) found = wagon;
  }
  return found;
}

/** Whether a body `halfWidth` wide at (`distance`, `lateral`) stands inside a wagon or within `margin` m of one. */
export function insideObstacle(distance: number, lateral: number, halfWidth: number, margin = 0, list: readonly RoadObstacle[] = ROAD_OBSTACLES): boolean {
  return obstacleBetween(distance, distance, lateral, halfWidth, margin, list) !== null;
}
