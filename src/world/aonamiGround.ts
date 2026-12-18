import * as THREE from 'three';
import type { waterMaterial } from '../procedural/water';

interface Rect { west: number; east: number; south: number; north: number }
const HARBOUR: readonly Rect[] = [
  { west: -1460, east: -47, south: -740, north: 1280 },
  { west: -410, east: 120, south: 1940, north: 2730 },
  { west: 2115, east: 3500, south: 2130, north: 3820 },
  { west: -1430, east: -850, south: 4670, north: 5290 },
];
const CUTS: readonly Rect[] = [
  { west: 1770, east: 2115, south: 2370, north: 3545 },
  { west: -2200, east: -1680, south: 4090, north: 5615 },
];
const TERRACES: readonly (Rect & { level: number })[] = [
  { west: -1940, east: -1380, south: 5870, north: 7050, level: 8 },
  { west: -1120, east: -430, south: 6090, north: 6970, level: 13 },
  { west: -480, east: 140, south: 6630, north: 7150, level: 19 },
  { west: -250, east: 680, south: 7570, north: 8340, level: 16 },
];
const LIMIT = 26000;
const contains = ({ west, east, south, north }: Rect, x: number, z: number) => x >= west && x < east && z >= south && z < north;
export const aonamiOverWater = (x: number, z: number) => HARBOUR.some(rect => contains(rect, x, z));

export function aonamiGround(x: number, z: number): number {
  if (aonamiOverWater(x, z) || CUTS.some(rect => contains(rect, x, z))) return -13;
  return TERRACES.find(rect => contains(rect, x, z))?.level ?? 1.4;
}

/** Ground tiles share their edges. Basins and trenches expose retaining faces instead of a plane crossing the road. */
export function addAonamiGround(root: THREE.Group, ground: THREE.Material, stone: THREE.Material, water: ReturnType<typeof waterMaterial>) {
  const cuts = [...HARBOUR, ...CUTS, ...TERRACES];
  const xs = [...new Set([-LIMIT, LIMIT, ...cuts.flatMap(rect => [rect.west, rect.east])])].sort((a, b) => a - b);
  const zs = [...new Set([-LIMIT, LIMIT, ...cuts.flatMap(rect => [rect.south, rect.north])])].sort((a, b) => a - b);
  const flat: number[] = [];
  const vertical: number[] = [];
  type Point = [number, number, number];
  const quad = (list: number[], a: Point, b: Point, c: Point, d: Point) => list.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < zs.length; j++) {
      const x = xs[i], right = xs[i + 1], z = zs[j], north = zs[j + 1];
      const y = aonamiGround((x + right) / 2, (z + north) / 2);
      quad(flat, [x, y, z], [x, y, north], [right, y, north], [right, y, z]);
      const eastLevel = aonamiGround(right + 0.01, (z + north) / 2);
      const northLevel = aonamiGround((x + right) / 2, north + 0.01);
      if (y !== eastLevel) quad(vertical, [right, y, z], [right, y, north], [right, eastLevel, north], [right, eastLevel, z]);
      if (y !== northLevel) quad(vertical, [x, y, north], [right, y, north], [right, northLevel, north], [x, northLevel, north]);
    }
  }
  function mesh(positions: number[], material: THREE.Material, name: string) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    const surface = new THREE.Mesh(geometry, material);
    surface.name = name;
    root.add(surface);
  }
  mesh(flat, ground, 'Aonami terrain and quays');
  mesh(vertical, stone, 'Quay and terrace retaining faces');
  for (const { west, east, south, north } of HARBOUR) {
    const basin = new THREE.Mesh(new THREE.PlaneGeometry(east - west, north - south).rotateX(-Math.PI / 2), water);
    basin.position.set((east + west) / 2, 0, (north + south) / 2);
    basin.name = 'Aonami harbor water';
    root.add(basin);
  }
}
