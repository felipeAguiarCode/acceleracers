/**
 * The moods of the neo-noir jazz generator (R290): four kinds of calm, dark, after-midnight jazz, each with its own
 * tempo range, swing, keys, instruments, harmony, drums, room and city sounds. A tune draws its mood from the seed
 * (weighted), or a batch forces one.
 */

export type MoodId = 'smoke' | 'rain' | 'neon' | 'velvet';
/** The melody instrument: tenor sax, trumpet with a Harmon mute, vibraphone or an 80s synth lead. */
export type LeadId = 'tenor' | 'trumpet' | 'vibes' | 'synth';
/** The chords: Rhodes electric piano or a soft acoustic piano. */
export type CompId = 'rhodes' | 'piano';
/** The bass: plucked upright, bowed upright or a soft synth bass. */
export type BassId = 'upright' | 'arco' | 'synth';
/** long: whole notes; two: half notes (ballad two-feel); walk: walking quarter notes; pulse: the synth groove. */
export type BassStyle = 'long' | 'two' | 'walk' | 'pulse';
/** brush: slow swirls (doom jazz); ballad: brushes in time; machine: a soft 80s drum machine; ride: swing ride and snaps. */
export type DrumKit = 'brush' | 'ballad' | 'machine' | 'ride';
export type Soloist = 'lead' | 'keys' | 'vibes';

export interface Mood {
  label: string;
  /** Tempo range, quarter notes per minute. */
  bpm: readonly [number, number];
  /** Share of a batch. */
  weight: number;
  /** Where the off-beat eighth falls, in beats: 0.5 is straight, 0.62 a ballad swing. */
  swing: readonly [number, number];
  /** Tonic pitch classes (0 = C). Every tune is in a minor key. */
  keys: readonly number[];
  leads: readonly (readonly [LeadId, number])[];
  comps: readonly (readonly [CompId, number])[];
  basses: readonly (readonly [BassId, number])[];
  bassStyle: { head: BassStyle; solo: BassStyle };
  drums: DrumKit;
  /** Progressions of the A section and of the bridge (harmony.ts). */
  headA: readonly string[];
  headB: readonly string[];
  /** Chance of each colour: a vibraphone counter-line, strings, a synth pad, a second horn answering the lead. */
  colours: { vibes: number; strings: number; pad: number; answer: number };
  /** City sounds: ranges of the rain, vinyl and traffic beds (0..1), chances of a far siren, thunder and a car passing. */
  ambience: { rain: readonly [number, number]; vinyl: readonly [number, number]; city: readonly [number, number]; siren: number; thunder: number; car: number };
  /** Room: reverb size and damping, tape echo time (beats), tape wow (0..1). */
  space: { room: number; damp: number; echo: number; wow: number };
  /** Seconds the melody sits behind the beat. */
  laidBack: number;
  /** How many notes the melody and the solos play, 0..1. */
  density: number;
  soloists: readonly (readonly [Soloist, number])[];
}

export const MOODS: Record<MoodId, Mood> = {
  smoke: {
    label: 'doom jazz: muito lento e enfumaçado, sax tenor sobre Rhodes, baixo longo, vassourinha arrastada',
    bpm: [50, 62], weight: 2, swing: [0.5, 0.54], keys: [0, 2, 3, 5, 7, 10],
    leads: [['tenor', 5], ['trumpet', 1]], comps: [['rhodes', 4], ['piano', 1]], basses: [['upright', 3], ['arco', 2]],
    bassStyle: { head: 'long', solo: 'two' }, drums: 'brush',
    headA: ['cliche', 'phrygian', 'plagal'], headB: ['lydian', 'descent', 'fourth'],
    colours: { vibes: 0.6, strings: 0.15, pad: 0.5, answer: 0.15 },
    ambience: { rain: [0.45, 0.85], vinyl: [0.2, 0.5], city: [0, 0.2], siren: 0.35, thunder: 0.25, car: 0.15 },
    space: { room: 0.9, damp: 0.45, echo: 1, wow: 0.5 }, laidBack: 0.035, density: 0.3,
    soloists: [['lead', 3], ['vibes', 1], ['keys', 1]],
  },
  rain: {
    label: 'balada noir: trompete com surdina ou sax, piano, baixo em dois, vassourinhas, cordas e chuva',
    bpm: [62, 76], weight: 3, swing: [0.6, 0.66], keys: [0, 2, 5, 7, 9, 10],
    leads: [['trumpet', 4], ['tenor', 2]], comps: [['piano', 4], ['rhodes', 1]], basses: [['upright', 1]],
    bassStyle: { head: 'two', solo: 'walk' }, drums: 'ballad',
    headA: ['cliche', 'twofive', 'andalusian', 'plagal'], headB: ['cycle', 'lydian', 'fourth'],
    colours: { vibes: 0.25, strings: 0.6, pad: 0.1, answer: 0.35 },
    ambience: { rain: [0.6, 1], vinyl: [0.1, 0.4], city: [0, 0.3], siren: 0.25, thunder: 0.45, car: 0.25 },
    space: { room: 0.87, damp: 0.4, echo: 0.75, wow: 0.25 }, laidBack: 0.03, density: 0.5,
    soloists: [['lead', 3], ['keys', 2]],
  },
  neon: {
    label: 'neo noir sintético: pad de sintetizador anos 80, sax ou sintetizador com eco de fita, baixo sintético, bateria eletrônica macia',
    bpm: [68, 86], weight: 2, swing: [0.5, 0.5], keys: [1, 2, 4, 6, 9, 11],
    leads: [['tenor', 3], ['synth', 3]], comps: [['rhodes', 1]], basses: [['synth', 3], ['upright', 1]],
    bassStyle: { head: 'pulse', solo: 'pulse' }, drums: 'machine',
    headA: ['dorian', 'phrygian', 'andalusian'], headB: ['lydian', 'fourth', 'descent'],
    colours: { vibes: 0.2, strings: 0.25, pad: 1, answer: 0.15 },
    ambience: { rain: [0.3, 0.7], vinyl: [0, 0.15], city: [0.3, 0.7], siren: 0.4, thunder: 0.15, car: 0.5 },
    space: { room: 0.93, damp: 0.35, echo: 0.75, wow: 1 }, laidBack: 0.02, density: 0.45,
    soloists: [['lead', 3], ['keys', 1]],
  },
  velvet: {
    label: 'lounge da madrugada: vibrafone ou sax, piano, walking bass, ride e estalos de dedo, swing leve',
    bpm: [78, 92], weight: 2, swing: [0.6, 0.65], keys: [0, 3, 5, 7, 8, 10],
    leads: [['vibes', 4], ['tenor', 1], ['trumpet', 1]], comps: [['piano', 3], ['rhodes', 2]], basses: [['upright', 1]],
    bassStyle: { head: 'walk', solo: 'walk' }, drums: 'ride',
    headA: ['twofive', 'cliche', 'andalusian'], headB: ['cycle', 'fourth', 'lydian'],
    colours: { vibes: 0, strings: 0.15, pad: 0.1, answer: 0.4 },
    ambience: { rain: [0, 0.4], vinyl: [0.3, 0.6], city: [0.1, 0.4], siren: 0.15, thunder: 0.05, car: 0.3 },
    space: { room: 0.8, damp: 0.5, echo: 0.75, wow: 0.2 }, laidBack: 0.018, density: 0.65,
    soloists: [['lead', 2], ['keys', 2]],
  },
};

export const MOOD_IDS = Object.keys(MOODS) as MoodId[];

/** A weighted draw from [value, weight] pairs. */
export function weighted<T>(rng: () => number, list: readonly (readonly [T, number])[]): T {
  const total = list.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * total;
  for (const [value, weight] of list) if ((roll -= weight) < 0) return value;
  return list[list.length - 1][0];
}

/** The mood of a tune, by weight. */
export const pickMood = (rng: () => number): MoodId => weighted(rng, MOOD_IDS.map(id => [id, MOODS[id].weight] as const));

const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const MINOR_KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
/** Keys spelled with sharps (their chords too). */
const SHARP_KEYS = new Set([1, 4, 6, 8, 11]);

/** "D minor" style name of a key. */
export const keyName = (tonic: number) => `${MINOR_KEYS[((tonic % 12) + 12) % 12]} menor`;

/** Note name of a pitch class in a key's spelling. */
export const noteName = (pc: number, tonic: number) => (SHARP_KEYS.has(((tonic % 12) + 12) % 12) ? SHARP : FLAT)[((pc % 12) + 12) % 12];
