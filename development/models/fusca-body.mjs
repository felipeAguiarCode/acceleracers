import sharp from 'sharp';
import { getBounds } from '@gltf-transform/functions';
import { flutedHeadlamp, projectLensUV } from './fluted-headlamp.mjs';
import { registrationPlate } from './compact-registration.mjs';

/** The donor uses four atlases across unrelated parts. Resolve their UVs at build time so
 * the player can repaint the blue panels and the windows, red lenses and trim keep their finishes. */
export async function finishFusca(doc, scene, components, subPrimitive) {
  const bounds = getBounds(scene),
    scale = 4.07 / (bounds.max[2] - bounds.min[2]);
  const centreZ = (bounds.max[2] + bounds.min[2]) / 2;
  const mat = (name, color, metal, rough) =>
    doc.createMaterial(name).setBaseColorFactor(color).setMetallicFactor(metal).setRoughnessFactor(rough);
  const sources = new Map(
    doc
      .getRoot()
      .listMaterials()
      .map((m) => [m.getName(), m]),
  );
  const paint = mat('rc_paint', [1, 1, 1, 1], 0.46, 0.24),
    ivory = mat('fusca_ivory', [0.75, 0.73, 0.65, 1], 0.38, 0.28);
  const glass = mat('fusca_cabin_glass', [0.06, 0.098, 0.12, 0.48], 0.12, 0.14)
    .setAlphaMode('BLEND')
    .setDoubleSided(true);
  const chrome = mat('fusca_chrome', [0.19, 0.21, 0.22, 1], 0.84, 0.22),
    stop = mat('fusca_stop_lens', [0.43, 0.016, 0.01, 1], 0.1, 0.22);
  const head = await flutedHeadlamp(doc, true);
  const plate = await registrationPlate(doc, true);
  const tyre = mat('beetle_tyre', [0.03, 0.03, 0.03, 1], 0, 0.9);
  const pixels = new Map();
  for (const [name, m] of sources) {
    const texture = m.getBaseColorTexture();
    pixels.set(name, await sharp(texture.getImage()).resize(512, 512).ensureAlpha().raw().toBuffer());
    m.setAlphaMode('OPAQUE');
    if (name === 'material_2') {
      // Remove the donor's lettering from the registration plate on its trim sheet.
      const { width, height } = await sharp(texture.getImage()).metadata();
      const blank = Buffer.from(
        `<svg width="${width}" height="${height}"><rect x="27.4%" y="32%" width="18%" height="5.2%" fill="#404043"/></svg>`,
      );
      texture
        .setImage(
          await sharp(texture.getImage())
            .composite([{ input: blank }])
            .png()
            .toBuffer(),
        )
        .setMimeType('image/png');
    }
  }
  const panes = new Map(),
    jobs = [];
  scene.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    for (const prim of mesh.listPrimitives()) {
      if (/^Wheel_[FB]_[LR]/.test(node.getName())) {
        prim.setExtras({ ...prim.getExtras(), rcWheel: true }).setMaterial(tyre);
        continue;
      }
      const src = prim.getMaterial(),
        name = src.getName(),
        image = pixels.get(name);
      if (name === 'material_3') continue; // Seats, dashboard and upholstery.
      const idx = prim.getIndices().getArray(),
        uv = prim.getAttribute('TEXCOORD_0');
      const batches = new Map();
      const append = (m, tris) => {
        if (!batches.has(m)) batches.set(m, []);
        batches.get(m).push(...tris);
      };
      const sample = (t) => {
        const a = uv.getElement(idx[t * 3], []),
          b = uv.getElement(idx[t * 3 + 1], []),
          c = uv.getElement(idx[t * 3 + 2], []);
        const texel = (i) => Math.floor((((((a[i] + b[i] + c[i]) / 3) % 1) + 1) % 1) * 512);
        return image.subarray(4 * (texel(0) + 512 * texel(1)), 4 * (texel(0) + 512 * texel(1)) + 4);
      };
      for (const part of components(prim, 0.00006 / scale)) {
        const [x, y, z] = part.centre.map((v, i) => (v - [0, bounds.min[1], centreZ][i]) * scale);
        const [r, g, b, alpha] = sample(part.tris[Math.floor(part.tris.length / 2)]);
        if (alpha < 165 && y > 1 && b > r + 25) {
          const location =
            Math.abs(x) > 0.5
              ? (x > 0 ? 'left' : 'right') + (z < -0.2 ? 'Quarter' : 'Door')
              : z > 0
                ? 'front'
                : 'back';
          const depth = Math.abs(x) > 0.5 ? Math.abs(x) : Math.abs(z);
          if (!panes.has(location) || depth > panes.get(location).depth)
            panes.set(location, { depth, append, part });
        } else if (node.getName() === 'Rear_3_0' && part.size[0] * scale > 0.35 && z < -1.65) {
          append(plate, part.tris);
        } else if (
          name === 'material_2' &&
          z < -1.55 &&
          Math.abs(x) > 0.48 &&
          y > 0.59 &&
          y < 0.69 &&
          part.size[2] * scale < 0.025
        ) {
          append(stop, part.tris);
        } else if (
          name === 'material_2' &&
          z > 1.65 &&
          y > 0.63 &&
          y < 0.75 &&
          part.size[1] * scale > 0.15 &&
          Math.abs(x) > 0.44
        ) {
          append(head, part.tris);
        } else if (
          name === 'material_2' &&
          Math.abs(r - b) < 13 &&
          Math.abs(r - g) < 13 &&
          r > 160 &&
          part.tris.length < 1000
        ) {
          append(chrome, part.tris);
        } else {
          for (const t of part.tris) {
            const [r, g, b] = sample(t);
            const coated = b > r * 1.25 && g > r * 1.22 && b >= g && b > 65;
            const cream = name === 'material' && r > 145 && Math.max(r, g, b) - Math.min(r, g, b) < 28;
            append(coated ? paint : cream ? ivory : src, [t]);
          }
        }
      }
      jobs.push({ mesh, prim, batches });
    }
  });
  if (panes.size !== 6) throw Error('Expected six Fusca cabin panes, found ' + panes.size);
  for (const { append, part } of panes.values()) append(glass, part.tris);
  for (const { mesh, prim, batches } of jobs) {
    for (const [material, tris] of batches) {
      const part = subPrimitive(doc, prim, tris).setMaterial(material);
      if (material === head)
        projectLensUV(
          doc,
          part,
          [(bounds.min[0] + bounds.max[0]) / 2, 0.543 / scale],
          bounds.min[1] + 0.696 / scale,
          0.247 / scale,
          0.226 / scale,
        );
      if (material === plate) {
        const pos = part.getAttribute('POSITION'),
          lo = pos.getMin([]),
          hi = pos.getMax([]),
          uv = new Float32Array(pos.getCount() * 2);
        for (let i = 0; i < pos.getCount(); i++) {
          const [x, y] = pos.getElement(i, []);
          uv[i * 2] = (hi[0] - x) / (hi[0] - lo[0]);
          uv[i * 2 + 1] = (hi[1] - y) / (hi[1] - lo[1]);
        }
        part.setAttribute(
          'TEXCOORD_0',
          doc.createAccessor().setBuffer(doc.getRoot().listBuffers()[0]).setType('VEC2').setArray(uv),
        );
      }
      mesh.addPrimitive(part);
    }
    mesh.removePrimitive(prim);
    prim.dispose();
  }
}
