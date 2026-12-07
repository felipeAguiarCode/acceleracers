// Optimise downloaded scenery props that a theme loads and places itself (R357: the wagons of the Ghost Line).
// usage: node development/models/optimize-props.mjs <downloadsDir> <outDir> [id,...]
//   (install the tools once: npm install --prefix development). Each prop's source file, orientation and size live in
//   props.config.mjs. Copy <id>.glb and <id>-lod.glb to dist/assets/environment/ and credit the source (the
//   rosso-assets-licensing skill). Downloads are untrusted data: each in its own folder, read as data, never run.
// Every prop comes out in metres with its length along +Z, centred on X/Z and standing on y = 0, one primitive per
// material, the colour maps as WebP (texSize in the full version, 256 in the LOD), normal maps at 512 (none in the
// LOD), no metal/roughness or occlusion maps, Draco-compressed (the theme's loader has the DRACOLoader of the cars).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { clearNodeTransform, dedup, dequantize, draco, flatten, getBounds, join, prune, simplify, textureCompress, transformMesh, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { PROPS } from './props.config.mjs';

const [srcDir, outDir, only] = process.argv.slice(2);
if (!srcDir || !outDir) {
  console.log('usage: node development/models/optimize-props.mjs <downloadsDir> <outDir> [id,...]');
  process.exit(1);
}
const DROP_EXTENSIONS = ['KHR_materials_transmission', 'KHR_materials_specular', 'KHR_materials_clearcoat', 'KHR_materials_ior', 'KHR_materials_volume', 'KHR_materials_sheen', 'KHR_materials_iridescence', 'KHR_materials_pbrSpecularGlossiness', 'EXT_meshopt_compression', 'KHR_mesh_quantization', 'KHR_texture_transform'];

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'meshopt.decoder': MeshoptDecoder,
});

const sceneOf = doc => doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];

function triangles(doc) {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices();
    n += idx ? idx.getCount() / 3 : prim.getAttribute('POSITION').getCount() / 3;
  }
  return Math.round(n);
}

function prepareMaterials(doc, prop, lod) {
  for (const mat of doc.getRoot().listMaterials()) {
    const transmission = mat.getExtension('KHR_materials_transmission');
    if (transmission && transmission.getTransmissionFactor() > 0.2) {
      mat.setAlphaMode('BLEND');
      const c = mat.getBaseColorFactor();
      mat.setBaseColorFactor([c[0], c[1], c[2], Math.min(c[3], 0.4)]);
    }
    if (mat.getAlphaMode() === 'BLEND' && mat.getBaseColorFactor()[3] >= 0.99) mat.setAlphaMode('MASK').setAlphaCutoff(0.5);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
    // Fully metallic with no map renders black without an environment: a steel look instead.
    if (mat.getMetallicFactor() > 0.6) mat.setMetallicFactor(0.55);
    if (lod) mat.setNormalTexture(null);
  }
  if (prop.dropMats) for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (prop.dropMats.test(prim.getMaterial()?.getName() ?? '')) { mesh.removePrimitive(prim); prim.dispose(); }
  }
}

/** Bake every node's world transform into its (unshared) mesh, turn by `yaw` degrees, then scale and centre. */
function bake(doc, prop) {
  const scene = sceneOf(doc);
  const nodes = [];
  scene.traverse(node => { if (node.getMesh()) nodes.push(node); });
  for (const node of nodes) {
    if (node.getMesh().listParents().filter(parent => parent.propertyType === 'Node').length > 1) node.setMesh(node.getMesh().clone());
    clearNodeTransform(node);
  }
  const a = (prop.yaw ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (const node of nodes) transformMesh(node.getMesh(), [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  const bounds = getBounds(scene);
  // Uniform scale by the length, or by the width and then stretched along its length (a short boxcar made a 40 ft one).
  const scale = prop.width ? prop.width / (bounds.max[0] - bounds.min[0]) : prop.length / (bounds.max[2] - bounds.min[2]);
  const along = prop.width ? prop.length / ((bounds.max[2] - bounds.min[2]) * scale) * scale : scale;
  const cx = (bounds.min[0] + bounds.max[0]) / 2, cz = (bounds.min[2] + bounds.max[2]) / 2, y0 = bounds.min[1];
  const matrix = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, along, 0, -cx * scale, -y0 * scale, -cz * along, 1];
  for (const node of nodes) transformMesh(node.getMesh(), matrix);
}

function indicesOf(prim) {
  const idx = prim.getIndices();
  if (idx) return idx.getArray();
  return Uint32Array.from({ length: prim.getAttribute('POSITION').getCount() }, (_, i) => i);
}

/**
 * Parts built from many small closed pieces (bogies, wheels, bolts) cannot be collapsed by the normal simplifier: cut
 * the primitives of the named materials to a share of their triangles with the topology-blind "sloppy" simplifier.
 */
function sloppyMaterials(doc, rules) {
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? '';
    const rule = rules.find(([re]) => re.test(name));
    const idx = indicesOf(prim);
    const keep = rule ? Math.max(12, Math.round(idx.length / 3 * rule[1])) : 0;
    if (!rule || idx.length / 3 <= keep) continue;
    const pos = prim.getAttribute('POSITION');
    const xyz = new Float32Array(pos.getCount() * 3);
    const v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); xyz.set(v, i * 3); }
    const [out] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(idx), xyz, 3, null, keep * 3, 0.02);
    if (out.length >= 3) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(out)));
  }
}

/**
 * Third-party marks painted into a colour map (a real company's logo or plate): each rect (fractions of the map: x, y,
 * width, height) is replaced by a heavy blur of itself, so the colour stays and nothing can be read.
 */
async function blurMarks(doc, rules) {
  for (const mat of doc.getRoot().listMaterials()) {
    const rects = rules[mat.getName()];
    const texture = mat.getBaseColorTexture();
    if (!rects || !texture) continue;
    const source = Buffer.from(texture.getImage());
    const { width, height } = await sharp(source).metadata();
    const layers = [];
    for (const [x, y, w, h] of rects) {
      const area = { left: Math.round(x * width), top: Math.round(y * height), width: Math.round(w * width), height: Math.round(h * height) };
      layers.push({ input: await sharp(source).extract(area).blur(Math.max(6, area.width / 5)).toBuffer(), left: area.left, top: area.top });
    }
    texture.setImage(new Uint8Array(await sharp(source).composite(layers).png().toBuffer())).setMimeType('image/png');
  }
}

async function reduce(doc, target) {
  let error = 0.0008;
  for (let attempt = 0; attempt < 11 && triangles(doc) > target * 1.12; attempt++) {
    const ratio = Math.max(0.01, target / triangles(doc));
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error }));
    error *= 2.2;
  }
}

async function build(prop, lod) {
  const doc = await io.read(path.join(srcDir, prop.src));
  const before = triangles(doc);
  await doc.transform(dequantize());
  for (const ext of doc.getRoot().listExtensionsUsed()) if (DROP_EXTENSIONS.includes(ext.extensionName)) ext.dispose();
  prepareMaterials(doc, prop, lod);
  await doc.transform(flatten());
  bake(doc, prop);
  await doc.transform(dedup({ keepUniqueNames: true, propertyTypes: ['Accessor', 'Material', 'Texture'] }), join({ keepNamed: false }), weld(), prune());
  if (prop.blur) await blurMarks(doc, prop.blur);
  if (prop.sloppy) sloppyMaterials(doc, prop.sloppy.map(([re, share]) => [re, lod ? share / 3 : share]));
  await reduce(doc, lod ? prop.lodTarget : prop.hiTarget);
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: lod ? 82 : 92, resize: lod ? [256, 256] : [prop.texSize, prop.texSize], slots: /^(?!normalTexture).*$/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [512, 512], slots: /^normalTexture$/ }),
    prune(),
    draco({ method: 'edgebreaker', encodeSpeed: 5, decodeSpeed: 5, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
  );
  const file = path.join(outDir, `${prop.id}${lod ? '-lod' : ''}.glb`);
  await io.write(file, doc);
  const sb = getBounds(sceneOf(doc));
  const materials = doc.getRoot().listMaterials().map(m => m.getName());
  return { id: prop.id, lod, before, after: triangles(doc), bytes: fs.statSync(file).size, size: sb.max.map((x, i) => +(x - sb.min[i]).toFixed(3)), materials };
}

fs.mkdirSync(outDir, { recursive: true });
const results = [];
for (const prop of PROPS) {
  if (only && !only.split(',').includes(prop.id)) continue;
  for (const lod of [false, true]) {
    try {
      const r = await build(prop, lod);
      results.push(r);
      console.log(`${r.id}${lod ? ' LOD' : ''}: ${r.before} -> ${r.after} tris, ${(r.bytes / 1024).toFixed(0)} KB, size ${r.size}, materials ${r.materials.join(', ')}`);
    } catch (error) {
      console.log(`${prop.id}${lod ? ' LOD' : ''}: FAILED ${error.message}`);
    }
  }
}
fs.writeFileSync(path.join(outDir, 'props-stats.json'), JSON.stringify(results, null, 2));
