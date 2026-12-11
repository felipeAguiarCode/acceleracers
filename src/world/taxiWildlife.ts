import * as THREE from 'three';
import { HEART_CONNECTOR_END, HEART_STAGE_METRES, type HeartArea, type HeartRoad } from '../heartRoads';
import { getRoadSample, sceneryPoint, type Track } from '../track';
import { addInstances, getMatrix, getTerrainStrip } from './common';
import { sceneryLoader } from './sceneryLoader';
import { collectResources, disposeResources } from '../render/dispose';
import { LAGUNA_SEA_LEVEL } from './cassinoLaguna';

const BEACH = 12;
const BIRD_COUNT = 9;
const RIPPLE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export type WildlifeSplash = 'breach' | 'landing' | 'roar';
export type WildlifeCue = (splash: WildlifeSplash, pan: number, kind: SeaAnimal) => void;

const ANIMALS = {
  orca: { file: 'cedar_orca', size: 12.9, duration: 3.4, rise: 96, dive: 5.7, lead: 90 },
  shark: { file: 'taxi_shark', size: 11.6, duration: 2.95, rise: 85, dive: 5.1, lead: 90 },
  leviathan: { file: 'taxi_leviathan', size: 19.5, duration: 4.05, rise: 104, dive: 9, lead: 112 },
} as const;
export type SeaAnimal = keyof typeof ANIMALS;
const SPECIES = Object.keys(ANIMALS) as SeaAnimal[];

// Coastal shallows, canals and lakes with clear water on both sides of the selected carriageway.
const WATERS = new Set([
  'Silverwater Bay', 'Lantern Causeway', 'Canal Breakwater', 'Saltport', 'Cobalt Cliffs',
  'Tidal Gorge', 'Glasswater Point', 'Mist Beach', 'Scarlet Beacon', 'Atlantic Edge',
  'Cedar Lake', 'Silent Span', 'Starlit Lake',
]);

interface WaterZone { area: HeartArea; track: Track; start: number; end: number; drop: number; width: number; level?: number }
interface CrossingPlan { kind: SeaAnimal; at: number; side: number; zone: WaterZone }
type WildlifePlan = ReturnType<typeof planTaxiWildlife>;
type WildlifeModel = { pivot: THREE.Group } & (
  { animate(phase: number): void } |
  { arc(phase: number, rise: number, dive: number, span: number, slope: number, roar: number): void }
);
const waterByRoad = new WeakMap<HeartRoad, WaterZone[]>();

function waterZones(road: HeartRoad): WaterZone[] {
  const cached = waterByRoad.get(road);
  if (cached) return cached;
  const zones = road.areas.flatMap(areas => areas.flatMap(area => {
    const laguna = area.figure === 'casino';
    if (!laguna && !WATERS.has(area.name)) return [];
    const block = area.stage * HEART_STAGE_METRES;
    const surface = road.surfacesAt(block + HEART_CONNECTOR_END + 50).find(surface => surface.column === area.column && !surface.branch && !surface.apron);
    if (!surface) return [];
    return [{ area, track: surface.track, start: block + (area.stage ? 1030 : 520), end: block + 2460,
      drop: area.stage ? 2.6 : 0.85, width: laguna ? 69 : area.name === 'Cedar Lake' ? 83 : 46,
      level: laguna ? LAGUNA_SEA_LEVEL : undefined }];
  }));
  waterByRoad.set(road, zones);
  return zones;
}

export function planTaxiWildlife(road: HeartRoad, random: () => number = Math.random) {
  const zones = waterZones(road);
  const stages = [...new Set(zones.map(zone => zone.area.stage))];
  const order = [...SPECIES];
  for (let i = order.length - 1; i > 0; i--) {
    const next = Math.min(i, Math.floor(random() * (i + 1)));
    [order[i], order[next]] = [order[next], order[i]];
  }
  const crossings: CrossingPlan[] = zones.flatMap(zone => {
    const step = stages.indexOf(zone.area.stage) * 2;
    const span = zone.end - zone.start;
    const side = random() < 0.5 ? -1 : 1;
    return [
      { zone, side, at: zone.start + 245 + random() * 180, kind: order[step % order.length] },
      { zone, side: -side, at: zone.end - Math.max(200, span * 0.19) - random() * 170, kind: order[(step + 1) % order.length] },
    ];
  });
  return {
    crossings,
    order,
    flockSide: random() < 0.5 ? -1 : 1,
  };
}

function waterWidth(zone: WaterZone, distance: number): number {
  const { smoothstep } = THREE.MathUtils;
  return BEACH + (zone.width - BEACH) * smoothstep(distance, zone.start, zone.start + 190)
    * (1 - smoothstep(distance, zone.end - 210, zone.end));
}

export function overTaxiWater(road: HeartRoad, x: number, z: number, radius = 0): boolean {
  return waterZones(road).some(zone => {
    if (z < zone.start - 85 - radius || z > zone.end + 85 + radius) return false;
    const point = zone.track.project(x, z, z);
    return point.distance > zone.start && point.distance < zone.end &&
      Math.abs(point.lateral) > BEACH - radius && Math.abs(point.lateral) < waterWidth(zone, point.distance) + radius;
  });
}

export function addTaxiWater(group: THREE.Group, road: HeartRoad, area: HeartArea, start: number, end: number,
  material: THREE.Material, highlights: THREE.Material): void {
  const zone = waterZones(road).find(zone => zone.area === area);
  if (!zone) return;
  start = Math.max(start, zone.start);
  end = Math.min(end, zone.end);
  if (end <= start) return;
  const deep = new THREE.Color('#76a8bf');
  const rim = new THREE.Color('#3d7379');
  const water = new THREE.Color();
  const ripples: THREE.Matrix4[] = [];
  for (const side of [-1, 1]) {
    const offsets = (side < 0 ? [1, 0.85, 0.35, 0] : [0, 0.35, 0.85, 1])
      .map(fraction => (s: number) => side * (BEACH + (waterWidth(zone, s) - BEACH) * fraction));
    const geometry = getTerrainStrip(start, end, offsets, (s, lateral, _index, y) => ({
      y: y - zone.drop,
      color: water.copy(deep).lerp(rim, THREE.MathUtils.smoothstep(Math.abs(lateral), waterWidth(zone, s) * 0.68, waterWidth(zone, s))
        * (0.65 + Math.sin(s / 22) * 0.27)),
    }), 14);
    group.add(new THREE.Mesh(geometry, material));
    for (let s = Math.ceil(start / 9) * 9; s < end; s += 9) {
      const width = waterWidth(zone, s);
      if (width < 30) continue;
      const lateral = THREE.MathUtils.lerp(BEACH + 3, width - 8, .5 + .43 * Math.sin(s * .492 + side));
      const length = 3 + 8 * (.5 + .5 * Math.cos(s * .19));
      ripples.push(getMatrix(s, side * lateral, -zone.drop + .035, new THREE.Vector3(length, 1, .25), .16 * Math.sin(s)));
    }
  }
  addInstances(group, RIPPLE, highlights, ripples);
}

function makeSpray(parent: THREE.Group, count: number, scale: number) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#c9eaf4', transparent: true, opacity: 0, depthWrite: false }));
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: '#c0e8f6', transparent: true, opacity: 0, depthWrite: false }), count);
  const pose = new THREE.Object3D();
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(ring, drops);
  const hide = () => { ring.visible = drops.visible = false; };
  hide();
  return {
    hide,
    update(origin: THREE.Vector3, age: number) {
      if (age < 0 || age > 1.65) { hide(); return; }
      ring.visible = drops.visible = true;
      ring.position.copy(origin);
      ring.position.y += .08;
      ring.scale.setScalar(scale * (1.5 + age * 6.5));
      ring.material.opacity = .7 * (1 - age / 1.65);
      drops.material.opacity = .9 * (1 - age / 1.65);
      for (let index = 0; index < count; index++) {
        const angle = index * 2.39996;
        const speed = scale * (2.8 + index % 7 * .9);
        const lift = scale * (6 + index % 5 * 1.9);
        pose.position.set(origin.x + Math.cos(angle) * speed * age,
          origin.y + Math.max(-.2, lift * age - 10 * age ** 2),
          origin.z + Math.sin(angle) * speed * age);
        const size = .24 * (1 - age / 1.65);
        pose.scale.set(size, size * 1.8, size);
        pose.updateMatrix();
        drops.setMatrixAt(index, pose.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}

export function makeFlock(parent: THREE.Group) {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, .24, .9, 0, -.12, .4, 0, -.35,
    0, 0, .24, .4, 0, -.35, 0, 0, -.2,
  ], 3));
  shape.computeVertexNormals();
  const feathers = new THREE.MeshBasicMaterial({ color: '#c4d4dd', side: THREE.DoubleSide });
  const wings = new THREE.InstancedMesh(shape, feathers, BIRD_COUNT * 2);
  const bodies = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.28), feathers, BIRD_COUNT);
  const pose = new THREE.Object3D();
  const wing = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  const root = new THREE.Group();
  root.name = 'Taxi Rush flock';
  root.add(wings, bodies);
  wings.frustumCulled = bodies.frustumCulled = false;
  wings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(root);
  root.visible = false;
  return {
    get visible() { return root.visible; },
    hide() { root.visible = false; },
    update(from: THREE.Vector3, to: THREE.Vector3, age: number) {
      root.visible = true;
      root.position.lerpVectors(from, to, age / 4.4);
      root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      for (let i = 0; i < BIRD_COUNT; i++) {
        const side = i % 2 ? -1 : 1;
        const row = Math.ceil(i / 2);
        pose.position.set(side * row * 1.95, Math.sin(age * 2 + i) * .36, -row * 1.55);
        pose.updateMatrix();
        bodies.setMatrixAt(i, pose.matrix);
        for (const [offset, sign] of [[0, 1], [1, -1]]) {
          wing.rotation.z = (sign < 0 ? Math.PI : 0) + sign * Math.sin(age * 13 + i * .82) * .65;
          wing.updateMatrix();
          matrix.multiplyMatrices(pose.matrix, wing.matrix);
          wings.setMatrixAt(i * 2 + offset, matrix);
        }
      }
      wings.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    },
  };
}

function makeDropletTrail(parent: THREE.Group) {
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: '#a3d1ee', opacity: .53, transparent: true, depthWrite: false }), 18);
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(drops);
  const pose = new THREE.Object3D();
  return {
    hide() { drops.visible = false; },
    update(phase: number, rise: number, dive: number, breach: number, landing: number, from: THREE.Vector3, to: THREE.Vector3) {
      let count = 0;
      for (let i = 0; i < 18; i++) {
        const delay = .025 + i * .009;
        const t = phase - delay;
        if (t < breach || t > landing || rise * t * (1 - t) - dive < 1.2) continue;
        pose.position.lerpVectors(from, to, t);
        pose.position.x += Math.sin(i * 2.4) * delay * 8;
        pose.position.z += Math.cos(i * 2.4) * delay * 8;
        pose.position.y += rise * t * (1 - t) - dive - .7 - delay * delay * 76;
        const size = (.2 - delay * .74) * (.72 + .28 * Math.sin(i * 11));
        pose.scale.set(size, size * 2.8, size);
        pose.updateMatrix();
        drops.setMatrixAt(count++, pose.matrix);
      }
      drops.count = count;
      drops.visible = count > 0;
      drops.instanceMatrix.needsUpdate = true;
    },
  };
}

export function taxiWildlifeLead(kind: SeaAnimal, speed: number): number {
  const { lead, duration } = ANIMALS[kind];
  return THREE.MathUtils.clamp(speed / 3.6 * duration * 0.78 + 42, lead, 300);
}

function animateBody(kind: 'orca' | 'shark', scene: THREE.Group, bounds: THREE.Box3) {
  const parts: { positions: THREE.BufferAttribute; base: Float32Array }[] = [];
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const positions = node.geometry.getAttribute('position');
    if (!(positions instanceof THREE.BufferAttribute)) return;
    positions.setUsage(THREE.DynamicDrawUsage);
    const base = new Float32Array(positions.array);
    parts.push({ positions, base });
  });
  const size = bounds.getSize(new THREE.Vector3());
  return (phase: number) => {
    const effort = Math.sin(Math.PI * Math.min(1, phase));
    for (const { positions, base } of parts) {
      for (let offset = 0; offset < base.length; offset += 3) {
        const x = base[offset], y = base[offset + 1], z = base[offset + 2];
        const tail = Math.max(0, (bounds.max.z * 0.28 - z) / size.z);
        const stroke = Math.sin(phase * 15 - tail * 5) * tail ** 2 * effort * 1.8;
        positions.setXYZ(offset / 3, x + (kind === 'shark' ? stroke : 0), y + (kind === 'orca' ? stroke : 0), z);
      }
      positions.needsUpdate = true;
    }
  };
}

const SERPENT_TAIL_DELAY = 0.36;

function articulateSerpent(scene: THREE.Group, pivot: THREE.Group) {
  const head = new THREE.Group();
  const headModel = new THREE.Group();
  pivot.add(head);
  head.add(headModel);
  headModel.add(scene);
  const jaw: { position: THREE.BufferAttribute; index: number; y: number; z: number; weight: number }[] = [];
  // The supplied model has a useful head and jaw, baked into the same mesh as its coiled body.
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry;
    const position = geometry.getAttribute('position');
    if (!(position instanceof THREE.BufferAttribute)) return;
    const source = geometry.getIndex();
    const indices: number[] = [];
    const count = source?.count ?? position.count;
    for (let i = 0; i < count; i += 3) {
      const a = source?.getX(i) ?? i, b = source?.getX(i + 1) ?? i + 1, c = source?.getX(i + 2) ?? i + 2;
      if (Math.min(position.getY(a), position.getY(b), position.getY(c)) >= 7.9) indices.push(a, b, c);
    }
    geometry.setIndex(indices);
    node.frustumCulled = false;
    const { smoothstep } = THREE.MathUtils;
    for (const index of new Set(indices)) {
      const y = position.getY(index), z = position.getZ(index);
      const weight = smoothstep(z, 1.85, 3.15) * smoothstep(y, 7.9, 8.5) * (1 - smoothstep(y, 9.3, 10));
      if (weight > 0) jaw.push({ position, index, y, z, weight });
    }
    position.setUsage(THREE.DynamicDrawUsage);
  });
  headModel.scale.setScalar(1.33);
  headModel.position.set(0, -11.85, 1.05);
  const jawAttributes = new Set(jaw.map(({ position }) => position));

  const rings = 44, sides = 12;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array((rings + 1) * sides * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const normals = positions.clone();
  const colors = new Float32Array(positions.count * 3);
  const indices: number[] = [];
  const back = new THREE.Color('#2d5263'), neck = new THREE.Color('#306786');
  const belly = new THREE.Color('#92877b'), shade = new THREE.Color();
  for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
    const index = i * sides + j;
    const next = i * sides + (j + 1) % sides;
    if (i < rings) indices.push(index, index + sides, next, next, index + sides, next + sides);
    shade.copy(neck).lerp(back, Math.min(1, i / 14));
    shade.lerp(belly, THREE.MathUtils.smoothstep(-Math.sin(j * Math.PI * 2 / sides), 0.1, 0.88));
    shade.multiplyScalar(0.89 + 0.11 * Math.cos(i * Math.PI * 2 / 3));
    shade.toArray(colors, index * 3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('normal', normals);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const body = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.62, emissive: '#55756e', emissiveIntensity: 0.27,
  }));
  body.frustumCulled = false;
  pivot.add(body);
  const axis = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3(), up = new THREE.Vector3(), across = new THREE.Vector3();
  return (phase: number, rise: number, dive: number, span: number, slope: number, roar: number) => {
    for (let i = 0; i <= rings; i++) {
      const along = i / rings;
      const t = phase - along * SERPENT_TAIL_DELAY;
      const wave = 2.15 * Math.sin(19 * t - along * 2.5);
      const y = rise * t * (1 - t) - dive + slope * (t - 0.5);
      const z = (t - 0.5) * span;
      tangent.set(40.85 * Math.cos(19 * t - along * 2.5), rise * (1 - 2 * t) + slope, span).normalize();
      across.set(tangent.z, 0, -tangent.x).normalize();
      up.crossVectors(tangent, across);
      if (i === 0) {
        head.position.set(wave, y, z);
        head.quaternion.setFromUnitVectors(axis, tangent);
        head.rotateX(-roar * 0.14);
      }
      const radius = (1.4 + 0.32 * Math.sin(along * Math.PI)) * (1 - along ** 1.6) + 0.04;
      for (let j = 0; j < sides; j++) {
        const angle = j * Math.PI * 2 / sides;
        const radialX = Math.cos(angle), radialY = Math.sin(angle);
        const xNormal = across.x * radialX + up.x * radialY;
        const yNormal = across.y * radialX + up.y * radialY;
        const zNormal = across.z * radialX + up.z * radialY;
        positions.setXYZ(i * sides + j, wave + radius * xNormal, y + radius * yNormal, z + radius * zNormal);
        normals.setXYZ(i * sides + j, xNormal, yNormal, zNormal);
      }
    }
    positions.needsUpdate = normals.needsUpdate = true;
    for (const { position, index, y, z, weight } of jaw) {
      const hinge = roar * weight * 0.32;
      position.setY(index, y - (z - 1.85) * hinge);
      position.setZ(index, z + (y - 9.5) * hinge);
    }
    jawAttributes.forEach(position => { position.needsUpdate = true; });
  };
}

export function createTaxiWildlife(parent: THREE.Group, road: HeartRoad, disposed: () => boolean) {
  const root = new THREE.Group();
  root.name = 'Taxi Rush wildlife';
  parent.add(root);
  const crossing = new THREE.Group();
  root.add(crossing);
  crossing.visible = false;
  const animals = new Map<SeaAnimal, WildlifeModel>();
  const ready = Promise.all(SPECIES.map(async kind => {
    const profile = ANIMALS[kind];
    try {
      const { scene } = await sceneryLoader().loadAsync(`./assets/environment/${profile.file}.glb`);
      if (disposed()) { disposeResources(collectResources(scene), { closeImages: true }); return; }
      const pivot = new THREE.Group();
      pivot.name = kind;
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        for (const material of [node.material].flat()) {
          if (!(material instanceof THREE.MeshStandardMaterial)) continue;
          material.emissive.set('#8daec5');
          material.emissiveMap = material.map;
          material.emissiveIntensity = kind === 'orca' ? .36 : .54;
        }
      });
      pivot.visible = false;
      crossing.add(pivot);
      if (kind === 'leviathan') {
        animals.set(kind, { pivot, arc: articulateSerpent(scene, pivot) });
      } else {
        const bounds = new THREE.Box3().setFromObject(scene);
        const centre = bounds.getCenter(new THREE.Vector3());
        const scale = profile.size / bounds.getSize(new THREE.Vector3()).z;
        const model = new THREE.Group();
        pivot.add(model);
        model.add(scene);
        model.position.copy(centre).multiplyScalar(-scale);
        model.scale.setScalar(scale);
        animals.set(kind, { pivot, animate: animateBody(kind, scene, bounds) });
      }
    } catch (error) { console.warn(`Taxi Rush ${kind} could not be loaded`, error); }
  }));
  const entry = makeSpray(root, 34, 1);
  const exit = makeSpray(root, 52, 1.42);
  const trail = makeDropletTrail(root);
  trail.hide();
  const flock = makeFlock(root);
  let plan: WildlifePlan = planTaxiWildlife(road);
  const consumed = new Set<CrossingPlan>();
  let active: CrossingPlan | null = null;
  let shown: WildlifeModel | undefined;
  let previousSpecies: SeaAnimal | undefined;
  let jumpAt = 0;
  let flockAt: number | null = null;
  let birdsAt: number | null = null;
  let flockStage = -1;
  let brokeWater = false;
  let hitWater = false;
  let roared = false;
  let phase = 0;
  let rise = 0;
  let span = 0;
  let breach = 0, landing = 1;
  const jumpFrom = new THREE.Vector3(), jumpTo = new THREE.Vector3();
  const splashFrom = new THREE.Vector3(), splashTo = new THREE.Vector3();
  const birdFrom = new THREE.Vector3(), birdTo = new THREE.Vector3();

  return {
    ready,
    reset(random?: () => number) {
      plan = planTaxiWildlife(road, random);
      active = null;
      previousSpecies = undefined;
      consumed.clear();
      flockAt = null;
      birdsAt = null;
      flockStage = -1;
      brokeWater = hitWater = roared = false;
      phase = 0;
      crossing.visible = false;
      if (shown) shown.pivot.visible = false;
      entry.hide();
      exit.hide();
      trail.hide();
      flock.hide();
    },
    debug() {
      return {
        crossings: plan.crossings.map(({ kind, at, zone, side }) => ({ kind, at, area: zone.area.name, stage: zone.area.stage, column: zone.area.column, side })),
        animal: crossing.visible ? active?.kind ?? null : null, phase, breach: brokeWater, landing: hitWater, roared,
        birdsAt, birds: flock.visible, loadedSpecies: [...animals.keys()],
      };
    },
    update(distance: number, speed: number, elapsed: number, cue?: WildlifeCue) {
      const area = road.area(Math.floor(distance / HEART_STAGE_METRES));
      if (!active && area) {
        const jump = plan.crossings.find(jump => jump.zone.area === area && jump.at > distance - 12 && !consumed.has(jump));
        if (jump) {
          const preferred = jump.kind === previousSpecies
            ? plan.order[(plan.order.indexOf(jump.kind) + 1) % plan.order.length] : jump.kind;
          const kind = animals.has(preferred) ? preferred
            : plan.order.find(candidate => candidate !== previousSpecies && animals.has(candidate)) ?? previousSpecies;
          const animal = kind && animals.get(kind);
          if (kind && animal && distance >= jump.at - taxiWildlifeLead(kind, speed)) {
            const profile = ANIMALS[kind];
            active = { ...jump, kind };
            previousSpecies = kind;
            consumed.add(jump);
            jumpAt = elapsed;
            brokeWater = hitWater = roared = false;
            shown = animal;
            shown.pivot.visible = true;
            const { track, drop, level } = jump.zone;
            sceneryPoint(getRoadSample(jump.at - 5, track), jump.side * 34, jumpFrom);
            sceneryPoint(getRoadSample(jump.at + 5, track), -jump.side * 34, jumpTo);
            const deckHeight = track.elevation(jump.at);
            // Tune the apex from the bridge deck, then solve for the waterline at both ends.
            rise = profile.rise + 4 * (level === undefined ? 0 : deckHeight - level);
            jumpFrom.y = level ?? jumpFrom.y - drop;
            jumpTo.y = level ?? jumpTo.y - drop;
            span = Math.hypot(jumpTo.x - jumpFrom.x, jumpTo.z - jumpFrom.z);
            breach = (1 - Math.sqrt(1 - 4 * profile.dive / rise)) / 2;
            landing = 1 - breach;
            const reach = (kind === 'leviathan' ? 3.1 : profile.size * 0.44) / Math.hypot(span, rise * (1 - 2 * breach));
            breach -= reach;
            landing -= reach;
            splashFrom.lerpVectors(jumpFrom, jumpTo, breach + reach);
            splashTo.lerpVectors(jumpFrom, jumpTo, landing + reach);
            crossing.rotation.y = Math.atan2(jumpTo.x - jumpFrom.x, jumpTo.z - jumpFrom.z);
          }
        }
      }
      if (active && shown) {
        const { kind, side } = active;
        const profile = ANIMALS[kind];
        const age = elapsed - jumpAt;
        phase = age / profile.duration;
        const serpent = 'arc' in shown;
        const submergedAt = serpent ? landing + SERPENT_TAIL_DELAY + 0.12 : 1.11;
        crossing.visible = phase >= 0 && phase < submergedAt;
        if (crossing.visible) {
          const { smoothstep } = THREE.MathUtils;
          const roar = kind === 'leviathan' ? smoothstep(phase, 0.21, 0.36) * (1 - smoothstep(phase, 0.61, 0.79)) : 0;
          if ('arc' in shown) {
            crossing.position.lerpVectors(jumpFrom, jumpTo, 0.5);
            shown.arc(phase, rise, profile.dive, span, jumpTo.y - jumpFrom.y, roar);
          } else {
            crossing.position.lerpVectors(jumpFrom, jumpTo, phase);
            crossing.position.y += rise * phase * (1 - phase) - profile.dive;
            const pitch = -Math.atan2(rise * (1 - 2 * phase) + jumpTo.y - jumpFrom.y, span);
            shown.pivot.rotation.x = pitch + smoothstep(phase, 0.59, 0.8) * (kind === 'orca' ? 0.24 : 0.13);
            shown.pivot.rotation.z = Math.sin(phase * Math.PI * 2) * (kind === 'orca' ? 0.31 : 0.16)
              * smoothstep(phase, breach, 0.33) * (1 - smoothstep(phase, 0.66, landing + 0.09));
            shown.animate(phase);
          }
        }
        trail.update(phase, rise, profile.dive, breach, landing, jumpFrom, jumpTo);
        if (!brokeWater && phase >= breach) { brokeWater = true; cue?.('breach', -side, kind); }
        if (kind === 'leviathan' && !roared && phase >= 0.33) { roared = true; cue?.('roar', -side * 0.3, kind); }
        if (!hitWater && phase >= landing) { hitWater = true; cue?.('landing', side, kind); }
        entry.update(splashFrom, age - profile.duration * breach);
        exit.update(splashTo, age - profile.duration * landing);
        if (age > profile.duration + 1.65) { shown.pivot.visible = false; active = null; }
      }
      const weather = road.weather(distance);
      if (weather.event === 'birds' && weather.offset >= 0 && weather.offset < 450 && weather.stage !== flockStage) {
        flockStage = weather.stage;
        flockAt = elapsed;
        birdsAt = distance + 118;
        sceneryPoint(getRoadSample(birdsAt - 25, road.track), plan.flockSide * 62, birdFrom);
        sceneryPoint(getRoadSample(birdsAt + 55, road.track), -plan.flockSide * 67, birdTo);
        birdFrom.y += 13;
        birdTo.y += 22;
      }
      if (flockAt !== null && elapsed - flockAt < 4.4) flock.update(birdFrom, birdTo, elapsed - flockAt);
      else flock.hide();
    },
  };
}
