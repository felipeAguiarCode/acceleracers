import * as THREE from 'three';
import { hash } from './common';

export const PALMS = ['woodland_palm_1', 'woodland_palm_2', 'woodland_palm_4'] as const;
export const PINES = ['woodland_pine_1', 'woodland_pine_2', 'woodland_pine_4'] as const;
export const BIRCHES = ['woodland_birch_1', 'woodland_birch_3'] as const;
export const BROADLEAVES = ['woodland_broadleaf_2', 'woodland_broadleaf_4'] as const;

export const BELT_PINES = ['woodland_pine_1-lod', 'woodland_pine_4-lod'] as const;
export const BELT_BIRCH = 'woodland_birch_1-lod';
export const WOODLAND_TREES = new Set<string>([...PALMS, ...PINES, ...BIRCHES, ...BROADLEAVES, ...BELT_PINES, BELT_BIRCH]);

/** File replacements for objects placed by hand in older Studio tracks. */
export const RETIRED_TREES: Readonly<Partial<Record<string, string>>> = {
  tree_palm: PALMS[0], tree_pine: PINES[0], tree_oak: BROADLEAVES[0], touge_pine_dark: PINES[1],
};

export function treeAt<T extends string>(models: readonly T[], seed: number): T {
  return models[Math.floor(hash(seed) * models.length)];
}

/** Low-detail silhouette for instanced trees across a valley. Unit height, centered like the other forest proxies. */
export function distantPine(): THREE.BufferGeometry {
  const rings = [[0.11, -0.5], [0.09, -0.31], [1, -0.31], [0.52, -0.06], [0.77, -0.1], [0.31, 0.18], [0.5, 0.14]];
  const positions: number[] = [];
  const indices: number[] = [];
  const sides = 5;
  for (const [row, [radius, y]] of rings.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = i * 2 * Math.PI / sides + row * 0.16;
      const r = radius * (0.86 + 0.14 * Math.sin(i * 4 + row));
      positions.push(r * Math.sin(a), y, r * Math.cos(a));
      if (row === 0) continue;
      const j = row * sides + i, next = row * sides + (i + 1) % sides;
      indices.push(j - sides, next - sides, j, next - sides, next, j);
    }
  }
  const tip = positions.length / 3;
  positions.push(0.06, 0.5, -0.04);
  for (let i = 0; i < sides; i++) indices.push(tip - sides + i, tip - sides + (i + 1) % sides, tip);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
