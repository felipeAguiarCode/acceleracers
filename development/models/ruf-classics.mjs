import sharp from 'sharp';

/** The BTR Widebody and the SCR use two period finishes on the Lionsharp 930 shell. */
export async function finishLionsharpRuf(doc, id, allPrimitives, splitFaces, subPrimitive) {
  const materials = doc.getRoot().listMaterials();
  const paint = materials.find(mat => mat.getName() === 'rc_paint');
  const lamps = materials.find(mat => mat.getName() === '930_lights');
  const texture = lamps.getBaseColorTexture();
  const size = 256;
  const pixels = await sharp(texture.getImage()).resize(size, size).removeAlpha().raw().toBuffer();
  const redLens = lamps.clone().setName('rear_lens_red').setAlphaMode('OPAQUE').setBaseColorFactor([1, 1, 1, 1]);
  const btr = id === 'ruf-btr';
  if (!btr) {
    const rim = materials.find(mat => mat.getName() === '930_rim');
    rim.setBaseColorFactor([1, .68, .32, 1]);
  }
  let rearTriangles = 0;
  for (const { mesh, prim } of allPrimitives(doc)) {
    const material = prim.getMaterial();
    if (btr && material.getName() === '930_plastics') {
      // Keep the black centre strip and bellows and paint the endcaps on the BTR's wider bumpers.
      splitFaces(doc, mesh, prim, paint, (x, y, z) => Math.abs(x) > .72 && y > .38 && y < .65 && (z < -1.98 || z > 2.38));
    }
    if (material !== lamps) continue;
    const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0');
    const indices = prim.getIndices().getArray();
    const coloured = [], rest = [];
    const x = [0, 0, 0], st = [0, 0];
    for (let triangle = 0; triangle < indices.length / 3; triangle++) {
      let px = 0, py = 0, pz = 0, u = 0, v = 0;
      for (const index of indices.subarray(triangle * 3, triangle * 3 + 3)) {
        pos.getElement(index, x);
        uv.getElement(index, st);
        px += x[0] / 3; py += x[1] / 3; pz += x[2] / 3;
        u += st[0] / 3; v += st[1] / 3;
      }
      const tx = Math.floor((u - Math.floor(u)) * size), ty = Math.floor((v - Math.floor(v)) * size);
      const offset = 3 * (ty * size + tx);
      const [r, g, b] = pixels.subarray(offset, offset + 3);
      const red = r > 68 && r > 1.9 * g && r > 1.7 * b;
      (pz < -1.68 && py > .48 && Math.abs(px) > .49 && red ? coloured : rest).push(triangle);
    }
    if (!coloured.length) continue;
    rearTriangles += coloured.length;
    mesh.addPrimitive(subPrimitive(doc, prim, coloured).setMaterial(redLens));
    if (rest.length) mesh.addPrimitive(subPrimitive(doc, prim, rest));
    mesh.removePrimitive(prim);
    prim.dispose();
  }
  if (!rearTriangles) throw Error('The red stop lenses were not found on the 930 donor.');
}
