/**
 * Synthesis and mix of the generated eurobeat songs (R288). Every sound is made here, sample by sample, from
 * oscillators, filters and noise: no samples, no recordings. The legacy songs keep their own renderer
 * (`renderSong` in eurobeat.ts), so they stay byte-identical.
 *
 * Instruments: four-on-the-floor drums with snare rolls, toms, tambourine and a reverse cymbal; an octave bass; supersaw
 * stabs, pads and strings; a house piano (additive partials); a plucked harp (Karplus-Strong); FM bells; brass
 * (detuned saws with a swell and a scoop); an orchestra hit; the riff (brass-and-pulse, supersaw or square); a
 * formant-filtered synth voice that sings the melody (vowels a-o-e-i-u, scoops, vibrato, double-tracked); a supersaw
 * lead; a guitar-like overdriven solo.
 *
 * Mix: each part ducks under the kick (sidechain pump) and sends to a ping-pong echo (dotted eighth) and a plate-like
 * reverb (Freeverb). Master: DC blocker, glue compressor, a gain that brings the song to the target loudness
 * (ITU-R BS.1770 / EBU R128, measured here) and a look-ahead limiter at -1 dBFS. Tails past the end wrap to the loop
 * start, so the loop is seamless.
 */
import { Svf, blep, midiHz, mulberry32, noiseSource, type StereoBuffer } from './eurobeat.ts';
import type { GeneratedSong, Part, SongEvent } from './compose.ts';

const TAU = Math.PI * 2;
/**
 * Loudness of the WAV masters. MP3 encoding takes about 0.3 LU off, so the game's MP3s land at -11.3 LUFS, where the
 * four songs before R289 were (measured on the game's files with ffmpeg's ebur128 filter).
 */
export const TARGET_LUFS = -11;
const CEILING = 0.89;

interface Voice { detune: number; pan: number }
const SUPERSAW_5: Voice[] = [{ detune: -0.19, pan: -0.7 }, { detune: -0.08, pan: -0.3 }, { detune: 0, pan: 0 }, { detune: 0.09, pan: 0.3 }, { detune: 0.2, pan: 0.7 }];
const SUPERSAW_7: Voice[] = [{ detune: -0.16, pan: -0.8 }, { detune: -0.1, pan: -0.5 }, { detune: -0.04, pan: -0.2 }, { detune: 0, pan: 0 }, { detune: 0.05, pan: 0.2 }, { detune: 0.11, pan: 0.5 }, { detune: 0.17, pan: 0.8 }];
const STRINGS_6: Voice[] = [{ detune: -0.12, pan: -0.9 }, { detune: -0.06, pan: -0.5 }, { detune: -0.02, pan: -0.15 }, { detune: 0.03, pan: 0.15 }, { detune: 0.07, pan: 0.5 }, { detune: 0.13, pan: 0.9 }];
const BRASS_4: Voice[] = [{ detune: -0.06, pan: -0.35 }, { detune: -0.02, pan: -0.1 }, { detune: 0.025, pan: 0.1 }, { detune: 0.065, pan: 0.35 }];
const SOLO_2: Voice[] = [{ detune: -0.04, pan: -0.15 }, { detune: 0.04, pan: 0.15 }];

interface StackSpec {
  voices: readonly Voice[];
  /** Filter cutoff (Hz) at time t (s) of the note. */
  cutoff: (t: number) => number;
  q: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** 0 = saws, 1 = square waves, in between a blend. */
  pulse?: number;
  /** Square one octave down at this level. */
  sub?: number;
  vibrato?: { depth: number; delay: number; rate: number };
  /** Time constant (s) of the slide from `glide` semitones away into the note. */
  glideTime?: number;
  /** Overdrive before the filter (1 = clean). */
  drive?: number;
  /** Seconds the note's pitch scoops up from a quarter tone below (brass). */
  scoop?: number;
}

/** Stacks of detuned oscillators (stereo spread) through a lowpass per side, with an ADSR. Returns the samples written. */
function renderStack(event: SongEvent, spec: StackSpec, sampleRate: number, rng: () => number, outL: Float32Array, outR: Float32Array): number {
  const length = Math.min(outL.length, Math.ceil((event.dur + spec.release) * sampleRate));
  const base = midiHz(event.note);
  const count = spec.voices.length;
  const phases = spec.voices.map(() => rng());
  const steps = spec.voices.map(voice => base * 2 ** (voice.detune / 12) / sampleRate);
  const gainL = spec.voices.map(voice => Math.cos((voice.pan + 1) * Math.PI / 4));
  const gainR = spec.voices.map(voice => Math.sin((voice.pan + 1) * Math.PI / 4));
  const norm = 1 / Math.sqrt(count);
  const pulse = spec.pulse ?? 0;
  const drive = spec.drive ?? 1;
  const glide = event.glide ?? 0;
  const glideTime = spec.glideTime ?? 0.05;
  const vibratoPhase = rng() * TAU;
  let subPhase = 0;
  let pitch = 1;
  const filterL = new Svf();
  const filterR = new Svf();
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    if ((k & 15) === 0) {
      const cutoff = spec.cutoff(t);
      filterL.set(cutoff, spec.q, sampleRate);
      filterR.set(cutoff, spec.q, sampleRate);
      let semis = glide ? glide * Math.exp(-t / glideTime) : 0;
      if (spec.scoop) semis -= 0.5 * Math.exp(-t / spec.scoop);
      if (spec.vibrato && t > spec.vibrato.delay) semis += Math.min(1, (t - spec.vibrato.delay) / 0.25) * spec.vibrato.depth * Math.sin(TAU * spec.vibrato.rate * t + vibratoPhase);
      pitch = semis ? 2 ** (semis / 12) : 1;
    }
    let left = 0, right = 0;
    for (let v = 0; v < count; v++) {
      const dt = steps[v] * pitch;
      let phase = phases[v] + dt;
      if (phase >= 1) phase -= 1;
      phases[v] = phase;
      let wave = 2 * phase - 1 - blep(phase, dt);
      if (pulse) {
        let square = phase < 0.5 ? 1 : -1;
        square += blep(phase, dt) - blep((phase + 0.5) % 1, dt);
        wave += (square - wave) * pulse;
      }
      left += wave * gainL[v];
      right += wave * gainR[v];
    }
    left *= norm; right *= norm;
    if (spec.sub) {
      const dt = base * 0.5 * pitch / sampleRate;
      subPhase += dt;
      if (subPhase >= 1) subPhase -= 1;
      let square = subPhase < 0.5 ? 1 : -1;
      square += blep(subPhase, dt) - blep((subPhase + 0.5) % 1, dt);
      left += square * spec.sub * 0.7;
      right += square * spec.sub * 0.7;
    }
    if (drive !== 1) { left = Math.tanh(left * drive); right = Math.tanh(right * drive); }
    filterL.run(left);
    filterR.run(right);
    let amp = t < spec.attack ? t / spec.attack : spec.sustain + (1 - spec.sustain) * Math.exp(-(t - spec.attack) / spec.decay);
    if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / spec.release);
    outL[k] = filterL.lp * amp;
    outR[k] = filterR.lp * amp;
  }
  return length;
}

/** Formants (Hz) of the singer's vowels a, o, e, i, u (a light, high voice) and their levels. */
export const VOWELS: readonly (readonly [number, number, number])[] = [[800, 1150, 2900], [450, 800, 2830], [400, 1900, 2750], [300, 2150, 2950], [340, 720, 2650]];
const FORMANT_LEVEL = [1, 0.55, 0.3];
const FORMANT_WIDTH = [90, 110, 170];

/**
 * The singer: a glottal-like source (saw and narrow pulse, a breath of noise) through three bandpass formants, with
 * a scoop or slide into the note, delayed vibrato and a second, slightly detuned take panned apart (double-tracking).
 */
function renderVox(event: SongEvent, sampleRate: number, rng: () => number, noise: () => number, outL: Float32Array, outR: Float32Array): number {
  const release = 0.09;
  const length = Math.min(outL.length, Math.ceil((event.dur + release) * sampleRate));
  const f0 = midiHz(event.note);
  const vowel = VOWELS[(event.vowel ?? 0) % VOWELS.length];
  // A singer opens the first formant above the pitch on high notes.
  const formants = vowel.map((f, i) => i === 0 ? Math.max(f, f0 * 1.15) : Math.max(f, f0 * (1.6 + i)));
  const takes = [{ detune: 0, pan: -0.22, delay: 0 }, { detune: 0.08, pan: 0.22, delay: 0.012 }];
  const filters = takes.map(() => formants.map((f, i) => { const s = new Svf(); s.set(f, f / FORMANT_WIDTH[i], sampleRate); return s; }));
  const body = takes.map(() => { const s = new Svf(); s.set(Math.min(2400, f0 * 4), 0.7, sampleRate); return s; });
  const phases = takes.map(() => rng());
  const glide = event.glide ?? 0;
  const vibratoPhase = rng() * TAU;
  let pitch = 1;
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    if ((k & 15) === 0) {
      let semis = glide ? glide * Math.exp(-t / 0.045) : 0;
      if (t > 0.16) semis += Math.min(1, (t - 0.16) / 0.3) * 0.28 * Math.sin(TAU * 5.4 * t + vibratoPhase);
      pitch = semis ? 2 ** (semis / 12) : 1;
    }
    let amp = Math.min(1, t / 0.025) * (0.86 + 0.14 * Math.exp(-t / 0.12));
    if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / release);
    const breath = noise() * (0.04 + 0.12 * Math.exp(-t / 0.03));
    let left = 0, right = 0;
    for (let v = 0; v < takes.length; v++) {
      const take = takes[v];
      if (t < take.delay) continue;
      const dt = f0 * pitch * 2 ** (take.detune / 12) / sampleRate;
      let phase = phases[v] + dt;
      if (phase >= 1) phase -= 1;
      phases[v] = phase;
      const saw = 2 * phase - 1 - blep(phase, dt);
      let narrow = phase < 0.25 ? 1 : -1;
      narrow += blep(phase, dt) - blep((phase + 0.75) % 1, dt);
      const source = saw * 0.7 + narrow * 0.3 + breath;
      let y = 0;
      const bank = filters[v];
      for (let i = 0; i < 3; i++) {
        bank[i].run(source);
        y += bank[i].bp * (FORMANT_WIDTH[i] / formants[i]) * FORMANT_LEVEL[i];
      }
      body[v].run(source);
      y = (y * 2.4 + body[v].lp * 0.16) * amp;
      left += y * Math.cos((take.pan + 1) * Math.PI / 4);
      right += y * Math.sin((take.pan + 1) * Math.PI / 4);
    }
    outL[k] = left;
    outR[k] = right;
  }
  return length;
}

/** House piano: inharmonic partials with their own decays, two strings per note beating slightly, a hammer thump. */
function renderPiano(event: SongEvent, sampleRate: number, rng: () => number, noise: () => number, outL: Float32Array, outR: Float32Array): number {
  const release = 0.25;
  const length = Math.min(outL.length, Math.ceil((event.dur + release) * sampleRate));
  const f0 = midiHz(event.note);
  const partials: { step: number; level: number; decay: number; phase: number }[] = [];
  const brightness = 0.6 + 0.4 * event.vel;
  for (let n = 1; n <= 10; n++) {
    const f = f0 * n * Math.sqrt(1 + 0.00015 * n * n);
    if (f > sampleRate * 0.45) break;
    for (const detune of [-0.0009, 0.0011]) {
      partials.push({ step: f * (1 + detune) / sampleRate, level: brightness ** (n - 1) / n ** 0.9, decay: 1.4 / (1 + 0.45 * n) * (220 / Math.max(110, f0)) ** 0.3, phase: rng() });
    }
  }
  const norm = 0.42 / partials.length ** 0.5;
  const thump = new Svf();
  thump.set(900, 0.8, sampleRate);
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    let y = 0;
    for (const p of partials) {
      p.phase += p.step;
      if (p.phase >= 1) p.phase -= 1;
      y += Math.sin(TAU * p.phase) * p.level * Math.exp(-t / p.decay);
    }
    thump.run(noise());
    y = y * norm + thump.lp * Math.exp(-t / 0.008) * 0.3;
    let amp = Math.min(1, t / 0.0015);
    if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / release);
    outL[k] = y * amp;
    outR[k] = y * amp;
  }
  return length;
}

/**
 * Plucked harp string (Karplus-Strong): a softened noise burst circulating in a delay line through a two-point average
 * (half a sample of delay) and an allpass that supplies the fractional rest of the period, so every note is in tune.
 */
function renderHarp(event: SongEvent, sampleRate: number, noise: () => number, outL: Float32Array, outR: Float32Array): number {
  const length = Math.min(outL.length, Math.ceil(1.6 * sampleRate));
  const f = midiHz(event.note);
  const period = sampleRate / f;
  const size = Math.max(2, Math.floor(period - 0.5));
  const frac = Math.max(0.05, period - 0.5 - size);
  const c = (1 - frac) / (1 + frac);
  const line = new Float32Array(size);
  const soften = new Svf();
  soften.set(Math.min(6000, f * 8), 0.7, sampleRate);
  for (let i = 0; i < size; i++) { soften.run(noise()); line[i] = soften.lp; }
  let index = 0, previous = 0, apIn = 0, apOut = 0;
  const loss = 0.996;
  for (let k = 0; k < length; k++) {
    const out = line[index];
    const averaged = (out + previous) * 0.5 * loss;
    previous = out;
    const tuned = c * averaged + apIn - c * apOut;
    apIn = averaged; apOut = tuned;
    line[index] = tuned;
    index = index + 1 === size ? 0 : index + 1;
    const y = out * Math.min(1, k / (0.001 * sampleRate)) * 0.9;
    outL[k] = y;
    outR[k] = y;
  }
  return length;
}

/** FM bell: an inharmonic modulator whose index falls as the bell rings, and a second, higher partial. */
function renderBell(event: SongEvent, sampleRate: number, rng: () => number, outL: Float32Array, outR: Float32Array): number {
  const length = Math.min(outL.length, Math.ceil(Math.max(1.4, event.dur + 0.8) * sampleRate));
  const f = midiHz(event.note);
  let carrier = rng(), modulator = rng(), upper = rng();
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    carrier += f / sampleRate; if (carrier >= 1) carrier -= 1;
    modulator += f * 3.5 / sampleRate; if (modulator >= 1) modulator -= 1;
    upper += f * 2.76 / sampleRate; if (upper >= 1) upper -= 1;
    const index = 0.6 + 3.2 * Math.exp(-t / 0.18);
    const y = Math.sin(TAU * carrier + index * Math.sin(TAU * modulator)) * Math.exp(-t / 0.9) + Math.sin(TAU * upper) * 0.3 * Math.exp(-t / 0.35);
    const amp = Math.min(1, t / 0.001) * 0.5;
    outL[k] = y * amp;
    outR[k] = y * amp;
  }
  return length;
}

/** Orchestra hit: a stack of octaves and fifths in strings and brass, a noise burst and a timpani-like thump. */
function renderOrch(event: SongEvent, sampleRate: number, rng: () => number, noise: () => number, outL: Float32Array, outR: Float32Array, scratch: Float32Array[]): number {
  const length = Math.min(outL.length, Math.ceil(0.9 * sampleRate));
  outL.fill(0, 0, length); outR.fill(0, 0, length);
  const [tmpL, tmpR] = scratch;
  const hit = { ...event, dur: 0.18 };
  for (const [offset, level] of [[-12, 0.7], [0, 1], [7, 0.75], [12, 0.85], [19, 0.45], [24, 0.4]] as const) {
    const count = renderStack({ ...hit, note: event.note + offset }, {
      voices: SUPERSAW_5, cutoff: t => 900 + 6500 * Math.exp(-t / 0.08), q: 0.9, attack: 0.002, decay: 0.09, sustain: 0.25, release: 0.32, scoop: 0.015,
    }, sampleRate, rng, tmpL, tmpR);
    for (let k = 0; k < count && k < length; k++) { outL[k] += tmpL[k] * level * 0.55; outR[k] += tmpR[k] * level * 0.55; }
  }
  const burst = new Svf();
  burst.set(2500, 0.6, sampleRate);
  const f = midiHz(event.note - 24);
  let phase = 0;
  for (let k = 0; k < length; k++) {
    const t = k / sampleRate;
    burst.run(noise());
    phase += f * (1 + 0.6 * Math.exp(-t / 0.03)) / sampleRate;
    const y = burst.bp * Math.exp(-t / 0.05) * 0.8 + Math.sin(TAU * phase) * Math.exp(-t / 0.22) * 0.7;
    outL[k] += y; outR[k] += y;
  }
  return length;
}

/** Synthesizes one event into the scratch buffers; returns the samples written. */
function synth(song: GeneratedSong, event: SongEvent, sampleRate: number, seed: number, outL: Float32Array, outR: Float32Array, scratch: Float32Array[]): number {
  const rng = mulberry32(seed);
  const noise = noiseSource(seed);
  const noise2 = noiseSource(seed ^ 0x9e3779b9);
  const sr = sampleRate;
  const tone = event.tone ?? 1;
  switch (event.part) {
    case 'kick': {
      const length = Math.ceil(0.36 * sr);
      let phase = 0;
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        phase += (48 + 130 * Math.exp(-t / 0.024) + 70 * Math.exp(-t / 0.004)) / sr;
        const body = Math.sin(TAU * phase) * Math.exp(-t / 0.18) * Math.min(1, t / 0.0015);
        const click = t < 0.004 ? noise() * 0.38 * (1 - t / 0.004) : 0;
        const y = Math.tanh((body + click) * 1.9) * 0.82;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'clap': {
      const length = Math.ceil(0.32 * sr);
      const left = new Svf(), right = new Svf();
      left.set(1450, 1.5, sr); right.set(1520, 1.5, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        let env = 0;
        for (const burst of [0, 0.0095, 0.0195]) if (t >= burst) env = Math.max(env, Math.exp(-(t - burst) / 0.0055));
        if (t >= 0.027) env = Math.max(env, 0.8 * Math.exp(-(t - 0.027) / 0.12));
        left.run(noise()); right.run(noise2());
        outL[k] = left.bp * env * 2.2; outR[k] = right.bp * env * 2.2;
      }
      return length;
    }
    case 'snare': {
      // Rolls play it soft and short; the backbeat layer under the clap rings longer.
      const length = Math.ceil(0.2 * sr);
      const decay = 0.045 + 0.05 * event.vel;
      const filter = new Svf();
      filter.set(1800, 0.7, sr);
      let a = 0, b = 0;
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        filter.run(noise());
        a += 185 * (1 + 0.5 * Math.exp(-t / 0.01)) / sr; b += 330 / sr;
        const y = (Math.sin(TAU * a) * 0.5 + Math.sin(TAU * b) * 0.22) * Math.exp(-t / 0.035) + filter.hp * Math.exp(-t / decay) * 0.85;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'tom': {
      const length = Math.ceil(0.42 * sr);
      const f = midiHz(event.note);
      const filter = new Svf();
      filter.set(f * 4, 0.8, sr);
      let phase = 0;
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        phase += f * (1 + 0.7 * Math.exp(-t / 0.03)) / sr;
        filter.run(noise());
        const y = Math.tanh(Math.sin(TAU * phase) * 1.5) * Math.exp(-t / 0.22) * 0.8 + filter.bp * Math.exp(-t / 0.03) * 0.4;
        outL[k] = y; outR[k] = y;
      }
      return length;
    }
    case 'hat':
    case 'ohat':
    case 'crash': {
      const open = event.part === 'ohat', crash = event.part === 'crash';
      const length = Math.ceil((crash ? 2.4 : open ? 0.32 : 0.06) * sr);
      const decay = crash ? 0.6 : open ? 0.09 : 0.016;
      const left = new Svf(), right = new Svf();
      const cutoff = crash ? 4200 : open ? 7000 : 8200;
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
    case 'tamb': {
      const length = Math.ceil(0.14 * sr);
      const left = new Svf(), right = new Svf();
      left.set(9000, 2.5, sr); right.set(9400, 2.5, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        let env = 0;
        for (const jingle of [0, 0.007, 0.015]) if (t >= jingle) env = Math.max(env, Math.exp(-(t - jingle) / 0.022));
        left.run(noise()); right.run(noise2());
        outL[k] = left.bp * env * 1.6; outR[k] = right.bp * env * 1.6;
      }
      return length;
    }
    case 'rcrash': {
      // A reversed cymbal: noise swelling up to the downbeat, cut dead on it.
      const length = Math.min(outL.length, Math.ceil(event.dur * sr));
      const left = new Svf(), right = new Svf();
      left.set(5000, 0.7, sr); right.set(5200, 0.7, sr);
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        const progress = t / event.dur;
        left.run(noise()); right.run(noise2());
        const env = Math.exp((progress - 1) * 4.5) * Math.min(1, (event.dur - t) / 0.004);
        outL[k] = left.hp * env; outR[k] = right.hp * env;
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
        if ((k & 15) === 0) filter.set(260 + 1600 * Math.exp(-t / 0.065), 1.15, sr);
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
        const y = (filter.lp + Math.sin(TAU * p3) * 0.55) * amp;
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
        if ((k & 15) === 0) filter.set(2000 + 3200 * Math.exp(-t / 0.05), 0.9, sr);
        const dt = f / sr;
        phase += dt; if (phase >= 1) phase -= 1;
        let square = phase < 0.5 ? 1 : -1;
        square += blep(phase, dt) - blep((phase + 0.5) % 1, dt);
        filter.run(square);
        const amp = Math.min(1, t / 0.002) * Math.exp(-t / 0.085) * (t > event.dur ? Math.max(0, 1 - (t - event.dur) / 0.06) : 1);
        outL[k] = filter.lp * amp; outR[k] = filter.lp * amp;
      }
      return length;
    }
    case 'riff': {
      // The hook: brass-and-pulse (the classic records), a bright supersaw pluck, or a hollow square.
      const sound = song.plan.riffSound;
      if (sound === 'saw') {
        return renderStack(event, { voices: SUPERSAW_5, cutoff: t => 500 + tone * (1200 + 6500 * Math.exp(-t / 0.1)), q: 1, attack: 0.002, decay: 0.14, sustain: 0.5, release: 0.08 }, sr, rng, outL, outR);
      }
      const length = Math.ceil((event.dur + 0.1) * sr);
      const f = midiHz(event.note);
      const filter = new Svf();
      const square = sound === 'square';
      let p1 = rng(), p2 = rng(), p3 = rng();
      for (let k = 0; k < length; k++) {
        const t = k / sr;
        if ((k & 15) === 0) filter.set(400 + tone * ((square ? 900 : 1200) + 5200 * Math.exp(-t / 0.11)), square ? 1.6 : 1.3, sr);
        const d1 = f / sr, d2 = f * 1.003 / sr, d3 = (square ? f * 0.5 : f * 2) / sr;
        p1 += d1; if (p1 >= 1) p1 -= 1;
        p2 += d2; if (p2 >= 1) p2 -= 1;
        p3 += d3; if (p3 >= 1) p3 -= 1;
        const width = square ? 0.5 : 0.35;
        let pulse = p2 < width ? 1 : -1;
        pulse += blep(p2, d2) - blep((p2 + 1 - width) % 1, d2);
        let x: number;
        if (square) {
          let sub = p3 < 0.5 ? 1 : -1;
          sub += blep(p3, d3) - blep((p3 + 0.5) % 1, d3);
          x = pulse * 0.75 + sub * 0.3 + (2 * p1 - 1 - blep(p1, d1)) * 0.15;
        } else x = (2 * p1 - 1 - blep(p1, d1)) * 0.5 + pulse * 0.45 + (2 * p3 - 1 - blep(p3, d3)) * 0.18;
        filter.run(x);
        let amp = Math.min(1, t / 0.002) * (0.45 + 0.55 * Math.exp(-t / 0.16));
        if (t > event.dur) amp *= Math.max(0, 1 - (t - event.dur) / 0.1);
        outL[k] = filter.lp * amp; outR[k] = filter.lp * amp;
      }
      return length;
    }
    case 'stab':
      return renderStack(event, { voices: SUPERSAW_5, cutoff: t => 1700 + 5200 * Math.exp(-t / 0.09), q: 0.8, attack: 0.003, decay: 0.12, sustain: 0.35, release: 0.1 }, sr, rng, outL, outR);
    case 'pad':
      return renderStack(event, { voices: SUPERSAW_5, cutoff: t => 1300 + 1100 * Math.min(1, t / 0.8), q: 0.7, attack: 0.12, decay: 0.5, sustain: 0.9, release: 0.3 }, sr, rng, outL, outR);
    case 'strings':
      return renderStack(event, {
        voices: STRINGS_6, cutoff: t => 1800 + 1600 * Math.min(1, t / 0.5), q: 0.6, attack: 0.22, decay: 0.6, sustain: 0.92, release: 0.45,
        vibrato: { depth: 0.08, delay: 0.3, rate: 5 },
      }, sr, rng, outL, outR);
    case 'brass':
      return renderStack(event, {
        voices: BRASS_4, cutoff: t => 500 + tone * (900 + 3400 * (1 - Math.exp(-t / 0.035)) * (0.75 + 0.25 * Math.exp(-t / 0.25))) * (0.7 + 0.3 * event.vel),
        q: 1.1, attack: 0.012, decay: 0.15, sustain: 0.8, release: 0.08, scoop: 0.03, drive: 1.6,
      }, sr, rng, outL, outR);
    case 'lead':
      return renderStack(event, {
        voices: SUPERSAW_7, cutoff: t => 600 + tone * (500 + 3600 * (1 - Math.exp(-t / 0.035)) * (0.7 + 0.3 * Math.exp(-t / 0.3))),
        q: 0.9, attack: 0.012, decay: 0.2, sustain: 0.8, release: 0.15, sub: 0.3, vibrato: { depth: 0.17, delay: 0.12, rate: 5.6 }, glideTime: 0.04,
      }, sr, rng, outL, outR);
    case 'solo':
      return renderStack(event, {
        voices: SOLO_2, cutoff: t => 2600 + 1200 * Math.exp(-t / 0.2), q: 1.4, attack: 0.004, decay: 0.3, sustain: 0.85, release: 0.07,
        vibrato: { depth: 0.38, delay: 0.18, rate: 6.2 }, glideTime: 0.07, drive: 4, pulse: 0.15,
      }, sr, rng, outL, outR);
    case 'vox':
      return renderVox(event, sr, rng, noise, outL, outR);
    case 'piano':
      return renderPiano(event, sr, rng, noise, outL, outR);
    case 'harp':
      return renderHarp(event, sr, noise, outL, outR);
    case 'bell':
      return renderBell(event, sr, rng, outL, outR);
    case 'orch':
      return renderOrch(event, sr, rng, noise, outL, outR, scratch);
  }
}

/**
 * Mix of each part: level, how much it ducks under the kick (`pump`), and its sends to the echo and the reverb.
 * The levels were balanced by measuring each part alone against the full mix (see the rosso-music skill).
 */
export const MIX: Record<Part, { gain: number; pump: number; echo: number; reverb: number }> = {
  kick: { gain: 0.66, pump: 0, echo: 0, reverb: 0 },
  clap: { gain: 0.46, pump: 0, echo: 0, reverb: 0.18 },
  snare: { gain: 0.34, pump: 0, echo: 0, reverb: 0.16 },
  hat: { gain: 0.25, pump: 0, echo: 0, reverb: 0 },
  ohat: { gain: 0.27, pump: 0, echo: 0, reverb: 0.04 },
  crash: { gain: 0.2, pump: 0, echo: 0, reverb: 0.12 },
  rcrash: { gain: 0.2, pump: 0, echo: 0, reverb: 0.1 },
  riser: { gain: 0.13, pump: 0.5, echo: 0, reverb: 0.2 },
  tom: { gain: 0.42, pump: 0, echo: 0, reverb: 0.2 },
  tamb: { gain: 0.1, pump: 0.2, echo: 0, reverb: 0.06 },
  bass: { gain: 0.32, pump: 0.5, echo: 0, reverb: 0 },
  stab: { gain: 0.2, pump: 1, echo: 0.1, reverb: 0.14 },
  pad: { gain: 0.1, pump: 1, echo: 0, reverb: 0.3 },
  strings: { gain: 0.085, pump: 0.8, echo: 0, reverb: 0.35 },
  piano: { gain: 0.24, pump: 0.6, echo: 0.12, reverb: 0.2 },
  arp: { gain: 0.085, pump: 1, echo: 0.2, reverb: 0.14 },
  harp: { gain: 0.16, pump: 0.3, echo: 0.15, reverb: 0.4 },
  bell: { gain: 0.1, pump: 0.3, echo: 0.3, reverb: 0.35 },
  riff: { gain: 0.27, pump: 0.8, echo: 0.22, reverb: 0.12 },
  brass: { gain: 0.15, pump: 0.6, echo: 0.1, reverb: 0.2 },
  orch: { gain: 0.24, pump: 0, echo: 0, reverb: 0.4 },
  vox: { gain: 0.7, pump: 0.35, echo: 0.24, reverb: 0.28 },
  lead: { gain: 0.16, pump: 0.6, echo: 0.2, reverb: 0.2 },
  solo: { gain: 0.15, pump: 0.4, echo: 0.28, reverb: 0.25 },
};

/** The riff's sounds differ in loudness (the supersaw is spread thin, the square is dense): level them. */
const RIFF_LEVEL = { brass: 1.3, saw: 1.9, square: 1 } as const;

/** Sidechain curve at control rate (every 32 samples): 1 between kicks, dipping to 0.55 on each kick. */
function pumpCurve(song: GeneratedSong, sampleRate: number, length: number): Float32Array {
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

/** Ping-pong echo (dotted eighth) with a band-limited, decaying feedback; returns the wet signal of its own length. */
function echo(inL: Float32Array, inR: Float32Array, delay: number, sampleRate: number, tail: number): [Float32Array, Float32Array] {
  const length = inL.length + tail;
  const outL = new Float32Array(length), outR = new Float32Array(length);
  const lowL = new Svf(), lowR = new Svf(), highL = new Svf(), highR = new Svf();
  lowL.set(3800, 0.6, sampleRate); lowR.set(3800, 0.6, sampleRate);
  highL.set(280, 0.6, sampleRate); highR.set(280, 0.6, sampleRate);
  const feedback = 0.38;
  // Left tap at one delay, the right at two, crossing over: L → R → L ...
  for (let k = 0; k < length; k++) {
    const dryL = k < inL.length ? inL[k] : 0;
    const dryR = k < inR.length ? inR[k] : 0;
    const fromR = k >= delay ? outR[k - delay] : 0;
    const fromL = k >= delay ? outL[k - delay] : 0;
    lowL.run((dryL + dryR) * 0.5 + fromR * feedback);
    highL.run(lowL.lp);
    lowR.run(fromL * feedback);
    highR.run(lowR.lp);
    outL[k] = highL.hp;
    outR[k] = highR.hp;
  }
  // The first repeat lands on the left only; delay the whole wet signal by one tap.
  const shiftedL = new Float32Array(length), shiftedR = new Float32Array(length);
  for (let k = delay; k < length; k++) { shiftedL[k] = outL[k - delay]; shiftedR[k] = outR[k - delay]; }
  return [shiftedL, shiftedR];
}

/** Freeverb (Jezar's public-domain design): eight damped combs and four allpasses per side, tuned for 44.1 kHz. */
function reverb(inL: Float32Array, inR: Float32Array, sampleRate: number, tail: number): [Float32Array, Float32Array] {
  const length = inL.length + tail;
  const scale = sampleRate / 44100;
  const combTunings = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpassTunings = [556, 441, 341, 225];
  const spread = 23;
  const room = 0.86, damp = 0.32;
  const make = (offset: number) => ({
    combs: combTunings.map(t => ({ buffer: new Float32Array(Math.max(1, Math.round((t + offset) * scale))), index: 0, store: 0 })),
    allpasses: allpassTunings.map(t => ({ buffer: new Float32Array(Math.max(1, Math.round((t + offset) * scale))), index: 0 })),
  });
  const sides = [make(0), make(spread)];
  const outL = new Float32Array(length), outR = new Float32Array(length);
  const predelay = Math.round(0.018 * sampleRate);
  const high = new Svf();
  high.set(260, 0.6, sampleRate);
  for (let k = 0; k < length; k++) {
    const j = k - predelay;
    const x = j >= 0 && j < inL.length ? (inL[j] + inR[j]) * 0.5 : 0;
    high.run(x);
    const input = high.hp * 0.03;
    for (let s = 0; s < 2; s++) {
      const side = sides[s];
      let y = 0;
      for (const comb of side.combs) {
        const out = comb.buffer[comb.index];
        comb.store = out * (1 - damp) + comb.store * damp;
        comb.buffer[comb.index] = input + comb.store * room;
        comb.index = comb.index + 1 === comb.buffer.length ? 0 : comb.index + 1;
        y += out;
      }
      for (const allpass of side.allpasses) {
        const buffered = allpass.buffer[allpass.index];
        allpass.buffer[allpass.index] = y + buffered * 0.5;
        allpass.index = allpass.index + 1 === allpass.buffer.length ? 0 : allpass.index + 1;
        y = buffered - y;
      }
      if (s === 0) outL[k] = y; else outR[k] = y;
    }
  }
  return [outL, outR];
}

/** Biquad in direct form I over a whole channel (used by the loudness meter). */
function biquad(input: Float32Array, b: readonly number[], a: readonly number[]): Float32Array {
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let k = 0; k < input.length; k++) {
    const x = input[k];
    const y = b[0] * x + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[k] = y;
  }
  return out;
}

/** Integrated loudness (LUFS) after ITU-R BS.1770-4: K-weighting, 400 ms blocks, absolute and relative gates. */
export function loudness(left: Float32Array, right: Float32Array, sampleRate: number): number {
  // K-weighting at any sample rate (the analog prototypes of the standard's 48 kHz filters).
  let K = Math.tan(Math.PI * 1681.974450955533 / sampleRate);
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, Q1 = 0.7071752369554196;
  let a0 = 1 + K / Q1 + K * K;
  const shelfB = [(Vh + Vb * K / Q1 + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q1 + K * K) / a0];
  const shelfA = [1, 2 * (K * K - 1) / a0, (1 - K / Q1 + K * K) / a0];
  K = Math.tan(Math.PI * 38.13547087602444 / sampleRate);
  const Q2 = 0.5003270373238773;
  a0 = 1 + K / Q2 + K * K;
  const highB = [1, -2, 1];
  const highA = [1, 2 * (K * K - 1) / a0, (1 - K / Q2 + K * K) / a0];
  const weighted = [left, right].map(channel => biquad(biquad(channel, shelfB, shelfA), highB, highA));
  const block = Math.round(0.4 * sampleRate), hop = Math.round(0.1 * sampleRate);
  // Running sums of squares per hop, so each 400 ms block is four hops.
  const hops = Math.floor(left.length / hop);
  const hopPower = new Float64Array(hops);
  for (let h = 0; h < hops; h++) {
    let sum = 0;
    for (const channel of weighted) for (let k = h * hop; k < (h + 1) * hop; k++) sum += channel[k] * channel[k];
    hopPower[h] = sum;
  }
  const powers: number[] = [];
  const per = block / hop;
  for (let h = 0; h + per <= hops; h++) {
    let sum = 0;
    for (let j = 0; j < per; j++) sum += hopPower[h + j];
    powers.push(sum / block);
  }
  const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
  const absolute = powers.filter(power => lufs(power) > -70);
  if (!absolute.length) return -Infinity;
  const relative = lufs(absolute.reduce((sum, power) => sum + power, 0) / absolute.length) - 10;
  const gated = absolute.filter(power => lufs(power) > relative);
  return lufs(gated.reduce((sum, power) => sum + power, 0) / gated.length);
}

/** The highest of a sample and the waveform halfway to the next one (4-point interpolation), for inter-sample peaks. */
function truePeak(channel: Float32Array, k: number): number {
  const a = channel[k - 1] ?? channel[k], b = channel[k], c = channel[k + 1] ?? b, d = channel[k + 2] ?? c;
  return Math.max(Math.abs(b), Math.abs((9 * (b + c) - a - d) / 16));
}

/**
 * Look-ahead peak limiter: the gain falls ahead of each peak (5 ms) and recovers over about 80 ms. It watches the
 * peaks between samples too, so the MP3 made from the master stays below 0 dBFS. In place.
 */
function limit(left: Float32Array, right: Float32Array, gain: number, sampleRate: number, ceiling = CEILING): void {
  const length = left.length;
  const ahead = Math.round(0.005 * sampleRate);
  // Gain each sample needs, then a running minimum over the look-ahead window, then smoothed release.
  const need = new Float32Array(length);
  for (let k = 0; k < length; k++) {
    const peak = Math.max(truePeak(left, k), truePeak(right, k)) * gain;
    need[k] = peak > ceiling ? ceiling / peak : 1;
  }
  const windowMin = new Float32Array(length);
  // Monotone deque for the minimum of need[k .. k + ahead].
  const deque = new Int32Array(length);
  let head = 0, tail = 0;
  for (let k = length - 1; k >= 0; k--) {
    while (tail > head && need[deque[tail - 1]] >= need[k]) tail--;
    deque[tail++] = k;
    while (deque[head] > k + ahead) head++;
    windowMin[k] = need[deque[head]];
  }
  const release = 1 - Math.exp(-1 / (0.08 * sampleRate));
  const attack = 1 - Math.exp(-1 / (0.0015 * sampleRate));
  let g = 1;
  for (let k = 0; k < length; k++) {
    const target = windowMin[k];
    g += (target - g) * (target < g ? attack : release);
    const applied = Math.min(g, need[k]) * gain;
    left[k] *= applied;
    right[k] *= applied;
  }
}

/** Gentle stereo-linked compressor that glues the mix (2.5:1 above the threshold, 10 ms attack, 140 ms release). In place. */
function glue(left: Float32Array, right: Float32Array, sampleRate: number): void {
  // The threshold sits 8 dB above the mix's RMS, so it only works on the loudest moments.
  let sum = 0;
  for (let k = 0; k < left.length; k++) sum += left[k] * left[k] + right[k] * right[k];
  const rms = Math.sqrt(sum / (2 * left.length)) || 1e-6;
  const threshold = rms * 10 ** (8 / 20);
  const ratio = 2.5;
  const attack = 1 - Math.exp(-1 / (0.01 * sampleRate));
  const release = 1 - Math.exp(-1 / (0.14 * sampleRate));
  let envelope = 0;
  for (let k = 0; k < left.length; k++) {
    const level = Math.max(Math.abs(left[k]), Math.abs(right[k]));
    envelope += (level - envelope) * (level > envelope ? attack : release);
    const gain = envelope > threshold ? (threshold * (envelope / threshold) ** (1 / ratio)) / envelope : 1;
    left[k] *= gain;
    right[k] *= gain;
  }
}

export interface RenderOptions {
  /** Master bus (compressor, loudness, limiter); off gives the raw mix, for analysis. */
  master?: boolean;
  /** Only these parts (balance checks). */
  parts?: readonly Part[];
  /** Stop after this many seconds (tests). */
  seconds?: number;
}

/**
 * Renders a generated song (a generator so it can run in slices: it yields the fraction done every few dozen events
 * and returns the buffers). Tails that run past the end wrap to the loop start, so the loop is seamless.
 */
export function* renderGenerated(song: GeneratedSong, sampleRate = 44100, options: RenderOptions = {}): Generator<number, StereoBuffer, void> {
  const master = options.master ?? true;
  const duration = Math.min(song.duration, options.seconds ?? Infinity);
  const length = Math.ceil(duration * sampleRate);
  const wraps = duration >= song.duration;
  const loopStart = Math.round(song.loopStart * sampleRate);
  const left = new Float32Array(length), right = new Float32Array(length);
  const echoL = new Float32Array(length), echoR = new Float32Array(length);
  const verbL = new Float32Array(length), verbR = new Float32Array(length);
  const pump = pumpCurve(song, sampleRate, length);
  const scratchL = new Float32Array(Math.ceil(sampleRate * 8));
  const scratchR = new Float32Array(scratchL.length);
  const spare = [new Float32Array(scratchL.length), new Float32Array(scratchL.length)];
  const wrap = (index: number) => index < length ? index : wraps ? loopStart + (index - length) : -1;

  for (let index = 0; index < song.events.length; index++) {
    const event = song.events[index];
    if (event.start >= duration) break;
    if (options.parts && !options.parts.includes(event.part)) continue;
    const mix = MIX[event.part];
    const level = event.part === 'riff' ? RIFF_LEVEL[song.plan.riffSound] : 1;
    const count = synth(song, event, sampleRate, (song.plan.seed ^ Math.imul(index + 1, 0x45d9f3b)) >>> 0, scratchL, scratchR, spare);
    const offset = Math.round(event.start * sampleRate);
    const gain = mix.gain * event.vel * level;
    const gainL = gain * Math.cos((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    const gainR = gain * Math.sin((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let k = 0; k < count; k++) {
      const at = wrap(offset + k);
      if (at < 0 || at >= length) continue;
      const duck = mix.pump ? 1 - mix.pump * (1 - pump[at >> 5]) : 1;
      const l = scratchL[k] * gainL * duck, r = scratchR[k] * gainR * duck;
      left[at] += l; right[at] += r;
      if (mix.echo) { echoL[at] += l * mix.echo; echoR[at] += r * mix.echo; }
      if (mix.reverb) { verbL[at] += l * mix.reverb; verbR[at] += r * mix.reverb; }
    }
    if (index % 64 === 63) yield index / song.events.length;
  }

  // Sends: the echo and the reverb run over the song and a tail, which wraps to the loop start; their returns pump too.
  const tail = Math.ceil(3 * sampleRate);
  const delay = Math.round(song.barSeconds / 16 * 3 * sampleRate);
  const returns: [Float32Array, Float32Array, number][] = [[...echo(echoL, echoR, delay, sampleRate, tail), 1], [...reverb(verbL, verbR, sampleRate, tail), 1]];
  for (const [wetL, wetR, level] of returns) {
    for (let k = 0; k < wetL.length; k++) {
      const at = wrap(k);
      if (at < 0 || at >= length) continue;
      const duck = 1 - 0.6 * (1 - pump[at >> 5]);
      left[at] += wetL[k] * level * duck;
      right[at] += wetR[k] * level * duck;
    }
  }
  yield 1;
  if (!master) return { left, right, sampleRate };

  // Master: DC blocker, glue compressor, loudness to the target, look-ahead limiter (two passes to land on target).
  let previousIn = 0, previousOut = 0, previousInR = 0, previousOutR = 0;
  const r = 1 - 2 * Math.PI * 25 / sampleRate;
  for (let k = 0; k < length; k++) {
    const l = left[k] - previousIn + r * previousOut;
    previousIn = left[k]; previousOut = l; left[k] = l;
    const rr = right[k] - previousInR + r * previousOutR;
    previousInR = right[k]; previousOutR = rr; right[k] = rr;
  }
  glue(left, right, sampleRate);
  let gain = 10 ** ((TARGET_LUFS - loudness(left, right, sampleRate)) / 20);
  for (let pass = 0; pass < 3; pass++) {
    const testL = Float32Array.from(left), testR = Float32Array.from(right);
    limit(testL, testR, gain, sampleRate);
    const error = TARGET_LUFS - loudness(testL, testR, sampleRate);
    if (Math.abs(error) < 0.15 || pass === 2) { left.set(testL); right.set(testR); break; }
    gain *= 10 ** (error / 20);
  }
  return { left, right, sampleRate };
}

/** Renders a generated song to the end in one go. */
export function renderGeneratedSong(song: GeneratedSong, sampleRate = 44100, options: RenderOptions = {}): StereoBuffer {
  const generator = renderGenerated(song, sampleRate, options);
  let result = generator.next();
  while (!result.done) result = generator.next();
  return result.value;
}
