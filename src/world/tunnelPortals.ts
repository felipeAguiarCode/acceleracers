import * as THREE from 'three';
import { addInstances, type Materials } from './common';

type Point = readonly [x: number, y: number];
type Board = { width: number; height: number; centre: number; face: THREE.Material };
const box = new THREE.BoxGeometry(1, 1, 1);
const panel = new THREE.PlaneGeometry(1, 1);

export function portalFinishes(): Materials {
  return {
    portalLip: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .76 }),
    portalPanel: new THREE.MeshStandardMaterial({ color: '#354142', roughness: .71 }),
    portalReflector: new THREE.MeshBasicMaterial({ color: '#f2ab46' }),
  };
}

export const portalSignKey = (distance: number) => 'tunnel-sign:' + distance;

/** Wrap the existing opening with an outward bevel. The inner edge follows the exact bore profile. */
export function dressTunnelPortal(parent: THREE.Group, placement: THREE.Matrix4, opening: readonly Point[],
  halfWidth: number, materials: Materials, board?: Board): void {
  const mount = new THREE.Group();
  mount.name = 'Tunnel portal facade';
  mount.applyMatrix4(placement);
  parent.add(mount);

  const rings = [
    [0, -.022, '#333b3e'],
    [.16, -.30, '#4c6062'],
    [.43, -.30, '#424e51'],
    [.47, -.21, '#8b9994'],
    [.59, -.034, '#4d5553'],
  ] as const;
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const [offset, depth, tint] of rings) {
    const color = new THREE.Color(tint);
    for (const [x, y] of opening) {
      vertices.push(x * (1 + offset / halfWidth), y + offset * THREE.MathUtils.smoothstep(y, 1.4, 4.9), depth);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < opening.length - 1; i++) {
    const a = ring * opening.length + i, b = a + opening.length;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const lip = new THREE.Mesh(geometry, materials.portalLip);
  lip.name = 'Beveled tunnel mouth';
  lip.receiveShadow = true;
  mount.add(lip);

  const studs = [-1, 1].flatMap(side => [.62, 1.2, 1.78].map(y =>
    new THREE.Matrix4().makeScale(.105, .30, .035).setPosition(side * (halfWidth + .30), y, -.313)));
  addInstances(mount, box, materials.portalReflector, studs);

  if (board) {
    const backing = new THREE.Mesh(box, materials.portalPanel);
    backing.scale.set(board.width + .13, board.height + .11, .21);
    backing.position.set(0, board.centre, -.231);
    mount.add(backing);
    const sign = new THREE.Mesh(panel, board.face);
    sign.name = board.face.name;
    sign.scale.set(board.width, board.height, 1);
    sign.position.set(0, board.centre, -.34);
    sign.rotation.y = Math.PI;
    mount.add(sign);
  }
}
