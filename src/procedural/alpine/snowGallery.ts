import * as THREE from 'three';
import { RAIL_OFFSET } from '../../track';
import { addInstances, getMatrix, getRibbon, type Chunk, type Materials } from '../../world/common';

export const GALLERY_HEADROOM = 5.8;
const interval = 8;
const box = new THREE.BoxGeometry();

export function drawSnowGallery(chunk: Chunk, range: { start: number; end: number }, materials: Materials) {
  const start = Math.max(chunk.start, range.start);
  const end = Math.min(chunk.end, range.end);
  if (start >= end) return;
  const outer = RAIL_OFFSET + 1.04;
  const slab = (height: number, material: THREE.Material, name: string, inset = 0) => {
    const mesh = new THREE.Mesh(getRibbon(start, end, -outer - .54 + inset, outer + .54 - inset, height, 3), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    chunk.group.add(mesh);
  };
  slab(GALLERY_HEADROOM, materials.gallery, 'Valbrume gallery soffit');
  slab(GALLERY_HEADROOM + .38, materials.gallerySnow, 'Valbrume gallery snow cap', .16);
  const structure: THREE.Matrix4[] = [];
  for (let s = range.start + Math.ceil((start - range.start) / interval) * interval; s < end; s += interval) {
    // Closed rock side and columns framing the valley, both outside the guardrails.
    structure.push(getMatrix(s + interval / 2, -outer, 2.5, new THREE.Vector3(.57, 6.6, interval + .1)));
    structure.push(getMatrix(s + .24, outer, 2.55, new THREE.Vector3(.67, 6.7, .78)));
    for (const side of [-1, 1]) {
      structure.push(getMatrix(s + interval / 2, side * outer, GALLERY_HEADROOM + .16,
        new THREE.Vector3(.87, .35, interval + .09)));
    }
    structure.push(getMatrix(s + .25, 0, GALLERY_HEADROOM - .1, new THREE.Vector3(outer * 2 + 1, .23, .55)));
  }
  const supports = addInstances(chunk.group, box, materials.galleryFrame, structure, true);
  if (supports) supports.name = 'Valbrume gallery piers and beams';
}
