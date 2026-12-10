import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KUROTAKE } from '../kurotake';
import { RAIL_OFFSET, SHOULDER_HALF_WIDTH, getRoadSample, sceneryPoint } from '../track';
import { sharpTexture } from '../render/sharpTextures';
import {
  addInstances, blocksRoad, ease, getMatrix, getRoadClearance, getSignTexture, getTerrainStrip, hash, isCleared,
  type Chunk, type Materials, type WorldTheme,
} from './common';
import { addSkidMarks, buildMassif, MASSIF_CELL, massifHeight, type Massif } from './touge';

const MODELS = ['sakura_cedar', 'touge_pine_tall', 'touge_fern', 'touge_bush', 'touge_boulder', 'touge_torii', 'touge_house_a'] as const;
const groundColors = ['#788583', '#637767', '#778376', '#557263', '#758571'].map(hex => new THREE.Color(hex));
const MASSIFS = new WeakMap<Materials, Massif>();
const LOADS = new WeakMap<THREE.Material, Promise<THREE.Texture>>();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SIGN = new THREE.PlaneGeometry(3.8, 1.2);
const FAR_CEDAR = new THREE.ConeGeometry(1, 1, 7, 1);
const TRUNK = new THREE.CylinderGeometry(0.65, 1, 1, 6);
const CEDAR_LAYERS = [0.42, 0.59, 0.75, 0.88].map((y, i) =>
  new THREE.ConeGeometry(1 - i * 0.2, i === 3 ? 0.29 : 0.35, 8).rotateY(i * 0.61).translate(0, y, 0));
const CEDAR_CROWN = mergeGeometries(CEDAR_LAYERS)!;
CEDAR_LAYERS.forEach(geometry => geometry.dispose());
const BRUSH = new THREE.IcosahedronGeometry(1, 1);
const SHADE = new THREE.Color('#223b35');
const GREEN = new THREE.Color('#4c6556');

function stageAt(distance: number): number {
  return Math.max(0, Math.min(KUROTAKE.stages.length - 1, Math.floor(distance / KUROTAKE.stages[0].length)));
}

function textured(name: string, color: string, roughness: number): THREE.MeshStandardMaterial {
  const loader = new THREE.TextureLoader();
  let texture: THREE.Texture;
  const ready = new Promise<THREE.Texture>(resolve => {
    texture = loader.load(`./assets/environment/kurotake_${name}.webp`, map => {
      sharpTexture(map);
      resolve(map);
    }, undefined, error => {
      console.warn(`Kurotake texture ${name} failed to load`, error);
      resolve(texture);
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
  });
  const material = new THREE.MeshStandardMaterial({ color, map: texture!, vertexColors: true, roughness, side: THREE.DoubleSide });
  LOADS.set(material, ready);
  return material;
}

function hillSide(distance: number): number {
  return Math.tanh(2.2 * Math.sin(distance / 345 + Math.sin(distance / 710) + 0.65));
}

function terrainHeight(massif: Massif, distance: number, lateral: number, roadY: number): number {
  const fromEdge = Math.abs(lateral) - SHOULDER_HALF_WIDTH;
  const wall = Math.max(0, hillSide(distance) * Math.sign(lateral));
  const bank = (wall * (stageAt(distance) === 3 ? 10.5 : 6.3) - 2.7) * ease(1.3, 11, fromEdge);
  const ledge = (0.7 * Math.sin(distance / 19.3) + 0.4 * Math.cos(distance / 6.2 + fromEdge)) * ease(2.4, 8, fromEdge);
  if (fromEdge <= 15) return roadY - 0.07 + bank + ledge;
  const point = sceneryPoint(getRoadSample(distance), lateral);
  return THREE.MathUtils.lerp(roadY - 0.07 + bank + ledge, massifHeight(massif, point.x, point.z) + 0.08, ease(15, 31, fromEdge));
}

function texturedStrip(chunk: Pick<Chunk, 'start' | 'end'>, offsets: number[], massif: Massif, step: number, rock: boolean): THREE.BufferGeometry {
  const tint = new THREE.Color();
  const geometry = getTerrainStrip(chunk.start, chunk.end, offsets, (s, lateral, _index, roadY) => {
    const stage = stageAt(s);
    tint.copy(groundColors[stage]).lerp(groundColors[Math.min(stage + 1, 4)], ease(KUROTAKE.stages[stage].end - 250, KUROTAKE.stages[stage].end, s));
    tint.multiplyScalar(0.90 + 0.10 * Math.sin(s * 0.162 + lateral * 0.22));
    return { y: terrainHeight(massif, s, lateral, roadY) + (rock ? 0.028 : 0), color: tint };
  }, step);
  const rows = offsets.length;
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const intervals = position.count / rows - 1;
  for (let i = 0; i < position.count; i++) {
    const s = THREE.MathUtils.lerp(chunk.start, chunk.end, Math.floor(i / rows) / intervals);
    const lateral = offsets[i % rows];
    uv[i * 2] = (lateral + (rock ? position.getY(i) * 0.32 : 0)) / (rock ? 3.2 : 3.7);
    uv[i * 2 + 1] = s / (rock ? 3.2 : 3.7);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

function carvedMassif(): Massif {
  const massif = buildMassif({ floor: 29, ridges: 13, carveRoad: false });
  const clearance = getRoadClearance();
  if (!clearance) return massif;
  for (let j = 0; j < massif.nz; j++) for (let i = 0; i < massif.nx; i++) {
    const index = j * massif.nx + i;
    if (massif.distance[index] > 75) continue;
    const x = massif.minX + i * MASSIF_CELL, z = massif.minZ + j * MASSIF_CELL;
    const distance = clearance.distance(x, z);
    if (distance >= 50) continue;
    const roadY = KUROTAKE.track().elevation(clearance.nearestAlong(x, z));
    const cap = roadY - 9 + 26 * ease(32, 50, distance);
    massif.height[index] = Math.min(massif.height[index], cap);
  }
  return massif;
}

function drawMassif(root: THREE.Group, m: Massif, materials: Materials): void {
  const tile = 26;
  const tint = new THREE.Color();
  for (let row = 0; row < m.nz - 1; row += tile) for (let column = 0; column < m.nx - 1; column += tile) {
    const width = Math.min(tile + 1, m.nx - column), height = Math.min(tile + 1, m.nz - row);
    const positions = new Float32Array(width * height * 3);
    const colors = new Float32Array(positions.length);
    const indices: number[] = [];
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const k = (j + row) * m.nx + i + column;
      const offset = j * width + i;
      const x = m.minX + (i + column) * MASSIF_CELL, z = m.minZ + (j + row) * MASSIF_CELL;
      positions.set([x, m.height[k], z], offset * 3);
      tint.copy(SHADE).lerp(GREEN, 0.33 + 0.32 * Math.sin(x / 93 + Math.cos(z / 63)) + hash(k * 1.49) * 0.22);
      tint.toArray(colors, offset * 3);
      if (j + 1 < height && i + 1 < width) indices.push(offset, offset + width, offset + 1, offset + 1, offset + width, offset + width + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mountain = new THREE.Mesh(geometry, materials.forestMountain);
    mountain.name = 'kurotake-mountain';
    root.add(mountain);
  }
}

function drawForest(root: THREE.Group, m: Massif, materials: Materials): void {
  const treesByTile = new Map<string, THREE.Matrix4[]>();
  const clearance = getRoadClearance();
  const space = 17;
  const pose = new THREE.Object3D();
  for (let z = m.minZ + space; z < m.minZ + (m.nz - 2) * MASSIF_CELL; z += space) {
    for (let x = m.minX + space; x < m.minX + (m.nx - 2) * MASSIF_CELL; x += space) {
      const seed = x * 0.127 + z * 0.72;
      const px = x + (hash(seed) - 0.5) * space;
      const pz = z + (hash(seed + 3.31) - 0.5) * space;
      const i = Math.round((px - m.minX) / MASSIF_CELL);
      const j = Math.round((pz - m.minZ) / MASSIF_CELL);
      const d = m.distance[j * m.nx + i];
      if (d < 32 || d > 260 || hash(seed + 7.68) < 0.12 || (clearance && clearance.distance(px, pz) < 36)) continue;
      const height = 10 + 13 * hash(seed + 1.12);
      const y = massifHeight(m, px, pz);
      if (y < 31) continue;
      pose.position.set(px, y + height * 0.48, pz);
      pose.rotation.y = hash(seed + 13.5) * Math.PI;
      pose.scale.set(height * 0.29, height, height * 0.29);
      pose.updateMatrix();
      const key = `${Math.floor(x / 270)},${Math.floor(z / 270)}`;
      const trees = treesByTile.get(key);
      if (trees) trees.push(pose.matrix.clone()); else treesByTile.set(key, [pose.matrix.clone()]);
    }
  }
  for (const trees of treesByTile.values()) {
    const forest = addInstances(root, FAR_CEDAR, materials.farCedars, trees);
    if (forest) forest.name = 'kurotake-cedar-canopy';
  }
}

function addPlants(chunk: Chunk, m: Massif): void {
  const add = (name: typeof MODELS[number], s: number, lateral: number, scale: number, angle: number) => {
    if (s < chunk.start || s >= chunk.end || isCleared(s, lateral, scale) || blocksRoad(s, lateral, scale * 0.36)) return;
    const y = getRoadSample(s).position.y;
    chunk.placements[name].push({ distance: s, lateral, scale, angle, height: terrainHeight(m, s, lateral, y) - y - 0.12 });
  };
  for (let base = Math.ceil(chunk.start / 9) * 9; base < chunk.end; base += 9) {
    for (const side of [-1, 1]) {
      const seed = base * 0.093 + side * 47.3;
      const s = base + hash(seed) * 7;
      const z = stageAt(s);
      const spread = s < 150 ? 6 : 0;
      const lateral = side * (RAIL_OFFSET + 4.9 + hash(seed + 3.2) * 5.4 + spread);
      if (hash(seed + 2.8) > 0.07) {
        add(hash(seed + 7.3) > 0.31 ? 'sakura_cedar' : 'touge_pine_tall', s, lateral,
          12 + hash(seed + 3.71) * 7.5 + (z === 1 || z === 3 ? 2 : 0), hash(seed + 1.4) * 6.28);
      }
      add('touge_fern', base + 1.1, side * (RAIL_OFFSET + 1.6 + hash(seed + 18.1) * 3), 1 + hash(seed + 9.2) * 1.1, seed);
      if (z === 3 || hash(seed + 12.1) > 0.45) {
        add('touge_fern', base + 6.7, side * (RAIL_OFFSET + 2.3 + hash(seed + 28.1) * 4.2), 1.05 + hash(seed + 25.1) * 0.9, -seed);
      }
      if (hash(seed + 13.4) > 0.62) add('touge_bush', s, side * (RAIL_OFFSET + 2.5 + hash(seed + 8.2) * 9), 1.2 + hash(seed + 3.7) * 1.7, seed);
      if (hash(seed + 23.4) > 0.93) add('touge_boulder', s, side * (RAIL_OFFSET + 5.1 + hash(seed + 1.2) * 5), 2 + hash(seed + 37.1) * 3.4, seed);
    }
  }
  add('touge_torii', 125, RAIL_OFFSET + 6.5, 5.6, Math.PI / 2);
  add('touge_house_a', 9060, -RAIL_OFFSET - 10.5, 6.8, Math.PI / 2);
  add('touge_house_a', 18670, RAIL_OFFSET + 8.5, 6.2, -Math.PI / 2);
}

function addCedarBelt(chunk: Chunk, m: Massif, materials: Materials): void {
  const crowns: THREE.Matrix4[] = [], trunks: THREE.Matrix4[] = [], brush: THREE.Matrix4[] = [];
  for (let s = Math.ceil(chunk.start / 7.5) * 7.5; s < chunk.end - 4; s += 7.5) for (const side of [-1, 1]) {
    const seed = s * 0.941 + side * 34.1;
    const at = s + hash(seed) * 4;
    const roadY = getRoadSample(at).position.y;
    const yaw = hash(seed + 0.6) * Math.PI * 2;
    for (const row of [0, 1]) {
      const lateral = side * (17 + row * 11 + 8 * hash(seed + row * 4.41 + 1.13));
      const radius = 2.9 + hash(seed + 1.7 + row * 3.2) * 1.5;
      const height = 10 + row * 2 + 7 * hash(seed + 3.2 + row * 2.19);
      if (isCleared(at, lateral, height) || blocksRoad(at, lateral, radius)) continue;
      const y = terrainHeight(m, at, lateral, roadY) - roadY;
      crowns.push(getMatrix(at, lateral, y - 0.32, new THREE.Vector3(radius, height, radius), yaw));
      trunks.push(getMatrix(at, lateral, y + height * 0.26 - 0.28, new THREE.Vector3(radius * 0.072, height * 0.57, radius * 0.072), yaw));
    }
    const undergrowth = side * (RAIL_OFFSET + 3.6 + 8.3 * hash(seed + 4.6));
    const radius = 1.65 + hash(seed + 12.4) * 1.1;
    if (!isCleared(at, undergrowth, 2) && !blocksRoad(at, undergrowth, radius)) {
      const y = terrainHeight(m, at, undergrowth, roadY) - roadY;
      brush.push(getMatrix(at, undergrowth, y + radius * 0.21, new THREE.Vector3(radius, radius * 0.59, radius * 0.76), yaw));
    }
  }
  for (const [geometry, material, transforms] of [[CEDAR_CROWN, materials.farCedars, crowns], [TRUNK, materials.cedarBark, trunks],
    [BRUSH, materials.forestBrush, brush]] as const) {
    const mesh = addInstances(chunk.group, geometry, material, transforms);
    if (mesh) mesh.name = 'kurotake-understory';
  }
}

function addRoadside(chunk: Chunk, m: Massif, materials: Materials): void {
  const posts: THREE.Matrix4[] = [], drains: THREE.Matrix4[] = [];
  for (const stage of KUROTAKE.stages) {
    const s = stage.start + 106;
    const side = -1;
    const lateral = side * (RAIL_OFFSET + 2.4);
    if (s < chunk.start || s >= chunk.end || isCleared(s, lateral, 2) || blocksRoad(s, lateral, 2)) continue;
    const roadY = getRoadSample(s).position.y;
    const height = terrainHeight(m, s, lateral, roadY) - roadY;
    const sign = new THREE.Mesh(SIGN, new THREE.MeshBasicMaterial({
      map: getSignTexture(stage.name.toUpperCase(), 'KUROTAKE FOREST ROAD', '#bce9be', 512, '#153b2c'),
      side: THREE.DoubleSide,
    }));
    sign.applyMatrix4(getMatrix(s, lateral, height + 2.25, new THREE.Vector3(1, 1, 1), Math.PI));
    sign.name = 'kurotake-stage-sign';
    chunk.detail.add(sign);
    for (const offset of [-1.23, 1.23]) {
      const post = lateral + offset;
      const foot = terrainHeight(m, s, post, roadY) - roadY - 0.16;
      const top = height + 2.25;
      posts.push(getMatrix(s + 0.05, post, (foot + top) / 2, new THREE.Vector3(0.12, top - foot, 0.12)));
    }
  }
  for (let s = Math.max(11415, Math.ceil(chunk.start / 18) * 18); s < Math.min(chunk.end, 14320); s += 18) {
    const lateral = Math.sign(hillSide(s)) * (RAIL_OFFSET + 0.78);
    if (blocksRoad(s, lateral, 0.28)) continue;
    const y = getRoadSample(s).position.y;
    drains.push(getMatrix(s, lateral, terrainHeight(m, s, lateral, y) - y + 0.065, new THREE.Vector3(0.4, 0.13, 9)));
  }
  addInstances(chunk.detail, BOX, materials.forestPosts, posts);
  const channel = addInstances(chunk.detail, BOX, materials.ravineDrain, drains);
  if (channel) channel.name = 'kurotake-ravine-drainage';
}

export const KUROTAKE_THEME: WorldTheme = {
  models: MODELS,
  modelAnchors: { sakura_cedar: 'trunk' },
  modelTints: {
    touge_pine_tall: { leafsDark: 0x284d39, woodBarkDark: 0x4c3e34 },
    touge_boulder: { dirt: 0x67706b, grass: 0x435944 },
  },
  lamps: { spacing: 115, layout: 'alternate' },
  kerbs: false,
  solidCentre: true,
  shoulderMaterial: 'forestShoulder',
  materials() {
    const floor = textured('forest_leaves_02', '#a7b09e', 0.94);
    const rock = textured('mossy_rock', '#abb1a5', 0.74);
    rock.polygonOffset = true;
    rock.polygonOffsetFactor = -1;
    rock.polygonOffsetUnits = -1;
    return {
      forestFloor: floor, forestRock: rock,
      forestShoulder: new THREE.MeshStandardMaterial({ color: '#535951', roughness: 0.97 }),
      forestMountain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
      farCedars: new THREE.MeshStandardMaterial({ color: '#2c5145', roughness: 1, flatShading: true }),
      cedarBark: new THREE.MeshStandardMaterial({ color: '#473d35', roughness: 1 }),
      forestBrush: new THREE.MeshStandardMaterial({ color: '#3b6043', roughness: 0.95, flatShading: true }),
      forestPosts: new THREE.MeshStandardMaterial({ color: '#57645e', roughness: 0.65, metalness: 0.25 }),
      ravineDrain: new THREE.MeshStandardMaterial({ color: '#4a5653', roughness: 0.47 }),
      skid: new THREE.MeshBasicMaterial({ color: '#151617', vertexColors: true, transparent: true, opacity: 0.56,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    };
  },
  background(root, materials) {
    const massif = carvedMassif();
    MASSIFS.set(materials, massif);
    drawMassif(root, massif, materials);
    drawForest(root, massif, materials);
    return { ready: Promise.all([LOADS.get(materials.forestFloor), LOADS.get(materials.forestRock)]) };
  },
  chunk(chunk, materials) {
    const massif = MASSIFS.get(materials)!;
    const cutGeometries: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const offsets = [-0.02, 1.4, 3.4, 6, 9, 15, 23, 32].map(d => side * (SHOULDER_HALF_WIDTH + d));
      const ground = new THREE.Mesh(texturedStrip(chunk, offsets, massif, 4, false), materials.forestFloor);
      ground.receiveShadow = true;
      ground.name = 'kurotake-verge';
      chunk.group.add(ground);
      for (let s = chunk.start; s < chunk.end; s += 30) {
        if (hillSide(s + 15) * side < 0.64 || isCleared(s + 15, RAIL_OFFSET + 5, 4)) continue;
        const cutOffsets = [2.8, 3.4, 6, 9, 12.5].map(d => side * (SHOULDER_HALF_WIDTH + d));
        cutGeometries.push(texturedStrip({ start: s, end: s + 30 }, cutOffsets, massif, 4, true));
      }
    }
    if (cutGeometries.length) {
      const cut = new THREE.Mesh(mergeGeometries(cutGeometries)!, materials.forestRock);
      cutGeometries.forEach(geometry => geometry.dispose());
      cut.receiveShadow = true;
      cut.name = 'kurotake-mossy-cut';
      chunk.group.add(cut);
    }
    addRoadside(chunk, massif, materials);
    addPlants(chunk, massif);
    addCedarBelt(chunk, massif, materials);
    addSkidMarks(chunk, materials);
  },
};
