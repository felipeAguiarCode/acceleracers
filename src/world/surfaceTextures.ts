import * as THREE from 'three';
import { getRoadSample } from '../track';
import type { CircuitConfig } from '../circuits';
import { sharpTexture } from '../render/sharpTextures';
import { RETIRED_TREES, WOODLAND_TREES } from './trees';
import type { Materials } from './common';

/** The strips and venue tiles already have positions in circuit coordinates. Sharing this projection
 * across chunks keeps the blades, gravel and cement grain continuous through their seams. */
function terrainUV(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute('position'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / 5.5;
    uv[i * 2 + 1] = (p.getZ(i) + 0.3 * p.getY(i)) / 5.5;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

type FoliageFile = 'foliage_clusters' | 'cedar_sprays' | 'palm_fronds' | 'forest_bark';
export type FoliageTexture = (file: FoliageFile) => THREE.Texture;

export function isFoliageModel(model: string) {
  return WOODLAND_TREES.has(model) || /_(tree|fern|bush|agave|bougainvillea|palm|cypress|cedar|birch|maple|pine|reeds|cattail|susuki|weeping)(_|$)/.test(model);
}

export function leafTextureFile(species: string): FoliageFile {
  if (/pine|cedar|cypress/i.test(species)) return 'cedar_sprays';
  if (/palm|fern|agave|reeds|cattail|susuki/.test(species)) return 'palm_fronds';
  return 'foliage_clusters';
}

export function applyCourseSurfaces(root: THREE.Group, materials: Materials, circuit: CircuitConfig, themeId: string, models: readonly string[]) {
  const loader = new THREE.TextureLoader(), pending: Promise<void>[] = [];
  function tile(file: string, normal: boolean, repeat: number) {
    const url = './assets/environment/' + file + (normal ? '_normal' : '') + '.webp';
    let texture!: THREE.Texture;
    pending.push(new Promise<void>((resolve, reject) => { texture = loader.load(url, () => resolve(), undefined, reject); }));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(repeat);
    texture.colorSpace = normal ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    return sharpTexture(texture);
  }
  function coat(names: string[], file: string, repeat: number, relief: number) {
    const matched = names.map(name => materials[name]).filter((m): m is THREE.MeshStandardMaterial => m instanceof THREE.MeshStandardMaterial);
    if (!matched.length) return;
    const map = tile(file, false, repeat), normalMap = tile(file, true, repeat);
    for (const m of matched) {
      m.map ??= map; m.normalMap ??= normalMap; m.normalScale.setScalar(relief); m.needsUpdate = true;
    }
  }
  const road = materials.road as THREE.MeshStandardMaterial;
  road.userData.raceWear = !!circuit.lapLength;
  if (road.userData.surfaceFinish === 'asphalt') {
    road.color.set(circuit.lapLength ? '#d5dee4' : '#c5c9cd');
    coat(['road'], circuit.lapLength ? 'circuit_asphalt' : 'street_asphalt', 1.65, 0.38);
  }
  coat(['shoulder', 'forestShoulder', 'deckShoulder', 'gutter', 'gpPaving', 'lagunaDeck', 'casinoStone', 'gpDeck', 'c1Shoulder'], 'pit_concrete', 1.25, 0.30);
  const builtUp = ['ghostline', 'underground', 'highway', 'c1-inner', 'wangan-west', 'yokohane-down', 'hanshin-run'].includes(themeId);
  coat(['terrain'], builtUp ? 'pit_concrete' : 'grass_ground', 1, builtUp ? 0.21 : 0.43);
  const foliage = new Map<FoliageFile, THREE.Texture>();
  const treeTexture: FoliageTexture = file => {
    const existing = foliage.get(file);
    if (existing) return existing;
    const texture = tile(file, false, 1);
    texture.channel = 1;
    foliage.set(file, texture);
    return texture;
  };
  for (const name of models) {
    const model = RETIRED_TREES[name] ?? name;
    if (!isFoliageModel(model)) continue;
    treeTexture(leafTextureFile(model));
    treeTexture('forest_bark');
  }
  const distantCrowns = new Map<THREE.Material, THREE.Texture>();
  for (const name of ['pine', 'birchLeaf', 'mapleLeaf', 'blossom', 'farCedars', 'forestBrush', 'areaTrees']) {
    if (materials[name]) distantCrowns.set(materials[name], treeTexture(leafTextureFile(name === 'areaTrees' ? 'pine' : name)));
  }
  const canopyUVs = new WeakMap<object, THREE.BufferAttribute>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh) {
      const material = object.material;
      if (material instanceof THREE.MeshStandardMaterial && distantCrowns.has(material)) {
        const geometry = object.geometry, positions = geometry.getAttribute('position');
        let uv = canopyUVs.get(positions);
        if (!uv) {
          const data = new Float32Array(positions.count * 2);
          for (let i = 0; i < positions.count; i++) {
            data[i * 2] = (positions.getX(i) + positions.getY(i) * .48) * 1.5;
            data[i * 2 + 1] = (positions.getZ(i) - positions.getY(i) * .86) * 1.5;
          }
          uv = new THREE.BufferAttribute(data, 2);
          canopyUVs.set(positions, uv);
        }
        geometry.setAttribute('uv1', uv);
        material.map = distantCrowns.get(material)!;
        material.userData.foliage = true;
      }
      return;
    }
    if (object.material === materials.terrain || object.material === materials.gpPaving || object.material === materials.lagunaDeck)
      terrainUV(object.geometry);
    if (object.material === road && !object.geometry.getAttribute('uv')) terrainUV(object.geometry);
    if (object.material !== road || !circuit.lapLength) return;
    const uv = object.geometry.getAttribute('uv'), wear = new Float32Array(uv.count * 2);
    // Match the rubbered-in line across adjoining road meshes. The racing line moves towards
    // the inside of each bend, with two tyre paths on the fast sweepers.
    for (let i = 0; i < uv.count; i += 2) {
      const distance = uv.getY(i) * 7, bend = getRoadSample(distance).curvature;
      const center = -Math.tanh(bend * 75) * circuit.profile.roadHalfWidth * 0.52;
      for (let edge = i; edge <= i + 1; edge++) {
        wear[edge * 2] = uv.getX(edge) * 7 - center;
        wear[edge * 2 + 1] = Math.min(1, Math.abs(bend) * 110);
      }
    }
    object.geometry.setAttribute('raceWear', new THREE.BufferAttribute(wear, 2));
  });
  return { ready: Promise.all(pending).then(() => undefined), foliage, treeTexture };
}

/** Preserve the source palette and its alpha while bringing out light at the tips and occlusion
 * under the leaf clusters. Colours are baked once and shared by all instances of a species. */
export function detailTreeGeometry(geometry: THREE.BufferGeometry, height: number, bark: boolean, mixed: boolean, fringe: boolean) {
  const p = geometry.getAttribute('position'), original = geometry.getAttribute('color');
  const size = original?.itemSize === 4 ? 4 : 3;
  const colors = new Float32Array(p.count * size), uv = new Float32Array(p.count * 2);
  const grain = mixed || fringe ? new Float32Array(p.count * 3) : null;
  // The lower face of each bough meets the sloping top at a hard edge. Split normals
  // can give the same point two indices, so tag the lip on both sides by position.
  const lips = new Set<string>();
  const key = (i: number) => p.getX(i) + ',' + p.getY(i) + ',' + p.getZ(i);
  if (fringe) {
    const index = geometry.index;
    for (let j = 0; j < (index?.count ?? p.count); j += 3) {
      const a = index?.getX(j) ?? j, b = index?.getX(j + 1) ?? j + 1, c = index?.getX(j + 2) ?? j + 2;
      const ax = p.getX(b)-p.getX(a), az = p.getZ(b)-p.getZ(a), bx = p.getX(c)-p.getX(a), bz = p.getZ(c)-p.getZ(a);
      if (az * bx - ax * bz >= 0) continue;
      lips.add(key(a)); lips.add(key(b)); lips.add(key(c));
    }
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / height, y = p.getY(i) / height, z = p.getZ(i) / height;
    const barkU = (x * .86 + z * .51) * 11, barkV = y * 3.1;
    uv[i * 2] = bark ? barkU : (x + 0.48 * y) * 2.3;
    uv[i * 2 + 1] = bark ? barkV : (z - 0.86 * y) * 2.3;
    if (grain) {
      grain[i * 3] = barkU;
      grain[i * 3 + 1] = barkV;
      grain[i * 3 + 2] = fringe && lips.has(key(i)) ? 0 : 1;
    }
    const leaves = Math.sin(x * 34 + z * 18 + 2 * Math.sin(y * 15)) * Math.sin(z * 25 - y * 19);
    const shade = 0.80 + 0.19 * y + 0.10 * Math.min(1, Math.hypot(x, z) * 4) + 0.08 * leaves;
    colors[i * size] = (original?.getX(i) ?? 1) * shade;
    colors[i * size + 1] = (original?.getY(i) ?? 1) * shade;
    colors[i * size + 2] = (original?.getZ(i) ?? 1) * shade * (1.04 - 0.05 * y);
    if (size === 4) colors[i * size + 3] = original.getW(i);
  }
  geometry.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, size));
  if (grain) geometry.setAttribute('treeGrain', new THREE.BufferAttribute(grain, 3));
}
