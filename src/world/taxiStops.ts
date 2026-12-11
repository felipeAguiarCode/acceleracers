import * as THREE from 'three';
import { HEART_STAGE_METRES, heartRoadIsClear, type HeartArea, type HeartRoad } from '../heartRoads';
import { getRoadSample, sceneryPoint, SHOULDER_HALF_WIDTH } from '../track';
import { addInstances, getSignTexture, type Chunk, type Materials } from './common';
import { taxiValleyGround } from './heartScenery';
import { overTaxiWater } from './taxiWildlife';

const BOX = new THREE.BoxGeometry(1, 1, 1);

/** Cab stands on the dry verge, or a piled landing in the marina. Luggage and
 * deliveries change between fares without moving the platform or its supports. */
export function addTaxiStops(chunk: Chunk, area: HeartArea, road: HeartRoad, materials: Materials, stock: THREE.Group[][]) {
  const marina = road.id === 'cassino-laguna';
  const origin = area.stage * HEART_STAGE_METRES;
  for (const offset of area.stage ? [1180, 2030] : [-6, 1180, 2030]) {
    const distance = origin + offset;
    if (distance < chunk.start || distance >= chunk.end) continue;
    const side = (area.column + (offset === 2030 ? 1 : 0)) % 2 ? -1 : 1;
    const sample = getRoadSample(distance);
    const point = sceneryPoint(sample, side * 19.2);
    if (!heartRoadIsClear(road, point.x, point.z, 5.1, SHOULDER_HALF_WIDTH)) continue;
    if (!marina && overTaxiWater(road, point.x, point.z, 5.1)) continue;
    const base = road.base.project(point.x, point.z, distance);
    const ground = marina ? 0 : taxiValleyGround(road.id === 'lunar-coast', base.distance, -base.lateral, road.base.elevation(base.distance));
    if (ground > sample.position.y + 2.5) continue;
    const stand = new THREE.Group();
    stand.name = 'Taxi pickup stand';
    stand.position.set(point.x, Math.max(sample.position.y - 0.4, ground + 0.15), point.z);
    stand.rotation.y = sample.heading + (side === 1 ? 0 : Math.PI);
    chunk.detail.add(stand);
    const batches = new Map<THREE.Material, THREE.Matrix4[]>();
    const box = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const parts = batches.get(material) ?? [];
      parts.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      batches.set(material, parts);
    };
    const accent = marina ? materials.casinoCyan : materials.yellowLine;
    const depth = stand.position.y - ground + 0.45;
    box(materials.shoulder, 0, -0.16, 0, 3.9, 0.36, 8.2);
    for (const z of [-3.3, 3.3]) for (const x of [-1.45, 1.45]) box(materials.dark, x, -depth / 2, z, 0.42, depth, 0.42);
    for (const z of [-2.75, 2.75]) box(materials.dark, 1.1, 1.5, z, 0.14, 3, 0.14);
    box(accent, 0, 3, 0, 3.55, 0.18, 6.6);
    box(materials.white, -1.61, 2.84, 0, 0.1, 0.12, 6.25);
    box(materials.dark, 0.63, 0.6, 0, 0.64, 0.15, 2.9);
    box(accent, 0.91, 0.92, 0, 0.12, 0.50, 2.9);
    for (const z of [-1.04, 1.04]) box(materials.dark, .63, .3, z, .18, .6, .18);
    for (const [material, transforms] of batches) addInstances(stand, BOX, material, transforms);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .96), new THREE.MeshBasicMaterial({
      map: getSignTexture('TAXI', 'PICKUP', '#ffd54a', 256), side: THREE.DoubleSide,
    }));
    sign.position.set(.06, 2.4, -2.74); sign.rotation.y = Math.PI;
    stand.add(sign);
    const variants: THREE.Group[] = [];
    for (let kind = 0; kind < 3; kind++) {
      const group = new THREE.Group();
      const parts: THREE.Matrix4[] = [], handles: THREE.Matrix4[] = [];
      for (let i = 0; i < kind + 1; i++) {
        const h = 0.52 + 0.14 * ((i + kind) % 3);
        parts.push(new THREE.Matrix4().makeScale(.45, h, .63).setPosition(-.59, h/2, 1.9 - i * .76));
        handles.push(new THREE.Matrix4().makeScale(.11, .09, .23).setPosition(-.59, h+.04, 1.9-i*.76));
      }
      addInstances(group, BOX, [materials.red, accent, materials.white][kind], parts);
      addInstances(group, BOX, materials.dark, handles);
      group.visible = kind === 0; stand.add(group); variants.push(group);
    }
    stock.push(variants);
  }
}
