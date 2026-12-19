import * as THREE from 'three';
import { getRoadSample, sceneryPoint, SHOULDER_HALF_WIDTH } from '../track';
import { plant, plantSeed, plantWidth, winterTree } from '../procedural/vegetation';
import { addInstances, getMatrix, getRoadClearance, getTerrainStrip, hash, isCleared, type WorldTheme } from './common';
import { forestPines, massifMesh } from './touge';
import { buildMassif, massifHeight } from '../procedural/massif';

const white = new THREE.Color('#c4d7df');
const stone = new THREE.Color('#626f79');
const pole = new THREE.CylinderGeometry(.038, .043, 1, 6);

export function winterTheme(): WorldTheme {
  let massif: ReturnType<typeof buildMassif>;
  const verge = () => SHOULDER_HALF_WIDTH - .05;
  const bankHeight = (s: number, lateral: number, roadY: number) => {
    const edge = Math.abs(lateral) - verge();
    const side = Math.sign(lateral);
    const rise = Math.sin(s / 255 + .6 * Math.sin(s / 631)) * side;
    const near = roadY - .06 + Math.min(12, edge) * (.57 * Math.max(0, rise) - .14) +
      Math.sin(s / 23 + edge * .62) * .47 * THREE.MathUtils.smoothstep(edge, .7, 7);
    const point = sceneryPoint(getRoadSample(s), lateral);
    return THREE.MathUtils.lerp(near, massifHeight(massif, point.x, point.z),
      THREE.MathUtils.smoothstep(edge, 11, 32));
  };
  return {
    models: [],
    kerbs: false,
    solidCentre: true,
    mountainDepth: ['massif', 'terrain'],
    shoulderMaterial: 'winterShoulder',
    lamps: { spacing: 83, layout: 'alternate', lateralExtra: .35 },
    materials: () => ({
      winterShoulder: new THREE.MeshStandardMaterial({ color: '#c5d8e0', roughness: .99 }),
      winterPole: new THREE.MeshStandardMaterial({ color: '#d2dfe1', roughness: .78 }),
      winterPoleBand: new THREE.MeshStandardMaterial({ color: '#ce6435', roughness: .81 }),
      massif: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    }),
    background(root, materials) {
      massif = buildMassif({ floor: 19, ridges: 12, alpine: true });
      const mountain = massifMesh(massif, materials.massif, true);
      mountain.name = 'Snow-covered Yukimine massif';
      root.add(mountain);
      const clearance = getRoadClearance();
      for (const { x, y, z, height } of forestPines(massif, clearance)) {
        if (clearance && clearance.distance(x, z) < 39) continue;
        const seed = plantSeed(x, z, 159);
        plant(root, { x, y, z, height, kind: winterTree(seed), seed, distant: true });
      }
      return {};
    },
    chunk(chunk, materials) {
      const clearance = getRoadClearance();
      const poles: THREE.Matrix4[] = [], bands: THREE.Matrix4[] = [];
      for (const side of [-1, 1]) {
        const offsets = [0, .42, 1.05, 1.8, 2.8, 4.5, 6.5, 9, 12, 16, 21, 27, 32, 35].map(d => side * (verge() + d));
        if (side < 0) offsets.reverse();
        const snowBank = getTerrainStrip(chunk.start, chunk.end, offsets, (s, lateral, _i, roadY) => {
          const ripples = .5 + .5 * Math.sin(s / 22 + lateral * .37) * Math.cos(s / 38 - lateral * .26);
          const outcrop = THREE.MathUtils.smoothstep(ripples, .42, .94) * .45;
          const color = white.clone().lerp(stone, outcrop + hash(s * .79 + lateral) * .11);
          return { y: bankHeight(s, lateral, roadY) + .05 * ripples, color };
        }, 4);
        const mesh = new THREE.Mesh(snowBank, materials.terrain);
        mesh.name = 'Yukimine plowed snowbank';
        mesh.receiveShadow = true;
        chunk.group.add(mesh);

        for (let s = Math.ceil(chunk.start / 8) * 8; s < chunk.end; s += 8) {
          const seed = s * 3.19 + side * 72;
          const size = 5.5 + 7.2 * hash(seed);
          const kind = winterTree(seed);
          const lateral = side * (verge() + 4.2 + hash(seed + 12) * 23);
          const sample = getRoadSample(s);
          const point = sceneryPoint(sample, lateral);
          const y = bankHeight(s, lateral, sample.position.y);
          if (!isCleared(s, lateral, y - sample.position.y) &&
            !clearance?.blocksAtHeight(point.x, point.z, plantWidth(kind, size, seed) / 2, y, y + size, SHOULDER_HALF_WIDTH)) {
            plant(chunk.detail, { x: point.x, y, z: point.z, height: size, kind, seed });
            const shrubLateral = lateral - side * 2.7;
            const shrub = sceneryPoint(sample, shrubLateral);
            const base = bankHeight(s, shrubLateral, sample.position.y);
            if (hash(seed + 92) > .56 && !clearance?.blocks(shrub.x, shrub.z, 1.1))
              plant(chunk.detail, { x: shrub.x, y: base, z: shrub.z, height: .8 + hash(seed + 48), kind: 'snowShrub', seed });
          }
        }
        for (let s = Math.ceil(chunk.start / 33) * 33; s < chunk.end; s += 33) {
          const lateral = side * (verge() + 1.05);
          if (isCleared(s, lateral, 0)) continue;
          const roadY = getRoadSample(s).position.y;
          const base = bankHeight(s, lateral, roadY) - roadY;
          poles.push(getMatrix(s, lateral, base + .85, new THREE.Vector3(1, 1.84, 1)));
          for (const y of [.85, 1.22, 1.62]) bands.push(getMatrix(s, lateral, base + y, new THREE.Vector3(1.18, .21, 1.18)));
        }
      }
      addInstances(chunk.group, pole, materials.winterPole, poles);
      addInstances(chunk.group, pole, materials.winterPoleBand, bands);
    },
  };
}
