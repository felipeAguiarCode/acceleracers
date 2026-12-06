/**
 * Styles of the eurobeat generator (R288), after the Super Eurobeat records heard in Initial D: tempo range, keys,
 * the chord progressions of each part of the song, the riff's sound and how busy the drums, bass and melodies are.
 *
 * Chords are degrees of the natural minor scale of the song's key (0 i, 2 III, 3 iv, 4 v, 5 VI, 6 VII; 7 = the major
 * V of harmonic minor). A major-key song ("uplift") is written in its relative minor with its home on III, so
 * IV–V–iii–vi (the "royal road" of J-pop and eurobeat choruses) is [5, 6, 4, 0].
 */
import type { Chord } from './eurobeat.ts';

export type StyleId = 'classic' | 'millennium' | 'hyper' | 'uplift' | 'select';
/** `funk` (R347, the select style only): syncopated 16ths popping between the root, its octave and its fifth. */
export type BassPattern = 'octave' | 'push' | 'gallop' | 'offbeat' | 'funk';
export type ArpPattern = 'up' | 'updown' | 'broken' | 'octaves';

export interface StyleSpec {
  id: StyleId;
  label: string;
  /** Tempo range (BPM, inclusive) and the share of songs of this style in a mixed batch. */
  bpm: readonly [number, number];
  weight: number;
  /** Melodic home: 0 = the minor tonic, 2 = the relative major (III). */
  home: 0 | 2;
  progressions: {
    riff: readonly Chord[][];
    verse: readonly Chord[][];
    pre: readonly Chord[][];
    /** Four or eight bars; four-bar ones are played twice with a cadence at the end. */
    chorus: readonly Chord[][];
    bridge: readonly Chord[][];
  };
  /** Sound of the riff hook: the classic brass-and-pluck unison, a supersaw, or a hollow square lead. */
  riffSounds: readonly ('brass' | 'saw' | 'square')[];
  bass: readonly BassPattern[];
  arps: readonly ArpPattern[];
  /** 0..1: how many 16ths the melodies use, how often notes are pushed off the beat. */
  density: number;
  syncopation: number;
  /** Chances of the optional colours: orchestra hits, harp glissandi, bells, house piano, tambourine, a guitar-like
   *  synth solo instead of the breakdown. */
  extras: { orch: number; harp: number; bells: number; piano: number; tamb: number; solo: number };
  /** Semitones the last chorus goes up (one of these). */
  modulation: readonly number[];
  /** R347 (select): chords voiced with their diatonic seventh (maj7, m7, the dominant 7th on V and on the major V). */
  sevenths?: boolean;
  /** R347 (select): the house piano comps through the riff, B-melo, chorus and outro too, in syncopated 16ths. */
  comp?: boolean;
}

export const STYLES: Record<StyleId, StyleSpec> = {
  // The 1990s records: a bit slower, brass and harp, square riffs, orchestra hits, house piano in the verses.
  classic: {
    id: 'classic', label: 'Super Eurobeat anos 90: metais, harpa, riff quadrado, orchestra hit, piano house', bpm: [146, 154], weight: 2, home: 0,
    progressions: {
      riff: [[0, 5, 6, 0], [0, 6, 5, 6], [0, 0, 5, 6], [0, 5, 3, 7]],
      verse: [[0, 6, 5, 6], [0, 5, 6, 0], [0, 3, 6, 2], [0, 6, 5, 7]],
      pre: [[3, 4, 5, 6], [5, 6, 5, 7], [3, 6, 2, 7], [5, 3, 6, 7]],
      chorus: [[5, 6, 0, 0], [5, 6, 4, 0], [0, 5, 6, 0], [5, 6, 0, 0, 5, 6, 7, 7], [3, 6, 2, 5, 3, 6, 7, 0]],
      bridge: [[5, 6, 5, 6], [3, 4, 5, 6], [5, 3, 6, 7]],
    },
    riffSounds: ['brass', 'brass', 'square'], bass: ['octave', 'octave', 'push', 'offbeat'], arps: ['up', 'updown', 'broken'],
    density: 0.45, syncopation: 0.35,
    extras: { orch: 0.85, harp: 0.7, bells: 0.4, piano: 0.75, tamb: 0.5, solo: 0.2 },
    modulation: [1, 2, 2],
  },
  // The peak of the anime's records (around 2000): 154–160 BPM, supersaw riffs, dense arpeggios, the big VI–VII–i.
  millennium: {
    id: 'millennium', label: 'Super Eurobeat anos 2000 (a era de Initial D): supersaw, arpejos densos, VI–VII–i', bpm: [154, 160], weight: 4, home: 0,
    progressions: {
      riff: [[0, 5, 6, 0], [0, 6, 5, 6], [5, 6, 0, 0], [0, 5, 6, 7], [0, 3, 6, 5]],
      verse: [[0, 6, 5, 6], [0, 5, 6, 0], [0, 3, 6, 2], [0, 5, 3, 6], [0, 6, 5, 4]],
      pre: [[3, 4, 5, 6], [5, 6, 5, 7], [3, 6, 2, 7], [3, 5, 6, 7], [5, 6, 3, 7]],
      chorus: [[5, 6, 0, 0], [5, 6, 4, 0], [0, 6, 5, 6], [3, 6, 2, 5], [5, 6, 4, 0, 5, 6, 7, 7], [5, 6, 0, 3, 5, 6, 7, 0]],
      bridge: [[5, 6, 4, 0], [3, 4, 5, 6], [5, 6, 5, 7]],
    },
    riffSounds: ['saw', 'brass', 'saw'], bass: ['octave', 'push', 'gallop', 'octave'], arps: ['up', 'updown', 'broken', 'octaves'],
    density: 0.6, syncopation: 0.5,
    extras: { orch: 0.6, harp: 0.4, bells: 0.5, piano: 0.55, tamb: 0.65, solo: 0.35 },
    modulation: [1, 2],
  },
  // The later, faster records: 160–168 BPM, galloping bass, busy 16th melodies.
  hyper: {
    id: 'hyper', label: 'Hyper eurobeat: 160–168 BPM, baixo galopando, melodias de semicolcheias', bpm: [160, 168], weight: 2, home: 0,
    progressions: {
      riff: [[0, 5, 6, 0], [0, 6, 5, 6], [0, 0, 6, 5], [5, 6, 0, 0]],
      verse: [[0, 6, 5, 6], [0, 5, 6, 0], [0, 3, 6, 5]],
      pre: [[3, 4, 5, 6], [5, 6, 5, 7], [3, 5, 6, 7]],
      chorus: [[5, 6, 0, 0], [5, 6, 4, 0], [0, 5, 6, 0], [5, 6, 4, 0, 5, 6, 7, 7]],
      bridge: [[5, 6, 5, 6], [3, 4, 5, 6]],
    },
    riffSounds: ['saw', 'saw', 'square'], bass: ['gallop', 'octave', 'push'], arps: ['octaves', 'up', 'broken'],
    density: 0.75, syncopation: 0.55,
    extras: { orch: 0.5, harp: 0.25, bells: 0.4, piano: 0.4, tamb: 0.75, solo: 0.45 },
    modulation: [1, 2],
  },
  // Major-key, bright J-Euro: the royal road and I–V–vi–IV, home on the relative major.
  uplift: {
    id: 'uplift', label: 'Eurobeat em tom maior (J-Euro): royal road IV–V–iii–vi, refrão luminoso', bpm: [152, 160], weight: 2, home: 2,
    progressions: {
      riff: [[2, 5, 6, 2], [5, 6, 2, 0], [2, 6, 0, 5]],
      verse: [[2, 0, 5, 6], [2, 6, 0, 4], [0, 5, 2, 6], [2, 4, 5, 6]],
      pre: [[3, 6, 2, 5], [5, 6, 4, 0], [3, 4, 5, 6]],
      chorus: [[5, 6, 4, 0], [2, 6, 0, 5], [5, 6, 2, 2], [5, 6, 4, 0, 5, 6, 2, 2], [5, 6, 4, 0, 3, 6, 2, 2]],
      bridge: [[5, 6, 4, 0], [3, 6, 2, 5]],
    },
    riffSounds: ['saw', 'brass'], bass: ['octave', 'push', 'offbeat'], arps: ['up', 'updown', 'octaves'],
    density: 0.55, syncopation: 0.45,
    extras: { orch: 0.5, harp: 0.55, bells: 0.65, piano: 0.6, tamb: 0.6, solo: 0.25 },
    modulation: [1, 2],
  },
  // R347: the menus' song. A character-select feel (jazz-funk piano, brass hits, a sing-along hook, bouncy and bright)
  // as eurobeat: major key, seventh chords, ii–V–I and I–vi–ii–V turnarounds, IV–V–III7–vi, the house piano
  // comping all through, a funk bass. Weight 0: never drawn in a mixed batch, only forced (--style=select).
  select: {
    id: 'select', label: 'Eurobeat de tela de seleção (R347): jazz-funk em tom maior, acordes com sétima, piano o tempo todo, metais, baixo funk', bpm: [150, 156], weight: 0, home: 2,
    progressions: {
      riff: [[2, 0, 3, 6], [5, 6, 7, 0], [2, 5, 3, 6]],
      verse: [[2, 0, 3, 6], [5, 4, 3, 2], [2, 4, 5, 6], [3, 6, 2, 0]],
      pre: [[3, 4, 5, 6], [5, 6, 7, 0], [3, 6, 5, 6]],
      chorus: [[5, 6, 7, 0], [5, 6, 4, 0], [2, 0, 3, 6], [5, 6, 7, 0, 5, 6, 2, 2], [3, 6, 2, 0, 5, 6, 2, 2]],
      bridge: [[5, 6, 7, 0], [3, 6, 2, 0]],
    },
    riffSounds: ['brass', 'brass', 'square'], bass: ['funk', 'funk', 'offbeat'], arps: ['broken', 'updown'],
    density: 0.6, syncopation: 0.7,
    extras: { orch: 0.5, harp: 0.3, bells: 0.6, piano: 1, tamb: 0.85, solo: 0.6 },
    modulation: [1, 2],
    sevenths: true,
    comp: true,
  },
};

/** Every style, the select one (R347) included: what `--style=` accepts. */
export const ALL_STYLE_IDS = Object.keys(STYLES) as StyleId[];
/** The styles a mixed batch draws from (weight above 0): the radio's four. */
export const STYLE_IDS = ALL_STYLE_IDS.filter(id => STYLES[id].weight > 0);

/** A style drawn by weight (most songs land in the anime's 154–160 BPM). */
export function pickStyle(rng: () => number): StyleId {
  const total = STYLE_IDS.reduce((sum, id) => sum + STYLES[id].weight, 0);
  let roll = rng() * total;
  return STYLE_IDS.find(id => (roll -= STYLES[id].weight) < 0) ?? 'millennium';
}

/** Key names for the catalogue, spelled as usual (the minor tonic; uplift songs are named by their relative major). */
const MINOR_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const MAJOR_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function keyName(tonic: number, home: 0 | 2, transpose = 0): string {
  const minor = (tonic + transpose) % 12;
  return home === 2 ? `${MAJOR_NAMES[(minor + 3) % 12]} maior` : `${MINOR_NAMES[minor]} menor`;
}
