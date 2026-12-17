// Optimise downloaded car models for the game: the pipeline of the realistic cars added from the R34 batch on.
// usage: node development/models/optimize-cars.mjs <downloadsDir> <outDir> [id,...]
//   (install the tools once: npm install --prefix development). Each car's source file, orientation and paint material
//   live in cars.config.mjs: add an entry there for a new car, run it, read the stats line (triangles, size, paint,
//   four wheels), copy <id>.glb and <id>-lod.glb to dist/assets/models/ and register the car (see the rosso-new-car
//   skill). Downloads are untrusted data: each in its own folder, read as data, never run.
// Writes <id>.glb (player/showroom) and <id>-lod.glb. Every model comes out facing +Z with its left at +X, the four
// wheels as nodes "rc_wheel_FL/FR/RL/RR" (pivot at the hub, axle along X, so the game spins them about local X)
// and the body paint renamed "rc_paint". Wheels are found geometrically, whatever the source hierarchy: the tyre
// in each corner sets a wheel zone, and every connected piece of geometry that fits inside a zone joins that wheel.
// Steered front wheels are straightened (axle from the spread of the wheel's vertices).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { clearNodeTransform, compactPrimitive, dedup, dequantize, draco, flatten, getBounds, join, joinPrimitives, prune, simplify, simplifyPrimitive, textureCompress, transformMesh, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { finishPeriodCar } from './period-car-finishes.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { CARS } from './cars.config.mjs';
import { detailUno } from './uno-details.mjs';
import { fitCelicaAlloys, fitClassicSportAlloys, fitCompactWheels } from './compact-wheels.mjs';
import { finishLionsharpRuf } from './ruf-classics.mjs';
import { finishFusca } from './fusca-body.mjs';
import { fitBarchettaLamps } from './barchetta-lamps.mjs';

const [srcDir, outDir, only] = process.argv.slice(2);
const HI_TARGET = 70000;
const LOD_TARGET = 9000;
const HIDDEN_IN_LOD = /interior|seat|belt|steering|chair|clocks|caliper|brake_disc|dash/i;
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

function prepareMaterials(doc, car, lod) {
  for (const mat of doc.getRoot().listMaterials()) {
    const finish = car.materialFinishes?.[mat.getName()];
    if (finish) {
      mat.setBaseColorFactor(finish.color).setMetallicFactor(finish.metallic).setRoughnessFactor(finish.roughness);
      if (finish.untextured) mat.setBaseColorTexture(null).setNormalTexture(null);
      if (finish.opaque) mat.setAlphaMode('OPAQUE').setExtension('KHR_materials_transmission', null);
    }
    const transmission = mat.getExtension('KHR_materials_transmission');
    if (transmission && transmission.getTransmissionFactor() > 0.2) {
      mat.setAlphaMode('BLEND');
      const c = mat.getBaseColorFactor();
      mat.setBaseColorFactor([c[0], c[1], c[2], Math.min(c[3], 0.4)]);
    }
    // "Blended" but fully opaque (a common export slip): sorting artefacts in three.js; a cut-out keeps any holes.
    if (mat.getAlphaMode() === 'BLEND' && mat.getBaseColorFactor()[3] >= 0.99) mat.setAlphaMode('MASK').setAlphaCutoff(0.5);
    if (car.dropEmissive && car.dropEmissive.test(mat.getName())) mat.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
    if (lod) mat.setNormalTexture(null);
    if (car.paint.test(mat.getName())) mat.setName('rc_paint');
    // Neutral blank (e.g. a number plate copied from a film or comic car): no picture, plain off-white.
    if (car.blank && car.blank.test(mat.getName())) mat.setBaseColorTexture(null).setBaseColorFactor([0.92, 0.92, 0.88, 1]).setMetallicFactor(0).setRoughnessFactor(0.6);
  }
  // Decals that must not ship (third-party or fictional brand marks): their primitives go.
  if (car.dropMats || car.trianglesOnly) for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    if (car.dropMats?.test(prim.getMaterial()?.getName() ?? '') || (car.trianglesOnly && prim.getMode() !== 4)) {
      mesh.removePrimitive(prim); prim.dispose();
    }
  }
}

// The Celica shares one UV atlas across its panels, tyres, windows and lamps. The source
// mesh names identify the parts before flattening merges them.
function prepareCelicaAtlas(doc) {
  const atlas = doc.getRoot().listMaterials().find(mat => mat.getName() === 'Material.001');
  const named = name => atlas.clone().setName(name).setAlphaMode('OPAQUE');
  const paint = named('celica_paint').setBaseColorTexture(null).setMetallicFactor(.45).setRoughnessFactor(.24);
  const glass = doc.createMaterial('cabin_windows').setBaseColorFactor([.035, .059, .074, 1])
    .setMetallicFactor(.18).setRoughnessFactor(.14);
  const tyre = named('celica_tyre').setMetallicFactor(0).setRoughnessFactor(.9);
  const rim = named('celica_alloy').setMetallicFactor(.7);
  const rear = named('rear_lens_red').setMetallicFactor(.15);
  for (const { node, prim } of allPrimitives(doc)) {
    const part = node.getName().split('_low_')[0];
    if (/^(door|hood|minihood|roof|wing|trunck|mirror)$/.test(part)) prim.setMaterial(paint);
    else if (/^(front|back|side)wind$/.test(part)) prim.setMaterial(glass);
    else if (/tire$/.test(part)) prim.setMaterial(tyre);
    else if (/disk$/.test(part)) prim.setMaterial(rim);
    else if (part === 'backheadlight' || part === 'stopsignal') prim.setMaterial(rear);
    else if (/^(frontplate|name|symbol)$/.test(part)) node.setMesh(null);
  }
}

function dropHidden(doc, car) {
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    if (HIDDEN_IN_LOD.test(node.getName()) || (car.lodDrop && [node, node.getParentNode()].some(n => n && car.lodDrop.test(n.getName())))) { node.setMesh(null); continue; }
    for (const prim of mesh.listPrimitives()) {
      if (HIDDEN_IN_LOD.test(prim.getMaterial()?.getName() ?? '')) { mesh.removePrimitive(prim); prim.dispose(); }
    }
  }
}

function prepareLaFerrariMaterials(doc) {
  const windows = doc.createMaterial('cabin_windows').setBaseColorFactor([.025, .044, .058, .62])
    .setAlphaMode('BLEND').setMetallicFactor(.15).setRoughnessFactor(.18);
  const covers = doc.createMaterial('headlight_glass').setBaseColorFactor([.56, .63, .70, .20])
    .setAlphaMode('BLEND').setMetallicFactor(.12).setRoughnessFactor(.14);
  const projector = doc.createMaterial('Headlamp projector').setBaseColorFactor([.69, .73, .76, 1])
    .setMetallicFactor(.35).setRoughnessFactor(.22);
  const carbon = doc.createMaterial('laferrari_carbon').setBaseColorFactor([.022, .026, .031, 1])
    .setMetallicFactor(.15).setRoughnessFactor(.38);
  const stop = doc.createMaterial('rear_lens_red').setBaseColorFactor([.35, .018, .012, 1])
    .setMetallicFactor(.08).setRoughnessFactor(.23);
  const marker = doc.createMaterial('mirror_indicator').setBaseColorFactor([.64, .23, .035, 1]).setRoughnessFactor(.28);
  const unlitRed = doc.createMaterial('rear_reflector').setBaseColorFactor([.30, .016, .011, 1]).setRoughnessFactor(.37);
  const badge = doc.createMaterial('laferrari_badge');
  for (const { node, mesh, prim } of allPrimitives(doc)) {
    const name = node.getName();
    const split = (material, keep) => {
      const world = node.getWorldMatrix();
      splitFaces(doc, mesh, prim, material, (x, y, z) => keep(
        world[0] * x + world[4] * y + world[8] * z + world[12],
        world[1] * x + world[5] * y + world[9] * z + world[13],
        world[2] * x + world[6] * y + world[10] * z + world[14],
      ));
    };
    if (name === 'Object_58') {
      prim.setMaterial(windows);
      split(covers, (_x, _y, z) => z > 1.40);
    } else if (name === 'Object_86') prim.setMaterial(projector);
    else if (name === 'Object_24') prim.setMaterial(carbon);
    // The donor assigns body paint or polished metal to parts of the rear diffuser.
    else if (['Object_8', 'Object_22', 'Object_44'].includes(name)) {
      split(carbon, (x, y, z) => Math.abs(x) < .55 && y < .33 && z < -1.62);
    } else if (name === 'Object_28') {
      split(badge, (x, y, z) => Math.abs(x) < .11 && y > .78 && z < -1.93);
    } else if (name === 'Object_34') {
      split(badge, (x, y, z) => Math.abs(x) < .058 && y > .60 && y < .70 && z < -2.135);
    } else if (name === 'Object_62') prim.setMaterial(stop);
    else if (name === 'Object_106') {
      prim.setMaterial(unlitRed);
      split(stop, (x, y) => y > .59 || (Math.abs(x) < .05 && y < .34));
    } else if (name === 'Object_46') prim.setMaterial(marker);
    else if (prim.getMaterial()?.getName() === 'glass_red') prim.setMaterial(unlitRed);
  }
}

/**
 * Skinned meshes (rigid wheels bound to bones) and animations: bake the bind pose into plain geometry, so flatten
 * and the wheel search see where the parts really are (linear blend: sum of weight x joint world x inverse bind).
 */
function bakeSkins(doc) {
  for (const animation of doc.getRoot().listAnimations()) animation.dispose();
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin();
    const mesh = node.getMesh();
    if (!skin || !mesh) continue;
    const joints = skin.listJoints();
    const ibm = skin.getInverseBindMatrices();
    const matrices = joints.map((joint, j) => mul(joint.getWorldMatrix(), ibm ? ibm.getElement(j, new Array(16)) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    // The node's own transform is ignored for skinned meshes: geometry ends up in world space, node at identity.
    const unique = mesh.listParents().filter(parent => parent.propertyType === 'Node').length > 1 ? mesh.clone() : mesh;
    node.setMesh(unique);
    for (const prim of unique.listPrimitives()) {
      compactPrimitive(prim);
      const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL');
      const J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
      if (!J || !W) continue;
      const v = [0, 0, 0], n = [0, 0, 0], j4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v); J.getElement(i, j4); W.getElement(i, w4);
        if (nrm) nrm.getElement(i, n);
        const out = [0, 0, 0], on = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          const w = w4[k]; if (!w) continue;
          const m = matrices[j4[k]];
          for (let a = 0; a < 3; a++) {
            out[a] += w * (m[a] * v[0] + m[4 + a] * v[1] + m[8 + a] * v[2] + m[12 + a]);
            on[a] += w * (m[a] * n[0] + m[4 + a] * n[1] + m[8 + a] * n[2]);
          }
        }
        pos.setElement(i, out);
        if (nrm) { const len = Math.hypot(...on) || 1; nrm.setElement(i, on.map(x => x / len)); }
      }
      prim.setAttribute('JOINTS_0', null).setAttribute('WEIGHTS_0', null);
    }
    node.setSkin(null);
    // World-space geometry: move the node to the scene root at identity.
    node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const parent = node.getParentNode();
    if (parent) { parent.removeChild(node); (doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]).addChild(node); }
  }
  for (const skin of doc.getRoot().listSkins()) skin.dispose();
}

/** Bake every node's world transform into its (unshared) mesh, then turn the whole car by `yaw` degrees. */
function bake(doc, yaw, pitch = 0) {
  const scene = sceneOf(doc);
  const nodes = [];
  scene.traverse(node => { if (node.getMesh()) nodes.push(node); });
  for (const node of nodes) {
    if (node.getMesh().listParents().filter(parent => parent.propertyType === 'Node').length > 1) node.setMesh(node.getMesh().clone());
    clearNodeTransform(node);
    if (pitch) {
      const a = pitch * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      transformMesh(node.getMesh(), [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
    }
  }
  if (!yaw) return;
  const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  // x' = x cos + z sin, z' = -x sin + z cos (column-major).
  const matrix = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  for (const node of nodes) transformMesh(node.getMesh(), matrix);
}

function indicesOf(prim) {
  const idx = prim.getIndices();
  if (idx) return idx.getArray();
  const n = prim.getAttribute('POSITION').getCount();
  return Uint32Array.from({ length: n }, (_, i) => i);
}

/** Connected pieces of a primitive (vertices at the same position count as connected): triangle lists + bounds. */
function components(prim, quantum) {
  const pos = prim.getAttribute('POSITION');
  const n = pos.getCount();
  const parent = new Int32Array(n).map((_, i) => i);
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const seen = new Map();
  const v = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    pos.getElement(i, v);
    const key = `${Math.round(v[0] / quantum)},${Math.round(v[1] / quantum)},${Math.round(v[2] / quantum)}`;
    const other = seen.get(key);
    if (other === undefined) seen.set(key, i); else unite(i, other);
  }
  const idx = indicesOf(prim);
  for (let t = 0; t < idx.length; t += 3) { unite(idx[t], idx[t + 1]); unite(idx[t], idx[t + 2]); }
  const groups = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const root = find(idx[t]);
    let g = groups.get(root);
    if (!g) { g = { tris: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }; groups.set(root, g); }
    g.tris.push(t / 3);
    for (let k = 0; k < 3; k++) {
      pos.getElement(idx[t + k], v);
      for (let a = 0; a < 3; a++) { g.min[a] = Math.min(g.min[a], v[a]); g.max[a] = Math.max(g.max[a], v[a]); }
    }
  }
  return [...groups.values()].map(g => ({ ...g, size: g.max.map((x, a) => x - g.min[a]), centre: g.max.map((x, a) => (x + g.min[a]) / 2) }));
}

function allPrimitives(doc) {
  const out = [];
  sceneOf(doc).traverse(node => { const mesh = node.getMesh(); if (mesh) for (const prim of mesh.listPrimitives()) out.push({ node, mesh, prim }); });
  return out;
}

/** The tyre in each corner: the biggest round, upright, low piece; its box becomes the wheel zone. */
function wheelZones(doc, car, quantum) {
  const b = getBounds(sceneOf(doc));
  const size = b.max.map((x, a) => x - b.min[a]);
  const mid = b.max.map((x, a) => (x + b.min[a]) / 2);
  const best = new Map();
  for (const { prim } of allPrimitives(doc)) {
    if (car.tyre && !car.tyre.test(prim.getMaterial()?.getName() ?? '')) continue;
    for (const c of components(prim, quantum)) {
      const [sx, sy, sz] = c.size;
      const round = Math.abs(sy - sz) < 0.22 * Math.max(sy, sz) && sy > 0.24 * size[1] && sx < 0.9 * sy && sy < 0.75 * size[1];
      const low = c.centre[1] < b.min[1] + 0.5 * size[1];
      const corner = Math.abs(c.centre[0] - mid[0]) > 0.18 * size[0] && Math.abs(c.centre[2] - mid[2]) > 0.18 * size[2];
      if (!round || !low || !corner) continue;
      const key = `${c.centre[2] > mid[2] ? 'F' : 'R'}${c.centre[0] > mid[0] ? 'L' : 'R'}`;
      const score = sy * 1000 + c.tris.length / 1e6;
      if (!best.has(key) || best.get(key).score < score) best.set(key, { score, c });
    }
  }
  return [...best].map(([key, { c }]) => ({ key, centre: c.centre, radius: Math.max(c.size[1], c.size[2]) / 2, half: c.size[0] / 2 }));
}

const insideZone = (c, z) => {
  const r = z.radius * 1.07, half = Math.max(z.half, 0.32 * z.radius) + 0.18 * z.radius;
  return c.min[0] >= z.centre[0] - half && c.max[0] <= z.centre[0] + half
    && c.min[1] >= z.centre[1] - r && c.max[1] <= z.centre[1] + r
    && c.min[2] >= z.centre[2] - r && c.max[2] <= z.centre[2] + r;
};

/** A copy of `prim` keeping only the listed triangles (compacted vertices). */
function subPrimitive(doc, prim, tris) {
  const idx = indicesOf(prim);
  const out = new Uint32Array(tris.length * 3);
  tris.forEach((t, i) => { out[i * 3] = idx[t * 3]; out[i * 3 + 1] = idx[t * 3 + 1]; out[i * 3 + 2] = idx[t * 3 + 2]; });
  const copy = prim.clone();
  copy.setIndices(doc.createAccessor().setType('SCALAR').setArray(out));
  return compactPrimitive(copy);
}

/** Separate parts by their position after the source transforms have been baked. */
function splitFaces(doc, mesh, prim, material, match) {
  const pos = prim.getAttribute('POSITION');
  const indices = indicesOf(prim);
  const picked = [], rest = [];
  const a = [], b = [], c = [];
  for (let i = 0; i < indices.length; i += 3) {
    pos.getElement(indices[i], a);
    pos.getElement(indices[i + 1], b);
    pos.getElement(indices[i + 2], c);
    const x = (a[0] + b[0] + c[0]) / 3;
    const y = (a[1] + b[1] + c[1]) / 3;
    const z = (a[2] + b[2] + c[2]) / 3;
    (match(x, y, z) ? picked : rest).push(i / 3);
  }
  if (!picked.length) return;
  mesh.addPrimitive(subPrimitive(doc, prim, picked).setMaterial(material));
  if (rest.length) mesh.addPrimitive(subPrimitive(doc, prim, rest));
  prim.dispose();
}

function finishClassicVariant(doc, id) {
  const root = doc.getRoot();
  if (id === 'honda-s800') {
    const original = root.listMaterials().find(m => m.getName() === 'EXT_headlight_glass');
    const lens = original.clone().setName('rear_lens_red');
    for (const { mesh, prim } of allPrimitives(doc)) {
      if (prim.getMaterial() === original) splitFaces(doc, mesh, prim, lens, (_x, _y, z) => z < -1.35);
    }
  }
  if (id === 'dodge-viper-acr') {
    const panel = doc.createMaterial('acr_fog_delete').setBaseColorFactor([.025, .027, .030, 1]).setRoughnessFactor(.71);
    for (const { mesh, prim } of allPrimitives(doc)) {
      if (/LightA_Material1|Window_Material1/.test(prim.getMaterial()?.getName() ?? '')) {
        splitFaces(doc, mesh, prim, panel, (x, y, z) => Math.abs(x) > .36 && y < .50 && z > 1.65);
      }
    }
  }
  if (id === 'ruf-ctr') {
    const paint = root.listMaterials().find(m => m.getName() === 'rc_paint');
    const bounds = getBounds(sceneOf(doc));
    const zMid = (bounds.min[2] + bounds.max[2]) / 2;
    const xMid = (bounds.min[0] + bounds.max[0]) / 2;
    const depth = bounds.max[2] - bounds.min[2];
    for (const { mesh, prim } of allPrimitives(doc)) {
      const name = prim.getMaterial()?.getName();
      if (name === 'Material.002') {
        // Body-coloured bumper wraps. Leave the tyres, lower grille and rubber trim on the original material.
        splitFaces(doc, mesh, prim, paint, (x, y, z) => Math.abs(z - zMid) > depth * .395 &&
          Math.abs(x - xMid) > .21 && y > bounds.min[1] + .17 && y < bounds.min[1] + .40);
      }
      if (name !== 'rc_paint') continue;
      const position = prim.getAttribute('POSITION');
      const value = [];
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, value);
        const rear = Math.max(0, Math.min(1, (zMid + .05 - value[2]) / .55));
        const flare = Math.max(0, Math.abs(value[0] - xMid) - .42);
        value[0] -= Math.sign(value[0] - xMid) * flare * rear * .16;
        position.setElement(i, value);
      }
    }
  }
}

/** Rotate a wheel mesh about its centre so its axle lies along X (front wheels exported mid-steer). */
function straighten(mesh) {
  const v = [0, 0, 0];
  let n = 0, mx = 0, mz = 0;
  const pts = [];
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); pts.push(v[0], v[2]); mx += v[0]; mz += v[2]; n++; }
  }
  mx /= n; mz /= n;
  let xx = 0, xz = 0, zz = 0;
  for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - mx, dz = pts[i + 1] - mz; xx += dx * dx; xz += dx * dz; zz += dz * dz; }
  // A wide tyre spreads almost as much across as along: the axis is then a guess, so leave the wheel alone.
  const tr = xx + zz, det = xx * zz - xz * xz, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  if ((tr / 2 + disc) < 1.6 * (tr / 2 - disc)) return 0;
  // Smallest-spread direction in the ground plane = the axle.
  const angle = 0.5 * Math.atan2(2 * xz, xx - zz); // major axis
  let axle = angle + Math.PI / 2;
  while (axle > Math.PI / 2) axle -= Math.PI;
  while (axle <= -Math.PI / 2) axle += Math.PI;
  if (Math.abs(axle) < 4 * Math.PI / 180) return 0;
  // Rotate by `axle` about Y around (mx, mz): x' = x cos + z sin, z' = -x sin + z cos.
  const c = Math.cos(axle), s = Math.sin(axle);
  const tx = mx - (mx * c + mz * s), tz = mz - (-mx * s + mz * c);
  transformMesh(mesh, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, tx, 0, tz, 1]);
  return +(axle * 180 / Math.PI).toFixed(1);
}

// The Evo IX puts the front and rear lenses in one primitive. Keep the brake emission at the rear.
function splitEvoIxLenses(doc) {
  for (const { mesh, prim } of allPrimitives(doc)) {
    const material = prim.getMaterial();
    if (material.getName() !== 'Lights_Material') continue;
    const indices = indicesOf(prim);
    const positions = prim.getAttribute('POSITION');
    const front = [], rear = [];
    for (let i = 0; i < indices.length; i += 3) {
      const z = (positions.getElement(indices[i], [])[2] + positions.getElement(indices[i + 1], [])[2] + positions.getElement(indices[i + 2], [])[2]) / 3;
      (z < -1.3 ? rear : front).push(i / 3);
    }
    if (!rear.length) continue;
    const lens = material.clone().setName('rear_lens_red').setBaseColorFactor([0.48, 0.055, 0.055, 1]);
    mesh.addPrimitive(subPrimitive(doc, prim, rear).setMaterial(lens));
    if (front.length) mesh.addPrimitive(subPrimitive(doc, prim, front));
    prim.dispose();
  }
}

// The Agera's red panels and grey windows share the roof and door atlases.
async function splitAgeraGlass(doc) {
  const glass = doc.createMaterial('Agera_cabin_glass').setBaseColorFactor([0.032, 0.046, 0.055, 1]).setRoughnessFactor(0.16);
  for (const { mesh, prim } of allPrimitives(doc)) {
    const image = prim.getMaterial()?.getBaseColorTexture();
    if (!image || !['Mat_Roof', 'Mat_Door'].includes(prim.getMaterial().getName())) continue;
    const { data, info } = await sharp(image.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const uv = prim.getAttribute('TEXCOORD_0');
    const indices = indicesOf(prim);
    const windows = [], panels = [];
    for (let i = 0; i < indices.length; i += 3) {
      const points = Array.from(indices.slice(i, i + 3), vertex => uv.getElement(vertex, []));
      const centre = axis => points.reduce((sum, point) => sum + point[axis], 0) / 3;
      const x = Math.floor(centre(0) * info.width), y = Math.floor(centre(1) * info.height);
      const at = (y * info.width + x) * info.channels;
      const red = data[at], green = data[at + 1], blue = data[at + 2];
      const grey = red > 60 && red < 126 && Math.max(red, green, blue) - Math.min(red, green, blue) < 5;
      (grey ? windows : panels).push(i / 3);
    }
    if (!windows.length || !panels.length) throw new Error('Missing Agera window regions on ' + prim.getMaterial().getName());
    mesh.addPrimitive(subPrimitive(doc, prim, windows).setMaterial(glass));
    mesh.addPrimitive(subPrimitive(doc, prim, panels));
    prim.dispose();
  }
}

function extractWheels(doc, car) {
  const scene = sceneOf(doc);
  const b = getBounds(scene);
  const quantum = Math.max(...b.max.map((x, a) => x - b.min[a])) * 2e-5;
  const zones = wheelZones(doc, car, quantum);
  if (zones.length !== 4) throw new Error(`${car.id}: found ${zones.length} wheel zones (${zones.map(z => z.key).join(',')})`);
  const parts = new Map(zones.map(z => [z.key, []]));
  for (const { mesh, prim } of allPrimitives(doc)) {
    // Models with complete authored wheel groups also have fixed brake and arch pieces inside each zone.
    if (car.wheelsFromGroupsOnly && !prim.getExtras()?.rcWheel) continue;
    if (car.wheelMaterials && !car.wheelMaterials.test(prim.getMaterial()?.getName() ?? '')) continue;
    const comps = components(prim, quantum);
    const keep = [];
    const taken = new Map();
    // A piece of one of the source's own wheel groups (wheelParents) goes to the nearest wheel whole.
    const nearest = c => zones.reduce((a, z) => (Math.hypot(c.centre[0] - z.centre[0], c.centre[2] - z.centre[2]) < Math.hypot(c.centre[0] - a.centre[0], c.centre[2] - a.centre[2]) ? z : a));
    const grouped = prim.getExtras()?.rcWheel === true || (car.groupWheelMaterials && car.wheelMaterials?.test(prim.getMaterial()?.getName() ?? ''));
    for (const c of comps) {
      const zone = grouped ? nearest(c) : zones.find(z => insideZone(c, z));
      if (zone) { if (!taken.has(zone.key)) taken.set(zone.key, []); taken.get(zone.key).push(...c.tris); } else keep.push(...c.tris);
    }
    if (!taken.size) continue;
    for (const [key, tris] of taken) parts.get(key).push(subPrimitive(doc, prim, tris));
    if (keep.length) {
      const rest = subPrimitive(doc, prim, keep);
      mesh.removePrimitive(prim).addPrimitive(rest);
    } else mesh.removePrimitive(prim);
    prim.dispose();
  }
  const found = [];
  for (const zone of zones) {
    const mesh = doc.createMesh(`rc_wheel_${zone.key}`);
    const primitives = parts.get(zone.key);
    if (car.joinWheels) {
      const batches = new Map();
      for (const prim of primitives) {
        const key = [prim.getMaterial()?.getName(), ...prim.listSemantics().sort()].join('|');
        if (!batches.has(key)) batches.set(key, []);
        batches.get(key).push(prim);
      }
      for (const batch of batches.values()) {
        if (batch.length === 1) mesh.addPrimitive(batch[0]);
        else {
          mesh.addPrimitive(joinPrimitives(batch));
          batch.forEach(prim => prim.dispose());
        }
      }
    } else for (const prim of primitives) mesh.addPrimitive(prim);
    const steer = zone.key.startsWith('F') && !car.wheelsFromGroupsOnly ? straighten(mesh) : 0;
    const node = doc.createNode(`rc_wheel_${zone.key}`).setMesh(mesh);
    const wb = getBounds(node);
    const centre = wb.min.map((x, a) => (x + wb.max[a]) / 2);
    transformMesh(mesh, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -centre[0], -centre[1], -centre[2], 1]);
    node.setTranslation(centre);
    scene.addChild(node);
    found.push({ key: zone.key, centre: centre.map(x => +x.toFixed(3)), size: wb.max.map((x, a) => +(x - wb.min[a]).toFixed(3)), steer, prims: mesh.listPrimitives().length });
  }
  for (const { prim } of allPrimitives(doc)) if (prim.getExtras()?.rcWheel) { const { rcWheel, ...rest } = prim.getExtras(); prim.setExtras(rest); }
  // Empty meshes / nodes left behind.
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (mesh && !mesh.listPrimitives().length) node.setMesh(null); }
  return found;
}

/**
 * Tyres built from thousands of separate tread blocks cannot be collapsed by the normal simplifier (each block is a
 * closed shape). For the LOD only, cut each wheel down with the topology-blind "sloppy" simplifier.
 */
function sloppyWheels(doc, perWheel, car = {}) {
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getName().startsWith('rc_wheel_') || !node.getMesh()) continue;
    const prims = node.getMesh().listPrimitives();
    const total = prims.reduce((n, prim) => n + indicesOf(prim).length / 3, 0);
    for (const prim of prims) {
      const idx = indicesOf(prim);
      const share = Math.max(12, Math.round(perWheel * (idx.length / 3) / total));
      if (idx.length / 3 <= share) continue;
      const pos = prim.getAttribute('POSITION');
      const xyz = new Float32Array(pos.getCount() * 3);
      const v = [0, 0, 0];
      for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); xyz.set(v, i * 3); }
      const [out] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(idx), xyz, 3, null, share * 3, car.sloppyError ?? 0.02);
      if (out.length >= 3) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(out)));
    }
  }
}

/** Simplify expendable detail before sharing the triangle budget with the body and optics. */
function sloppyMaterials(doc, rules) {
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? '';
    const rule = rules.find(([re]) => re.test(name));
    const idx = indicesOf(prim);
    if (!rule || idx.length / 3 <= rule[1]) continue;
    const pos = prim.getAttribute('POSITION');
    const xyz = new Float32Array(pos.getCount() * 3);
    const v = [0, 0, 0];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); xyz.set(v, i * 3); }
    const [out] = MeshoptSimplifier.simplifySloppy(Uint32Array.from(idx), xyz, 3, null, rule[1] * 3, rule[2] ?? 0.02);
    if (out.length >= 3) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(out)));
  }
}

async function reduce(doc, target, keepDetail) {
  let error = 0.0008;
  for (let attempt = 0; attempt < 11 && triangles(doc) > target * 1.12; attempt++) {
    const ratio = Math.max(0.01, target / triangles(doc));
    const options = { simplifier: MeshoptSimplifier, ratio, error };
    if (keepDetail) {
      await MeshoptSimplifier.ready;
      for (const { prim } of allPrimitives(doc)) {
        if (keepDetail.test(prim.getMaterial()?.getName() ?? '')) continue;
        simplifyPrimitive(prim, options);
        if (!prim.getIndices().getCount()) prim.dispose();
      }
    } else await doc.transform(simplify(options));
    error *= 2.2;
  }
}

async function build(car, lod) {
  const doc = await io.read(path.join(srcDir, car.src));
  const before = triangles(doc);
  await doc.transform(dequantize());
  for (const ext of doc.getRoot().listExtensionsUsed()) if (DROP_EXTENSIONS.includes(ext.extensionName)) ext.dispose();
  if (car.id === 'toyota-celica-supra') prepareCelicaAtlas(doc);
  if (car.id === 'koenigsegg-agera-rs') await splitAgeraGlass(doc);
  if (car.id === 'ferrari-laferrari') prepareLaFerrariMaterials(doc);
  const lionsharpRuf = car.id === 'ruf-btr' || car.id === 'ruf-scr';
  if (lionsharpRuf) {
    // Drop the donor's Turbo badge, crest base and the loose mesh above the roof.
    for (const node of doc.getRoot().listNodes()) if (/^Object_(61|63|76)$/.test(node.getName())) node.setMesh(null);
  }
  prepareMaterials(doc, car, lod);
  // Bake the closed doors, bonnet and engine cover of the Fusca in their rest pose.
  if (car.id === 'volkswagen-fusca') for (const clip of doc.getRoot().listAnimations()) clip.dispose();
  if (lod) dropHidden(doc, car);
  bakeSkins(doc);
  // The source's own wheel groups (R263): tag their primitives before flatten loses the hierarchy.
  if (car.wheelParents) sceneOf(doc).traverse(node => {
    if (!node.getMesh() || !car.wheelParents.test(node.getParentNode()?.getName() ?? '')) return;
    for (const prim of node.getMesh().listPrimitives()) prim.setExtras({ ...prim.getExtras(), rcWheel: true });
  });
  await doc.transform(flatten());
  bake(doc, car.yaw, car.pitch);
  if (['honda-s800', 'dodge-viper-acr', 'ruf-ctr'].includes(car.id)) finishClassicVariant(doc, car.id);
  if (lionsharpRuf) await finishLionsharpRuf(doc, car.id, allPrimitives, splitFaces, subPrimitive);
  if (car.id === 'mitsubishi-lancer-evo-ix') splitEvoIxLenses(doc);
  if (car.id === 'toyota-trueno-zenki' || car.id === 'chrysler-saratoga') await finishPeriodCar(doc, car.id, subPrimitive);
  if (car.id === 'volkswagen-fusca') await finishFusca(doc, sceneOf(doc), components, subPrimitive);
  if (car.id === 'fiat-uno') await detailUno(doc, sceneOf(doc), subPrimitive);
  if (car.id === 'toyota-86-gt') {
    // The six cabin panes are black patches on the trim atlas. The material called glass
    // in this export only covers the lights. Keep the narrow rubber surrounds on the atlas.
    const bounds = getBounds(sceneOf(doc));
    const scale = 4.24 / (bounds.max[2] - bounds.min[2]);
    const glass = doc.createMaterial('cabin_windows').setBaseColorFactor([.026, .046, .06, 1])
      .setMetallicFactor(.18).setRoughnessFactor(.15);
    let panes = 0;
    for (const { mesh, prim } of allPrimitives(doc)) {
      if (prim.getMaterial()?.getName() !== 'details.001') continue;
      const parts = components(prim, .000001 / scale);
      const windows = parts.filter(p => (p.min[1] - bounds.min[1]) * scale > .82 &&
        p.size[1] * scale > .16 && p.size[2] * scale > .29 && p.size[2] * scale < 1.3);
      if (!windows.length) continue;
      mesh.addPrimitive(subPrimitive(doc, prim, windows.flatMap(p => p.tris)).setMaterial(glass));
      const trim = parts.filter(p => !windows.includes(p));
      if (trim.length) mesh.addPrimitive(subPrimitive(doc, prim, trim.flatMap(p => p.tris)));
      mesh.removePrimitive(prim);
      prim.dispose();
      panes += windows.length;
    }
    if (panes !== 6) throw Error('Expected six GT86 cabin panes, found ' + panes);
  }
  if (car.id === 'ferrari-dino-gts') {
    // The source puts both broad roll-up door panes in carpaint. The narrow pillars beside them are painted trim.
    const glass = doc.getRoot().listMaterials().find(material => material.getName() === 'glass');
    let panes = 0;
    for (const { mesh, prim } of allPrimitives(doc)) {
      if (prim.getMaterial()?.getName() !== 'rc_paint') continue;
      const parts = components(prim, 1e-4);
      const windows = parts.filter(p => Math.abs(p.centre[0]) > 40 && p.min[1] > 50 && p.max[1] < 77
        && p.min[2] > -43 && p.max[2] < 0 && p.size[2] > 35);
      if (!windows.length) continue;
      const body = parts.filter(part => !windows.includes(part));
      mesh.addPrimitive(subPrimitive(doc, prim, body.flatMap(part => part.tris)));
      mesh.addPrimitive(subPrimitive(doc, prim, windows.flatMap(part => part.tris)).setMaterial(glass));
      mesh.removePrimitive(prim);
      prim.dispose();
      panes += windows.length;
    }
    if (!glass || panes !== 2) throw new Error('Expected the two Dino GTS door panes and cabin glass material.');
  }
  if (car.bodyHalfWidth) {
    for (const { mesh, prim } of allPrimitives(doc)) {
      const parts = components(prim, 1e-5);
      const body = parts.filter(part => Math.abs(part.centre[0]) < car.bodyHalfWidth);
      if (body.length === parts.length) continue;
      if (body.length) mesh.addPrimitive(subPrimitive(doc, prim, body.flatMap(part => part.tris)));
      mesh.removePrimitive(prim);
      prim.dispose();
    }
  }
  const wheels = extractWheels(doc, car);
  const isWheel = node => node.getName().startsWith('rc_wheel_');
  await doc.transform(dedup({ keepUniqueNames: true, propertyTypes: ['Accessor', 'Material', 'Texture'] }), join({ keepNamed: false, filter: node => !isWheel(node) }), weld(), prune());
  const wheelBudget = lod ? car.sloppyWheels : car.playerWheelBudget;
  if (wheelBudget) sloppyWheels(doc, wheelBudget, car);
  const materialBudgets = lod ? car.sloppyMats : car.playerSloppyMats;
  if (materialBudgets) sloppyMaterials(doc, materialBudgets);
  await reduce(doc, lod ? (car.lodTarget ?? LOD_TARGET) : (car.hiTarget ?? HI_TARGET), car.keepDetail);
  if (car.id === 'volkswagen-fusca' || car.id === 'fiat-uno') {
    await fitCompactWheels(doc, car.id === 'volkswagen-fusca', lod);
    await doc.transform(weld(), prune());
  }
  if (car.id === 'ferrari-166mm') fitBarchettaLamps(doc);
  if (car.id === 'toyota-celica-supra') { fitCelicaAlloys(doc, lod); await doc.transform(weld(), prune()); }
  if (car.id === 'dodge-viper-acr' || car.id === 'ruf-ctr' || car.id === 'ruf-btr') {
    const acr = car.id === 'dodge-viper-acr';
    fitClassicSportAlloys(doc, acr, lod, acr ? 'acr' : car.id === 'ruf-btr' ? 'btr' : 'ctr');
    await doc.transform(weld(), prune());
  }
  if (car.id === 'nissan-350z' || car.id === 'toyota-mark-ii') {
    const fairlady = car.id === 'nissan-350z';
    fitClassicSportAlloys(doc, false, lod, fairlady ? '350z' : 'jzx100', fairlady ? 'Pneu' : 'rezina');
    await doc.transform(weld(), prune());
  }
  if (car.id === 'bmw-m3-e46') { fitClassicSportAlloys(doc, true, lod, 'e46', 'tire-low'); await doc.transform(weld(), prune()); }
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: lod ? [car.lodTexSize ?? 128, car.lodTexSize ?? 128] : [car.texSize, car.texSize], slots: /^(?!normalTexture).*$/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 80, resize: [256, 256], slots: /^normalTexture$/ }),
    prune(),
    draco({ method: 'edgebreaker', encodeSpeed: 5, decodeSpeed: 5, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
  );
  const file = path.join(outDir, `${car.id}${lod ? '-lod' : ''}.glb`);
  await io.write(file, doc);
  const scene = sceneOf(doc);
  const sb = getBounds(scene);
  const materials = doc.getRoot().listMaterials().map(m => m.getName());
  return { id: car.id, lod, before, after: triangles(doc), bytes: fs.statSync(file).size, size: sb.max.map((x, a) => +(x - sb.min[a]).toFixed(3)), min: sb.min.map(x => +x.toFixed(2)), wheels, nodes: scene.listChildren().length, paint: materials.includes('rc_paint') };
}

fs.mkdirSync(outDir, { recursive: true });
const results = [];
for (const car of CARS) {
  if (only && !only.split(',').includes(car.id)) continue;
  for (const lod of car.traffic ? [true] : [false, true]) {
    try {
      const r = await build(car, lod);
      results.push(r);
      console.log(`${r.id}${lod ? ' LOD' : ''}: ${r.before} -> ${r.after} tris, ${(r.bytes / 1024).toFixed(0)} KB, size ${r.size}, paint ${r.paint}, wheels ${r.wheels.map(w => `${w.key}@${w.centre}/${w.size}${w.steer ? ` steer ${w.steer}°` : ''} (${w.prims})`).join(' ')}`);
    } catch (error) {
      console.log(`${car.id}${lod ? ' LOD' : ''}: FAILED ${error.message}`);
    }
  }
}
fs.writeFileSync(path.join(outDir, 'stats.json'), JSON.stringify(results, null, 2));
