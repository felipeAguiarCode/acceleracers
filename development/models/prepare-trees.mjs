// Run from the repository root after installing the development dependencies.
import { readdir } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { join, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const io = new NodeIO();
await MeshoptSimplifier.ready;
const source = 'source-assets/environment';
const forestBelt = new Set(['woodland_pine_1.glb', 'woodland_pine_4.glb', 'woodland_birch_1.glb']);
for (const file of (await readdir(source)).filter(name => /^woodland_.*\.glb$/.test(name))) {
  const doc = await io.read(`${source}/${file}`);
  const material = doc.createMaterial('Foliage and bark').setRoughnessFactor(1).setMetallicFactor(0);
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      const count = part.getAttribute('POSITION').getCount();
      const rgb = part.getMaterial().getBaseColorFactor().slice(0, 3).map(value => Math.round(value * 255));
      const colors = new Uint8Array(count * 3);
      for (let i = 0; i < count; i++) colors.set(rgb, i * 3);
      part.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(colors).setNormalized(true));
      part.setAttribute('TEXCOORD_0', null).setAttribute('NORMAL', null).setMaterial(material);
    }
  }
  await doc.transform(join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.27, error: 0.013 }), prune());
  await io.write(`dist/assets/environment/${file}`, doc);
  if (forestBelt.has(file)) {
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 0.42, error: 0.02 }), prune());
    await io.write(`dist/assets/environment/${file.replace('.glb', '-lod.glb')}`, doc);
  }
}
