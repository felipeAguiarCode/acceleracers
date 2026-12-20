import * as THREE from 'three';
import { addInstances } from '../../world/common';

export type DetailPaint = THREE.ColorRepresentation;

/** Local +x points away from the lanes. Local +z follows the direction of travel. */
export interface DetailShape {
  box(x: number, y: number, z: number, width: number, height: number, depth: number, color: DetailPaint, tilt?: number): void;
  cylinder(x: number, y: number, z: number, radius: number, height: number, color: DetailPaint): void;
  lens(x: number, y: number, z: number, width: number, height: number, depth: number, color: DetailPaint): void;
}

export interface DetailSite {
  distance: number;
  side: number;
  stage: number;
  variation: number;
  accent: string;
  snow: boolean;
  /** How far the foundation runs below the top of the ground at the centre. */
  foundation: number;
}

export interface DetailGenerator {
  /** Half-width across the road, half-length along it, and total height. */
  size: readonly [number, number, number];
  draw(shape: DetailShape, site: DetailSite): void;
}

export function createDetailBatch() {
  const cube = new THREE.BoxGeometry();
  const round = new THREE.CylinderGeometry(1, 1, 1, 8);
  const material = new THREE.MeshStandardMaterial({ roughness: .87 });
  const lenses = new THREE.MeshBasicMaterial({ toneMapped: false });
  const frame = new THREE.Matrix4();
  const transform = new THREE.Object3D();
  type Part = { matrix: THREE.Matrix4; color: DetailPaint };
  const boxes: Part[] = [], cylinders: Part[] = [], lights: Part[] = [];
  const yaw = new THREE.Quaternion();
  const unit = new THREE.Vector3(1, 1, 1);
  const vertical = new THREE.Vector3(0, 1, 0);
  let side = 1;
  function add(batch: Part[], x: number, y: number, z: number, w: number, h: number, d: number, color: DetailPaint, tilt = 0) {
    transform.position.set(x * side, y, z);
    transform.rotation.set(tilt, 0, 0);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    batch.push({ matrix: new THREE.Matrix4().multiplyMatrices(frame, transform.matrix), color });
  }
  const shape: DetailShape = {
    box: (...args) => add(boxes, ...args),
    cylinder: (x, y, z, radius, height, color) => add(cylinders, x, y, z, radius, height, radius, color),
    lens: (...args) => add(lights, ...args),
  };
  function flush(group: THREE.Group, geometry: THREE.BufferGeometry, surface: THREE.Material, parts: Part[]) {
    const mesh = addInstances(group, geometry, surface, parts.map(part => part.matrix));
    if (mesh) {
      mesh.name = 'Procedural stage furniture';
      const tint = new THREE.Color();
      parts.forEach((part, index) => mesh.setColorAt(index, tint.set(part.color)));
    }
    parts.length = 0;
    return mesh !== null;
  }
  let hasSolids = false, hasLenses = false;
  return {
    draw(generator: DetailGenerator, point: THREE.Vector3, heading: number, site: DetailSite) {
      // Mirroring only the position of each primitive keeps instanced meshes front-facing.
      side = site.side;
      frame.compose(point, yaw.setFromAxisAngle(vertical, heading), unit);
      generator.draw(shape, site);
    },
    flush(group: THREE.Group) {
      const solid = flush(group, cube, material, boxes);
      const circular = flush(group, round, material, cylinders);
      hasSolids ||= solid || circular;
      hasLenses = flush(group, cube, lenses, lights) || hasLenses;
    },
    light(lamps: number) { lenses.color.setScalar(.52 + .91 * lamps); },
    finish() {
      cube.dispose();
      round.dispose();
      if (!hasSolids) material.dispose();
      if (!hasLenses) lenses.dispose();
    },
  };
}
