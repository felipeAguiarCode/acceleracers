/**
 * The road and its surroundings for the selected circuit: road, shoulder, lines, rails, lamps, chevrons and the
 * stage gates are shared; the circuit's theme (world/coast.ts, world/touge.ts, world/sakura.ts, world/shiosai.ts, world/miami.ts, world/highway.ts,
 * world/underground.ts, world/ghostline.ts) adds the terrain,
 * the background and the props. Built in 300 m chunks that are shown around the car.
 */
import * as THREE from 'three';
import { addMaterial, collectResources, disposeResources } from './render/dispose';
import { createRoadsideDetails } from './procedural/roadsideDetails';
import { createStageDetails } from './procedural/stageDetails/placement';
import { directionSign, warningSign } from './procedural/roadSigns';
import { createVegetation, vegetationSpecies } from './procedural/vegetation';
import { createMountainDepth, registerMountainTerrain, type MountainDepth } from './procedural/mountainDepth';
import { createProceduralScenery, usesProceduralScenery } from './procedural/proceduralScenery';
import { placeVegetation } from './procedural/vegetationPlacement';
import { EDGE_LINE_OFFSET, RAIL_OFFSET, ROAD_HALF_WIDTH, ROSSO_TRACK, SHOULDER_HALF_WIDTH, TOTAL_LENGTH, getRoadSample, sceneryPoint, setActiveTrack, type RoadSample } from './track';
import { indexSceneryLights, type FixtureIndex } from './render/sceneryLights';
import { C1_THEME } from './world/c1';
import { KASUMI_THEME } from './world/kasumiExpressway';
import { AONAMI_THEME } from './world/aonamiCrossway';
import { applyCourseSurfaces } from './procedural/surfaceTextures';
import type { Atmosphere } from './render/atmosphere';
import { STAGES } from './stages';
import { LANES } from './traffic';
import { CIRCUIT, type CircuitConfig, type CircuitId } from './circuits';
import { addInstances, canvasTexture, glowVariant, markGuardrails, getChevronMatrix, getChevronTexture, getMatrix, getPoolTexture, getRibbon, getRoadbed, getTerrainStrip, isCleared, keepClear, setClearZones, setRoadClearance, type BackgroundHooks, type Chunk, type CityLight, type Materials, type Placement, type ModelGlow, type TunnelAir, type UvRect, type WorldTheme } from './world/common';
import { addTunnels, nearTunnel, tunnelClearZones, tunnelMaterials } from './world/tunnels';
import { createRoadClearance, type RoadClearance } from './world/clearance';
import { sceneryClearance } from './world/sceneryClearance';
import { COAST_THEME } from './world/coast';
import { TOUGE_THEME } from './world/touge';
import { winterTheme } from './world/yukimine';
import { valbrumeTheme } from './world/valbrume';
import { FORJA_SOLAR_THEME } from './world/forjaSolar';
import { KUROTAKE_THEME } from './world/kurotake';
import { MIAMI_THEME } from './world/miami';
import { HIGHWAY_THEME } from './world/highway';
import { SAKURA_THEME } from './world/sakura';
import { SHIOSAI_THEME } from './world/shiosai';
import { UNDERGROUND_THEME } from './world/underground';
import { GHOSTLINE_THEME } from './world/ghostline';
import { addTaxiStops } from './world/taxiStops';
import { addHeartAreaScenery, heartScenery } from './world/heartScenery';
import { HEART_CONNECTOR_END, HEART_MEDIAN_START, HEART_STAGE_METRES, heartApronWidth, heartRoadIsClear, type HeartRoad, type HeartSurface } from './heartRoads';
import { sceneryLoader } from './world/sceneryLoader';
import { createTaxiWildlife, makeFlock, overTaxiWater } from './world/taxiWildlife';
import { addLagunaResorts, addLagunaViaduct, CASSINO_LAGUNA_THEME } from './world/cassinoLaguna';
import { addStreetLampBeams, streetLampBeamMaterial } from './world/streetLamps';
import { reflectRoadside } from './render/roadSurface';
import { createGalvanizedRail, createRailRetroreflection } from './procedural/galvanizedRail';
import { content } from './content/catalog';
import { placedProps } from './content/scene';
import { geometryForInstances } from './render/instanceGeometry';
import { ROAD_SURFACE, ROADBED_SURFACE } from './world/trackAudit';
import { createRaceGates, type RaceGate } from './world/raceGates';

export { ROAD_HALF_WIDTH, TOTAL_LENGTH, getRoadSample, type RoadSample };

import { gpTheme } from './world/grandPrix';
import { AUTUMN_THEME } from './world/autumn';

import { expresswayTheme } from './world/japanExpressways';

export const THEMES: Record<CircuitId, WorldTheme> = { 'wangan-west': expresswayTheme('wangan-west'), 'yokohane-down': expresswayTheme('yokohane-down'), 'hanshin-run': expresswayTheme('hanshin-run'), 'c1-inner': C1_THEME, 'kasumi-expressway': KASUMI_THEME, 'aonami-crossway': AONAMI_THEME, 'autumn-ring-mini': AUTUMN_THEME, 'nurburgring-gp': gpTheme('nurburgring-gp'), monaco: gpTheme('monaco'), suzuka: gpTheme('suzuka'), coast: COAST_THEME, touge: TOUGE_THEME, yukimine: winterTheme(), valbrume: valbrumeTheme(), 'forja-solar': FORJA_SOLAR_THEME, sakura: SAKURA_THEME, kurotake: KUROTAKE_THEME, shiosai: SHIOSAI_THEME, miami: MIAMI_THEME, highway: HIGHWAY_THEME, underground: UNDERGROUND_THEME, ghostline: GHOSTLINE_THEME, 'lunar-coast': heartScenery(true), 'night-observatory': heartScenery(false), 'cassino-laguna': CASSINO_LAGUNA_THEME };
const CHUNK_LENGTH = 300;
/** Three updates world matrices even below hidden groups. A chunk outside the draw distance
 * can defer that walk until it is shown again. Explicit world-space queries still work. */
class SceneryChunk extends THREE.Group {
  override updateMatrixWorld(force?: boolean): void {
    if (this.visible) super.updateMatrixWorld(force);
    else this.matrixWorldNeedsUpdate = true;
  }
}
const LAMP_STYLE = { height: 7.6, reach: 2.4, poolSize: 14, on: new THREE.Color('#ffd7a1').multiplyScalar(2.6), off: new THREE.Color('#7d858b'), pool: new THREE.Color('#ffc084') };
const POOL_GEOMETRY = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const KERB_LENGTH = 2.5;
const DASH_LENGTH = 3;
const DASH_SPACING = 9;
/** Cat-eyes on every other guardrail post: amber on the screen-left rail, white on the right; they glow at night. */
const REFLECTOR = { spacing: 10, amberDay: new THREE.Color(0.8, 0.45, 0.1), amberNight: new THREE.Color(2.4, 1.2, 0.2), whiteDay: new THREE.Color(0.8, 0.8, 0.78), whiteNight: new THREE.Color(1.9, 1.9, 1.85) };

export interface RaceWorld {
  readonly circuit: CircuitId;
  readonly fixtures: FixtureIndex;
  readonly asphalt: boolean;
  setRoadBeams?(player: THREE.SpotLight, rival: THREE.SpotLight): void;
  /** The theme's city light at night (R198), applied by the renderer on top of the atmosphere; null for none. */
  readonly cityLight: CityLight | null;
  /** Cherry petals fall through the air on this circuit (R268). */
  readonly petals: boolean;
  /** The haze inside this circuit's tunnels (R305), applied by the renderer; null for the shared look. */
  readonly tunnelAir: TunnelAir | null;
  /** How thick fallen petals lie on the road at a course distance (R274); null on circuits without them. */
  readonly petalCarpet: ((s: number) => number) | null;
  /**
   * The blossom crowns (R273) of the chunks around course distance `distance` (from `behind` m back to `ahead` m
   * on), appended to `out` (cleared first), CANOPY_STRIDE numbers per tree: x, y, z, radius, ground y, distance.
   */
  canopies(distance: number, behind: number, ahead: number, out: number[]): number[];
  /** Everything the world added to the scene (for cel conversion after a rebuild). */
  readonly root: THREE.Group;
  restockTaxiStops(): void;
  readonly wildlife: ReturnType<typeof createTaxiWildlife> | null;
  readonly mountainDepth?: MountainDepth;
  ready: Promise<void>;
  update(distance: number, elapsed: number, racing?: boolean, syncScenery?: boolean): void;
  /** Time of day: sea colours and glitter, street lamps on/off, lit windows. */
  setAtmosphere(atmosphere: Atmosphere, glitterDirection: THREE.Vector3, rainExposure: number): void;
  vegetationStats(): ReturnType<ReturnType<typeof createVegetation>['stats']>;
  sceneryStats(): ReturnType<ReturnType<typeof createProceduralScenery>['stats']>;
  uploadScenery(renderer: THREE.WebGLRenderer): void;
  setQuality(quality: 'high' | 'low'): void;
  /** R293: share of the quality's draw distance (the frame-rate governor's last steps). */
  setReach(reach: number): void;
  /** Two-way courses: a solid double yellow centre line instead of the dashed one. */
  setTwoWay(twoWay: boolean): void;
  /** Shows or hides every guardrail (posts, rails, reflectors): hidden in the maker and car select. */
  setGuardrails(visible: boolean): void;
  dispose(): void;
}

/** A route sign: posts on both edges and the board on top, or (under a ceiling `roof` m over the road, R305) the board
 * hung from the ceiling on two rods, its bottom 3.7 m over the road. */
function addRouteGate(group: THREE.Group, distance: number, title: string, subtitle: string, materials: Materials, roof: number | null = null, widening = 0, heart?: HeartRoad): void {
  const sample = getRoadSample(distance);
  const gate = new THREE.Group();
  gate.position.copy(sample.position);
  gate.rotation.y = sample.heading;
  const postX = (heart ? SHOULDER_HALF_WIDTH + 2 : RAIL_OFFSET - 0.4) + widening;
  if (roof === null) {
    for (const x of [-postX, postX]) {
      if (heart) {
        const footpoint = sceneryPoint(sample, -x);
        if (!heartRoadIsClear(heart, footpoint.x, footpoint.z, 1, SHOULDER_HALF_WIDTH)) continue;
      }
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8, 0.5), materials.metalMeshes);
      post.position.set(x, 4, 0);
      post.castShadow = true;
      gate.add(post);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.4), materials.concrete);
      foot.position.set(x, 0.35, 0);
      gate.add(foot);
    }
  } else {
    for (const x of [-postX * 0.55, postX * 0.55]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.12), materials.metalMeshes);
      rod.position.set(x, roof - 0.15, 0);
      gate.add(rod);
    }
  }
  const width = roof === null ? postX * 2 + 1 : postX * 2 - 1;
  const boardY = roof === null ? 7.15 : roof - 1.45;
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, 2.3, 0.55), materials.dark);
  board.position.y = boardY;
  board.castShadow = true;
  gate.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.6, 2.2), new THREE.MeshBasicMaterial({
    map: directionSign(title, subtitle, false),
  }));
  sign.position.set(0, boardY, -0.29);
  sign.rotation.y = Math.PI;
  gate.add(sign);
  gate.traverse(object => { if (object instanceof THREE.Mesh) reflectRoadside(object); });
  group.add(gate);
}

/** Shared road furniture of one chunk: rails, lamps, kerbs, lane lines and bend chevrons. */
function addRoadFurniture(chunk: Chunk, theme: WorldTheme, materials: Materials, circuit: CircuitConfig, surface?: HeartSurface, clearance?: RoadClearance | null, railProfile?: THREE.BufferGeometry): void {
  const cubes = new THREE.BoxGeometry(1, 1, 1);
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  const dashes: THREE.Matrix4[] = [];
  const centreDashes: THREE.Matrix4[] = [];
  const curbs: THREE.Matrix4[][] = [[], []];
  const chevrons: THREE.Matrix4[] = [];
  const lampPosts: THREE.Matrix4[] = [];
  const lampHeads: THREE.Matrix4[] = [];
  const lampPools: THREE.Matrix4[] = [];
  const reflectors: THREE.Matrix4[][] = [[], []];
  const lampSources: Placement[] = [];
  const edit = content.tracks[circuit.id];
  const inspect = typeof location !== 'undefined' && location.pathname.startsWith('/preview/');
  const lampEdits = edit?.props && new Map(edit.props.filter(p => p.model === 'street-lamp').map(p => [p.id, p]));
  const lampGroup = edit?.groups?.['street-lamp'];
  const { spacing, layout } = theme.lamps;
  const lampLateral = RAIL_OFFSET + 0.9 + (theme.lamps.lateralExtra ?? 0);
  const stageStart = (surface?.stage ?? 0) * HEART_STAGE_METRES;
  const heart = circuit.heartRoad;
  const widen = (s: number) => surface?.apron ? heartApronWidth(s - stageStart) : 0;
  const fork = surface?.branch ? circuit.heartRoad?.forks[surface.stage - 1] : undefined;
  const innerSide = surface?.branch === 'easy' ? -1 : 1;
  if (layout !== 'none') {
    for (let s = Math.ceil(chunk.start / spacing) * spacing; s < chunk.end; s += spacing) {
      // Tunnels have their own lights: no street lamp inside or right by a portal.
      if (nearTunnel(circuit, s, 12) || theme.roofAt?.(s) != null) continue;
      const sides = layout === 'both' ? [1, -1] : [Math.round(s / spacing) % 2 ? 1 : -1];
      for (const side of sides) {
        if (fork && s < fork.chooseAt + HEART_MEDIAN_START && side === innerSide) continue;
        const base = side * (lampLateral + widen(s));
        const footing = 1.15;
        if (circuit.lapLength && clearance) {
          const point = sceneryPoint(getRoadSample(s), base);
          if (clearance.blocksAtHeight(point.x, point.z, 0.24, point.y - footing, point.y + LAMP_STYLE.height, ROAD_HALF_WIDTH)) continue;
        }
        if (heart) {
          const point = sceneryPoint(getRoadSample(s), base);
          if (!heartRoadIsClear(heart, point.x, point.z, 0.3, SHOULDER_HALF_WIDTH)) continue;
        }
        const id = inspect || lampEdits?.size ? ['street-lamp', surface?.stage ?? -1, surface?.column ?? -1, surface?.parent ?? -1, s, side].join(':') : '';
        const changed = lampEdits?.get(id);
        if (changed?.hidden) continue;
        const nominal = inspect || lampGroup ? { id, model: 'street-lamp', distance: s, lateral: base + (lampGroup?.lateral ?? 0), height: lampGroup?.height ?? 0,
          angle: 0, scale: LAMP_STYLE.height * (lampGroup?.scale ?? 1) } : undefined;
        const item = changed ?? nominal;
        if (inspect && item) lampSources.push(item);
        lampPosts.push(getMatrix(s, base, (LAMP_STYLE.height - footing) / 2, new THREE.Vector3(0.2, LAMP_STYLE.height + footing, 0.2)));
        lampPosts.push(getMatrix(s, base - side * LAMP_STYLE.reach / 2, LAMP_STYLE.height, new THREE.Vector3(LAMP_STYLE.reach + 0.2, 0.14, 0.14)));
        lampHeads.push(getMatrix(s, base - side * (LAMP_STYLE.reach - 0.1), LAMP_STYLE.height - 0.14, new THREE.Vector3(0.95, 0.16, 0.42)));
        const pool = getMatrix(s, base - side * (LAMP_STYLE.reach + 2.4), 0.055, new THREE.Vector3(1, 1, 1));
        pool.multiply(new THREE.Matrix4().makeRotationX(-Math.atan(ROSSO_TRACK.grade(s))));
        const poolSize = theme.solidCentre ? 12 : LAMP_STYLE.poolSize;
        pool.scale(new THREE.Vector3(poolSize, 1, poolSize * (theme.solidCentre ? 1.42 : 1.15)));
        lampPools.push(pool);
        if (item && (changed || lampGroup)) {
          const factor = item.scale / LAMP_STYLE.height;
          const delta = getMatrix(item.distance, item.lateral, item.height, new THREE.Vector3(factor, factor, factor), item.angle)
            .multiply(getMatrix(s, base, 0, new THREE.Vector3(1, 1, 1)).invert());
          for (const m of [lampPosts.at(-1)!, lampPosts.at(-2)!, lampHeads.at(-1)!, pool]) m.premultiply(delta);
        }
      }
    }
  }
  for (let s = Math.ceil(chunk.start / 5) * 5; theme.guardrails !== false && s < chunk.end; s += 5) {
    for (const side of [-1, 1]) {
      if (fork && s < fork.chooseAt + HEART_MEDIAN_START && side === innerSide) continue;
      const offset = side * (RAIL_OFFSET + widen(s));
      posts.push(getMatrix(s, offset, 0.48, new THREE.Vector3(0.15, 1.52, 0.15)));
      const end = Math.min(chunk.end, s + 5);
      const a = sceneryPoint(getRoadSample(s), offset);
      const b = sceneryPoint(getRoadSample(end), side * (RAIL_OFFSET + widen(end)));
      const direction = b.clone().sub(a);
      const length = direction.length();
      const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.normalize());
      rails.push(new THREE.Matrix4().compose(a.lerp(b, 0.5).add(new THREE.Vector3(0, 0.88, 0)), rotation, new THREE.Vector3(0.12, 0.25, length + 0.05)));
      // Optical flow: a small cat-eye on every other post streams past at night.
      if (theme.reflectors !== false && Math.round(s / 5) % (REFLECTOR.spacing / 5) === 0) {
        reflectors[side > 0 ? 0 : 1].push(getMatrix(s, offset - side * 0.09, 1.0, new THREE.Vector3(0.05, 0.11, 0.14)));
      }
    }
  }
  if (theme.parapetReflector) {
    const { offset, height } = theme.parapetReflector;
    const interval = 18;
    const size = new THREE.Vector3(0.052, 0.105, 0.25);
    for (let s = Math.ceil(chunk.start / interval) * interval; s < chunk.end; s += interval) {
      for (const side of [-1, 1]) reflectors[side > 0 ? 0 : 1].push(getMatrix(s, side * (RAIL_OFFSET + offset), height, size));
    }
  }
  // Speed cues (OutRun-style): continuous short red/white kerbs on both edges and dense lane dashes, so the
  // road surface itself streams past at high frequency.
  if (theme.kerbs) {
    for (let s = Math.ceil(chunk.start / KERB_LENGTH) * KERB_LENGTH; s < chunk.end; s += KERB_LENGTH) {
      const tone = ((Math.round(s / KERB_LENGTH) % 2) + 2) % 2;
      const length = Math.min(KERB_LENGTH, chunk.end - s);
      if (circuit.lapLength && Math.abs(ROSSO_TRACK.curvature(s)) < 0.0018) continue;
      for (const side of [-1, 1]) {
        const middle = s + length / 2;
        if (fork && middle < fork.chooseAt + HEART_MEDIAN_START && side === innerSide) continue;
        curbs[tone].push(getMatrix(middle, side * (ROAD_HALF_WIDTH + 0.35 + widen(middle)), 0.03, new THREE.Vector3(0.75, 0.07, length + 0.02)));
      }
    }
  }
  // Lane lines halfway between lane centres; the middle one (if any) is the centre line.
  const boundaries = LANES.slice(1).map((lane, index) => (lane + LANES[index]) / 2);
  const divider = boundaries[Math.floor(LANES.length / 2) - 1];
  // R358: no paint on a road that is not asphalt (the Ghost Line's track bed).
  const paint = theme.roadPaint !== false && !circuit.lapLength;
  for (let s = Math.ceil(chunk.start / DASH_SPACING) * DASH_SPACING; paint && s < chunk.end; s += DASH_SPACING) {
    for (const lateral of boundaries) {
      const middle = s + DASH_LENGTH / 2;
      const matrix = getMatrix(middle, lateral * (1 + widen(middle) / ROAD_HALF_WIDTH), 0.027, new THREE.Vector3(1, 1, 1));
      matrix.multiply(new THREE.Matrix4().makeRotationX(-Math.atan(ROSSO_TRACK.grade(middle))));
      matrix.scale(new THREE.Vector3(0.15, 0.014, DASH_LENGTH));
      if (lateral === divider) centreDashes.push(matrix); else dashes.push(matrix);
    }
  }
  for (let s = Math.ceil(chunk.start / 13) * 13; s < chunk.end; s += 13) {
    const curvature = (ROSSO_TRACK.curvature(s - 4) + 2 * ROSSO_TRACK.curvature(s) + ROSSO_TRACK.curvature(s + 4)) * .25;
    if (Math.abs(curvature) <= 0.0017 || widen(s) >= 0.3 || (fork && s < fork.chooseAt + HEART_MEDIAN_START)) continue;
    const tight = Math.abs(curvature) >= .0065;
    if (Math.round(s / 13) % 2 && (!tight || nearTunnel(circuit, s, 12))) continue;
    const chevron = getChevronMatrix(s, curvature);
    const centre = chevron.elements;
    if (heart ? !heartRoadIsClear(heart, centre[12], centre[14], .85, SHOULDER_HALF_WIDTH)
      : clearance?.blocksAtHeight(centre[12], centre[14], .85, centre[13] - .66, centre[13] + .66, ROAD_HALF_WIDTH)) continue;
    if (tight) chevron.scale(new THREE.Vector3(1.12, .82, 1));
    chevrons.push(chevron);
  }
  markGuardrails(chunk, addInstances(chunk.group, cubes, materials.metal, posts));
  const poles = addInstances(chunk.group, cubes, materials.lampPost, lampPosts);
  const heads = addInstances(chunk.group, cubes, materials.lampHead, lampHeads);
  reflectRoadside(poles, heads);
  if (inspect && poles) poles.userData.mdkPlacements = lampSources.flatMap(p => [p,p]);
  if (inspect && heads) heads.userData.mdkPlacements = lampSources;
  addStreetLampBeams(chunk.group, materials.lampBeam, lampHeads, lampPools);
  const pools = addInstances(chunk.group, POOL_GEOMETRY, materials.lampPool, lampPools);
  if (pools) { pools.renderOrder = 2; pools.name = 'lamp-pools'; }
  markGuardrails(chunk,
    addInstances(chunk.group, railProfile ?? cubes, materials.rail, rails),
    addInstances(chunk.group, cubes, materials.postReflector, reflectors[0]),
    addInstances(chunk.group, cubes, materials.postReflectorWhite, reflectors[1]));
  addInstances(chunk.group, cubes, materials.lanePaint, dashes);
  chunk.centreDashes = theme.solidCentre || !paint ? null : addInstances(chunk.group, cubes, materials.lanePaint, centreDashes);
  // Two-way centre: two solid yellow lines (hidden until a two-way course is picked, always on a mountain pass).
  chunk.centreLines = (paint && divider !== undefined ? [divider - 0.2, divider + 0.2] : []).map(offset => {
    const line = new THREE.Mesh(getRibbon(chunk.start, chunk.end, offset - 0.07, offset + 0.07, 0.024), materials.yellowLine);
    line.visible = !!theme.solidCentre;
    chunk.group.add(line);
    return line;
  });
  addInstances(chunk.group, cubes, materials.white, curbs[0]);
  addInstances(chunk.group, cubes, materials.red, curbs[1]);
  reflectRoadside(addInstances(chunk.group, new THREE.PlaneGeometry(1.7, 1.25), materials.chevron, chevrons));
  if (surface?.apron) {
    const stripes: THREE.Matrix4[] = [];
    for (let s = chunk.end - 58; s < chunk.end - 4; s += 6) {
      const width = 0.8 + (s - chunk.end + 58) * 0.035;
      for (const side of [-1, 1]) stripes.push(getMatrix(s + side * 0.6, side * width * 0.46, 0.034,
        new THREE.Vector3(width, 0.013, 0.32), side * 0.52));
    }
    addInstances(chunk.group, cubes, materials.yellowLine, stripes);
  }
}

/** Normals a lit material can use: computed when the model has none, and any zero one (a degenerate triangle) pointed
 * up, since a zero normal shades to NaN and the bloom spreads one NaN pixel over the whole view. */
function sanitizeNormals(geometry: THREE.BufferGeometry): void {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const normals = geometry.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < normals.count; i++) {
    const x = normals.getX(i), y = normals.getY(i), z = normals.getZ(i);
    const length = Math.hypot(x, y, z);
    if (!(length > 1e-6)) normals.setXYZ(i, 0, 1, 0);
  }
}

/** Warm interior light of a lit window (R281), and its strength at night. */
const WINDOW_LIGHT = { color: 0xffc27a, intensity: 1.35 };

/** Emissive mask of the glowing texture cells (white on black), in the glTF orientation, with sharp cell edges. */
function glowMask(rects: readonly UvRect[]): THREE.Texture {
  const size = 256;
  const texture = canvasTexture(size, size, ctx => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#fff';
    for (const [u0, v0, u1, v1] of rects) ctx.fillRect(u0 * size, v0 * size, (u1 - u0) * size, (v1 - v0) * size);
  });
  texture.flipY = false;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** The lit versions of a model's material (one per glow variant), or null if this material never glows. */
function glowMaterials(glow: ModelGlow | undefined, material: THREE.Material): THREE.Material[] | null {
  if (!glow || !(material instanceof THREE.MeshStandardMaterial)) return null;
  const lit = (mask: THREE.Texture | null) => {
    const copy = material.clone();
    copy.emissive.setHex(glow.color ?? WINDOW_LIGHT.color);
    copy.emissiveMap = mask;
    copy.emissiveIntensity = glow.intensity ?? WINDOW_LIGHT.intensity;
    copy.userData = { ...copy.userData, glow: copy.emissiveIntensity };
    return copy;
  };
  if (glow.materials?.includes(material.name)) return [lit(null)];
  if (glow.cells?.length && material.map) return glow.cells.map(rects => lit(glowMask(rects)));
  return null;
}

async function loadScenery(circuit: CircuitConfig, clearance: RoadClearance | null, theme: WorldTheme, chunks: Chunk[],
  disposed: () => boolean, glowing: Map<THREE.MeshStandardMaterial, THREE.Mesh>): Promise<void> {
  const inspect = typeof location !== 'undefined' && location.pathname.startsWith('/preview/');
  const { models, modelTints: tints = {}, modelGlow: glows = {}, onRoad = [] } = theme;
  const heart = circuit.heartRoad;
  const loader = sceneryLoader();
  const usedModels = models.filter(file => !vegetationSpecies(file) && !usesProceduralScenery(file) &&
    chunks.some(chunk => chunk.placements[file]?.length));
  const results = await Promise.allSettled(usedModels.map(async (file) => {
    const sourceScene = (await loader.loadAsync(content.assets[file]?.file ?? `./assets/environment/${file}.glb`)).scene;
    if (disposed()) { disposeResources(collectResources(sourceScene), { closeImages: true }); return; }
    sourceScene.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(sourceScene);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const normalization = new THREE.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
    const height = Math.max(size.y, 0.01);
    const heartFootprint = Math.hypot(Math.max(center.x - bounds.min.x, bounds.max.x - center.x),
      Math.max(center.z - bounds.min.z, bounds.max.z - center.z)) / height;
    // R357: models meant to stand on the road (the wagons the cars must avoid) skip the road clearance.
    const roadAllowed = onRoad.includes(file);
    const blocksTraffic = clearance && !roadAllowed ? sceneryClearance(sourceScene, normalization, height) : null;
    const placementsByChunk = chunks.map(chunk => chunk.placements[file]?.filter(placement => {
      if (isCleared(placement.distance, placement.lateral, placement.height)) return false;
      if (roadAllowed || ('solid' in placement && placement.solid)) return true;
      if (!heart) {
        if (!clearance || !blocksTraffic) return true;
        const scale = placement.scale / height;
        const matrix = getMatrix(placement.distance, placement.lateral, placement.height,
          new THREE.Vector3(scale, scale, scale), placement.angle, circuit.track());
        return !blocksTraffic(matrix, scale, clearance, circuit.profile.roadHalfWidth + 0.15);
      }
      const point = sceneryPoint(getRoadSample(placement.distance, heart.base), placement.lateral);
      if (overTaxiWater(heart, point.x, point.z, heartFootprint * placement.scale)) return false;
      return heartRoadIsClear(heart, point.x, point.z, heartFootprint * placement.scale + 1, SHOULDER_HALF_WIDTH);
    }));
    sourceScene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const bakedGeometry = object.geometry.clone();
      bakedGeometry.applyMatrix4(object.matrixWorld);
      bakedGeometry.applyMatrix4(normalization);
      sanitizeNormals(bakedGeometry);
      // Make unlit imports react to the course lighting.
      const source = object.material as THREE.Material;
      const lit = source instanceof THREE.MeshBasicMaterial
        ? new THREE.MeshStandardMaterial({ name: source.name, color: source.color, map: source.map, vertexColors: source.vertexColors, transparent: source.transparent, opacity: source.opacity, alphaTest: source.alphaTest, side: source.side, roughness: 1 })
        : source;
      const tint = tints[file]?.[source.name];
      const material = tint !== undefined && 'color' in lit ? lit.clone() : lit;
      if (tint !== undefined && 'color' in material) (material as THREE.MeshStandardMaterial).color.setHex(tint);
      // Lit windows (R281): each building takes a lit version of the material, or stays dark.
      const glow = glows[file];
      const litVersions = glowMaterials(glow, material);
      for (const [index, chunk] of chunks.entries()) {
        // Props in a tunnel or under the hill over it, or that would stand on the road (another stretch of it on a
        // winding pass), are left out.
        const placements = placementsByChunk[index];
        if (!placements?.length) continue;
        const groups = new Map<number, THREE.Matrix4[]>();
        const sources = new Map<number, Placement[]>();
        for (const placement of placements) {
          const scale = placement.scale / height;
          const variant = litVersions && glow ? glowVariant(glow, placement.distance, placement.lateral) : -1;
          if (!groups.has(variant)) { groups.set(variant, []); sources.set(variant, []); }
          if (inspect && placement.id) sources.get(variant)!.push(placement);
          groups.get(variant)!.push(getMatrix(placement.distance, placement.lateral, placement.height, new THREE.Vector3(scale, scale, scale), placement.angle, heart?.base));
        }
        for (const [variant, transforms] of groups) {
          // Each chunk's mesh with a view of the shared geometry: a VAO of its own (R293).
          const mesh = new THREE.InstancedMesh(geometryForInstances(bakedGeometry), variant >= 0 && litVersions ? litVersions[Math.min(variant, litVersions.length - 1)] : material, transforms.length);
          mesh.name = file;
          if (sources.get(variant)?.length) mesh.userData.mdkPlacements = sources.get(variant);
          transforms.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
          if (!material.transparent && !roadAllowed) reflectRoadside(mesh);
          mesh.castShadow = file.startsWith('building');
          mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          chunk.detail.add(mesh);
          const lit = mesh.material;
          if (variant >= 0 && lit instanceof THREE.MeshStandardMaterial) glowing.set(lit, mesh);
        }
      }
    });
  }));
  if (!inspect) for (const chunk of chunks) chunk.placements = {};
  const failures = results.flatMap((result, index) => result.status === 'rejected' ? [`${usedModels[index]}: ${String(result.reason)}`] : []);
  if (failures.length && !disposed()) throw new Error(`Não foi possível carregar os modelos do cenário: ${failures.join('; ')}`);
}

/** Build the world of `circuit` (it must be the selected one: the helpers sample the live centreline). */
export function createWorld(scene: THREE.Scene, circuit: CircuitConfig = CIRCUIT, initialQuality: 'high' | 'low' = 'high'): RaceWorld {
  const edit = content.tracks[circuit.id];
  const inherited = THEMES[(edit?.base ?? circuit.id) as CircuitId];
  const theme = edit?.props?.length ? { ...inherited, models: [...new Set([...inherited.models, ...edit.props.filter(p => p.model !== 'street-lamp').map(p => p.model)])] } : inherited;
  const root = new THREE.Group();
  root.name = `${circuit.name} / track and environment`;
  scene.add(root);
  let disposed = false;
  let quality = initialQuality;
  let reach = 1;
  let guardrailsVisible = true;
  const themeId = edit?.base ?? circuit.id;
  const mountainLamps = !!theme.solidCentre;
  const galvanized = theme.guardrails === false ? null : createGalvanizedRail(mountainLamps ? 'galvanized' : theme.cityLight ? 'coated' : 'painted');
  const retroreflection = createRailRetroreflection();
  const materials: Materials = {
    road: new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.02 }),
    terrain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }),
    shoulder: new THREE.MeshStandardMaterial({ color: 0xc5b99c, roughness: 0.95 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf3ead7, roughness: 0.8 }),
    yellowLine: new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 }),
    red: new THREE.MeshStandardMaterial({ color: 0xe86447, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x556d72, roughness: 0.5, metalness: 0.38 }),
    rail: galvanized?.material ?? new THREE.MeshStandardMaterial({ color: 0xc1c9bb, roughness: 0.5, metalness: 0.38 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xd7c3a2, roughness: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x123039, roughness: 0.8 }),
    chevron: new THREE.MeshBasicMaterial({ map: ['touge', 'yukimine', 'valbrume', 'sakura', 'kurotake', 'shiosai'].includes(themeId) ? getChevronTexture('#111111', '#ffd400') : getChevronTexture(), side: THREE.DoubleSide }),
    lampPost: new THREE.MeshStandardMaterial({ color: 0x3d474d, roughness: 0.55, metalness: 0.4 }),
    // Unlit (not cel-converted): the bulb colour is driven by the time of day and blooms at night.
    lampHead: new THREE.MeshBasicMaterial({ color: LAMP_STYLE.off.clone(), toneMapped: false }),
    lampBeam: streetLampBeamMaterial(),
    lampPool: new THREE.MeshBasicMaterial({ map: getPoolTexture(), color: LAMP_STYLE.pool.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    postReflector: new THREE.MeshBasicMaterial({ color: REFLECTOR.amberNight.clone(), toneMapped: false }),
    postReflectorWhite: new THREE.MeshBasicMaterial({ color: REFLECTOR.whiteNight.clone(), toneMapped: false }),
    ...tunnelMaterials(circuit),
    ...theme.materials(),
  };
  const mountainDepth = theme.mountainDepth ? createMountainDepth() : undefined;
  if (mountainDepth) for (const name of theme.mountainDepth ?? []) registerMountainTerrain(materials[name], mountainDepth);
  const amber = [materials.postReflector, ...(mountainLamps ? [materials.reflector] : [])];
  const white = [materials.postReflectorWhite, ...(mountainLamps ? [materials.reflectorWhite] : [])];
  for (const marker of [...amber, ...white, materials.tunnelCatEye]) {
    if (marker instanceof THREE.MeshBasicMaterial) retroreflection.apply(marker);
  }
  (materials.tunnelCatEye as THREE.MeshBasicMaterial).color.multiplyScalar(0.47);
  if (theme.roadPaint !== false) materials.road.userData.surfaceFinish = 'asphalt';
  for (const material of Object.values(materials)) {
    if (material instanceof THREE.MeshStandardMaterial && material.metalness >= 0.35 && material.roughness <= 0.55)
      material.userData.surfaceFinish = 'metal';
  }
  // R294: the white of the lane dashes and curbs and the metal of the guardrail posts are drawn by instanced meshes;
  // the edge lines, the start grid and the gate posts are plain meshes. One material drawn both ways makes three.js
  // switch between its two programs at every change of kind (re-evaluating the program and re-sending every uniform):
  // 9 to 14 times a frame. The plain meshes get copies of their own: the same look, one program each.
  materials.lanePaint = theme.roadPaintColor === undefined ? materials.white
    : new THREE.MeshStandardMaterial({ color: theme.roadPaintColor, roughness: 0.8 });
  materials.edgePaint = materials.lanePaint.clone();
  materials.metalMeshes = materials.metal.clone();
  // Props stay out of the tunnels and the hills over them.
  setClearZones(tunnelClearZones(circuit));
  // Nothing stands on the road, whatever stretch a prop was placed from (R188).
  const ringLength = circuit.lapLength ?? circuit.track().lapLength;
  const multilevel = circuit.track().multilevel;
  const clearance = circuit.heartRoad ? null : createRoadClearance(SHOULDER_HALF_WIDTH, circuit.track(), ringLength ? 0 : -320, ringLength ?? TOTAL_LENGTH + 720);
  const roadside = createRoadsideDetails(circuit, materials, clearance, theme.roofAt);
  setRoadClearance(clearance);
  const background: BackgroundHooks = theme.background(root, materials);
  const stageDetails = createStageDetails(circuit, themeId as CircuitId, root, clearance);
  const routeGates: [number, string, string][] = [];
  const timingGates: Pick<RaceGate, 'distance' | 'kind' | 'title' | 'subtitle' | 'lineDistance'>[] = [
    // Leave the starting gantry ahead of the grid camera, with the illuminated stripe at the grid itself.
    {
      distance: 60 + (edit?.grid?.distance ?? 0), lineDistance: edit?.grid?.distance ?? STAGES[0].start, kind: 'start', title: circuit.name.toUpperCase(),
      subtitle: `START · ${circuit.heartRoad ? 'TAXI RUSH' : STAGES[0].name.toUpperCase()}`,
    },
    ...STAGES.slice(1).map((stage, index) => ({
      distance: stage.start, kind: 'checkpoint' as const, title: 'CHECKPOINT', subtitle: `STAGE ${index + 2} · ${stage.name.toUpperCase()}`,
    })),
    { distance: TOTAL_LENGTH, kind: 'goal', title: 'GOAL', subtitle: circuit.finishBanner[1] },
  ];
  if (circuit.lapLength) timingGates.splice(0, timingGates.length, { distance: 0, lineDistance: 0, kind: 'start', title: circuit.name, subtitle: 'START / FINISH' });
  const addTimingGate = createRaceGates(materials, circuit.accent, theme.roadPaint !== false);
  const heart = circuit.heartRoad;
  const laguna = (edit?.base ?? circuit.id) === 'cassino-laguna';
  const wildlife = heart ? createTaxiWildlife(root, heart, () => disposed) : null;
  const schedule = content.environment[circuit.id]?.weather;
  const flock = !heart && schedule?.includes('birds') ? makeFlock(root) : null;
  const birdFrom = new THREE.Vector3(), birdTo = new THREE.Vector3();
  let flockStage = -1, birdStart = -Infinity;
  for (const fork of heart?.forks ?? []) routeGates.push([fork.chooseAt - 80, '← EASY   /   HARD →', 'ROUTE SPLIT']);
  const chunks: Chunk[] = [];
  const roads: Chunk[] = [];
  const taxiStock: THREE.Group[][] = [];
  const branches: { surface: HeartSurface; road: Chunk }[] = [];
  function drawGates(chunk: Chunk, surface?: HeartSurface): void {
    const { start, end, group } = chunk;
    for (const [distance, title, subtitle] of routeGates) {
      if (distance < start || distance >= end) continue;
      const widening = surface?.apron ? heartApronWidth(distance - surface.stage * HEART_STAGE_METRES) : 0;
      addRouteGate(group, distance, title, subtitle, materials, theme.roofAt?.(distance) ?? null, widening, heart);
    }
    for (const gate of timingGates) {
      const { distance } = gate;
      if (distance < start || distance >= end) continue;
      const area = surface && heart?.areas[surface.stage][surface.column];
      const widening = surface?.apron ? heartApronWidth(distance - surface.stage * HEART_STAGE_METRES) : 0;
      const postOffset = surface ? SHOULDER_HALF_WIDTH + 2 + widening
        : Math.max(ROAD_HALF_WIDTH + 1.15, RAIL_OFFSET + (theme.guardrails === false ? -0.32 : 0.62));
      addTimingGate(group, {
        ...gate,
        subtitle: gate.kind === 'goal' && area ? area.name.toUpperCase() : gate.subtitle,
        roof: theme.roofAt?.(distance) ?? null,
        postOffset,
        foundationDepth: surface && !laguna ? 2.25 : 0.65,
        clearPost: (x, z, radius, minY, maxY) => heart
          ? heartRoadIsClear(heart, x, z, radius, SHOULDER_HALF_WIDTH)
          : !(clearance?.blocksAtHeight(x, z, radius, minY, maxY, ROAD_HALF_WIDTH) ?? false),
      });
    }
  }
  const surfaceStep = themeId === 'monaco' ? 1 : themeId === 'forja-solar' ? 3 : 5;
  const roadbedStep = themeId === 'nurburgring-gp' ? 2 : surfaceStep;
  function drawRoad(chunk: Chunk, surface?: HeartSurface): void {
    const { start, end, group } = chunk;
    const edge = (offset: number) => surface?.apron
      ? (s: number) => offset + Math.sign(offset) * heartApronWidth(s - surface.stage * HEART_STAGE_METRES)
      : offset;
    const shoulder = new THREE.Mesh(getRoadbed(start, end, SHOULDER_HALF_WIDTH, RAIL_OFFSET,
      s => surface?.apron ? heartApronWidth(s - surface.stage * HEART_STAGE_METRES) : 0, roadbedStep), materials[theme.shoulderMaterial ?? 'shoulder']);
    shoulder.name = ROADBED_SURFACE;
    shoulder.receiveShadow = true;
    group.add(shoulder);
    const road = new THREE.Mesh(getRibbon(start, end, edge(-ROAD_HALF_WIDTH), edge(ROAD_HALF_WIDTH), 0, surfaceStep), materials.road);
    road.name = ROAD_SURFACE;
    road.receiveShadow = true;
    group.add(road);
    for (const side of theme.roadPaint === false ? [] : [-1, 1] as const) {
      group.add(new THREE.Mesh(getRibbon(start, end, edge(side * EDGE_LINE_OFFSET - 0.065), edge(side * EDGE_LINE_OFFSET + 0.065), 0.022, surfaceStep), materials.edgePaint));
    }
    addRoadFurniture(chunk, theme, materials, circuit, surface, clearance, galvanized?.geometry);
    roads.push(chunk);
  }
  const worldEnd = ringLength ?? TOTAL_LENGTH + 600;
  for (let start = ringLength ? 0 : -300; start < worldEnd; start += CHUNK_LENGTH) {
    const group = new SceneryChunk();
    const detail = new SceneryChunk();
    group.add(detail);
    const end = ringLength ? Math.min(worldEnd, start + CHUNK_LENGTH) : start + CHUNK_LENGTH;
    if (ringLength || multilevel) group.userData.trackCentre = getRoadSample((start + end) / 2).position;
    const chunk: Chunk = { group, detail, start, end, placements: Object.fromEntries(theme.models.map(name => [name, []])) };
    if (heart) {
      try {
        setActiveTrack(heart.base, circuit.profile);
        keepClear(() => theme.chunk(chunk, materials));
        const surfaces = heart.surfacesAt(start);
        for (const surface of surfaces) {
          const branch = new SceneryChunk();
          branch.userData.heartRoadVariant = surface.stage > 0;
          group.add(branch);
          const branchDetail = new SceneryChunk();
          branch.add(branchDetail);
          const road = { ...chunk, group: branch, detail: branchDetail };
          setActiveTrack(surface.track, circuit.profile);
          drawRoad(road, surface);
          const fork = heart.forks[surface.stage - 1];
          if (fork && surface.branch && start === fork.chooseAt) {
            const at = start + 190;
            const destination = heart.areas[surface.stage][surface.column].name.toUpperCase();
            addRouteGate(branch, at, destination, surface.branch === 'easy' ? '← EASY ROUTE' : 'HARD ROUTE →', materials, null, 0, heart);
            if (surface.branch === 'easy') {
              const opposite = surfaces.find(other => other.branch === 'hard' && other.parent === surface.parent);
              if (opposite) {
                const at = start + HEART_MEDIAN_START + 26;
                const entry = getRoadSample(at);
                const centre = entry.position.clone().lerp(getRoadSample(at, opposite.track).position, 0.5);
                if (heartRoadIsClear(heart, centre.x, centre.z, 1.35, SHOULDER_HALF_WIDTH)) {
                  const beacon = new THREE.Group();
                  beacon.position.copy(centre);
                  const lens = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 0.35), materials.lampHead);
                  lens.position.y = 1.48;
                  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 2.1), materials.dark);
                  base.position.y = 0.7;
                  const reflector = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.83),
                    new THREE.MeshBasicMaterial({ map: warningSign('↙  ↘', 'KEEP TO YOUR LANE') }));
                  reflector.position.set(0, 0.78, -1.07);
                  reflector.rotation.y = Math.PI;
                  beacon.add(base, lens, reflector);
                  branch.add(beacon);
                }
              }
            }
          }
          const verge = new THREE.Color('#3c4648');
          if (laguna) addLagunaViaduct(road, materials, s => surface.apron ? heartApronWidth(s - surface.stage * HEART_STAGE_METRES) : 0);
          else {
            const width = SHOULDER_HALF_WIDTH;
            const offsets = [-width - 6, -width, -width + 0.1, width - 0.1, width, width + 6].map(offset => surface.apron
              ? (s: number) => offset + Math.sign(offset) * heartApronWidth(s - surface.stage * HEART_STAGE_METRES)
              : offset);
            const bank = new THREE.Mesh(getTerrainStrip(start, end, offsets, (_s, _lateral, i, roadY) => ({
              y: roadY - (i === 1 || i === 4 ? 0.05 : 5.4),
              color: verge,
            }), surfaceStep), materials.terrain);
            bank.receiveShadow = true;
            branch.add(bank);
          }
          const areaStart = surface.stage * HEART_STAGE_METRES + HEART_CONNECTOR_END;
          if (surface.stage > 0 && start === areaStart) {
            const area = heart.areas[surface.stage][surface.column];
            addRouteGate(branch, start + 32, area.name.toUpperCase(), `AREA ${surface.stage + 1}`, materials, null, 0, heart);
          }
          if (!surface.apron && !surface.branch) {
            const area = heart.areas[surface.stage][surface.column];
            addTaxiStops(road, area, heart, materials, taxiStock);
            if (laguna) addLagunaResorts(road, area, materials, heart);
            else addHeartAreaScenery(road, area, materials, heart);
          }
          drawGates(road, surface);
          stageDetails.draw(road, surface);
          branches.push({ surface, road });
        }
      } finally { setActiveTrack(heart.track, circuit.profile); }
    } else {
      drawRoad(chunk);
      keepClear(() => theme.chunk(chunk, materials));
      (theme.tunnels ?? addTunnels)(chunk, circuit, materials);
      drawGates(chunk);
      roadside.draw(chunk);
      stageDetails.draw(chunk);
    }
    group.visible = start < 1500 && end > -150;
    root.add(group);
    chunks.push(chunk);
  }
  roadside.dispose();
  stageDetails.finish();
  // Meshes with lit windows (R281): their (toon-converted) material's glow follows the street lamps.
  const inspect = typeof location !== 'undefined' && location.pathname.startsWith('/preview/');
  placedProps(chunks, edit, inspect);
  placeVegetation(circuit, themeId, chunks, clearance, theme.canopies, edit, inspect);
  const vegetation = createVegetation(root, quality === 'low', inspect, mountainDepth);
  const proceduralScenery = createProceduralScenery(root, circuit, chunks, clearance, edit, inspect);
  const sceneryFocus = new THREE.Vector3();
  const fixtures = indexSceneryLights(root, materials, mountainLamps);
  const surfaces = applyCourseSurfaces(root, materials, circuit, themeId);
  const glowing = new Map<THREE.MeshStandardMaterial, THREE.Mesh>();
  let lastVisibility = NaN;
  let lastRevision = -1;
  const ready = Promise.all([
    loadScenery(circuit, clearance, theme, chunks, () => disposed, glowing),
    // R357: what the background loads itself (the trains of the elevated line).
    background.ready ?? Promise.resolve(),
    wildlife?.ready,
    surfaces.ready,
  ]).then(() => undefined);
  const world: RaceWorld = {
    circuit: circuit.id,
    fixtures,
    asphalt: materials.road.userData.surfaceFinish === 'asphalt',
    setRoadBeams: retroreflection.update,
    cityLight: theme.cityLight ?? null,
    petals: !!theme.petals,
    tunnelAir: theme.tunnelAir ?? null,
    petalCarpet: theme.petalCarpet ?? null,
    canopies(distance, behind, ahead, out) {
      out.length = 0;
      for (const chunk of chunks) {
        if (!chunk.canopies || chunk.end < distance - behind || chunk.start > distance + ahead) continue;
        for (const value of chunk.canopies) out.push(value);
      }
      return out;
    },
    root,
    restockTaxiStops() {
      for (const variants of taxiStock) {
        const selected = Math.floor(Math.random() * variants.length);
        variants.forEach((group, i) => { group.visible = i === selected; });
      }
    },
    wildlife,
    mountainDepth,
    ready,
    vegetationStats: vegetation.stats,
    sceneryStats: proceduralScenery.stats,
    uploadScenery(renderer) {
      vegetation.uploadAtlases(renderer);
      proceduralScenery.upload?.(renderer);
    },
    update(distance, elapsed, racing, syncScenery) {
      if (flock) {
        const index = circuit.stages.findIndex(s => distance < s.end);
        if (!racing) { flockStage = -1; birdStart = -Infinity; }
        else if (index !== flockStage) {
          flockStage = index;
          if (schedule?.[index] === 'birds') {
            birdStart = elapsed;
            sceneryPoint(getRoadSample(distance + 93), 62, birdFrom).y += 13;
            sceneryPoint(getRoadSample(distance + 173), -67, birdTo).y += 22;
          }
        }
        const age = elapsed - birdStart;
        if (age >= 0 && age < 4.4) flock.update(birdFrom, birdTo, age);
        else flock.hide();
      }
      background.update?.(elapsed, distance);
      const visibility = Math.floor(distance / 18);
      const revision = heart?.track.revision ?? 0;
      const share = reach * (theme.reach ?? 1);
      const ahead = (quality === 'high' ? 1350 : 900) * share;
      const detail = (quality === 'high' ? 950 : 520) * share;
      if (visibility !== lastVisibility || revision !== lastRevision) {
        if (revision !== lastRevision) {
          vegetation.invalidate();
          proceduralScenery.invalidate();
        }
        lastVisibility = visibility;
        lastRevision = revision;
        sceneryFocus.copy(getRoadSample(distance).position);
        const eye = ringLength || multilevel ? sceneryFocus : null;
        for (const chunk of chunks) {
          const range = eye ? eye.distanceTo(chunk.group.userData.trackCentre) - (chunk.end - chunk.start) / 2 : Infinity;
          if (ringLength) {
            chunk.group.visible = range < ahead;
            chunk.detail.visible = range < detail;
            continue;
          }
          // At an interchange a deck can be directly overhead while thousands of metres away in race distance.
          chunk.group.visible = (chunk.end > distance - 190 && chunk.start < distance + ahead) || range < 360 * share;
          chunk.detail.visible = (chunk.end > distance - 100 && chunk.start < distance + detail) || range < 220 * share;
        }
        for (const branch of branches) {
          if (branch.road.group.parent?.visible) {
            branch.road.group.visible = heart!.visible(branch.surface, distance);
            branch.road.detail.visible = branch.road.end > distance - 100 && branch.road.start < distance + detail;
          }
        }
      }
      if (syncScenery) sceneryFocus.copy(getRoadSample(distance).position);
      vegetation.update(sceneryFocus.x, sceneryFocus.z, elapsed, (quality === 'high' ? 660 : 375) * reach, quality === 'high', syncScenery);
      proceduralScenery.update(sceneryFocus, ahead, detail * .44, syncScenery);
    },
    setAtmosphere(atmosphere, glitterDirection, rainExposure) {
      background.setAtmosphere?.(atmosphere, glitterDirection, rainExposure);
      vegetation.setAtmosphere(atmosphere, rainExposure);
      proceduralScenery.atmosphere?.(atmosphere, glitterDirection, rainExposure);
      wildlife?.setAtmosphere(atmosphere);
      const lamps = atmosphere.lamps;
      stageDetails.light(lamps);
      (materials.lampHead as THREE.MeshBasicMaterial).color.copy(LAMP_STYLE.off).lerp(LAMP_STYLE.on, THREE.MathUtils.smoothstep(lamps, 0.15, 0.6));
      const pool = materials.lampPool as THREE.MeshBasicMaterial;
      pool.opacity = (theme.cityLight?.pool ?? (mountainLamps ? 0.35 : 0.42)) * THREE.MathUtils.smoothstep(lamps, 0.2, 0.8);
      pool.visible = pool.opacity > 0.005;
      const shaft = materials.lampBeam as THREE.ShaderMaterial;
      shaft.uniforms.strength.value = (mountainLamps ? 0.1 : 0.16) * THREE.MathUtils.smoothstep(lamps, 0.23, 0.86);
      shaft.visible = shaft.uniforms.strength.value > 0.002;
      const night = THREE.MathUtils.smoothstep(lamps, 0.1, 0.7);
      const returnGain = THREE.MathUtils.lerp(0.62, 0.16, night);
      for (const marker of amber) if (marker instanceof THREE.MeshBasicMaterial) marker.color.copy(REFLECTOR.amberDay).lerp(REFLECTOR.amberNight, night).multiplyScalar(returnGain);
      for (const marker of white) if (marker instanceof THREE.MeshBasicMaterial) marker.color.copy(REFLECTOR.whiteDay).lerp(REFLECTOR.whiteNight, night).multiplyScalar(returnGain);
      for (const mesh of glowing.values()) {
        const material = mesh.material as THREE.MeshStandardMaterial;
        material.emissiveIntensity = material.userData.glow * night;
      }
    },
    setQuality(value) { if (quality !== value) { quality = value; lastVisibility = NaN; vegetation.invalidate(); } },
    setReach(value) {
      const next = Math.max(0.5, Math.min(1, value));
      if (reach !== next) { reach = next; lastVisibility = NaN; vegetation.invalidate(); }
    },
    setTwoWay(twoWay) {
      if (theme.solidCentre) return;
      for (const chunk of roads) {
        if (chunk.centreDashes) chunk.centreDashes.visible = !twoWay;
        for (const line of chunk.centreLines ?? []) line.visible = twoWay;
      }
    },
    setGuardrails(visible) {
      if (visible === guardrailsVisible) return;
      guardrailsVisible = visible;
      for (const chunk of roads) for (const mesh of chunk.guardrails ?? []) mesh.visible = visible;
    },
    dispose() {
      disposed = true;
      vegetation.dispose();
      proceduralScenery.dispose();
      background.dispose?.();
      scene.remove(root);
      // Everything the circuit drew (and its base materials), except the toon ramp the whole scene shares.
      const resources = collectResources(root);
      for (const material of Object.values(materials)) addMaterial(resources, material);
      disposeResources(resources, { closeImages: true });
    },
  };
  world.update(0, 0, false, true);
  return world;
}
