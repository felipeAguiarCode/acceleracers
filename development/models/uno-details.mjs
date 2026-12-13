import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  PlaneGeometry,
  Ray,
  Shape,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getBounds } from '@gltf-transform/functions';
import sharp from 'sharp';
import { flutedHeadlamp, projectLensUV } from './fluted-headlamp.mjs';
import { registrationPlate } from './compact-registration.mjs';

/** Model in vehicle metres, then bake the parts into the Uno's source coordinate system. */
export async function detailUno(doc, scene, subPrimitive) {
  const { min, max } = getBounds(scene),
    unit = (max[2] - min[2]) / 3.692;
  const centre = new Vector3((min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2),
    roof = (max[1] - min[1]) / unit;
  const mat = (name, color, metal = 0, rough = 0.7) =>
    doc
      .createMaterial(name)
      .setBaseColorFactor([...color, 1])
      .setMetallicFactor(metal)
      .setRoughnessFactor(rough);
  const plastic = mat('uno_black_trim', [0.028, 0.031, 0.031]),
    rubber = mat('rack_rubber', [0.015, 0.019, 0.022]);
  const alloy = mat('ladder_aluminium', [0.43, 0.49, 0.52], 0.76, 0.29),
    strap = mat('tie_down', [0.78, 0.102, 0.009]);
  const seat = mat('uno_woven_cloth', [0.098, 0.12, 0.13]),
    cloth = mat('uno_seat_insert', [0.17, 0.2, 0.2]);
  const glass = doc
    .getRoot()
    .listMaterials()
    .find((m) => m.getName() === 'Material.006');
  glass.setBaseColorFactor([0.046, 0.075, 0.083, 0.53]).setAlphaMode('BLEND').setDoubleSided(true);
  // The outer panels are wound outwards. Double-sided depth writes make the doors
  // shadow their own surface and leave sawtooth edges along the front wings.
  doc.getRoot().listMaterials().find((m) => m.getName() === 'rc_paint').setDoubleSided(false);
  const coords = (p, idx) => new Vector3().fromArray(p.getElement(idx, [])).sub(centre).divideScalar(unit);
  const shell = [],
    nodes = [];
  const lamp = await flutedHeadlamp(doc, false);
  scene.traverse((n) => {
    if (n.getMesh()) nodes.push(n);
  });
  for (const n of nodes) {
    const original = n.getMesh().listPrimitives();
    for (const prim of original) {
      if (prim.getMaterial()?.getName() === 'rc_paint') {
        const pos = prim.getAttribute('POSITION'),
          index = prim.getIndices().getArray();
        const verts = Array.from({ length: pos.getCount() }, (_, i) => coords(pos, i));
        shell.push({ verts, index });
        if (/^Plano\.(027|033|034|035|029|031)_/.test(n.getName())) prim.setMaterial(plastic);
        if (/^Plano\.038_/.test(n.getName()))
          prim.setMaterial(mat('uno_mirror_glass', [0.22, 0.29, 0.32], 0.55, 0.19));
      }
      // The donor puts all rear bulbs on one sheet. Isolate the red texels so indicators
      // keep their amber lenses and only the red section responds to the brake pedal.
      const rear = /^Plano\.032_/.test(n.getName());
      if (rear || /^Plano\.028_/.test(n.getName())) {
        const originalMat = prim.getMaterial(),
          tex = originalMat.getBaseColorTexture();
        const pixels = await sharp(tex.getImage()).resize(256, 256).removeAlpha().raw().toBuffer();
        const uv = prim.getAttribute('TEXCOORD_0'),
          index = prim.getIndices().getArray(),
          red = [],
          other = [];
        for (let i = 0; i < index.length; i += 3) {
          const a = uv.getElement(index[i], []),
            b = uv.getElement(index[i + 1], []),
            c = uv.getElement(index[i + 2], []);
          const pixel = (k) => Math.floor((((((a[k] + b[k] + c[k]) / 3) % 1) + 1) % 1) * 256);
          const off = 3 * (pixel(0) + 256 * pixel(1));
          const selected = rear
            ? pixels[off] > 130 && pixels[off + 1] < pixels[off] * 0.32
            : pixels[off] > 126 && Math.abs(pixels[off] - pixels[off + 2]) < 30;
          (selected ? red : other).push(i / 3);
        }
        if (!red.length || !other.length) throw Error('Uno lamp mask did not resolve');
        const lens = subPrimitive(doc, prim, red).setMaterial(
          rear ? originalMat.clone().setName('uno_stop_lens') : lamp,
        );
        if (!rear)
          projectLensUV(doc, lens, [centre.x, 0.503 * unit], centre.y + 0.596 * unit, 0.275 * unit, 0.194 * unit);
        n.getMesh()
          .addPrimitive(lens)
          .addPrimitive(subPrimitive(doc, prim, other).setMaterial(originalMat));
        n.getMesh().removePrimitive(prim);
        prim.dispose();
      }
    }
  }
  function surface(x, y, z, dx, dy, dz) {
    const ray = new Ray(new Vector3(x, y, z), new Vector3(dx, dy, dz));
    let best = Infinity;
    const hit = new Vector3();
    for (const { verts, index } of shell)
      for (let i = 0; i < index.length; i += 3) {
        if (ray.intersectTriangle(verts[index[i]], verts[index[i + 1]], verts[index[i + 2]], false, hit))
          best = Math.min(best, hit.distanceTo(ray.origin));
      }
    if (!Number.isFinite(best)) throw Error('Missing Uno body attachment at ' + [x, y, z]);
    return ray.at(best, hit);
  }
  const batches = new Map();
  const add = (m, g) => {
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g.index ? g.toNonIndexed() : g);
  };
  const box = (m, x, y, z, w, h, l) => add(m, new BoxGeometry(w, h, l).translate(x, y, z));
  const cushion = (m, x, y, z, w, h, l, r, tilt = 0) =>
    add(m, new RoundedBoxGeometry(w, h, l, 1, r).rotateX(tilt).translate(x, y, z));
  const tube = (m, a, b, r, sides = 8) => {
    const dir = b.clone().sub(a),
      g = new CylinderGeometry(r, r, dir.length(), sides);
    g.rotateX(Math.PI / 2);
    g.lookAt(dir.normalize());
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    add(m, g);
  };
  // Cabin silhouettes behind the glazing: two front seats, rear bench, dash and steering wheel.
  box(plastic, 0, 0.52, -0.27, 1.36, 0.13, 1.96);
  cushion(plastic, 0, 0.89, 0.52, 1.32, 0.19, 0.34, 0.065);
  cushion(plastic, 0, 0.96, 0.38, 0.42, 0.11, 0.18, 0.04);
  for (const x of [-0.335, 0.335]) {
    cushion(seat, x, 0.64, -0.03, 0.52, 0.13, 0.46, 0.056);
    cushion(seat, x, 0.85, -0.275, 0.5, 0.42, 0.12, 0.05, -0.14);
    cushion(cloth, x, 0.86, -0.213, 0.32, 0.32, 0.034, 0.014, -0.14);
    cushion(seat, x, 1.1, -0.3, 0.27, 0.14, 0.1, 0.048);
  }
  cushion(seat, 0, 0.72, -0.91, 1.19, 0.16, 0.45, 0.06);
  cushion(seat, 0, 0.87, -1.13, 1.2, 0.34, 0.13, 0.054, -0.14);
  add(plastic, new TorusGeometry(0.146, 0.016, 6, 28).rotateX(-0.42).translate(0.35, 0.93, 0.3));
  box(plastic, 0.35, 0.916, 0.3, 0.23, 0.028, 0.032);
  box(plastic, 0, 1.285, 0.47, 0.19, 0.061, 0.04);

  // Dark protective mouldings follow the actual door skins, with a gap at each shut line.
  for (const side of [-1, 1])
    for (const [begin, end] of [
      [-1.03, -0.553],
      [-0.516, 0.606],
      [0.65, 0.84],
    ]) {
      const verts = [],
        indices = [];
      for (let i = 0; i < 6; i++) {
        const t = i / 5,
          z = begin + (end - begin) * t,
          y = 0.615 + 0.009 * z;
        const baseX = surface(side * 1.15, y, z, -side, 0, 0).x;
        const taper = i === 0 || i === 5 ? 0.66 : 1;
        for (const [h, thick] of [
          [-0.033, 0.002],
          [-0.023, 0.014],
          [0.018, 0.017],
          [0.032, 0.004],
        ]) {
          verts.push(baseX + side * thick, y + h * taper, z);
        }
      }
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          const a = i * 4 + j;
          if (side === 1) indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
          else indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
        }
      const g = new BufferGeometry()
        .setAttribute('position', new Float32BufferAttribute(verts, 3))
        .setIndex(indices);
      g.computeVertexNormals();
      add(plastic, g);
    }
  // Air openings and the thin horizontal slats cast real shadows under the bonnet lip.
  for (let n = 0; n < 4; n++) box(rubber, 0, 0.525 + n * 0.038, 1.771, 0.73, 0.013, 0.016);
  const plate = await registrationPlate(doc, false);
  for (const [direction, y] of [
    [-1, 0.72],
    [1, 0.39],
  ]) {
    const at = surface(0, y, direction * 2.1, 0, 0, -direction);
    box(plastic, 0, y, at.z + direction * 0.016, 0.48, 0.152, 0.035);
    const panel = new PlaneGeometry(0.453, 0.133)
      .rotateY(direction < 0 ? Math.PI : 0)
      .translate(0, y, at.z + direction * 0.036);
    // glTF's texture origin is at the upper left.
    const uv = panel.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    add(plate, panel);
  }
  // Crossbars clamp to the roof. The tie-downs wrap both ladder sections and the crossbars.
  for (const z of [-0.82, 0.15]) {
    for (const s of [-1, 1]) {
      const at = surface(s * 0.51, roof + 0.12, z, 0, -1, 0),
        top = roof + 0.065;
      box(rubber, at.x, at.y + 0.003, z, 0.133, 0.023, 0.15);
      box(plastic, at.x, (at.y + top) / 2, z, 0.087, top - at.y, 0.088);
    }
    cushion(plastic, 0, roof + 0.073, z, 1.22, 0.044, 0.07, 0.012);
  }
  for (const [half, h, offset, len] of [
    [0.265, 0.148, -0.16, 2.96],
    [0.221, 0.221, 0.17, 2.73],
  ]) {
    for (const s of [-1, 1]) {
      // C-section extrusion, open inwards, with black protective shoes on both ends.
      const start = new Shape();
      start.moveTo(0, -0.039);
      start.lineTo(0.035, -0.039);
      start.lineTo(0.035, -0.03);
      start.lineTo(0.009, -0.03);
      start.lineTo(0.009, 0.03);
      start.lineTo(0.035, 0.03);
      start.lineTo(0.035, 0.039);
      start.lineTo(0, 0.039);
      start.closePath();
      const rail = new ExtrudeGeometry(start, { depth: len, bevelEnabled: false, curveSegments: 1 });
      if (s > 0) rail.rotateY(Math.PI);
      rail.translate(s * half, roof + h, offset + ((s > 0 ? 1 : -1) * len) / 2);
      add(alloy, rail);
      for (const end of [-1, 1])
        box(rubber, s * (half - 0.016), roof + h, offset + (end * len) / 2, 0.048, 0.088, 0.044);
    }
    for (let k = -4; k <= 4; k++)
      tube(
        alloy,
        new Vector3(-half + 0.006, roof + h, offset + k * 0.286),
        new Vector3(half - 0.006, roof + h, offset + k * 0.286),
        0.018,
        10,
      );
  }
  for (const z of [-0.82, 0.15]) {
    box(strap, 0, roof + 0.267, z, 0.545, 0.011, 0.033);
    for (const s of [-1, 1]) box(strap, s * 0.269, roof + 0.171, z, 0.012, 0.195, 0.033);
    box(strap, 0, roof + 0.065, z, 0.541, 0.012, 0.033);
    box(alloy, 0.279, roof + 0.186, z, 0.016, 0.053, 0.045);
  }
  const buffer = doc.getRoot().listBuffers()[0],
    mesh = doc.createMesh('uno_accessories');
  const attr = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array);
  for (const [m, parts] of batches) {
    if (m !== plate) for (const g of parts) g.deleteAttribute('uv');
    const g = mergeGeometries(parts);
    g.scale(unit, unit, unit).translate(centre.x, centre.y, centre.z);
    const prim = doc
      .createPrimitive()
      .setMaterial(m)
      .setAttribute('POSITION', attr('VEC3', g.attributes.position.array))
      .setAttribute('NORMAL', attr('VEC3', g.attributes.normal.array));
    if (m === plate) prim.setAttribute('TEXCOORD_0', attr('VEC2', g.attributes.uv.array));
    mesh.addPrimitive(prim);
  }
  scene.addChild(doc.createNode('uno_accessories').setMesh(mesh));
}
