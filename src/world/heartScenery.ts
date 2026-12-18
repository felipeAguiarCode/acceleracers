import * as THREE from 'three';
import { CIRCUIT } from '../circuits';
import { HEART_STAGE_METRES, LUNAR_SEA_LEVEL, heartForkGround, heartRoadIsClear, type HeartArea, type HeartRoad } from '../heartRoads';
import { getRoadSample, sceneryPoint, SHOULDER_HALF_WIDTH } from '../track';
import { addInstances, getMatrix, hash, KENNEY_HOUSE_WINDOWS, getTerrainStrip, type Chunk, type Materials, type WorldTheme } from './common';
import { PALMS, BROADLEAVES, BIRCHES, PINES, treeAt } from '../procedural/trees';
import { plant, plantSeed } from '../procedural/vegetation';
import { queueScenery } from '../procedural/proceduralScenery';
import { sceneryRecipe } from '../procedural/sceneryRecipes';
import { createWater, setWaterAtmosphere, waterMaterial } from '../procedural/water';
import { addTaxiWater, overTaxiWater } from './taxiWildlife';

const COLUMNS = [-860, -660, -520, -400, -270, -172, -126, -82, -42, 0, 42, 82, 126, 172, 270, 400, 520, 660, 860];
const COAST_TREES = [...PALMS, ...BROADLEAVES, ...PINES] as const;
const HILL_TREES = [...PINES, ...BIRCHES, ...BROADLEAVES] as const;
const WATERFRONT = ['coast_townhouse_a', 'coast_townhouse_b', 'coast_townhouse_c', 'coast_villa_a', 'miami_deco_a', 'miami_deco_b'] as const;
const HIGHLANDS = ['touge_house_a', 'touge_house_b', 'touge_station', 'coast_villa_b'] as const;
const ROCK = 'rock_large';
const TOWER = 'building_tower';
const MARKER_GEOMETRIES = [
  new THREE.DodecahedronGeometry(1),
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.CylinderGeometry(0.34, 0.5, 1, 12),
];
const AREA_SETTINGS = {
  pine: { geometry: 0, lateral: 20, step: 43, size: [3, 13, 3] as const, material: 'areaRocks' },
  cliffs: { geometry: 0, lateral: 28, step: 57, size: [9, 13, 6] as const, material: 'areaRocks' },
  peaks: { geometry: 0, lateral: 44, step: 65, size: [15, 27, 12] as const, material: 'areaRocks' },
  salt: { geometry: 0, lateral: 28, step: 51, size: [10, 4, 7] as const, material: 'areaRocks' },
  lighthouse: { geometry: 3, lateral: 34, step: 383, size: [5, 24, 5] as const, material: 'landmark' },
  towers: { geometry: 1, lateral: 38, step: 269, size: [9, 23, 7] as const, material: 'landmark' },
  bridge: { geometry: 1, lateral: 27, step: 80, size: [4, 16, 4] as const, material: 'landmark' },
  domes: { geometry: 2, lateral: 36, step: 112, size: [13, 10, 13] as const, material: 'landmark' },
};

export function addHeartAreaScenery(chunk: Chunk, area: HeartArea, materials: Materials, road: HeartRoad): void {
  addTaxiWater(chunk.group, road, area, chunk.start, chunk.end, materials.lakeWater);
  if (area.figure === 'casino') return;
  const setting = AREA_SETTINGS[area.figure];
  const placements: THREE.Matrix4[] = [];
  const lights: THREE.Matrix4[] = [];
  const trim: THREE.Matrix4[] = [];
  for (let distance = Math.ceil((chunk.start + 10) / setting.step) * setting.step; distance < chunk.end - 10; distance += setting.step) {
    const fraction = 0.7 + 0.4 * Math.abs(Math.sin(distance * 0.12));
    const side = Math.round(distance / setting.step) % 2 ? 1 : -1;
    const lateral = side * (setting.lateral + 6 * fraction);
    const size = new THREE.Vector3(...setting.size).multiplyScalar(fraction);
    const point = sceneryPoint(getRoadSample(distance), lateral);
    const radius = Math.hypot(size.x, size.z) * (setting.geometry === 1 ? 0.5 : 1);
    if (overTaxiWater(road, point.x, point.z, radius)) continue;
    if (!heartRoadIsClear(road, point.x, point.z, radius + 3, SHOULDER_HALF_WIDTH)) continue;
    if (area.figure === 'pine') {
      const y = taxiValleyGround(road.id === 'lunar-coast', distance, lateral, point.y);
      if (road.id === 'lunar-coast' && y < LUNAR_SEA_LEVEL + .5) continue;
      plant(chunk.detail, { x: point.x, y: y - .18, z: point.z, kind: 'pine', height: size.y, seed: plantSeed(point.x, point.z, area.column) });
      continue;
    }
    if (area.figure === 'cliffs' || area.figure === 'peaks' || area.figure === 'salt') {
      const coast = road.id === 'lunar-coast';
      const ground = taxiValleyGround(coast, distance, lateral, point.y);
      if (coast && ground < LUNAR_SEA_LEVEL + .35) continue;
      const id = area.figure === 'peaks' ? 'touge_rock_tall' : area.figure === 'salt' ? 'rock_small' : 'rock_large';
      const recipe = sceneryRecipe(id)!;
      size.x *= 2 / recipe.width;
      size.z *= 2 / recipe.depth;
      queueScenery(chunk.group, id, getMatrix(distance, lateral, ground - point.y - .15, size, distance * .02),
        distance + area.column * 73);
      continue;
    }
    const y = (area.stage ? -4.4 : -1.5) + size.y * (setting.geometry === 2 ? 0.1 : 0.5);
    placements.push(getMatrix(distance, lateral, y, size, distance * 0.02));
    if (area.figure === 'lighthouse') {
      for (const fraction of [-0.22, 0.12, 0.46]) trim.push(getMatrix(distance, lateral, y + size.y * fraction,
        new THREE.Vector3(size.x * (1.12 - fraction * 0.3), size.y * 0.095, size.z * (1.12 - fraction * 0.3))));
      lights.push(getMatrix(distance, lateral, y + size.y * 0.55, new THREE.Vector3(2.7, 1.35, 2.7)));
    } else if (area.figure === 'towers') {
      trim.push(getMatrix(distance, lateral, y + size.y * 0.53, new THREE.Vector3(size.x * 0.75, 2.3, size.z * 0.8), distance * 0.02));
      for (let deck = -0.3; deck < 0.5; deck += 0.2) lights.push(getMatrix(distance, lateral, y + size.y * deck,
        new THREE.Vector3(size.x * 1.02, 0.32, size.z * 1.02), distance * 0.02));
    } else if (setting.geometry >= 1) lights.push(getMatrix(distance, lateral, y + size.y * 0.52, new THREE.Vector3(2.7, 0.54, 1.2)));
  }
  addInstances(chunk.detail, MARKER_GEOMETRIES[setting.geometry], materials[setting.material], placements);
  if (trim.length) addInstances(chunk.detail, MARKER_GEOMETRIES[setting.geometry], materials.landmarkTrim, trim);
  if (lights.length) addInstances(chunk.detail, MARKER_GEOMETRIES[1], materials.landmarkLight, lights);
}

export function taxiValleyGround(coast: boolean, s: number, lateral: number, roadY: number) {
  const distance = Math.abs(lateral);
  const branched = heartForkGround(s);
  const terrainEdge = 126 + 390 * branched;
  const clearance = 1.5 + 3.6 * branched;
  if (coast && lateral < 0) {
    const fall = THREE.MathUtils.smoothstep(distance, terrainEdge + 10, terrainEdge + 120);
    return THREE.MathUtils.lerp(roadY - clearance, -11, fall);
  }
  const rise = Math.max(0, distance - terrainEdge);
  const mountain = 0.28 + 0.12 * Math.sin(s / 260 + lateral / 96) + 0.11 * Math.cos(s / 173);
  return roadY - clearance + rise * (coast ? mountain * 0.45 : mountain);
}

/** Landscapes use the common valley floor under both roads, with props outside the route envelope. */
export function heartScenery(coast: boolean): WorldTheme {
  const trees = coast ? COAST_TREES : HILL_TREES;
  const groundColors = (coast ? ['#405c65', '#416271', '#69787a', '#5b4a49', '#51576c']
    : ['#375d53', '#444b61', '#517174', '#3d5472', '#60546a']).map(color => new THREE.Color(color));
  const ridge = new THREE.Color(coast ? '#627582' : '#697c89');
  const soil = new THREE.Color();
  const shore = new THREE.Color('#556671');
  const earthAt = (s: number) => {
    const stage = Math.max(0, Math.min(groundColors.length - 1, Math.floor(s / HEART_STAGE_METRES)));
    return soil.copy(groundColors[Math.max(0, stage - 1)]).lerp(groundColors[stage],
      THREE.MathUtils.smoothstep(s - stage * HEART_STAGE_METRES, 0, 320));
  };
  const ground = (s: number, lateral: number, roadY: number) => taxiValleyGround(coast, s, lateral, roadY);
  const buildings = coast ? WATERFRONT : HIGHLANDS;
  function addNeighbourhoods(chunk: Chunk, road: HeartRoad) {
    const drySite = (s: number, sample: ReturnType<typeof getRoadSample>, offset: number, radius: number) => {
      const point = sceneryPoint(sample, offset);
      const base = road.base.project(point.x, point.z, s);
      const lateral = -base.lateral;
      const site = sceneryPoint(getRoadSample(base.distance, road.base), lateral);
      const y = ground(base.distance, lateral, site.y);
      if ((coast && y < -2) || overTaxiWater(road, site.x, site.z, radius) ||
          !heartRoadIsClear(road, site.x, site.z, radius, SHOULDER_HALF_WIDTH)) return null;
      return { base, lateral, height: y - site.y };
    };
    const lots: { s: number; lateral: number; radius: number }[] = [];
    for (const section of road.surfacesAt(chunk.start)) {
      if (section.branch || section.apron) continue;
      for (let slot = Math.ceil(Math.max(0, chunk.start) / 94); slot * 94 < chunk.end; slot++) {
        const seed = slot * 2.71 + section.column * 103 + (coast ? 31 : 67);
        if (hash(Math.floor(slot / 4) + section.column * 7) < (coast ? 0.19 : 0.36)) continue;
        const s = slot * 94 + 9 + hash(seed + 1) * 24;
        if (s < 40 || [1180, 2030].some(at => Math.abs(s - section.stage * HEART_STAGE_METRES - at) < 22)) continue;
        const side = hash(seed + 2) < (coast ? 0.7 : 0.5) ? 1 : -1;
        const sample = getRoadSample(s, section.track);
        const offset = side * (29 + hash(seed + 4) * 17);
        const tower = coast && slot % 6 === 2;
        const model = tower ? (hash(seed + 3) < 0.5 ? 'miami_tower_a' : 'miami_tower_b') : treeAt(buildings, seed + 5);
        const size = tower ? 30 + hash(seed + 6) * 19 : (coast ? 8 : 5) + hash(seed + 6) * (coast ? 7 : 5);
        const radius = size * (tower ? 0.53 : 1.15);
        // Look across the lake for a dry site when a waterfront lot would land in the water.
        const site = drySite(s, sample, tower ? offset * 2 : offset, radius)
          ?? drySite(s, sample, side * (146 + hash(seed + 8) * 36), radius)
          ?? drySite(s, sample, -offset * 2, radius);
        if (!site) continue;
        const { base, lateral, height } = site;
        const angle = Math.sign(lateral) * Math.PI / 2 + sample.heading - base.heading;
        lots.push({ s: base.distance, lateral, radius });
        chunk.placements[model].push({ distance: base.distance, lateral, height: height - 0.18, angle, scale: size });
        const ds = base.distance + radius + 3;
        const near = lateral - Math.sign(lateral) * 2;
        const prop = coast && slot % 3 === 0 ? 'coast_agave' : slot % 3 === 1 ? 'touge_vending' : 'touge_bush';
        chunk.placements[prop].push({ distance: ds, lateral: near, angle, height: ground(ds, near, road.base.elevation(ds)) - road.base.elevation(ds) - 0.04, scale: prop === 'touge_vending' ? 2.05 : 1.65 });
      }
    }
    for (const model of [...trees, ROCK, TOWER]) {
      chunk.placements[model] = chunk.placements[model].filter(p => !lots.some(lot =>
        Math.hypot(p.distance - lot.s, p.lateral - lot.lateral) < lot.radius + p.scale * 0.34));
    }
  }
  return {
    models: [ROCK, TOWER, ...trees, ...buildings, 'touge_bush', 'touge_vending', ...(coast ? ['coast_agave', 'miami_tower_a', 'miami_tower_b'] : [])],
    modelGlow: { touge_house_a: KENNEY_HOUSE_WINDOWS, touge_house_b: KENNEY_HOUSE_WINDOWS,
      coast_villa_a: KENNEY_HOUSE_WINDOWS, coast_villa_b: KENNEY_HOUSE_WINDOWS },
    lamps: { spacing: coast ? 50 : 72, layout: 'alternate' },
    kerbs: true,
    cityLight: {
      sky: new THREE.Color(coast ? '#708eaf' : '#9184ad'),
      ground: new THREE.Color(coast ? '#364f65' : '#384b47'),
      fog: new THREE.Color(coast ? '#253446' : '#261f38'),
      hemi: 0.23, tint: 0.26, environment: 0.04, pool: 0.52,
    },
    materials: () => ({
      lakeWater: waterMaterial('lake', true),
      landmark: new THREE.MeshStandardMaterial({ color: coast ? '#d2d1bb' : '#bdcade', roughness: 0.75 }),
      landmarkTrim: new THREE.MeshStandardMaterial({ color: coast ? '#b75148' : '#486b83', roughness: 0.7 }),
      landmarkLight: new THREE.MeshBasicMaterial({ color: coast ? '#ffd293' : '#c1e7ff', toneMapped: false }),
      areaRocks: new THREE.MeshStandardMaterial({ color: coast ? '#7b767a' : '#635e79', roughness: 1 }),
    }),
    background(root, materials) {
      const lake = materials.lakeWater as THREE.ShaderMaterial;
      const sea = coast ? createWater(root, new THREE.Vector3(0, 0, 6500), LUNAR_SEA_LEVEL, new THREE.PlaneGeometry(3600, 16500)) : null;
      return {
        update(elapsed) {
          lake.uniforms.time.value = elapsed;
          if (sea) sea.uniforms.time.value = elapsed;
        },
        setAtmosphere(atmosphere, direction, rain) {
          setWaterAtmosphere(lake, atmosphere, direction, rain);
          if (sea) setWaterAtmosphere(sea, atmosphere, direction, rain);
        },
      };
    },
    chunk(chunk, materials) {
      const land = new THREE.Mesh(getTerrainStrip(chunk.start, chunk.end, COLUMNS, (s, lateral, i, roadY) => ({
        y: ground(s, lateral, roadY),
        color: coast && lateral < -146 ? shore : earthAt(s).lerp(ridge, THREE.MathUtils.smoothstep(Math.abs(lateral), 90, 360) * (0.72 + 0.24 * Math.sin(s / 160 + i))),
      }), 20), materials.terrain);
      land.receiveShadow = true;
      chunk.group.add(land);
      const branched = heartForkGround(chunk.start + 150) > 0;
      for (let s = Math.max(72, chunk.start + 12); s < chunk.end; s += coast ? 46 : 31) {
        for (const side of [-1, 1]) {
          const phase = Math.sin(s * 0.271 + side);
          const lateral = side * (branched ? 113 + 10 * phase : 16 + 8 * (1 + phase));
          const file = (coast && side < 0) || phase < -0.56 ? ROCK : treeAt(trees, s + side * 7);
          const scale = file === ROCK ? 4.5 + 3 * (1 + phase) : 5.8 + 3.3 * (1 + phase);
          chunk.placements[file].push({ distance: s, lateral, height: ground(s, lateral, 0), angle: phase * Math.PI, scale });
          if (!coast || side > 0) {
            const cluster = lateral + side * (8 + 12 * (1 + phase));
            chunk.placements[treeAt(trees, s + side * 31)].push({ distance: s + 8, lateral: cluster, height: ground(s + 8, cluster, 0), angle: phase, scale: 6 + 4 * (1 + phase) });
          }
        }
      }
      if (chunk.start >= 300 && chunk.start % 900 === 0) {
        const at = chunk.start + 143;
        const lateral = coast ? -128 : 139;
        chunk.placements[TOWER].push({ distance: at, lateral, height: ground(at, lateral, 0), angle: 0, scale: coast ? 31 : 22 });
      }
      if (CIRCUIT.heartRoad) addNeighbourhoods(chunk, CIRCUIT.heartRoad);
    },
  };
}
