/**
 * Mixer: engine / sfx / music / ui buses into a master compressor. Music ducks under big events.
 * Volumes are 0..1 user settings (Options / pause menu); the bus trims below keep the default mix balanced.
 * Tunnel reverb: the engine and effects buses also feed a convolver (a generated concrete-tube impulse response:
 * early slaps off the walls, then a dense ~2 s tail) whose return rises with `setTunnel`.
 */
import { clamp, setSmooth } from './core';

export interface Volumes { master: number; engine: number; sfx: number; music: number; ui: number }
export const DEFAULT_VOLUMES: Volumes = { master: 0.8, engine: 0.85, sfx: 0.85, music: 0.6, ui: 0.8 };

const BUS_TRIM = { engine: 0.62, sfx: 0.8, music: 0.42, ui: 0.55 } as const;
/** Tunnel reverb: tail length (s), early reflections (s), send levels per bus and the return at full depth. */
export const TUNNEL_REVERB = { seconds: 2.3, decay: 2.1, early: [0.011, 0.019, 0.027, 0.041, 0.058], engineSend: 0.75, sfxSend: 0.6, wet: 0.62, tone: 5200 };
export type BusName = keyof typeof BUS_TRIM;

export interface Mixer {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly buses: Record<BusName, GainNode>;
  /** Engine-only tone stage: camera EQ (bumper view is muffled with more intake). */
  readonly engineEq: { low: BiquadFilterNode; high: BiquadFilterNode };
  setOn(on: boolean): void;
  setVolumes(volumes: Partial<Volumes>): void;
  readonly volumes: Volumes;
  /** Temporarily lowers music (and optionally engine) for a jingle or crash. */
  duck(amount: number, seconds: number, includeEngine?: boolean): void;
  setCameraMode(mode: string): void;
  /** 0..1 depth inside a tunnel: reverb on the engine and effects. */
  setTunnel(amount: number): void;
  readonly tunnel: number;
  /** RMS level of the final mix (0..1), for diagnostics. */
  level(): number;
  dispose(): void;
}

/** Stereo impulse response of a road tunnel: a few hard early slaps, then decaying noise, darker as it fades. */
export function tunnelImpulse(context: BaseAudioContext): AudioBuffer {
  const rate = context.sampleRate;
  const length = Math.round(TUNNEL_REVERB.seconds * rate);
  const buffer = context.createBuffer(2, length, rate);
  let seed = 0x51f15e;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const envelope = Math.exp(-6.9 * t / TUNNEL_REVERB.decay) * Math.min(1, t / 0.008);
      // One-pole lowpass that closes as the tail ages (air and concrete eat the highs).
      const k = 0.85 - 0.6 * Math.min(1, t / TUNNEL_REVERB.decay);
      smooth += (random() - smooth) * k;
      data[i] = smooth * envelope * 0.5;
    }
    TUNNEL_REVERB.early.forEach((at, index) => {
      const i = Math.round((at + channel * 0.0023 * (index % 2 ? 1 : -1)) * rate);
      if (i > 0 && i < length) data[i] += (index % 2 ? -1 : 1) * (0.7 - index * 0.1);
    });
  }
  return buffer;
}

export function createMixer(context: AudioContext, initial: Volumes = DEFAULT_VOLUMES): Mixer {
  const volumes = { ...initial };
  let on = false;
  const master = context.createGain();
  master.gain.value = 0;
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 18;
  compressor.ratio.value = 3.2;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.22;
  master.connect(compressor).connect(context.destination);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  compressor.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);

  const bus = (name: BusName) => {
    const node = context.createGain();
    node.gain.value = BUS_TRIM[name] * volumes[name];
    return node;
  };
  const buses = { engine: bus('engine'), sfx: bus('sfx'), music: bus('music'), ui: bus('ui') };
  const low = context.createBiquadFilter();
  low.type = 'lowshelf'; low.frequency.value = 220; low.gain.value = 0;
  const high = context.createBiquadFilter();
  high.type = 'lowpass'; high.frequency.value = 16000; high.Q.value = 0.5;
  low.connect(high).connect(buses.engine);
  buses.engine.connect(master);
  buses.sfx.connect(master);
  buses.music.connect(master);
  buses.ui.connect(master);
  // Tunnel reverb (sends from the engine and effects, return into the master).
  const convolver = context.createConvolver();
  convolver.buffer = tunnelImpulse(context);
  const reverbTone = context.createBiquadFilter();
  reverbTone.type = 'lowpass'; reverbTone.frequency.value = TUNNEL_REVERB.tone; reverbTone.Q.value = 0.4;
  const reverbReturn = context.createGain();
  reverbReturn.gain.value = 0;
  convolver.connect(reverbTone).connect(reverbReturn).connect(master);
  const engineSend = context.createGain();
  engineSend.gain.value = TUNNEL_REVERB.engineSend;
  const sfxSend = context.createGain();
  sfxSend.gain.value = TUNNEL_REVERB.sfxSend;
  buses.engine.connect(engineSend).connect(convolver);
  buses.sfx.connect(sfxSend).connect(convolver);
  let tunnel = 0;

  const busLevel = (name: BusName) => BUS_TRIM[name] * clamp(volumes[name], 0, 1);
  const applyMaster = () => setSmooth(master.gain, on ? clamp(volumes.master, 0, 1) : 0, context, 0.04);
  let duckUntil = 0;

  return {
    context, master, buses, engineEq: { low, high },
    get volumes() { return { ...volumes }; },
    get tunnel() { return tunnel; },
    setOn(value) { on = value; applyMaster(); },
    setVolumes(next) {
      Object.assign(volumes, next);
      applyMaster();
      (Object.keys(buses) as BusName[]).forEach(name => setSmooth(buses[name].gain, busLevel(name), context, 0.05));
    },
    duck(amount, seconds, includeEngine = false) {
      const now = context.currentTime;
      duckUntil = Math.max(duckUntil, now + seconds);
      const targets: BusName[] = includeEngine ? ['music', 'engine'] : ['music'];
      for (const name of targets) {
        const param = buses[name].gain;
        param.cancelScheduledValues(now);
        param.setTargetAtTime(busLevel(name) * (1 - amount), now, 0.05);
        param.setTargetAtTime(busLevel(name), duckUntil, 0.35);
      }
    },
    setCameraMode(mode) {
      const bumper = mode === 'bumper';
      setSmooth(low.gain, bumper ? 5 : 0, context, 0.1);
      setSmooth(high.frequency, bumper ? 2600 : 16000, context, 0.1);
    },
    setTunnel(amount) {
      const value = clamp(amount, 0, 1);
      if (Math.abs(value - tunnel) < 0.002) return;
      tunnel = value;
      setSmooth(reverbReturn.gain, TUNNEL_REVERB.wet * value, context, 0.12);
    },
    level() {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += value * value;
      return Math.sqrt(sum / samples.length);
    },
    dispose() {
      [master, compressor, analyser, low, high, convolver, reverbTone, reverbReturn, engineSend, sfxSend, ...Object.values(buses)].forEach(node => node.disconnect());
    },
  };
}
