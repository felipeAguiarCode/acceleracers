import type { CircuitConfig } from './circuits';
import { createTrack, type Track } from './track';
import { gradeElevation, pieceHeading, smoothstep as smooth, stagesOf, type Piece } from './trackPieces';

const STAGES = stagesOf(3800, [
  ['summit', 'Kurotake Summit', '山頂'],
  ['cedars', 'Cedar Switchbacks', '杉林'],
  ['ridge', 'Fox Ridge', '尾根'],
  ['ravine', 'Fern Ravine', '深い谷'],
  ['valley', 'Runoff Valley', '谷'],
]);
const LENGTH = STAGES.at(-1)!.end;

/** Touge generator seed 28, with five 3,800 m stages. The first straight begins 300 m before the start line. */
const PIECES: readonly Piece[] = [
  // Stage 1 (0–3800): lead, sBend, esses, hairpin, esses, esses, wavy, hairpin.
  [465, 287, -20], [50, 129, 65], [30, 124, -58], [45, 98, 62], [50, 139, -74], [30, 117, 83], [90, 63, -166], [30, 102, 89],
  [35, 123, -89], [45, 117, 80], [55, 127, -73], [45, 136, 82], [60, 105, -89], [55, 118, 86], [55, 156, -38], [45, 158, 43],
  [50, 144, -33], [40, 151, 43], [120, 53, 151],
  // Stage 2 (3800–7600): esses, sBend, ladder, sweeper, sweeper, hairpin, sweeper.
  [45, 133, -71], [40, 127, 75], [40, 102, -72], [60, 100, 73], [35, 121, -82], [70, 166, 70], [40, 166, -64], [120, 47, 171],
  [125, 51, -175], [115, 47, 170], [115, 46, -171], [140, 350, -48], [130, 280, -32], [85, 48, 161], [115, 326, -34],
  // Stage 3 (7600–11400): sBend, lobe, chicane, wavy, wavy, doubleHairpin, sBend, sBend, sBend.
  [45, 131, -61], [35, 156, 60], [290, 209, -78], [40, 73, -33], [15, 84, 35], [50, 150, -31], [45, 146, 44], [55, 147, -47],
  [45, 156, 31], [45, 150, 36], [45, 142, -45], [40, 160, 33], [60, 147, -39], [85, 62, 103], [50, 61, 99], [70, 127, -58],
  [55, 145, 62], [60, 115, -75], [35, 137, 83], [65, 157, -65], [50, 144, 74],
  // Stage 4 (11400–15200): esses, lobe, ladder, hairpin, sweeper, esses.
  [30, 117, -77], [60, 110, 72], [35, 132, -89], [235, 244, -64], [105, 47, -170], [110, 52, 171], [115, 49, -171], [120, 47, 169],
  [130, 47, -175], [100, 49, 169], [110, 315, -48], [50, 120, -70], [35, 128, 67], [55, 124, -68],
  // Stage 5 (15200–19000): esses, sweeper, esses, hairpin, wavy, doubleHairpin, finish.
  [30, 105, 88], [50, 130, -63], [35, 98, 73], [40, 113, -78], [135, 313, 26], [30, 124, -83], [45, 98, 84], [55, 131, -77],
  [40, 117, 76], [50, 110, -73], [95, 56, 173], [50, 144, -50], [55, 142, 44], [50, 145, -42], [50, 150, 47], [70, 64, -92],
  [65, 62, -98], [635, 515, 19],
];

/** Crests and dips of the road: course distance, height (m, + crest / − dip) and half-width (m). */
const BUMPS: readonly (readonly [at: number, height: number, half: number])[] = [
  [1110, 1.7, 40], [2490, -2, 38], [4080, 2.8, 46], [6350, -1.7, 40], [7940, 2.7, 44], [9120, -2.7, 44],
  [11560, 2.2, 38], [12880, -2, 43], [14330, 2, 38], [15900, -2, 37], [17970, 1.7, 40],
];

/** How steep each stage falls on average. */
const FALL = [0.03, 0.06, 0.064, 0.061, 0.062] as const;

function kurotakeGrade(distance: number): number {
  let base: number = FALL[0];
  for (let i = 1; i < STAGES.length; i++) {
    const at = STAGES[i].start;
    base += (FALL[i] - FALL[i - 1]) * smooth(at - 160, at + 160, distance);
  }
  // A rough mountain road: rolls, short steep drops and kicks back uphill.
  const rough = 0.022 * Math.sin(distance / 85 + 0.7) + 0.014 * Math.sin(distance / 33 + 1.3) + 0.009 * Math.sin(distance / 19 + 0.4);
  const startFlat = smooth(-60, 240, distance);
  const endFlat = 1 - smooth(LENGTH + 40, LENGTH + 260, distance);
  return -(base * 0.8 + rough * 0.58) * startFlat * endFlat;
}

let kurotakeFlow: ((distance: number) => number) | null = null;

/** Elevation of the pass: the graded descent plus the crests and dips (flat at the start line). */
function kurotakeElevation(distance: number): number {
  kurotakeFlow ??= gradeElevation(-300, LENGTH + 900, 890, kurotakeGrade);
  let bumps = 0;
  for (const [at, height, half] of BUMPS) bumps += height * Math.exp(-(((distance - at) / half) ** 2));
  return kurotakeFlow(distance) + bumps * 0.56;
}

let track: Track | undefined;

export const KUROTAKE: CircuitConfig = {
  id: 'kurotake', name: 'KUROTAKE DOWNHILL', jp: '黒竹峠ダウンヒル',
  tag: 'FOREST DOWNHILL · 峠', place: 'KUROTAKE · JAPAN', accent: '#85d8a9',
  text: 'A 19 km night descent under dense cedars. Link fast S-bends, brake for tight switchbacks, and follow the fern-lined ravine into the valley.',
  stages: STAGES,
  profile: { roadHalfWidth: 6.6, shoulderHalfWidth: 7.35, edgeLineOffset: 6.25, railOffset: 7.88, length: LENGTH, gradeShare: 1 },
  lanes: [-3.25, 3.25],
  track: () => (track ??= createTrack({
    heading: pieceHeading(-300, LENGTH + 900, PIECES, 30),
    elevation: kurotakeElevation, start: -300, end: LENGTH + 800, step: 2,
  })),
  trafficScale: 0, timeScale: { start: 1, bonus: 1 }, defaultTime: 'night',
  courses: {
    free: { name: 'CEDAR PRACTICE', jp: '練習走行', tag: 'FREE RUN · 練習', flowLabel: 'DOWNHILL', densityLabel: 'ZERO',
      text: 'Learn the braking points and link the forest bends with a generous clock.', time: { start: 187, bonus: 170 } },
    easy: { name: 'FOREST DESCENT', jp: '森の下り', tag: 'BEGINNER · 初級', flowLabel: 'DOWNHILL', densityLabel: 'ZERO',
      text: 'Build speed through the first S-bends and leave room for the cedar switchbacks.', time: { start: 162, bonus: 145 } },
    normal: { name: 'RIDGE ATTACK', jp: '峠アタック', tag: 'INTERMEDIATE · 中級', flowLabel: 'DOWNHILL', densityLabel: 'ZERO',
      text: 'Keep your drifts connected through Fox Ridge and carry speed into the ravine.', time: { start: 152, bonus: 136 } },
    hard: { name: 'RAVINE RUN', jp: '夜の峠', tag: 'ADVANCED · 上級', flowLabel: 'DOWNHILL', densityLabel: 'ZERO',
      text: 'Brake late enough to keep the clock and early enough to clear the hairpins.', time: { start: 141, bonus: 125 } },
    expert: { name: 'KUROTAKE LIMIT', jp: '限界ダウンヒル', tag: 'EXPERT · 超級', flowLabel: 'DOWNHILL', densityLabel: 'ZERO',
      text: 'The tightest clock on the full descent. Make every drift exit count.', time: { start: 131, bonus: 114 } },
  },
  startBanner: ['KUROTAKE DOWNHILL', 'SUMMIT ROAD'], finishBanner: ['GOAL', 'RUNOFF VALLEY'],
  previewShare: [0.035, 0.251, 0.477, 0.675, 0.874],
  tunnelHill: true,
  tunnels: [
    { start: 6600, end: 6960, name: 'CEDAR SPUR', jp: '杉林トンネル' },
    { start: 14340, end: 14700, name: 'RAVINE GALLERY', jp: '谷のトンネル' },
  ],
};
