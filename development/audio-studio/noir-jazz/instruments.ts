/**
 * The instruments of the neo-noir jazz generator (R290), all synthesized: breathy tenor sax, trumpet with a Harmon
 * mute, motor vibraphone, 80s synth lead, Rhodes (FM tine), soft felt piano (additive, inharmonic strings), plucked
 * and bowed upright bass, synth bass, CS-80-like pad, strings, brushes (swirls and taps), ride, hi-hat, feathered
 * kick, cross-stick, finger snaps, shaker, mallet tom, cymbal swells, and the city: a far siren, thunder, a car on wet
 * asphalt. Each voice writes one event into scratch buffers and says how many frames it wrote and whether in stereo.
 */
import { Svf, blep, midiHz, noiseSource } from '../eurobeat/eurobeat.ts';
import type { GeneratedTune, TuneEvent } from './compose.ts';

export interface VoiceResult { frames: number; stereo: boolean }
export type Voice = (event: TuneEvent, tune: GeneratedTune, sampleRate: number, seed: number, left: Float32Array, right: Float32Array) => VoiceResult;

const TAU = 2 * Math.PI;
const mono = (frames: number): VoiceResult => ({ frames, stereo: false });
const decay = (seconds: number, sampleRate: number) => Math.exp(-1 / Math.max(1e-4, seconds * sampleRate));

/** Pitch offset in semitones at time t: a scoop or legato glide in, a fall-off at the end, delayed vibrato. */
function bend(event: TuneEvent, t: number, rate: number, glideTime = 0.06): number {
  let semis = 0;
  if (event.glide) semis += event.glide * Math.exp(-t / glideTime);
  if (event.fall) {
    const from = event.dur - 0.24;
    if (t > from) { const x = Math.min(1, (t - from) / 0.24); semis -= event.fall * x * x; }
  }
  if (event.vib) semis += event.vib * Math.min(1, Math.max(0, (t - 0.28) / 0.4)) * Math.sin(TAU * rate * t);
  return semis;
}

/** Note-off envelope: 1 while held, then an exponential release. */
const released = (t: number, dur: number, release: number) => (t <= dur ? 1 : Math.exp(-(t - dur) / release));

// ------------------------------------------------------------------ horns and leads

/** Tenor sax: a band-limited saw through a dynamic low-pass and two body formants, with breath riding the waveform. */
export const tenor: Voice = (event, _tune, sampleRate, seed, out) => {
  const release = 0.12;
  const frames = Math.min(out.length, Math.ceil((event.dur + release) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const low = new Svf(), formant1 = new Svf(), formant2 = new Svf(), breathBand = new Svf(), dc = new Svf();
  formant1.set(560, 1.6, sampleRate); formant2.set(1600, 2.4, sampleRate); breathBand.set(2400, 0.8, sampleRate); dc.set(80, 0.7, sampleRate);
  const breathy = 0.14 + 0.32 * (1 - event.vel);
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const f = f0 * 2 ** (bend(event, t, 5.1) / 12);
    const dt = f / sampleRate;
    phase += dt; if (phase >= 1) phase -= 1;
    const saw = 2 * phase - 1 - blep(phase, dt);
    const attack = Math.min(1, t / 0.06);
    const swell = 1 + 0.18 * Math.min(1, t / Math.max(0.3, event.dur));
    const env = attack * attack * (3 - 2 * attack) * swell * released(t, event.dur, 0.05);
    if ((k & 31) === 0) low.set(Math.min(5200, f0 * (1.8 + 6.5 * env * event.vel)), 0.75, sampleRate);
    low.run(saw);
    formant1.run(low.lp); formant2.run(low.lp);
    const tone = low.lp * 0.75 + formant1.bp / 1.6 * 0.8 + formant2.bp / 2.4 * 0.45;
    breathBand.run(noise());
    const breath = breathBand.bp / 0.8 * breathy * (0.55 + 0.45 * Math.sin(TAU * phase));
    dc.run((tone + breath) * env);
    out[k] = dc.hp;
  }
  return mono(frames);
};

/** Trumpet with a Harmon mute: a bright saw, thin low end and a nasal resonance around 1.8 kHz; a nearly straight tone. */
export const trumpet: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 0.1) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const low = new Svf(), high = new Svf(), nasal = new Svf(), buzz = new Svf(), air = new Svf();
  high.set(650, 0.7, sampleRate); nasal.set(1800, 3.2, sampleRate); buzz.set(3300, 3, sampleRate); air.set(3000, 1, sampleRate);
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const f = f0 * 2 ** (bend(event, t, 5.6, 0.045) / 12);
    const dt = f / sampleRate;
    phase += dt; if (phase >= 1) phase -= 1;
    const saw = 2 * phase - 1 - blep(phase, dt);
    const attack = Math.min(1, t / 0.03);
    const env = attack * (0.86 + 0.14 * Math.exp(-t / 0.12)) * released(t, event.dur, 0.04);
    if ((k & 31) === 0) low.set(Math.min(7500, f0 * (3.5 + 9 * env * event.vel)), 0.7, sampleRate);
    low.run(saw); high.run(low.lp); nasal.run(high.hp); buzz.run(high.hp);
    air.run(noise());
    out[k] = (high.hp * 0.3 + nasal.bp / 3.2 * 1.25 + buzz.bp / 3 * 0.4 + air.bp * 0.04) * env;
  }
  return mono(frames);
};

/** Vibraphone: tuned bar modes (1, 3.93, 9.2), a soft yarn mallet, the motor's tremolo; rings with the pedal. */
export const vibes: Voice = (event, tune, sampleRate, seed, out) => {
  const ring = Math.max(event.dur, 1.4);
  const frames = Math.min(out.length, Math.ceil((ring + 0.9) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const mallet = new Svf();
  mallet.set(2600, 0.7, sampleRate);
  out.fill(0, 0, frames);
  const t1 = Math.min(6, Math.max(1.6, 4.2 * (260 / f0) ** 0.4));
  const modes: [number, number, number][] = [[1, 1, t1], [3.93, 0.3 * event.vel, 0.42], [9.2, 0.09 * event.vel, 0.13]];
  for (const [ratio, amp, tau] of modes) {
    const w = TAU * f0 * ratio / sampleRate;
    if (f0 * ratio > sampleRate * 0.45) continue;
    const c = 2 * Math.cos(w), d = decay(tau, sampleRate);
    let previous = -Math.sin(w), current = 0, a = amp;
    for (let k = 0; k < frames; k++) {
      out[k] += current * a;
      const next = c * current - previous; previous = current; current = next; a *= d;
    }
  }
  // The motor: a slow, deep tremolo, in time with the song so every note shares it.
  const rate = 4.6 + 0.6 * (tune.plan.seed % 7) / 7;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    mallet.run(noise());
    const tremolo = 1 - 0.3 * (0.5 + 0.5 * Math.sin(TAU * rate * (event.start + t)));
    out[k] = (out[k] * tremolo + mallet.lp * 0.25 * event.vel * Math.exp(-t / 0.004)) * Math.min(1, t / 0.0015) * released(t, ring, 0.3);
  }
  return mono(frames);
};

/** 80s synth lead: two detuned saws and a sub square through a soft low-pass that opens with each note. */
export const synthLead: Voice = (event, _tune, sampleRate, _seed, out) => {
  const release = 0.4;
  const frames = Math.min(out.length, Math.ceil((event.dur + release) * sampleRate));
  const f0 = midiHz(event.note);
  const filter = new Svf();
  const phases = [0, 0.37, 0.71];
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const f = f0 * 2 ** (bend(event, t, 5.3, 0.11) / 12);
    let y = 0;
    [1.004, 0.996, 0.5].forEach((ratio, i) => {
      const dt = f * ratio / sampleRate;
      phases[i] += dt; if (phases[i] >= 1) phases[i] -= 1;
      y += i < 2 ? (2 * phases[i] - 1 - blep(phases[i], dt)) * 0.5 : (phases[i] < 0.5 ? 0.25 : -0.25);
    });
    const attack = Math.min(1, t / 0.07);
    const env = attack * released(t, event.dur, 0.18);
    if ((k & 31) === 0) filter.set(500 + 1700 * event.vel * Math.min(1, t / 0.25) * (0.75 + 0.25 * Math.exp(-t / 0.6)), 1.1, sampleRate);
    filter.run(y);
    out[k] = filter.lp * env;
  }
  return mono(frames);
};

// ------------------------------------------------------------------ keys

/** Rhodes: two-operator FM with a bright attack that mellows, and the tine's metallic tick. */
export const rhodes: Voice = (event, _tune, sampleRate, _seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 0.18) * sampleRate));
  const f0 = midiHz(event.note);
  const w = TAU * f0 / sampleRate;
  const tau = Math.min(5, Math.max(0.8, 3 * (200 / f0) ** 0.45));
  const index0 = 0.7 + 1.5 * event.vel;
  const tine = f0 * 7.1 < sampleRate * 0.45;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const phase = w * k;
    const index = index0 * Math.exp(-t / 0.22) + 0.22;
    let y = Math.sin(phase + index * Math.sin(phase)) * Math.exp(-t / tau);
    if (tine) y += 0.16 * event.vel * Math.sin(7.1 * phase) * Math.exp(-t / 0.014);
    out[k] = Math.tanh(1.25 * y) / 1.1 * Math.min(1, t / 0.002) * released(t, event.dur, 0.07);
  }
  return mono(frames);
};

/** Soft felt piano: inharmonic partials with two-stage decay, a pair of slightly detuned strings, a felt hammer. */
export const piano: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil((Math.min(event.dur, 8) + 0.35) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const hammer = new Svf();
  hammer.set(1900, 0.8, sampleRate);
  out.fill(0, 0, frames);
  const inharmonicity = 0.00012 * Math.sqrt(f0 / 261);
  const tau1 = Math.min(8, Math.max(0.7, 4.5 * (130 / f0) ** 0.6));
  const partials = Math.min(14, Math.floor(6000 / f0));
  const tilt = 1.95 - 0.55 * event.vel;
  for (let n = 1; n <= partials; n++) {
    const fn = n * f0 * Math.sqrt(1 + inharmonicity * n * n);
    if (fn > sampleRate * 0.45) break;
    const amp = Math.abs(Math.sin(n * Math.PI / 7.7)) / n ** tilt;
    const tau = tau1 / (1 + 0.38 * (n - 1));
    const strings = n <= 3 ? [1 - 0.00035, 1 + 0.00035] : [1];
    for (const detune of strings) {
      const w = TAU * fn * detune / sampleRate;
      const c = 2 * Math.cos(w);
      const fast = decay(tau * 0.28, sampleRate), slow = decay(tau, sampleRate);
      let previous = -Math.sin(w), current = 0, a = amp * 0.62 / strings.length, b = amp * 0.38 / strings.length;
      for (let k = 0; k < frames; k++) {
        out[k] += current * (a + b);
        const next = c * current - previous; previous = current; current = next; a *= fast; b *= slow;
      }
    }
  }
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    hammer.run(noise());
    out[k] = (out[k] + hammer.bp * 0.06 * event.vel * Math.exp(-t / 0.008)) * Math.min(1, t / 0.0015) * released(t, event.dur, 0.11);
  }
  return mono(frames);
};

// ------------------------------------------------------------------ bass

/** Plucked upright: warm partials plucked near the fingerboard's end, each dying faster than the one below, a finger thump. */
export const upright: Voice = (event, _tune, sampleRate, seed, out) => {
  const held = Math.min(event.dur, 6);
  const frames = Math.min(out.length, Math.ceil((held + 0.12) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const finger = new Svf(), warm = new Svf();
  finger.set(700, 0.7, sampleRate); warm.set(2200, 0.6, sampleRate);
  out.fill(0, 0, frames);
  const tau1 = Math.min(2.4, 1.25 * (110 / f0) ** 0.5);
  const partials = Math.min(14, Math.floor(4200 / f0));
  for (let n = 1; n <= partials; n++) {
    const fn = n * f0 * (1 + 0.00003 * n * n);
    const amp = Math.abs(Math.sin(n * Math.PI * 0.19)) / n ** (1.35 - 0.25 * event.vel);
    const w = TAU * fn / sampleRate, c = 2 * Math.cos(w), d = decay(tau1 / (1 + 0.6 * (n - 1)), sampleRate);
    let previous = -Math.sin(w), current = 0, a = amp;
    for (let k = 0; k < frames; k++) {
      out[k] += current * a;
      const next = c * current - previous; previous = current; current = next; a *= d;
    }
  }
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    finger.run(noise());
    warm.run(out[k] + finger.lp * 0.5 * event.vel * Math.exp(-t / 0.012));
    out[k] = warm.lp * Math.min(1, t / 0.003) * released(t, held, 0.06);
  }
  return mono(frames);
};

/** Bowed upright (arco): a saw through a woody low-pass, a slow bow attack, vibrato and bow noise. */
export const arco: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 0.4) * sampleRate));
  const f0 = midiHz(event.note);
  const noise = noiseSource(seed);
  const low = new Svf(), body = new Svf(), bow = new Svf();
  low.set(820, 0.8, sampleRate); body.set(240, 1.3, sampleRate); bow.set(1300, 1, sampleRate);
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const f = f0 * 2 ** ((0.07 * Math.min(1, Math.max(0, (t - 0.3) / 0.5)) * Math.sin(TAU * 4.8 * t)) / 12);
    const dt = f / sampleRate;
    phase += dt; if (phase >= 1) phase -= 1;
    low.run(2 * phase - 1 - blep(phase, dt)); body.run(low.lp); bow.run(noise());
    const attack = Math.min(1, t / 0.22);
    const env = attack * attack * (1 + 0.1 * Math.min(1, t / Math.max(0.5, event.dur))) * released(t, event.dur, 0.16);
    out[k] = (low.lp * 0.8 + body.bp / 1.3 * 0.6 + bow.bp * 0.05) * env;
  }
  return mono(frames);
};

/** Synth bass: a sine and a little saw through a low-pass that closes after each note, gliding when asked. */
export const synthBass: Voice = (event, _tune, sampleRate, _seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 0.12) * sampleRate));
  const f0 = midiHz(event.note);
  const filter = new Svf();
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const f = f0 * 2 ** (bend(event, t, 5, 0.08) / 12);
    const dt = f / sampleRate;
    phase += dt; if (phase >= 1) phase -= 1;
    const y = Math.sin(TAU * phase) + 0.35 * (2 * phase - 1 - blep(phase, dt));
    if ((k & 31) === 0) filter.set(170 + 650 * event.vel * Math.exp(-t / 0.22), 0.9, sampleRate);
    filter.run(y);
    out[k] = filter.lp * Math.min(1, t / 0.006) * (0.82 + 0.18 * Math.exp(-t / 0.35)) * released(t, event.dur, 0.06);
  }
  return mono(frames);
};

// ------------------------------------------------------------------ pads and strings

/** CS-80-like pad: two detuned saws, a slow swell of filter and level, a long release. */
export const pad: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 1.6) * sampleRate));
  const f0 = midiHz(event.note);
  const filter = new Svf();
  const phases = [(seed % 97) / 97, (seed % 89) / 89];
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    let y = 0;
    [1.0045, 0.9955].forEach((ratio, i) => {
      const dt = f0 * ratio * (1 + 0.0012 * Math.sin(TAU * (0.31 + 0.07 * i) * t)) / sampleRate;
      phases[i] += dt; if (phases[i] >= 1) phases[i] -= 1;
      y += (2 * phases[i] - 1 - blep(phases[i], dt)) * 0.5;
    });
    const swell = Math.min(1, t / 0.9);
    if ((k & 31) === 0) filter.set(320 + 1400 * swell * swell, 1.15, sampleRate);
    filter.run(y);
    out[k] = filter.lp * swell * released(t, event.dur, 0.7);
  }
  return mono(frames);
};

/** Strings: three detuned saws with their own vibrato, a slow bow, dark. */
export const strings: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil((event.dur + 1.2) * sampleRate));
  const f0 = midiHz(event.note);
  const low = new Svf(), high = new Svf();
  low.set(2600, 0.7, sampleRate); high.set(220, 0.7, sampleRate);
  const phases = [0, 0.31, 0.67].map(p => (p + (seed % 13) / 13) % 1);
  const detunes = [1, 1.004, 0.9948];
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const vibrato = 1 + 0.004 * Math.min(1, t / 0.6) * Math.sin(TAU * (5 + 0.4 * i) * t + i * 2.1);
      const dt = f0 * detunes[i] * vibrato / sampleRate;
      phases[i] += dt; if (phases[i] >= 1) phases[i] -= 1;
      y += (2 * phases[i] - 1 - blep(phases[i], dt)) / 3;
    }
    low.run(y); high.run(low.lp);
    const attack = Math.min(1, t / 0.6);
    out[k] = high.hp * attack * attack * released(t, event.dur, 0.5);
  }
  return mono(frames);
};

// ------------------------------------------------------------------ drums

const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
/** Six detuned square waves (the classic metallic source) for cymbals and hats. */
function metal(scale: number, sampleRate: number) {
  const phases = METAL.map((_, i) => i * 0.137);
  const steps = METAL.map(f => f * scale / sampleRate);
  return () => {
    let y = 0;
    for (let i = 0; i < 6; i++) { phases[i] += steps[i]; if (phases[i] >= 1) phases[i] -= 1; y += phases[i] < 0.5 ? 1 : -1; }
    return y / 6;
  };
}

/** Brush swirl: a hushed band of noise rising and falling over the stroke, the bristles fluttering, sweeping across. */
export const swish: Voice = (event, _tune, sampleRate, seed, left, right) => {
  const frames = Math.min(left.length, Math.ceil(event.dur * sampleRate));
  const noise = noiseSource(seed), flutter = noiseSource(seed ^ 0x55);
  const band = new Svf(), wobble = new Svf();
  band.set(3600, 0.6, sampleRate); wobble.set(22, 0.7, sampleRate);
  // Low-passed noise shrinks with the bandwidth: scale it back to about ±1 at any sample rate.
  const norm = Math.sqrt(sampleRate / 22);
  for (let k = 0; k < frames; k++) {
    const x = k / frames;
    band.run(noise()); wobble.run(flutter());
    const env = Math.sin(Math.PI * x) ** 1.4 * Math.max(0.3, 0.78 + 0.22 * wobble.lp * norm);
    const y = band.bp / 0.6 * env;
    const pan = Math.max(-1, Math.min(1, event.pan + (x - 0.5) * 0.6));
    left[k] = y * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2;
    right[k] = y * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
  }
  return { frames, stereo: true };
};

/** Brush tap on the snare: a soft slap, a little drum body and the wires. */
export const brush: Voice = (_event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(0.5 * sampleRate));
  const noise = noiseSource(seed);
  const band = new Svf(), wires = new Svf();
  band.set(2600, 0.7, sampleRate); wires.set(4200, 0.7, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const n = noise();
    band.run(n); wires.run(n);
    out[k] = (band.bp / 0.7 * Math.exp(-t / 0.085) + Math.sin(TAU * 185 * t) * 0.3 * Math.exp(-t / 0.04) + wires.hp * 0.25 * Math.exp(-t / 0.14)) * Math.min(1, t / 0.002);
  }
  return mono(frames);
};

/** Snare: the drum machine's big snare (a body and a long noise tail), or a soft stick ghost note. */
export const snare: Voice = (_event, tune, sampleRate, seed, out) => {
  const machine = tune.plan.drums === 'machine';
  const frames = Math.min(out.length, Math.ceil((machine ? 0.7 : 0.25) * sampleRate));
  const noise = noiseSource(seed);
  const band = new Svf(), wires = new Svf();
  band.set(machine ? 1800 : 2100, 0.6, sampleRate); wires.set(5000, 0.7, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const n = noise();
    band.run(n); wires.run(n);
    out[k] = machine
      ? Math.sin(TAU * 185 * t) * 0.6 * Math.exp(-t / 0.08) + band.bp / 0.6 * 0.7 * Math.exp(-t / 0.16) + wires.hp * 0.35 * Math.exp(-t / 0.12)
      : Math.sin(TAU * 210 * t) * 0.4 * Math.exp(-t / 0.03) + band.bp / 0.6 * 0.6 * Math.exp(-t / 0.05);
  }
  return mono(frames);
};

/** Ride: the metallic source through a bright band, a ping on the stick, a long wash and a hint of the bell. */
export const ride: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(1.8 * sampleRate));
  const source = metal(1.9, sampleRate), noise = noiseSource(seed);
  const band = new Svf(), high = new Svf(), ping = new Svf();
  band.set(5200, 0.8, sampleRate); high.set(3000, 0.7, sampleRate); ping.set(7000, 1.5, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    band.run(source() + 0.3 * noise()); high.run(band.bp); ping.run(noise());
    const bell = (Math.sin(TAU * 1340 * t) + 0.6 * Math.sin(TAU * 3690 * t)) * 0.12 * Math.exp(-t / 0.5);
    out[k] = (high.hp * Math.exp(-t / 1.1) * (1 + 0.8 * Math.exp(-t / 0.025)) + ping.bp * 0.25 * event.vel * Math.exp(-t / 0.012) + bell) * Math.min(1, t / 0.0008);
  }
  return mono(frames);
};

/** Hi-hat closed with the foot: a short metallic chick. */
export const hat: Voice = (_event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(0.18 * sampleRate));
  const source = metal(2.4, sampleRate), noise = noiseSource(seed);
  const high = new Svf(), chick = new Svf();
  high.set(7500, 0.7, sampleRate); chick.set(900, 1, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    high.run(source() + 0.4 * noise()); chick.run(noise());
    out[k] = (high.hp * Math.exp(-t / 0.03) + chick.bp * 0.3 * Math.exp(-t / 0.015)) * Math.min(1, t / 0.002);
  }
  return mono(frames);
};

/** Kick: a feathered jazz kick (a soft low thump), or the drum machine's round one. */
export const kick: Voice = (_event, tune, sampleRate, _seed, out) => {
  const machine = tune.plan.drums === 'machine';
  const frames = Math.min(out.length, Math.ceil((machine ? 0.9 : 0.5) * sampleRate));
  const [from, to, bendTime, tau] = machine ? [58, 43, 0.08, 0.45] : [74, 50, 0.05, 0.22];
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    phase += (to + (from - to) * Math.exp(-t / bendTime)) / sampleRate;
    const y = Math.sin(TAU * phase) * Math.exp(-t / tau) * Math.min(1, t / 0.002);
    out[k] = machine ? Math.tanh(1.4 * y) : y;
  }
  return mono(frames);
};

/** Cross-stick on the rim: a short woody click. */
export const rim: Voice = (_event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(0.15 * sampleRate));
  const noise = noiseSource(seed);
  const band = new Svf();
  band.set(2500, 3, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    band.run(noise());
    out[k] = (Math.sin(TAU * 1650 * t) * Math.exp(-t / 0.012) * 0.6 + Math.sin(TAU * 520 * t) * Math.exp(-t / 0.02) * 0.5 + band.bp / 3 * Math.exp(-t / 0.01)) * Math.min(1, t / 0.0006);
  }
  return mono(frames);
};

/** Finger snap: a dry crack of noise. */
export const snap: Voice = (_event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(0.2 * sampleRate));
  const noise = noiseSource(seed);
  const band = new Svf(), crack = new Svf();
  band.set(2300, 1.4, sampleRate); crack.set(5000, 0.7, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const n = noise();
    band.run(n); crack.run(n);
    out[k] = (band.bp / 1.4 * 1.2 * Math.exp(-t / 0.025) + crack.hp * 0.5 * Math.exp(-t / 0.006)) * Math.min(1, t / 0.0006);
  }
  return mono(frames);
};

/** Shaker: a short hiss that swells in and dies. */
export const shaker: Voice = (_event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(0.2 * sampleRate));
  const noise = noiseSource(seed);
  const high = new Svf();
  high.set(5500, 0.7, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    high.run(noise());
    out[k] = high.hp * Math.min(1, t / 0.012) * Math.exp(-Math.max(0, t - 0.012) / 0.045);
  }
  return mono(frames);
};

/** Mallet on the floor tom: a soft, low, slightly falling boom. */
export const tom: Voice = (_event, _tune, sampleRate, _seed, out) => {
  const frames = Math.min(out.length, Math.ceil(1.4 * sampleRate));
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    phase += (84 + 10 * Math.exp(-t / 0.1)) / sampleRate;
    out[k] = (Math.sin(TAU * phase) + 0.25 * Math.sin(TAU * 1.5 * phase)) * Math.min(1, t / 0.015) * Math.exp(-t / 0.55);
  }
  return mono(frames);
};

/** Cymbal: a mallet swell that grows into the downbeat (tone 1), or a soft hit. */
export const cymbal: Voice = (event, _tune, sampleRate, seed, out) => {
  const swell = (event.tone ?? 0) > 0.5;
  const frames = Math.min(out.length, Math.ceil((swell ? event.dur + 1.6 : 3) * sampleRate));
  const source = metal(1.6, sampleRate), noise = noiseSource(seed);
  const band = new Svf(), high = new Svf();
  band.set(4500, 0.6, sampleRate); high.set(2500, 0.7, sampleRate);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    band.run(source() + 0.5 * noise()); high.run(band.bp);
    const env = swell ? (t < event.dur ? (t / event.dur) ** 2.2 : Math.exp(-(t - event.dur) / 0.5)) : Math.exp(-t / 2.2) * Math.min(1, t / 0.002);
    out[k] = high.hp * env;
  }
  return mono(frames);
};

// ------------------------------------------------------------------ the city

/** A siren far away: a slow two-way wail behind buildings, sinking with the Doppler shift as it drives off. */
export const siren: Voice = (event, _tune, sampleRate, _seed, out) => {
  const frames = Math.min(out.length, Math.ceil(event.dur * sampleRate));
  const far = new Svf();
  far.set(1400, 0.7, sampleRate);
  const period = 3.2 + 0.8 * (event.tone ?? 0.5);
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate, x = t / event.dur;
    const f = (640 + 520 * (0.5 - 0.5 * Math.cos(TAU * t / period))) * (1.015 - 0.03 * x);
    phase += f / sampleRate;
    far.run(Math.sin(TAU * phase) + 0.35 * Math.sin(2 * TAU * phase) + 0.15 * Math.sin(3 * TAU * phase));
    const env = Math.sin(Math.PI * Math.min(1, x)) ** 2;
    out[k] = far.lp * env * 0.5;
  }
  return mono(frames);
};

/** Thunder far off: a crackle, then a long irregular rumble. */
export const thunder: Voice = (event, _tune, sampleRate, seed, out) => {
  const frames = Math.min(out.length, Math.ceil(event.dur * sampleRate));
  const noise = noiseSource(seed), roll = noiseSource(seed ^ 0x77);
  const low = new Svf(), crackle = new Svf(), rumble = new Svf();
  low.set(160, 0.7, sampleRate); crackle.set(520, 0.8, sampleRate); rumble.set(2.5, 0.7, sampleRate);
  const delay = 0.2 + 0.6 * (event.tone ?? 0.5);
  const norm = Math.sqrt(sampleRate / 2.5);
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate;
    const n = noise();
    low.run(n); crackle.run(n); rumble.run(roll());
    const env = Math.min(1, Math.max(0, t - delay) / 0.35) * Math.exp(-Math.max(0, t - delay) / 2.4) * (0.45 + 0.55 * Math.min(2, Math.abs(rumble.lp * norm)));
    out[k] = (low.lp * 2.2 + crackle.bp * 0.3 * Math.exp(-Math.max(0, t - delay) / 0.6)) * env;
  }
  return mono(frames);
};

/** A car passing on wet asphalt, a street away: tyre hiss and a low engine, swelling and sweeping across. */
export const car: Voice = (event, _tune, sampleRate, seed, left, right) => {
  const frames = Math.min(left.length, Math.ceil(event.dur * sampleRate));
  const noise = noiseSource(seed);
  const hiss = new Svf(), spray = new Svf(), engine = new Svf();
  spray.set(3200, 0.7, sampleRate); engine.set(260, 0.8, sampleRate);
  let phase = 0;
  for (let k = 0; k < frames; k++) {
    const t = k / sampleRate, x = t / event.dur;
    const near = Math.exp(-(((x - 0.5) / 0.2) ** 2));
    if ((k & 63) === 0) hiss.set(700 + 900 * near + 300 * (0.5 - x), 0.9, sampleRate);
    const n = noise();
    hiss.run(n); spray.run(n);
    phase += (52 * (1.04 - 0.08 * x)) / sampleRate; if (phase >= 1) phase -= 1;
    engine.run(2 * phase - 1);
    const y = (hiss.bp / 0.9 * 0.8 + spray.hp * 0.3 + engine.lp * 0.5) * near;
    const pan = event.pan * (2 * x - 1) * 0.8;
    left[k] = y * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2;
    right[k] = y * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
  }
  return { frames, stereo: true };
};
