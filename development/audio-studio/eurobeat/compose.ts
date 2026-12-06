/**
 * Eurobeat song generator (R288): any number of original songs in the manner of the Super Eurobeat records of
 * Initial D, each one drawn from a seed. `planSong` picks the style (tempo range, progressions, sounds), the key, the
 * title and the form; `composeSong` writes every note and drum hit; `synth.ts` renders them.
 *
 * Form ("full", about three minutes): intro 4 (the riff through an opening filter, a snare roll) · riff 8 (the
 * hook, with orchestra hit) · A-melo 16 · B-melo 8 (climbing, a roll and a break) · chorus 16 · riff 8 · A-melo 8 ·
 * B-melo 8 · chorus 16 · bridge 8 (a breakdown, or a guitar-like synth solo) · last chorus 16 and outro riff 8 one or
 * two semitones up. The loop goes back to the first riff bar; the outro's last beats are a drum fill, so the drop
 * back to the home key lands like a new section. "radio" is a 2-minute cut of the same song.
 *
 * The singer is a formant-filtered synth voice (no words, no samples); every melody, riff and title is generated
 * here, none is taken from a record.
 */
import { chordSemitones, degreeSemitones, mulberry32, type Chord } from './eurobeat.ts';
import { STYLES, keyName, pickStyle, type ArpPattern, type BassPattern, type StyleId } from './styles.ts';
import { normalizeTitle, songTitle, titleId, titleReading } from './titles.ts';

export type FormName = 'full' | 'radio';
export type SectionName = 'intro' | 'riff' | 'verse' | 'pre' | 'chorus' | 'bridge' | 'outro';
export type Part = 'kick' | 'clap' | 'snare' | 'hat' | 'ohat' | 'crash' | 'rcrash' | 'riser' | 'tom' | 'tamb'
  | 'bass' | 'stab' | 'pad' | 'strings' | 'piano' | 'arp' | 'harp' | 'bell' | 'riff' | 'brass' | 'orch' | 'vox' | 'lead' | 'solo';
export const PITCHED: readonly Part[] = ['bass', 'stab', 'pad', 'strings', 'piano', 'arp', 'harp', 'bell', 'riff', 'brass', 'orch', 'vox', 'lead', 'solo'];

/**
 * What to generate: the seed, and optionally a style, form or tempo to force, or the title to keep (a batch re-draws a
 * title already taken by an earlier song; the playlist pins the one the catalogue showed).
 */
export interface SongRequest { seed: number; style?: StyleId; form?: FormName; bpm?: number; title?: string; jp?: string }

export interface SectionPlan {
  name: SectionName;
  bars: number;
  /** One chord per bar. */
  chords: Chord[];
  /** Semitones above the home key (the modulation of the last chorus and outro). */
  transpose: number;
  /** The second time this section comes round (a shorter verse, a riff with bells…). */
  round: number;
}

export interface SongPlan {
  request: SongRequest;
  id: string;
  title: string;
  jp: string;
  seed: number;
  style: StyleId;
  form: FormName;
  bpm: number;
  /** MIDI note of the minor tonic in the bass octave. */
  tonic: number;
  /** Melodic home degree: 0 minor, 2 relative major. */
  home: 0 | 2;
  key: string;
  modulation: number;
  sections: SectionPlan[];
  riffSound: 'brass' | 'saw' | 'square';
  bass: BassPattern;
  arp: ArpPattern;
  /** 16th steps of the chord stabs in a bar. */
  stab: readonly number[];
  bridge: 'break' | 'solo';
  extras: { orch: boolean; harp: boolean; bells: boolean; piano: boolean; tamb: boolean };
}

/**
 * One note or hit: seconds from the start, MIDI note (drums: 0, toms their pitch), velocity, pan. `glide`: semitones
 * the pitch starts away from the note and slides in (portamento, scoops, bends); `vowel`: the singer's vowel;
 * `tone`: filter opening 0..1 (the intro's sweep).
 */
export interface SongEvent { part: Part; start: number; dur: number; note: number; vel: number; pan: number; glide?: number; vowel?: number; tone?: number }

export interface GeneratedSong {
  plan: SongPlan;
  bars: number;
  barSeconds: number;
  duration: number;
  loopStart: number;
  loopBar: number;
  chords: Chord[];
  transpose: number[];
  sections: { name: SectionName; startBar: number; bars: number; round: number }[];
  events: SongEvent[];
}

const mod = (value: number, n: number) => ((value % n) + n) % n;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/** Stab rhythms (16th steps): the off-beat 8ths, and syncopated ones. */
const STABS: readonly (readonly number[])[] = [[2, 6, 10, 14], [0, 3, 6, 10, 12], [2, 5, 8, 11, 14], [2, 6, 10, 13, 14], [0, 3, 6, 8, 11, 14], [3, 6, 10, 14], [2, 6, 9, 12, 14]];

/** Degrees (mod 7) of a chord's triad. */
export function chordDegrees(chord: Chord): number[] {
  return chord === 7 ? [4, 6, 1] : [chord, (chord + 2) % 7, (chord + 4) % 7];
}

/** The nearest degree to `degree` that is a tone of the chord (ties go down). */
export function snapToChord(degree: number, chord: Chord): number {
  const tones = chordDegrees(chord);
  for (const offset of [0, -1, 1, -2, 2, -3, 3]) if (tones.includes(mod(degree + offset, 7))) return degree + offset;
  return degree;
}

/** Bars of each section, by form. */
const FORMS: Record<FormName, readonly [SectionName, number, number][]> = {
  full: [['intro', 4, 0], ['riff', 8, 0], ['verse', 16, 0], ['pre', 8, 0], ['chorus', 16, 0], ['riff', 8, 1], ['verse', 8, 1], ['pre', 8, 1],
    ['chorus', 16, 1], ['bridge', 8, 0], ['chorus', 16, 2], ['outro', 8, 0]],
  radio: [['intro', 4, 0], ['riff', 8, 0], ['verse', 16, 0], ['pre', 8, 0], ['chorus', 16, 0], ['riff', 8, 1], ['bridge', 8, 0], ['chorus', 16, 2], ['outro', 4, 0]],
};

/** Plans a song from its request: style, tempo, key, title, chords of every section and the arrangement's colours. */
export function planSong(request: SongRequest, usedTitles: Set<string> = new Set()): SongPlan {
  const rng = mulberry32((request.seed ^ 0x2545f491) >>> 0);
  // Forced choices still draw their random numbers, so forcing the style a seed would have picked changes nothing else.
  const drawnStyle = pickStyle(rng);
  const style = request.style ?? drawnStyle;
  const spec = STYLES[style];
  const drawnBpm = spec.bpm[0] + Math.floor(rng() * (spec.bpm[1] - spec.bpm[0] + 1));
  const bpm = request.bpm ?? drawnBpm;
  const tonic = 38 + Math.floor(rng() * 8);
  // The title has its own random stream, so a title re-drawn in a batch never changes the music.
  const drawn = request.title ? { title: request.title, jp: request.jp ?? titleReading(request.title) } : songTitle(mulberry32((request.seed ^ 0x7f4a7c15) >>> 0), usedTitles);
  const { title, jp } = drawn;
  usedTitles.add(normalizeTitle(title));
  const home = spec.home;
  const progressions = {
    riff: pick(rng, spec.progressions.riff), verse: pick(rng, spec.progressions.verse), pre: pick(rng, spec.progressions.pre),
    chorus: pick(rng, spec.progressions.chorus), bridge: pick(rng, spec.progressions.bridge),
  };
  // Chorus: eight bars, a turn back at the end of the first half, home at the end of the second.
  const eight = progressions.chorus.length === 8 ? [...progressions.chorus] : [...progressions.chorus, ...progressions.chorus];
  const first = [...eight];
  if (home === 0 && first[7] === 0 && rng() < 0.5) first[7] = 7;
  const second = [...eight];
  second[7] = home === 2 ? 2 : 0;
  if (second[6] === 7 || second[6] === 6) second[7] = home;
  const modulation = pick(rng, spec.modulation);
  const form = request.form ?? 'full';
  const cycle = (list: readonly Chord[], bars: number) => Array.from({ length: bars }, (_, i) => list[i % list.length]);
  const sections: SectionPlan[] = FORMS[form].map(([name, bars, round], index, all) => {
    const last = all.findIndex(([n, , r]) => n === 'chorus' && r === 2);
    const transpose = index >= last ? modulation : 0;
    const chords = name === 'chorus' ? cycle([...first, ...second], bars)
      : name === 'verse' ? cycle(progressions.verse, bars)
        : name === 'pre' ? cycle(progressions.pre, bars)
          : name === 'bridge' ? cycle(progressions.bridge, bars)
            : cycle(progressions.riff, bars);
    return { name, bars, chords, transpose, round };
  });
  return {
    request, id: titleId(title), title, jp, seed: request.seed, style, form, bpm, tonic, home, key: keyName(tonic, home), modulation, sections,
    riffSound: pick(rng, spec.riffSounds), bass: pick(rng, spec.bass), arp: pick(rng, spec.arps), stab: pick(rng, STABS),
    bridge: rng() < spec.extras.solo ? 'solo' : 'break',
    extras: { orch: rng() < spec.extras.orch, harp: rng() < spec.extras.harp, bells: rng() < spec.extras.bells, piano: rng() < spec.extras.piano, tamb: rng() < spec.extras.tamb },
  };
}

// ------------------------------------------------------------------ melodic material

type Rhythm = [number, number][];
type Cell = string;
/** One-beat rhythm cells (x = a note starts on that 16th). */
const CELLS: Record<'verse' | 'pre' | 'chorus', [Cell, number][]> = {
  verse: [['x...', 2], ['x.x.', 4], ['x.xx', 2], ['xx.x', 1], ['..x.', 2], ['x..x', 2], ['xxxx', 1], ['....', 0.6]],
  pre: [['x...', 4], ['x.x.', 3], ['x..x', 2], ['..x.', 1]],
  chorus: [['x.x.', 3], ['x.xx', 2], ['..x.', 2], ['x..x', 3], ['.x.x', 1], ['xxxx', 1], ['x...', 2]],
};

function cell(rng: () => number, kind: 'verse' | 'pre' | 'chorus', density: number, syncopation: number): Cell {
  const weights = CELLS[kind].map(([pattern, weight]): [Cell, number] => {
    const busy = (pattern.match(/x/g) ?? []).length >= 3;
    const off = pattern[0] !== 'x' && pattern.includes('x');
    return [pattern, weight * (busy ? 0.5 + density : 1) * (off ? 0.6 + syncopation * 1.6 : 1)];
  });
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng() * total;
  return weights.find(([, weight]) => (roll -= weight) < 0)?.[0] ?? 'x...';
}

/**
 * A two-bar phrase rhythm (32 16ths): seven beats of cells, then the end: a breath (rest), a long last note, or a
 * "push" (the last note starts on the and-of-four and ties over into the next phrase, as eurobeat choruses do).
 */
function phraseRhythm(rng: () => number, kind: 'verse' | 'pre' | 'chorus', density: number, syncopation: number, end: 'rest' | 'long' | 'push'): Rhythm {
  const onsets: number[] = [];
  const beats = end === 'long' ? 6 : 7;
  for (let beat = 0; beat < beats; beat++) {
    // A breath at the end of the first bar now and then (verses).
    if (kind === 'verse' && beat === 3 && rng() < 0.35) continue;
    const pattern = cell(rng, kind, density, syncopation);
    for (let k = 0; k < 4; k++) if (pattern[k] === 'x') onsets.push(beat * 4 + k);
  }
  if (onsets.length < 5) for (const s of [0, 4, 8, 12, 16]) if (!onsets.includes(s)) onsets.push(s);
  onsets.sort((a, b) => a - b);
  if (end === 'long') onsets.push(24);
  if (end === 'push') onsets.push(30);
  const rhythm: Rhythm = onsets.map((start, index) => {
    const next = onsets[index + 1] ?? (end === 'push' ? 34 : end === 'long' ? 31 : Math.min(28, start + 4));
    const gap = next - start;
    return [start, end === 'rest' && index === onsets.length - 1 ? Math.min(gap, 3) : Math.max(1, Math.min(gap, index === onsets.length - 1 ? 8 : 6))];
  });
  return rhythm;
}

type Shape = 'arch' | 'fall' | 'rise' | 'cadence';

/** A melodic contour in scale degrees: a guided walk (steps, repeats, a leap now and then) inside a register. */
function contour(rng: () => number, count: number, shape: Shape, start: number, low: number, high: number, target = start): number[] {
  const out = [start];
  let degree = start;
  for (let index = 1; index < count; index++) {
    const progress = index / Math.max(1, count - 1);
    const goal = shape === 'arch' ? start + 3.5 * Math.sin(Math.PI * progress)
      : shape === 'fall' ? start + 2 - 4.5 * progress
        : shape === 'rise' ? start + 4 * progress
          : start + 2.5 * Math.sin(Math.PI * progress * 0.85) + (target - start) * progress;
    let step = clamp(Math.round(goal - degree + (rng() - 0.5) * 2.4), -2, 2);
    const roll = rng();
    if (step === 0 && roll < 0.45) step = rng() < 0.5 ? -1 : 1;
    else if (roll > 0.93) step = (goal > degree ? 1 : -1) * (3 + Math.floor(rng() * 2));
    degree = clamp(degree + step, low, high);
    out.push(degree);
  }
  if (shape === 'cadence') out[count - 1] = target;
  return out;
}

/** One note of the riff: 16th step in its two bars, length, degree above the chord root, low anchor or not. */
interface RiffNote { step: number; len: number; deg: number; low: boolean; accent: boolean }

/** Groupings of a bar's 16 16ths: the 3-3-2 of eurobeat riffs and its relatives. */
const GROUPINGS: readonly (readonly number[])[] = [[3, 3, 2, 3, 3, 2], [3, 3, 2, 2, 2, 2, 2], [2, 3, 3, 3, 3, 2], [4, 2, 2, 4, 2, 2], [3, 3, 3, 3, 4], [2, 2, 3, 3, 2, 2, 2], [3, 3, 4, 3, 3]];

/**
 * The riff: a two-bar 16th-note hook. Each group opens on an accented motif note; the rest of the group repeats it,
 * drops to the low root (the octave jumps of eurobeat riffs) or holds. The second bar answers the first and comes
 * home to the root or the fifth.
 */
function makeRiff(rng: () => number, density: number): RiffNote[] {
  const notes: RiffNote[] = [];
  const grouping = pick(rng, GROUPINGS);
  const answer = rng() < 0.55 ? grouping : pick(rng, GROUPINGS);
  let walk = pick(rng, [2, 4, 4, 7]);
  for (let bar = 0; bar < 2; bar++) {
    const groups = bar ? answer : grouping;
    let at = 0;
    groups.forEach((length, g) => {
      const lastGroup = bar === 1 && g === groups.length - 1;
      if (lastGroup) walk = pick(rng, [0, 4, 7]);
      else walk = clamp(walk + pick(rng, [-2, -1, 1, 2, 0, 3, -3]), 0, 9);
      const accentDeg = [0, 2, 4, 7, 9].reduce((best, d) => Math.abs(d - walk) < Math.abs(best - walk) ? d : best, 0);
      notes.push({ step: bar * 16 + at, len: 1, deg: accentDeg, low: false, accent: true });
      for (let k = 1; k < length; k++) {
        const roll = rng();
        if (roll < 0.3 + density * 0.25) notes.push({ step: bar * 16 + at + k, len: 1, deg: 0, low: true, accent: false });
        else if (roll < 0.62 + density * 0.2) notes.push({ step: bar * 16 + at + k, len: 1, deg: accentDeg + pick(rng, [0, 0, 1, -1, 2]), low: false, accent: false });
        else notes[notes.length - 1].len++;
      }
      at += length;
    });
  }
  return notes;
}

// ------------------------------------------------------------------ the song

/** Writes every note and drum hit of a planned song. */
export function composeSong(plan: SongPlan): GeneratedSong {
  const rng = mulberry32(plan.seed >>> 0);
  const spec = STYLES[plan.style];
  const beat = 60 / plan.bpm;
  const step = beat / 4;
  const barSeconds = beat * 4;
  const events: SongEvent[] = [];
  const add = (part: Part, startStep: number, lengthSteps: number, note: number, vel: number, pan = 0, extra: Partial<SongEvent> = {}) => {
    events.push({ part, start: startStep * step, dur: lengthSteps * step, note, vel: clamp(vel, 0, 1), pan, ...extra });
  };
  const chords: Chord[] = [];
  const transpose: number[] = [];
  const sections: GeneratedSong['sections'] = [];
  const sectionOf: { section: SectionPlan; index: number }[] = [];
  for (const section of plan.sections) {
    sections.push({ name: section.name, startBar: chords.length, bars: section.bars, round: section.round });
    section.chords.forEach((chord, index) => { chords.push(chord); transpose.push(section.transpose); sectionOf.push({ section, index }); });
  }
  const bars = chords.length;
  const loopBar = sections.find(section => section.name === 'riff')!.startBar;
  const barOf = (absolute: number) => clamp(Math.floor(absolute / 16), 0, bars - 1);
  const chordAt = (absolute: number) => chords[barOf(absolute)];
  const keyAt = (absolute: number) => plan.tonic + transpose[barOf(absolute)];
  const rootDegree = (chord: Chord) => chord === 7 ? 4 : chord;
  /** The scale note next to `note`, below (-1) or above (+1): the bass's step into the next root, never chromatic. */
  const scaleNeighbour = (note: number, direction: number, key: number) => {
    for (let d = 1; d <= 2; d++) if ([0, 2, 3, 5, 7, 8, 10].includes(mod(note + direction * d - key, 12))) return note + direction * d;
    return note;
  };
  const bassRoot = (chord: Chord, key: number) => { const semis = chordSemitones(chord)[0]; return key + (semis > 6 ? semis - 12 : semis); };
  // The singer's home note between D4 and G4 or so, with the top of the last chorus at B5 at most (a lower, male register
  // in the keys where that would go higher); the riff around the
  // tonic two octaves up, its root dropped an octave on v, VI and VII so it stays in one register.
  const top = plan.home + 9;
  const voxBase = plan.tonic + (plan.tonic + 24 + degreeSemitones(top, 0) + plan.modulation <= 83 ? 24 : 12);
  const riffBase = plan.tonic + 24;
  const riffRoot = (chord: Chord) => { const root = rootDegree(chord); return root >= 4 ? root - 7 : root; };
  // R347: the select style voices its chords with the diatonic seventh (the other styles keep their triads).
  const voicing = (chord: Chord, center: number, key: number) => [...chordSemitones(chord), ...(spec.sevenths ? [degreeSemitones(rootDegree(chord) + 6, chord)] : [])].map(semis => {
    const note = key + 12 + semis;
    return note + 12 * Math.round((center - note) / 12);
  }).sort((a, b) => a - b);

  // ---- material drawn once per song ----
  const riff = makeRiff(rng, spec.density);
  const home = plan.home;
  const verseRhythms = [phraseRhythm(rng, 'verse', spec.density, spec.syncopation, 'rest'), phraseRhythm(rng, 'verse', spec.density, spec.syncopation, 'rest'),
    phraseRhythm(rng, 'verse', spec.density, spec.syncopation, 'long')];
  const verseA = contour(rng, verseRhythms[0].length, 'arch', home, home - 3, home + 5);
  const verseB = contour(rng, verseRhythms[1].length, 'fall', home + 2, home - 3, home + 5);
  const verseC = contour(rng, verseRhythms[2].length, 'cadence', home + 1, home - 3, home + 5, home + 4);
  const verseShift = pick(rng, [1, -1, 2]);
  const preRhythm = phraseRhythm(rng, 'pre', spec.density * 0.6, spec.syncopation * 0.5, 'long');
  const preLine = contour(rng, preRhythm.length, 'rise', home + 1, home - 1, home + 7);
  const hookEnd = rng() < 0.4 + spec.syncopation * 0.5 ? 'push' : 'long';
  const hookRhythm = phraseRhythm(rng, 'chorus', spec.density, spec.syncopation, hookEnd);
  const hookStart = home + pick(rng, [4, 5, 7]);
  const hook = contour(rng, hookRhythm.length, 'arch', hookStart, home + 2, home + 9);
  const cadenceRhythm = phraseRhythm(rng, 'chorus', spec.density * 0.8, spec.syncopation, 'long');
  const halfCadence = contour(rng, cadenceRhythm.length, 'cadence', hookStart - 1, home + 1, home + 9, home + 4);
  const fullCadence = contour(rng, cadenceRhythm.length, 'cadence', hookStart, home + 1, home + 9, home + 7);
  const hookShift = pick(rng, [1, -1, 2]);

  let vowelIndex = 0;
  let lastVox: { end: number; note: number } | null = null;
  /** Sings a phrase: strong-beat and long notes snap to the chord; scoops and slides like a singer. */
  const sing = (part: 'vox' | 'lead', startStep: number, rhythm: Rhythm, degrees: number[], shift: number, vel: number, skipBefore = 0) => {
    rhythm.forEach(([at, length], index) => {
      if (at < skipBefore) return;
      const absolute = startStep + at;
      const chord = chordAt(absolute);
      let degree = Math.min(degrees[index] + shift, top);
      if (at % 4 === 0 || length >= 4 || index === rhythm.length - 1) degree = snapToChord(degree, chord);
      const note = voxBase + transpose[barOf(absolute)] + degreeSemitones(degree, chord);
      const extra: Partial<SongEvent> = {};
      if (part === 'vox') {
        extra.vowel = (vowelIndex += 1 + Math.floor(rng() * 2)) % 5;
        const time = absolute * step;
        if (lastVox && time - lastVox.end < step * 1.2 && Math.abs(note - lastVox.note) <= 4 && rng() < 0.35) extra.glide = lastVox.note - note;
        else if (length >= 4 && rng() < 0.3) extra.glide = -1;
        lastVox = { end: time + length * step, note };
      }
      add(part, absolute, length * 0.92, note, vel * (at % 4 === 0 ? 1 : 0.86), part === 'lead' ? -0.1 : 0, extra);
      if (part === 'vox' && plan.extras.bells && length >= 4 && at % 8 === 0 && rng() < 0.5) add('bell', absolute, 4, note + 12, 0.45, 0.35);
    });
  };

  // ---- per bar: drums, bass, chords, arpeggio, riff ----
  let center = plan.tonic + 22;
  const roll = (base: number, from: number, to: number, stepSize: number, v0: number, v1: number) => {
    for (let s = from; s < to - 1e-9; s += stepSize) add('snare', base + s, stepSize, 0, v0 + (v1 - v0) * (s - from) / Math.max(1e-9, to - from - stepSize));
  };
  const fills: ((base: number) => void)[] = [
    base => roll(base, 8, 16, 1, 0.35, 0.85),
    base => roll(base, 12, 16, 1, 0.5, 0.9),
    base => { roll(base, 8, 12, 1, 0.45, 0.65); [52, 52, 47, 47].forEach((note, k) => add('tom', base + 12 + k, 1, note, 0.8)); },
    base => { [55, 55, 52, 52, 47, 47, 43, 43].forEach((note, k) => add('tom', base + 8 + k, 1, note, 0.7 + k * 0.03)); },
    base => { for (const s of [13, 14, 15, 15.5]) add('snare', base + s, 0.5, 0, 0.75); },
  ];
  const fillFor = (bar: number) => fills[mod(bar * 7 + plan.seed, fills.length)];

  for (let bar = 0; bar < bars; bar++) {
    const { section, index } = sectionOf[bar];
    const name = section.name;
    const chord = chords[bar];
    // After the last bar the song goes on at the loop (the first riff bar).
    const following = bar + 1 < bars ? bar + 1 : loopBar;
    const nextChord = chords[following];
    const key = plan.tonic + section.transpose;
    const nextKey = plan.tonic + transpose[following];
    const base = bar * 16;
    const last = index === section.bars - 1;
    const nextSection = sectionOf[following].section;
    const intoChorus = last && nextSection.name === 'chorus';
    const breakBars = name === 'bridge' && plan.bridge === 'break' && index < 4;
    const full = name === 'riff' || name === 'chorus' || name === 'outro' || (name === 'bridge' && !breakBars);

    // ---- drums ----
    const kickless = (name === 'intro' && index < 2) || breakBars;
    for (let b = 0; b < 4; b++) {
      const at = base + b * 4;
      const stop = (name === 'pre' && last && b >= 2) || (name === 'intro' && last && b === 3);
      if (!kickless && !stop) add('kick', at, 1, 0, 1);
      if ((b === 1 || b === 3) && !stop && !(name === 'intro' && index < 2) && !breakBars) {
        add('clap', at, 1, 0, name === 'verse' ? 0.82 : 1);
        if (name === 'chorus' || name === 'riff' || name === 'outro') add('snare', at, 1, 0, 0.42);
      }
      if (!kickless && !stop && !(name === 'intro')) add('ohat', at + 2, 1, 0, name === 'verse' ? 0.55 : 0.82, 0.15);
    }
    if (!breakBars || index >= 2) {
      const sixteenths = full || name === 'pre' || (name === 'intro' && index >= 2);
      for (let s = 0; s < 16; s += sixteenths ? 1 : 2) {
        if (name === 'pre' && last && s >= 8) break;
        add('hat', base + s, 0.5, 0, s % 4 === 0 ? 0.5 : s % 2 === 0 ? 0.34 : 0.22, -0.2);
      }
    }
    if (plan.extras.tamb && (name === 'chorus' || (name === 'riff' && section.round === 1))) {
      for (let s = 0; s < 16; s++) add('tamb', base + s, 0.5, 0, s % 4 === 2 ? 0.7 : s % 2 ? 0.28 : 0.4, 0.4);
    }
    const sectionStart = index === 0 && name !== 'intro' && name !== 'pre' && !breakBars;
    if (sectionStart || (name === 'chorus' && index === 8) || (name === 'bridge' && plan.bridge === 'break' && index === 4)) {
      add('crash', base, 16, 0, 0.9);
      if (plan.extras.orch && (name === 'chorus' || name === 'riff' || name === 'outro')) add('orch', base, 4, key + 12 + chordSemitones(chord)[0], 0.95);
    }
    if (name === 'outro' && index === 4 && plan.extras.orch) add('orch', base, 4, key + 12 + chordSemitones(chord)[0], 0.8);
    // Rolls and fills: the intro's build, the B-melo's roll into the break, a fill at the end of every eight bars.
    if (name === 'intro' && index === 1) roll(base, 12, 16, 1, 0.3, 0.6);
    if (name === 'intro' && last) { roll(base, 0, 8, 1, 0.4, 0.7); roll(base, 8, 12, 0.5, 0.7, 0.95); }
    if (name === 'pre' && index === section.bars - 3) for (let s = 0; s < 16; s += 4) add('snare', base + s, 1, 0, 0.35);
    if (name === 'pre' && index === section.bars - 2) roll(base, 0, 16, 2, 0.35, 0.6);
    if (name === 'pre' && last) { roll(base, 0, 4, 1, 0.6, 0.75); roll(base, 4, 8, 0.5, 0.75, 1); }
    if (name === 'bridge' && plan.bridge === 'break' && index === 6) roll(base, 0, 16, 2, 0.3, 0.55);
    if (name === 'bridge' && last) { roll(base, 0, 8, 1, 0.5, 0.75); roll(base, 8, 16, 0.5, 0.75, 1); }
    if (!intoChorus && !(name === 'bridge' && last) && !(name === 'intro') && (index % 8 === 7 || last) && name !== 'pre') fillFor(bar)(base);
    if (name === 'outro' && last) add('rcrash', base + 8, 8, 0, 0.6);
    if (intoChorus || (name === 'intro' && last) || (name === 'bridge' && last)) add('rcrash', base, 16, 0, 0.75);
    if ((name === 'intro' && index === 2) || (name === 'pre' && index === section.bars - 4) || (name === 'bridge' && index === 4)) add('riser', base, 64 - (name === 'intro' ? 32 : 0), 0, 0.85);

    // ---- bass ----
    if (!(name === 'intro' && index < 2)) {
      const root = bassRoot(chord, key);
      if (breakBars) add('bass', base, 15.5, root, 0.55);
      else if (name === 'pre' && last) for (let e = 0; e < 8; e++) add('bass', base + e, 0.85, root + (e % 2 ? 12 : 0), 0.7 + e * 0.02);
      else {
        const pattern: BassPattern = name === 'verse' && plan.bass === 'gallop' ? 'octave' : plan.bass;
        const notes: [number, number, number][] = [];
        if (pattern === 'gallop') for (let b = 0; b < 4; b++) notes.push([b * 4, 2, root], [b * 4 + 2, 1, root + 12], [b * 4 + 3, 1, root + 12]);
        else if (pattern === 'offbeat') for (let b = 0; b < 4; b++) notes.push([b * 4, 1, root], [b * 4 + 2, 2, root + 12]);
        // R347: the funk bass, syncopated 16ths between the root, its octave and its fifth.
        else if (pattern === 'funk') notes.push([0, 2, root], [3, 1, root + 12], [6, 2, root], [8, 1, root], [10, 1, root + 12], [11, 1, root + 7], [14, 2, root + 12]);
        else for (let e = 0; e < 8; e++) notes.push([e * 2, 2, root + (e % 2 ? 12 : 0)]);
        // Turnaround every fourth bar: the fifth, then a step into the next root (or the push: the next root early).
        if (index % 4 === 3 || (pattern === 'push' && nextChord !== chord)) {
          for (let k = notes.length - 1; k >= 0; k--) if (notes[k][0] >= 12) notes.splice(k, 1);
          const next = bassRoot(nextChord, nextKey);
          if (pattern === 'push') notes.push([12, 2, root + 7], [14, 2, next + 12]);
          else notes.push([12, 2, root + 7], [14, 2, scaleNeighbour(next, next > root ? -1 : 1, nextKey)]);
        }
        for (const [s, length, note] of notes) add('bass', base + s, length * 0.9, note, (s % 4 === 0 ? 1 : 0.86) * (name === 'verse' ? 0.9 : 1));
      }
    }

    // ---- chords ----
    const voice = voicing(chord, center, key);
    center = voice.reduce((sum, note) => sum + note, 0) / voice.length;
    if (name === 'riff' || name === 'chorus' || name === 'outro' || (name === 'bridge' && plan.bridge === 'solo')) {
      for (const s of plan.stab) voice.forEach((note, k) => add('stab', base + s, 1.6, note, 0.85, (k - 1) * 0.35));
    }
    if (name === 'pre' && index >= section.bars / 2) for (const s of [2, 6, 10, 14]) voice.forEach((note, k) => add('stab', base + s, 1.2, note, 0.5, (k - 1) * 0.3));
    if (name === 'intro' || name === 'verse' || breakBars) voice.forEach((note, k) => add('pad', base, 16, note, name === 'intro' ? 0.55 : 0.75, (k - 1) * 0.4));
    if (name === 'pre' || name === 'chorus' || (name === 'bridge')) {
      const lift = name === 'pre' ? Math.floor(index / 4) * 12 : name === 'chorus' ? 12 : 0;
      voice.forEach(note => add('strings', base, 16, note + lift, name === 'pre' ? 0.55 + index * 0.04 : 0.7, 0));
    }
    if (plan.extras.piano && (name === 'verse' || breakBars)) {
      const hits = breakBars ? [0, 6, 10] : [2, 6, 10, 14, ...(index % 2 ? [7] : [])];
      for (const s of hits) [...voice, voice[0] + 12].forEach(note => add('piano', base + s, breakBars ? 6 : 1.6, note, breakBars ? 0.6 : 0.5, -0.25));
    } else if (plan.extras.piano && spec.comp && (name === 'riff' || name === 'pre' || name === 'chorus' || name === 'outro' || (name === 'bridge' && !breakBars))) {
      // R347: the select style's piano comps all through, in syncopated 16ths (two bars that answer each other).
      const hits = index % 2 ? [2, 5, 8, 11, 14] : [0, 3, 6, 10, 12];
      for (const s of hits) [...voice, voice[0] + 12].forEach(note => add('piano', base + s, 1.3, note, name === 'chorus' ? 0.42 : 0.48, -0.25));
    }
    if (plan.extras.bells && name === 'verse' && index >= 8 && index % 2 === 0) for (const s of [4, 10]) add('bell', base + s, 3, voice[2] + 24, 0.32, 0.4);

    // ---- arpeggio and harp ----
    const arpOn = name === 'chorus' || (name === 'pre' && index >= section.bars / 2) || (name === 'intro' && index >= 2) || (name === 'bridge' && !breakBars) || (name === 'riff' && section.round === 1);
    if (arpOn) {
      const tones = [...voice, voice[0] + 12].map(note => note + 12);
      const order = plan.arp === 'up' ? [0, 1, 2, 3] : plan.arp === 'updown' ? [0, 1, 2, 3, 2, 1] : plan.arp === 'broken' ? [0, 2, 1, 3, 2, 1, 3, 2] : [0, 3, 1, 3, 2, 3, 1, 3];
      for (let s = 0; s < 16; s++) add('arp', base + s, 0.9, tones[order[(s + bar * 16) % order.length]] + (plan.arp === 'octaves' && s % 2 ? 12 : 0), name === 'intro' ? 0.5 : 0.75, s % 2 ? 0.5 : -0.5);
    }
    if (plan.extras.harp && ((name === 'intro' && (index === 0 || index === 2)) || (breakBars && index % 2 === 0) || intoChorus)) {
      // A glissando up through the chord in 32nds over one beat (the harp of the old records).
      const at = intoChorus ? base + 8 : base;
      const tones = [...voice, voice[0] + 12, voice[1] + 12, voice[2] + 12, voice[0] + 24, voice[1] + 24];
      tones.forEach((note, k) => add('harp', at + k * 0.5, 6, note, 0.6 + k * 0.03, -0.3 + k * 0.08));
    }

    // ---- the riff ----
    const riffOn = name === 'riff' || name === 'outro' || name === 'intro' || (breakBars && index >= 2);
    if (riffOn && !(name === 'outro' && last)) {
      const tone = name === 'intro' ? 0.25 + index * 0.18 : breakBars ? 0.35 : 1;
      const level = name === 'intro' ? 0.65 + index * 0.08 : breakBars ? 0.55 : 1;
      for (const note of riff) {
        if (Math.floor(note.step / 16) !== bar % 2) continue;
        if (name === 'intro' && last && note.step % 16 >= 12) continue;
        const absolute = base + (note.step % 16);
        const pitch = note.low ? key + 12 + chordSemitones(chord)[0] : riffBase + section.transpose + degreeSemitones(riffRoot(chord) + note.deg, chord);
        const vel = (note.accent ? 1 : note.low ? 0.72 : 0.84) * level;
        const sound = plan.riffSound;
        add('riff', absolute, note.len * 0.88, pitch, vel * (sound === 'saw' ? 0.85 : 1), note.low ? -0.15 : 0.12, { tone });
        if (sound === 'brass' && !note.low) add('brass', absolute, note.len * 0.9, pitch - 12, vel * 0.9, 0, { tone });
        if (sound === 'saw' && !note.low) add('lead', absolute, note.len * 0.9, pitch, vel * 0.7, 0.05, { tone });
        if (plan.extras.bells && section.round === 1 && note.accent && !note.low) add('bell', absolute, 2, pitch + 12, 0.3, 0.4);
      }
    }
  }

  // ---- melodies ----
  for (const section of sections) {
    const start = section.startBar * 16;
    if (section.name === 'verse') {
      const order: [number, number[], number][] = [[0, verseA, 0], [1, verseB, 0], [0, verseA, verseShift], [2, verseC, 0]];
      for (let p = 0; p < section.bars / 2; p++) {
        const [r, line, shift] = order[p % 4];
        const ending = p % 4 === 3 && p === section.bars / 2 - 1 ? contour(rng, verseRhythms[2].length, 'cadence', home + 1, home - 3, home + 5, home + 4) : line;
        sing('vox', start + p * 32, verseRhythms[r], ending, shift + (p >= 4 && p % 4 === 2 ? 1 : 0), 0.8);
      }
    }
    if (section.name === 'pre') {
      for (let p = 0; p < 3; p++) sing('vox', start + p * 32, preRhythm.filter(([at]) => p < 2 || at < 24), preLine, p, 0.8 + p * 0.04);
      // The last two bars: a held note on the top of the dominant chord, climbing into the chorus.
      const absolute = start + 3 * 32;
      const chord = chordAt(absolute);
      const degree = chord === 7 ? 6 : snapToChord(home + 6, chord);
      add('vox', absolute, 26, voxBase + transpose[barOf(absolute)] + degreeSemitones(degree, chord), 0.92, 0, { vowel: 0, glide: -2 });
      lastVox = null;
    }
    if (section.name === 'chorus') {
      const finalChorus = section.round === 2;
      const plan8: [Rhythm, number[], number][] = [
        [hookRhythm, hook, 0], [hookRhythm, hook, hookShift], [hookRhythm, hook, 0], [cadenceRhythm, halfCadence, 0],
        [hookRhythm, hook, 0], [hookRhythm, hook, hookShift], [hookRhythm, hook, 2], [cadenceRhythm, fullCadence, 0],
      ];
      let pushed = false;
      plan8.forEach(([rhythm, line, shift], p) => {
        sing('vox', start + p * 32, rhythm, line, shift, finalChorus ? 1 : 0.95, pushed ? 2 : 0);
        if (finalChorus) sing('lead', start + p * 32, rhythm, line.map(d => d - 7), shift, 0.5, pushed ? 2 : 0);
        pushed = rhythm === hookRhythm && hookEnd === 'push';
        // Brass answers in the singer's breath, after the second and sixth phrases.
        if (p === 1 || p === 5) {
          const absolute = start + p * 32 + 28;
          const chord = chordAt(absolute);
          const key = keyAt(absolute);
          [0, 2, 4].forEach((offset, k) => add('brass', absolute + k, 1, key + 12 + degreeSemitones(rootDegree(chord) + offset, chord), 0.8 + k * 0.05, 0));
        }
      });
    }
    if (section.name === 'bridge' && plan.bridge === 'solo') {
      // A guitar-like synth solo: runs up and down the scale, repeated-note tremolo, bent long notes.
      for (let bar = 0; bar < section.bars; bar++) {
        const absolute = start + bar * 16;
        const chord = chordAt(absolute);
        const base = voxBase + transpose[barOf(absolute)] - 12;
        const root = rootDegree(chord) + 7;
        const kind = bar === section.bars - 1 ? 'hold' : pick(rng, ['run-up', 'run-down', 'tremolo', 'bend']);
        if (kind === 'run-up' || kind === 'run-down') {
          for (let s = 0; s < 12; s++) {
            const degree = kind === 'run-up' ? root - 2 + s : root + 9 - s;
            add('solo', absolute + s, 0.95, base + degreeSemitones(degree, chord), s % 4 === 0 ? 1 : 0.8, 0.1);
          }
          add('solo', absolute + 12, 3.8, base + degreeSemitones(snapToChord(kind === 'run-up' ? root + 10 : root, chord), chord), 0.95, 0.1, { glide: -2 });
        } else if (kind === 'tremolo') {
          const a = base + degreeSemitones(snapToChord(root + 4, chord), chord);
          const b = base + degreeSemitones(snapToChord(root + 7, chord), chord);
          for (let s = 0; s < 16; s++) add('solo', absolute + s, 0.9, s % 2 ? a : b, s % 4 === 0 ? 1 : 0.78, 0.1);
        } else if (kind === 'bend') {
          add('solo', absolute, 7.6, base + degreeSemitones(snapToChord(root + 7, chord), chord), 1, 0.1, { glide: -2 });
          for (let s = 8; s < 16; s += 2) add('solo', absolute + s, 1.8, base + degreeSemitones(root + 7 - (s - 8) / 2, chord), 0.85, 0.1);
        } else {
          add('solo', absolute, 15, base + degreeSemitones(snapToChord(root + 9, chord), chord), 1, 0.1, { glide: -2 });
        }
      }
    }
  }

  events.sort((a, b) => a.start - b.start || a.part.localeCompare(b.part) || a.note - b.note);
  return {
    plan, bars, barSeconds, duration: bars * barSeconds, loopStart: loopBar * barSeconds, loopBar,
    chords, transpose, sections, events,
  };
}

/** Plans and composes in one go. */
export function generateSong(request: SongRequest, usedTitles?: Set<string>): GeneratedSong {
  return composeSong(planSong(request, usedTitles));
}

/** The seed of the `index`-th song of a batch that starts at `base`. */
export const batchSeed = (base: number, index: number) => (Math.imul(base >>> 0, 0x9e3779b1) + Math.imul(index + 1, 0x85ebca6b)) >>> 0;
