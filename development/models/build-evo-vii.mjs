/** Build the earlier CT9A's front treatment and lamp trim from the credited Evolution IX shell. */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, draco, getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { Color, Matrix4, Ray, Vector3 } from 'three';

const [donor, output] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
await mkdir(output, { recursive: true });
for (const suffix of ['', '-lod']) {
  const doc = await io.read(join(donor, `mitsubishi-lancer-evo-ix${suffix}.glb`));
  await doc.transform(dequantize());
  const root = doc.getRoot(), scene = root.getDefaultScene();
  const { min, max } = getBounds(scene);
  const center = new Vector3((min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2);
  const paint = root.listMaterials().find(mat => mat.getName() === 'rc_paint');
  const green = new Color('#a1ba32');
  paint.setBaseColorFactor([...green.toArray(), 1]).setBaseColorTexture(null);
  const rear = root.listMaterials().find(mat => mat.getName() === 'rear_lens_red');
  rear.setBaseColorTexture(null).setBaseColorFactor([.45,.018,.024,1]);
  const alloy = root.listMaterials().find(mat => mat.getName() === 'Rims_Material');
  alloy.setBaseColorFactor([.24,.27,.31,1]).setMetallicFactor(.65).setRoughnessFactor(.32);
  const fascia = [];
  scene.traverse(node => {
    const matrix = new Matrix4().fromArray(node.getWorldMatrix());
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const material = primitive.getMaterial();
      if (material !== paint && material?.getName() !== 'Grill_Material') continue;
      const p = primitive.getAttribute('POSITION'), indices = primitive.getIndices()?.getArray();
      const points = Array.from({ length: p.getCount() }, (_, i) => new Vector3(...p.getElement(i, [])).applyMatrix4(matrix));
      for (let i = 0; i < (indices?.length ?? points.length); i += 3) {
        const face = [0,1,2].map(index => points[indices?.[i + index] ?? i + index]);
        if (face.every(vertex => vertex.z > center.z + 1.72 && vertex.y < center.y + .73)) fascia.push(face);
      }
    }
  });

  const buffer = root.listBuffers()[0];
  const grille = doc.createMaterial('CT9A inset grille').setBaseColorFactor([.022,.026,.027,1]).setRoughnessFactor(.82);
  const ribs = doc.createMaterial('CT9A grille slats').setBaseColorFactor([.066,.070,.074,1]).setRoughnessFactor(.6);
  const quad = (name, finish, outline, advance) => {
    const ray = new Ray(new Vector3(), new Vector3(0,0,-1)), hit = new Vector3();
    const mesh = doc.createMesh(name);
    const vertices = outline.map(([x,y]) => {
      ray.origin.set(x + center.x, y + center.y, max[2] + .5);
      let z = center.z + 2.035;
      for (const face of fascia) if (ray.intersectTriangle(...face, false, hit)) z = Math.max(z, hit.z);
      return [ray.origin.x, ray.origin.y, z + advance];
    });
    const values = [0,1,2,0,2,3].flatMap(i => vertices[i]);
    const attr = data => doc.createAccessor().setType('VEC3').setArray(new Float32Array(data)).setBuffer(buffer);
    mesh.addPrimitive(doc.createPrimitive().setMaterial(finish).setAttribute('POSITION', attr(values))
      .setAttribute('NORMAL',attr([0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1])));
    scene.addChild(doc.createNode(name).setMesh(mesh));
  };
  // The VII has a shallow, uninterrupted upper grille and a horizontal body-colour bumper bar.
  quad('Evolution VII upper grille', grille, [[-.43,.57],[.43,.57],[.466,.66],[-.466,.66]], .009);
  for (const y of [.592,.617,.642]) {
    quad('Evolution VII grille slat',ribs,[[-.425,y],[.425,y],[.425,y+.004],[-.425,y+.004]],.013);
  }
  quad('Evolution VII bumper crossbar',paint,[[-.55,.472],[.55,.472],[.515,.536],[-.515,.536]],.011);
  await doc.transform(draco({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  await io.write(join(output, `mitsubishi-lancer-evo-vii${suffix}.glb`), doc);
}
