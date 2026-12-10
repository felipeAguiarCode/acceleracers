/**
 * Road clearance (R188): a spatial grid of the whole centreline, so no scenery stands on the road. A theme places
 * its props off the stretch of road it is building, but on a winding pass a prop can still land on the road: on the
 * inside of a tight bend its lateral offset reaches past the centre of the turn, a switchback brings another
 * stretch of the same road close by, and the coarse forest grid of the mountain only knows the road to within a
 * cell. Every prop is checked against every stretch here and left out when its footprint would reach the road.
 * Pure (no DOM), so the tests can check every circuit.
 */
import { ROSSO_TRACK, TOTAL_LENGTH, createFlatSample, type Track } from '../track';

export const ROAD_CLEARANCE = {
  /** Centreline sample spacing (m) and grid cell (m). */
  step: 2,
  cell: 24,
  /** Extra room (m) kept between a prop's footprint and the edge of the shoulder. */
  margin: 1.2,
  /** Farthest distance (m) the grid answers exactly; anything farther reports this. */
  reach: 72,
};

export interface RoadClearance {
  /** Paved half-width (m) the clearance keeps free (the shoulder edge). */
  readonly halfWidth: number;
  /**
   * Distance (m) from (x, z) to the nearest point of the centreline, capped at `ROAD_CLEARANCE.reach`. With `skip`,
   * the stretch of course between those distances is left out (only *other* stretches count).
   */
  distance(x: number, z: number, skip?: readonly [number, number]): number;
  /** Course distance of the centreline point nearest (x, z) (within `ROAD_CLEARANCE.reach`, else NaN). */
  nearestAlong(x: number, z: number): number;
  /** Whether a prop of footprint `radius` (m) standing at (x, z) would reach the road or its shoulder. */
  blocks(x: number, z: number, radius: number, margin?: number): boolean;
  /** Whether a scenery volume enters the space a vehicle can occupy above a road segment. */
  blocksAtHeight(x: number, z: number, radius: number, minY: number, maxY: number, roadHalfWidth: number): boolean;
  /**
   * For a prop a theme placed off the road at course distance `distance` and `lateral` m from the centreline:
   * whether it stands on the paved road anywhere, or its footprint reaches another stretch of the road (a nearby
   * switchback). Its own stretch is trusted with the footprint (the verge props stand by the rail on purpose).
   */
  blocksPlacement(x: number, z: number, distance: number, lateral: number, radius: number): boolean;
}

/** Build the grid over the course from `from` to `to` (m), keeping `halfWidth` either side of the centreline free. */
export function createRoadClearance(halfWidth: number, track: Track = ROSSO_TRACK, from = -320, to = TOTAL_LENGTH + 720): RoadClearance {
  const { step, cell, reach } = ROAD_CLEARANCE;
  const flat = createFlatSample();
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  for (let s = from; s <= to; s += step) {
    track.sampleInto(s, flat);
    xs.push(flat.x);
    ys.push(flat.y);
    zs.push(flat.z);
  }
  // Each segment (i → i + 1) is filed under every cell its bounding box touches.
  const grid = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 131071 + j;
  for (let n = 0; n < xs.length - 1; n++) {
    const i0 = Math.floor(Math.min(xs[n], xs[n + 1]) / cell), i1 = Math.floor(Math.max(xs[n], xs[n + 1]) / cell);
    const j0 = Math.floor(Math.min(zs[n], zs[n + 1]) / cell), j1 = Math.floor(Math.max(zs[n], zs[n + 1]) / cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = key(i, j);
      const list = grid.get(k);
      if (list) list.push(n); else grid.set(k, [n]);
    }
  }
  const ring = Math.ceil(reach / cell);
  let nearest = -1;
  function distance(x: number, z: number, skip?: readonly [number, number]): number {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    let best = reach;
    nearest = -1;
    for (let i = ci - ring; i <= ci + ring; i++) for (let j = cj - ring; j <= cj + ring; j++) {
      const list = grid.get(key(i, j));
      if (!list) continue;
      for (const n of list) {
        if (skip) {
          const along = from + n * step;
          if (along + step >= skip[0] && along <= skip[1]) continue;
        }
        const ax = xs[n], az = zs[n];
        const dx = xs[n + 1] - ax, dz = zs[n + 1] - az;
        const length2 = dx * dx + dz * dz;
        const t = length2 > 1e-9 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / length2)) : 0;
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < best) { best = d; nearest = n; }
      }
    }
    return best;
  }
  return {
    halfWidth,
    distance,
    nearestAlong(x, z) {
      distance(x, z);
      return nearest < 0 ? Number.NaN : from + nearest * step;
    },
    blocks: (x, z, radius, margin = ROAD_CLEARANCE.margin) => distance(x, z) < halfWidth + Math.max(0, radius) + margin,
    blocksAtHeight(x, z, radius, minY, maxY, roadHalfWidth) {
      const reach = roadHalfWidth + radius;
      const limit = reach * reach;
      // A tree crown may overlap the road in plan when its lowest branches clear the cars.
      const low = minY - 3.1;
      const high = maxY - 0.16;
      for (let i = Math.floor((x - reach) / cell); i <= Math.floor((x + reach) / cell); i++) {
        for (let j = Math.floor((z - reach) / cell); j <= Math.floor((z + reach) / cell); j++) {
          for (const n of grid.get(key(i, j)) ?? []) {
            const ay = ys[n], by = ys[n + 1];
            if (Math.min(ay, by) > high || Math.max(ay, by) < low) continue;
            const dx = xs[n + 1] - xs[n], dz = zs[n + 1] - zs[n];
            const length2 = dx * dx + dz * dz;
            let t = length2 > 0 ? ((x - xs[n]) * dx + (z - zs[n]) * dz) / length2 : 0;
            if (ay !== by) {
              const a = (low - ay) / (by - ay), b = (high - ay) / (by - ay);
              t = Math.max(Math.min(a, b), Math.min(Math.max(a, b), t));
            }
            t = Math.max(0, Math.min(1, t));
            if ((x - xs[n] - dx * t) ** 2 + (z - zs[n] - dz * t) ** 2 < limit) return true;
          }
        }
      }
      return false;
    },
    blocksPlacement(x, z, along, lateral, radius) {
      if (distance(x, z) < halfWidth + 0.5) return true;
      // Its own stretch: as far along as the offset could still reach back to the road it was placed from.
      const own = Math.abs(lateral) + radius + 40;
      return distance(x, z, [along - own, along + own]) < halfWidth + Math.max(0, radius) + ROAD_CLEARANCE.margin;
    },
  };
}
