import { hash } from '../world/common';

export const PALMS = ['woodland_palm_1', 'woodland_palm_2', 'woodland_palm_4'] as const;
export const PINES = ['woodland_pine_1', 'woodland_pine_2', 'woodland_pine_4'] as const;
export const BIRCHES = ['woodland_birch_1', 'woodland_birch_3'] as const;
export const BROADLEAVES = ['woodland_broadleaf_2', 'woodland_broadleaf_4'] as const;

export const BELT_PINES = ['woodland_pine_1-lod', 'woodland_pine_4-lod'] as const;
export const BELT_BIRCH = 'woodland_birch_1-lod';
export function treeAt<T extends string>(models: readonly T[], seed: number): T {
  return models[Math.floor(hash(seed) * models.length)];
}
