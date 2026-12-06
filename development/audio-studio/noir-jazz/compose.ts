/**
 * Neo-noir jazz generator (R290): calm, dark after-midnight tunes for menus, each drawn from a seed. `planTune` picks
 * the mood (tempo, swing, instruments, progressions), key, title and form; `composeTune` writes every note, brush
 * stroke and city sound; `synth.ts` renders them.
 *
 * Form ("full", 64 bars): intro 4 · head A 8 (turnaround) · A 8 (home) · bridge B 8 · A 8 · solo 16 over A · head out
 * A 8 · tag 4 (a turnaround back to the top). The loop goes back to the first A (bar 4). "short" (36 bars) is the
 * intro and the AABA head only. The head melody is a motif (call), its answer, the call again on new chords and a
 * long cadence note, the same each time A comes round; the bridge climbs; the solo improvises over the A changes.
 *
 * Everything is composed here and synthesized by the project: no samples, no melody, title or lyric of a real tune.
 */
import { mulberry32 } from '../eurobeat/eurobeat.ts';
import {
  HEAD_A, HEAD_B, INTRO, PHRYGIAN_TURN, QUALITIES, TAG, TURN, chordName, chordPcs, homeBar, nearestIn, rootPc, scalePcs, scaleStep, voiceChord,
  type Chord,
} from './harmony.ts';
import { MOODS, keyName, pickMood, weighted, type BassId, type BassStyle, type CompId, type DrumKit, type LeadId, type MoodId, type Soloist } from './moods.ts';
import { normalizeTitle, titleId, titleReading, tuneTitle } from './titles.ts';

export type FormName = 'full' | 'short';
export type SectionName = 'intro' | 'head' | 'bridge' | 'solo' | 'out' | 'tag';
export type Part =
  | 'lead' | 'solo' | 'answer' | 'vibes' | 'comp' | 'pad' | 'strings' | 'bass'
  | 'kick' | 'snare' | 'brush' | 'swish' | 'ride' | 'hat' | 'rim' | 'snap' | 'shaker' | 'tom' | 'cymbal'
  | 'siren' | 'thunder' | 'car';
export const MELODIC: readonly Part[] = ['lead', 'solo', 'answer', 'vibes'];
export const PITCHED: readonly Part[] = ['lead', 'solo', 'answer', 'vibes', 'comp', 'pad', 'strings', 'bass'];
export const DRUMS: readonly Part[] = ['kick', 'snare', 'brush', 'swish', 'ride', 'hat', 'rim', 'snap', 'shaker', 'tom', 'cymbal'];
export const CITY: readonly Part[] = ['siren', 'thunder', 'car'];

/** What to generate: the seed, and optionally a mood, form or tempo to force, or the title to keep. */
export interface TuneRequest { seed: number; mood?: MoodId; form?: FormName; bpm?: number; title?: string; jp?: string }

export interface SectionPlan {
  name: SectionName;
  bars: number;
  /** One or two chords a bar. */
  chords: Chord[][];
  /** Which time this section comes round (the three heads of AABA are 1, 2, 3). */
  round: number;
}

export interface TunePlan {
  request: TuneRequest;
  id: string;
  title: string;
  jp: string;
  seed: number;
  mood: MoodId;
  form: FormName;
  bpm: number;
  /** Off-beat eighth position in beats (0.5 straight). */
  swing: number;
  /** MIDI note of the minor tonic in the bass octave. */
  tonic: number;
  key: string;
  lead: LeadId;
  /** The second horn that answers the lead (when the answer colour is on). */
  answerHorn: LeadId;
  comp: CompId;
  bass: BassId;
  bassStyle: { head: BassStyle; solo: BassStyle };
  drums: DrumKit;
  soloist: Soloist;
  progA: string;
  progB: string;
  colours: { vibes: boolean; strings: boolean; pad: boolean; answer: boolean };
  ambience: { rain: number; vinyl: number; city: number; siren: boolean; thunder: boolean; car: number };
  space: { room: number; damp: number; echo: number; wow: number };
  sections: SectionPlan[];
}

/**
 * One note or hit: seconds from the start, MIDI note (drums 0), velocity, pan. `glide`: semitones the pitch starts
 * away and slides in (scoops, legato); `fall`: semitones it drops at the end (fall-offs); `vib`: vibrato depth in
 * semitones; `tone`: a 0..1 colour some sounds use (brush stroke length, cymbal swell, distance).
 */
export interface TuneEvent { part: Part; start: number; dur: number; note: number; vel: number; pan: number; glide?: number; fall?: number; vib?: number; tone?: number }

export interface GeneratedTune {
  plan: TunePlan;
  bars: number;
  beatSeconds: number;
  barSeconds: number;
  duration: number;
  /** Where the file loops back to (the first head), seconds and bar. */
  loopStart: number;
  loopBar: number;
  sections: (SectionPlan & { startBar: number })[];
  events: TuneEvent[];
}

/** Melody range of each lead instrument (MIDI, sounding) and its centre. */
export const LEAD_RANGE: Record<LeadId | 'keys', { low: number; high: number; center: number }> = {
  tenor: { low: 48, high: 75, center: 61 },
  trumpet: { low: 58, high: 82, center: 69 },
  vibes: { low: 60, high: 86, center: 72 },
  synth: { low: 57, high: 84, center: 69 },
  keys: { low: 60, high: 86, center: 72 },
};
export const BASS_RANGE = { low: 28, high: 52 };

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const range = (rng: () => number, [low, high]: readonly [number, number]) => low + (high - low) * rng();
const mod12 = (value: number) => ((value % 12) + 12) % 12;

/** Seed of the n-th tune of a batch (spread so neighbours differ). */
export const batchSeed = (base: number, index: number) => (Math.imul(base ^ 0x2c1b3c6d, 0x297a2d39) + Math.imul(index + 1, 0x9e3779b1)) >>> 0;

/** The showcase (`npm run noir` with no option): one tune of each mood, always the same. */
export const SHOWCASE: readonly TuneRequest[] = (['smoke', 'rain', 'neon', 'velvet'] as const).map((mood, index) => ({ seed: batchSeed(290, index), mood }));

/** Plans a tune: every choice drawn from the seed (forced ones still draw, so forcing what the seed picks changes nothing). */
export function planTune(request: TuneRequest, used: Set<string> = new Set()): TunePlan {
  const rng = mulberry32(request.seed ^ 0x6e6f6972);
  const drawnMood = pickMood(rng);
  const mood = request.mood ?? drawnMood;
  const style = MOODS[mood];
  const drawnBpm = Math.round(range(rng, style.bpm));
  const bpm = request.bpm ?? drawnBpm;
  const swing = +range(rng, style.swing).toFixed(3);
  const tonicPc = pick(rng, style.keys);
  const tonic = tonicPc + (tonicPc + 36 <= 43 ? 36 : 24);
  const drawnForm: FormName = rng() < 0.8 ? 'full' : 'short';
  const form = request.form ?? drawnForm;
  const lead = weighted(rng, style.leads);
  const comp = weighted(rng, style.comps);
  const bass = weighted(rng, style.basses);
  const soloist = weighted(rng, style.soloists.filter(([who]) => who !== 'vibes' || lead !== 'vibes'));
  const progA = pick(rng, style.headA);
  const progB = pick(rng, style.headB);
  const colours = {
    vibes: rng() < style.colours.vibes && lead !== 'vibes',
    strings: rng() < style.colours.strings,
    pad: rng() < style.colours.pad,
    answer: rng() < style.colours.answer,
  };
  const ambience = {
    rain: +range(rng, style.ambience.rain).toFixed(2),
    vinyl: +range(rng, style.ambience.vinyl).toFixed(2),
    city: +range(rng, style.ambience.city).toFixed(2),
    siren: rng() < style.ambience.siren,
    thunder: rng() < style.ambience.thunder && style.ambience.rain[1] >= 0.5,
    car: rng() < style.ambience.car ? 1 + Math.floor(rng() * 2) : 0,
  };
  const noirHome = rng() < 0.5;
  const titleRng = mulberry32(request.seed ^ 0x5bd1e995);
  const named = request.title ? { title: request.title, jp: request.jp ?? titleReading(request.title) } : tuneTitle(titleRng, used);
  if (request.title) used.add(normalizeTitle(request.title));

  // The sections: A's eighth bar turns back to the top or comes home; B and the solo use their own chords.
  const phrygianHead = progA === 'phrygian' || progA === 'dorian';
  const a = HEAD_A[progA].map(bar => [...bar]);
  const ending = (turn: boolean) => [...(turn ? (phrygianHead ? PHRYGIAN_TURN : TURN) : homeBar(noirHome))];
  const head = (turn: boolean) => [...a, ending(turn)];
  const sections: SectionPlan[] = [
    { name: 'intro', bars: 4, chords: INTRO[phrygianHead ? 'phrygian' : 'plain'].map(bar => [...bar]), round: 1 },
    { name: 'head', bars: 8, chords: head(true), round: 1 },
    { name: 'head', bars: 8, chords: head(false), round: 2 },
    { name: 'bridge', bars: 8, chords: HEAD_B[progB].map(bar => [...bar]), round: 1 },
    { name: 'head', bars: 8, chords: head(true), round: 3 },
  ];
  if (form === 'full') {
    sections.push(
      { name: 'solo', bars: 8, chords: head(true), round: 1 },
      { name: 'solo', bars: 8, chords: head(true), round: 2 },
      { name: 'out', bars: 8, chords: head(false), round: 1 },
      { name: 'tag', bars: 4, chords: TAG.map(bar => [...bar]), round: 1 },
    );
  }
  return {
    request, id: titleId(named.title), title: named.title, jp: named.jp, seed: request.seed, mood, form, bpm, swing, tonic,
    key: keyName(tonic), lead, answerHorn: lead === 'trumpet' ? 'tenor' : 'trumpet', comp, bass, bassStyle: { ...style.bassStyle },
    drums: style.drums, soloist, progA, progB, colours, ambience, space: { ...style.space }, sections,
  };
}

// ------------------------------------------------------------------ melody material

/** A note of a rhythm: position and length in beats from the phrase start (two bars = 8 beats). */
type Cell = readonly [number, number];

/** Two-bar calls: sparse, with long notes and rests. */
const CALLS: readonly (readonly Cell[])[] = [
  [[0.5, 0.5], [1, 2.5], [4, 0.5], [4.5, 0.5], [5, 2.5]],
  [[0, 3], [3.5, 0.5], [4, 1], [5, 2.5]],
  [[1, 0.5], [1.5, 0.5], [2, 2], [4.5, 0.5], [5, 0.5], [5.5, 2]],
  [[0, 1.5], [1.5, 0.5], [2, 4]],
  [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 2.5], [5, 0.5], [5.5, 2]],
  [[0, 4], [4.5, 1], [5.5, 0.5], [6, 1.5]],
  [[1.5, 0.5], [2, 1], [3, 1], [4, 3.5]],
  [[0, 2 / 3], [2 / 3, 2 / 3], [4 / 3, 8 / 3], [4.5, 0.5], [5, 2.5]],
  [[0.5, 1], [1.5, 0.5], [2, 1], [3, 1], [4, 0.5], [4.5, 3]],
  [[0, 1], [1, 1], [2, 1], [3, 3]],
  [[0, 2], [2, 2], [4, 3.5]],
];
/** Two-bar answers: shorter, often after a rest. */
const ANSWERS: readonly (readonly Cell[])[] = [
  [[0.5, 0.5], [1, 0.5], [1.5, 0.5], [2, 4]],
  [[1, 1], [2, 1], [3, 3]],
  [[0, 0.5], [0.5, 3.5], [5.5, 0.5], [6, 1.5]],
  [[2, 0.5], [2.5, 0.5], [3, 3]],
  [[0, 2], [2, 0.5], [2.5, 0.5], [3, 3]],
  [[0.5, 0.5], [1, 1], [2, 0.5], [2.5, 3]],
  [[1, 4]],
];
/** Two-bar cadences: the A section's last long note. */
const CADENCES: readonly (readonly Cell[])[] = [
  [[0, 1], [1, 1], [2, 5]],
  [[0.5, 0.5], [1, 0.5], [1.5, 5.5]],
  [[0, 6.5]],
  [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 5]],
  [[1, 0.5], [1.5, 0.5], [2, 5]],
];

/** Picks a rhythm, sparser ones more often when the mood is sparse. */
function pickRhythm(rng: () => number, pool: readonly (readonly Cell[])[], density: number): readonly Cell[] {
  return weighted(rng, pool.map(cells => [cells, density >= 0.5 ? 1 + cells.length * (density - 0.5) : 1 / cells.length ** (1 - density)] as const));
}

/** A contour: scale steps from note to note. Noir lines leap up then sigh down stepwise. */
function contour(rng: () => number, count: number): number[] {
  const steps = [0];
  let direction = rng() < 0.65 ? -1 : 1;
  for (let i = 1; i < count; i++) {
    if (i === 1 && rng() < 0.45) {
      const leap = rng() < 0.75 ? 3 + Math.floor(rng() * 3) : -(3 + Math.floor(rng() * 2));
      steps.push(leap);
      direction = -Math.sign(leap);
      continue;
    }
    const roll = rng();
    steps.push(roll < 0.12 ? 0 : roll < 0.74 ? direction : roll < 0.88 ? 2 * direction : -direction);
    if (rng() < 0.22) direction = -direction;
    if (rng() < 0.18) direction = -1;
  }
  return steps;
}

interface Motif { rhythm: readonly Cell[]; steps: number[]; offset: number }
const motif = (rng: () => number, rhythm: readonly Cell[], offset: number): Motif => ({ rhythm, steps: contour(rng, rhythm.length), offset });

/** An answer: the call's contour turned upside down, or a new one. */
const answerTo = (rng: () => number, call: Motif, rhythm: readonly Cell[], offset: number): Motif =>
  rng() < 0.4 && rhythm.length === call.rhythm.length ? { rhythm, steps: call.steps.map(step => -step), offset } : motif(rng, rhythm, offset);

// ------------------------------------------------------------------ composing

interface Context {
  plan: TunePlan;
  rng: () => number;
  events: TuneEvent[];
  beat: number;
  bar: number;
  tonicPc: number;
  /** Chord sounding at an absolute beat. */
  chordAt: (beat: number) => Chord;
  sectionAt: (beat: number) => { name: SectionName; round: number; startBar: number; bars: number };
  /** Seconds of a position in beats, with the swing applied to off-beat eighths. */
  time: (beat: number) => number;
  /** Gaussian-ish jitter in seconds. */
  jitter: (amount: number) => number;
}

/** Swing: off-beat eighths fall at `swing` of the beat; 16ths between scale with it. */
export function swingBeat(position: number, swing: number): number {
  const whole = Math.floor(position + 1e-9);
  const fraction = position - whole;
  if (Math.abs(fraction - 0.5) < 1e-6) return whole + swing;
  if (Math.abs(fraction - 0.25) < 1e-6) return whole + swing / 2;
  if (Math.abs(fraction - 0.75) < 1e-6) return whole + swing + (1 - swing) / 2;
  return position;
}

/** Strong positions in a bar: beats 1 and 3, where the melody lands on chord tones. */
const strong = (beatInBar: number) => Math.abs(beatInBar - Math.round(beatInBar)) < 1e-6 && Math.round(beatInBar) % 2 === 0;

/**
 * Realizes a motif from an absolute beat: the first note on a chord tone near the target register, then the
 * contour along the chord scales; strong, long and last notes land on chord tones (colours included).
 */
function realize(ctx: Context, m: Motif, startBeat: number, target: number, range: { low: number; high: number }): { beat: number; dur: number; note: number }[] {
  const notes: { beat: number; dur: number; note: number }[] = [];
  let previous = 0;
  m.rhythm.forEach(([position, length], index) => {
    const beat = startBeat + position;
    const chord = ctx.chordAt(beat);
    const tones = chordPcs(chord, ctx.tonicPc);
    const scale = scalePcs(chord, ctx.tonicPc);
    let note: number;
    if (index === 0) note = nearestIn(target + m.offset, tones);
    else {
      note = scaleStep(previous, m.steps[index], scale);
      const landing = strong(beat % 4) || length >= 1.5 || index === m.rhythm.length - 1;
      if (landing && !tones.includes(mod12(note))) note = nearestIn(note, tones, Math.sign(m.steps[index]) || -1);
    }
    while (note > range.high) note -= 12;
    while (note < range.low) note += 12;
    // No leap wider than a major sixth inside a phrase.
    if (index > 0 && Math.abs(note - previous) > 9) note += note > previous ? -12 : 12;
    if (note > range.high || note < range.low) note = nearestIn(Math.max(range.low + 2, Math.min(range.high - 2, previous)), tones);
    // A long note held into the next chord sits on a tone both chords share, or stops at the change.
    let dur = length;
    const spanned = [chord];
    for (let at = Math.floor(beat / 2) * 2 + 2; at < beat + length - 0.25; at += 2) {
      const other = ctx.chordAt(at), last = spanned[spanned.length - 1];
      if (other.root !== last.root || other.quality !== last.quality) spanned.push(other);
    }
    if (spanned.length > 1) {
      const common = tones.filter(pc => spanned.every(other => chordPcs(other, ctx.tonicPc).includes(pc)));
      const shared = common.length ? nearestIn(note, common) : NaN;
      if (Math.abs(shared - note) <= 2 && shared <= range.high && shared >= range.low) note = shared;
      else if (!common.includes(mod12(note))) {
        for (let at = Math.floor(beat / 2) * 2 + 2; at < beat + length; at += 2) {
          const other = ctx.chordAt(at);
          if (other.root !== chord.root || other.quality !== chord.quality) { dur = Math.max(0.5, at - beat + 0.25); break; }
        }
      }
    }
    notes.push({ beat, dur, note });
    previous = note;
  });
  return notes;
}

/** Lead articulation: scoops into long notes, fall-offs at phrase ends, vibrato on held sax notes. */
function playLine(ctx: Context, part: Part, instrument: LeadId | 'keys', notes: { beat: number; dur: number; note: number }[], level: number, phraseEnd = true): void {
  const { rng, plan } = ctx;
  const laid = MOODS[plan.mood].laidBack;
  const horn = instrument === 'tenor' || instrument === 'trumpet';
  const top = Math.max(...notes.map(note => note.note));
  notes.forEach((note, index) => {
    const start = Math.max(0, ctx.time(note.beat) + laid + ctx.jitter(0.012));
    const end = ctx.time(note.beat + note.dur) + laid;
    const last = index === notes.length - 1;
    const seconds = Math.max(0.12, (end - start) * (last ? 0.96 : 0.93));
    const arc = 0.82 + 0.18 * (note.note - top + 12) / 12;
    const ghost = note.dur <= 0.5 && !strong(note.beat % 4) ? 0.82 : 1;
    const event: TuneEvent = { part, start, dur: seconds, note: note.note, vel: Math.min(1, level * arc * ghost * (0.92 + 0.12 * rng())), pan: part === 'lead' || part === 'solo' ? 0.04 : part === 'answer' ? -0.32 : 0.3 };
    if (horn && note.dur >= 1.5 && rng() < (instrument === 'tenor' ? 0.55 : 0.35)) event.glide = -(1 + Math.floor(rng() * 2));
    if (instrument === 'synth' && index > 0 && Math.abs(note.note - notes[index - 1].note) <= 5 && rng() < 0.6) event.glide = notes[index - 1].note - note.note;
    if (horn && last && phraseEnd && note.dur >= 1 && rng() < 0.3) event.fall = 1 + Math.floor(rng() * 2.5);
    if (seconds > 0.6) event.vib = instrument === 'tenor' ? 0.16 : instrument === 'trumpet' ? 0.05 : instrument === 'synth' ? 0.12 : 0;
    ctx.events.push(event);
  });
}

/** The head melody: call, answer, the call again (on the next chords) and the cadence; the same every time A comes. */
function headMelody(ctx: Context, startBar: number, material: { call: Motif; answer: Motif; cadence: Motif; again: Motif }, level: number): void {
  const plan = ctx.plan;
  const range = LEAD_RANGE[plan.lead];
  const c = range.center;
  const at = (bar: number) => (startBar + bar) * 4;
  playLine(ctx, 'lead', plan.lead, realize(ctx, material.call, at(0), c + 2, range), level);
  playLine(ctx, 'lead', plan.lead, realize(ctx, material.answer, at(2), c - 1, range), level * 0.95);
  playLine(ctx, 'lead', plan.lead, realize(ctx, material.again, at(4), c + 3, range), level);
  playLine(ctx, 'lead', plan.lead, realize(ctx, material.cadence, at(6), c - 2, range), level * 0.92);
}

/** An improvised two-bar phrase: a rest, a line of eighths, triplets and quarters along the scales, a long last note. */
function soloPhrase(ctx: Context, density: number): Cell[] {
  const { rng } = ctx;
  const cells: Cell[] = [];
  let position = rng() < 0.6 ? 0.5 * Math.floor(rng() * 3) : 0;
  const stop = 5.5 + rng() * 1.5;
  while (position < stop) {
    const roll = rng();
    if (roll < density * 0.75) { cells.push([position, 0.5]); position += 0.5; }
    else if (roll < density * 0.75 + 0.1 && Math.abs(position - Math.round(position)) < 1e-6) {
      for (let k = 0; k < 3; k++) cells.push([position + k / 3, 1 / 3]);
      position += 1;
    } else { cells.push([position, 1]); position += 1; }
  }
  const lastLength = Math.max(1, 7.5 - position);
  cells.push([position, lastLength]);
  return cells;
}

function soloLine(ctx: Context, startBar: number, bars: number, soloist: Soloist, level: number): void {
  const { rng, plan } = ctx;
  const instrument: LeadId | 'keys' = soloist === 'lead' ? plan.lead : soloist === 'vibes' ? 'vibes' : 'keys';
  const range = LEAD_RANGE[instrument];
  const density = MOODS[plan.mood].density;
  let target = range.center;
  for (let bar = 0; bar < bars; bar += 2) {
    const sparse = density < 0.4 || bar % 8 === 6;
    const rhythm = sparse ? pickRhythm(rng, CALLS, density) : soloPhrase(ctx, density);
    const m = motif(rng, rhythm, 0);
    // Runs: keep a direction for a few notes, then turn.
    let direction = rng() < 0.5 ? 1 : -1;
    m.steps = m.steps.map((step, index) => {
      if (index === 0) return 0;
      if (index % (3 + Math.floor(rng() * 3)) === 0) direction = -direction;
      return rng() < 0.82 ? direction : 2 * direction;
    });
    // The solo builds: higher in its second half.
    target = range.center + (bar >= bars / 2 ? 4 : 0) + Math.round((rng() - 0.5) * 6);
    const notes = realize(ctx, m, (startBar + bar) * 4, target, range);
    // A blue note (the flat fifth) passing now and then.
    for (let i = 1; i < notes.length - 1; i++) {
      if (notes[i].dur <= 0.5 && rng() < 0.08) {
        const blue = nearestIn(notes[i].note, [mod12(ctx.tonicPc + 6)]);
        if (Math.abs(blue - notes[i].note) <= 1) notes[i].note = blue;
      }
    }
    playLine(ctx, 'solo', instrument, notes, level * (bar >= bars / 2 ? 1.04 : 0.96));
  }
}

/** Short answers (second horn or vibes) where the lead rests or holds for two beats or more. */
function answers(ctx: Context, part: Part, instrument: LeadId, from: number, to: number, chance: number, level: number): void {
  const { rng } = ctx;
  const lead = ctx.events.filter(event => event.part === 'lead' && event.start >= ctx.time(from) - 0.01 && event.start < ctx.time(to));
  const range = LEAD_RANGE[instrument];
  for (let i = 0; i < lead.length; i++) {
    const note = lead[i];
    const next = lead[i + 1]?.start ?? ctx.time(to);
    const holdBeats = (next - note.start) / ctx.beat;
    if (holdBeats < 3 || rng() > chance) continue;
    const startBeat = Math.ceil(note.start / ctx.beat + 1.5);
    const rhythm: Cell[] = pick(rng, [[[0, 0.5], [0.5, 0.5], [1, 1.5]], [[0.5, 0.5], [1, 0.5], [1.5, 1.5]], [[0, 1], [1, 2]], [[0, 0.5], [0.5, 0.5], [1, 0.5], [1.5, 1.5]]]);
    const m: Motif = { rhythm, steps: [0, ...rhythm.slice(1).map(() => (rng() < 0.7 ? -1 : 1))], offset: 0 };
    if (startBeat + 3 > to || ctx.time(startBeat) + 2.5 * ctx.beat > next + ctx.beat) continue;
    const notes = realize(ctx, m, startBeat, range.center + (part === 'vibes' ? 3 : -2), range);
    playLine(ctx, part, instrument, notes, level, false);
  }
}

/** Comping: rootless voicings with voice leading; the rhythm depends on the mood. */
function comp(ctx: Context, section: SectionPlan & { startBar: number }, intensity: number, voicingState: { comp: number[] | null; pad: number[] | null; strings: number[] | null }): void {
  const { rng, plan } = ctx;
  const piano = plan.comp === 'piano';
  for (let bar = 0; bar < section.bars; bar++) {
    const chords = section.chords[bar];
    chords.forEach((chord, slot) => {
      const slotBeats = 4 / chords.length;
      const beat0 = (section.startBar + bar) * 4 + slot * slotBeats;
      const voicing = voiceChord(chord, ctx.tonicPc, voicingState.comp, { low: 50, high: 76, size: 4, center: 62 });
      voicingState.comp = voicing;
      // Hits: [position in the slot (beats), length (beats), level].
      let hits: [number, number, number][];
      if (section.name === 'intro' && plan.mood === 'rain' && piano) {
        hits = [];
        const arpeggio = [...voicing, voicing[1] + 12];
        for (let k = 0; k < slotBeats * 2; k++) hits.push([k * 0.5, slotBeats - k * 0.5, 0.75]);
        hits.forEach((hit, k) => {
          const note = arpeggio[k % arpeggio.length];
          ctx.events.push({ part: 'comp', start: ctx.time(beat0 + hit[0]) + ctx.jitter(0.008), dur: hit[1] * ctx.beat, note, vel: 0.5 * intensity * (0.9 + 0.2 * rng()), pan: (note - 62) / 40 });
        });
        return;
      }
      switch (plan.mood) {
        case 'smoke': hits = [[0, slotBeats, 0.6]]; if (slotBeats === 4 && rng() < 0.3) hits.push([2.5, 1.5, 0.4]); break;
        case 'rain': hits = [[0, slotBeats * 0.85, 0.62]]; if (slotBeats === 4 && rng() < 0.35) hits.push([2.5, 1.2, 0.4]); break;
        case 'neon': hits = slotBeats === 4 ? pick(rng, [[[0, 0.6, 0.55], [1.5, 0.4, 0.45], [3.5, 0.4, 0.4]], [[0.5, 0.5, 0.5], [2.5, 0.6, 0.45]], [[0, 1.5, 0.5], [2.5, 0.5, 0.42]]]) : [[0, 0.6, 0.5]]; break;
        default: hits = slotBeats === 4 ? pick(rng, [[[0, 0.5, 0.55], [1.5, 1.5, 0.5]], [[1, 0.5, 0.5], [2.5, 1, 0.48]], [[0, 1.5, 0.55], [3.5, 0.5, 0.45]], [[1.5, 0.5, 0.5], [3, 1, 0.45]]]) : [[0, 1, 0.55]];
      }
      if (section.name === 'intro' || section.name === 'tag') hits = hits.slice(0, 1);
      for (const [position, length, level] of hits) {
        const roll = piano && (plan.mood === 'rain' || plan.mood === 'smoke') && position === 0 ? 0.022 + rng() * 0.02 : 0;
        voicing.forEach((note, k) => ctx.events.push({
          part: 'comp', start: Math.max(0, ctx.time(beat0 + position) + k * roll + ctx.jitter(0.006)),
          dur: Math.max(0.15, length * ctx.beat - k * roll), note, vel: level * intensity * (0.9 + 0.2 * rng()) * (k === voicing.length - 1 ? 1.08 : 1), pan: (note - 62) / 40,
        }));
      }
      if (plan.colours.pad && section.name !== 'intro') {
        const pad = voiceChord(chord, ctx.tonicPc, voicingState.pad, { low: 53, high: 79, size: 4, center: 66 });
        voicingState.pad = pad;
        pad.forEach((note, k) => ctx.events.push({ part: 'pad', start: ctx.time(beat0), dur: slotBeats * ctx.beat + 0.25, note, vel: 0.55 * intensity, pan: k % 2 ? 0.45 : -0.45 }));
      }
      if (plan.colours.strings && (section.name === 'bridge' || section.name === 'out' || section.name === 'solo' || (section.name === 'head' && section.round === 3))) {
        const strings = voiceChord(chord, ctx.tonicPc, voicingState.strings, { low: 62, high: 86, size: 3, center: 74 });
        voicingState.strings = strings;
        strings.forEach((note, k) => ctx.events.push({ part: 'strings', start: ctx.time(beat0), dur: slotBeats * ctx.beat + 0.3, note, vel: 0.5 * intensity, pan: (k - 1) * 0.4 }));
      }
    });
  }
}

/** The bass line of a section. */
function bassLine(ctx: Context, section: SectionPlan & { startBar: number }, style: BassStyle, state: { last: number }, nextChord: Chord): void {
  const { rng, plan } = ctx;
  const place = (pc: number, near: number) => {
    let note = nearestIn(near, [pc]);
    while (note < BASS_RANGE.low) note += 12;
    while (note > BASS_RANGE.high - 4) note -= 12;
    return note;
  };
  const push = (beat: number, beats: number, note: number, vel: number, glide?: number) => {
    const event: TuneEvent = { part: 'bass', start: Math.max(0, ctx.time(beat) + ctx.jitter(0.006) - (style === 'walk' ? 0.004 : 0)), dur: Math.max(0.12, beats * ctx.beat * 0.96), note, vel: vel * (0.92 + 0.14 * rng()), pan: -0.05 };
    if (glide) event.glide = glide;
    ctx.events.push(event);
    state.last = note;
  };
  for (let bar = 0; bar < section.bars; bar++) {
    const chords = section.chords[bar];
    const beat0 = (section.startBar + bar) * 4;
    const following = bar + 1 < section.bars ? section.chords[bar + 1][0] : nextChord;
    const nextRoot = rootPc(following, ctx.tonicPc);
    if (style === 'long' || section.name === 'intro') {
      chords.forEach((chord, slot) => {
        const root = place(rootPc(chord, ctx.tonicPc), state.last);
        const beats = 4 / chords.length;
        if (beats === 4 && rng() < 0.3 && section.name !== 'intro') {
          push(beat0, 2.5, root, 0.8);
          push(beat0 + 2.5, 1.5, place(mod12(rootPc(chord, ctx.tonicPc) + 7), root), 0.6);
        } else push(beat0 + slot * beats, beats, root, 0.82);
      });
    } else if (style === 'two') {
      chords.forEach((chord, slot) => {
        const pc = rootPc(chord, ctx.tonicPc);
        const root = place(pc, state.last);
        if (chords.length === 2) { push(beat0 + slot * 2, 2, root, 0.82); return; }
        push(beat0, 2, root, 0.84);
        const second = rng() < 0.5 ? place(mod12(pc + 7), root) : place(mod12(nextRoot + (rng() < 0.5 ? 1 : -1)), root);
        push(beat0 + 2, 2, second, 0.7);
      });
    } else if (style === 'walk') {
      const notes: number[] = [];
      const first = chords[0];
      notes[0] = place(rootPc(first, ctx.tonicPc), state.last);
      // The approach on beat 4: a semitone above or below the next root, its fifth, or a scale step.
      const next = place(nextRoot, notes[0]);
      const roll = rng();
      const approach = roll < 0.5 ? next + (rng() < 0.5 ? 1 : -1) : roll < 0.7 ? next + 7 - (next + 7 > BASS_RANGE.high ? 12 : 0) : scaleStep(next, rng() < 0.5 ? 1 : -1, scalePcs(chords[chords.length - 1], ctx.tonicPc));
      if (chords.length === 2) {
        notes[2] = place(rootPc(chords[1], ctx.tonicPc), notes[0]);
        notes[1] = rng() < 0.5 ? notes[2] + (notes[2] > notes[0] ? -1 : 1) : nearestIn(Math.round((notes[0] + notes[2]) / 2), chordPcs(first, ctx.tonicPc));
      } else {
        // Beat 2 on the third or fifth, heading for the approach note; beat 3 a scale step on.
        const triad = QUALITIES[first.quality].tones.slice(1, 3).map(tone => mod12(rootPc(first, ctx.tonicPc) + tone));
        const direction = approach >= notes[0] ? 1 : -1;
        notes[1] = nearestIn(notes[0] + direction * (3 + Math.floor(rng() * 2)), triad, direction);
        notes[2] = scaleStep(notes[1], direction * (rng() < 0.7 ? 1 : 2), scalePcs(first, ctx.tonicPc));
        if (notes[2] === approach) notes[2] = scaleStep(notes[1], -direction, scalePcs(first, ctx.tonicPc));
      }
      notes[3] = approach;
      for (let k = 0; k < 4; k++) {
        let note = notes[k];
        while (note < BASS_RANGE.low) note += 12;
        while (note > BASS_RANGE.high) note -= 12;
        push(beat0 + k, 1, note, k === 0 ? 0.86 : 0.74);
        // A swung ghost note ("da-dum") now and then.
        if (k > 0 && k < 3 && rng() < 0.12) ctx.events.push({ part: 'bass', start: ctx.time(beat0 + k + 0.5), dur: 0.12, note, vel: 0.32, pan: -0.05 });
      }
    } else {
      // pulse: root on 1, the octave or fifth on the "and" of 2, root on 3, a scale neighbour on the "and" of 4.
      chords.forEach((chord, slot) => {
        const pc = rootPc(chord, ctx.tonicPc);
        const root = place(pc, state.last);
        if (chords.length === 2) { push(beat0 + slot * 2, 1.5, root, 0.8, rng() < 0.3 ? -2 : undefined); push(beat0 + slot * 2 + 1.5, 0.5, root + 12 > BASS_RANGE.high ? root : root + 12, 0.55); return; }
        push(beat0, 1.5, root, 0.82);
        push(beat0 + 1.5, 0.5, rng() < 0.5 && root + 12 <= BASS_RANGE.high ? root + 12 : place(mod12(pc + 7), root), 0.6);
        push(beat0 + 2, 1.5, root, 0.76);
        const neighbour = scaleStep(place(nextRoot, root), rng() < 0.5 ? 1 : -1, scalePcs(chord, ctx.tonicPc));
        push(beat0 + 3.5, 0.5, neighbour, 0.6, rng() < 0.4 ? -1 : undefined);
      });
    }
  }
}

/** Drums of a section. `intensity` scales the velocities; the last bar before the bridge and the solo gets a fill. */
function drums(ctx: Context, section: SectionPlan & { startBar: number }, intensity: number, fillBefore: boolean): void {
  const { rng, plan } = ctx;
  const hit = (part: Part, beat: number, vel: number, pan = 0, dur = 0.5, tone?: number) => {
    const event: TuneEvent = { part, start: Math.max(0, ctx.time(beat) + ctx.jitter(0.005)), dur, note: 0, vel: Math.min(1, vel * intensity * (0.88 + 0.24 * rng())), pan };
    if (tone !== undefined) event.tone = tone;
    ctx.events.push(event);
  };
  const intro = section.name === 'intro';
  for (let bar = 0; bar < section.bars; bar++) {
    const b = (section.startBar + bar) * 4;
    const lastBar = bar === section.bars - 1;
    switch (plan.drums) {
      case 'brush':
        if (intro && bar < 2) break;
        hit('swish', b, 0.7, -0.25, 2 * ctx.beat, 1);
        hit('swish', b + 2, 0.62, 0.25, 2 * ctx.beat, 1);
        if (!intro) {
          hit('brush', b + 2, 0.55, 0.1);
          hit('hat', b + 1, 0.3, 0.3); hit('hat', b + 3, 0.34, 0.3);
          if (bar % 2 === 0) hit('kick', b, 0.4);
          if (rng() < 0.15) hit('tom', b + 3, 0.35, -0.3, 1.2);
        }
        break;
      case 'ballad':
        if (intro) break;
        for (let k = 0; k < 4; k++) hit('swish', b + k, k % 2 ? 0.5 : 0.62, k % 2 ? 0.3 : -0.3, ctx.beat, 0.5);
        hit('brush', b + 1, 0.5, 0.1); hit('brush', b + 3, 0.55, 0.1);
        if (bar % 2 === 0 && section.name !== 'solo') hit('kick', b, 0.3);
        if (section.name === 'solo') { for (const p of [0, 1, 1.5, 2, 3, 3.5]) hit('ride', b + p, p % 1 ? 0.35 : 0.5, 0.35); hit('hat', b + 1, 0.3, 0.3); hit('hat', b + 3, 0.3, 0.3); }
        break;
      case 'machine':
        if (intro) { for (let k = 0; k < 8; k++) if (bar >= 2) hit('shaker', b + k * 0.5, k % 2 ? 0.45 : 0.3, 0.3, 0.2); break; }
        hit('kick', b, 0.8);
        if (rng() < 0.6) hit('kick', b + 2.5, 0.55);
        if (rng() < 0.25) hit('kick', b + 1.5, 0.45);
        hit('snare', b + 2, 0.7, 0.05, 1);
        for (let k = 0; k < 8; k++) hit('shaker', b + k * 0.5, k % 2 ? 0.5 : 0.32, 0.3, 0.2);
        if (rng() < 0.35) hit('rim', b + 3.5, 0.5, -0.25);
        if (section.name === 'solo' || section.name === 'bridge') hit('hat', b + 1, 0.3, 0.35);
        break;
      default: // ride
        if (intro) { if (bar >= 2) { hit('snap', b + 1, 0.6, 0.35); hit('snap', b + 3, 0.65, 0.35); } break; }
        for (const p of [0, 1, 1.5, 2, 3, 3.5]) hit('ride', b + p, p % 1 ? 0.38 : p % 2 ? 0.58 : 0.5, 0.35);
        hit('hat', b + 1, 0.42, 0.2); hit('hat', b + 3, 0.45, 0.2);
        if (section.name === 'head' || section.name === 'out') { hit('snap', b + 1, 0.55, -0.35); hit('snap', b + 3, 0.6, -0.35); }
        hit('kick', b, 0.25); if (rng() < 0.5) hit('kick', b + 2, 0.22);
        for (const p of [0.5, 1.5, 2.5, 3.5]) if (rng() < 0.18) hit('snare', b + p, 0.22, 0.1, 0.2);
    }
    // Fills into the bridge and the solo: a soft brush drag and a cymbal swell into the downbeat.
    if (lastBar && fillBefore && plan.drums !== 'machine') {
      for (let k = 0; k < 3; k++) hit(plan.drums === 'ride' ? 'snare' : 'brush', b + 3 + k / 3, 0.35 + 0.1 * k, 0.1, 0.3);
      hit('cymbal', b + 2, 0.5, 0.2, 2 * ctx.beat, 1);
    }
    if (lastBar && fillBefore && plan.drums === 'machine') hit('cymbal', b, 0.5, 0.2, 4 * ctx.beat, 1);
  }
}

/** Composes a planned tune. */
export function composeTune(plan: TunePlan): GeneratedTune {
  const beat = 60 / plan.bpm;
  const sections = plan.sections.reduce<(SectionPlan & { startBar: number })[]>((list, section) => {
    const startBar = list.length ? list[list.length - 1].startBar + list[list.length - 1].bars : 0;
    list.push({ ...section, startBar });
    return list;
  }, []);
  const bars = sections.reduce((sum, section) => sum + section.bars, 0);
  const loopBar = sections.find(section => section.name === 'head')!.startBar;
  const events: TuneEvent[] = [];
  const noise = mulberry32(plan.seed ^ 0x1b873593);
  const ctx: Context = {
    plan, rng: mulberry32(plan.seed ^ 0x2545f491), events, beat, bar: 4 * beat, tonicPc: mod12(plan.tonic),
    chordAt(position) {
      const barIndex = Math.min(bars - 1, Math.max(0, Math.floor(position / 4)));
      const section = sections.find(s => barIndex >= s.startBar && barIndex < s.startBar + s.bars)!;
      const chords = section.chords[barIndex - section.startBar];
      return chords[Math.min(chords.length - 1, Math.floor((position - barIndex * 4) / (4 / chords.length)))];
    },
    sectionAt(position) {
      const barIndex = Math.min(bars - 1, Math.max(0, Math.floor(position / 4)));
      return sections.find(s => barIndex >= s.startBar && barIndex < s.startBar + s.bars)!;
    },
    time: position => swingBeat(position, plan.swing) * beat,
    jitter: amount => (noise() + noise() + noise() - 1.5) * amount,
  };
  const rng = ctx.rng;
  const density = MOODS[plan.mood].density;

  // The head's motifs, written once.
  const call = motif(rng, pickRhythm(rng, CALLS, density), 0);
  const material = {
    call,
    answer: answerTo(rng, call, pickRhythm(rng, ANSWERS, density), 0),
    again: { ...call, offset: rng() < 0.5 ? 0 : 2 },
    cadence: motif(rng, pickRhythm(rng, CADENCES, density), 0),
  };
  const bridgeCall = motif(rng, pickRhythm(rng, CALLS, Math.min(1, density + 0.25)), 0);
  const bridge = { call: bridgeCall, answer: answerTo(rng, bridgeCall, pickRhythm(rng, ANSWERS, density), 0), again: { ...bridgeCall, offset: 2 }, cadence: motif(rng, pickRhythm(rng, ANSWERS, density), 0) };

  const voicings = { comp: null as number[] | null, pad: null as number[] | null, strings: null as number[] | null };
  const bassState = { last: plan.tonic + 12 };
  const level: Record<SectionName, number> = { intro: 0.78, head: 0.9, bridge: 1, solo: 1.04, out: 0.9, tag: 0.78 };
  sections.forEach((section, index) => {
    const next = sections[index + 1] ?? sections.find(s => s.name === 'head')!;
    const intensity = level[section.name];
    comp(ctx, section, intensity, voicings);
    const bassStyle = section.name === 'solo' ? plan.bassStyle.solo : plan.bassStyle.head;
    bassLine(ctx, section, bassStyle, bassState, next.chords[0][0]);
    drums(ctx, section, intensity, next.name === 'bridge' || (next.name === 'solo' && section.name !== 'solo'));
    if (section.name === 'head' || section.name === 'out') headMelody(ctx, section.startBar, material, 0.86 * intensity);
    if (section.name === 'bridge') {
      const range = LEAD_RANGE[plan.lead];
      const at = (bar: number) => (section.startBar + bar) * 4;
      playLine(ctx, 'lead', plan.lead, realize(ctx, bridge.call, at(0), range.center + 5, range), 0.9);
      playLine(ctx, 'lead', plan.lead, realize(ctx, bridge.answer, at(2), range.center + 3, range), 0.86);
      playLine(ctx, 'lead', plan.lead, realize(ctx, bridge.again, at(4), range.center + 6, range), 0.94);
      playLine(ctx, 'lead', plan.lead, realize(ctx, bridge.cadence, at(6), range.center + 1, range), 0.86);
    }
    if (section.name === 'solo') soloLine(ctx, section.startBar, section.bars, plan.soloist, 0.88);
    if (section.name === 'tag') {
      // The call's first notes, once more, as an echo before the loop.
      const range = LEAD_RANGE[plan.lead];
      const echo: Motif = { ...material.call, rhythm: material.call.rhythm.slice(0, Math.min(3, material.call.rhythm.length)) };
      playLine(ctx, 'lead', plan.lead, realize(ctx, echo, section.startBar * 4, range.center + 2, range), 0.7);
    }
  });

  // Colours: answers in the lead's long notes (second horn, vibraphone).
  const headFrom = loopBar * 4, headTo = bars * 4;
  if (plan.colours.answer) answers(ctx, 'answer', plan.answerHorn, headFrom, headTo, 0.45, 0.62);
  if (plan.colours.vibes) answers(ctx, 'vibes', 'vibes', headFrom, headTo, 0.5, 0.6);
  if (plan.colours.vibes) {
    // The intro: a lone vibraphone figure over the first chords.
    const range = LEAD_RANGE.vibes;
    const m = motif(rng, pickRhythm(rng, ANSWERS, density), 0);
    playLine(ctx, 'vibes', 'vibes', realize(ctx, m, 4, range.center, range), 0.55, false);
  }

  // City sounds, inside the loop so they come back with it.
  const duration = bars * 4 * beat;
  const loopStart = loopBar * 4 * beat;
  const city = mulberry32(plan.seed ^ 0x68e31da4);
  const somewhere = (margin: number) => loopStart + margin + city() * Math.max(1, duration - loopStart - 2 * margin);
  if (plan.ambience.siren) events.push({ part: 'siren', start: somewhere(12), dur: 11 + city() * 5, note: 0, vel: 0.8, pan: city() < 0.5 ? -0.55 : 0.55, tone: city() });
  if (plan.ambience.thunder) events.push({ part: 'thunder', start: somewhere(8), dur: 7, note: 0, vel: 0.8, pan: (city() - 0.5) * 0.6, tone: city() });
  for (let k = 0; k < plan.ambience.car; k++) events.push({ part: 'car', start: somewhere(6), dur: 6, note: 0, vel: 0.8, pan: city() < 0.5 ? -1 : 1, tone: city() });

  events.sort((a, b) => a.start - b.start);
  return { plan, bars, beatSeconds: beat, barSeconds: 4 * beat, duration, loopStart, loopBar, sections, events };
}

/** Plans and composes a tune. */
export const generateTune = (request: TuneRequest, used?: Set<string>) => composeTune(planTune(request, used));

/** Chord symbols of a section, bar by bar ("Dm9 | Dm(maj9) | …"). */
export const sectionChords = (plan: TunePlan, section: SectionPlan) => section.chords.map(bar => bar.map(chord => chordName(chord, mod12(plan.tonic))).join(' ')).join(' | ');
