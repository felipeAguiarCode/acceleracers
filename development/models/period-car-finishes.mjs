import sharp from 'sharp';

/** These two donors share a texture between their position lights, indicators and headlamps.
 * Resolve the rear red glass once in the asset build so only that part brightens when braking. */
export async function finishPeriodCar(doc, id, subPrimitive) {
  const saratoga = id === 'chrysler-saratoga';
  const paint = saratoga && doc.createMaterial('rc_paint').setMetallicFactor(0.42).setRoughnessFactor(0.26);
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const source = prim.getMaterial();
      const panels = saratoga && source.getName() === 'Body';
      if (!panels && source.getName() !== (saratoga ? 'Glass' : 'LampCovers')) continue;
      const texture = source.getBaseColorTexture();
      const pixels = await sharp(texture.getImage()).resize(256, 256).removeAlpha().raw().toBuffer();
      const uv = prim.getAttribute('TEXCOORD_0'), pos = prim.getAttribute('POSITION'), indices = prim.getIndices().getArray();
      const fraction = n => n - Math.floor(n);
      const selected = [], retained = [];
      for (let k = 0; k < indices.length; k += 3) {
        const a = uv.getElement(indices[k], []), b = uv.getElement(indices[k + 1], []), c = uv.getElement(indices[k + 2], []);
        const texel = axis => Math.floor(256 * fraction((a[axis] + b[axis] + c[axis]) / 3));
        const offset = 3 * (texel(0) + 256 * texel(1));
        const r = pixels[offset], g = pixels[offset + 1], blue = pixels[offset + 2];
        const match = panels ? g > 1.34 * r && blue > 1.3 * r
          : pos.getElement(indices[k], [])[2] < (saratoga ? -265 : -173) && r > 100 && r > g * 1.65 && r > blue * 1.7;
        (match ? selected : retained).push(k / 3);
      }
      if (!selected.length) continue;
      const finish = panels ? paint : source.clone().setName('rear_lens_red').setAlphaMode('OPAQUE');
      mesh.addPrimitive(subPrimitive(doc, prim, selected).setMaterial(finish));
      if (retained.length) mesh.addPrimitive(subPrimitive(doc, prim, retained));
      mesh.removePrimitive(prim);
      prim.dispose();
    }
  }
}
