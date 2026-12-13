import sharp from 'sharp';

/** Bake the moulded flutes and reflector into one small colour map shared by the two lenses. */
export async function flutedHeadlamp(doc, round) {
  const size = 128,
    image = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1,
        v = ((y + 0.5) / size) * 2 - 1;
      const r = round ? Math.hypot(u, v) : Math.max(Math.abs(u), Math.abs(v));
      const flute = (Math.cos((u + 0.037 * Math.sign(v)) * (round ? 26 : 37)) + 1) / 2;
      const nearEdge = Math.min(1, Math.max(0, (r - 0.84) / 0.12));
      const value =
        r > 0.96 ? 92 : Math.round(143 + 30 * flute + 26 * (1 - Math.min(1, r)) + 15 * v - 33 * nearEdge);
      const i = (y * size + x) * 3;
      image[i] = value + 5;
      image[i + 1] = value + 5;
      image[i + 2] = value;
    }
  const texture = doc
    .createTexture('fluted_lamp')
    .setImage(
      await sharp(image, { raw: { width: size, height: size, channels: 3 } })
        .png()
        .toBuffer(),
    )
    .setMimeType('image/png');
  return doc
    .createMaterial('fluted_headlamp_glass')
    .setBaseColorTexture(texture)
    .setMetallicFactor(0.24)
    .setRoughnessFactor(0.26);
}

export function projectLensUV(doc, prim, cx, cy, width, height) {
  const pos = prim.getAttribute('POSITION'),
    data = new Float32Array(pos.getCount() * 2);
  for (let i = 0; i < pos.getCount(); i++) {
    const [x, y] = pos.getElement(i, []);
    data[i * 2] = 0.5 + (Math.abs(x - cx[0]) - cx[1]) / width;
    data[i * 2 + 1] = 0.5 - (y - cy) / height;
  }
  prim.setAttribute(
    'TEXCOORD_0',
    doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0]).setType('VEC2').setArray(data),
  );
}
