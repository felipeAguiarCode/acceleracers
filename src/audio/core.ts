/** Shared Web Audio helpers: voice budget, noise, tones and FM voices. Nothing here creates an AudioContext. */

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const dbToGain = (db: number) => 10 ** (db / 20);
export const frequencyForNote = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function setSmooth(parameter: AudioParam, value: number, context: BaseAudioContext, smoothing = 0.055): void {
  parameter.setTargetAtTime(value, context.currentTime, smoothing);
}

/** Deterministic white noise (xorshift), 2 s, shared by every noise voice. */
export function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  let random = 0x53874725;
  for (let index = 0; index < data.length; index++) {
    random ^= random << 13;
    random ^= random >>> 17;
    random ^= random << 5;
    data[index] = ((random >>> 0) / 4294967296) * 2 - 1;
  }
  return buffer;
}

/** Hann window sampled for `setValueCurveAtTime`; 50 % overlapped grains sum to a constant level. */
export function hannCurve(points = 33, peak = 1): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let index = 0; index < points; index++) curve[index] = peak * Math.sin(Math.PI * index / (points - 1)) ** 2;
  return curve;
}

/** Transient voices (one-shots, grains, notes) share one budget so bursts never pile up. */
export class VoicePool {
  readonly voices = new Set<AudioScheduledSourceNode>();
  constructor(readonly limit: number) {}

  get full(): boolean { return this.voices.size >= this.limit; }

  track(source: AudioScheduledSourceNode, nodes: AudioNode[], end: number): void {
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    };
    source.stop(end);
  }

  stopAll(): void {
    for (const source of this.voices) {
      try { source.stop(); } catch { /* Already ended. */ }
    }
    this.voices.clear();
  }
}

export interface SynthKit {
  context: BaseAudioContext;
  pool: VoicePool;
  noise: AudioBuffer;
}

export function playTone(
  kit: SynthKit, target: AudioNode, frequency: number, start: number,
  duration: number, volume: number, type: OscillatorType = 'triangle', endFrequency?: number,
): void {
  if (kit.pool.full) return;
  const { context } = kit;
  const voice = context.createOscillator();
  const envelope = context.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(frequency, start);
  if (endFrequency) voice.frequency.exponentialRampToValueAtTime(Math.max(10, endFrequency), start + duration * 0.7);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(0.014, duration * 0.14));
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  voice.connect(envelope).connect(target);
  voice.start(start);
  kit.pool.track(voice, [envelope], start + duration + 0.025);
}

export function playNoise(
  kit: SynthKit, target: AudioNode, start: number, duration: number, volume: number,
  frequency: number, filterType: BiquadFilterType = 'bandpass', endFrequency?: number, q = 0.65,
): void {
  if (kit.pool.full) return;
  const { context } = kit;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  source.buffer = kit.noise;
  filter.type = filterType;
  filter.frequency.setValueAtTime(frequency, start);
  if (endFrequency) filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  filter.Q.value = q;
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.007);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(envelope).connect(target);
  source.start(start, (start * 0.319) % 1.2);
  kit.pool.track(source, [filter, envelope], start + duration + 0.015);
}

export interface FmNote {
  /** Carrier frequency in Hz. */
  frequency: number;
  start: number;
  duration: number;
  volume: number;
  /** Modulator frequency = carrier × ratio (3.5 bell, 1 brass, 2 square-ish). */
  ratio?: number;
  /** Peak modulation index (in multiples of the modulator frequency); decays to `indexEnd`. */
  index?: number;
  indexEnd?: number;
  attack?: number;
  carrier?: OscillatorType;
  /** Pitch bend at the start, in semitones (arcade brass "scoop"). */
  scoop?: number;
  detune?: number;
}

/** Two-operator FM voice: bells, electric piano and arcade brass stabs. */
export function playFm(kit: SynthKit, target: AudioNode, note: FmNote): void {
  if (kit.pool.full) return;
  const { context } = kit;
  const {
    frequency, start, duration, volume, ratio = 3.5, index = 3, indexEnd = 0.2,
    attack = 0.006, carrier: carrierType = 'sine', scoop = 0, detune = 0,
  } = note;
  const carrier = context.createOscillator();
  const modulator = context.createOscillator();
  const depth = context.createGain();
  const envelope = context.createGain();
  const end = start + duration;
  carrier.type = carrierType;
  carrier.detune.value = detune;
  const modFrequency = frequency * ratio;
  if (scoop) {
    carrier.frequency.setValueAtTime(frequency * 2 ** (scoop / 12), start);
    carrier.frequency.exponentialRampToValueAtTime(frequency, start + 0.06);
  } else {
    carrier.frequency.setValueAtTime(frequency, start);
  }
  modulator.frequency.setValueAtTime(modFrequency, start);
  depth.gain.setValueAtTime(modFrequency * index, start);
  depth.gain.exponentialRampToValueAtTime(Math.max(0.01, modFrequency * indexEnd), end);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  modulator.connect(depth).connect(carrier.frequency);
  carrier.connect(envelope).connect(target);
  modulator.start(start);
  carrier.start(start);
  modulator.stop(end + 0.03);
  kit.pool.track(carrier, [modulator, depth, envelope], end + 0.03);
}

export interface BrassNote {
  frequency: number;
  start: number;
  duration: number;
  volume: number;
  /** Filter opening in Hz above the base cutoff. */
  brightness?: number;
  release?: number;
}

/** Classic analog synth brass: two detuned saws through a lowpass with a fast filter envelope. */
export function playBrass(kit: SynthKit, target: AudioNode, note: BrassNote): void {
  if (kit.pool.voices.size + 2 > kit.pool.limit) return;
  const { context } = kit;
  const { frequency, start, duration, volume, brightness = 3200, release = 0.12 } = note;
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  const end = start + duration + release;
  filter.type = 'lowpass';
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(frequency * 1.5, start);
  filter.frequency.exponentialRampToValueAtTime(frequency * 1.5 + brightness, start + 0.05);
  filter.frequency.exponentialRampToValueAtTime(frequency * 1.5 + brightness * 0.35, start + duration);
  filter.frequency.exponentialRampToValueAtTime(frequency * 1.2, end);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(volume, start + 0.025);
  envelope.gain.setTargetAtTime(volume * 0.78, start + 0.05, 0.08);
  envelope.gain.setValueAtTime(volume * 0.78, start + duration);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);
  filter.connect(envelope).connect(target);
  const saws = [-9, 8].map(cents => {
    const saw = context.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(frequency * 0.985, start);
    saw.frequency.exponentialRampToValueAtTime(frequency, start + 0.04);
    saw.detune.value = cents;
    saw.connect(filter);
    saw.start(start);
    return saw;
  });
  saws[1].stop(end + 0.02);
  kit.pool.track(saws[0], [saws[1], filter, envelope], end + 0.02);
}
