/**
 * Costa Rossa: the original coast road. Sea, islands and sailboats on the right; palms, cypresses, hedges,
 * villages and rocks inland; the pine pass (stage 2), the windy cliffs (stage 4) and the red cape town (stage 5).
 */
import * as THREE from 'three';
import { TOTAL_LENGTH, getRoadSample, sceneryPoint } from '../track';
import { UP, addInstances, clamp, createWater, ease, getMatrix, getSignTexture, getTerrainStrip, hash, raceCentre, setWaterAtmosphere, type Chunk, type Materials, type WorldTheme } from './common';

type Zone = 'coast' | 'mountain' | 'cliffs' | 'cape';
const zoneAt = (s: number): Zone => s >= 3200 && s <= 7000 ? 'mountain' : s > 10500 && s <= 14000 ? 'cliffs' : s > 14000 ? 'cape' : 'coast';

const SAND = new THREE.Color(0xcebd91);
const EARTH = new THREE.Color(0x8a9f65);
const ROCK = new THREE.Color(0xbcad8d);

function addIslands(root: THREE.Group): void {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0x819d94, roughness: 1, flatShading: true });
  const transforms: THREE.Matrix4[] = [];
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  for (let i = 0; -650 + i * 395 < TOTAL_LENGTH + 1300; i++) {
    const z = -650 + i * 395;
    const s = getRoadSample(clamp(z, 0, TOTAL_LENGTH));
    const x = s.position.x - 600 - hash(i * 11) * 900;
    matrix.compose(new THREE.Vector3(x, -28, s.position.z + hash(i) * 600), quaternion, new THREE.Vector3(220 + hash(i * 4) * 340, 70 + hash(i * 7) * 140, 160 + hash(i * 3) * 250));
    transforms.push(matrix.clone());
  }
  addInstances(root, geometry, material, transforms);
}

function addSailboats(root: THREE.Group): void {
  const hullMaterial = new THREE.MeshStandardMaterial({ color: 0xf3ebd9, roughness: 0.65 });
  const mastMaterial = new THREE.MeshStandardMaterial({ color: 0xc6ac80, roughness: 0.75 });
  const hulls: THREE.Matrix4[] = [];
  const masts: THREE.Matrix4[] = [];
  const sails: THREE.Matrix4[] = [];
  for (let i = 0; i * 340 + 350 < TOTAL_LENGTH + 300; i++) {
    const sample = getRoadSample(i * 340 + 350);
    const p = sceneryPoint(sample, -130 - hash(i * 3) * 180);
    p.y = -5.9;
    const rotation = new THREE.Quaternion().setFromAxisAngle(UP, hash(i * 5) * Math.PI);
    hulls.push(new THREE.Matrix4().compose(p, rotation, new THREE.Vector3(2.4, 0.9, 9)));
    masts.push(new THREE.Matrix4().compose(p.clone().add(new THREE.Vector3(0, 5, 0)), rotation, new THREE.Vector3(0.12, 11, 0.12)));
    sails.push(new THREE.Matrix4().compose(p.clone().add(new THREE.Vector3(0, 1.5, 0)), rotation, new THREE.Vector3(1, 1, 1)));
  }
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), hullMaterial, hulls);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), mastMaterial, masts);
  const sail = new THREE.BufferGeometry();
  sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 9, 0, 0, 0, 5.3], 3));
  sail.computeVertexNormals();
  addInstances(root, sail, new THREE.MeshStandardMaterial({ color: 0xfff9e4, side: THREE.DoubleSide, roughness: 1 }), sails);
}

/** Inland (side 1): sand rising into green hills. Sea side (−1): sand and rock dropping into the water. */
function coastTerrain(start: number, end: number, side: 1 | -1): THREE.BufferGeometry {
  const offsets = side === 1 ? [8.2, 10, 16, 29, 56, 105, 190] : [-190, -85, -38, -23, -15, -10, -8.2];
  return getTerrainStrip(start, end, offsets, (s, offset, j, roadY) => {
    let elevation = roadY - 0.09;
    if (side > 0) {
      const rise = Math.max(0, offset - 16) * 0.21;
      elevation += rise * (0.65 + 0.35 * Math.sin(s / 82 + j * 0.9));
    } else if (offset < -14) {
      const drop = ease(14, 85, -offset);
      elevation = THREE.MathUtils.lerp(roadY - 0.2, -9, drop);
    }
    const color = side < 0 ? SAND.clone().lerp(ROCK, ease(14, 60, -offset)) : SAND.clone().lerp(EARTH, ease(14, 100, offset));
    // Same per-vertex variation as before the circuits were split (index i of the strip ~ distance / 10).
    color.multiplyScalar(0.91 + hash(Math.round((s - start) / 10) * 107 + j + start) * 0.15);
    return { y: elevation, color };
  });
}

export const COAST_THEME: WorldTheme = {
  models: ['tree_palm', 'tree_pine', 'tree_oak', 'rock_large', 'rock_medium', 'rock_small', 'building_house', 'building_tower'],
  lamps: { spacing: 32, layout: 'alternate' },
  kerbs: true,
  materials: () => ({
    flower: new THREE.MeshStandardMaterial({ color: 0xd46599, roughness: 0.85, flatShading: true }),
    leaves: new THREE.MeshStandardMaterial({ color: 0x667c41, roughness: 0.9, flatShading: true }),
    cypress: new THREE.MeshStandardMaterial({ color: 0x345b45, roughness: 1, flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x8f6947, roughness: 1 }),
    billboard: new THREE.MeshBasicMaterial({ map: getSignTexture('COSTA ROSSA', 'LA STRADA È TUA'), side: THREE.DoubleSide }),
  }),
  background(root) {
    const sea = createWater(root, raceCentre(TOTAL_LENGTH), -6.5);
    addIslands(root);
    addSailboats(root);
    return {
      update(elapsed) { sea.uniforms.time.value = elapsed; },
      setAtmosphere(atmosphere, glitter) { setWaterAtmosphere(sea, atmosphere, glitter); },
    };
  },
  chunk(chunk: Chunk, materials: Materials) {
    for (const side of [-1, 1] as const) {
      const terrain = new THREE.Mesh(coastTerrain(chunk.start, chunk.end, side), materials.terrain);
      terrain.receiveShadow = true;
      chunk.group.add(terrain);
    }
    const cubes = new THREE.BoxGeometry(1, 1, 1);
    const flowers: THREE.Matrix4[] = [];
    const cypress: THREE.Matrix4[] = [];
    const cypressTrunks: THREE.Matrix4[] = [];
    const hedges: THREE.Matrix4[] = [];
    const roadsidePanels: THREE.Matrix4[] = [];
    const bannerPosts: THREE.Matrix4[] = [];
    for (let s = Math.ceil(chunk.start / 31) * 31; s < chunk.end; s += 31) {
      const n = hash(s);
      const zone = zoneAt(s);
      // Cliffs mix wind-bent pines with the odd palm; the coast and the cape are palm country.
      const coastal = zone === 'coast' || zone === 'cape' || (zone === 'cliffs' && n > 0.62);
      const tree = coastal ? 'tree_palm' : 'tree_pine';
      chunk.placements[tree].push({ distance: s, lateral: 12.6 + n * 2.5, height: 0, angle: n * Math.PI * 2, scale: coastal ? 8 + n * 5 : 8 + n * 9 });
      if (zone !== 'mountain' && Math.floor(s / 31) % 3 === 0) chunk.placements.tree_palm.push({ distance: s + 8, lateral: -13.4, height: -0.12, angle: n * 5, scale: 7 + n * 3 });
      if (zone === 'mountain' || zone === 'cliffs') chunk.placements.tree_pine.push({ distance: s + 12, lateral: 24 + n * 20, height: 4, angle: n, scale: 13 + n * 8 });
      if (Math.floor(s / 31) % 2 === 0) {
        cypress.push(getMatrix(s + 8, 18.7, 4.3, new THREE.Vector3(1.5, 7.8, 1.5)));
        cypressTrunks.push(getMatrix(s + 8, 18.7, 0.7, new THREE.Vector3(0.3, 1.4, 0.3)));
        flowers.push(getMatrix(s + 17, 12.3, 0.65, new THREE.Vector3(2.7, 1.3, 4.5)));
        hedges.push(getMatrix(s + 17, 12.3, 0.35, new THREE.Vector3(2.9, 0.8, 4.7)));
      }
      if (Math.floor(s / 31) % 4 === 0) chunk.placements.tree_oak.push({ distance: s + 6, lateral: 34 + n * 19, height: 3.3, angle: n, scale: 8 + n * 5 });
    }
    for (let s = Math.ceil(chunk.start / 53) * 53; s < chunk.end; s += 53) {
      const n = hash(s * 5);
      const file = Math.floor(s / 53) % 2 ? 'rock_large' : 'rock_medium';
      chunk.placements[file].push({ distance: s, lateral: 31 + n * 30, height: 3, angle: n * 5, scale: 7 + n * 15 });
      chunk.placements.rock_small.push({ distance: s + 16, lateral: -23 - n * 3, height: -2.4, angle: n * 6, scale: 2.5 + n * 3.5 });
    }
    for (let s = Math.ceil(chunk.start / 105) * 105; s < chunk.end; s += 105) {
      const n = hash(s * 3);
      if (s > 3400 && s < 6800 && n < 0.55) continue;
      if (zoneAt(s) === 'cliffs' && n < 0.7) continue;
      chunk.placements.building_house.push({ distance: s + 12, lateral: 29 + n * 12, height: 2.2, angle: Math.PI * 0.5, scale: 8.0 + n * 6 });
      if (Math.floor(s / 105) % 2 === 0) chunk.placements.building_house.push({ distance: s + 35, lateral: 49 + n * 24, height: 7.4, angle: -0.25, scale: 7 + n * 7 });
    }
    for (let s = Math.ceil(chunk.start / 600) * 600 + 120; s < chunk.end; s += 600) {
      if (s < chunk.start) continue;
      roadsidePanels.push(getMatrix(s, 14.3, 3.15, new THREE.Vector3(1, 1, 1), -Math.PI / 2));
      bannerPosts.push(getMatrix(s - 2.8, 14.3, 1.5, new THREE.Vector3(0.12, 3, 0.12)));
      bannerPosts.push(getMatrix(s + 2.8, 14.3, 1.5, new THREE.Vector3(0.12, 3, 0.12)));
    }
    if (chunk.start % 1500 === 0 && chunk.start > 0) chunk.placements.building_tower.push({ distance: chunk.start + 130, lateral: 63, height: 9, angle: 0.5, scale: 23 });
    // Capo Rosso: the town at the cape gets more towers on the way to the finish.
    if (zoneAt(chunk.start) === 'cape' && chunk.start % 600 === 0) chunk.placements.building_tower.push({ distance: chunk.start + 210, lateral: 78 + hash(chunk.start) * 30, height: 9, angle: -0.4, scale: 19 + hash(chunk.start * 3) * 9 });
    addInstances(chunk.detail, new THREE.IcosahedronGeometry(0.5, 1), materials.flower, flowers);
    addInstances(chunk.detail, new THREE.IcosahedronGeometry(0.5, 1), materials.leaves, hedges);
    addInstances(chunk.detail, new THREE.ConeGeometry(1, 1, 7), materials.cypress, cypress, true);
    addInstances(chunk.detail, cubes, materials.trunk, cypressTrunks);
    addInstances(chunk.detail, new THREE.PlaneGeometry(6.5, 2), materials.billboard, roadsidePanels);
    addInstances(chunk.detail, cubes, materials.metal, bannerPosts);
  },
};
