/**
 * Renders a neo-noir jazz tune (R290): every event through its instrument (instruments.ts), the Rhodes auto-pan, a
 * tape echo and a long dark room, the city underneath (rain on the pavement, vinyl crackle, distant traffic), then a
 * tape-like master: soft saturation, a gentle top roll-off, a little wow and flutter, light glue compression and a
 * calm loudness (−16 LUFS, far below the eurobeat's −11) with a true-peak-aware limiter.
 *
 * The loop is seamless: tails, echoes, reverb and the city beds that run past the end wrap to the loop start.
 */
import { Svf, mulberry32, noiseSource, type StereoBuffer } from '../eurobeat/eurobeat.ts';
import { loudness } from '../eurobeat/synth.ts';
import type { GeneratedTune, Part, TuneEvent } from './compose.ts';
import * as voices from './instruments.ts';
import type { Voice } from './instruments.ts';
import type { LeadId } from './moods.ts';

export { loudness };
/** Integrated loudness of the master (WAV): menus are calm, well below the eurobeat radio (−11). */
export const TARGET_LUFS = -16;
/** Sample-peak ceiling (−1.5 dBFS); the limiter watches the peaks between samples too. */
export const CEILING = 0.84;

/** Level, reverb send and echo send of each part. */
export const MIX: Record<Part, { gain: number; reverb: number; echo: number }> = {
  lead: { gain: 0.34, reverb: 0.3, echo: 0.16 },
  solo: { gain: 0.26, reverb: 0.3, echo: 0.14 },
  answer: { gain: 0.18, reverb: 0.42, echo: 0.2 },
  vibes: { gain: 0.12, reverb: 0.42, echo: 0.12 },
  comp: { gain: 0.12, reverb: 0.28, echo: 0 },
  pad: { gain: 0.05, reverb: 0.5, echo: 0 },
  strings: { gain: 0.07, reverb: 0.5, echo: 0 },
  bass: { gain: 0.3, reverb: 0.05, echo: 0 },
  kick: { gain: 0.34, reverb: 0.04, echo: 0 },
  snare: { gain: 0.2, reverb: 0.45, echo: 0 },
  brush: { gain: 0.24, reverb: 0.25, echo: 0 },
  swish: { gain: 0.085, reverb: 0.25, echo: 0 },
  ride: { gain: 0.25, reverb: 0.18, echo: 0 },
  hat: { gain: 0.15, reverb: 0.12, echo: 0 },
  rim: { gain: 0.12, reverb: 0.35, echo: 0.1 },
  snap: { gain: 0.45, reverb: 0.4, echo: 0 },
  shaker: { gain: 0.17, reverb: 0.2, echo: 0 },
  tom: { gain: 0.2, reverb: 0.4, echo: 0 },
  cymbal: { gain: 0.06, reverb: 0.4, echo: 0 },
  siren: { gain: 0.045, reverb: 0.8, echo: 0 },
  thunder: { gain: 0.3, reverb: 0.25, echo: 0 },
  car: { gain: 0.05, reverb: 0.3, echo: 0 },
};

/** The instruments differ in loudness: level them so any lead sits the same in the mix. */
export const LEVEL: Record<LeadId | 'rhodes' | 'piano' | 'upright' | 'arco' | 'synthBass', number> = {
  tenor: 0.62, trumpet: 1.33, vibes: 0.81, synth: 0.87, rhodes: 1, piano: 1.9, upright: 1, arco: 0.7, synthBass: 0.7,
};
/** Ambience beds at amount 1, before the master. */
export const BEDS = { rain: 0.05, drops: 0.03, vinyl: 0.004, crackle: 0.06, rumble: 0.06, traffic: 0.012 };

const LEADS: Record<LeadId, Voice> = { tenor: voices.tenor, trumpet: voices.trumpet, vibes: voices.vibes, synth: voices.synthLead };

/** Instrument of an event and its level. */
function voiceOf(tune: GeneratedTune, part: Part): [Voice, number] {
  const plan = tune.plan;
  const keys: [Voice, number] = plan.comp === 'piano' ? [voices.piano, LEVEL.piano] : [voices.rhodes, LEVEL.rhodes];
  switch (part) {
    case 'lead': return [LEADS[plan.lead], LEVEL[plan.lead]];
    case 'solo': return plan.soloist === 'lead' ? [LEADS[plan.lead], LEVEL[plan.lead]] : plan.soloist === 'vibes' ? [voices.vibes, LEVEL.vibes] : [keys[0], keys[1] * 1.1];
    case 'answer': return [LEADS[plan.answerHorn], LEVEL[plan.answerHorn]];
    case 'vibes': return [voices.vibes, LEVEL.vibes];
    case 'comp': return keys;
    case 'bass': return plan.bass === 'arco' ? [voices.arco, LEVEL.arco] : plan.bass === 'synth' ? [voices.synthBass, LEVEL.synthBass] : [voices.upright, LEVEL.upright];
    default: return [voices[part as Exclude<Part, 'lead' | 'solo' | 'answer' | 'comp' | 'bass'>] as Voice, 1];
  }
}

/** A rate nudged so a whole number of cycles fits the loop (modulations line up at the seam). */
const fitRate = (rate: number, loopSeconds: number) => Math.max(1, Math.round(rate * loopSeconds)) / loopSeconds;

/**
 * The city beds, straight into the mix: rain on the pavement (hiss with gusts, drops on three pitches, a gutter
 * dripping), vinyl crackle and hiss, distant traffic. For a whole tune the loop part is made seamless (its last two
 * seconds cross-fade into its first), the intro takes the loop's end, and the start fades in.
 */
function beds(tune: GeneratedTune, sampleRate: number, left: Float32Array, right: Float32Array, wraps: boolean): void {
  const { rain, vinyl, city } = tune.plan.ambience;
  if (rain + vinyl + city <= 0) return;
  const length = left.length;
  const loopStart = wraps ? Math.round(tune.loopStart * sampleRate) : 0;
  const loop = length - loopStart;
  const fade = wraps ? Math.min(Math.round(2 * sampleRate), Math.floor(loop / 4)) : 0;
  const rng = mulberry32(tune.plan.seed ^ 0x3c6ef372);
  const noiseL = noiseSource(tune.plan.seed ^ 0x11), noiseR = noiseSource(tune.plan.seed ^ 0x22), noiseC = noiseSource(tune.plan.seed ^ 0x33);
  const rainL = [new Svf(), new Svf()], rainR = [new Svf(), new Svf()];
  for (const [high, low] of [rainL, rainR]) { high.set(450, 0.7, sampleRate); low.set(6500, 0.7, sampleRate); }
  const pitches = [1700 + 400 * rng(), 2700 + 500 * rng(), 4000 + 600 * rng()];
  const drops = [...pitches, ...pitches.map(f => f * 1.07)].map(f => { const filter = new Svf(); filter.set(f, 6, sampleRate); return filter; });
  const hissFilter = new Svf(), crackleFilter = new Svf(), popFilter = new Svf(), rumbleL = new Svf(), rumbleR = new Svf(), trafficL = new Svf(), trafficR = new Svf();
  hissFilter.set(4200, 0.7, sampleRate); crackleFilter.set(1500, 0.7, sampleRate); popFilter.set(900, 0.8, sampleRate);
  rumbleL.set(110, 0.7, sampleRate); rumbleR.set(120, 0.7, sampleRate); trafficL.set(420, 0.45, sampleRate); trafficR.set(380, 0.45, sampleRate);
  const gust = [fitRate(0.043, loop / sampleRate), fitRate(0.017, loop / sampleRate), fitRate(0.021, loop / sampleRate)];
  let drip = 0, dripPrevious = 0, dripCoefficient = 0, dripDecay = 0;
  const dropRate = 22 / sampleRate, dripRate = 0.5 / sampleRate, crackleRate = 7 / sampleRate, popRate = 0.25 / sampleRate;
  const head = wraps ? [new Float32Array(fade), new Float32Array(fade)] : null;
  const total = wraps ? loop + fade : length;
  for (let i = 0; i < total; i++) {
    const t = i / sampleRate;
    let l = 0, r = 0;
    if (rain > 0) {
      const g = 0.8 + 0.12 * Math.sin(2 * Math.PI * gust[0] * t) + 0.08 * Math.sin(2 * Math.PI * gust[1] * t + 1.3);
      rainL[0].run(noiseL()); rainL[1].run(rainL[0].hp); rainR[0].run(noiseR()); rainR[1].run(rainR[0].hp);
      l += rainL[1].lp * BEDS.rain * rain * g; r += rainR[1].lp * BEDS.rain * rain * g;
      const struck = rng() < dropRate * (0.5 + rain) ? Math.floor(rng() * 6) : -1;
      const strength = struck >= 0 ? (0.3 + 0.7 * rng()) * 6 : 0;
      let dl = 0, dr = 0;
      for (let d = 0; d < 6; d++) {
        drops[d].run(d === struck ? strength : 0);
        if (d < 3) dl += drops[d].bp / 6; else dr += drops[d].bp / 6;
      }
      l += dl * BEDS.drops * rain; r += dr * BEDS.drops * rain;
      if (rng() < dripRate * rain) {
        const w = 2 * Math.PI * (800 + 800 * rng()) / sampleRate;
        dripCoefficient = 2 * Math.cos(w); dripPrevious = -Math.sin(w) * 0.5; drip = 0; dripDecay = Math.exp(-1 / (0.04 * sampleRate));
      }
      if (dripDecay) {
        const next = dripCoefficient * drip - dripPrevious; dripPrevious = drip * dripDecay; drip = next * dripDecay;
        l += drip * 0.02 * rain; r += drip * 0.012 * rain;
      }
    }
    if (vinyl > 0) {
      hissFilter.run(noiseC());
      // Ticks: tiny bright clicks; pops: rarer, bigger and duller.
      crackleFilter.run(rng() < crackleRate * (0.4 + vinyl) ? (rng() < 0.5 ? -1 : 1) * rng() ** 3 : 0);
      popFilter.run(rng() < popRate * vinyl ? (rng() < 0.5 ? -1 : 1) * (0.5 + 0.5 * rng()) : 0);
      const v = hissFilter.hp * BEDS.vinyl * vinyl + (crackleFilter.hp + popFilter.bp * 0.8) * BEDS.crackle * vinyl;
      l += v; r += v;
    }
    if (city > 0) {
      const swell = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(2 * Math.PI * gust[2] * t + 0.7));
      rumbleL.run(noiseL()); rumbleR.run(noiseR()); trafficL.run(noiseL()); trafficR.run(noiseR());
      l += (rumbleL.lp * BEDS.rumble + trafficL.bp * BEDS.traffic * swell) * city * 4;
      r += (rumbleR.lp * BEDS.rumble + trafficR.bp * BEDS.traffic * swell) * city * 4;
    }
    if (!head) { left[i] += l; right[i] += r; continue; }
    if (i < fade) { head[0][i] = l; head[1][i] = r; continue; }
    if (i < loop) { left[loopStart + i] += l; right[loopStart + i] += r; continue; }
    // The loop's last seconds blend into its first: when it wraps, the next sample continues this one.
    const j = i - loop, x = j / fade;
    const into = Math.sin(x * Math.PI / 2), out = Math.cos(x * Math.PI / 2);
    left[loopStart + j] += head[0][j] * into + l * out;
    right[loopStart + j] += head[1][j] * into + r * out;
  }
  if (!head) return;
  // The intro hears the end of the loop (which is what comes before the loop start when it plays round), fading in.
  for (let j = 0; j < loopStart; j++) {
    const from = length - loopStart + j;
    const gain = Math.min(1, j / (2.5 * sampleRate));
    left[j] += left[from] * gain;
    right[j] += right[from] * gain;
  }
}

/** Tape echo from a mono send: filtered repeats with a little wow, the right side a half-delay later. */
function tapeEcho(send: Float32Array, left: Float32Array, right: Float32Array, delay: number, sampleRate: number, wrap: (index: number) => number, loopSeconds: number): void {
  const length = send.length, total = length + Math.ceil(4 * sampleRate);
  const size = Math.ceil(delay * 1.6 * sampleRate) + 64;
  const ring = new Float32Array(size);
  const low = new Svf(), high = new Svf();
  low.set(2600, 0.6, sampleRate); high.set(260, 0.6, sampleRate);
  const wow = fitRate(0.5, loopSeconds);
  const read = (k: number, back: number) => {
    const position = k - back;
    const base = Math.floor(position), frac = position - base;
    const a = base >= 0 ? ring[base % size] : 0, b = base + 1 >= 0 ? ring[(base + 1) % size] : 0;
    return a + (b - a) * frac;
  };
  for (let k = 0; k < total; k++) {
    const d = delay * sampleRate * (1 + 0.0015 * Math.sin(2 * Math.PI * wow * k / sampleRate));
    const wetL = read(k, d), wetR = read(k, d * 1.5);
    low.run(wetL); high.run(low.lp);
    ring[k % size] = (k < length ? send[k] : 0) + high.hp * 0.4;
    const at = wrap(k);
    if (at >= 0) { left[at] += wetL; right[at] += wetR; }
  }
}

/** A long, dark room (Freeverb's combs and allpasses, larger and damper than the eurobeat's), added in with the wrap. */
function room(inL: Float32Array, inR: Float32Array, left: Float32Array, right: Float32Array, size: number, damp: number, sampleRate: number, wrap: (index: number) => number): void {
  const length = inL.length, total = length + Math.ceil(6 * sampleRate);
  const scale = sampleRate / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], allpasses = [556, 441, 341, 225];
  const make = (offset: number) => ({
    combs: combs.map(t => ({ buffer: new Float32Array(Math.max(1, Math.round((t + offset) * scale * 1.12))), index: 0, store: 0 })),
    allpasses: allpasses.map(t => ({ buffer: new Float32Array(Math.max(1, Math.round((t + offset) * scale))), index: 0 })),
  });
  const sides = [make(0), make(23)];
  const predelay = Math.round(0.03 * sampleRate);
  const high = new Svf(), low = new Svf();
  high.set(220, 0.6, sampleRate); low.set(5500, 0.6, sampleRate);
  for (let k = 0; k < total; k++) {
    const j = k - predelay;
    high.run(j >= 0 && j < length ? (inL[j] + inR[j]) * 0.5 : 0);
    low.run(high.hp);
    const input = low.lp * 0.03;
    const at = wrap(k);
    for (let s = 0; s < 2; s++) {
      const side = sides[s];
      let y = 0;
      for (const comb of side.combs) {
        const out = comb.buffer[comb.index];
        comb.store = out * (1 - damp) + comb.store * damp;
        comb.buffer[comb.index] = input + comb.store * size;
        comb.index = comb.index + 1 === comb.buffer.length ? 0 : comb.index + 1;
        y += out;
      }
      for (const allpass of side.allpasses) {
        const buffered = allpass.buffer[allpass.index];
        allpass.buffer[allpass.index] = y + buffered * 0.5;
        allpass.index = allpass.index + 1 === allpass.buffer.length ? 0 : allpass.index + 1;
        y = buffered - y;
      }
      if (at >= 0) { if (s === 0) left[at] += y; else right[at] += y; }
    }
  }
}

/** The highest of a sample and the waveform halfway to the next one, for inter-sample peaks. */
function truePeak(channel: Float32Array, k: number): number {
  const a = channel[k - 1] ?? channel[k], b = channel[k], c = channel[k + 1] ?? b, d = channel[k + 2] ?? c;
  return Math.max(Math.abs(b), Math.abs((9 * (b + c) - a - d) / 16));
}

/** Look-ahead limiter (5 ms ahead, about 120 ms release), applying `gain` first. In place. */
function limit(left: Float32Array, right: Float32Array, gain: number, sampleRate: number): void {
  const length = left.length, ahead = Math.round(0.005 * sampleRate);
  const need = new Float32Array(length);
  for (let k = 0; k < length; k++) {
    const peak = Math.max(truePeak(left, k), truePeak(right, k)) * gain;
    need[k] = peak > CEILING ? CEILING / peak : 1;
  }
  const windowMin = new Float32Array(length), deque = new Int32Array(length);
  let head = 0, tail = 0;
  for (let k = length - 1; k >= 0; k--) {
    while (tail > head && need[deque[tail - 1]] >= need[k]) tail--;
    deque[tail++] = k;
    while (deque[head] > k + ahead) head++;
    windowMin[k] = need[deque[head]];
  }
  const release = 1 - Math.exp(-1 / (0.12 * sampleRate)), attack = 1 - Math.exp(-1 / (0.0015 * sampleRate));
  let g = 1;
  for (let k = 0; k < length; k++) {
    const target = windowMin[k];
    g += (target - g) * (target < g ? attack : release);
    const applied = Math.min(g, need[k]) * gain;
    left[k] *= applied; right[k] *= applied;
  }
}

/**
 * Tape: soft saturation with a touch of asymmetry (even harmonics), unity gain for small signals; 1.5 dB less boxiness
 * around 330 Hz, 1.5 dB more air above 6.5 kHz (brushes, ride), then a gentle top roll-off.
 */
function tape(left: Float32Array, right: Float32Array, sampleRate: number): void {
  const drive = 1.6, bias = 0.08, unity = drive * (1 - Math.tanh(bias) ** 2);
  const cutoff = 1 - Math.exp(-2 * Math.PI * 14000 / sampleRate);
  const mud = 10 ** (-1.5 / 20) - 1, air = 10 ** (1.5 / 20) - 1;
  for (const channel of [left, right]) {
    const body = new Svf(), top = new Svf();
    body.set(330, 0.8, sampleRate); top.set(6500, 0.7, sampleRate);
    let lp = 0;
    for (let k = 0; k < channel.length; k++) {
      let y = (Math.tanh(drive * channel[k] + bias) - Math.tanh(bias)) / unity;
      body.run(y); top.run(y);
      y += mud * body.bp / 0.8 + air * top.hp;
      lp += (y - lp) * cutoff;
      channel[k] = lp;
    }
  }
}

/**
 * Wow and flutter: a slowly wandering delay (a fraction of a millisecond), in place. Rates fit the loop and the loop
 * start reads back across the seam, so the loop stays seamless.
 */
function wowFlutter(left: Float32Array, right: Float32Array, amount: number, sampleRate: number, loopStart: number, wraps: boolean): void {
  if (amount <= 0) return;
  const length = left.length, loop = length - loopStart;
  const seconds = loop / sampleRate;
  const wow = fitRate(0.45, seconds), flutter = fitRate(5.8, seconds);
  const base = 0.002 * sampleRate, depthWow = 0.0009 * amount * sampleRate, depthFlutter = 0.00012 * amount * sampleRate;
  const history = 2048;
  for (const channel of [left, right]) {
    const ring = new Float32Array(history);
    for (let k = 0; k < length; k++) {
      ring[k % history] = channel[k];
      const t = (k - loopStart) / sampleRate;
      const d = base + depthWow * Math.sin(2 * Math.PI * wow * t) + depthFlutter * Math.sin(2 * Math.PI * flutter * t);
      const position = k - d;
      const index = Math.floor(position), frac = position - index;
      const sample = (i: number) => {
        // Before the loop start, a looping file plays the end of the loop (not processed yet: the original).
        if (wraps && k >= loopStart && i < loopStart) return channel[i + loop];
        return ring[Math.max(0, i) % history];
      };
      channel[k] = sample(index) + (sample(index + 1) - sample(index)) * frac;
    }
  }
}

/** Light glue: 1.8:1 above a threshold 10 dB over the mix's RMS, slow. In place. */
function glue(left: Float32Array, right: Float32Array, sampleRate: number): void {
  let sum = 0;
  for (let k = 0; k < left.length; k++) sum += left[k] * left[k] + right[k] * right[k];
  const threshold = (Math.sqrt(sum / (2 * left.length)) || 1e-6) * 10 ** (10 / 20);
  const attack = 1 - Math.exp(-1 / (0.02 * sampleRate)), release = 1 - Math.exp(-1 / (0.25 * sampleRate));
  let envelope = 0;
  for (let k = 0; k < left.length; k++) {
    const level = Math.max(Math.abs(left[k]), Math.abs(right[k]));
    envelope += (level - envelope) * (level > envelope ? attack : release);
    const gain = envelope > threshold ? (threshold * (envelope / threshold) ** (1 / 1.8)) / envelope : 1;
    left[k] *= gain; right[k] *= gain;
  }
}

export interface RenderOptions {
  /** Master bus (tape, glue, loudness, limiter); off gives the raw mix, for analysis. */
  master?: boolean;
  /** Only these parts (balance checks); the city beds come with 'beds'. */
  parts?: readonly (Part | 'beds')[];
  /** Stop after this many seconds (tests). */
  seconds?: number;
}

/** Renders a tune; a generator that yields the fraction done every few dozen events and returns the buffers. */
export function* renderTune(tune: GeneratedTune, sampleRate = 44100, options: RenderOptions = {}): Generator<number, StereoBuffer, void> {
  const master = options.master ?? true;
  const duration = Math.min(tune.duration, options.seconds ?? Infinity);
  const length = Math.ceil(duration * sampleRate);
  const wraps = duration >= tune.duration;
  const loopStart = Math.round(tune.loopStart * sampleRate);
  const loopSeconds = (length - loopStart) / sampleRate;
  const left = new Float32Array(length), right = new Float32Array(length);
  const verbL = new Float32Array(length), verbR = new Float32Array(length), echo = new Float32Array(length);
  const wrap = (index: number) => index < length ? index : wraps ? loopStart + (index - length) : -1;
  const want = (part: Part | 'beds') => !options.parts || options.parts.includes(part);
  if (want('beds')) beds(tune, sampleRate, left, right, wraps);

  const scratchL = new Float32Array(Math.ceil(sampleRate * 12)), scratchR = new Float32Array(scratchL.length);
  const autopan = fitRate(3.1, Math.max(1, loopSeconds));
  for (let index = 0; index < tune.events.length; index++) {
    const event: TuneEvent = tune.events[index];
    if (event.start >= duration) break;
    if (!want(event.part)) continue;
    const mix = MIX[event.part];
    const [voice, level] = voiceOf(tune, event.part);
    const { frames, stereo } = voice(event, tune, sampleRate, (tune.plan.seed ^ Math.imul(index + 1, 0x45d9f3b)) >>> 0, scratchL, scratchR);
    const offset = Math.round(event.start * sampleRate);
    const gain = mix.gain * event.vel * level;
    const pans = event.part === 'comp' && tune.plan.comp === 'rhodes';
    let gainL = gain * Math.cos((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    let gainR = gain * Math.sin((event.pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let k = 0; k < frames; k++) {
      const at = wrap(offset + k);
      if (at < 0 || at >= length) continue;
      if (pans && (k & 63) === 0) {
        // The Rhodes' stereo tremolo, in song time so all its notes sway together.
        const pan = Math.max(-1, Math.min(1, event.pan + 0.55 * Math.sin(2 * Math.PI * autopan * at / sampleRate)));
        gainL = gain * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2;
        gainR = gain * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
      }
      const l = stereo ? scratchL[k] * gain : scratchL[k] * gainL;
      const r = stereo ? scratchR[k] * gain : scratchL[k] * gainR;
      left[at] += l; right[at] += r;
      if (mix.reverb) { verbL[at] += l * mix.reverb; verbR[at] += r * mix.reverb; }
      if (mix.echo) echo[at] += (l + r) * 0.5 * mix.echo;
    }
    if (index % 48 === 47) yield index / tune.events.length;
  }

  const space = tune.plan.space;
  tapeEcho(echo, left, right, space.echo * tune.beatSeconds, sampleRate, wrap, Math.max(1, loopSeconds));
  room(verbL, verbR, left, right, space.room, space.damp, sampleRate, wrap);
  yield 1;
  if (!master) return { left, right, sampleRate };

  // Master: DC blocker, tape (driven from a fixed level), wow and flutter, glue, loudness, limiter.
  const r = 1 - 2 * Math.PI * 25 / sampleRate;
  for (const channel of [left, right]) {
    let previousIn = 0, previousOut = 0;
    for (let k = 0; k < length; k++) {
      const y = channel[k] - previousIn + r * previousOut;
      previousIn = channel[k]; previousOut = y; channel[k] = y;
    }
  }
  const pre = 10 ** ((-19 - loudness(left, right, sampleRate)) / 20);
  if (Number.isFinite(pre)) for (let k = 0; k < length; k++) { left[k] *= pre; right[k] *= pre; }
  tape(left, right, sampleRate);
  wowFlutter(left, right, space.wow, sampleRate, wraps ? loopStart : 0, wraps);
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

/** Renders a tune to the end in one go. */
export function renderTuneSync(tune: GeneratedTune, sampleRate = 44100, options: RenderOptions = {}): StereoBuffer {
  const generator = renderTune(tune, sampleRate, options);
  let result = generator.next();
  while (!result.done) result = generator.next();
  return result.value;
}
