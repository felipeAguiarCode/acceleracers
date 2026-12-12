import * as THREE from 'three';
import { autumnElevation, AUTUMN_LAP } from '../autumnRing';
import { getRoadSample, sceneryPoint } from '../track';
import { addInstances, getMatrix, getSignTexture, getTerrainStrip, hash, type Chunk, type Materials, type WorldTheme } from './common';

const trees = ['sakura_maple_a', 'sakura_maple_b', 'touge_maple', 'touge_birch'];
const ground = (z: number) => autumnElevation(z) - 0.85;
const grass = new THREE.Color('#87924a');
const box = new THREE.BoxGeometry(1, 1, 1);

function paddock(chunk: Chunk, materials: Materials) {
  // Grandstand on the outside of the pit straight, garages on the infield.
  const batches = new Map<string, THREE.Matrix4[]>();
  const part = (mat: string, s: number, side: number, up: number, width: number, height: number, depth: number) => {
    const point = sceneryPoint(getRoadSample(s), side);
    const level = ground(point.z) - point.y + up;
    const parts = batches.get(mat) ?? [];
    parts.push(getMatrix(s, side, level, new THREE.Vector3(width, height, depth)));
    batches.set(mat, parts);
  };
  for (let s = 12; s <= 86; s += 12) {
    if (s < chunk.start || s >= chunk.end) continue;
    for (let row = 0; row < 5; row++) {
      part('concrete', s, 14 + row * 1.35, 0.28 + row * 0.45, 1.5, 0.65 + row * 0.75, 12);
      part(row % 2 ? 'ochre' : 'claret', s, 14.2 + row * 1.35, 0.67 + row * 0.83, 0.58, 0.19, 11.8);
    }
    part('metal', s, 20.8, 3.95, 0.22, 8.1, 0.23);
    part('dark', s, 17.3, 7.9, 9.2, 0.35, 12.05);
  }
  for (const s of [AUTUMN_LAP - 50, AUTUMN_LAP - 35, AUTUMN_LAP - 20, AUTUMN_LAP - 5, 10, 25, 40]) {
    if (s < chunk.start || s >= chunk.end) continue;
    part('concrete', s, -20, 2.15, 9.8, 4.5, 15);
    part('claret', s, -19.6, 4.53, 11.6, 0.4, 15);
    for (const dz of [-4.6, 0, 4.6]) part('dark', s + dz, -14.99, 1.5, 0.25, 2.9, 3.65);
    part('glass', s, -19.4, 5.75, 7.9, 2.15, 14.7);
    part('white', s, -19.4, 6.9, 9.1, 0.2, 15);
  }
  for (const [mat, matrices] of batches) addInstances(chunk.detail, box, materials[mat], matrices, true);
}

export const AUTUMN_THEME: WorldTheme = {
  models: [...trees, 'gp_marquee', 'gp_flag', 'gp_bleachers'], kerbs: true, lamps: { layout: 'alternate', spacing: 60 },
  modelAnchors: Object.fromEntries(trees.map(name => [name, 'trunk' as const])),
  modelTints: {
    sakura_maple_a: { MapleTree_Leaves: 0xdf5327 }, sakura_maple_b: { MapleTree_Leaves: 0xc73021 },
    touge_birch: { Green: 0xe7b844, DarkGreen: 0xb07c31 },
  },
  materials: () => ({
    ochre: new THREE.MeshStandardMaterial({ color: 0xf1a14d }),
    claret: new THREE.MeshStandardMaterial({ color: 0xb34232 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x466b78, metalness: 0.25, roughness: 0.36 }),
  }),
  background(root, materials) {
    // Spatial tiles let the renderer and the clearance survey cull distant hills.
    for (let col = -2; col <= 2; col++) for (let row = -2; row <= 2; row++) {
      const geo = new THREE.PlaneGeometry(580, 580, 40, 40).rotateX(-Math.PI / 2).translate(col * 580, 0, row * 580);
      const pos = geo.getAttribute('position'), colors = [];
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        const rim = THREE.MathUtils.smoothstep(Math.hypot(x + 145, z), 310, 900);
        pos.setY(i, ground(z) + rim * (74 + 31 * Math.sin(x / 106) + 27 * Math.cos(z / 97)));
        const shade = 0.81 + hash(i * 2.7) * 0.17;
        colors.push(grass.r * shade, grass.g * shade, grass.b * shade);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const meadow = new THREE.Mesh(geo, materials.terrain); meadow.receiveShadow = true; root.add(meadow);
    }
    return {};
  },
  chunk(chunk, materials) {
    for (const side of [-1, 1]) {
      const offsets = side < 0 ? [-10, -6.35] : [6.35, 10];
      const verge = new THREE.Mesh(getTerrainStrip(chunk.start, chunk.end, offsets, (s, offset, _i, roadY) => ({
        y: Math.abs(offset) < 7 ? roadY - 0.09 : ground(sceneryPoint(getRoadSample(s), offset).z) - 0.04,
        color: grass,
      }), 2), materials.terrain);
      chunk.group.add(verge);
    }
    for (let s = Math.ceil(chunk.start / 7) * 7; s < chunk.end; s += 7) {
      for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
        const seed = s * 1.27 + side * 9 + row * 31;
        const lateral = side * (15 + row * 16 + hash(seed) * 10);
        if (Math.abs(lateral) < 33 && (s < 102 || s > AUTUMN_LAP - 69)) continue;
        const sample = getRoadSample(s), point = sceneryPoint(sample, lateral);
        const model = trees[Math.floor(hash(seed + 4) * trees.length)];
        chunk.placements[model].push({ distance: s, lateral, height: ground(point.z) - point.y - 0.08,
          scale: 7.5 + hash(seed + 6) * 7.2, angle: hash(seed + 1) * Math.PI * 2 });
      }
    }
    // Braking boards on the outside of the approach to the first hairpin.
    for (const [s, label] of [[35,'100'], [85,'50']] as const) {
      if (s < chunk.start || s >= chunk.end) continue;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.25), new THREE.MeshBasicMaterial({
        map: getSignTexture(label, 'm', '#222222', 256, '#fff3d6'), side: THREE.DoubleSide,
      }));
      const point = sceneryPoint(getRoadSample(s), 10.5);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), materials.metal);
      pole.position.copy(point); pole.position.y = ground(point.z) + 0.55;
      sign.position.copy(pole.position); sign.position.y += 0.98;
      sign.rotation.y = getRoadSample(s).heading + Math.PI;
      chunk.detail.add(pole, sign);
    }
    for (const [model,s,offset,size] of [
      ['gp_marquee',18,-33,4.5], ['gp_marquee',39,-33,4.5], ['gp_flag',8,10.8,6],
      ['gp_flag',68,10.8,6], ['gp_bleachers',151,22,7], ['gp_bleachers',162,22,7],
    ] as const) {
      if (s < chunk.start || s >= chunk.end) continue;
      const p = sceneryPoint(getRoadSample(s),offset);
      chunk.placements[model].push({distance:s,lateral:offset,height:ground(p.z)-p.y,scale:size,angle:Math.sign(offset)*Math.PI/2});
    }
    paddock(chunk, materials);
  },
};
