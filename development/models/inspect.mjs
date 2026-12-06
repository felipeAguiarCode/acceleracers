// Inspect downloaded car GLBs: materials, textures, triangles, bounds (to find the forward axis).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'meshopt.decoder': MeshoptDecoder,
  });

for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  let tris = 0;
  const matTris = new Map();
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      const n = idx ? idx.getCount() / 3 : (pos ? pos.getCount() / 3 : 0);
      tris += n;
      const m = prim.getMaterial()?.getName() ?? '(none)';
      matTris.set(m, (matTris.get(m) ?? 0) + n);
    }
  }
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const b = getBounds(scene);
  const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(3));
  console.log('\n=== ' + file.split(/[\\/]/).slice(-1)[0]);
  console.log('ext:', root.listExtensionsUsed().map(e => e.extensionName).join(', ') || '-');
  console.log('tris:', Math.round(tris), 'meshes:', root.listMeshes().length, 'nodes:', root.listNodes().length);
  console.log('bounds min', b.min.map(v => +v.toFixed(3)), 'max', b.max.map(v => +v.toFixed(3)), 'size', size);
  console.log('textures:', root.listTextures().map(t => `${t.getName() || t.getURI()} ${t.getMimeType()} ${t.getSize()?.join('x')} ${Math.round(t.getImage()?.byteLength / 1024)}KB`).join(' | ') || '-');
  console.log('materials:');
  for (const mat of root.listMaterials()) {
    const c = mat.getBaseColorFactor().map(v => +v.toFixed(2));
    const tex = mat.getBaseColorTexture() ? ' tex' : '';
    console.log(`  ${JSON.stringify(mat.getName())} color=${c} metal=${mat.getMetallicFactor().toFixed(2)} rough=${mat.getRoughnessFactor().toFixed(2)} alpha=${mat.getAlphaMode()}${tex} tris=${Math.round(matTris.get(mat.getName()) ?? 0)}`);
  }
}
