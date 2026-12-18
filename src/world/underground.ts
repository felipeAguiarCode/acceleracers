/**
 * Infinita Underground Expressway (R305): an expressway under Akari City at night, one tube from just past the start
 * line to just before the goal (13.4 km). Inside, the look of a sodium-lit highway tunnel: walls of cream panels in
 * horizontal bands over a grimy skirting, a glowing amber stripe along each wall, a raised walkway behind a concrete
 * kerb, a dark ceiling with chamfered corners and two rows of sodium fixtures every 3 m (they stream into lines at
 * speed), warm pools on the road and washes on the walls, jet fans hanging in pairs every 200 m, green emergency exits,
 * red SOS niches, distance plates and amber cat-eyes. Each stage has its own light: the sodium portal, an older and
 * deeper orange bore under the river, a newer, whiter section under the canal and the last stretch with a red stripe
 * toward the exit. Outside, the start and the goal are in open cuts between retaining walls, with the city's towers
 * over the edge. Everything here is drawn in code (no downloaded asset).
 */
import * as THREE from 'three';
import { getCircuit, type CircuitConfig } from '../circuits';
import { STAGES } from '../stages';
import { TOTAL_LENGTH, getRoadSample, sceneryPoint } from '../track';
import { addInstances, blocksRoad, canvasTexture, getMatrix, getPoolTexture, getTerrainStrip, hash, type Chunk, type Materials, type TunnelAir, type WorldTheme } from './common';
import { buildingMaterial } from './miami';
import { sharpTexture } from '../render/sharpTextures';
import { dressTunnelPortal, portalSignKey } from './tunnelPortals';

/** Cross-section of the tube (scenery laterals and heights over the road, m). */
export const TUBE = {
  /** Gutter between the shoulder and the kerb, the kerb's face (the cars scrape it: railOffset 7.6), the walkway top. */
  gutter: 7.2,
  kerb: 7.6,
  walkwayTop: 0.9,
  /** The wall, where its chamfer starts, where the flat ceiling starts and the ceiling's height. */
  wall: 8.6,
  wallTop: 5,
  chamfer: 7.2,
  ceiling: 6.2,
  /** Sodium fixtures: spacing and length along the road, lateral of the two rows. */
  light: { spacing: 3, length: 1.5, lateral: 5.6 },
  /** Light pools on the road and washes on the walls, every this many metres. */
  pool: { spacing: 6, opacity: 0.3, wash: 0.24 },
  /** Jet fans: a pair every `spacing` m. */
  fan: { spacing: 200, radius: 0.55, length: 3, lateral: 3.4 },
  /** The glowing stripe along each wall (heights). */
  stripe: [1.62, 1.74] as const,
  /** The wall panels repeat every this many metres. */
  panel: 8,
  /** Street level over the tube (world height): the open cuts climb to it. */
  street: 0,
};

/**
 * The light of each stage: the fixtures (HDR, they bloom), the warm wash on the road and walls, the glowing stripe,
 * the tint of the wall panels and the haze in the tube.
 */
export const TUBE_STAGES = [
  // Sodium Portal: the classic low-pressure sodium orange.
  { light: new THREE.Color(3.4, 1.55, 0.35), wash: new THREE.Color('#ff9a3c'), stripe: new THREE.Color(2.3, 1.05, 0.18), wall: new THREE.Color('#d8cbb4'), glow: new THREE.Color('#ff9440'), fog: new THREE.Color('#2e1b0d') },
  // Kawazoko Dive: the older bore under the river, deeper orange and darker panels.
  { light: new THREE.Color(3.3, 1.2, 0.24), wash: new THREE.Color('#ff7a26'), stripe: new THREE.Color(2.4, 0.62, 0.14), wall: new THREE.Color('#a99c88'), glow: new THREE.Color('#ff7428'), fog: new THREE.Color('#2a1508') },
  // Unga Crossing: the newer section under the canal, whiter light, paler panels.
  { light: new THREE.Color(3.1, 2.3, 1.25), wash: new THREE.Color('#ffc882'), stripe: new THREE.Color(2.1, 1.6, 0.8), wall: new THREE.Color('#e4dccb'), glow: new THREE.Color('#ffc27a'), fog: new THREE.Color('#2a2318') },
  // Last Light: sodium again, a red stripe toward the exit.
  { light: new THREE.Color(3.4, 1.5, 0.32), wash: new THREE.Color('#ff9238'), stripe: new THREE.Color(2.6, 0.34, 0.22), wall: new THREE.Color('#d2c3aa'), glow: new THREE.Color('#ff8c3a'), fog: new THREE.Color('#301a0c') },
];

const stageOf = (s: number) => {
  let index = 0;
  while (index + 1 < STAGES.length && s >= STAGES[index + 1].start) index++;
  return Math.min(index, TUBE_STAGES.length - 1);
};

/** The tube's own outline (closed under the road), for the portals' opening. */
function outline(): [number, number][] {
  const { wall, wallTop, chamfer, ceiling } = TUBE;
  return [[-wall, -0.6], [wall, -0.6], [wall, wallTop], [chamfer, ceiling], [-chamfer, ceiling], [-wall, wallTop]];
}

/**
 * A surface swept along the road through a cross-section (scenery lateral, height over the road), fixed or changing
 * with the distance: u runs across it (0 → 1 over its length), v along the road (one repeat every `repeat` m).
 */
function strip(start: number, end: number, profile: readonly (readonly [number, number])[] | ((s: number) => readonly (readonly [number, number])[]), repeat: number, step = 4): THREE.BufferGeometry {
  const steps = Math.max(1, Math.ceil((end - start) / step));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const point = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i <= steps; i++) {
    const s = THREE.MathUtils.lerp(start, end, i / steps);
    const points = typeof profile === 'function' ? profile(s) : profile;
    n = points.length;
    let total = 0;
    for (let j = 1; j < n; j++) total += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
    const sample = getRoadSample(s);
    let arc = 0;
    for (let j = 0; j < n; j++) {
      if (j) arc += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
      sceneryPoint(sample, points[j][0], point);
      positions.push(point.x, point.y + points[j][1], point.z);
      uvs.push(total > 0 ? arc / total : 0, s / repeat);
      if (i < steps && j < n - 1) {
        const a = i * n + j;
        indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The wall panels, one repeat (u: up the wall from the walkway to the chamfer, 4.1 m; v: 8 m along the road): a dark
 * grimy skirting, the stripe's housing, cream panels in horizontal bands with grooves, a white line and a dark top
 * band, with a joint every 4 m and some grime.
 */
function panelTexture(): THREE.CanvasTexture {
  const w = 512, h = 256;
  const texture = canvasTexture(w, h, ctx => {
    const band = (from: number, to: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(from * w, 0, (to - from) * w, h); };
    // Heights over the walkway (0 … 4.1 m) as shares of u.
    const at = (metres: number) => metres / 4.1;
    band(0, 1, '#d9d2c3');
    band(0, at(0.7), '#4a4741');
    band(at(0.68), at(0.72), '#2a2825');
    band(at(0.72), at(0.84), '#6d6355');
    for (let k = 0; k < 6; k++) band(at(0.9 + k * 0.42), at(0.92 + k * 0.42), 'rgba(80, 72, 60, .55)');
    band(at(3.35), at(3.45), '#f4efe2');
    band(at(3.6), 1, '#5d5952');
    // Panel joints across the bands, every 4 m.
    ctx.fillStyle = 'rgba(40, 36, 30, .8)';
    for (const y of [0, h / 2]) ctx.fillRect(at(0.72) * w, y, (1 - at(0.72)) * w, 3);
    // Grime: darker near the road, streaks down from the joints.
    for (let i = 0; i < 260; i++) {
      const x = hash(i * 1.37) * w * 0.5, y = hash(i * 7.11) * h;
      ctx.fillStyle = `rgba(30, 26, 20, ${0.04 + 0.08 * hash(i * 3.3)})`;
      ctx.fillRect(x, y, 2 + 10 * hash(i * 5.7), 1 + 3 * hash(i * 9.1));
    }
  }, true);
  // R330: the tunnel walls stream past at a grazing angle (16× on the high quality).
  return sharpTexture(texture);
}

/** The portal sign over the entrance and the distance plates on the walls. */
function plateTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 96, ctx => {
    ctx.fillStyle = '#0e3d24';
    ctx.fillRect(0, 0, 128, 96);
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 116, 84);
    ctx.fillStyle = '#f2f2f2';
    // A running figure and an arrow: the emergency exit (no words).
    ctx.beginPath(); ctx.arc(44, 26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(38, 34, 10, 26);
    ctx.save(); ctx.translate(43, 58); ctx.rotate(0.5); ctx.fillRect(-4, 0, 8, 22); ctx.restore();
    ctx.save(); ctx.translate(43, 58); ctx.rotate(-0.6); ctx.fillRect(-4, 0, 8, 22); ctx.restore();
    ctx.beginPath(); ctx.moveTo(70, 40); ctx.lineTo(108, 40); ctx.lineTo(108, 30); ctx.lineTo(122, 48); ctx.lineTo(108, 66); ctx.lineTo(108, 56); ctx.lineTo(70, 56); ctx.closePath(); ctx.fill();
  });
}

function tunnelOf(): CircuitConfig['tunnels'][number] {
  return getCircuit('underground').tunnels[0];
}

/** The tube and the open cuts of `chunk` (drawn outside the clear zones: the tube is the tunnel). */
function addTube(chunk: Chunk, circuit: CircuitConfig, materials: Materials): void {
  const cubes = new THREE.BoxGeometry(1, 1, 1);
  const floor = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const plane = new THREE.PlaneGeometry(1, 1);
  const fanShape = new THREE.CylinderGeometry(TUBE.fan.radius, TUBE.fan.radius, TUBE.fan.length, 14, 1, false).rotateX(Math.PI / 2);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    chunk.group.add(mesh);
    return mesh;
  };
  const tunnel = circuit.tunnels[0];
  // The gutter, the kerb the cars scrape (its face is the physics rail, railOffset 7.6) and the walkway, all along.
  for (const side of [-1, 1] as const) {
    add(strip(chunk.start, chunk.end, [[side * TUBE.gutter, -0.04], [side * TUBE.kerb, -0.04], [side * TUBE.kerb, TUBE.walkwayTop], [side * TUBE.wall, TUBE.walkwayTop]], 4), materials.tubeWalk);
  }
  const from = Math.max(chunk.start, tunnel.start);
  const to = Math.min(chunk.end, tunnel.end);
  if (to > from) {
    const lights = TUBE_STAGES.map(() => [] as THREE.Matrix4[]);
    const pools = TUBE_STAGES.map(() => [] as THREE.Matrix4[]);
    const washes = TUBE_STAGES.map(() => [] as THREE.Matrix4[]);
    const housings: THREE.Matrix4[] = [], fans: THREE.Matrix4[] = [], brackets: THREE.Matrix4[] = [];
    const exits: THREE.Matrix4[] = [], sos: THREE.Matrix4[] = [], eyes: THREE.Matrix4[] = [];
    // Split at the stage lines: each stage has its own panels and stripe.
    const cuts = [from, ...STAGES.map(stage => stage.start).filter(line => line > from && line < to), to];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      const k = stageOf((a + b) / 2);
      for (const side of [-1, 1] as const) {
        add(strip(a, b, side > 0 ? [[TUBE.wall, TUBE.walkwayTop], [TUBE.wall, TUBE.wallTop]] : [[-TUBE.wall, TUBE.walkwayTop], [-TUBE.wall, TUBE.wallTop]], TUBE.panel), materials[`tubeWall${k}`]);
        add(strip(a, b, [[side * (TUBE.wall - 0.012), TUBE.stripe[0]], [side * (TUBE.wall - 0.012), TUBE.stripe[1]]], 4), materials[`tubeStripe${k}`]);
      }
      add(strip(a, b, [[TUBE.wall, TUBE.wallTop], [TUBE.chamfer, TUBE.ceiling], [-TUBE.chamfer, TUBE.ceiling], [-TUBE.wall, TUBE.wallTop]], 4), materials.tubeCeiling);
    }
    // Fixtures every 3 m in two rows, pools and washes every 6 m: the strobe that streams into lines at speed.
    for (let s = Math.ceil(from / TUBE.light.spacing) * TUBE.light.spacing; s < to; s += TUBE.light.spacing) {
      const k = stageOf(s);
      for (const side of [-1, 1]) {
        lights[k].push(getMatrix(s, side * TUBE.light.lateral, TUBE.ceiling - 0.14, new THREE.Vector3(0.42, 0.06, TUBE.light.length)));
        housings.push(getMatrix(s, side * TUBE.light.lateral, TUBE.ceiling - 0.06, new THREE.Vector3(0.62, 0.12, TUBE.light.length + 0.2)));
      }
      if (Math.round(s / TUBE.light.spacing) % 2 === 0) {
        pools[k].push(getMatrix(s, 0, 0.05, new THREE.Vector3(TUBE.kerb * 1.75, 1, TUBE.pool.spacing * 1.35)));
        for (const side of [-1, 1]) washes[k].push(getMatrix(s, side * (TUBE.wall - 0.03), 2.9, new THREE.Vector3(TUBE.pool.spacing * 1.3, 4.6, 1), Math.PI / 2));
      }
    }
    // Keep the approach and sightline beneath the suspended checkpoint signs clear.
    for (let s = Math.ceil(from / TUBE.fan.spacing) * TUBE.fan.spacing + 100; s < to; s += TUBE.fan.spacing) {
      if (STAGES.some(stage => Math.abs(s - stage.start) < 18)) continue;
      for (const side of [-1, 1]) {
        const y = TUBE.ceiling - 0.25 - TUBE.fan.radius;
        fans.push(getMatrix(s, side * TUBE.fan.lateral, y, new THREE.Vector3(1, 1, 1)));
        for (const along of [-1, 1]) brackets.push(getMatrix(s + along * 1, side * TUBE.fan.lateral, TUBE.ceiling - 0.14, new THREE.Vector3(0.14, 0.3, 0.14)));
      }
    }
    // Emergency exits (green, alternate sides every 150 m), SOS niches (red, every 100 m), cat-eyes every 8 m.
    for (let s = Math.ceil(from / 150) * 150; s < to; s += 150) {
      const side = Math.round(s / 150) % 2 ? 1 : -1;
      exits.push(getMatrix(s, side * (TUBE.wall - 0.05), 2.55, new THREE.Vector3(0.06, 0.7, 0.95), side > 0 ? -Math.PI / 2 : Math.PI / 2));
    }
    for (let s = Math.ceil(from / 100) * 100 + 50; s < to; s += 100) {
      for (const side of [-1, 1]) sos.push(getMatrix(s, side * (TUBE.wall - 0.04), 1.3, new THREE.Vector3(0.06, 0.42, 0.34)));
    }
    for (let s = Math.ceil(from / 8) * 8; s < to; s += 8) {
      for (const side of [-1, 1]) eyes.push(getMatrix(s, side * (TUBE.kerb - 0.03), 0.55, new THREE.Vector3(0.05, 0.1, 0.22)));
    }
    addInstances(chunk.group, cubes, materials.tubeHousing, housings);
    TUBE_STAGES.forEach((_, k) => {
      addInstances(chunk.group, cubes, materials[`tubeLight${k}`], lights[k]);
      const pool = addInstances(chunk.group, floor, materials[`tubePool${k}`], pools[k]);
      if (pool) pool.renderOrder = 2;
      const wash = addInstances(chunk.group, plane, materials[`tubeWash${k}`], washes[k]);
      if (wash) wash.renderOrder = 2;
    });
    addInstances(chunk.detail, fanShape, materials.tubeFan, fans);
    addInstances(chunk.detail, cubes, materials.tubeHousing, brackets);
    addInstances(chunk.detail, plane, materials.tubeExit, exits);
    addInstances(chunk.detail, cubes, materials.tubeSos, sos);
    addInstances(chunk.group, cubes, materials.tubeCatEye, eyes);
  }
  // The open cuts: retaining walls up to the street (and a parapet over it) and the street level beyond them.
  for (const [a, b] of [[-320, tunnel.start], [tunnel.end, TOTAL_LENGTH + 800]] as const) {
    const start = Math.max(chunk.start, a), end = Math.min(chunk.end, b);
    if (end <= start) continue;
    // Height of the parapet over the road: a metre over the street (or over the road where it reaches the street).
    const top = (s: number) => Math.max(1, TUBE.street - getRoadSample(s).position.y + 1);
    for (const side of [-1, 1] as const) {
      add(strip(start, end, s => [[side * TUBE.wall, TUBE.walkwayTop], [side * TUBE.wall, top(s)], [side * (TUBE.wall + 0.6), top(s)], [side * (TUBE.wall + 0.6), top(s) - 1.05]], 6, 5), materials.cutWall);
      const offsets = [TUBE.wall + 0.6, TUBE.wall + 3, 20, 60, 160, 420];
      const laterals = offsets.map(o => side * o);
      if (side < 0) laterals.reverse();
      const street = getTerrainStrip(start, end, laterals, (s, offset) => ({ y: TUBE.street, color: new THREE.Color('#1f2228').lerp(new THREE.Color('#2c2f36'), hash(s * 0.07 + offset)) }), 10);
      add(street, materials.terrain);
    }
  }
  // Behind each headwall the street crosses the buried tube. Carry it under the last row
  // of city towers so the sky cannot show through their foundations from the open cut.
  for (const [a, b] of [[tunnel.start, 760], [tunnel.end - 760, tunnel.end]]) {
    const start = Math.max(chunk.start, a), end = Math.min(chunk.end, b);
    if (start >= end) continue;
    const color = new THREE.Color('#272b30');
    add(getTerrainStrip(start, end, [-420, -120, -9.2, 0, 9.2, 120, 420],
      () => ({ y: TUBE.street, color }), 16), materials.terrain);
  }
  // The portals: a concrete headwall with the tube's opening, the name plate over the entrance.
  for (const [portal, entrance] of [[tunnel.start, true], [tunnel.end, false]] as const) {
    if (portal < chunk.start || portal >= chunk.end) continue;
    const roadY = getRoadSample(portal).position.y;
    const reach = TUBE.wall + 4;
    const top = TUBE.street - roadY + 1.2;
    const shape = new THREE.Shape();
    shape.moveTo(-reach, -0.6); shape.lineTo(reach, -0.6); shape.lineTo(reach, top); shape.lineTo(-reach, top); shape.closePath();
    const hole = new THREE.Path();
    const points = outline();
    hole.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) hole.lineTo(x, y);
    hole.closePath();
    shape.holes.push(hole);
    const depth = 1.6;
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), materials.cutWall);
    const placement = getMatrix(entrance ? portal - depth : portal, 0, 0, new THREE.Vector3(1, 1, 1));
    slab.applyMatrix4(placement);
    slab.receiveShadow = true;
    chunk.group.add(slab);
    const face = entrance ? placement : placement.clone()
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, depth))
      .multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    const opening = [points[0], ...points.slice(2).reverse(), points[1]];
    const height = Math.min(2.42, top - TUBE.ceiling - .75);
    const board = entrance && height >= .46 ? {
      width: height * 3.37, height, centre: TUBE.ceiling + .61 + height * .5, face: materials[portalSignKey(tunnel.start)],
    } : undefined;
    dressTunnelPortal(chunk.group, face, opening, TUBE.wall, materials, board);
  }
}

/** A tower of Akari City: course distance, scenery lateral of its middle and its size (m). */
export interface CityTower { distance: number; lateral: number; width: number; deep: number; tall: number }

/**
 * The towers round the two open cuts (seen over their edges at the start and the goal), 34-104 m from the road and
 * never over any stretch of it (R188 clearance).
 */
export function cityTowers(): CityTower[] {
  const towers: CityTower[] = [];
  const tunnel = tunnelOf();
  for (const [a, b] of [[-300, 700], [tunnel.end - 700, TOTAL_LENGTH + 700]] as const) {
    for (let s = a; s < b; s += 38) {
      for (const side of [-1, 1]) {
        if (hash(s * 0.173 + side * 7.7) < 0.3) continue;
        const lateral = side * (34 + 70 * hash(s * 0.31 + side));
        const width = 16 + 16 * hash(s * 0.71 + side * 3), deep = 14 + 14 * hash(s * 0.53 - side), tall = 22 + 80 * hash(s * 0.91 + side * 5) ** 1.6;
        if (blocksRoad(s, lateral, Math.hypot(width, deep) / 2)) continue;
        towers.push({ distance: s, lateral, width, deep, tall });
      }
    }
  }
  return towers;
}

function addCity(root: THREE.Group, materials: Materials): void {
  const cubes = new THREE.BoxGeometry(1, 1, 1);
  const towers = cityTowers();
  const matrices = towers.map(({ distance, lateral, width, deep, tall }) => getMatrix(distance, lateral, TUBE.street - getRoadSample(distance).position.y + tall / 2, new THREE.Vector3(width, tall, deep)));
  const mesh = addInstances(root, cubes, materials.towers, matrices);
  if (!mesh) return;
  towers.forEach(({ distance }, index) => mesh.setColorAt(index, new THREE.Color().setHSL(0.6 + 0.08 * hash(distance), 0.08, 0.32 + 0.12 * hash(distance * 3.3))));
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

const airFog = new THREE.Color();

/** The haze in the tube: each stage's colour, blended over 300 m round its line. */
export const UNDERGROUND_AIR: TunnelAir = {
  fog(distance, out) {
    const k = stageOf(distance);
    out.copy(TUBE_STAGES[k].fog);
    const next = STAGES[k + 1];
    if (next && next.start - distance < 150) out.lerp(TUBE_STAGES[Math.min(k + 1, TUBE_STAGES.length - 1)].fog, THREE.MathUtils.smoothstep(distance, next.start - 150, next.start + 150));
    const line = STAGES[k];
    if (k > 0 && distance - line.start < 150) {
      airFog.copy(TUBE_STAGES[k - 1].fog).lerp(TUBE_STAGES[k].fog, THREE.MathUtils.smoothstep(distance, line.start - 150, line.start + 150));
      out.copy(airFog);
    }
    return out;
  },
  near: 30,
  far: 560,
  hemi: new THREE.Color('#ff9a4a'),
  tint: 0.55,
  intensity: 0.35,
};

export const UNDERGROUND_THEME: WorldTheme = {
  models: [],
  // Street lamps only in the open cuts (none within 12 m of the portals or inside the tube).
  lamps: { spacing: 32, layout: 'both', lateralExtra: -0.3 },
  kerbs: false,
  guardrails: false,
  reflectors: false,
  reach: 0.65,
  tunnelAir: UNDERGROUND_AIR,
  roofAt(distance) {
    const tunnel = tunnelOf();
    return distance > tunnel.start - 5 && distance < tunnel.end + 5 ? TUBE.ceiling : null;
  },
  tunnels: addTube,
  materials: () => {
    const panels = panelTexture();
    const exit = plateTexture();
    const out: Materials = {
      tubeWalk: new THREE.MeshStandardMaterial({ color: 0x8c8577, roughness: 0.92, side: THREE.DoubleSide, emissive: new THREE.Color('#ff8a30'), emissiveIntensity: 0.05 }),
      tubeCeiling: new THREE.MeshStandardMaterial({ color: 0x35302a, roughness: 0.95, side: THREE.DoubleSide, emissive: new THREE.Color('#ff8a30'), emissiveIntensity: 0.04 }),
      tubeHousing: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.6, metalness: 0.35 }),
      tubeFan: new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.45, metalness: 0.55 }),
      tubeExit: new THREE.MeshBasicMaterial({ map: exit, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false, side: THREE.DoubleSide }),
      tubeSos: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.1, 0.08), toneMapped: false }),
      tubeCatEye: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffa41e').multiplyScalar(1.8), toneMapped: false }),
      cutWall: new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9, side: THREE.DoubleSide }),
      towers: buildingMaterial({ width: 3.3, height: 3.6, lit: 0.36, glass: 0.8, glow: 0.42, vary: 0.5 }),
    };
    TUBE_STAGES.forEach((stage, k) => {
      out[`tubeWall${k}`] = new THREE.MeshStandardMaterial({ map: panels, color: stage.wall, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide, emissive: stage.glow, emissiveMap: panels, emissiveIntensity: 0.16 });
      out[`tubeStripe${k}`] = new THREE.MeshBasicMaterial({ color: stage.stripe, toneMapped: false, side: THREE.DoubleSide });
      out[`tubeLight${k}`] = new THREE.MeshBasicMaterial({ color: stage.light, toneMapped: false });
      out[`tubePool${k}`] = new THREE.MeshBasicMaterial({ map: getPoolTexture(), color: stage.wash, transparent: true, opacity: TUBE.pool.opacity, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      out[`tubeWash${k}`] = new THREE.MeshBasicMaterial({ map: getPoolTexture(), color: stage.wash, transparent: true, opacity: TUBE.pool.wash, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
    });
    return out;
  },
  background(root, materials) {
    addCity(root, materials);
    const towers = materials.towers as THREE.ShaderMaterial;
    return {
      setAtmosphere(atmosphere) {
        const night = THREE.MathUtils.smoothstep(atmosphere.lamps, 0.1, 0.9);
        towers.uniforms.uNight.value = night;
        (towers.uniforms.uLight.value as THREE.Color).setRGB(1, 1, 1).lerp(new THREE.Color(0.38, 0.34, 0.42), night);
      },
    };
  },
  // Everything of the tube and the cuts is drawn by `tunnels` (outside the clear zones); nothing else per chunk.
  chunk() {},
};
