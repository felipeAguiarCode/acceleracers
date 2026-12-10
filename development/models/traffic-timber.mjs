// Original bark grain and end grain for the timber already on the NPC logging truck.
import sharp from 'sharp';

const SIZE = 128;
const jitter = (x, y) => {
  const value = Math.sin(x * 41.3 + y * 73.9) * 14581.73;
  return value - Math.floor(value);
};

async function finishTexture(doc, label, sample) {
  const data = Buffer.alloc(SIZE * SIZE * 3);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const strength = Math.max(0, Math.min(255, sample(x, y)));
    data.fill(strength, (y * SIZE + x) * 3, (y * SIZE + x) * 3 + 3);
  }
  const image = await sharp(data, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 84 }).toBuffer();
  return doc.createTexture(label).setMimeType('image/webp').setImage(image);
}

/** Adjacent triangles on each cut face share their own UV centre, so rings wrap around each trunk separately. */
function endGrain(primitive, vertices) {
  const parent = vertices.map((_, index) => index);
  const root = index => {
    while (parent[index] !== index) index = parent[index];
    return index;
  };
  const indices = primitive.getIndices().getArray();
  for (let i = 0; i < indices.length; i += 3) {
    parent[root(indices[i + 1])] = root(indices[i]);
    parent[root(indices[i + 2])] = root(indices[i]);
  }
  const groups = new Map();
  vertices.forEach(([x, y], index) => {
    const key = root(index);
    const box = groups.get(key) ?? { minX: x, maxX: x, minY: y, maxY: y };
    box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y); box.maxY = Math.max(box.maxY, y);
    groups.set(key, box);
  });
  return vertices.flatMap(([x, y], index) => {
    const { minX, maxX, minY, maxY } = groups.get(root(index));
    return [(x - minX) / Math.max(0.0001, maxX - minX), (y - minY) / Math.max(0.0001, maxY - minY)];
  });
}

export async function textureTimber(doc) {
  const bark = await finishTexture(doc, 'Timber bark', (x, y) => {
    const grain = Math.sin(x * 0.54 + 0.7 * Math.sin(y * Math.PI / 32)) + Math.sin(x * 1.55 + Math.sin(y * Math.PI / 64));
    return 187 + grain * 26 + 34 * (jitter(x, y) - 0.5);
  });
  const rings = await finishTexture(doc, 'Timber end grain', (x, y) => {
    const dx = (x - SIZE * 0.48) / (SIZE / 2);
    const dy = (y - SIZE * 0.53) / (SIZE / 2);
    const radius = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const band = Math.cos(66 * radius + 0.8 * Math.cos(angle * 4) + Math.sin(radius * 20));
    const crack = Math.cos(angle * 6 + radius * 1.8) > 0.999 && radius > 0.55 ? 51 : 0;
    return 225 - 40 * Math.max(0, band) - crack + 20 * (jitter(x, y) - 0.5);
  });
  for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
    const material = primitive.getMaterial();
    const name = material?.getName();
    if (name !== 'woodBark' && name !== 'woodInner') continue;
    const pos = primitive.getAttribute('POSITION');
    const vertices = Array.from({ length: pos.getCount() }, (_, index) => pos.getElement(index, [0, 0, 0]));
    const grain = name === 'woodInner' ? endGrain(primitive, vertices)
      : vertices.flatMap(([x, y, z]) => [(x * 0.55 + y * 0.83) * 1.8, z * 0.86]);
    primitive.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(Float32Array.from(grain)));
    material.setBaseColorTexture(name === 'woodInner' ? rings : bark);
  }
}
