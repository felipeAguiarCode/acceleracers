// Compact car summary: scene size, materials (triangles), and every mesh node with world bounds, flagging likely
// wheels (low, near a corner, about as tall as long). usage: node summary.mjs <file> [--all]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
const [file, flag] = process.argv.slice(2);
const doc = await io.read(file);
const root = doc.getRoot();
const scene = root.getDefaultScene() ?? root.listScenes()[0];
const f = a => a.map(v => +v.toFixed(2));
const sb = getBounds(scene);
const size = sb.max.map((v, i) => v - sb.min[i]);
console.log(`scene min ${f(sb.min)} max ${f(sb.max)} size ${f(size)}`);
const tris = prim => { const idx = prim.getIndices(); return (idx ? idx.getCount() : prim.getAttribute('POSITION').getCount()) / 3; };
const mats = new Map();
let total = 0;
for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
  const name = prim.getMaterial()?.getName() ?? '(none)';
  mats.set(name, (mats.get(name) ?? 0) + tris(prim));
  total += tris(prim);
}
console.log(`triangles ${total}; materials: ${[...mats].map(([n, t]) => `${n}:${t}`).join(', ')}`);
for (const mat of root.listMaterials()) {
  const tex = [['base', mat.getBaseColorTexture()], ['normal', mat.getNormalTexture()], ['emissive', mat.getEmissiveTexture()]].filter(([, t]) => t).map(([k, t]) => `${k}=${t.getURI() || t.getName()}`).join(' ');
  console.log(`  mat "${mat.getName()}" color ${f(mat.getBaseColorFactor())} metal ${mat.getMetallicFactor()} rough ${mat.getRoughnessFactor()} alpha ${mat.getAlphaMode()} ${tex}`);
}
// Long axis: the larger horizontal extent.
const longAxis = size[0] > size[2] ? 0 : 2;
const nodes = [];
scene.traverse(node => {
  const mesh = node.getMesh();
  if (!mesh) return;
  const b = getBounds(node);
  const s = b.max.map((v, i) => v - b.min[i]);
  const c = b.min.map((v, i) => (v + b.max[i]) / 2);
  const low = c[1] < sb.min[1] + size[1] * 0.33;
  const roundish = s[1] > 0.12 * size[1] && Math.abs(s[1] - s[longAxis]) < 0.35 * Math.max(s[1], s[longAxis]);
  const corner = Math.abs(c[longAxis] - (sb.min[longAxis] + sb.max[longAxis]) / 2) > size[longAxis] * 0.2;
  const wheel = low && roundish && corner && s[1] < size[1] * 0.6;
  const t = mesh.listPrimitives().reduce((n, p) => n + tris(p), 0);
  const m = [...new Set(mesh.listPrimitives().map(p => p.getMaterial()?.getName() ?? '-'))].join('|');
  nodes.push({ name: node.getName(), wheel, t, m, c: f(c), s: f(s) });
});
console.log(`mesh nodes ${nodes.length}; long axis ${'XYZ'[longAxis]}`);
for (const n of nodes) if (flag === '--all' || n.wheel || /wheel|tire|tyre|rim|whl|rad|disc|brake|caliper/i.test(n.name)) console.log(`${n.wheel ? '*' : ' '} "${n.name}" tris ${n.t} mat ${n.m} c ${n.c} s ${n.s}`);
