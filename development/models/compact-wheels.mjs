import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import sharp from 'sharp';

const TAU = Math.PI * 2;

/** Four broad machined spokes and dark recessed pockets on the A60's alloy. The donor's
 * tyres keep their sidewalls, tread and position. Build the casting in the rim's own bounds. */
export function fitCelicaAlloys(doc, low) {
  const buffer = doc.getRoot().listBuffers()[0];
  const finish = doc.createMaterial('celica_machined_alloy')
    .setBaseColorFactor([.52, .55, .57, 1]).setMetallicFactor(.72).setRoughnessFactor(.29);
  const corners = doc.getRoot().listNodes().filter(node => /^rc_wheel_[FR][LR]$/.test(node.getName()));
  for (const wheel of corners) {
    const mesh = wheel.getMesh(), rim = mesh.listPrimitives().find(p => p.getMaterial()?.getName() === 'celica_alloy');
    if (!rim) throw Error('Celica rim missing on ' + wheel.getName());
    const pos = rim.getAttribute('POSITION'), min = pos.getMin([]), max = pos.getMax([]);
    const side = Math.sign(wheel.getTranslation()[0]), radius = (max[1] - min[1]) / 2;
    const face = Math.max(side * min[0], side * max[0]);
    const parts = [];
    const add = (g, shade) => {
      const flat = g.index ? g.toNonIndexed() : g;
      flat.setAttribute('color', new Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 3).fill(shade), 3));
      parts.push(flat);
    };
    const count = low ? 22 : 48;
    add(lathe([[0,-.28],[.91,-.28],[1,-.16],[1,.02],[.97,.06],[.89,.01],[.83,-.18]], count, side), .73);
    add(lathe([[0,-.29],[.86,-.29],[.86,-.23],[0,-.23]], count, side), .065);
    for (let i = 0; i < 4; i++) {
      const outline = new Shape();
      outline.moveTo(-.20, .15); outline.lineTo(-.22, .48); outline.lineTo(-.33, .86);
      outline.quadraticCurveTo(0, 1.02, .33, .86);
      outline.lineTo(.22, .48); outline.lineTo(.20, .15); outline.closePath();
      const g = new ExtrudeGeometry(outline, {depth: .055, bevelEnabled: !low, bevelSize: .023, bevelThickness: .016, bevelSegments: 1, curveSegments: low ? 2 : 6});
      g.rotateZ((i + .5) * TAU / 4).rotateY(side * Math.PI / 2).translate(-side * .08, 0, 0);
      add(g, .64);
    }
    add(lathe([[.35,-.10],[.36,-.03],[.28,.045],[0,.045]], count, side), .61);
    add(lathe([[.13,.045],[.14,.075],[.11,.10],[0,.10]], low ? 12 : 24, side), .35);
    for (let i = 0; i < 4; i++) {
      const angle = i * TAU / 4;
      const nut = lathe([[.047,.035],[.048,.070],[.038,.089],[0,.089]],6,side);
      add(nut.translate(0, .25 * Math.cos(angle), .25 * Math.sin(angle)), .25);
    }
    const geo = mergeGeometries(parts).scale(radius, radius, radius).translate(side * face, 0, 0);
    const attr = name => doc.createAccessor().setType('VEC3').setBuffer(buffer).setArray(geo.attributes[name].array);
    mesh.addPrimitive(doc.createPrimitive().setMaterial(finish).setAttribute('POSITION', attr('position'))
      .setAttribute('NORMAL', attr('normal')).setAttribute('COLOR_0', attr('color')));
    mesh.removePrimitive(rim); rim.dispose();
  }
}

// A closed tyre profile with a narrow bead, raised sidewall bands and rounded shoulders.
// U wraps once per revolution. Only the shoulder-to-shoulder part of V has tread grooves.
function lathe(profile, segments, side) {
  const xyz = [],
    uv = [],
    indices = [];
  for (const [radius, axial, v = 0] of profile) {
    for (let i = 0; i <= segments; i++) {
      const angle = (i * TAU) / segments;
      xyz.push(side * axial, radius * Math.cos(angle), radius * Math.sin(angle));
      uv.push(i / segments, v);
    }
  }
  for (let row = 1; row < profile.length; row++)
    for (let i = 0; i < segments; i++) {
      const c = row * (segments + 1) + i,
        a = c - segments - 1;
      if (side > 0) indices.push(a, a + 1, c, a + 1, c + 1, c);
      else indices.push(a, c, a + 1, a + 1, c, c + 1);
    }
  const g = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(xyz, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setIndex(indices);
  g.computeVertexNormals();
  // Smooth the duplicated texture seam as well.
  const normals = g.attributes.normal;
  for (let r = 0; r < profile.length; r++) {
    const a = r * (segments + 1),
      b = a + segments;
    const n = [
      normals.getX(a) + normals.getX(b),
      normals.getY(a) + normals.getY(b),
      normals.getZ(a) + normals.getZ(b),
    ];
    const length = Math.hypot(...n) || 1;
    for (const i of [a, b]) normals.setXYZ(i, ...n.map((x) => x / length));
  }
  return g;
}

/** Machined faces for the Viper ACR's paired spokes and the CTR's five broad spokes. */
export function fitClassicSportAlloys(doc, paired, lod, model = paired ? 'acr' : 'ctr', replaceFromTyre) {
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const alloy = doc.createMaterial(`${model}_machined_alloy`)
    .setBaseColorFactor([.55, .56, .57, 1]).setMetallicFactor(.76).setRoughnessFactor(.31);
  const recess = doc.createMaterial('classic_alloy_recess').setBaseColorFactor([.056, .057, .059, 1]).setRoughnessFactor(.7);
  const tyre = replaceFromTyre && doc.createMaterial('sport_road_tyre').setBaseColorFactor([.023, .024, .026, 1]).setRoughnessFactor(.92);
  for (const wheel of root.listNodes().filter(node => /^rc_wheel_[FR][LR]$/.test(node.getName()))) {
    const side = wheel.getName().endsWith('L') ? 1 : -1;
    const mesh = wheel.getMesh();
    let inner = Infinity, outer = -Infinity, radius = 0;
    for (const prim of mesh.listPrimitives()) {
      if (replaceFromTyre && prim.getMaterial()?.getName() !== replaceFromTyre) continue;
      const positions = prim.getAttribute('POSITION');
      for (let i = 0; i < positions.getCount(); i++) {
        const [x, y, z] = positions.getElement(i, []);
        inner = Math.min(inner, x * side);
        outer = Math.max(outer, x * side);
        radius = Math.max(radius, Math.hypot(y, z));
      }
    }
    if (!Number.isFinite(outer) || radius <= 0) throw Error(`Missing tyre at ${wheel.getName()}`);
    if (replaceFromTyre) for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial()?.getName() === replaceFromTyre) continue;
      mesh.removePrimitive(prim);
      prim.dispose();
    }
    const rim = radius * (paired || model === '350z' ? .75 : .69);
    // Keep the donor tyres. The face stays within the sidewall at the bead.
    const face = side * (outer - radius * .016);
    const segments = lod ? 18 : 36;
    const pieces = [lathe([[.87,0],[1,.008],[.98,.04],[.91,.058],[.86,.044]], segments, side),
      lathe([[0,.052],[.18,.052],[.23,.024],[.29,.015]], segments, side)];
    for (let i = 0; i < 5; i++) {
      for (const offset of paired ? [-.11, .11] : [0]) {
        const shape = new Shape();
        const width = paired ? .062 : .122;
        shape.moveTo(-width, .19);
        shape.lineTo(width, .19);
        shape.lineTo(width * .70, .91);
        shape.lineTo(-width * .70, .91);
        shape.closePath();
        pieces.push(new ExtrudeGeometry(shape, { depth: .038, bevelEnabled: !lod, bevelSegments: 1, bevelSize: .016, bevelThickness: .012 })
          .rotateZ(i * TAU / 5 + offset).rotateY(side * Math.PI / 2));
      }
    }
    const add = (parts, material) => {
      const shape = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)).scale(rim, rim, rim).translate(face, 0, 0);
      const attribute = name => doc.createAccessor().setType('VEC3').setBuffer(buffer).setArray(shape.attributes[name].array);
      mesh.addPrimitive(doc.createPrimitive().setMaterial(material).setAttribute('POSITION', attribute('position'))
        .setAttribute('NORMAL', attribute('normal')));
    };
    add(pieces, alloy);
    add([lathe([[0,-.008],[.92,-.008],[.92,.005]], segments, side)], recess);
    if (tyre) {
      const width = (outer - inner) / rim;
      const bead = radius / rim;
      add([lathe([[.93,-width],[bead*.88,-width],[bead*.97,-width*.86],[bead,-width*.71],
        [bead,-width*.30],[bead*.98,-width*.12],[bead*.92,0],[.98,0],[.93,-width]], lod ? 24 : 48, side)], tyre);
    }
  }
}

async function tyreMaterial(doc) {
  const width = 512,
    height = 128,
    pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const across = ((y + 0.5) / height) * 2 - 1,
        tread = Math.abs(across) < 0.58;
      const phase = ((x * 40) / width + Math.abs(across) * 2.4 + (across < 0 ? 0.5 : 0)) % 1;
      const groove = tread && (phase < 0.16 || [0, 0.32].some((lane) => Math.abs(Math.abs(across) - lane) < 0.022));
      const grain = ((x * 37 + y * 71 + (x ^ y) * 11) % 13) * 0.37;
      const v = Math.round((groove ? 29 : tread ? 67 : 57) + grain);
      const i = (y * width + x) * 3;
      pixels[i] = v;
      pixels[i + 1] = v + 1;
      pixels[i + 2] = v + 2;
    }
  const tex = doc
    .createTexture('touring_tread')
    .setImage(
      await sharp(pixels, { raw: { width, height, channels: 3 } })
        .png()
        .toBuffer(),
    )
    .setMimeType('image/png');
  return doc.createMaterial('touring_tyre').setBaseColorTexture(tex).setRoughnessFactor(0.95).setMetallicFactor(0);
}

function wheelFace(beetle, low, side, outward) {
  const face = new Shape();
  face.absarc(0, 0, 0.578, 0, TAU, false);
  const openings = beetle ? 5 : 12;
  for (let i = 0; i < openings; i++) {
    const a = (i * TAU) / openings,
      hole = new Path();
    // Local X runs radially, Y tangentially. Rounded cutouts leave five tapered spokes
    // on the Fusca and the short punched ventilation slots of a pressed Uno wheel.
    const at = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    if (beetle) {
      hole.moveTo(...at(0.245, -0.045));
      hole.quadraticCurveTo(...at(0.217, 0), ...at(0.255, 0.059));
      hole.lineTo(...at(0.438, 0.175));
      hole.quadraticCurveTo(...at(0.506, 0.184), ...at(0.516, 0.1));
      hole.quadraticCurveTo(...at(0.549, -0.019), ...at(0.513, -0.116));
      hole.quadraticCurveTo(...at(0.495, -0.161), ...at(0.444, -0.142));
      hole.lineTo(...at(0.245, -0.045));
    } else {
      hole.moveTo(...at(0.405, -0.055));
      hole.quadraticCurveTo(...at(0.401, -0.084), ...at(0.455, -0.082));
      hole.quadraticCurveTo(...at(0.505, -0.085), ...at(0.508, -0.051));
      hole.lineTo(...at(0.508, 0.051));
      hole.quadraticCurveTo(...at(0.505, 0.084), ...at(0.455, 0.082));
      hole.quadraticCurveTo(...at(0.401, 0.084), ...at(0.405, 0.055));
      hole.closePath();
    }
    face.holes.push(hole);
  }
  const g = new ExtrudeGeometry(face, {
    depth: 0.025,
    curveSegments: low ? 3 : 8,
    bevelEnabled: !low,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 1,
  });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i),
      r = Math.hypot(u, v);
    const dish = 0.07 * Math.sin(Math.min(1, r / 0.58) * Math.PI);
    p.setXYZ(i, side * (outward + p.getZ(i) + dish), u, v * side);
  }
  g.computeVertexNormals();
  return g;
}

/** Build both styles on the original measured wheel pivots. The LOD has its own segment
 * count and bevel budget. Each corner draws one tyre and two metal material batches. */
export async function fitCompactWheels(doc, beetle, low) {
  const tyre = await tyreMaterial(doc),
    buffer = doc.getRoot().listBuffers()[0];
  const rim = doc
    .createMaterial(beetle ? 'beetle_alloy' : 'uno_pressed_steel')
    .setBaseColorFactor(beetle ? [0.26, 0.29, 0.3, 1] : [0.34, 0.36, 0.36, 1])
    .setMetallicFactor(0.61)
    .setRoughnessFactor(0.33);
  const bright = doc
    .createMaterial(beetle ? 'beetle_chrome' : 'uno_wheel_hardware')
    .setBaseColorFactor(beetle ? [0.26, 0.29, 0.3, 1] : [0.21, 0.23, 0.24, 1])
    .setMetallicFactor(0.8)
    .setRoughnessFactor(0.23);
  const corners = doc
    .getRoot()
    .listNodes()
    .filter((n) => /^rc_wheel_[FR][LR]$/.test(n.getName()));
  if (corners.length !== 4) throw Error('Expected four wheel pivots');
  for (const wheel of corners) {
    const mesh = wheel.getMesh(),
      old = mesh.listPrimitives(),
      side = Math.sign(wheel.getTranslation()[0]);
    const min = Math.min(...old.map((p) => p.getAttribute('POSITION').getMin([])[1]));
    const max = Math.max(...old.map((p) => p.getAttribute('POSITION').getMax([])[1]));
    const radius = (max - min) / 2,
      width = beetle ? 0.25 : 0.27,
      faceX = width * 0.62,
      seg = low ? 24 : 64;
    for (const p of old) {
      mesh.removePrimitive(p);
      p.dispose();
    }
    function attach(material, parts) {
      const geometries = parts.map((g) => (g.index ? g.toNonIndexed() : g));
      if (material !== tyre)
        for (const g of geometries) {
          const values = new Float32Array(g.attributes.position.count * 3).fill(g.userData.shade ?? 1);
          g.setAttribute('color', new Float32BufferAttribute(values, 3));
        }
      const merged = mergeGeometries(geometries);
      merged.scale(radius, radius, radius);
      const attr = (type, array) => doc.createAccessor().setType(type).setBuffer(buffer).setArray(array);
      const prim = doc
        .createPrimitive()
        .setMaterial(material)
        .setAttribute('POSITION', attr('VEC3', merged.attributes.position.array))
        .setAttribute('NORMAL', attr('VEC3', merged.attributes.normal.array));
      if (material === tyre) prim.setAttribute('TEXCOORD_0', attr('VEC2', merged.attributes.uv.array));
      else prim.setAttribute('COLOR_0', attr('VEC3', merged.attributes.color.array));
      mesh.addPrimitive(prim);
    }
    const tyreProfile = [
      [0.585, -0.82, 0],
      [0.69, -1, 0.06],
      [0.85, -1.04, 0.11],
      [0.94, -0.92, 0.17],
      [0.99, -0.64, 0.21],
      [1, -0.34, 0.34],
      [1, 0.34, 0.66],
      [0.99, 0.64, 0.79],
      [0.94, 0.92, 0.83],
      [0.86, 1.04, 0.88],
      [0.83, 1.045, 0.9],
      [0.825, 1.085, 0.91],
      [0.815, 1.085, 0.92],
      [0.81, 1.05, 0.93],
      [0.72, 1.03, 0.95],
      [0.64, 0.97, 0.98],
      [0.585, 0.82, 1],
    ];
    const profile = low ? tyreProfile.filter((_, i) => [0, 2, 4, 6, 8, 10, 14, 16].includes(i)) : tyreProfile;
    attach(tyre, [
      lathe(
        profile.map(([r, w, v]) => [r, w * width, v]),
        seg,
        side,
      ),
    ]);
    const disc = (r, depth, x, segments, y = 0, z = 0) =>
      new CylinderGeometry(r, r, depth, segments).rotateZ((-side * Math.PI) / 2).translate(side * x, y, z);
    const barrel = lathe(
      [
        [0.59, -width * 0.85],
        [0.59, faceX - 0.13],
        [0, faceX - 0.13],
      ],
      seg,
      side,
    ).toNonIndexed();
    barrel.userData.shade = 0.036;
    const castings = [wheelFace(beetle, low, side, faceX), barrel];
    const lip = low
      ? [
          [0.58, -width * 0.8],
          [0.62, width],
          [0.595, width * 1.08],
          [0.558, faceX + 0.02],
        ]
      : [
          [0.582, -width * 0.8],
          [0.618, -width * 0.83],
          [0.623, -width * 0.72],
          [0.621, width * 0.84],
          [0.633, width * 0.94],
          [0.624, width * 1.06],
          [0.601, width * 1.09],
          [0.575, width * 0.96],
          [0.558, faceX + 0.019],
        ];
    const metal = [lathe(lip, seg, side)];
    metal.push(
      lathe(
        [
          [beetle ? 0.188 : 0.132, faceX + 0.057],
          [beetle ? 0.18 : 0.131, faceX + 0.08],
          [beetle ? 0.14 : 0.11, faceX + 0.124],
          [0.08, faceX + 0.142],
          [0, faceX + 0.15],
        ],
        low ? 16 : 32,
        side,
      ),
    );
    const count = beetle ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) * TAU) / count,
        r = beetle ? 0.22 : 0.25;
      if (!low) {
        const seat = disc(0.051, 0.016, faceX + 0.077, 10, r * Math.cos(a), r * Math.sin(a)).toNonIndexed();
        seat.userData.shade = 0.16;
        castings.push(seat);
      }
      const nut = lathe(
        [
          [0.035, faceX + 0.078],
          [0.037, faceX + 0.104],
          [0.03, faceX + 0.116],
          [0, faceX + 0.116],
        ],
        6,
        side,
      )
        .translate(0, r * Math.cos(a), r * Math.sin(a))
        .toNonIndexed();
      nut.userData.shade = beetle ? 0.65 : 0.52;
      metal.push(nut);
    }
    if (!low) metal.push(disc(0.018, 0.05, width * 1.02, 8, 0.535, 0.15));
    attach(rim, castings);
    attach(bright, metal);
  }
}
