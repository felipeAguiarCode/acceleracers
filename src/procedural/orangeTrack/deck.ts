import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RAIL_OFFSET, ROAD_HALF_WIDTH } from '../../track';
import { canvasTexture, getRibbon, hash, roadSection, type Chunk, type Materials } from '../../world/common';

const MODULE = 76;

export function orangeDeckMaterials(): Materials {
  const grain = canvasTexture(128, 128, ctx => {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.fillStyle = '#ff7433';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1100; i++) {
      const value = hash(i * 13 + 51);
      ctx.fillStyle = i % 3 ? `rgba(99,26,13,${.025 + value * .068})` : 'rgba(255,233,174,.12)';
      ctx.fillRect(hash(i * 71 + 5) * w, hash(i * 39 + 17) * h, .5 + value * 1.3, 1 + value * 4);
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.anisotropy = 8;
  const road = new THREE.MeshStandardMaterial({ map: grain, color: 0xffffff, roughness: .61 });
  road.userData.proceduralSurface = true;
  const lip = new THREE.MeshStandardMaterial({ color: '#ef5a25', roughness: .42, side: THREE.DoubleSide });
  const orangeShoulder = new THREE.MeshStandardMaterial({ color: '#ea672f', roughness: .62 });
  return {
    road, orangeShoulder, orangeLip: lip,
    orangeFascia: new THREE.MeshStandardMaterial({ color: '#a53520', roughness: .55, side: THREE.DoubleSide }),
    orangeJoint: new THREE.MeshStandardMaterial({ color: '#a24d2e', roughness: .81 }),
    orangeInsert: new THREE.MeshStandardMaterial({ color: '#1070a3', roughness: .57, side: THREE.DoubleSide }),
    orangeReflector: new THREE.MeshStandardMaterial({ color: '#d8fcff', roughness: .54, emissive: '#2192bc', emissiveIntensity: .32 }),
  };
}

export function addOrangeDeck(chunk: Chunk, materials: Materials): void {
  const { start, end, group } = chunk;
  const edge = RAIL_OFFSET;
  const sections = new Map<string, { material: THREE.Material; geometry: THREE.BufferGeometry[] }>();
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const section = sections.get(name) ?? { material, geometry: [] };
    section.geometry.push(geometry);
    sections.set(name, section);
  };
  add('moulded track shell', roadSection(start, end, [
    [-edge - .56, .13], [-edge - .56, -.64], [-edge - .14, -1.16], [-edge + .55, -1.45],
    [edge - .55, -1.45], [edge + .14, -1.16], [edge + .56, -.64], [edge + .56, .13],
  ], 3), materials.orangeFascia);

  for (const sign of [-1, 1]) {
    const rim = (s: number) => sign * s;
    add('raised orange edge', roadSection(start, end, [
      [rim(edge - .10), -.16], [rim(edge + .02), .69], [rim(edge + .15), .84],
      [rim(edge + .38), .84], [rim(edge + .52), .67], [rim(edge + .56), .02],
    ], 3), materials.orangeLip);
    for (let at = Math.floor((start - 3) / MODULE) * MODULE; at < end + 3; at += MODULE) {
      const from = Math.max(start, at - 2.2), to = Math.min(end, at + 2.2);
      if (from >= to) continue;
      add('blue panel connector', roadSection(from, to, [
        [rim(edge + .03), .70], [rim(edge + .13), .87], [rim(edge + .40), .87],
        [rim(edge + .55), .69], [rim(edge + .57), .30],
      ], 1.1), materials.orangeInsert);
      const a = Math.max(start, at + 4), b = Math.min(end, at + 7.5);
      if (a < b) add('white edge reflector', roadSection(a, b, [
        [rim(edge + .102), .77], [rim(edge + .155), .855],
      ], 1.2), materials.orangeReflector);
    }
  }
  for (let at = Math.floor(start / MODULE) * MODULE; at < end; at += MODULE) {
    const from = Math.max(start, at), to = Math.min(end, at + .21);
    const width = ROAD_HALF_WIDTH - .04;
    if (from < to) add('flush panel seam', getRibbon(from, to, -width, width, .009, .3), materials.orangeJoint);
  }
  for (const [name, { material, geometry }] of sections) {
    const merged = geometry.length === 1 ? geometry[0] : mergeGeometries(geometry);
    if (geometry.length > 1) geometry.forEach(part => part.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
