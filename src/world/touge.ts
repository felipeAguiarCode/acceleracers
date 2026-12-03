/**
 * Tsukimi Touge: a mountain pass run downhill at night. A forested massif shaped around the road (each road
 * point carves a cone of mountain under it), rock cuttings on the uphill side, guardrails with reflectors over the
 * drop, hairpin warning signs, a lake at the bottom and the lights of the valley town far below.
 */
import * as THREE from 'three';
import { RAIL_OFFSET, ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH, createFlatSample, getRoadSample } from '../track';
import { addInstances, canvasTexture, clamp, createWater, ease, getMatrix, getTerrainStrip, hash, raceCentre, setWaterAtmosphere, type Chunk, type Materials, type WorldTheme } from './common';

const LAKE_LEVEL = -3;
const CELL = 20;
/** Slope of the mountain falling away from the road (m per m). */
const MOUNTAIN_SLOPE = 0.62;

const FOREST = new THREE.Color(0x2d4a33);
const FOREST_DARK = new THREE.Color(0x1f3526);
const SHORE = new THREE.Color(0x6f6650);
const ROCK = new THREE.Color(0x8b8a84);
const CONCRETE = new THREE.Color(0xa7a59b);
const VERGE = new THREE.Color(0x56703f);

/**
 * Which side the mountain rises on (scenery lateral sign: +1 = screen-left). The pass winds across the face of
 * the mountain, so the cutting changes side every few hundred metres; |value| < 1 blends both into banks.
 */
export function wallSide(s: number): number {
  return clamp(Math.sin(s / 260 + 1.7 * Math.sin(s / 610) + 0.6) * 2.6, -1, 1);
}

interface Massif { minX: number; minZ: number; nx: number; nz: number; height: Float32Array; distance: Float32Array }

/**
 * Heightfield of the mountain: max-plus distance transform of the road (a cone of slope MOUNTAIN_SLOPE under every
 * road point), plus the plain distance to the road for placing the forest.
 */
function buildMassif(): Massif {
  const flat = createFlatSample();
  const points: { x: number; y: number; z: number }[] = [];
  for (let s = -300; s <= TOTAL_LENGTH + 700; s += 6) { ROSSO_TRACK.sampleInto(s, flat); points.push({ x: flat.x, y: flat.y, z: flat.z }); }
  const margin = 900;
  const minX = Math.min(...points.map(p => p.x)) - margin, maxX = Math.max(...points.map(p => p.x)) + margin;
  const minZ = Math.min(...points.map(p => p.z)) - margin, maxZ = Math.max(...points.map(p => p.z)) + margin;
  const nx = Math.ceil((maxX - minX) / CELL) + 1, nz = Math.ceil((maxZ - minZ) / CELL) + 1;
  const height = new Float32Array(nx * nz).fill(-1e9);
  const distance = new Float32Array(nx * nz).fill(1e9);
  for (const p of points) {
    const i = Math.round((p.x - minX) / CELL), j = Math.round((p.z - minZ) / CELL);
    const k = j * nx + i;
    const offset = Math.hypot(p.x - (minX + i * CELL), p.z - (minZ + j * CELL));
    height[k] = Math.max(height[k], p.y - 2.2 - offset * MOUNTAIN_SLOPE);
    distance[k] = Math.min(distance[k], offset);
  }
  const straight = CELL, diagonal = CELL * Math.SQRT2;
  const relax = (k: number, n: number, step: number) => {
    const h = height[n] - step * MOUNTAIN_SLOPE;
    if (h > height[k]) height[k] = h;
    const d = distance[n] + step;
    if (d < distance[k]) distance[k] = d;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i > 0) relax(k, k - 1, straight);
      if (j > 0) { relax(k, k - nx, straight); if (i > 0) relax(k, k - nx - 1, diagonal); if (i < nx - 1) relax(k, k - nx + 1, diagonal); }
    }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      if (i < nx - 1) relax(k, k + 1, straight);
      if (j < nz - 1) { relax(k, k + nx, straight); if (i < nx - 1) relax(k, k + nx + 1, diagonal); if (i > 0) relax(k, k + nx - 1, diagonal); }
    }
  }
  // Rolling ridges so the slopes are not perfect cones; the foot of the mountain sinks into the lake.
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    const x = minX + i * CELL, z = minZ + j * CELL;
    const ridges = (Math.sin(x / 140 + Math.sin(z / 230)) * Math.cos(z / 170) + 0.5 * Math.sin((x + z) / 63)) * 7 * ease(25, 90, distance[k]);
    height[k] = Math.max(LAKE_LEVEL - 14, height[k] + ridges);
  }
  return { minX, minZ, nx, nz, height, distance };
}

function massifHeight(m: Massif, x: number, z: number): number {
  const fx = clamp((x - m.minX) / CELL, 0, m.nx - 1.001), fz = clamp((z - m.minZ) / CELL, 0, m.nz - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const k = j * m.nx + i;
  const h = m.height;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + m.nx] * (1 - u) + h[k + m.nx + 1] * u) * v;
}

function massifMesh(m: Massif, material: THREE.Material): THREE.Mesh {
  const positions = new Float32Array(m.nx * m.nz * 3);
  const colors = new Float32Array(m.nx * m.nz * 3);
  const color = new THREE.Color();
  for (let j = 0; j < m.nz; j++) for (let i = 0; i < m.nx; i++) {
    const k = j * m.nx + i;
    const y = m.height[k];
    positions.set([m.minX + i * CELL, y, m.minZ + j * CELL], k * 3);
    color.copy(FOREST).lerp(FOREST_DARK, hash(k * 0.37));
    if (y < LAKE_LEVEL + 6) color.lerp(SHORE, ease(LAKE_LEVEL + 6, LAKE_LEVEL, y));
    colors.set([color.r, color.g, color.b], k * 3);
  }
  const indices: number[] = [];
  for (let j = 0; j < m.nz - 1; j++) for (let i = 0; i < m.nx - 1; i++) {
    const a = j * m.nx + i, b = a + m.nx;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'touge-massif';
  return mesh;
}

/** Cheap cone pines over the mountain (14–240 m from the road), in tiles so the far ones are culled. */
function addForest(root: THREE.Group, m: Massif, material: THREE.Material): void {
  const tile = 420;
  const tiles = new Map<string, THREE.Matrix4[]>();
  const quaternion = new THREE.Quaternion();
  const spacing = 17;
  for (let z = m.minZ; z < m.minZ + m.nz * CELL; z += spacing) for (let x = m.minX; x < m.minX + m.nx * CELL; x += spacing) {
    const n = hash(x * 0.131 + z * 0.917);
    const px = x + (hash(n * 91.7) - 0.5) * spacing, pz = z + (hash(n * 13.1) - 0.5) * spacing;
    const i = clamp(Math.round((px - m.minX) / CELL), 0, m.nx - 1), j = clamp(Math.round((pz - m.minZ) / CELL), 0, m.nz - 1);
    const d = m.distance[j * m.nx + i];
    if (d < 16 || d > 260 || n < 0.12) continue;
    const y = massifHeight(m, px, pz);
    if (y < LAKE_LEVEL + 2) continue;
    const h = 9 + hash(n * 5.3) * 9;
    const key = `${Math.floor(px / tile)},${Math.floor(pz / tile)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key)!.push(new THREE.Matrix4().compose(new THREE.Vector3(px, y + h * 0.5 - 0.6, pz), quaternion, new THREE.Vector3(h * 0.28, h, h * 0.28)));
  }
  const cone = new THREE.ConeGeometry(1, 1, 6);
  for (const transforms of tiles.values()) addInstances(root, cone, material, transforms);
}

/** Lights of the valley town and the lakeside: warm points that only show at night (not fogged). */
function addValleyLights(root: THREE.Group, centre: THREE.Vector3): THREE.PointsMaterial {
  const positions: number[] = [];
  const colors: number[] = [];
  const end = getRoadSample(TOTAL_LENGTH + 400).position;
  const away = end.clone().sub(centre).setY(0).normalize();
  const side = new THREE.Vector3(-away.z, 0, away.x);
  const warm = new THREE.Color('#ffc477'), cool = new THREE.Color('#d8ecff'), sodium = new THREE.Color('#ff9a3c');
  for (let i = 0; i < 2600; i++) {
    const n = hash(i * 1.37);
    // Town on the far shore: a dense core and scattered houses along two roads.
    const along = 1300 + hash(i * 7.1) ** 1.6 * 2600;
    const across = (hash(i * 3.3) - 0.5) * (n < 0.6 ? 900 : 2600);
    const p = end.clone().addScaledVector(away, along).addScaledVector(side, across);
    positions.push(p.x, LAKE_LEVEL + 1 + hash(i * 9.9) * 6, p.z);
    const c = n < 0.2 ? cool : n < 0.75 ? warm : sodium;
    colors.push(c.r, c.g, c.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.name = 'valley-lights';
  root.add(points);
  return material;
}

/** Yellow diamond warning sign with a hairpin arrow (Japanese road-sign style, drawn here). */
function hairpinSign(left: boolean): THREE.CanvasTexture {
  return canvasTexture(128, 128, ctx => {
    ctx.translate(64, 64);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#111';
    ctx.fillRect(-44, -44, 88, 88);
    ctx.fillStyle = '#ffd400';
    ctx.fillRect(-39, -39, 78, 78);
    ctx.rotate(-Math.PI / 4);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const dir = left ? -1 : 1;
    ctx.moveTo(-14 * dir, 30);
    ctx.lineTo(-14 * dir, -6);
    ctx.arc(0, -6, 14, Math.PI, 0, dir < 0);
    ctx.lineTo(14 * dir, 14);
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.moveTo(14 * dir - 10, 12); ctx.lineTo(14 * dir + 10, 12); ctx.lineTo(14 * dir, 26); ctx.fill();
  });
}

/** Lit vending machines at the summit car park (an Initial-D-era pass staple, drawn here). */
function vendingTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 128, ctx => {
    ctx.fillStyle = '#e8f4ff'; ctx.fillRect(0, 0, 64, 128);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      ctx.fillStyle = ['#e33', '#36c', '#fc3', '#3a5', '#f80'][(r + c * 2) % 5];
      ctx.fillRect(5 + c * 11, 10 + r * 16, 8, 12);
    }
    ctx.fillStyle = '#223'; ctx.fillRect(8, 82, 48, 30);
  });
}

export const TOUGE_THEME: WorldTheme = {
  models: ['touge_pine_tall', 'touge_pine_dark', 'touge_rock_tall', 'touge_boulder', 'touge_bush', 'touge_pole', 'touge_lantern', 'touge_torii', 'touge_vending', 'touge_house_a', 'touge_house_b'],
  lamps: { spacing: 140, layout: 'alternate' },
  reflectors: false,
  kerbs: false,
  solidCentre: true,
  shoulderMaterial: 'gravel',
  materials: () => ({
    gravel: new THREE.MeshStandardMaterial({ color: 0x6f6d66, roughness: 1 }),
    massif: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    pine: new THREE.MeshStandardMaterial({ color: 0x1f3b2a, roughness: 1, flatShading: true }),
    reflector: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a1e').multiplyScalar(1.6), toneMapped: false }),
    reflectorWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.3), toneMapped: false }),
    signPost: new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.5, metalness: 0.4 }),
    signLeft: new THREE.MeshBasicMaterial({ map: hairpinSign(true) }),
    signRight: new THREE.MeshBasicMaterial({ map: hairpinSign(false) }),
    vendingGlow: new THREE.MeshBasicMaterial({ map: vendingTexture(), color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false }),
  }),
  background(root, materials) {
    const centre = raceCentre(TOTAL_LENGTH);
    const lake = createWater(root, centre, LAKE_LEVEL, 30000);
    const massif = buildMassif();
    root.add(massifMesh(massif, materials.massif));
    addForest(root, massif, materials.pine);
    const lights = addValleyLights(root, centre);
    // A lit vending-machine panel by the machines at the summit car park (the glow at night).
    addInstances(root, new THREE.PlaneGeometry(1, 1.6), materials.vendingGlow, [getMatrix(-58, RAIL_OFFSET + 2.55, 1.05, new THREE.Vector3(1, 1, 1), -Math.PI / 2)]);
    return {
      update(elapsed) { lake.uniforms.time.value = elapsed; },
      setAtmosphere(atmosphere, glitter) {
        setWaterAtmosphere(lake, atmosphere, glitter);
        lights.opacity = THREE.MathUtils.smoothstep(atmosphere.lamps, 0.2, 0.9);
        lights.visible = lights.opacity > 0.01;
      },
    };
  },
  chunk(chunk: Chunk, materials: Materials) {
    // Roadside: the cutting rises on the uphill side, the verge drops away on the other (into the massif).
    const verge = SHOULDER_HALF_WIDTH - 0.05;
    for (const side of [1, -1] as const) {
      // Scenery laterals must run left → right (ascending), whichever side the strip is on.
      const offsets = [0, 0.8, 2.5, 6, 11, 18, 28].map(d => side * (verge + d));
      if (side < 0) offsets.reverse();
      const strip = getTerrainStrip(chunk.start, chunk.end, offsets, (s, offset, _j, roadY) => {
        const d = Math.abs(offset) - verge;
        const wall = clamp(wallSide(s) * side, 0, 1);
        const rough = Math.sin(s / 23 + d * 0.4) * 0.8 + Math.sin(s / 7.3) * 0.35;
        const up = d < 0.8 ? 0.15 : ease(0.8, 9, d) * (9 + 4 * Math.sin(s / 71)) + Math.max(0, d - 9) * 0.55 + rough * ease(1, 6, d);
        const down = -0.05 - Math.max(0, d - 1.2) * 0.85;
        const y = roadY + THREE.MathUtils.lerp(down, up, wall);
        const cut = ease(0.8, 12, d) * wall;
        const color = VERGE.clone().lerp(d < 9 ? CONCRETE : ROCK, cut).lerp(FOREST, ease(14, 30, d) * wall);
        color.multiplyScalar(0.9 + hash(s * 0.71 + d) * 0.16);
        return { y, color };
      }, 8);
      const mesh = new THREE.Mesh(strip, materials.terrain);
      mesh.receiveShadow = true;
      chunk.group.add(mesh);
    }
    // Guardrail reflectors (orange on the left, white on the right, Japanese style) every 15 m.
    const orange: THREE.Matrix4[] = [];
    const white: THREE.Matrix4[] = [];
    const scale = new THREE.Vector3(0.1, 0.12, 0.12);
    for (let s = Math.ceil(chunk.start / 15) * 15; s < chunk.end; s += 15) {
      orange.push(getMatrix(s, RAIL_OFFSET - 0.08, 1.02, scale));
      white.push(getMatrix(s, -(RAIL_OFFSET - 0.08), 1.02, scale));
    }
    const cubes = new THREE.BoxGeometry(1, 1, 1);
    addInstances(chunk.group, cubes, materials.reflector, orange);
    addInstances(chunk.group, cubes, materials.reflectorWhite, white);
    // Hairpin warnings 70 m before the sharp bends, on the outside of the turn.
    const signs: Record<'signLeft' | 'signRight', THREE.Matrix4[]> = { signLeft: [], signRight: [] };
    const posts: THREE.Matrix4[] = [];
    for (let s = Math.ceil(chunk.start / 10) * 10; s < chunk.end; s += 10) {
      const k = ROSSO_TRACK.curvature(s + 70);
      const before = ROSSO_TRACK.curvature(s + 50);
      if (Math.abs(k) < 1 / 95 || Math.abs(before) >= 1 / 95) continue;
      const right = k > 0;
      const lateral = (right ? 1 : -1) * (RAIL_OFFSET + 1.3);
      signs[right ? 'signRight' : 'signLeft'].push(getMatrix(s, lateral, 2.3, new THREE.Vector3(1.2, 1.2, 1.2), Math.PI));
      posts.push(getMatrix(s, lateral, 1.1, new THREE.Vector3(0.08, 2.2, 0.08)));
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    addInstances(chunk.group, plane, materials.signLeft, signs.signLeft);
    addInstances(chunk.group, plane, materials.signRight, signs.signRight);
    addInstances(chunk.group, cubes, materials.signPost, posts);
    // Cedars and pines on both sides (on top of the cutting, or down the slope), bushes and boulders on the verge.
    const slopeHeight = (s: number, side: 1 | -1, d: number) => clamp(wallSide(s) * side, 0, 1) > 0.5 ? 9 + Math.max(0, d - 9) * 0.55 : -(d - 1.2) * 0.85 - 0.5;
    for (let s = Math.ceil(chunk.start / 19) * 19; s < chunk.end; s += 19) {
      const n = hash(s * 1.7);
      for (const side of [1, -1] as const) {
        const d = 12 + hash(s * 3.1 + side) * 16;
        if (hash(s + side * 7) < 0.72) chunk.placements[hash(s * 0.3 + side) < 0.55 ? 'touge_pine_tall' : 'touge_pine_dark'].push({ distance: s + n * 9, lateral: side * (SHOULDER_HALF_WIDTH + d), height: slopeHeight(s, side, d), angle: n * 6, scale: 10 + n * 9 });
        if (hash(s * 2.3 + side) < 0.3) chunk.placements.touge_bush.push({ distance: s + 6, lateral: side * (SHOULDER_HALF_WIDTH + 2.2), height: clamp(wallSide(s) * side, 0, 1) > 0.5 ? 0.3 : -1.1, angle: n * 4, scale: 1.2 + n });
      }
      if (n < 0.16) {
        const side = wallSide(s) > 0 ? 1 : -1;
        chunk.placements[n < 0.07 ? 'touge_rock_tall' : 'touge_boulder'].push({ distance: s, lateral: side * (SHOULDER_HALF_WIDTH + 2.6), height: 0.4, angle: n * 9, scale: n < 0.07 ? 3.5 + n * 20 : 1.4 + n * 8 });
      }
    }
    // Utility poles down the valley side, every 46 m.
    for (let s = Math.ceil(chunk.start / 46) * 46; s < chunk.end; s += 46) {
      const side = wallSide(s) > 0 ? -1 : 1;
      chunk.placements.touge_pole.push({ distance: s, lateral: side * (RAIL_OFFSET + 1.6), height: slopeHeight(s, side, 2.2) * 0.4, angle: Math.PI / 2, scale: 9 });
    }
    // Summit car park (behind the start): vending machines, a torii and stone lanterns. Roadside shrines on the way
    // down, and the lakeside village before the finish.
    if (chunk.start <= -40 && chunk.end > -40) {
      for (const s of [-55, -61]) chunk.placements.touge_vending.push({ distance: s, lateral: RAIL_OFFSET + 3, height: 0, angle: -Math.PI / 2, scale: 1.9 });
      chunk.placements.touge_torii.push({ distance: -95, lateral: RAIL_OFFSET + 9, height: 0, angle: 0, scale: 6.5 });
      for (const s of [-102, -88]) chunk.placements.touge_lantern.push({ distance: s, lateral: RAIL_OFFSET + 4.5, height: 0, angle: 0, scale: 2.2 });
    }
    for (const shrine of [2650, 4630, 6900]) {
      if (shrine < chunk.start || shrine >= chunk.end) continue;
      const side = wallSide(shrine) > 0 ? 1 : -1;
      chunk.placements.touge_torii.push({ distance: shrine, lateral: side * (SHOULDER_HALF_WIDTH + 3.5), height: 0.2, angle: 0, scale: 5.5 });
      for (const ds of [-6, 6]) chunk.placements.touge_lantern.push({ distance: shrine + ds, lateral: side * (SHOULDER_HALF_WIDTH + 2), height: 0.1, angle: 0, scale: 2 });
    }
    for (let s = Math.ceil(chunk.start / 34) * 34; s < chunk.end; s += 34) {
      if (s < TOTAL_LENGTH - 900 || s > TOTAL_LENGTH + 500) continue;
      const n = hash(s * 4.4);
      const side = n < 0.5 ? 1 : -1;
      chunk.placements[n < 0.25 || n > 0.75 ? 'touge_house_a' : 'touge_house_b'].push({ distance: s, lateral: side * (RAIL_OFFSET + 10 + n * 14), height: slopeHeight(s, side, 8) * 0.3, angle: side > 0 ? -Math.PI / 2 : Math.PI / 2, scale: 6 + n * 3 });
    }
  },
};
