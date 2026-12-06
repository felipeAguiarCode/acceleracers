/**
 * Harmony of the neo-noir jazz generator (R290): extended minor-key chords (m9, m11, the minor-major "noir chord",
 * m6/9, half-diminished, altered and flat-nine dominants, maj7♯11 on the flat sixth and second), their chord scales,
 * the progressions of the head and the bridge, and rootless voicings that move as little as possible from one chord
 * to the next. Chord roots are semitones above the key's minor tonic.
 */
import { noteName } from './moods.ts';

export type Quality = 'm9' | 'm11' | 'mMaj9' | 'm69' | 'hd7' | '7b9' | '7alt' | '7sus4b9' | 'maj7s11' | 'maj9' | 'dim7' | '13';
export interface Chord { root: number; quality: Quality }

export interface QualityInfo {
  symbol: string;
  /** Chord tones above the root, the colour tones (9, 11, 13, alterations) included: what a long melody note may land on. */
  tones: readonly number[];
  /** The chord scale: passing notes of the melody, the walking bass and the solos. */
  scale: readonly number[];
  /** Rootless voicing, most important first: the guide tones (3rd and 7th), then the colours. */
  voicing: readonly number[];
  dominant: boolean;
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MELODIC = [0, 2, 3, 5, 7, 9, 11];
const LOCRIAN = [0, 1, 3, 5, 6, 8, 10];
const PHRYGIAN_DOMINANT = [0, 1, 4, 5, 7, 8, 10];
const ALTERED = [0, 1, 3, 4, 6, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const IONIAN = [0, 2, 4, 5, 7, 9, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const DIMINISHED = [0, 2, 3, 5, 6, 8, 9, 11];

export const QUALITIES: Record<Quality, QualityInfo> = {
  m9: { symbol: 'm9', tones: [0, 3, 7, 10, 14], scale: DORIAN, voicing: [3, 10, 14, 7, 17], dominant: false },
  m11: { symbol: 'm11', tones: [0, 3, 7, 10, 14, 17], scale: DORIAN, voicing: [3, 10, 14, 17, 7], dominant: false },
  mMaj9: { symbol: 'm(maj9)', tones: [0, 3, 7, 11, 14], scale: MELODIC, voicing: [3, 11, 14, 7, 0], dominant: false },
  m69: { symbol: 'm6/9', tones: [0, 3, 7, 9, 14], scale: DORIAN, voicing: [3, 9, 14, 7, 0], dominant: false },
  hd7: { symbol: 'm7♭5', tones: [0, 3, 6, 10, 17], scale: LOCRIAN, voicing: [3, 10, 6, 17, 0], dominant: false },
  '7b9': { symbol: '7♭9', tones: [0, 4, 7, 10, 13, 20], scale: PHRYGIAN_DOMINANT, voicing: [4, 10, 13, 20, 7], dominant: true },
  '7alt': { symbol: '7alt', tones: [0, 4, 10, 13, 15, 20], scale: ALTERED, voicing: [4, 10, 15, 20, 13], dominant: true },
  '7sus4b9': { symbol: '7sus4♭9', tones: [0, 5, 7, 10, 13], scale: PHRYGIAN, voicing: [5, 10, 13, 7, 0], dominant: true },
  maj7s11: { symbol: 'maj7♯11', tones: [0, 4, 7, 11, 14, 18], scale: LYDIAN, voicing: [4, 11, 14, 18, 7], dominant: false },
  maj9: { symbol: 'maj9', tones: [0, 4, 7, 11, 14], scale: IONIAN, voicing: [4, 11, 14, 7, 0], dominant: false },
  dim7: { symbol: '°7', tones: [0, 3, 6, 9], scale: DIMINISHED, voicing: [3, 9, 0, 6, 14], dominant: false },
  '13': { symbol: '13', tones: [0, 4, 10, 14, 21], scale: MIXOLYDIAN, voicing: [4, 10, 14, 21, 7], dominant: true },
};

const c = (root: number, quality: Quality): Chord => ({ root, quality });

/**
 * The A section's first seven bars (the eighth is the ending: a turnaround back to the top, or home on the tonic).
 * One chord a bar, or two (two beats each).
 */
export const HEAD_A: Record<string, readonly (readonly Chord[])[]> = {
  /** Line cliché: an inner voice falls a semitone a bar over the tonic (i, i maj7, i7, i6). */
  cliche: [[c(0, 'm9')], [c(0, 'mMaj9')], [c(0, 'm11')], [c(0, 'm69')], [c(5, 'm9')], [c(8, 'maj7s11')], [c(2, 'hd7'), c(7, '7b9')]],
  /** Minor ii–V–i, then the subdominant and the relative major side. */
  twofive: [[c(2, 'hd7')], [c(7, '7b9')], [c(0, 'm9')], [c(0, 'm69')], [c(5, 'm9')], [c(10, '13')], [c(3, 'maj9'), c(8, 'maj7s11')]],
  /** The tonic rocking to the flat second (the Phrygian shadow). */
  phrygian: [[c(0, 'm11')], [c(1, 'maj7s11')], [c(0, 'm11')], [c(1, 'maj7s11')], [c(8, 'maj7s11')], [c(5, 'm9')], [c(7, '7sus4b9'), c(7, '7alt')]],
  /** i – ♭VII – ♭VI – V, twice. */
  andalusian: [[c(0, 'm9')], [c(10, '13')], [c(8, 'maj7s11')], [c(7, '7b9')], [c(0, 'm9')], [c(10, '13')], [c(8, 'maj7s11'), c(7, '7alt')]],
  /** i – iv rocking, the noir chord, the flat sixth. */
  plagal: [[c(0, 'm9')], [c(5, 'm9')], [c(0, 'mMaj9')], [c(5, 'm9')], [c(3, 'maj9'), c(8, 'maj7s11')], [c(8, 'maj7s11')], [c(2, 'hd7'), c(7, '7b9')]],
  /** A Dorian vamp: i m11 and the major IV, slow (the synth moods). */
  dorian: [[c(0, 'm11')], [c(0, 'm11')], [c(5, '13')], [c(5, '13')], [c(0, 'm11')], [c(3, 'maj9')], [c(8, 'maj7s11'), c(7, '7sus4b9')]],
};

/** The bridge: eight bars away from the tonic, ending on the dominant. */
export const HEAD_B: Record<string, readonly (readonly Chord[])[]> = {
  /** Floating on the flat sixth and the flat second. */
  lydian: [[c(8, 'maj7s11')], [c(8, 'maj7s11')], [c(5, 'm9')], [c(5, 'm9')], [c(3, 'maj9')], [c(1, 'maj7s11')], [c(2, 'hd7')], [c(7, '7alt')]],
  /** The minor cycle of fourths: iv – ♭VII – ♭III – ♭VI – iiø – V – i. */
  cycle: [[c(5, 'm9')], [c(10, '13')], [c(3, 'maj9')], [c(8, 'maj7s11')], [c(2, 'hd7')], [c(7, '7b9')], [c(0, 'mMaj9')], [c(7, '7alt')]],
  /** On the subdominant, back through the tonic. */
  fourth: [[c(5, 'm11')], [c(5, 'm11')], [c(0, 'm9')], [c(0, 'm9')], [c(8, 'maj7s11')], [c(10, '13')], [c(2, 'hd7')], [c(7, '7b9')]],
  /** A chromatic bass descent under the tonic: i – vii° – ♭VII – viø – ♭VI. */
  descent: [[c(0, 'm9')], [c(11, 'dim7')], [c(10, '13')], [c(9, 'hd7')], [c(8, 'maj7s11')], [c(8, 'maj7s11')], [c(2, 'hd7')], [c(7, '7alt')]],
};

/** The A section's eighth bar: back to the top, or home. */
export const TURN: readonly Chord[] = [c(2, 'hd7'), c(7, '7alt')];
export const PHRYGIAN_TURN: readonly Chord[] = [c(1, 'maj7s11'), c(7, '7alt')];
export const homeBar = (noir: boolean): readonly Chord[] => [c(0, noir ? 'mMaj9' : 'm9')];

/** Four bars before the head: the tonic and its noir chord, then the dominant. */
export const INTRO: Record<'plain' | 'phrygian', readonly (readonly Chord[])[]> = {
  plain: [[c(0, 'm9')], [c(0, 'mMaj9')], [c(8, 'maj7s11')], [c(7, '7alt')]],
  phrygian: [[c(0, 'm11')], [c(1, 'maj7s11')], [c(0, 'm11')], [c(7, '7sus4b9')]],
};
/** Four bars after the last head: a turnaround that leads back to the loop (the first head). */
export const TAG: readonly (readonly Chord[])[] = [[c(0, 'm9')], [c(8, 'maj7s11')], [c(2, 'hd7')], [c(7, '7alt')]];

const mod12 = (value: number) => ((value % 12) + 12) % 12;

/** Pitch classes of a chord's tones (colours included). */
export const chordPcs = (chord: Chord, tonic: number) => QUALITIES[chord.quality].tones.map(tone => mod12(tonic + chord.root + tone));
/** Pitch classes of a chord's scale. */
export const scalePcs = (chord: Chord, tonic: number) => QUALITIES[chord.quality].scale.map(tone => mod12(tonic + chord.root + tone));
/** Pitch class of a chord's root. */
export const rootPc = (chord: Chord, tonic: number) => mod12(tonic + chord.root);
/** "Dm9", "B♭maj7♯11"… */
export const chordName = (chord: Chord, tonic: number) => `${noteName(tonic + chord.root, tonic)}${QUALITIES[chord.quality].symbol}`;

/** The nearest note to `near` (above and below; ties go `prefer`, +1 up) whose pitch class is in `pcs`. */
export function nearestIn(near: number, pcs: readonly number[], prefer = 1): number {
  for (let distance = 0; distance < 12; distance++) {
    const first = near + distance * prefer, second = near - distance * prefer;
    if (pcs.includes(mod12(first))) return first;
    if (pcs.includes(mod12(second))) return second;
  }
  return near;
}

/** Moves `steps` notes along a scale from `from` (which snaps onto the scale first). */
export function scaleStep(from: number, steps: number, pcs: readonly number[]): number {
  let note = nearestIn(from, pcs);
  const direction = Math.sign(steps);
  for (let count = 0; count < Math.abs(steps); count++) {
    do note += direction; while (!pcs.includes(mod12(note)));
  }
  return note;
}

export interface VoicingRange { low: number; high: number; size: number; center: number }

/**
 * A rootless voicing of `size` notes between `low` and `high`: close and drop-2 shapes of every inversion, the one
 * that moves least from `previous` (or sits nearest `center`), without mud (seconds low down).
 */
export function voiceChord(chord: Chord, tonic: number, previous: readonly number[] | null, range: VoicingRange): number[] {
  const info = QUALITIES[chord.quality];
  const root = mod12(tonic + chord.root);
  const pcs = [...new Set(info.voicing.slice(0, range.size).map(tone => mod12(root + tone)))].sort((a, b) => mod12(a - root) - mod12(b - root));
  const candidates: number[][] = [];
  for (let rotation = 0; rotation < pcs.length; rotation++) {
    const order = [...pcs.slice(rotation), ...pcs.slice(0, rotation)];
    for (let octave = 0; octave < 2; octave++) {
      let note = range.low + mod12(order[0] - range.low) + octave * 12;
      const close = [note];
      for (let i = 1; i < order.length; i++) {
        note += mod12(order[i] - note) || 12;
        close.push(note);
      }
      candidates.push(close);
      if (close.length >= 4) {
        // Drop 2: the second voice from the top an octave down.
        const drop = [...close];
        drop[drop.length - 2] -= 12;
        candidates.push(drop.sort((a, b) => a - b));
      }
    }
  }
  let best: number[] = candidates[0], bestCost = Infinity;
  for (const voicing of candidates) {
    if (voicing[0] < range.low || voicing[voicing.length - 1] > range.high) continue;
    const mean = voicing.reduce((sum, note) => sum + note, 0) / voicing.length;
    let cost = Math.abs(mean - range.center) * (previous ? 0.35 : 1);
    if (previous) {
      const before = [...previous].sort((a, b) => a - b);
      for (let i = 0; i < voicing.length; i++) cost += Math.abs(voicing[i] - before[Math.min(i, before.length - 1)]);
    }
    for (let i = 1; i < voicing.length; i++) {
      const gap = voicing[i] - voicing[i - 1];
      if (voicing[i - 1] < 52 && gap < 3) cost += 8;
      else if (voicing[i - 1] < 60 && gap === 1) cost += 3;
    }
    if (cost < bestCost) { bestCost = cost; best = voicing; }
  }
  return best;
}
