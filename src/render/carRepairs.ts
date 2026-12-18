import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DODGE = /^dodge-(?:viper-|challenger-rt$)/;

/** The exports have faces repeated at the same coordinates. Keep a single face per material part. */
function removeDuplicateFaces(geometry: THREE.BufferGeometry): void {
  const index = geometry.getIndex();
  if (!index || geometry.groups.length) return;
  const positions = geometry.getAttribute('position');
  const keys = Array.from({ length: positions.count }, (_, i) =>
    [positions.getX(i), positions.getY(i), positions.getZ(i)].map(value => Math.round(value * 100_000)).join(','));
  const triangles = new Set<string>();
  const clean: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const corners = [keys[a], keys[b], keys[c]];
    const first = corners.indexOf([...corners].sort()[0]);
    const triangle = [corners[first], corners[(first + 1) % 3], corners[(first + 2) % 3]].join('/');
    if (keys[a] === keys[b] || keys[b] === keys[c] || keys[c] === keys[a] || triangles.has(triangle)) continue;
    triangles.add(triangle);
    clean.push(a, b, c);
  }
  if (clean.length && clean.length !== index.count) geometry.setIndex(clean);
}

function addUnoLadder(model: THREE.Group): void {
  const detached: THREE.Mesh[] = [];
  let rails: THREE.Mesh | undefined;
  model.traverse(node => {
    if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
    if (node.material.name === 'ladder_aluminium') { rails = node; detached.push(node); }
    if (node.material.name === 'tie_down') detached.push(node);
  });
  if (!rails) return;
  const bounds = new THREE.Box3().setFromObject(rails);
  const center = bounds.getCenter(new THREE.Vector3());
  const { y: bottom, z: back } = bounds.min;
  const { z: front } = bounds.max;
  const halfWidth = (bounds.max.x - bounds.min.x) * .5 - .016;
  const carrier = new THREE.Group();
  carrier.name = 'Uno roof ladder';

  // Keep the individual faces readable even on the very thin sections of the rack.
  const metal = new THREE.MeshBasicMaterial({ name: 'Ladder satin alloy', color: '#9aa8ad', vertexColors: true });
  const rubber = new THREE.MeshStandardMaterial({ color: '#2a3134', roughness: .98 });
  const tie = new THREE.MeshStandardMaterial({ color: '#c23d16', roughness: .84 });
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function box(material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const pieces = batches.get(material) ?? [];
    pieces.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
    batches.set(material, pieces);
  }
  for (const offset of [-.46, .43]) {
    const z = center.z + offset;
    box(rubber, center.x, bottom - .033, z, halfWidth * 2 + .24, .07, .076);
  }
  for (const tier of [0, 1]) {
    const width = halfWidth - tier * .048;
    const y = bottom + .038 + tier * .075;
    const z = center.z + tier * .13;
    const length = front - back - tier * .32;
    for (const side of [-1, 1]) {
      const x = center.x + side * width;
      box(metal, x, y, z, .039, .072, length);
      for (const end of [-1, 1]) box(rubber, x, y, z + end * length * .5, .048, .077, .069);
    }
    for (let rung = -4; rung <= 4; rung++) box(metal, center.x, y + .009, z + rung * length / 10, width * 2, .029, .036);
  }
  for (const offset of [-.46, .43]) {
    const z = center.z + offset;
    box(tie, center.x, bottom + .151, z, halfWidth * 2 - .025, .009, .036);
    for (const side of [-1, 1]) box(tie, center.x + side * (halfWidth - .013), bottom + .077, z, .012, .155, .036);
  }
  for (const [material, pieces] of batches) {
    const geometry = mergeGeometries(pieces);
    if (material === metal) {
      const normals = geometry.getAttribute('normal');
      const colors = new Float32Array(normals.count * 3);
      for (let i = 0; i < normals.count; i++) {
        const shade = normals.getY(i) > .5 ? 1 : normals.getY(i) < -.5 ? .41 : .68;
        colors.fill(shade, i * 3, i * 3 + 3);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.roofAccessory = true;
    carrier.add(mesh);
    for (const piece of pieces) piece.dispose();
  }
  for (const piece of detached) piece.removeFromParent();
  model.add(carrier);
  model.updateMatrixWorld(true);
}

export function repairCarGeometry(model: THREE.Group, id: string): void {
  if (id === 'fiat-uno') addUnoLadder(model);
  if (DODGE.test(id)) {
    const seen = new Set<THREE.BufferGeometry>();
    model.traverse(node => {
      if (!(node instanceof THREE.Mesh) || seen.has(node.geometry)) return;
      seen.add(node.geometry);
      removeDuplicateFaces(node.geometry);
    });
  }
}

export function polishDodgeMaterial(material: THREE.MeshStandardMaterial, id: string): void {
  if (!DODGE.test(id)) return;
  const name = material.name;
  if (id.startsWith('dodge-viper-') && (name === 'rc_paint' || name === 'color_2')) material.side = THREE.FrontSide;
  if (/ViperGTS_1996Window/i.test(name)) {
    material.color.set('#223138');
    material.opacity = .59;
    material.depthWrite = false;
    material.side = THREE.FrontSide;
  }
  if (/GrilleAlpha|BadgeA/i.test(name) && material.map) {
    material.alphaTest = .43;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -1;
  }
}
