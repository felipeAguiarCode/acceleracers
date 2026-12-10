// Usage: node development/models/build-logging-truck.mjs <box-truck-lod.glb> <log_stackLarge.glb> <out.glb>
// Convert the LCT 3000 cargo box into an open timber bed, keeping the cab, frame and rolling axles.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, draco, flatten, getBounds, join, mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { BoxGeometry } from 'three';

const [truckFile, timberFile, output] = process.argv.slice(2);
if (!truckFile || !timberFile || !output) throw new Error('Expected the truck, the timber model and an output path');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const truck = await io.read(truckFile);
const scene = truck.getRoot().getDefaultScene();
const timber = await io.read(timberFile);
const timberScene = timber.getRoot().getDefaultScene();

// Coordinates of the cargo box on the source truck after its +Z rotation.
const rearOfCab = 53;
const platformTop = 39;
for (const mesh of truck.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const material = primitive.getMaterial()?.getName();
    if (!['rc_paint', 'BOTTOM', 'METALL'].includes(material)) continue;
    const indices = primitive.getIndices().getArray();
    const positions = primitive.getAttribute('POSITION').getArray();
    const keep = [];
    for (let i = 0; i < indices.length; i += 3) {
      const vertices = [indices[i], indices[i + 1], indices[i + 2]];
      const cab = vertices.some(index => positions[index * 3 + 2] > rearOfCab);
      const lowFrame = material !== 'rc_paint' && vertices.every(index => positions[index * 3 + 1] < platformTop);
      if (cab || lowFrame) keep.push(...vertices);
    }
    if (!keep.length) primitive.dispose();
    else if (keep.length < indices.length) {
      primitive.setIndices(truck.createAccessor().setType('SCALAR').setArray(Uint32Array.from(keep)));
      compactPrimitive(primitive);
    }
  }
}

const steel = truck.createMaterial('Timber bed steel').setBaseColorFactor([0.075, 0.09, 0.086, 1]).setRoughnessFactor(0.71);
const box = new BoxGeometry(1, 1, 1);
const position = truck.createAccessor().setType('VEC3').setArray(box.attributes.position.array);
const normal = truck.createAccessor().setType('VEC3').setArray(box.attributes.normal.array);
const index = truck.createAccessor().setType('SCALAR').setArray(box.index.array);
const bedMesh = truck.createMesh().addPrimitive(truck.createPrimitive().setMaterial(steel).setIndices(index)
  .setAttribute('POSITION', position).setAttribute('NORMAL', normal));
function bedPart(x, y, z, width, height, length) {
  scene.addChild(truck.createNode().setMesh(bedMesh).setTranslation([x, y, z]).setScale([width, height, length]));
}
bedPart(0, 36, -36, 92, 6, 178);
for (const side of [-1, 1]) {
  for (const z of [36, -22, -77, -114]) bedPart(side * 43, 68, z, 4, 58, 4.5);
}

for (const extension of timber.getRoot().listExtensionsUsed()) extension.dispose();
for (const material of timber.getRoot().listMaterials()) {
  material.setMetallicFactor(0).setRoughnessFactor(0.93);
  const color = material.getBaseColorFactor();
  const tint = material.getName() === 'woodInner' ? [0.69, 0.61, 0.51] : [0.42, 0.43, 0.39];
  material.setBaseColorFactor([color[0] * tint[0], color[1] * tint[1], color[2] * tint[2], 1]);
}
const bounds = getBounds(timberScene);
const imported = mergeDocuments(truck, timber).get(timberScene);
const bundle = truck.createNode('Timber load').setScale([124, 163, 228]).setTranslation([0, 39 - bounds.min[1] * 163, -36]);
for (const node of imported.listChildren()) bundle.addChild(node);
scene.addChild(bundle);
imported.dispose();

await truck.transform(flatten(), join({ filter: node => !node.getName().startsWith('rc_wheel_') }), prune(), unpartition(), draco());
await io.write(output, truck);
