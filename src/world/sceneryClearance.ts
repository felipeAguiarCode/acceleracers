import * as THREE from 'three';
import type { RoadClearance } from './clearance';

/** Bound each height band independently, retaining the clearance underneath raised parts of the model. */
export function sceneryClearance(scene: THREE.Group, normalization: THREE.Matrix4, height: number) {
  const bands = Array.from({ length: 8 }, () => new THREE.Box3());
  const step = height / bands.length;
  const coordinates = (y: number) => Math.min(bands.length - 1, Math.max(0, Math.floor(y / step)));
  const matrix = new THREE.Matrix4();
  const points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const edge = new THREE.Vector3();
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const { geometry } = node;
    const positions = geometry.getAttribute('position');
    const index = geometry.getIndex();
    matrix.multiplyMatrices(normalization, node.matrixWorld);
    for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
      for (let corner = 0; corner < 3; corner++) {
        points[corner].fromBufferAttribute(positions, index ? index.getX(i + corner) : i + corner).applyMatrix4(matrix);
      }
      const first = coordinates(Math.min(points[0].y, points[1].y, points[2].y));
      const last = coordinates(Math.max(points[0].y, points[1].y, points[2].y));
      for (let band = first; band <= last; band++) {
        const low = band * step, high = (band + 1) * step;
        for (let corner = 0; corner < 3; corner++) {
          const a = points[corner], b = points[(corner + 1) % 3];
          if (a.y >= low && a.y <= high) bands[band].expandByPoint(a);
          for (const y of [low, high]) {
            if ((a.y < y && b.y > y) || (b.y < y && a.y > y)) {
              bands[band].expandByPoint(edge.lerpVectors(a, b, (y - a.y) / (b.y - a.y)));
            }
          }
        }
      }
    }
  });
  const envelope = bands.filter(band => !band.isEmpty()).map(band => ({
    centre: band.getCenter(new THREE.Vector3()),
    radius: Math.hypot(band.max.x - band.min.x, band.max.z - band.min.z) / 2,
    minY: band.min.y, maxY: band.max.y,
  }));
  const point = new THREE.Vector3();
  return (matrix: THREE.Matrix4, scale: number, road: RoadClearance, roadHalfWidth: number) => envelope.some(band => {
    point.copy(band.centre).applyMatrix4(matrix);
    return road.blocksAtHeight(point.x, point.z, scale * band.radius, matrix.elements[13] + band.minY * scale,
      matrix.elements[13] + band.maxY * scale, roadHalfWidth);
  });
}
