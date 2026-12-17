// Fit open headlamps onto the original game-ready models. Run against a clean set of input GLBs.
// node --import tsx development/models/open-pop-up-lamps.mjs <input> <output> [id,...]
import { mkdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, draco, getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { Color, Matrix4, Vector3 } from 'three';
import { CARS } from '../../src/game.ts';

// Metres in car space. The last parameter selects the OEM lens arrangement. `native` describes a lens
// seating on the donor's already raised housing, so its original stamping and trim stay in place.
const profiles = {
  f40: { x: .674, z: 1.754, hinge: 1.512, width: .275, rise: .092, sweep: .018, paint: 'material' },
  'ferrari-testarossa': { x: .531, z: 2.044, hinge: 1.807, width: .294, rise: .104, sweep: .025 },
  'ferrari-512tr': { x: .550, z: 2.053, hinge: 1.809, width: .306, rise: .111, sweep: .026, lenses: 'twin' },
  'ferrari-288gto': { x: .578, z: 1.902, hinge: 1.710, width: .196, rise: .092, sweep: .011 },
  'honda-nsx': { x: .611, z: 1.912, hinge: 1.572, width: .250, rise: .065, sweep: .017 },
  'honda-nsx-na2': { x: .614, z: 1.924, hinge: 1.584, width: .252, rise: .065, sweep: .017 },
  'mazda-mx5-na': { x: .506, z: 1.749, hinge: 1.468, width: .232, rise: .147, sweep: .019, lenses: 'round' },
  'mazda-rx7-fc': { x: .553, z: 1.984, hinge: 1.640, width: .268, rise: .111, sweep: .016 },
  'mazda-rx7-fd': { x: .610, z: 1.878, hinge: 1.620, width: .245, rise: .099, sweep: .021 },
  'mazda-rx7-street': { x: .622, z: 1.891, hinge: 1.617, width: .247, rise: .096, sweep: .024 },
  'toyota-mr2': { x: .521, z: 1.823, hinge: 1.572, width: .239, rise: .064, sweep: .014 },
  'toyota-2000gt': { x: .483, z: 1.797, hinge: 1.551, width: .233, rise: .149, sweep: .013, lenses: 'round' },
  'toyota-celica-supra': { x: .543, z: 2.122, hinge: 1.869, width: .251, rise: .113, sweep: .012 },
  'lamborghini-countach': { x: .621, z: 1.841, hinge: 1.651, width: .320, rise: .122, sweep: .013, lenses: 'twin' },
  'lamborghini-countach-qv': { x: .659, z: 1.706, hinge: 1.548, width: .341, rise: .119, sweep: .012, lenses: 'twin' },
  'lamborghini-diablo': { x: .641, z: 1.970, hinge: 1.738, width: .290, rise: .111, sweep: .028, lenses: 'twin', paint: 'Body_01_MAT' },
  'nissan-180sx': { x: .496, z: 2.072, width: .199, sweep: .019, native: [.570, .704] },
  'nissan-240sx': { x: .521, z: 2.053, width: .181, sweep: .014, native: [.633, .754] },
  'toyota-ae86': { x: .497, z: 1.965, width: .222, sweep: .015, native: [.547, .707] },
  'toyota-trueno-zenki': { x: .514, z: 2.000, width: .201, sweep: .010, native: [.633, .768] },
};
const [from, to, only] = process.argv.slice(2);
if (!from || !to) throw new Error('Provide a clean input directory and a separate output directory.');
const selected = only ? only.split(',') : Object.keys(profiles);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});

/** Sample the existing hood at the footprint corners, including the rear edge of the adjoining fender. */
function hood(scene, normalize, spec) {
  const triangles = [];
  scene.traverse(node => {
    const transform = normalize.clone().multiply(new Matrix4().fromArray(node.getWorldMatrix()));
    for (const part of node.getMesh()?.listPrimitives() ?? []) {
      const position = part.getAttribute('POSITION');
      const indices = part.getIndices()?.getArray();
      const points = Array.from({ length: position.getCount() }, (_, i) =>
        new Vector3().fromArray(position.getElement(i, [])).applyMatrix4(transform));
      for (let i = 0; i < (indices?.length ?? points.length); i += 3) {
        const a = points[indices?.[i] ?? i], b = points[indices?.[i + 1] ?? i + 1], c = points[indices?.[i + 2] ?? i + 2];
        if (Math.max(a.z, b.z, c.z) < spec.hinge - .04 || Math.min(a.z, b.z, c.z) > spec.z + .04) continue;
        const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
        if (Math.abs(area) > 1e-7) triangles.push({ a, b, c, area });
      }
    }
  });
  function at(x, z) {
    let height = -Infinity;
    for (const { a, b, c, area } of triangles) {
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area;
      const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) height = Math.max(height, u * a.y + v * b.y + (1 - u - v) * c.y);
    }
    return height;
  }
  return (x, z) => {
    const direct = at(x, z);
    if (Number.isFinite(direct)) return direct;
    const nearby = Math.max(at(x - .016, z), at(x + .016, z), at(x, z - .022));
    if (!Number.isFinite(nearby)) throw new Error(`Missing hood under ${x.toFixed(3)}, ${z.toFixed(3)}`);
    return nearby;
  };
}

function buildPod(doc, scene, toModel, spec, side, surface, ground, materials) {
  const { paint, bezel, lens, flutes } = materials;
  const name = `${side < 0 ? 'RH' : 'LH'} pop-up headlamp`;
  const mesh = doc.createMesh(name);
  const buffer = doc.getRoot().listBuffers()[0];
  const geometry = new Map();
  function triangles(material, vertices, faces) {
    if (!geometry.has(material)) geometry.set(material, { positions: [], normals: [] });
    const { positions, normals } = geometry.get(material);
    for (const face of faces) {
      const [a, b, c] = face.map(i => new Vector3(...vertices[i]).applyMatrix4(toModel));
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (const point of [a, b, c]) {
        positions.push(...point.toArray());
        normals.push(...normal.toArray());
      }
    }
  }
  const quad = (material, a, b, c, d) => triangles(material, [a, b, c, d], [[0, 1, 2], [0, 2, 3]]);
  const center = side * spec.x, half = spec.width / 2;
  const top = spec.native ? spec.native[1] : ground + spec.rise;
  const bottom = spec.native ? ground : ground - .017;
  const trim = spec.native ? .003 : .010;
  const rake = spec.native ? 0 : .019;
  const local = (x, y, depth = 0) => [center + x, y,
    spec.z - side * (spec.sweep ?? 0) * x / half + depth - rake * (y - bottom) / (top - bottom)];
  const inset = spec.native ? .004 : .012;
  const bezelLeft = -half + inset, bezelRight = half - inset;
  const bezelBottom = bottom + trim, bezelTop = top - trim;

  if (!spec.native) {
    const topEdge = x => local(x, top - side * x * .02);
    const foot = x => local(x, Math.min(ground - .010, surface(center + x, spec.z - .028) - .008));
    const heel = (x, offset = 0) => [center + x, surface(center + x, spec.hinge) + offset, spec.hinge];
    const left = -half, right = half;
    // Painted lid and cheeks overlap the donor body by only a few millimetres at the seam.
    quad(paint, topEdge(left), topEdge(right), heel(right, .004), heel(left, .004));
    quad(paint, topEdge(left), heel(left, .004), heel(left, -.022), foot(left));
    quad(paint, topEdge(right), foot(right), heel(right, -.022), heel(right, .004));
    // Connect the car-coloured lip to every bezel edge. It closes the housing at oblique viewing angles.
    const border = [local(bezelLeft, bezelBottom, .002), local(bezelRight, bezelBottom, .002),
      local(bezelRight, bezelTop, .002), local(bezelLeft, bezelTop, .002)];
    quad(paint, foot(left), foot(right), border[1], border[0]);
    quad(paint, foot(right), topEdge(right), border[2], border[1]);
    quad(paint, topEdge(right), topEdge(left), border[3], border[2]);
    quad(paint, topEdge(left), foot(left), border[0], border[3]);
  }

  quad(bezel, local(bezelLeft, bezelBottom, .002), local(bezelRight, bezelBottom, .002),
    local(bezelRight, bezelTop, .002), local(bezelLeft, bezelTop, .002));

  const midpoint = (bezelBottom + bezelTop) / 2;
  const trimWidth = spec.native ? .003 : .007;
  const faceTop = bezelTop - trimWidth, faceBottom = bezelBottom + trimWidth;
  const faceLeft = bezelLeft + trimWidth, faceRight = bezelRight - trimWidth;
  const lampDepth = .005;
  if (spec.lenses === 'round' || spec.lenses === 'twin') {
    const count = spec.lenses === 'round' ? 1 : 2;
    const radius = Math.min((bezelTop - bezelBottom) * .48, (half - inset) / (count + .12));
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? 0 : (i === 0 ? -1 : 1) * half * .47;
      const ring = (r, depth) => Array.from({ length: 24 }, (_, j) => {
        const phi = j * Math.PI / 12;
        return local(x + Math.cos(phi) * r, midpoint + Math.sin(phi) * r, depth);
      });
      const outer = ring(radius, lampDepth), glass = ring(radius - .004, lampDepth + .002);
      const faces = outer.flatMap((_, j) => [[j, (j + 1) % 24, (j + 1) % 24 + 24], [j, (j + 1) % 24 + 24, j + 24]]);
      triangles(flutes, [...outer, ...glass], faces);
      triangles(lens, [local(x, midpoint, lampDepth + .006), ...glass], glass.map((_, j) => [0, j + 1, (j + 1) % 24 + 1]));
    }
  } else {
    quad(lens, local(faceLeft, faceBottom, lampDepth), local(faceRight, faceBottom, lampDepth),
      local(faceRight, faceTop, lampDepth), local(faceLeft, faceTop, lampDepth));
    // Four faint pressed-glass fillets, inset from the bezel. Keep them in the same mesh across LODs.
    for (const share of [.20, .40, .60, .80]) {
      const x = faceLeft + (faceRight - faceLeft) * share;
      quad(flutes, local(x, faceBottom + .004, .006), local(x + .0025, faceBottom + .004, .006),
        local(x + .0025, faceTop - .004, .006), local(x, faceTop - .004, .006));
    }
  }

  for (const [material, { positions, normals }] of geometry) {
    const accessor = values => doc.createAccessor().setType('VEC3').setArray(new Float32Array(values)).setBuffer(buffer);
    mesh.addPrimitive(doc.createPrimitive().setAttribute('POSITION', accessor(positions))
      .setAttribute('NORMAL', accessor(normals)).setMaterial(material));
  }
  scene.addChild(doc.createNode(name).setMesh(mesh));
  return [Math.abs(center), midpoint, local(0, midpoint, lampDepth)[2]];
}

await mkdir(to, { recursive: true });
for (const id of selected) {
  const spec = profiles[id], car = CARS.find(entry => entry.id === id);
  if (!spec || !car) throw new Error(`Unknown retractable headlamp profile for ${id}`);
  let ground;
  for (const suffix of ['', '-lod', '-lod-ultra']) {
    const filename = `${basename(car.modelPath, '.glb')}${suffix}.glb`;
    let doc;
    try { doc = await io.read(join(from, filename)); } catch (error) {
      if (suffix === '-lod-ultra' && error.code === 'ENOENT') continue;
      throw error;
    }
    await doc.transform(dequantize());
    const scene = doc.getRoot().getDefaultScene();
    if (scene.listChildren().some(node => node.getName().endsWith('pop-up headlamp'))) throw new Error(`${filename} already has fitted lamps`);
    const { min, max } = getBounds(scene);
    const scale = car.length / (max[2] - min[2]);
    const normalize = new Matrix4().makeScale(scale, scale, scale)
      .multiply(new Matrix4().makeTranslation(-(max[0] + min[0]) / 2, -min[1], -(max[2] + min[2]) / 2));
    const toModel = normalize.clone().invert();
    const surface = spec.native ? null : hood(scene, normalize, spec);
    // Use the same face height on both sides and at every LOD. Only the edge seated on the hood follows each mesh.
    ground ??= spec.native?.[0] ?? (surface(-spec.x, spec.z - .025) + surface(spec.x, spec.z - .025)) / 2;
    const bodyPaint = doc.getRoot().listMaterials().find(material => material.getName() === (spec.paint ?? 'rc_paint'));
    if (!bodyPaint && !spec.native) throw new Error(`${filename} has no ${spec.paint ?? 'rc_paint'}`);
    // The new panel uses the car's paint colour, without UV-dependent stripes, reflections or baked decals.
    const paint = bodyPaint?.clone().setName('Pop-up headlamp cover').setBaseColorTexture(null).setNormalTexture(null)
      .setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setEmissiveFactor([0, 0, 0])
      .setAlphaMode('OPAQUE').setDoubleSided(true);
    if (paint && car.fixedPaint) paint.setBaseColorFactor([...new Color(car.color).toArray(), 1]);
    const bezel = doc.createMaterial('Pop-up headlamp bezel').setBaseColorFactor([.044, .046, .047, 1]).setRoughnessFactor(.64);
    const lens = doc.createMaterial(spec.lenses === 'twin' ? 'Headlamp projector' : 'Pop-up headlamp lens')
      .setBaseColorFactor([.60, .62, .61, 1]).setRoughnessFactor(.29).setMetallicFactor(.16);
    const flutes = doc.createMaterial('Pop-up headlamp glass detail').setBaseColorFactor([.39, .42, .42, 1]).setRoughnessFactor(.36);
    const pins = [-1, 1].map(side => buildPod(doc, scene, toModel, spec, side, surface, ground, { paint, bezel, lens, flutes }));
    await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
    await io.write(join(to, filename), doc);
    console.log(filename, pins.map(pin => pin.map(n => +n.toFixed(3))));
  }
}
