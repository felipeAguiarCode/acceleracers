/**
 * Procedural eurobeat (R165): original songs composed from a seed and synthesized sample by sample into stereo
 * Float32 buffers. No samples and no third-party melodies; every part is generated here:
 * - drums: four-on-the-floor kick, claps on 2 and 4, open hats on the off-beats, 16th closed hats, snare rolls
 *   into the drops, crashes on the section starts and a noise riser;
 * - the octave-jumping 8th-note bass, supersaw chord stabs and pads, a 16th arpeggio;
 * - a plucked synth riff (a one-bar motif carried over the chords) and a brass-like supersaw lead whose melody is
 *   built from a seeded motif that follows the chords (statement, sequence, repeat, cadence), with a dotted-8th
 *   ping-pong echo; everything but the drums ducks a little under each kick.
 * Structure (48 bars): intro 4 · riff 8 · verse 8 · pre-chorus 8 · chorus 16 · riff 4; the loop restarts at the riff.
 * Pure module (no DOM, no AudioContext). A development tool since R286: the game only plays the MP3s that
 * render-music.mjs (`npm run music`) makes from it; tests/eurobeat.test.ts checks it against those files.
 */

/** Natural-minor degree of a chord root (0 = i, 2 = III, 3 = iv, 4 = v, 5 = VI, 6 = VII); 7 = the major V. */
export type Chord = number;

export interface EurobeatTrack {
  id: string;
  title: string;
  /** Katakana reading, shown under the title. */
  jp: string;
  bpm: number;
  /** MIDI note of the minor key's tonic in the bass octave. */
  tonic: number;
  seed: number;
  /** One chord per bar, repeated over the section. */
  riff: Chord[];
  verse: Chord[];
  pre: Chord[];
  /** Eight bars, played twice. */
  chorus: Chord[];
  /** 16th steps of the chord stabs in each bar. */
  stab: number[];
  /** Index of the chorus rhythm (RHYTHMS) and of the riff shape (RIFF_SHAPES). */
  rhythm: number;
  riffShape: number;
}

/** Four original songs; the names are invented. */
export const EUROBEAT_TRACKS: readonly EurobeatTrack[] = [
  { id: 'neon-apex', title: 'NEON APEX', jp: 'ネオン・エイペックス', bpm: 156, tonic: 45, seed: 0x5eed0101,
    riff: [0, 5, 6, 0], verse: [0, 6, 5, 6], pre: [3, 4, 5, 7], chorus: [5, 6, 0, 0, 5, 6, 7, 0], stab: [2, 6, 10, 14], rhythm: 0, riffShape: 0 },
  { id: 'counter-steer', title: 'COUNTER STEER', jp: 'カウンター・ステア', bpm: 158, tonic: 38, seed: 0x5eed0202,
    riff: [0, 6, 5, 6], verse: [0, 3, 6, 2], pre: [5, 3, 6, 7], chorus: [3, 6, 2, 5, 3, 6, 7, 7], stab: [0, 3, 6, 10, 12], rhythm: 1, riffShape: 1 },
  { id: 'coastline-rush', title: 'COASTLINE RUSH', jp: 'コーストライン・ラッシュ', bpm: 154, tonic: 42, seed: 0x5eed0303,
    riff: [0, 2, 6, 3], verse: [5, 6, 0, 0], pre: [3, 6, 2, 7], chorus: [5, 6, 4, 0, 3, 6, 7, 0], stab: [2, 5, 8, 11, 14], rhythm: 2, riffShape: 2 },
  { id: 'midnight-redline', title: 'MIDNIGHT REDLINE', jp: 'ミッドナイト・レッドライン', bpm: 160, tonic: 40, seed: 0x5eed0404,
    riff: [0, 5, 3, 7], verse: [0, 5, 6, 0], pre: [3, 5, 6, 7], chorus: [5, 6, 0, 3, 5, 6, 7, 0], stab: [2, 6, 10, 13, 14], rhythm: 3, riffShape: 0 },
];

export type SectionName = 'intro' | 'riff' | 'verse' | 'pre' | 'chorus' | 'outro';
export const SECTIONS: readonly { name: SectionName; bars: number }[] = [
  { name: 'intro', bars: 4 }, { name: 'riff', bars: 8 }, { name: 'verse', bars: 8 },
  { name: 'pre', bars: 8 }, { name: 'chorus', bars: 16 }, { name: 'outro', bars: 4 },
];
/** The loop goes back to the first riff bar (after the intro). */
export const LOOP_BAR = 4;

export type Part = 'kick' | 'clap' | 'snare' | 'hat' | 'ohat' | 'crash' | 'riser'
  | 'bass' | 'stab' | 'pad' | 'arp' | 'riff' | 'lead' | 'soft';

/** One note or drum hit: seconds from the song start, MIDI note (drums: 0), velocity 0..1, pan −1..1. */
export interface SongEvent { part: Part; start: number; dur: number; note: number; vel: number; pan: number }

export interface Song {
  track: EurobeatTrack;
  bars: number;
  barSeconds: number;
  duration: number;
  /** Where the loop restarts (seconds). */
  loopStart: number;
  /** Chord of every bar. */
  chords: Chord[];
  events: SongEvent[];
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const mod = (value: number, n: number) => ((value % n) + n) % n;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semitones above the tonic of a scale degree; over the major V the 7th degree is raised (harmonic minor). */
export function degreeSemitones(degree: number, chord: Chord): number {
  const m = mod(degree, 7);
  return MINOR[m] + 12 * Math.floor(degree / 7) + (chord === 7 && m === 6 ? 1 : 0);
}

/** Degrees (mod 7) of the chord's triad. */
function chordDegrees(chord: Chord): number[] {
  return chord === 7 ? [4, 6, 1] : [chord, (chord + 2) % 7, (chord + 4) % 7];
}

/** The triad in semitones above the tonic (root position, root in 0..11). */
export function chordSemitones(chord: Chord): number[] {
  if (chord === 7) return [7, 11, 14];
  return [0, 2, 4].map(offset => degreeSemitones(chord + offset, chord));
}

/** The nearest degree to `degree` that is a tone of the chord. */
function snapToChord(degree: number, chord: Chord): number {
  const tones = chordDegrees(chord);
  for (const offset of [0, -1, 1, -2, 2, -3, 3]) if (tones.includes(mod(degree + offset, 7))) return degree + offset;
  return degree;
}

/** Bass root: the chord root, kept within a fifth below to a tritone above the tonic. */
function bassRoot(track: EurobeatTrack, chord: Chord): number {
  const semis = chordSemitones(chord)[0];
  return track.tonic + (semis > 6 ? semis - 12 : semis);
}

/** Close voicing around `center`: each chord tone in the octave nearest to it. */
function voicing(track: EurobeatTrack, chord: Chord, center: number): number[] {
  return chordSemitones(chord).map(semis => {
    const note = track.tonic + 12 + semis;
    return note + 12 * Math.round((center - note) / 12);
  }).sort((a, b) => a - b);
}

/** Two-bar lead rhythms: [start, length] in 16th steps. */
export const RHYTHMS: readonly (readonly [number, number])[][] = [
  [[0, 2], [2, 2], [4, 3], [7, 3], [10, 2], [12, 4], [16, 2], [18, 2], [20, 3], [23, 3], [26, 6]],
  [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4], [16, 3], [19, 3], [22, 2], [24, 8]],
  [[2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2], [16, 2], [18, 2], [20, 4], [24, 2], [26, 6]],
  [[0, 4], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2], [16, 4], [20, 2], [22, 2], [24, 8]],
];
/** One-bar riff shapes: H = motif note, L = low chord root, . = hold. */
export const RIFF_SHAPES = ['HHLHHLHLHHLHHLHH', 'H.HLH.HLH.HLHHLH', 'HLHLHHLHHLHLHHLH'];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3];

type Shape = 'arch' | 'fall' | 'cadence';

/** A melodic contour in scale degrees: a guided random walk (arch, fall, or landing on the tonic). */
function contour(rng: () => number, count: number, shape: Shape, start: number): number[] {
  const out = [start];
  let degree = start;
  for (let index = 1; index < count; index++) {
    const progress = index / (count - 1);
    const target = shape === 'arch' ? start + 4 * Math.sin(Math.PI * progress)
      : shape === 'fall' ? start + 3 - 5 * progress
        : start + 3 * Math.sin(Math.PI * progress * 0.8) - 2 * progress;
    let step = clamp(Math.round(target - degree + (rng() - 0.5) * 2.2), -2, 2);
    if (step === 0 && rng() < 0.55) step = rng() < 0.5 ? -1 : 1;
    degree += step;
    out.push(degree);
  }
  if (shape === 'cadence') out[count - 1] = 7 * Math.round(degree / 7);
  return out;
}

/** Composes the whole song: the chord of each bar and every note and drum hit. */
export function composeTrack(track: EurobeatTrack): Song {
  const rng = mulberry32(track.seed);
  const beat = 60 / track.bpm;
  const step = beat / 4;
  const barSeconds = beat * 4;
  const events: SongEvent[] = [];
  const add = (part: Part, startStep: number, lengthSteps: number, note: number, vel: number, pan = 0) => {
    events.push({ part, start: startStep * step, dur: lengthSteps * step, note, vel: clamp(vel, 0, 1), pan });
  };
  const progression = (name: SectionName): Chord[] => name === 'verse' ? track.verse : name === 'pre' ? track.pre
    : name === 'chorus' ? track.chorus : track.riff;
  const chords: Chord[] = [];
  const sectionOf: { name: SectionName; index: number; bars: number }[] = [];
  for (const section of SECTIONS) {
    const list = progression(section.name);
    for (let index = 0; index < section.bars; index++) {
      chords.push(list[index % list.length]);
      sectionOf.push({ name: section.name, index, bars: section.bars });
    }
  }
  const bars = chords.length;
  const chordAt = (absoluteStep: number) => chords[clamp(Math.floor(absoluteStep / 16), 0, bars - 1)];

  // The riff motif (degrees above the chord root) and the lead's material, drawn once per song.
  const motif: number[] = [];
  let walk = 4;
  for (let index = 0; index < 8; index++) {
    motif.push(walk);
    walk = clamp(walk + [-2, -1, 1, 2, -1, 1][Math.floor(rng() * 6)], 0, 8);
  }
  const chorusRhythm = RHYTHMS[track.rhythm % RHYTHMS.length];
  const answerRhythm = RHYTHMS[(track.rhythm + 2) % RHYTHMS.length];
  const verseSource = RHYTHMS[(track.rhythm + 1) % RHYTHMS.length];
  const verseRhythm: [number, number][] = [];
  for (let index = 0; index < verseSource.length; index += 2) {
    const next = verseSource[index + 1];
    verseRhythm.push([verseSource[index][0], next ? next[0] + next[1] - verseSource[index][0] : verseSource[index][1]]);
  }
  const statement = contour(rng, chorusRhythm.length, 'arch', rng() < 0.5 ? 2 : 4);
  const answer = contour(rng, answerRhythm.length, 'cadence', 4);
  const sequenceShift = [1, -1, 2][Math.floor(rng() * 3)];
  const verseA = contour(rng, verseRhythm.length, 'arch', 0);
  const verseB = contour(rng, verseRhythm.length, 'fall', 2);
  const leadBase = track.tonic + 24;

  const phrase = (part: Part, startStep: number, rhythm: readonly (readonly [number, number])[], degrees: number[], shift: number, vel: number) => {
    rhythm.forEach(([at, length], index) => {
      const absolute = startStep + at;
      const chord = chordAt(absolute);
      let degree = degrees[index] + shift;
      if (at % 4 === 0 || length >= 4 || index === rhythm.length - 1) degree = snapToChord(degree, chord);
      const accent = at % 4 === 0 ? 1 : 0.86;
      add(part, absolute, length * 0.94, leadBase + degreeSemitones(degree, chord), vel * accent);
    });
  };

  let center = track.tonic + 22;
  for (let bar = 0; bar < bars; bar++) {
    const { name, index, bars: sectionBars } = sectionOf[bar];
    const chord = chords[bar];
    const nextChord = chords[(bar + 1) % bars];
    const base = bar * 16;
    const last = index === sectionBars - 1;
    const full = name === 'riff' || name === 'chorus' || name === 'outro' || name === 'pre';

    // ---- drums ----
    for (let beatIndex = 0; beatIndex < 4; beatIndex++) {
      const at = base + beatIndex * 4;
      const breakBeat = (name === 'intro' && last && beatIndex === 3) || (name === 'pre' && last && beatIndex >= 2);
      if (!breakBeat) add('kick', at, 1, 0, 1);
      if ((beatIndex === 1 || beatIndex === 3) && !(name === 'intro' && index < 1) && !(name === 'pre' && last && beatIndex === 3)) add('clap', at, 1, 0, name === 'verse' ? 0.85 : 1);
      if (!(name === 'intro' && index < 2) && !breakBeat) add('ohat', at + 2, 1, 0, name === 'verse' ? 0.6 : 0.85, 0.15);
    }
    for (let s = 0; s < 16; s += full ? 1 : 2) {
      if (name === 'pre' && last && s >= 8) break;
      add('hat', base + s, 0.5, 0, s % 4 === 0 ? 0.55 : s % 2 === 0 ? 0.36 : 0.24, -0.2);
    }
    if (index === 0 && name !== 'intro' && name !== 'pre') add('crash', base, 16, 0, 0.9);
    if (name === 'chorus' && index === 8) add('crash', base, 16, 0, 0.8);
    if ((name === 'intro' || name === 'outro') && last) for (let s = 8; s < 16; s++) add('snare', base + s, 1, 0, 0.35 + (s - 8) * 0.08);
    if (name === 'chorus' && index === 7) for (let s = 12; s < 16; s++) add('snare', base + s, 1, 0, 0.5 + (s - 12) * 0.1);
    if (name === 'pre' && index === sectionBars - 2) for (let s = 0; s < 16; s += 2) add('snare', base + s, 1, 0, 0.3 + s * 0.016);
    if (name === 'pre' && last) {
      for (let s = 0; s < 8; s++) add('snare', base + s, 1, 0, 0.55 + s * 0.025);
      for (let s = 8; s < 16; s += 0.5) add('snare', base + s, 0.5, 0, 0.75 + (s - 8) * 0.03);
    }
    if ((name === 'intro' && index === 2) || (name === 'pre' && index === sectionBars - 2)) add('riser', base, 32, 0, 0.9);

    // ---- bass: root and octave in 8ths; a turnaround every fourth bar; driving 16ths before the chorus ----
    if (!(name === 'intro' && index < 2)) {
      const root = bassRoot(track, chord);
      if (name === 'pre' && last) {
        for (let e = 0; e < 16; e++) add('bass', base + e, 0.85, root + (e % 2 ? 12 : 0), 0.7 + e * 0.015);
      } else {
        for (let e = 0; e < 8; e++) {
          let note = root + (e % 2 ? 12 : 0);
          if (index % 4 === 3 && e >= 6) note = e === 6 ? root + 7 : bassRoot(track, nextChord) + 11;
          add('bass', base + e * 2, 1.8, note, e % 2 ? 0.88 : 1);
        }
      }
    }

    // ---- chords: stabs on the drops, pads in the intro, verse and pre-chorus ----
    const voice = voicing(track, chord, center);
    center = voice.reduce((sum, note) => sum + note, 0) / voice.length;
    if (name === 'riff' || name === 'chorus' || name === 'outro') {
      for (const s of track.stab) voice.forEach((note, k) => add('stab', base + s, 1.6, note, 0.9, (k - 1) * 0.3));
    }
    if (name === 'intro' || name === 'verse' || name === 'pre') {
      voice.forEach((note, k) => add('pad', base, 16, note, name === 'intro' ? 0.6 : name === 'pre' ? 0.75 : 0.85, (k - 1) * 0.4));
    }
    if (name === 'pre') for (const s of [2, 6, 10, 14]) voice.forEach((note, k) => add('stab', base + s, 1.2, note, 0.55, (k - 1) * 0.3));

    // ---- arpeggio ----
    if (name === 'intro' || name === 'pre' || name === 'chorus') {
      const tones = [...voice, voice[0] + 12].map(note => note + 12);
      for (let s = 0; s < 16; s++) add('arp', base + s, 0.9, tones[ARP[(s + bar * 16) % ARP.length]], name === 'intro' ? 0.55 : 0.8, s % 2 ? 0.5 : -0.5);
    }

    // ---- riff: the motif over the chord root, the low root between motif notes ----
    if (name === 'riff' || name === 'outro' || (name === 'intro' && index >= 2)) {
      const shape = RIFF_SHAPES[track.riffShape % RIFF_SHAPES.length];
      const rootDegree = chord === 7 ? 4 : chord;
      let m = 0;
      for (let s = 0; s < 16; s++) {
        const kind = shape[s];
        if (kind === '.') continue;
        let length = 1;
        while (s + length < 16 && shape[s + length] === '.') length++;
        let note: number;
        if (kind === 'L') note = track.tonic + 12 + chordSemitones(chord)[0];
        else {
          const answerBar = index % 2 === 1 && m >= 6;
          note = leadBase + degreeSemitones(rootDegree + motif[m % motif.length] + (answerBar ? 1 : 0), chord);
          m++;
        }
        add('riff', base + s, length * 0.9, note, (kind === 'L' ? 0.75 : 1) * (name === 'intro' ? 0.7 : 1), kind === 'L' ? -0.15 : 0.15);
      }
    }
  }

  // ---- lead melodies ----
  const at = (sectionName: SectionName) => {
    let bar = 0;
    for (const section of SECTIONS) { if (section.name === sectionName) return bar * 16; bar += section.bars; }
    return 0;
  };
  const verse = at('verse');
  phrase('soft', verse, verseRhythm, verseA, 0, 0.8);
  phrase('soft', verse + 32, verseRhythm, verseB, 0, 0.75);
  phrase('soft', verse + 64, verseRhythm, verseA, sequenceShift, 0.8);
  phrase('soft', verse + 96, verseRhythm, contour(rng, verseRhythm.length, 'cadence', 2), 0, 0.75);
  const pre = at('pre');
  const climb = [0, 1, 2, 3, 2, 3, 4, 5, 3, 4, 5, 6, 5, 6, 7, 8];
  for (let index = 0; index < 14; index++) {
    const absolute = pre + index * 8;
    const chord = chordAt(absolute);
    add('lead', absolute, 7.5, leadBase + degreeSemitones(snapToChord(climb[index], chord), chord), 0.62 + index * 0.012);
  }
  { // last pre-chorus bar: the leading tone over the major V, held into the chorus
    const absolute = pre + 14 * 8;
    const chord = chordAt(absolute);
    add('lead', absolute, 15.5, leadBase + degreeSemitones(chord === 7 ? 6 : snapToChord(6, chord), chord), 0.85);
  }
  const chorus = at('chorus');
  for (let half = 0; half < 2; half++) {
    const start = chorus + half * 128;
    phrase('lead', start, chorusRhythm, statement, 0, 0.95);
    phrase('lead', start + 32, chorusRhythm, statement, sequenceShift, 0.92);
    phrase('lead', start + 64, chorusRhythm, statement, 0, 0.95);
    phrase('lead', start + 96, answerRhythm, half ? contour(rng, answerRhythm.length, 'cadence', 4) : answer, 0, 0.92);
  }

  events.sort((a, b) => a.start - b.start);
  return { track, bars, barSeconds, duration: bars * barSeconds, loopStart: LOOP_BAR * barSeconds, chords, events };
}

// =====================================================================================================
// Synthesis
// =====================================================================================================

/** Topology-preserving state-variable filter (lowpass, bandpass and highpass outputs). */
export class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = 1;
  lp = 0;
  bp = 0;
  hp = 0;
  set(cutoff: number, q: number, sampleRate: number): void {
    const g = Math.tan(Math.PI * Math.min(cutoff, sampleRate * 0.45) / sampleRate);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  run(x: number): void {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2;
    this.bp = v1;
    this.hp = x - this.k * v1 - v2;
  }
}

/** PolyBLEP residual for band-limited saw and pulse edges. */
export function blep(t: number, dt: number): number {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

export const midiHz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Deterministic noise source (xorshift) for one event. */
export function noiseSource(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 2147483648 - 1;
  };
}

interface Voice { detune: number; pan: number }
const SUPERSAW_5: Voice[] = [{ detune: -0.19, pan: -0.7 }, { detune: -0.08, pan: -0.3 }, { detune: 0, pan: 0 }, { detune: 0.09, pan: 0.3 }, { detune: 0.2, pan: 0.7 }];
const SUPERSAW_7: Voice[] = [{ detune: -0.16, pan: -0.8 }, { detune: -0.1, pan: -0.5 }, { detune: -0.04, pan: -0.2 }, { detune: 0, pan: 0 }, { detune: 0.05, pan: 0.2 }, { detune: 0.11, pan: 0.5 }, { detune: 0.17, pan: 0.8 }];
const SOFT_3: Voice[] = [{ detune: -0.07, pan: -0.4 }, { detune: 0, pan: 0 }, { detune: 0.07, pan: 0.4 }];

interface SawSpec {
  voices: Voice[];
  /** Filter cutoff (Hz) at time t (s). */
  cutoff: (t: number) => number;
  q: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** Square one octave down, mixed at this level (0 = none). */
  sub?: number;
  vibrato?: boolean;
}

/** Detuned saws (stereo spread) through a lowpass per side, with an ADSR. Returns the samples written. */
function renderSaws(event: SongEvent, spec: SawSpec, sampleRate: number, rng: () => number, outL: Float32Array, outR: Float32Array): number {
  const length = Math.min(outL.length, Math.ceil((event.dur + spec.release) * sampleRate));
  const base = midiHz(event.note);
  const count = spec.voices.length;
  const phases = spec.voices.map(() => rng());
  const steps = spec.voices.map(voice => base * 2 ** (voice.detune / 12) / sampleRate);
  const gainL = spec.voices.map(voice => Math.cos((voice.pan + 1) * Math.PI / 4));
  const gainR = spec.voices.map(voice => Math.sin((voice.pan + 1) * Math.PI / 4));
  const norm = 1 / Math.sqrt(count);
  let subPhase = 0;
  const filterL = new Svf();
  const filterR = new Svf();
  const releaseStart = event.dur;
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    if ((k & 15) === 0) {
      const cutoff = spec.cutoff(t);
      filterL.set(cutoff, spec.q, sampleRate);
      filterR.set(cutoff, spec.q, sampleRate);
    }
    let vib = 1;
    if (spec.vibrato && t > 0.12) vib = 2 ** (Math.min(1, (t - 0.12) / 0.3) * 0.17 * Math.sin(2 * Math.PI * 5.6 * t) / 12);
    let left = 0, right = 0;
    for (let v = 0; v < count; v++) {
      const dt = steps[v] * vib;
      let phase = phases[v] + dt;
      if (phase >= 1) phase -= 1;
      phases[v] = phase;
      const saw = 2 * phase - 1 - blep(phase, dt);
      left += saw * gainL[v];
      right += saw * gainR[v];
    }
    left *= norm; right *= norm;
    if (spec.sub) {
      const dt = base * 0.5 * vib / sampleRate;
      subPhase += dt;
      if (subPhase >= 1) subPhase -= 1;
      let square = subPhase < 0.5 ? 1 : -1;
      square += blep(subPhase, dt) - blep((subPhase + 0.5) % 1, dt);
      left += square * spec.sub * 0.7;
      right += square * spec.sub * 0.7;
    }
    filterL.run(left);
    filterR.run(right);
    let amp = t < spec.attack ? t / spec.attack : spec.sustain + (1 - spec.sustain) * Math.exp(-(t - spec.attack) / spec.decay);
    if (t > releaseStart) amp *= Math.max(0, 1 - (t - releaseStart) / spec.release);
    outL[k] = filterL.lp * amp;
    outR[k] = filterR.lp * amp;
  }
  return length;
}

/** Synthesizes one event into the scratch buffers; returns the samples written. */
function synth(event: SongEvent, sampleRate: number, seed: number, outL: Float32Array, outR: Float32Array): number {
  const rng = mulberry32(seed);
  const noise = noiseSource(seed);
  const noise2 = noiseSource(seed ^ 0x9e3779b9);
  const sr = sampleRate;
  switch (event.part) {
    case 'kick': {
      const length = Math.ceil(0.34 * sr);
      let phase = 0;
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        phase += (47 + 125 * Math.exp(-t / 0.026) + 60 * Math.exp(-t / 0.004)) / sr;
        const body = Math.sin(2 * Math.PI * phase) * Math.exp(-t / 0.17) * Math.min(1, t / 0.0015);
        const click = t < 0.004 ? noise() * 0.35 * (1 - t / 0.004) : 0;
        const y = Math.tanh((body + click) * 1.7) * 0.82;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'clap': {
      const length = Math.ceil(0.3 * sr);
      const left = new Svf(), right = new Svf();
      left.set(1500, 1.6, sr); right.set(1550, 1.6, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        let env = 0;
        for (const burst of [0, 0.0105, 0.021]) if (t >= burst) env = Math.max(env, Math.exp(-(t - burst) / 0.006));
        if (t >= 0.028) env = Math.max(env, 0.75 * Math.exp(-(t - 0.028) / 0.11));
        left.run(noise()); right.run(noise2());
        outL[k] = left.bp * env * 2.2; outR[k] = right.bp * env * 2.2;
      }
      return length;
    }
    case 'snare': {
      const length = Math.ceil(0.18 * sr);
      const filter = new Svf();
      filter.set(1600, 0.8, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        filter.run(noise());
        const y = Math.sin(2 * Math.PI * 188 * t) * Math.exp(-t / 0.04) * 0.55 + filter.hp * Math.exp(-t / 0.07) * 0.8;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'hat':
    case 'ohat':
    case 'crash': {
      const open = event.part === 'ohat', crash = event.part === 'crash';
      const length = Math.ceil((crash ? 2.2 : open ? 0.3 : 0.06) * sr);
      const decay = crash ? 0.55 : open ? 0.085 : 0.016;
      const left = new Svf(), right = new Svf();
      const cutoff = crash ? 4500 : open ? 7200 : 8200;
      left.set(cutoff, 0.7, sr); right.set(cutoff, 0.7, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        const env = Math.exp(-t / decay) * Math.min(1, t / 0.0008);
        left.run(noise()); right.run(crash || open ? noise2() : 0);
        outL[k] = left.hp * env;
        outR[k] = (crash || open ? right.hp : left.hp) * env;
      }
      return length;
    }
    case 'riser': {
      const length = Math.min(outL.length, Math.ceil(event.dur * sr));
      const left = new Svf(), right = new Svf();
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        const progress = t / event.dur;
        if ((k & 15) === 0) {
          const cutoff = 300 * 30 ** progress;
          left.set(cutoff, 2.2, sr); right.set(cutoff * 1.06, 2.2, sr);
        }
        left.run(noise()); right.run(noise2());
        const env = progress * progress * Math.min(1, (event.dur - t) / 0.02);
        outL[k] = left.bp * env * 1.6; outR[k] = right.bp * env * 1.6;
      }
      return length;
    }
    case 'bass': {
      const length = Math.ceil((event.dur + 0.03) * sr);
      const f = midiHz(event.note);
      const filter = new Svf();
      let p1 = rng(), p2 = rng(), p3 = 0;
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        if ((k & 15) === 0) filter.set(280 + 1500 * Math.exp(-t / 0.07), 1.1, sr);
        const d1 = f / sr, d2 = f * 1.004 / sr;
        p1 += d1; if (p1 >= 1) p1 -= 1;
        p2 += d2; if (p2 >= 1) p2 -= 1;
        p3 += f * 0.5 / sr; if (p3 >= 1) p3 -= 1;
        const saw = 2 * p1 - 1 - blep(p1, d1);
        let square = p2 < 0.5 ? 1 : -1;
        square += blep(p2, d2) - blep((p2 + 0.5) % 1, d2);
        filter.run(saw * 0.6 + square * 0.45);
        let amp = Math.min(1, t / 0.003) * (0.72 + 0.28 * Math.exp(-t / 0.08));
        if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / 0.03);
        const y = (filter.lp + Math.sin(2 * Math.PI * p3) * 0.55) * amp;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'arp': {
      const length = Math.ceil((event.dur + 0.06) * sr);
      const f = midiHz(event.note);
      const filter = new Svf();
      let phase = rng();
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        if ((k & 15) === 0) filter.set(2000 + 3000 * Math.exp(-t / 0.05), 0.9, sr);
        const dt = f / sr;
        phase += dt; if (phase >= 1) phase -= 1;
        let square = phase < 0.5 ? 1 : -1;
        square += blep(phase, dt) - blep((phase + 0.5) % 1, dt);
        filter.run(square);
        const amp = Math.min(1, t / 0.002) * Math.exp(-t / 0.09) * (t > event.dur ? Math.max(0, 1 - (t - event.dur) / 0.06) : 1);
        outL[k] = filter.lp * amp; outR[k] = filter.lp * amp;
      }
      return length;
    }
    case 'riff': {
      const length = Math.ceil((event.dur + 0.1) * sr);
      const f = midiHz(event.note);
      const filter = new Svf();
      let p1 = rng(), p2 = rng(), p3 = rng();
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        if ((k & 15) === 0) filter.set(1400 + 5200 * Math.exp(-t / 0.11), 1.3, sr);
        const d1 = f / sr, d2 = f * 1.003 / sr, d3 = f * 2 / sr;
        p1 += d1; if (p1 >= 1) p1 -= 1;
        p2 += d2; if (p2 >= 1) p2 -= 1;
        p3 += d3; if (p3 >= 1) p3 -= 1;
        let pulse = p2 < 0.35 ? 1 : -1;
        pulse += blep(p2, d2) - blep((p2 + 0.65) % 1, d2);
        filter.run((2 * p1 - 1 - blep(p1, d1)) * 0.5 + pulse * 0.45 + (2 * p3 - 1 - blep(p3, d3)) * 0.18);
        let amp = Math.min(1, t / 0.002) * (0.45 + 0.55 * Math.exp(-t / 0.16));
        if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / 0.1);
        outL[k] = filter.lp * amp; outR[k] = filter.lp * amp;
      }
      return length;
    }
    case 'stab':
      return renderSaws(event, { voices: SUPERSAW_5, cutoff: t => 1800 + 5000 * Math.exp(-t / 0.09), q: 0.8, attack: 0.003, decay: 0.12, sustain: 0.35, release: 0.1 }, sr, rng, outL, outR);
    case 'pad':
      return renderSaws(event, { voices: SUPERSAW_5, cutoff: t => 1500 + 900 * Math.min(1, t / 0.6), q: 0.7, attack: 0.08, decay: 0.4, sustain: 0.9, release: 0.2 }, sr, rng, outL, outR);
    case 'lead':
      return renderSaws(event, {
        voices: SUPERSAW_7, cutoff: t => 900 + 3800 * (1 - Math.exp(-t / 0.035)) * (0.7 + 0.3 * Math.exp(-t / 0.3)),
        q: 0.9, attack: 0.012, decay: 0.2, sustain: 0.8, release: 0.15, sub: 0.35, vibrato: true,
      }, sr, rng, outL, outR);
    case 'soft':
      return renderSaws(event, { voices: SOFT_3, cutoff: () => 1700, q: 0.75, attack: 0.02, decay: 0.3, sustain: 0.85, release: 0.12, vibrato: true }, sr, rng, outL, outR);
  }
}

/** Mix level of each part; `pump` = how much the part ducks under the kick; `echo` = dotted-8th echo taps. */
const PARTS: Record<Part, { gain: number; pump: number; echo?: number[] }> = {
  kick: { gain: 0.78, pump: 0 },
  clap: { gain: 0.5, pump: 0 },
  snare: { gain: 0.36, pump: 0 },
  hat: { gain: 0.22, pump: 0 },
  ohat: { gain: 0.24, pump: 0 },
  crash: { gain: 0.22, pump: 0 },
  riser: { gain: 0.15, pump: 0.6 },
  bass: { gain: 0.32, pump: 0.5 },
  stab: { gain: 0.2, pump: 1 },
  pad: { gain: 0.12, pump: 1 },
  arp: { gain: 0.085, pump: 1 },
  riff: { gain: 0.22, pump: 0.8, echo: [0.22, 0.11] },
  lead: { gain: 0.28, pump: 0.6, echo: [0.3, 0.17, 0.09] },
  soft: { gain: 0.22, pump: 0.6, echo: [0.26, 0.14] },
};

export interface StereoBuffer { left: Float32Array; right: Float32Array; sampleRate: number }

/** Sidechain curve at control rate (every 32 samples): 1 between kicks, dipping to 0.55 on each kick. */
function pumpCurve(song: Song, sampleRate: number, length: number): Float32Array {
  const curve = new Float32Array((length >> 5) + 2).fill(1);
  for (const event of song.events) {
    if (event.part !== 'kick') continue;
    const first = Math.floor(event.start * sampleRate / 32);
    const count = Math.ceil(0.3 * sampleRate / 32);
    for (let j = 0; j < count && first + j < curve.length; j++) {
      const t = j * 32 / sampleRate;
      const value = 1 - 0.45 * Math.min(1, t / 0.004) * Math.exp(-t / 0.075);
      if (value < curve[first + j]) curve[first + j] = value;
    }
  }
  return curve;
}

/**
 * Renders the song (a generator so it can run in slices: it yields the fraction done every few dozen events and
 * returns the buffers). Tails that run past the end wrap to the loop start, so the loop is seamless.
 */
export function* renderSong(song: Song, sampleRate = 32000, master = true): Generator<number, StereoBuffer, void> {
  const length = Math.ceil(song.duration * sampleRate);
  const loopStart = Math.round(song.loopStart * sampleRate);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const pump = pumpCurve(song, sampleRate, length);
  const scratchL = new Float32Array(Math.ceil(sampleRate * 3.6));
  const scratchR = new Float32Array(scratchL.length);
  const echoDelay = Math.round(song.barSeconds / 16 * 3 * sampleRate);

  const mix = (count: number, offset: number, gainL: number, gainR: number, ducking: number) => {
    for (let k = 0; k < count; k++) {
      let index = offset + k;
      if (index >= length) index = loopStart + (index - length);
      if (index >= length) continue;
      const duck = ducking ? 1 - ducking * (1 - pump[index >> 5]) : 1;
      left[index] += scratchL[k] * gainL * duck;
      right[index] += scratchR[k] * gainR * duck;
    }
  };

  for (let index = 0; index < song.events.length; index++) {
    const event = song.events[index];
    const part = PARTS[event.part];
    const count = synth(event, sampleRate, (song.track.seed ^ (index * 0x45d9f3b)) >>> 0, scratchL, scratchR);
    const offset = Math.round(event.start * sampleRate);
    const gain = part.gain * event.vel;
    const panL = Math.cos((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    const panR = Math.sin((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    mix(count, offset, gain * panL, gain * panR, part.pump);
    part.echo?.forEach((tap, k) => {
      const toRight = k % 2 === 0;
      mix(count, offset + echoDelay * (k + 1), gain * tap * (toRight ? 0.45 : 1.25), gain * tap * (toRight ? 1.25 : 0.45), part.pump);
    });
    if (index % 48 === 47) yield index / song.events.length;
  }

  // Master: DC blocker, peak normalization into a gentle tanh saturation (peak 0.9). Off: the raw mix (analysis).
  if (!master) return { left, right, sampleRate };
  let previousIn = 0, previousOut = 0, previousInR = 0, previousOutR = 0;
  const r = 1 - 2 * Math.PI * 25 / sampleRate;
  let peak = 1e-6;
  for (let k = 0; k < length; k++) {
    const l = left[k] - previousIn + r * previousOut;
    previousIn = left[k]; previousOut = l; left[k] = l;
    const rr = right[k] - previousInR + r * previousOutR;
    previousInR = right[k]; previousOutR = rr; right[k] = rr;
    peak = Math.max(peak, Math.abs(l), Math.abs(rr));
  }
  const drive = 1.25 / peak;
  const makeup = 0.9 / Math.tanh(1.25);
  for (let k = 0; k < length; k++) {
    left[k] = Math.tanh(left[k] * drive) * makeup;
    right[k] = Math.tanh(right[k] * drive) * makeup;
  }
  return { left, right, sampleRate };
}

/** Composes and renders a song to the end in one go (worker and tests). */
export function renderTrack(index: number, sampleRate = 32000): StereoBuffer & { song: Song } {
  const song = composeTrack(EUROBEAT_TRACKS[mod(index, EUROBEAT_TRACKS.length)]);
  const generator = renderSong(song, sampleRate);
  let result = generator.next();
  while (!result.done) result = generator.next();
  return { ...result.value, song };
}
