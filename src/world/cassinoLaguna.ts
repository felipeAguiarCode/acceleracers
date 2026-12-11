import * as THREE from 'three';
import { HEART_STAGE_METRES, heartRoadIsClear, type HeartArea, type HeartRoad } from '../heartRoads';
import { getRoadSample, sceneryPoint, SHOULDER_HALF_WIDTH } from '../track';
import {
  addInstances, createWater, getMatrix, getSignTexture, getTerrainStrip, hash, setWaterAtmosphere,
  type Chunk, type Materials, type WorldTheme,
} from './common';

export const LAGUNA_SEA_LEVEL = 0;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BUOY = new THREE.CylinderGeometry(0.52, 0.86, 1.3, 8);
const CHIP = new THREE.CylinderGeometry(1, 1, 1, 32).rotateX(Math.PI / 2);
const GOLD = '#ffc472';
const PINK = '#ff629e';
const CYAN = '#6ef6eb';
const BOAT_HULL = new THREE.BufferGeometry();
const hullVertices = [
  -1.9, .65, -4.7, 1.9, .65, -4.7, 2.2, .78, 1.6, 1.35, .9, 3.9, 0, 1.14, 5.5, -1.35, .9, 3.9, -2.2, .78, 1.6,
  -1.4, -.5, -4.5, 1.4, -.5, -4.5, 1.45, -.55, 1.4, .85, -.43, 3.6, 0, -.22, 5.1, -.85, -.43, 3.6, -1.45, -.55, 1.4,
];
const hullIndices = [0, 6, 5, 0, 5, 4, 0, 4, 3, 0, 3, 2, 0, 2, 1];
for (let i = 0; i < 7; i++) {
  const next = (i + 1) % 7;
  hullIndices.push(i, next, i + 7, next, next + 7, i + 7);
}
BOAT_HULL.setAttribute('position', new THREE.Float32BufferAttribute(hullVertices, 3));
BOAT_HULL.setIndex(hullIndices);
BOAT_HULL.computeVertexNormals();

export const CASSINO_LAGUNA_THEME: WorldTheme = {
  models: [],
  lamps: { spacing: 38, layout: 'both' },
  kerbs: true,
  shoulderMaterial: 'lagunaDeck',
  cityLight: {
    sky: new THREE.Color('#877ba8'), ground: new THREE.Color('#656b8d'), fog: new THREE.Color('#26243c'),
    hemi: 0.25, tint: 0.27, environment: 0.05, pool: 0.55,
  },
  materials: () => ({
    lagunaDeck: new THREE.MeshStandardMaterial({ color: '#47516d', roughness: 0.82 }),
    casinoStone: new THREE.MeshStandardMaterial({ color: '#85738b', roughness: 0.61 }),
    casinoGlass: new THREE.MeshStandardMaterial({ color: '#28233c', emissive: '#403056', emissiveIntensity: 0.36, roughness: 0.38 }),
    casinoGold: new THREE.MeshBasicMaterial({ color: new THREE.Color(GOLD).multiplyScalar(1.7), toneMapped: false }),
    casinoPink: new THREE.MeshBasicMaterial({ color: new THREE.Color(PINK).multiplyScalar(1.9), toneMapped: false }),
    casinoCyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(1.6), toneMapped: false }),
    lagunaHull: new THREE.MeshStandardMaterial({ color: '#ebedee', roughness: 0.43 }),
    lagunaCabin: new THREE.MeshStandardMaterial({ color: '#405a71', emissive: '#a69774', emissiveIntensity: 0.43, roughness: 0.35 }),
    lagunaTrim: new THREE.MeshStandardMaterial({ color: '#273b53', roughness: 0.56 }),
    lagunaPortLight: new THREE.MeshBasicMaterial({ color: '#ff5c56' }),
    lagunaStarboardLight: new THREE.MeshBasicMaterial({ color: '#62ffc9' }),
  }),
  background(root) {
    const sea = createWater(root, new THREE.Vector3(0, 0, 6800), LAGUNA_SEA_LEVEL);
    return {
      update(elapsed) { sea.uniforms.time.value = elapsed; },
      setAtmosphere(atmosphere, direction) { setWaterAtmosphere(sea, atmosphere, direction); },
    };
  },
  chunk() {},
};

export function addLagunaViaduct(chunk: Chunk, materials: Materials, widen: (distance: number) => number): void {
  const edge = SHOULDER_HALF_WIDTH + 2.6;
  const deckColor = new THREE.Color('#e0e5ed');
  const offsets = [-edge - 0.35, -edge, -SHOULDER_HALF_WIDTH, SHOULDER_HALF_WIDTH, edge, edge + 0.35].map(offset =>
    (s: number) => offset + Math.sign(offset) * widen(s));
  const deck = getTerrainStrip(chunk.start, chunk.end, offsets, (_s, _lateral, index, y) => ({
    y: y - (index === 0 || index === offsets.length - 1 ? 1.55 : 0.08), color: deckColor,
  }), 6);
  chunk.group.add(new THREE.Mesh(deck, materials.lagunaDeck));
  const piers: THREE.Matrix4[] = [];
  for (let s = Math.ceil((chunk.start + 4) / 52) * 52; s < chunk.end - 4; s += 52) {
    const depth = getRoadSample(s).position.y - LAGUNA_SEA_LEVEL;
    piers.push(getMatrix(s, 0, -depth / 2 - 0.9, new THREE.Vector3(4.5, depth - 1, 4.2)));
    piers.push(getMatrix(s, 0, -1.8, new THREE.Vector3(13, 0.8, 4.2)));
  }
  addInstances(chunk.group, BOX, materials.lagunaDeck, piers);
}

function addLagunaBoats(chunk: Chunk, area: HeartArea, materials: Materials, road: HeartRoad): void {
  const stageStart = area.stage * HEART_STAGE_METRES;
  const seed = area.stage * 73 + area.column * 17;
  const marina = area.stage === 0 ? [78, 115, 158, 210, 252] : [];
  const offshore = [1000, 1470, 1910, 2210].map((offset, i) => stageStart + offset + 220 * hash(seed + i * 8.19));
  for (const [index, distance] of [...marina, ...offshore].entries()) {
    if (distance < chunk.start || distance >= chunk.end) continue;
    const variation = seed + index * 2.57;
    const side = index < marina.length ? (index % 3 === 1 ? 1 : -1) : hash(variation + 49.2) < 0.5 ? -1 : 1;
    const offset = index < marina.length ? 96 + 23 * hash(variation + 0.6) : 55 + 37 * hash(variation + 0.6);
    const point = sceneryPoint(getRoadSample(distance), side * offset);
    const yacht = index % 3 !== 2;
    const size = (yacht ? 1.18 : 0.61) + (yacht ? 0.87 : 0.34) * hash(variation + 4.4);
    if (!heartRoadIsClear(road, point.x, point.z, 6 * size, SHOULDER_HALF_WIDTH)) continue;
    const vessel = new THREE.Group();
    vessel.name = yacht ? 'Laguna yacht' : 'Laguna boat';
    vessel.position.set(point.x, LAGUNA_SEA_LEVEL - 0.03, point.z);
    vessel.rotation.y = (hash(variation + 30.1) - 0.5) * Math.PI * 1.65;
    vessel.scale.setScalar(size);
    vessel.add(new THREE.Mesh(BOAT_HULL, materials.lagunaHull));
    const part = (material: string, x: number, y: number, z: number, width: number, height: number, length: number) => {
      const mesh = new THREE.Mesh(BOX, materials[material]);
      mesh.position.set(x, y, z);
      mesh.scale.set(width, height, length);
      vessel.add(mesh);
    };
    part('lagunaTrim', 0, .83, -1.35, 3.4, .13, 6.3);
    part('lagunaCabin', 0, 1.41, .15, yacht ? 3.15 : 2.5, 1.02, yacht ? 4.5 : 2.55);
    part('lagunaHull', 0, 1.98, -.24, 3.48, .27, yacht ? 5.15 : 3.05);
    if (yacht) {
      part('lagunaCabin', 0, 2.42, .17, 2.43, .61, 2.57);
      part('lagunaHull', 0, 2.8, -.04, 2.81, .18, 3.35);
    }
    const mast = yacht ? 2.8 : 2.08;
    part('lagunaHull', 0, mast + .58, -.63, .1, 1.18, .1);
    part('lagunaHull', 0, mast + .93, -.63, .77, .085, .11);
    part('lagunaPortLight', -1.64, 1.78, .82, .2, .17, .25);
    part('lagunaStarboardLight', 1.64, 1.78, .82, .2, .17, .25);
    chunk.detail.add(vessel);
  }
}

export function addLagunaResorts(chunk: Chunk, area: HeartArea, materials: Materials, road: HeartRoad): void {
  addLagunaBoats(chunk, area, materials, road);
  const localStart = area.stage * HEART_STAGE_METRES;
  const district = area.stage * 11 + area.column;
  const at = area.stage === 0 ? [132, 440, 860, 1460, 2060, 2495]
    : [1040, 1390, 1890, 2470].map((offset, i) => localStart + offset + hash(district + i) * 46);
  const floats: THREE.Matrix4[] = [], lamps: THREE.Matrix4[] = [], red: THREE.Matrix4[] = [];
  for (let s = Math.ceil(Math.max(chunk.start, 20) / 91) * 91; s < chunk.end; s += 91) {
    const seed = s * 0.37 + district;
    const side = hash(seed) < 0.5 ? -1 : 1;
    const point = sceneryPoint(getRoadSample(s), side * (33 + hash(seed + 1) * 8));
    if (!heartRoadIsClear(road, point.x, point.z, 1.6, SHOULDER_HALF_WIDTH)) continue;
    const y = LAGUNA_SEA_LEVEL - point.y;
    floats.push(getMatrix(s, side * (33 + hash(seed + 1) * 8), y + 0.35, new THREE.Vector3(1, 1, 1)));
    (side > 0 ? lamps : red).push(getMatrix(s, side * (33 + hash(seed + 1) * 8), y + 1.22, new THREE.Vector3(.42, .65, .42)));
  }
  addInstances(chunk.detail, BUOY, materials.lagunaTrim, floats);
  addInstances(chunk.detail, BUOY, materials.lagunaStarboardLight, lamps);
  addInstances(chunk.detail, BUOY, materials.lagunaPortLight, red);
  for (const distance of at) {
    if (distance < chunk.start || distance >= chunk.end) continue;
    const sample = getRoadSample(distance);
    const index = at.indexOf(distance);
    const side = (area.column > area.stage / 2 ? 1 : -1) * (index % 3 === 2 ? -1 : 1);
    const main = area.stage === 0 && distance === at[0];
    const marina = !main && index % 2 === 0;
    const width = main ? 59 : marina ? 32 : 39 + 9 * hash(distance);
    const depth = main ? 44 : marina ? 22 : 28;
    const height = main ? 21 : marina ? 7.8 : 16 + 13 * hash(distance + 3);
    const radius = Math.hypot(width + 4, depth + 4) / 2;
    const lateral = side * (area.stage === 0 ? 49 : 54);
    const point = sceneryPoint(sample, lateral);
    if (!heartRoadIsClear(road, point.x, point.z, radius, SHOULDER_HALF_WIDTH)) continue;
    const trim = materials[area.column % 2 ? 'casinoCyan' : 'casinoPink'];
    const stone: THREE.Matrix4[] = [], glass: THREE.Matrix4[] = [], gold: THREE.Matrix4[] = [], neon: THREE.Matrix4[] = [];
    const frame = new THREE.Matrix4().makeRotationY(sample.heading).setPosition(point);
    const box = (list: THREE.Matrix4[], x: number, y: number, z: number, w: number, h: number, d: number) => {
      const local = new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
      list.push(local.premultiply(frame));
    };
    const foundation = point.y - LAGUNA_SEA_LEVEL;
    box(stone, 0, -foundation / 2 - 0.25, 0, width + 4, foundation + 0.5, depth + 4);
    box(glass, 0, height / 2, 0, width, height, depth);
    for (let level = 1; level < height; level += 3.2) {
      box(neon, 0, level, 0, width + 0.28, 0.14, depth + 0.28);
    }
    box(gold, 0, height, 0, width + 0.65, 0.46, depth + 0.65);
    box(stone, 0, height + 2.2, 0, width * 0.79, 4.2, depth * 0.8);
    box(gold, 0, height + 4.3, 0, width * 0.81, 0.3, depth * 0.81);
    for (const x of [-0.44, -0.26, 0.26, 0.44]) {
      box(stone, x * width, height / 2, -depth / 2, 0.85, height, 1.35);
      box(gold, x * width, height / 2, -depth / 2 - 0.71, 0.24, height, 0.12);
    }
    if (marina) {
      box(stone, 0, 2.9, -depth * 0.41, width * 0.84, 0.34, 6.5);
      for (const x of [-0.36, 0, 0.36]) box(gold, width * x, 1.5, -depth * 0.5, 0.25, 3, 0.25);
    } else {
      box(glass, width * 0.13, height + 5.4, depth * 0.07, width * 0.50, 2.4, depth * 0.48);
      box(neon, width * 0.13, height + 6.65, depth * 0.07, width * 0.51, .25, depth * 0.49);
      for (let floor = 2.4; floor < height - 1; floor += 3.2) {
        for (const x of [-0.36, -0.12, 0.12, 0.36]) {
          if (hash(distance + floor + x * 91) > .28) box(gold, width * x, floor, -depth / 2 - .08, width * .095, .8, .18);
        }
      }
    }
    for (const [transforms, material] of [[stone, materials.casinoStone], [glass, materials.casinoGlass],
      [gold, materials.casinoGold], [neon, trim]] as const) addInstances(chunk.detail, BOX, material, transforms);

    const label = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.7, width * 0.21), new THREE.MeshBasicMaterial({
      map: getSignTexture(main ? 'CASSINO LAGUNA' : marina ? 'LAGUNA FERRY' : area.name.toUpperCase(), main ? '♠   ♥   ♦   ♣' : 'LAGUNA BAY', GOLD, 512, '#2b152d'),
    }));
    label.position.set(0, height + 3.6, -depth * 0.41);
    label.rotation.y = Math.PI;
    label.applyMatrix4(frame);
    chunk.detail.add(label);
    if (marina) continue;
    const chip = new THREE.Mesh(CHIP, trim);
    chip.applyMatrix4(getMatrix(distance, lateral, height + 7, new THREE.Vector3(3.1, 3.1, 0.7), Math.PI / 4));
    chip.name = 'casino-chip';
    chunk.detail.add(chip);
  }
}
