import * as THREE from 'three';
import { getRoadSample, RAIL_OFFSET } from '../track';
import { KASUMI_EXPRESSWAY } from '../tracks/kasumiExpressway';
import { smoothstep } from '../trackPieces';
import { addInstances, blocksRoad, canvasTexture, getMatrix, getSignTexture, hash, markGuardrails, type Chunk, type Materials, type ModelGlow, type WorldTheme } from './common';
import { buildingMaterial } from './miami';
import { nearTunnel, sweep, TUNNEL } from './tunnels';

const TOWERS = ['kasumi_tower-a', 'kasumi_tower-b', 'kasumi_tower-e'] as const;
const SHOPS = ['kasumi_store-c', 'kasumi_store-h', 'kasumi_store-n'] as const;
const WAREHOUSES = ['kasumi_warehouse-b', 'kasumi_warehouse-q'] as const;
const MODELS = [...TOWERS, ...SHOPS, ...WAREHOUSES, 'kasumi_water-tower', 'kasumi_container-a'];
const WINDOWS: ModelGlow = {
  cells: [[[1 / 16, 8 / 16, 2 / 16, 12 / 16]]],
  lit: 0.78, intensity: 0.28, color: 0xc2defc,
};
const FLOOR = -1.8;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const PANEL = new THREE.PlaneGeometry(1, 1);
const SCALE = new THREE.Vector3();
const DUSK_COLOUR = new THREE.Color('#444e75');
const SKYLINE_COLOURS = ['#9099ab', '#b3a29a', '#6a828c', '#ada3b3', '#869798'].map(color => new THREE.Color(color));
const OVERPASSES = [1060, 3135, 7520, 9340, 10910] as const;
const GUIDEPOSTS = [
  { at: 340, jp: '霞市場', en: 'Kasumi Market', exit: '01' },
  { at: 3250, jp: '北坂トンネル', en: 'Kitasaka Tunnel', exit: '02' },
  { at: 5635, jp: '新町貨物', en: 'Shinmachi Freight', exit: '03' },
  { at: 8530, jp: '霞東口', en: 'Kasumi East Gate', exit: '04' },
] as const;
const SIGNS = [
  ['霞市場', 'KASUMI MARKET', '#ffe8b0', '#773a49'],
  ['珈琲', 'SAKAE COFFEE', '#fff3d0', '#275c69'],
  ['整備', 'NIGHT SERVICE', '#d2fff3', '#225659'],
  ['立体駐車場', 'P  EAST GARAGE', '#d4e8ff', '#2f456f'],
] as const;
const SIDE = [-1, 1] as const;

const steel = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.84 });
const luminous = (color: string) => new THREE.MeshBasicMaterial({ color });
const contains = (chunk: Chunk, distance: number) => distance >= chunk.start && distance < chunk.end;
const groundAt = (s: number) => FLOOR - getRoadSample(s).position.y;

function guideTexture(jp: string, en: string, exit: string) {
  return canvasTexture(1024, 280, ctx => {
    ctx.fillStyle = '#135546';
    ctx.fillRect(0, 0, 1024, 280);
    ctx.strokeStyle = '#e4f5ef';
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, 1006, 262);
    ctx.fillStyle = '#eff8ee';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.beginPath();
    ctx.roundRect(38, 58, 148, 116, 22);
    ctx.stroke();
    ctx.font = 'bold 58px Arial';
    ctx.fillText('K7', 112, 119);
    ctx.font = '29px Arial';
    ctx.fillText(exit, 112, 215);
    ctx.font = 'bold 70px "Yu Gothic", sans-serif';
    ctx.fillText(jp, 585, 85, 715);
    ctx.font = '37px Arial';
    ctx.fillText(en, 585, 152, 715);
    for (const x of [390, 585, 780]) {
      ctx.beginPath();
      ctx.lineWidth = 8;
      ctx.moveTo(x, 243);
      ctx.lineTo(x, 196);
      ctx.lineTo(x - 14, 211);
      ctx.moveTo(x, 196);
      ctx.lineTo(x + 14, 211);
      ctx.stroke();
    }
  });
}

function addInfrastructure(chunk: Chunk, m: Materials) {
  const batches: Record<string, THREE.Matrix4[]> = {};
  function part(material: string, s: number, side: number, y: number, w: number, h: number, d: number) {
    (batches[material] ??= []).push(getMatrix(s, side, y, SCALE.set(w, h, d)));
  }

  for (const side of SIDE) {
    const edge = RAIL_OFFSET * side;
    const wall = new THREE.Mesh(sweep(chunk.start, chunk.end, [
      [edge - side * 0.29, -0.5], [edge - side * 0.29, 0.28], [edge - side * 0.06, 1.08],
      [edge + side * 0.23, 1.08], [edge + side * 0.29, -0.5],
    ]), m.parapet);
    wall.name = 'Kasumi concrete parapet';
    chunk.group.add(wall);
    markGuardrails(chunk, wall);
    for (let s = Math.ceil(chunk.start / 19) * 19; s < chunk.end; s += 19) {
      part('reflector', s, edge - side * 0.12, 0.82, 0.08, 0.12, 0.26);
    }
    for (const tunnel of KASUMI_EXPRESSWAY.tunnels) {
      const length = tunnel.start < 5000 ? 290 : 115;
      for (const [a, b, entry] of [[tunnel.start - length, tunnel.start, true], [tunnel.end, tunnel.end + length, false]] as const) {
        const start = Math.max(chunk.start, a), end = Math.min(chunk.end, b);
        if (end <= start) continue;
        // Short slabs step up towards each portal while their foot follows the road grade.
        for (let s = start; s < end; s += 8) {
          const size = Math.min(8, end - s);
          const at = s + size / 2;
          const depth = smoothstep(a, b, at);
          const height = 0.65 + 4.8 * (entry ? depth : 1 - depth);
          part('concrete', at, side * 8.15, height / 2 - 0.36, 0.8, height, size + 0.5);
        }
      }
    }
  }

  for (const tunnel of KASUMI_EXPRESSWAY.tunnels) {
    const start = Math.max(chunk.start, tunnel.start), end = Math.min(chunk.end, tunnel.end);
    if (end <= start) continue;
    const bore = RAIL_OFFSET + TUNNEL.wallGap;
    const top = 7.7, side = bore + 3.3;
    const shell = new THREE.Mesh(sweep(start, end, [[-side, -0.9], [-side, top], [side, top], [side, -0.9]]), m.concrete);
    shell.name = tunnel.name + ' exterior';
    chunk.group.add(shell);
  }

  for (let s = Math.ceil(chunk.start / 40) * 40; s < chunk.end; s += 40) {
    const ground = groundAt(s), pier = -ground - 0.67;
    if (pier < 2 || nearTunnel(KASUMI_EXPRESSWAY, s, 12)) continue;
    part('concrete', s, 0, ground + pier / 2, 2.35, pier, 3.3);
    part('beam', s, 0, -0.82, RAIL_OFFSET * 1.62, 0.94, 4.15);
    part('concrete', s, 0, ground + 0.23, 3.6, 0.46, 4.7);
  }

  for (const at of OVERPASSES) {
    if (!contains(chunk, at)) continue;
    part('beam', at, 0, 7.7, 126, 1.35, 9.7);
    part('crossStreet', at, 0, 8.40, 126, 0.11, 9);
    for (const side of SIDE) {
      part('concrete', at + side * 4.65, 0, 8.82, 126, 0.86, 0.36);
      part('concrete', at, side * 13, (groundAt(at) + 7.2) / 2, 2.55, 7.2 - groundAt(at), 3.25);
      part('concrete', at, side * 51, (groundAt(at) + 7.2) / 2, 2.55, 7.2 - groundAt(at), 3.25);
      part('reflector', at - 4.88, side * 4.2, 8.78, 5.3, 0.13, 0.12);
    }
    for (let lane = -54; lane <= 54; lane += 12) part('white', at, lane, 8.48, 5.6, 0.015, 0.12);
  }

  for (const [i, sign] of GUIDEPOSTS.entries()) {
    if (!contains(chunk, sign.at)) continue;
    for (const side of SIDE) part('beam', sign.at, side * 7.8, 3.08, 0.19, 7.2, 0.24);
    part('beam', sign.at, 0, 6.23, 16, 0.33, 0.45);
    part('beam', sign.at, 0, 6.48, 10.65, 2.84, 0.18);
    const board = new THREE.Mesh(PANEL, m['guide-' + i]);
    board.applyMatrix4(getMatrix(sign.at - 0.104, 0, 6.48, SCALE.set(10.5, 2.76, 1), Math.PI));
    chunk.group.add(board);
  }

  for (const [name, transforms] of Object.entries(batches)) addInstances(chunk.group, BOX, m[name], transforms);
}

function addDistrict(chunk: Chunk, m: Materials) {
  const skyline: THREE.Matrix4[] = [];
  const sidewalks: THREE.Matrix4[] = [];
  const streets: THREE.Matrix4[] = [];
  const lightStrips: THREE.Matrix4[] = [];
  function place(file: string, s: number, lateral: number, height: number, footprint: number, angle: number) {
    if (!blocksRoad(s, lateral, footprint)) {
      chunk.placements[file].push({ distance: s, lateral, height: groundAt(s) + 0.04, angle, scale: height });
    }
  }
  for (let s = Math.ceil(chunk.start / 54) * 54; s < chunk.end; s += 54) {
    const freight = s >= 5530 && s < 8200;
    const boulevard = s >= 8400 || s < 3020;
    const ground = groundAt(s);
    streets.push(getMatrix(s, 0, ground + 0.065, SCALE.set(148, 0.08, 6.8)));
    for (const side of SIDE) {
      const r = hash(s * 0.73 + side * 19), index = Math.floor(r * 6);
      const t = hash(s * 0.37 + side), front = side * ((freight ? 34 : 24) + t * 9);
      if (OVERPASSES.some(at => Math.abs(s - at) < 24)) continue;
      sidewalks.push(getMatrix(s, side * 42, ground + 0.115, SCALE.set(53, 0.19, 43)));
      if (freight) {
        const file = WAREHOUSES[index % WAREHOUSES.length];
        const height = file === 'kasumi_warehouse-q' ? 8 + 2 * t : 14 + 3 * t;
        place(file, s, front, height, 16, side * Math.PI / 2);
        if (index % 3 === 0) place('kasumi_water-tower', s + 18, side * 57, 26 + 6 * t, 9, 0);
        for (let i = 0; i < 3; i++) place('kasumi_container-a', s - 10 + 5 * i, side * 69, 2.8, 4, Math.PI / 2);
      } else {
        const high = boulevard && r > 0.28 + (side > 0 ? 0.05 : 0);
        const file = high ? TOWERS[index % TOWERS.length] : SHOPS[index % SHOPS.length];
        const height = high ? 35 + 25 * t + (s > 8400 ? 8 : 0) : 12 + 10 * t;
        place(file, s, front, height, high ? 23 : 16, side * Math.PI / 2);
      }
      const far = side * (78 + r * 55), height = freight ? 15 + t * 35 : 35 + t * 45;
      if (!blocksRoad(s, far, 31)) {
        skyline.push(getMatrix(s + 13, far, groundAt(s + 13) + height / 2, SCALE.set(24 + r * 12, height, 30 + t * 11), r * 0.32));
      }

      if (!freight && boulevard && r > 0.49 && !nearTunnel(KASUMI_EXPRESSWAY, s, 60)) {
        const sign = index % SIGNS.length;
        const board = new THREE.Mesh(PANEL, m['ad-' + sign]);
        const sideOffset = front - side * 6;
        const height = 3.7 + 1.8 * t;
        board.applyMatrix4(getMatrix(s - 10, sideOffset, height, SCALE.set(6.8, 2.1, 1), Math.PI));
        chunk.group.add(board);
        lightStrips.push(getMatrix(s - 10, sideOffset, height - 1.14, SCALE.set(6.9, 0.12, 0.16)));
        sidewalks.push(getMatrix(s - 10, sideOffset, (ground + height) / 2, SCALE.set(0.38, height - ground, 0.4)));
      }
    }
  }
  const buildings = addInstances(chunk.group, BOX, m.skyline, skyline);
  for (let i = 0; buildings && i < skyline.length; i++) buildings.setColorAt(i, SKYLINE_COLOURS[i % SKYLINE_COLOURS.length]);
  addInstances(chunk.group, BOX, m.paving, sidewalks);
  addInstances(chunk.group, BOX, m.crossStreet, streets);
  addInstances(chunk.group, BOX, m.adLight, lightStrips);
}

export const KASUMI_THEME: WorldTheme = {
  models: MODELS,
  modelGlow: Object.fromEntries([...TOWERS, ...SHOPS].map(model => [model, WINDOWS])),
  kerbs: false,
  guardrails: false,
  reflectors: false,
  shoulderMaterial: 'concrete',
  lamps: { spacing: 42, layout: 'alternate' },
  cityLight: {
    hemi: 0.75, tint: 0.45, environment: 0.38, pool: 0.69,
    sky: new THREE.Color('#819bc3'), ground: new THREE.Color('#a28b91'), fog: new THREE.Color('#52577a'),
  },
  materials() {
    const concrete = steel('#92958c');
    concrete.side = THREE.DoubleSide;
    const signs: Materials = {};
    for (const [i, s] of GUIDEPOSTS.entries()) signs['guide-' + i] = new THREE.MeshBasicMaterial({ map: guideTexture(s.jp, s.en, s.exit) });
    for (const [i, [jp, en, ink, bg]] of SIGNS.entries()) signs['ad-' + i] = new THREE.MeshBasicMaterial({ map: getSignTexture(jp, en, ink, 512, bg) });
    return {
      ...signs, concrete, parapet: concrete, beam: steel('#5d7274'), paving: steel('#737981'),
      cityFloor: steel('#606267'), crossStreet: steel('#373d47'), reflector: luminous('#ffc583'), adLight: luminous('#89deea'),
      skyline: buildingMaterial({ width: 3.15, height: 3.85, lit: 0.51, glass: 0.86, glow: 1.17, vary: 0.65 }),
    };
  },
  background(root, m) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(48000, 48000).rotateX(-Math.PI / 2), m.cityFloor);
    floor.position.y = FLOOR;
    floor.name = 'Kasumi street level';
    root.add(floor);
    const skyline = m.skyline as THREE.ShaderMaterial;
    return {
      setAtmosphere(atmosphere) {
        const night = THREE.MathUtils.smoothstep(atmosphere.lamps, 0.04, 0.76);
        skyline.uniforms.uNight.value = night;
        skyline.uniforms.uLight.value.setRGB(1, 1, 1).lerp(DUSK_COLOUR, night);
      },
    };
  },
  chunk(chunk, m) {
    addInfrastructure(chunk, m);
    addDistrict(chunk, m);
  },
};
