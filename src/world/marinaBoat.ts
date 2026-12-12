import * as THREE from 'three';
import type { Materials } from './common';

const BOX = new THREE.BoxGeometry();
const BOAT_HULL = new THREE.BufferGeometry();
const hullVertices = [
  -1.9, .65, -4.7, 1.9, .65, -4.7, 2.2, .78, 1.6, 1.35, .9, 3.9, 0, 1.14, 5.5, -1.35, .9, 3.9, -2.2, .78, 1.6,
  -1.4, -.5, -4.5, 1.4, -.5, -4.5, 1.45, -.55, 1.4, .85, -.43, 3.6, 0, -.22, 5.1, -.85, -.43, 3.6, -1.45, -.55, 1.4,
];
const hullIndices = [0, 6, 5, 0, 5, 4, 0, 4, 3, 0, 3, 2, 0, 2, 1];
for (let i = 0; i < 7; i++) {
  const next = (i + 1) % 7;
  hullIndices.push(i, next, i + 7, next, next + 7, i + 7);
}
BOAT_HULL.setAttribute('position', new THREE.Float32BufferAttribute(hullVertices, 3));
BOAT_HULL.setIndex(hullIndices);
BOAT_HULL.computeVertexNormals();

export const boatMaterials = () => ({
    lagunaHull: new THREE.MeshStandardMaterial({ color: '#ebedee', roughness: 0.43 }),
    lagunaCabin: new THREE.MeshStandardMaterial({ color: '#405a71', emissive: '#a69774', emissiveIntensity: 0.43, roughness: 0.35 }),
    lagunaTrim: new THREE.MeshStandardMaterial({ color: '#273b53', roughness: 0.56 }),
    lagunaPortLight: new THREE.MeshBasicMaterial({ color: '#ff5c56' }),
    lagunaStarboardLight: new THREE.MeshBasicMaterial({ color: '#62ffc9' }),
});

export function marinaBoat(materials: Materials, yacht: boolean) {
  const vessel = new THREE.Group();
  vessel.add(new THREE.Mesh(BOAT_HULL, materials.lagunaHull));
  const part = (material: string, x: number, y: number, z: number, width: number, height: number, length: number) => {
    const mesh = new THREE.Mesh(BOX, materials[material]);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, length);
    vessel.add(mesh);
  };
  part('lagunaTrim', 0, .83, -1.35, 3.4, .13, 6.3);
  part('lagunaCabin', 0, 1.41, .15, yacht ? 3.15 : 2.5, 1.02, yacht ? 4.5 : 2.55);
  part('lagunaHull', 0, 1.98, -.24, 3.48, .27, yacht ? 5.15 : 3.05);
  if (yacht) {
    part('lagunaCabin', 0, 2.42, .17, 2.43, .61, 2.57);
    part('lagunaHull', 0, 2.8, -.04, 2.81, .18, 3.35);
  }
  const mast = yacht ? 2.8 : 2.08;
  part('lagunaHull', 0, mast + .58, -.63, .1, 1.18, .1);
  part('lagunaHull', 0, mast + .93, -.63, .77, .085, .11);
  part('lagunaPortLight', -1.64, 1.78, .82, .2, .17, .25);
  part('lagunaStarboardLight', 1.64, 1.78, .82, .2, .17, .25);
  return vessel;
}
