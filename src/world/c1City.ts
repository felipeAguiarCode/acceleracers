import * as THREE from 'three';
import { C1_INNER, c1Height } from '../tracks/c1Inner';
import type { Atmosphere } from '../render/atmosphere';
import { buildingMaterial } from './miami';
import { waterMaterial, setWaterAtmosphere } from './water';
import type { BackgroundHooks, Materials } from './common';

interface CityData {
  buildings: number[][];
  roofs: number[][];
  streets: number[][];
  water: number[][];
  parks: number[][];
  network: [number, number[][]][];
}
type Point = [number, number, number];
type RampNode = { x: number; z: number; y: number };
const palette = ['#9b9b95', '#b4b9b9', '#83939a', '#9e8d82', '#8a9095', '#bbc2c1', '#b2a698', '#788790'].map(
  (c) => new THREE.Color(c),
);
const white = new THREE.Color(0xffffff);
const box = new THREE.BoxGeometry(1, 1, 1);

/** One mesh per material and city block keeps distant facades and road decks out of the frame. */
class Blocks {
  private tiles = new Map<string, { material: THREE.Material; position: number[]; color: number[] }>();
  triangle(mat: THREE.Material, a: Point, b: Point, c: Point, tint = white) {
    const key = mat.uuid + '/' + Math.floor(a[0] / 230) + '/' + Math.floor(a[2] / 230);
    let tile = this.tiles.get(key);
    if (!tile) {
      tile = { material: mat, position: [], color: [] };
      this.tiles.set(key, tile);
    }
    tile.position.push(...a, ...b, ...c);
    if (mat.vertexColors) for (let i = 0; i < 3; i++) tile.color.push(tint.r, tint.g, tint.b);
  }
  quad(mat: THREE.Material, a: Point, b: Point, c: Point, d: Point, tint = white) {
    this.triangle(mat, a, b, c, tint);
    this.triangle(mat, a, c, d, tint);
  }
  finish(root: THREE.Group) {
    for (const { material, position, color } of this.tiles.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      if (color.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = material.name;
      root.add(mesh);
    }
  }
}

function polygon(
  blocks: Blocks,
  mat: THREE.Material,
  coordinates: number[],
  top: number,
  tint = white,
  bottom?: number,
) {
  const outline: THREE.Vector2[] = [];
  for (let i = 0; i < coordinates.length; i += 2)
    outline.push(new THREE.Vector2(coordinates[i], coordinates[i + 1]));
  if (!THREE.ShapeUtils.isClockWise(outline)) outline.reverse();
  const roof: Point[] = outline.map((p) => [p.x, top, p.y]);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, []))
    blocks.triangle(mat, roof[a], roof[c], roof[b], tint);
  if (bottom === undefined) return;
  for (let i = 0; i < roof.length; i++) {
    const a = roof[i],
      b = roof[(i + 1) % roof.length];
    blocks.quad(mat, [a[0], bottom, a[2]], [b[0], bottom, b[2]], b, a, tint);
  }
}

/** A mitered roadway strip. Continuous parapets expose the thickness of elevated decks. */
function street(blocks: Blocks, m: Materials, path: Point[], width: number, raised: boolean) {
  let last: [Point, Point] | undefined;
  for (let i = 0; i < path.length; i++) {
    const [x, y, z] = path[i],
      a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)];
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      length = Math.hypot(dx, dz);
    if (length < 0.01) continue;
    const sx = (dz / length) * width * 0.5,
      sz = (-dx / length) * width * 0.5;
    const edges: [Point, Point] = [
      [x + sx, y, z + sz],
      [x - sx, y, z - sz],
    ];
    if (last) {
      blocks.quad(m.c1Street, last[0], last[1], edges[1], edges[0]);
      if (raised)
        for (const side of [0, 1]) {
          const p = last[side],
            q = edges[side];
          blocks.quad(
            m.c1Concrete,
            [p[0], p[1] - 1.55, p[2]],
            [q[0], q[1] - 1.55, q[2]],
            [q[0], q[1] + 0.94, q[2]],
            [p[0], p[1] + 0.94, p[2]],
          );
          // A thin white stripe on the deck just inside its barrier.
          const sign = side === 0 ? -1 : 1;
          const line = (r: Point, f: number): Point => [r[0] + sign * sx * f, r[1] + 0.025, r[2] + sign * sz * f];
          blocks.quad(m.c1Paint, line(p, 0.1), line(q, 0.1), line(q, 0.14), line(p, 0.14));
        }
    }
    last = edges;
  }
}

/** OSM layers describe crossing order. Carry the high point back along each
 * connected span so a change of layer builds a ramp with a continuous grade. */
function rampHeights(network: CityData['network']) {
  const junctions = new Map<string, RampNode>();
  const spans = network.map(([, path]) =>
    path.map(([x, z, s, layer], i) => {
      const y = Math.max(1.8, c1Height(s) + layer * 7.9);
      if (i !== 0 && i !== path.length - 1) return { x, z, y };
      const key = x + '/' + z;
      const node = junctions.get(key) ?? { x, z, y };
      node.y = Math.max(node.y, y);
      junctions.set(key, node);
      return node;
    }),
  );
  function carry(high: RampNode, next: RampNode) {
    const minimum = high.y - 0.065 * Math.hypot(high.x - next.x, high.z - next.z);
    if (minimum <= next.y + 0.005) return false;
    next.y = minimum;
    return true;
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const path of spans) {
      for (let i = 1; i < path.length; i++) if (carry(path[i - 1], path[i])) changed = true;
      for (let i = path.length - 1; i > 0; i--) if (carry(path[i], path[i - 1])) changed = true;
    }
  }
  return spans;
}

function tokyoTower(root: THREE.Group, m: Materials) {
  const steel = new Map<THREE.Material, THREE.Matrix4[]>();
  const up = new THREE.Vector3(0, 1, 0);
  function beam(a: THREE.Vector3, b: THREE.Vector3, width: number, mat: THREE.Material) {
    const dir = b.clone().sub(a);
    const transform = new THREE.Matrix4().compose(
      a.clone().lerp(b, 0.5),
      new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
      new THREE.Vector3(width, dir.length(), width),
    );
    if (!steel.has(mat)) steel.set(mat, []);
    steel.get(mat)!.push(transform);
  }
  const x = (139.75 - 139.74543) * 90530,
    z = (35.65858 - 35.675) * 110960;
  const tiers = [
    [0, 40],
    [35, 28],
    [70, 19],
    [105, 12],
    [144, 9],
    [155, 8],
    [190, 6],
    [222, 4.6],
    [250, 3],
    [280, 2],
    [309, 0.9],
    [333, 0.28],
  ];
  const points = tiers.map(([y, r]) =>
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([u, v]) => new THREE.Vector3(x + r * u, y, z + r * v)),
  );
  for (let row = 1; row < points.length; row++) {
    const mat = row === 4 || row === 6 || row === 8 || row === 10 ? m.c1Ivory : m.c1Vermilion;
    const width = Math.max(0.45, tiers[row - 1][1] * 0.078);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4,
        a = points[row - 1],
        b = points[row];
      beam(a[j], b[j], width * 1.65, mat);
      beam(a[j], b[k], width * 0.65, mat);
      beam(a[k], b[j], width * 0.65, mat);
      beam(b[j], b[k], width, mat);
    }
  }
  for (const [mat, matrices] of steel) {
    const lattice = new THREE.InstancedMesh(box, mat, matrices.length);
    matrices.forEach((v, i) => lattice.setMatrixAt(i, v));
    lattice.name = 'Tokyo Tower lattice';
    root.add(lattice);
  }
  for (const [y, w, h] of [
    [148, 31, 7],
    [153, 34, 2],
    [248, 14, 5],
    [331, 1.2, 3],
  ]) {
    const deck = new THREE.Mesh(box, y === 331 ? m.c1Beacon : m.c1DeckLight);
    deck.position.set(x, y, z);
    deck.scale.set(w, h, w);
    root.add(deck);
  }
}

export function tokyoBackdrop(root: THREE.Group, m: Materials): BackgroundHooks {
  const facades = buildingMaterial({ width: 2.9, height: 3.25, lit: 0.36, glass: 0.75, glow: 0.76, vary: 0.76 });
  facades.vertexColors = true;
  facades.name = 'Tokyo building footprints';
  const water = waterMaterial(0.46);
  m.c1Buildings = facades;
  m.c1Water = water;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(11200, 11200).rotateX(-Math.PI / 2), m.c1Ground);
  ground.position.y = -0.24;
  ground.name = 'Tokyo ground';
  root.add(ground);
  tokyoTower(root, m);
  const controller = new AbortController();
  const ready = fetch('./assets/maps/c1-tokyo.json', { signal: controller.signal })
    .then(async (response) => {
      if (!response.ok) throw new Error('Tokyo scenery map: ' + response.status);
      const data: CityData = await response.json();
      if (controller.signal.aborted) return;
      const blocks = new Blocks();
      for (const [, height, tint, ...outline] of data.buildings)
        polygon(blocks, facades, outline, height, palette[tint], 0);
      for (const [base, height, ...outline] of data.roofs)
        polygon(blocks, m.c1Frame, outline, height, white, base);
      for (const outline of data.parks) polygon(blocks, m.c1Park, outline, -0.16);
      for (const outline of data.water) polygon(blocks, water, outline, -0.06);
      for (const [width, ...coords] of data.streets) {
        const p: Point[] = [];
        for (let i = 0; i < coords.length; i += 2) p.push([coords[i], -0.11, coords[i + 1]]);
        street(blocks, m, p, width, false);
      }
      const piers: THREE.Matrix4[] = [];
      const rampNodes = rampHeights(data.network);
      for (const [roadIndex, [width, points]] of data.network.entries()) {
        let span: Point[] = [];
        const flush = () => {
          if (span.length >= 2) street(blocks, m, span, width, true);
          span = [];
        };
        for (const [pointIndex, [x, z, s]] of points.entries()) {
          const sample = C1_INNER.track().project(x, z, s);
          const height = rampNodes[roadIndex][pointIndex].y;
          // The point-to-point road owns the merge surface. Both structures keep a
          // full car of vertical clearance wherever mapped carriageways cross in plan.
          const near = Math.abs(sample.lateral) < width * 0.5 + C1_INNER.profile.railOffset + 0.8;
          const gap = height - c1Height(sample.distance);
          if (near && Math.abs(gap) < 7.2) {
            flush();
            continue;
          }
          span.push([x, height, z]);
          if (span.length % 6 === 3 && !near && height > 5)
            piers.push(
              new THREE.Matrix4().makeScale(1.9, height - 1.25, 2.6).setPosition(x, (height - 1.25) / 2, z),
            );
        }
        flush();
      }
      if (piers.length) {
        const mesh = new THREE.InstancedMesh(box, m.c1Concrete, piers.length);
        piers.forEach((v, i) => mesh.setMatrixAt(i, v));
        mesh.name = 'Junction piers';
        root.add(mesh);
      }
      blocks.finish(root);
    })
    .catch((error) => {
      if (!controller.signal.aborted) throw error;
    });
  const daylight = new THREE.Color(1, 1, 1),
    nightFill = new THREE.Color(0.28, 0.33, 0.42);
  const riverTint = new THREE.Color(0.58, 0.27, 0.23),
    riverDepth = new THREE.Color(0.28, 0.19, 0.19);
  return {
    ready,
    dispose() {
      controller.abort();
    },
    update(elapsed) {
      water.uniforms.time.value = elapsed;
    },
    setAtmosphere(atmosphere: Atmosphere, dir) {
      setWaterAtmosphere(water, atmosphere, dir);
      water.uniforms.uDeep.value.multiply(riverDepth);
      water.uniforms.uShallow.value.multiply(riverTint);
      water.uniforms.uFar.value.multiply(riverTint);
      const night = THREE.MathUtils.smoothstep(atmosphere.lamps, 0.12, 0.85);
      facades.uniforms.uNight.value = night;
      facades.uniforms.uLight.value.copy(daylight).lerp(nightFill, night);
      (m.c1Vermilion as THREE.MeshStandardMaterial).emissiveIntensity = night * 0.92;
      (m.c1Ivory as THREE.MeshStandardMaterial).emissiveIntensity = night * 0.63;
    },
  };
}
