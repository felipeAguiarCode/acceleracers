import { createFlatSample, type Track } from '../track';
import type { RoadClearance } from '../world/clearance';
import { hash } from '../world/common';

type Bounds = { x: number; z: number; right: number; far: number };
type Road = readonly [width: number, points: readonly number[]];
type Building = { outline: number[]; roof: number[]; height: number; tint: number };

function rectangle(x: number, z: number, right: number, far: number, pad: number): Bounds {
  return { x: Math.min(x, right) - pad, z: Math.min(z, far) - pad,
    right: Math.max(x, right) + pad, far: Math.max(z, far) + pad };
}

function bounds(outline: readonly number[], pad = 0): Bounds {
  let x = Infinity, z = Infinity, right = -Infinity, far = -Infinity;
  for (let i = 0; i < outline.length; i += 2) {
    x = Math.min(x, outline[i]); right = Math.max(right, outline[i]);
    z = Math.min(z, outline[i + 1]); far = Math.max(far, outline[i + 1]);
  }
  return rectangle(x, z, right, far, pad);
}

/** Fill vacant roadside lots while reserving the mapped footprints, parks, waterways and street network. */
export function cityInfill(track: Track, length: number, clearance: RoadClearance,
  footprints: readonly (readonly number[])[], roads: readonly Road[], reserved: readonly number[][]): Building[] {
  const size = 24;
  const grid = new Map<string, Bounds[]>();
  const cells = (lot: Bounds, visit: (key: string) => boolean) => {
    for (let x = Math.floor(lot.x / size); x <= Math.floor(lot.right / size); x++) {
      for (let z = Math.floor(lot.z / size); z <= Math.floor(lot.far / size); z++) {
        if (visit(x + ':' + z)) return true;
      }
    }
    return false;
  };
  const occupy = (lot: Bounds) => cells(lot, key => {
    const list = grid.get(key);
    if (list) list.push(lot);
    else grid.set(key, [lot]);
    return false;
  });
  for (const outline of footprints) if (outline.length >= 6) occupy(bounds(outline, 1.1));
  for (const [width, points] of roads) for (let i = 2; i < points.length; i += 2) {
    const x = points[i - 2], z = points[i - 1], xx = points[i], zz = points[i + 1];
    const count = Math.ceil(Math.hypot(xx - x, zz - z) / 13);
    for (let n = 0; n < count; n++) {
      const from = n / count, to = (n + 1) / count;
      occupy(rectangle(x + (xx - x) * from, z + (zz - z) * from,
        x + (xx - x) * to, z + (zz - z) * to, width / 2 + 1.65));
    }
  }
  for (const [x, z, radius] of reserved) occupy(rectangle(x, z, x, z, radius));

  const buildings: Building[] = [];
  const sample = createFlatSample();
  for (let s = 12; s < length; s += 26) for (const side of [-1, 1]) for (const offset of [24, 42, 66, 95]) {
    const seed = s * 1.07 + offset * side * 22.71;
    if (hash(seed + 36) < .44) continue;
    track.sampleInto(s + (hash(seed) - .5) * 17, sample);
    const d = side * (offset + (hash(seed + 7.2) - .5) * 12);
    const x = sample.x + d * Math.cos(sample.heading);
    const z = sample.z - d * Math.sin(sample.heading);
    const width = 6 + hash(seed + 18.8) * 9;
    const depth = 8 + hash(seed + 31) * 11;
    if (clearance.blocks(x, z, Math.hypot(width, depth) * .5, 3.5)) continue;
    const angle = sample.heading + (hash(seed + 6.4) - .5) * .29;
    const u = Math.cos(angle), v = Math.sin(angle);
    const facade = (scale: number) => [-1, 1, 1, -1].flatMap((a, i) => {
      const w = a * width * scale / 2, l = (i < 2 ? -1 : 1) * depth * scale / 2;
      return [x + u * w + v * l, z - v * w + u * l];
    });
    const outline = facade(1);
    const box = bounds(outline, 1.9);
    if (cells(box, key => grid.get(key)?.some(old =>
      old.x < box.right && old.right > box.x && old.z < box.far && old.far > box.z) ?? false)) continue;
    const floors = 3 + Math.floor(hash(seed + 52.3) ** 1.35 * 15);
    buildings.push({ outline, roof: facade(.67), height: floors * 3.18, tint: Math.floor(hash(seed + .3) * 8) });
    occupy(box);
  }
  return buildings;
}
