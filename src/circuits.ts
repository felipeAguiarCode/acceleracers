/**
 * Circuits: the coast road (the original course), a mountain pass run downhill at night (touge) and a night
 * run through Miami. Each one has its own centreline, road width, lanes, stages and clock scale; the courses
 * (difficulty levels, courses.ts) apply on top of any circuit.
 *
 * `selectCircuit` swaps the live bindings in stages.ts, track.ts, traffic.ts and the road limits of the drift
 * director, so the rules, the physics, the scenery and the HUD all follow the selected circuit.
 * DOM-free: the tests and the simulation can use it.
 */
import { COAST_STAGES, setStages, type Stage } from './stages';
import { COAST_PROFILE, COAST_TRACK, createTrack, setActiveTrack, type RoadProfile, type Track } from './track';
import { COAST_LANES, setLanes } from './traffic';
import { COMMON } from './physics/handling';
import type { TimeOfDay } from './render/atmosphere';

export type CircuitId = 'coast' | 'touge' | 'miami';

export interface CircuitConfig {
  id: CircuitId;
  name: string;
  jp: string;
  /** Short tag on the circuit card. */
  tag: string;
  place: string;
  text: string;
  stages: readonly Stage[];
  profile: RoadProfile;
  /** Built on first use (the centreline tables take a few milliseconds). */
  track(): Track;
  /** Right-positive lane centres. */
  lanes: readonly number[];
  /** Multiplies the course's traffic count (a mountain pass has two lanes). */
  trafficScale: number;
  /** Multiplies the course's clock: seconds at the start and at each checkpoint. */
  timeScale: { start: number; bonus: number };
  /** Time of day of the circuit (every stage runs at night). */
  defaultTime: TimeOfDay;
  /** Start banner and finish banner texts. */
  startBanner: [string, string];
  finishBanner: [string, string];
  /** Course select backdrop: share of the race distance shown for each course card. */
  previewShare: readonly number[];
  /** Accent colour of the circuit card. */
  accent: string;
  /** Road tunnels (world/tunnels.ts draws them; the audio reverb follows `tunnelAt`). */
  tunnels: readonly Tunnel[];
  /** A hill over each tunnel (mountain roads); a city tunnel has only its portals. */
  tunnelHill: boolean;
}

/** One tunnel: course distances of its portals, and the names on the portal sign. */
export interface Tunnel {
  start: number;
  end: number;
  name: string;
  jp: string;
}

/** Distance (m) over which a portal fades the tunnel in: from 10 m before it to `TUNNEL_FADE` m inside. */
export const TUNNEL_FADE = 30;

/** One piece of road: a straight of `straight` m, then an arc of `radius` m turning `degrees` (+ right). */
type Piece = readonly [straight: number, radius: number, degrees: number];

const DEG = Math.PI / 180;

/**
 * Heading function of a road made of straights and arcs. Curvature is piecewise constant, then box-filtered
 * over `transition` m: the filter keeps every bend's total turn and gives clothoid-like entries and exits.
 */
function pieceHeading(start: number, end: number, pieces: readonly Piece[], transition = 36, initialHeading = 0): (distance: number) => number {
  const count = Math.ceil(end - start) + 2;
  const curvature = new Float64Array(count);
  let cursor = 0;
  for (const [straight, radius, degrees] of pieces) {
    cursor += straight;
    const length = radius * Math.abs(degrees) * DEG;
    const kappa = Math.sign(degrees) / radius;
    for (let i = Math.round(cursor); i < Math.min(count, Math.round(cursor + length)); i++) curvature[i] = kappa;
    cursor += length;
  }
  const half = Math.max(1, Math.round(transition / 2));
  const prefix = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) prefix[i + 1] = prefix[i] + curvature[i];
  const smoothed = new Float64Array(count);
  for (let i = 0; i < count; i++) smoothed[i] = (prefix[Math.min(count, i + half + 1)] - prefix[Math.max(0, i - half)]) / (half * 2 + 1);
  const headings = new Float64Array(count);
  headings[0] = initialHeading;
  // Right-positive curvature: the heading decreases through a right-hand bend.
  for (let i = 1; i < count; i++) headings[i] = headings[i - 1] - (smoothed[i - 1] + smoothed[i]) / 2;
  return (distance: number) => {
    const x = Math.min(count - 1.000001, Math.max(0, distance - start));
    const i = Math.floor(x);
    return headings[i] + (headings[i + 1] - headings[i]) * (x - i);
  };
}

/** Elevation from a grade function, integrated on a 1 m table. */
function gradeElevation(start: number, end: number, top: number, grade: (distance: number) => number): (distance: number) => number {
  const count = Math.ceil(end - start) + 2;
  const heights = new Float64Array(count);
  heights[0] = top;
  for (let i = 1; i < count; i++) heights[i] = heights[i - 1] + grade(start + i - 0.5);
  return (distance: number) => {
    const x = Math.min(count - 1.000001, Math.max(0, distance - start));
    const i = Math.floor(x);
    return heights[i] + (heights[i + 1] - heights[i]) * (x - i);
  };
}

const smooth = (a: number, b: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const stagesOf = (length: number, list: readonly [id: string, name: string, jp: string][]): Stage[] =>
  list.map(([id, name, jp], index) => ({ id, name, jp, start: index * length, end: (index + 1) * length, length }));

// ------------------------------------------------------------------ touge: Tsukimi pass, downhill at night

const TOUGE_STAGE = 2000;
const TOUGE_STAGES = stagesOf(TOUGE_STAGE, [
  ['summit', 'Tsukimi Summit', '月見峠・頂上'],
  ['hairpins', 'Hairpin Alley', '五連ヘアピン'],
  ['forest', 'Shirakaba Forest', '白樺林道'],
  ['lake', 'Mizuumi Finish', '湖畔ゴール'],
]);
const TOUGE_LENGTH = TOUGE_STAGES[TOUGE_STAGES.length - 1].end;
export const TOUGE_PROFILE: RoadProfile = { roadHalfWidth: 5.6, shoulderHalfWidth: 6.3, edgeLineOffset: 5.3, railOffset: 6.9, length: TOUGE_LENGTH, gradeShare: 1 };

/** The pass, as built: start at the summit car park, switchbacks in stage 2, S-bends in the birch forest, the lake. */
const TOUGE_PIECES: readonly Piece[] = [
  // Stage 1: summit, flowing bends and the first hairpin.
  [420, 240, 38], [70, 170, -62], [60, 140, 66], [90, 120, -78], [100, 72, 160], [120, 200, -46], [70, 130, 58], [90, 95, -92],
  // Stage 2: switchbacks down the face of the mountain.
  [110, 64, 172], [140, 68, -176], [130, 62, 174], [150, 66, -170], [90, 150, 36], [110, 64, -168], [120, 70, 165],
  // Stage 3: birch forest S-bends.
  [80, 120, 68], [40, 110, -74], [50, 140, 62], [60, 100, -86], [90, 180, 48], [70, 95, -88], [60, 130, 70], [80, 160, -55],
  // Stage 4: down to the lake: fast sweepers, a last hairpin and the finish straight.
  [100, 260, 42], [120, 300, -48], [150, 82, 150], [160, 220, -44], [120, 240, 30], [140, 180, -36],
];

function tougeGrade(distance: number): number {
  const base = 0.028 + 0.034 * smooth(1700, 2300, distance) * (1 - smooth(4000, 4600, distance)) + 0.012 * smooth(5800, 6400, distance);
  // Irregular mountain road: crests, dips and short steep drops.
  const rough = 0.022 * Math.sin(distance / 96) + 0.014 * Math.sin(distance / 37 + 1.3) + 0.009 * Math.sin(distance / 21 + 0.4);
  const startFlat = smooth(-60, 260, distance);
  const endFlat = 1 - smooth(TOUGE_LENGTH + 40, TOUGE_LENGTH + 260, distance);
  return -(base + rough) * startFlat * endFlat;
}

// ------------------------------------------------------------------ Miami: the city at night

const MIAMI_STAGE = 3000;
const MIAMI_STAGES = stagesOf(MIAMI_STAGE, [
  ['ocean', 'Ocean Drive', 'オーシャン・ドライブ'],
  ['causeway', 'MacArthur Causeway', 'マッカーサー・コーズウェイ'],
  ['brickell', 'Brickell Skyline', 'ブリッケル'],
  ['rickenbacker', 'Rickenbacker Bridge', 'リッケンバッカー'],
  ['key', 'Key Biscayne', 'キー・ビスケーン'],
]);
const MIAMI_LENGTH = MIAMI_STAGES[MIAMI_STAGES.length - 1].end;
export const MIAMI_PROFILE: RoadProfile = { ...COAST_PROFILE, length: MIAMI_LENGTH };

const MIAMI_PIECES: readonly Piece[] = [
  // Ocean Drive: beach boulevard, gentle bends.
  [520, 520, -24], [260, 420, 32], [300, 480, -28], [240, 380, 26], [280, 600, -18],
  // MacArthur Causeway: long and fast over the bay.
  [420, 900, 22], [520, 800, -26], [600, 1000, 14],
  // Brickell: downtown expressway, tighter sweepers between the towers.
  [220, 230, 58], [150, 210, -72], [160, 260, 64], [140, 240, -60], [180, 300, 44],
  // Rickenbacker: the high bridge.
  [480, 700, -20], [600, 850, 18], [360, 650, -16],
  // Key Biscayne: palms and S-bends to the lighthouse.
  [200, 300, 46], [120, 280, -52], [140, 320, 40], [150, 260, -44], [200, 400, 30],
];

function miamiElevation(distance: number): number {
  const bridge = (centre: number, half: number, height: number) => height * Math.exp(-(((distance - centre) / half) ** 2));
  const causeway = 3 * smooth(2700, 3300, distance) * (1 - smooth(5700, 6200, distance));
  const expressway = 11 * smooth(5800, 6400, distance) * (1 - smooth(8700, 9300, distance));
  const rickenbacker = 2.5 * smooth(8800, 9300, distance) * (1 - smooth(11800, 12300, distance));
  return 3.2 + causeway + expressway + rickenbacker
    + bridge(3900, 180, 9) + bridge(5100, 160, 7)
    + bridge(10450, 420, 19)
    + 0.6 * Math.sin(distance / 210);
}

// ------------------------------------------------------------------ registry

function lazyTrack(build: () => Track): () => Track {
  let track: Track | null = null;
  return () => (track ??= build());
}

export const CIRCUITS: readonly CircuitConfig[] = [
  {
    id: 'coast', name: 'COSTA ROSSA', jp: 'コスタ・ロッサ', tag: 'SEASIDE · 海岸線', place: 'RIVIERA · ITALIA', accent: '#29e7ff',
    text: 'A estrada da costa: 17,5 km de curvas rápidas à beira-mar, a serra, as falésias e o cabo vermelho.',
    stages: COAST_STAGES, profile: COAST_PROFILE, track: () => COAST_TRACK, lanes: COAST_LANES,
    trafficScale: 1, timeScale: { start: 1, bonus: 1 }, defaultTime: 'night',
    startBanner: ['COSTA ROSSA', 'RIVIERA AZZURRA · ITALIA'], finishBanner: ['TRAGUARDO', 'LA STRADA È TUA'],
    previewShare: [0.035, 0.437, 0.666, 0.86, 0.2],
    tunnelHill: true,
    tunnels: [
      { start: 5150, end: 5600, name: 'GALLERIA SAN ROCCO', jp: 'サン・ロッコ・トンネル' },
      { start: 11850, end: 12300, name: 'GALLERIA DEL CAPO', jp: 'カーポ・トンネル' },
    ],
  },
  {
    id: 'touge', name: 'TSUKIMI TOUGE', jp: '月見峠ダウンヒル', tag: 'DOWNHILL · 峠', place: 'MONTANHA · JAPÃO', accent: '#ffe14d',
    text: 'Descida de serra à noite: pista estreita de mão dupla, ladeiras irregulares e cinco grampos seguidos. Freie antes, jogue a traseira e desça de lado.',
    stages: TOUGE_STAGES, profile: TOUGE_PROFILE, lanes: [-2.7, 2.7],
    track: lazyTrack(() => createTrack({
      heading: pieceHeading(-300, TOUGE_LENGTH + 900, TOUGE_PIECES, 30),
      elevation: gradeElevation(-300, TOUGE_LENGTH + 900, 330, tougeGrade),
      start: -300, end: TOUGE_LENGTH + 800, step: 2,
    })),
    // A pure drift downhill: no traffic on any course, the levels only change the clock.
    trafficScale: 0, timeScale: { start: 0.82, bonus: 0.95 }, defaultTime: 'night',
    startBanner: ['TSUKIMI TOUGE', 'DOWNHILL · 月見峠'], finishBanner: ['GOAL', 'MIZUUMI · 湖畔'],
    previewShare: [0.04, 0.33, 0.56, 0.8, 0.18],
    tunnelHill: true,
    tunnels: [
      { start: 4300, end: 4650, name: 'SHIRAKABA TUNNEL', jp: '白樺トンネル' },
      { start: 7300, end: 7650, name: 'KOHAN TUNNEL', jp: '湖畔トンネル' },
    ],
  },
  {
    id: 'miami', name: 'MIDNIGHT MIAMI', jp: 'ミッドナイト・マイアミ', tag: 'CITY NIGHT · 夜の街', place: 'MIAMI · FLORIDA', accent: '#ff2d95',
    text: 'Miami à meia-noite: Ocean Drive com neon, as pontes sobre a baía, os arranha-céus de Brickell e a ponte alta até Key Biscayne.',
    stages: MIAMI_STAGES, profile: MIAMI_PROFILE, lanes: COAST_LANES,
    track: lazyTrack(() => createTrack({
      heading: pieceHeading(-300, MIAMI_LENGTH + 900, MIAMI_PIECES, 60),
      elevation: miamiElevation,
      start: -300, end: MIAMI_LENGTH + 800, step: 2,
    })),
    trafficScale: 1, timeScale: { start: 0.95, bonus: 0.9 }, defaultTime: 'night',
    startBanner: ['MIDNIGHT MIAMI', 'OCEAN DRIVE · SOUTH BEACH'], finishBanner: ['FINISH', 'KEY BISCAYNE'],
    previewShare: [0.04, 0.3, 0.5, 0.74, 0.2],
    tunnelHill: false,
    tunnels: [
      { start: 4200, end: 4650, name: 'BAYFRONT TUNNEL', jp: 'ベイフロント・トンネル' },
      { start: 8200, end: 8600, name: 'BRICKELL UNDERPASS', jp: 'ブリッケル・アンダーパス' },
    ],
  },
];

export let CIRCUIT: CircuitConfig = CIRCUITS[0];

export function getCircuit(id: string | null | undefined): CircuitConfig {
  return CIRCUITS.find(circuit => circuit.id === id) ?? CIRCUITS[0];
}

/** Make `id` the circuit every module uses (stages, centreline, road width, lanes, drift road limits). */
export function selectCircuit(id: string | null | undefined): CircuitConfig {
  const circuit = getCircuit(id);
  CIRCUIT = circuit;
  setStages(circuit.stages);
  setActiveTrack(circuit.track(), circuit.profile);
  setLanes(circuit.lanes);
  // The carve law starts steering away from the edge 2.4 m inside it; off-road begins 0.6 m inside.
  COMMON.edgeStart = circuit.profile.roadHalfWidth - 2.4;
  COMMON.offRoadLateral = circuit.profile.roadHalfWidth - 0.6;
  return circuit;
}

/**
 * How far inside a tunnel `distance` is on `circuit` (default: the selected one): 0 in the open, rising from
 * 10 m before a portal to 1 at `TUNNEL_FADE` m inside, and back down toward the exit.
 */
export function tunnelAt(distance: number, circuit: CircuitConfig = CIRCUIT): number {
  let inside = 0;
  for (const tunnel of circuit.tunnels) {
    const depth = Math.min(distance - tunnel.start, tunnel.end - distance);
    if (depth <= -10) continue;
    const t = Math.min(1, (depth + 10) / (TUNNEL_FADE + 10));
    inside = Math.max(inside, t * t * (3 - 2 * t));
  }
  return inside;
}

/** The course's clock on this circuit. */
export function circuitTime(circuit: CircuitConfig, time: { start: number; bonus: number }): { start: number; bonus: number } {
  return { start: Math.round(time.start * circuit.timeScale.start), bonus: Math.round(time.bonus * circuit.timeScale.bonus) };
}
