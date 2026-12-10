// Usage: node --import tsx development/models/refine-traffic.mjs <optimized LOD directory> <output directory>
// Feed this the five clean LODs from optimize-cars and the timber LOD from build-logging-truck.
import { mkdirSync } from 'node:fs';
import { join as pathJoin } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { compactPrimitive, draco, getBounds, prune, transformMesh } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import * as THREE from 'three';
import { TRAFFIC_CARS } from '../../src/trafficFleet.ts';
import { textureTimber } from './traffic-timber.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Expected the input directory of six clean LODs and an output directory');
mkdirSync(output, { recursive: true });

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const WHEEL = /^rc_wheel_[FR][LR]$/;

/** Bake the actual dimensions before spinning the wheels. Their tread stays circular in the vertical plane. */
function sizeModel(scene, car) {
  const { min, max } = getBounds(scene);
  const [sx, sy, sz] = [car.width, car.height, car.length].map((size, axis) => size / (max[axis] - min[axis]));
  const cx = (min[0] + max[0]) / 2;
  const cz = (min[2] + max[2]) / 2;
  const bodyMatrix = new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(-cx * sx, -min[1] * sy, -cz * sz);
  for (const node of scene.listChildren()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    if (!WHEEL.test(node.getName())) {
      const matrix = bodyMatrix.clone().multiply(new THREE.Matrix4().fromArray(node.getWorldMatrix()));
      transformMesh(mesh, matrix.elements);
      node.setMatrix(new THREE.Matrix4().elements);
      continue;
    }
    const [x, y, z] = node.getTranslation();
    const box = getBounds(node);
    const radius = (box.max[1] - box.min[1]) * sy / 2;
    const depth = box.max[2] - box.min[2];
    const localBottom = (box.min[1] - y) * sy;
    const localMiddleZ = (box.min[2] + box.max[2]) / 2 - z;
    const newZ = radius * 2 / depth;
    const spin = new THREE.Matrix4().makeScale(sx, sy, newZ)
      .setPosition(0, -radius - localBottom, -localMiddleZ * newZ);
    transformMesh(mesh, spin.elements);
    node.setTranslation([(x - cx) * sx, radius, (z - cz) * sz]);
  }
}

function finishMaterials(doc, id) {
  for (const material of doc.getRoot().listMaterials()) {
    const name = material.getName();
    if (/^(Windows|WindScreen)$/.test(name)) {
      material.setName('NPC smoked glass').setBaseColorFactor([0.09, 0.15, 0.18, 1]);
      material.setAlphaMode('OPAQUE').setRoughnessFactor(0.24).setMetallicFactor(0.10);
    } else if (/^(Tire|TIRE)$/i.test(name)) {
      const shade = material.getBaseColorTexture() ? 0.72 : 0.044;
      material.setBaseColorFactor([shade, shade, shade, 1]).setRoughnessFactor(0.94).setMetallicFactor(0);
    } else if (name === 'TireCenter' || (name === 'material' && /compact|sedan/.test(id))) {
      material.setName('Wheel hub alloy').setBaseColorFactor([0.31, 0.34, 0.37, 1]);
      material.setMetallicFactor(0.46).setRoughnessFactor(0.44);
    } else if (/^(FrontLights|Front_lights)$/.test(name)) {
      material.setBaseColorFactor([0.69, 0.74, 0.76, 1]).setEmissiveFactor([0.06, 0.07, 0.08]);
    } else if (/^(Brake_lights|Back_Light)$/.test(name)) {
      material.setBaseColorFactor([0.38, 0.034, 0.024, 1]).setEmissiveFactor([0.17, 0.008, 0.006]);
    }
  }
}

/** The box is painted off-white independently of the cab. It meets the cab at z = 1.4 m in the game. */
function separateCargoBox(doc) {
  const cargo = doc.createMaterial('Cargo box enamel').setBaseColorFactor([0.51, 0.55, 0.59, 1]).setRoughnessFactor(0.80);
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      if (primitive.getMaterial()?.getName() !== 'rc_paint') continue;
      const faces = primitive.getIndices().getArray();
      const vertices = primitive.getAttribute('POSITION').getArray();
      const cab = [], box = [];
      for (let at = 0; at < faces.length; at += 3) {
        const indices = [faces[at], faces[at + 1], faces[at + 2]];
        (indices.every(index => vertices[index * 3 + 2] < 1.40) ? box : cab).push(...indices);
      }
      if (!box.length) continue;
      if (!cab.length) { primitive.setMaterial(cargo); continue; }
      const copy = primitive.clone().setMaterial(cargo);
      for (const [target, indices] of [[primitive, cab], [copy, box]]) {
        target.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(indices)));
        compactPrimitive(target);
      }
      mesh.addPrimitive(copy);
    }
  }
}

// The atlas is original artwork. All signs and trim share one material and one instanced batch per vehicle.
const TILE = 96;
const tile = { plate: 0, seal: 1, reflector: 2, rubber: 3, hardware: 4, vent: 5, strap: 6 };
const decalRows = [
  '<rect x="2" y="5" width="92" height="86" rx="10" fill="#252a30"/><rect x="6" y="15" width="84" height="66" rx="5" fill="#e2e3df"/><path d="M6 18h84v18H6z" fill="#364e63"/><text x="48" y="31" fill="#e6eef4" font-size="12" font-family="sans-serif" text-anchor="middle">ROSSO</text><text x="48" y="63" fill="#191e23" font-family="monospace" font-weight="bold" font-size="24" text-anchor="middle">RC 0418</text><rect x="10" y="68" width="76" height="2" fill="#b6b8b7"/>',
  '<rect x="33" y="4" width="30" height="88" rx="8" fill="#3a4049"/><rect x="42" y="5" width="13" height="86" fill="#252931"/>',
  '<rect x="2" y="16" width="92" height="64" rx="9" fill="#34333a"/><path d="M7 21h27L16 75H7zm54 0h27L70 75H43z" fill="#b84138"/><path d="M34 21h27L43 75H16zm54 0h1v54H70z" fill="#ded4bc"/><path d="M9 25h77" stroke="#fff2ce" stroke-opacity=".58" stroke-width="4"/>',
  '<rect x="2" y="8" width="92" height="80" rx="12" fill="#272d35"/><rect x="5" y="15" width="86" height="12" rx="5" fill="#525965"/><rect x="6" y="69" width="83" height="12" rx="5" fill="#1d222a"/>',
  '<rect x="7" y="10" width="82" height="76" rx="13" fill="#2c3139"/><rect x="17" y="18" width="62" height="54" rx="9" fill="#697077"/><rect x="20" y="43" width="56" height="16" rx="4" fill="#303741"/><circle cx="24" cy="30" r="4" fill="#9a9e9e"/><circle cx="72" cy="30" r="4" fill="#9a9e9e"/>',
  '<rect x="3" y="7" width="90" height="82" rx="13" fill="#414951"/><rect x="8" y="13" width="80" height="70" rx="9" fill="#191e25"/><path d="M15 25h66m-66 15h66m-66 15h66m-66 15h66" stroke="#575c60" stroke-width="4"/>',
  '<rect x="3" y="4" width="90" height="88" rx="2" fill="#4d382d"/><path d="M10 5v84m76-84v84" stroke="#917662" stroke-width="5"/><path d="M22 8v80m14-80v80m14-80v80m14-80v80m14-80v80" stroke="#6d5343" stroke-width="1"/>',
];
const atlasHeight = TILE * decalRows.length;
const art = `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${atlasHeight}">${decalRows.map((row, i) => `<g transform="translate(0 ${i * TILE})">${row}</g>`).join('')}</svg>`;
const atlasImage = await sharp(Buffer.from(art)).webp({ quality: 86, alphaQuality: 100 }).toBuffer();

// Each projector's local horizontal and vertical axes wind back to its outward normal.
const FACES = {
  rear:   [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  front:  [[0, 0,  1], [ 1, 0, 0], [0, 1, 0]],
  left:   [[1, 0,  0], [0, 0, -1], [0, 1, 0]],
  right:  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  timber: [[0, 1,  0], [1, 0, 0], [0, 0, -1]],
};
const DETAILS = {
  'traffic-compact': [['rear', 'plate', 0, 0.48, 0.38, 0.118], ['rear', 'hardware', 0, 1.04, 0.16, 0.049]],
  'traffic-sedan': [['rear', 'plate', 0, 0.55, 0.42, 0.123], ['front', 'vent', 0, 0.72, 0.62, 0.105]],
  'traffic-van': [
    ['rear', 'seal', 0, 1.29, 0.045, 1.30], ['rear', 'rubber', 0, 0.43, 1.48, 0.10],
    ['rear', 'plate', 0.30, 0.75, 0.44, 0.13], ['rear', 'hardware', 0.15, 1.12, 0.16, 0.077],
    ['rear', 'hardware', -0.64, 1.65, 0.09, 0.065], ['rear', 'hardware', 0.64, 1.65, 0.09, 0.065],
    ['left', 'rubber', 0.57, 0.60, 2.28, 0.095], ['right', 'rubber', -0.57, 0.60, 2.28, 0.095],
    ['front', 'plate', 0, 0.58, 0.39, 0.11],
  ],
  'traffic-box-truck': [
    ['rear', 'reflector', -0.58, 1.02, 0.61, 0.089], ['rear', 'reflector', 0.58, 1.02, 0.61, 0.089],
    ['rear', 'plate', 0, 0.60, 0.41, 0.12], ['front', 'plate', 0, 0.48, 0.40, 0.11],
    ...[0.0, 1.33, 2.42].flatMap(u => [['left', 'reflector', u, 1.04, 0.62, 0.085], ['right', 'reflector', -u, 1.04, 0.62, 0.085]]),
  ],
  'traffic-ambulance': [
    ['rear', 'seal', 0, 1.51, 0.025, 1.32], ['rear', 'hardware', 0.08, 1.18, 0.14, 0.060],
    ['rear', 'plate', 0.86, 0.72, 0.26, 0.110], ['front', 'plate', 0, 0.30, 0.33, 0.12],
  ],
  'traffic-logging-truck': [
    ['rear', 'plate', 0, 0.60, 0.43, 0.122], ['front', 'plate', 0, 0.49, 0.39, 0.113],
    ['rear', 'reflector', -0.54, 0.94, 0.57, 0.085], ['rear', 'reflector', 0.54, 0.94, 0.57, 0.085],
    ['timber', 'strap', 0, 0.30, 1.73, 0.13], ['timber', 'strap', 0, 2.08, 1.73, 0.13],
  ],
};

function addDetails(doc, scene, car) {
  const meshes = [];
  const surface = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const node of scene.listChildren()) {
    if (WHEEL.test(node.getName())) continue;
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(primitive.getAttribute('POSITION').getArray(), 3));
      geometry.setIndex(new THREE.BufferAttribute(primitive.getIndices().getArray(), 1));
      const mesh = new THREE.Mesh(geometry, surface);
      mesh.name = primitive.getMaterial()?.getName() ?? '';
      meshes.push(mesh);
    }
  }
  const ray = new THREE.Raycaster();
  const positions = [], normals = [], uvs = [], indices = [];
  for (const [face, detail, u, v, width, height] of DETAILS[car.id]) {
    const [out, horizontal, vertical] = FACES[face].map(vector => new THREE.Vector3(...vector));
    // Detail quads follow curved panels in a small grid. Sample only the wood for straps.
    const targets = face === 'timber' ? meshes.filter(mesh => mesh.name === 'woodBark') : meshes;
    const columns = face === 'timber' ? 16 : Math.max(2, Math.ceil(width / 0.26));
    const rows = Math.max(2, Math.ceil(height / 0.26));
    const points = [];
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
      const across = x / columns;
      const up = y / rows;
      ray.ray.origin.copy(out).multiplyScalar(10).addScaledVector(horizontal, u + (across - 0.5) * width).addScaledVector(vertical, v + (up - 0.5) * height);
      ray.ray.direction.copy(out).negate();
      const hit = ray.intersectObjects(targets, false).find(hit => Math.abs(hit.face?.normal.dot(out) ?? 0) >= 0.32);
      if (!hit) { points.push(null); continue; }
      const normal = hit.face.normal.clone();
      if (normal.dot(out) < 0) normal.negate();
      hit.point.addScaledVector(normal, face === 'timber' ? 0.012 : 0.006);
      points.push({ point: hit.point, normal, uv: [(1 + across * (TILE - 2)) / TILE, (TILE * tile[detail] + 1 + (1 - up) * (TILE - 2)) / atlasHeight] });
    }
    const rowWidth = columns + 1;
    const startIndex = indices.length;
    const append = corners => {
      if (corners.some(point => !point)) return;
      if (corners.some(({ point }) => Math.abs(point.clone().sub(corners[0].point).dot(out)) > (face === 'timber' ? 0.32 : 0.18))) return;
      const start = positions.length / 3;
      for (const { point, normal, uv } of corners) {
        positions.push(...point); normals.push(...normal); uvs.push(...uv);
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    };
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const p = y * rowWidth + x;
      append([points[p], points[p + 1], points[p + rowWidth + 1], points[p + rowWidth]]);
    }
    if (indices.length === startIndex) console.warn(`${car.id}: ${face} ${detail} has no mounting surface at ${u}, ${v}`);
  }
  const texture = doc.createTexture('Original traffic trim atlas').setMimeType('image/webp').setImage(atlasImage);
  const material = doc.createMaterial('Traffic panel and hardware detail').setBaseColorTexture(texture)
    .setAlphaMode('MASK').setAlphaCutoff(0.35).setRoughnessFactor(0.78);
  const primitive = doc.createPrimitive().setMaterial(material)
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(positions)))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(normals)))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(Float32Array.from(uvs)))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(indices)));
  scene.addChild(doc.createNode('Traffic details').setMesh(doc.createMesh().addPrimitive(primitive)));
}

for (const car of TRAFFIC_CARS) {
  const file = `${car.id}-lod.glb`;
  const doc = await io.read(pathJoin(input, file));
  const scene = doc.getRoot().getDefaultScene();
  if (scene.getExtras()?.trafficRefined) throw new Error(`${file} is already refined. Rebuild the clean LOD first.`);
  doc.createExtension(EXTTextureWebP).setRequired(true);
  sizeModel(scene, car);
  finishMaterials(doc, car.id);
  if (car.id === 'traffic-box-truck') separateCargoBox(doc);
  if (car.id === 'traffic-logging-truck') await textureTimber(doc);
  addDetails(doc, scene, car);
  scene.setExtras({ ...scene.getExtras(), trafficRefined: true });
  await doc.transform(prune(), draco({ method: 'edgebreaker', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 12 }));
  await io.write(pathJoin(output, file), doc);
  console.log(file);
}
