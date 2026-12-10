// The 1997 3.2-litre NSX retained the original pop-up headlight body.
// Build its revised front under-skirt from Lexyc16's CC BY 4.0 NSX model.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, draco, getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const source = resolve(process.argv[2] ?? 'dist/assets/models');
const output = resolve(process.argv[3] ?? source);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const unit = value => Math.max(0, Math.min(1, value));
await mkdir(output, { recursive: true });
for (const suffix of ['', '-lod']) {
  const doc = await io.read(join(source, `honda-nsx${suffix}.glb`));
  const root = doc.getRoot();
  await doc.transform(dequantize());
  const { min, max } = getBounds(root.getDefaultScene());
  const length = max[2] - min[2];
  const height = max[1] - min[1];
  const changed = new Set();
  for (const node of root.listNodes()) {
    if (node.getName().startsWith('rc_wheel_')) continue;
    const matrix = node.getWorldMatrix();
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      if (!/^(rc_paint|Material\.006)$/.test(primitive.getMaterial()?.getName() ?? '')) continue;
      const position = primitive.getAttribute('POSITION');
      if (changed.has(position)) continue;
      changed.add(position);
      const point = [0, 0, 0];
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, point);
        const y = matrix[1] * point[0] + matrix[5] * point[1] + matrix[9] * point[2] + matrix[13];
        const z = matrix[2] * point[0] + matrix[6] * point[1] + matrix[10] * point[2] + matrix[14];
        const front = unit(1 - (max[2] - z) / (length * 0.12));
        const lower = unit(1 - (y - min[1] - height * 0.1) / (height * 0.19));
        point[1] -= height * 0.043 * front * lower;
        position.setElement(i, point);
      }
    }
  }
  const rim = root.listMaterials().find(material => material.getName() === 'Material.023');
  rim?.setBaseColorFactor([0.72, 0.73, 0.75, 1]).setRoughnessFactor(0.3);
  await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  await io.write(join(output, `honda-nsx-na2${suffix}.glb`), doc);
}
