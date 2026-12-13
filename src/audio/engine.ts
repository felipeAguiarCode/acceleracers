/**
 * Hybrid engine sound.
 * 1. Granular sampler over generated engine audio and CC0 fallback recordings: 72 ms Hann grains, 50 % overlap.
 *    Each grain reads the part of a take whose RPM is closest to the target, pitched by playbackRate = target / source, and
 *    prefers passages recorded at a similar load. Generated takes match the crank phase through each overlap and
 *    compensate for the original RPM sweep within each grain.
 * 2. Synth layer at the combustion frequency rpm/60 × cylinders/2 (plus half and double orders), driven harder
 *    with throttle; it fills in where the recordings have to be stretched far (high RPM).
 * 3. Behaviours: limiter stutter, shift-cut dip, overrun crackle.
 * 4. Turbo cars: a whistle that climbs with boost (spooling up with lag, winding down after a lift) and, on a
 *    sharp lift with boost up, a blow-off hiss and the compressor-surge flutter ("tu-tu-tu-tu").
 * 5. Transmission whine: straight-cut gear mesh (engine rpm × teeth) and the final drive (road speed), high
 *    pitched and loudest at high rpm.
 * Without decoded samples the synth layer plays alone at full level.
 */
import { engineSoundOf, type GameState } from '../game';
import { content } from '../content/catalog';
import { generatedEngineId, type AudioAsset, type AudioLibrary, type RpmMap } from './assets';
import { clamp, hannCurve, playNoise, setSmooth, VoicePool, type SynthKit } from './core';
import { cycleAt, GRAIN, grainReadTime, hasCrankTrace, HOP, MAX_RATE, MIN_RATE, tuneGrain, valueAt, type GrainTiming } from './engineGrains';

const HANN = hannCurve(33);

/** Turbo whistle, flutter and transmission whine tuning. */
export const TURBO = { whistleFrom: 2300, whistleRange: 4300, whistleGain: 0.07, spoolUp: 2.4, spoolDown: 3.2, flutterMin: 5, flutterMax: 10 };
export const WHINE = { teeth: 21, gain: 0.032, finalDrive: 7.2, finalGain: 0.02 };

/** Gear-mesh whine frequency (Hz): each tooth of the input gear passes once per shaft turn. */
export function gearWhineFrequency(rpm: number): number {
  return rpm / 60 * WHINE.teeth;
}

interface EngineSource { id: string; penalty?: number }
export interface EngineProfile {
  cylinders: number;
  sources: EngineSource[];
  /** Synth gains for the half, base and double combustion orders. */
  orders: [number, number, number];
  /** Waveshaper drive at full throttle (0..1). */
  grit: number;
  turbo: boolean;
}

export const ENGINE_PROFILES: Record<string, EngineProfile> = {
  // Flat-plane V8: strident, strong second order.
  '458': {
    cylinders: 8, orders: [0.18, 0.5, 0.26], grit: 0.55, turbo: false,
    sources: [{ id: 'engine-ferrari-360-spider' }, { id: 'engine-ferrari-idle' }, { id: 'engine-acceleration-1' }],
  },
  // Twin-turbo V8: chesty, darker, with turbo whistle.
  f40: {
    cylinders: 8, orders: [0.34, 0.48, 0.14], grit: 0.75, turbo: true,
    sources: [{ id: 'engine-amg-s63-v8-revs' }, { id: 'engine-import-dyno-turbo' }, { id: 'engine-acceleration-1', penalty: 0.25 }],
  },
  // V10: between the two, a hard metallic howl.
  v10: {
    cylinders: 10, orders: [0.15, 0.52, 0.24], grit: 0.5, turbo: false,
    sources: [{ id: 'engine-lambo-rev' }, { id: 'engine-lambo-idle-rev' }, { id: 'engine-supercar-rev' }, { id: 'engine-ferrari-360-spider', penalty: 0.3 }],
  },
  // Naturally aspirated twin-cam four: thin, buzzy, loves the limiter.
  i4: {
    cylinders: 4, orders: [0.08, 0.5, 0.42], grit: 0.62, turbo: false,
    sources: [{ id: 'engine-acceleration-1' }, { id: 'engine-import-dyno-turbo', penalty: 0.2 }, { id: 'engine-ferrari-360-spider', penalty: 0.4 }],
  },
  // Opposed fours. The air-cooled 1300 carries a stronger low order at its much lower redline.
  'flat4-air': {
    cylinders: 4, orders: [0.38, 0.48, 0.14], grit: 0.68, turbo: false,
    sources: [{ id: 'engine-acceleration-1' }],
  },
  flat4: {
    cylinders: 4, orders: [0.24, 0.52, 0.24], grit: 0.47, turbo: false,
    sources: [{ id: 'engine-acceleration-1' }],
  },
  // Turbo four (drift classic): raspy, with whistle and blow-off.
  i4t: {
    cylinders: 4, orders: [0.12, 0.52, 0.36], grit: 0.7, turbo: true,
    sources: [{ id: 'engine-import-dyno-turbo' }, { id: 'engine-acceleration-1', penalty: 0.2 }],
  },
  // Twin-turbo straight six: smooth, rising wail, strong whistle.
  i6t: {
    cylinders: 6, orders: [0.16, 0.54, 0.28], grit: 0.55, turbo: true,
    sources: [{ id: 'engine-import-dyno-turbo' }, { id: 'engine-amg-s63-v8-revs', penalty: 0.2 }, { id: 'engine-acceleration-1', penalty: 0.25 }],
  },
  // Twin-rotor Wankel (RX-7): two pulses per shaft turn like a four, but a smooth, buzzing, high-revving note.
  rotary: {
    cylinders: 4, orders: [0.06, 0.6, 0.44], grit: 0.82, turbo: true,
    sources: [{ id: 'engine-import-dyno-turbo' }, { id: 'engine-acceleration-1', penalty: 0.15 }],
  },
  // Naturally aspirated straight six (classic Z): smooth and rising, no turbo.
  i6: {
    cylinders: 6, orders: [0.14, 0.56, 0.26], grit: 0.45, turbo: false,
    sources: [{ id: 'engine-acceleration-1' }, { id: 'engine-amg-s63-v8-revs', penalty: 0.25 }],
  },
  // High-revving V6 with variable cams (NSX): hard, metallic, keen on the limiter.
  v6: {
    cylinders: 6, orders: [0.12, 0.5, 0.36], grit: 0.55, turbo: false,
    sources: [{ id: 'engine-acceleration-1' }, { id: 'engine-ferrari-360-spider', penalty: 0.2 }],
  },
  // Cross-plane American V8 (cab, police): deep uneven burble, strong half order, lazy revs, no turbo.
  v8us: {
    cylinders: 8, orders: [0.42, 0.44, 0.1], grit: 0.72, turbo: false,
    sources: [{ id: 'engine-amg-s63-v8-revs' }, { id: 'engine-acceleration-1', penalty: 0.3 }],
  },
  // V12: smooth, high combustion frequency.
  aventador: {
    cylinders: 12, orders: [0.12, 0.52, 0.2], grit: 0.35, turbo: false,
    sources: [
      { id: 'engine-lambo-idle-rev' }, { id: 'engine-lambo-rev' }, { id: 'engine-supercar-rev' },
      { id: 'engine-acceleration-1', penalty: 0.3 },
    ],
  },
};

/** Garage and racing share the generated take. Studio variants can inherit their donor's take. */
export function generatedEngineAsset(library: AudioLibrary, carId: string): AudioAsset | undefined {
  const edit = content.cars[carId];
  if (edit?.props?.engineSound !== undefined) return undefined;
  return library.asset(generatedEngineId(carId)) ?? (edit ? library.asset(generatedEngineId(edit.base)) : undefined);
}

interface GrainPoint { source: number; time: number; rpm: number; load: number; penalty: number }
interface Bank {
  buffers: AudioBuffer[];
  points: GrainPoint[];
  maps: RpmMap[];
  layers?: { coast: GrainPoint[]; power: GrainPoint[] };
}
interface ScheduledGrain extends GrainTiming { point: GrainPoint; time: number }

export interface EngineInput { throttle: number }

export interface EngineSound {
  /** Switch to a car's recordings; resolves once they are decoded (the loading screen waits for it). */
  setCar(carId: string): Promise<void>;
  update(state: GameState, input: EngineInput, dt: number): void;
  silence(): void;
  dispose(): void;
}

/** Combustion (firing) frequency in Hz: each cylinder fires once every two crank revolutions. */
export function firingFrequency(rpm: number, cylinders: number): number {
  return rpm / 60 * cylinders / 2;
}

/** Picks the grain whose recorded RPM, pitched within [MIN_RATE, MAX_RATE], best matches the target. */
export function chooseGrain(
  points: GrainPoint[], target: number, load: number, random?: () => number,
  continuation?: GrainPoint,
): { point: GrainPoint; rate: number } | null {
  let best: GrainPoint | null = null;
  let bestCost = Infinity;
  const consider = (point: GrainPoint, bonus: number) => {
    const rate = target / point.rpm;
    let cost = Math.abs(Math.log(rate)) + point.penalty + Math.abs(point.load - load) * 0.4
      + (random?.() ?? 0) * 0.06 - bonus;
    if (rate < MIN_RATE) cost += 2 * Math.log(MIN_RATE / rate);
    if (rate > MAX_RATE) cost += 2 * Math.log(rate / MAX_RATE);
    if (cost < bestCost) { bestCost = cost; best = point; }
  };
  for (const point of points) consider(point, 0);
  if (continuation) consider(continuation, random ? 0.12 : 0.055);
  if (!best) return null;
  const chosen: GrainPoint = best;
  return { point: chosen, rate: clamp(target / chosen.rpm, MIN_RATE, MAX_RATE) };
}

function makeShaperCurve(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  const k = 1 + drive * 18;
  for (let index = 0; index < curve.length; index++) {
    const x = index / (curve.length - 1) * 2 - 1;
    curve[index] = Math.tanh(k * x) / Math.tanh(k);
  }
  return curve;
}

export function createEngineSound(kit: SynthKit, library: AudioLibrary, output: AudioNode): EngineSound {
  const { context } = kit;
  const pool = new VoicePool(18);
  /** This voice's claim on the recordings it plays from (`library.claim`, R294). */
  const claimToken = {};
  const nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
  const sources: AudioScheduledSourceNode[] = [];

  // Output stage with limiter-stutter LFO added onto its gain.
  const out = keep(context.createGain());
  out.gain.value = 0;
  out.connect(output);
  const level = keep(context.createGain());
  level.gain.value = 1;
  level.connect(out);
  const stutter = keep(context.createGain());
  stutter.gain.value = 0;
  stutter.connect(level.gain);
  const lfo = keep(context.createOscillator());
  lfo.type = 'square'; lfo.frequency.value = 16;
  lfo.connect(stutter); lfo.start(); sources.push(lfo);

  // Granular sample layer.
  const sampleBus = keep(context.createGain());
  sampleBus.gain.value = 0;
  const coastBus = keep(context.createGain());
  coastBus.connect(sampleBus);
  const powerBus = keep(context.createGain());
  powerBus.gain.value = 0;
  powerBus.connect(sampleBus);
  const sampleTone = keep(context.createBiquadFilter());
  sampleTone.type = 'lowpass';
  sampleTone.Q.value = 0.75;
  sampleTone.frequency.value = 1400;
  sampleBus.connect(sampleTone).connect(level);

  // Synth layer.
  const synthBus = keep(context.createGain());
  synthBus.gain.value = 0;
  const synthFilter = keep(context.createBiquadFilter());
  synthFilter.type = 'lowpass'; synthFilter.Q.value = 0.9; synthFilter.frequency.value = 900;
  const shaper = keep(context.createWaveShaper());
  shaper.oversample = '2x';
  shaper.connect(synthFilter).connect(synthBus).connect(level);
  const orderGains = [0, 1, 2].map(() => { const g = keep(context.createGain()); g.connect(shaper); return g; });
  const orderTypes: OscillatorType[] = ['triangle', 'sawtooth', 'square'];
  const oscillators = orderTypes.map((type, index) => {
    const osc = keep(context.createOscillator());
    osc.type = type; osc.frequency.value = 40 * (index + 1);
    osc.detune.value = [-5, 0, 7][index];
    osc.connect(orderGains[index]); osc.start(); sources.push(osc);
    return osc;
  });
  // Intake/exhaust breath on load.
  const breath = keep(context.createBufferSource());
  breath.buffer = kit.noise; breath.loop = true; breath.start(); sources.push(breath);
  const breathFilter = keep(context.createBiquadFilter());
  breathFilter.type = 'bandpass'; breathFilter.Q.value = 1.4; breathFilter.frequency.value = 600;
  const breathGain = keep(context.createGain());
  breathGain.gain.value = 0;
  breath.connect(breathFilter).connect(breathGain).connect(level);

  // Turbo whistle: a pure tone plus a quieter octave and a narrow band of spool air at the same pitch.
  const whistle = keep(context.createOscillator());
  whistle.type = 'sine'; whistle.frequency.value = 2400; whistle.start(); sources.push(whistle);
  const whistleOctave = keep(context.createOscillator());
  whistleOctave.type = 'sine'; whistleOctave.frequency.value = 4800; whistleOctave.detune.value = 9; whistleOctave.start(); sources.push(whistleOctave);
  const octaveGain = keep(context.createGain());
  octaveGain.gain.value = 0.22;
  const whistleGain = keep(context.createGain());
  whistleGain.gain.value = 0;
  whistle.connect(whistleGain);
  whistleOctave.connect(octaveGain).connect(whistleGain);
  const spoolAir = keep(context.createBufferSource());
  spoolAir.buffer = kit.noise; spoolAir.loop = true; spoolAir.playbackRate.value = 1.1; spoolAir.start(); sources.push(spoolAir);
  const spoolFilter = keep(context.createBiquadFilter());
  spoolFilter.type = 'bandpass'; spoolFilter.Q.value = 9; spoolFilter.frequency.value = 2400;
  const spoolGain = keep(context.createGain());
  spoolGain.gain.value = 0.35;
  spoolAir.connect(spoolFilter).connect(spoolGain).connect(whistleGain);
  whistleGain.connect(out);

  // Transmission whine: gear mesh (follows the engine) and final drive (follows the road speed).
  const gearWhine = keep(context.createOscillator());
  gearWhine.type = 'sine'; gearWhine.frequency.value = 800; gearWhine.start(); sources.push(gearWhine);
  const gearWhineGain = keep(context.createGain());
  gearWhineGain.gain.value = 0;
  gearWhine.connect(gearWhineGain).connect(out);
  const driveWhine = keep(context.createOscillator());
  driveWhine.type = 'triangle'; driveWhine.frequency.value = 400; driveWhine.start(); sources.push(driveWhine);
  const driveWhineGain = keep(context.createGain());
  driveWhineGain.gain.value = 0;
  driveWhine.connect(driveWhineGain).connect(out);

  let profile = ENGINE_PROFILES['458'];
  let carId = '';
  let bank: Bank | null = null;
  let bankToken = 0;
  let claimedIds: string[] = [];
  /** The current car's recordings being decoded (the loading screen waits for it). */
  let banking: Promise<void> = Promise.resolve();
  let nextGrain = 0;
  let last: ScheduledGrain | null = null;
  let lastPower: ScheduledGrain | null = null;
  let stretch = 1;
  let load = 0;
  let audibleRpm = 0;
  let boost = 0;
  let lastThrottle = 0;
  let nextCrackle = 0;
  let overrunUntil = 0;
  let audible = false;
  let seed = 0x2f6e2b1;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

  function buildBank(engineSources: EngineSource[], buffers: (AudioBuffer | null)[]): Bank {
    const result: Bank = { buffers: [], points: [], maps: [] };
    engineSources.forEach((source, index) => {
      const buffer = buffers[index];
      const map = library.asset(source.id)?.rpmMap;
      if (!buffer || !map) return;
      const sourceIndex = result.buffers.length;
      result.buffers.push(buffer);
      result.maps.push(map);
      const margin = GRAIN * MAX_RATE + 0.03;
      map.curve.forEach((rpm, step) => {
        const time = step / map.curveHz;
        if (time + margin > buffer.duration || rpm <= 0 || (map.crankCycles && time < 0.105)) return;
        const segment = map.segments.find(s => time >= s.start && time < s.end);
        const load = map.loadCurve?.[step] ?? (segment?.load === 'on' ? 1 : 0);
        result.points.push({ source: sourceIndex, time, rpm, load, penalty: source.penalty ?? 0 });
      });
    });
    if (result.maps.length === 1 && hasCrankTrace(result.maps[0])) {
      const coast = result.points.filter(point => point.load <= 0.24);
      const power = result.points.filter(point => point.load >= 0.68);
      if (coast.length && power.length) result.layers = { coast, power };
    }
    return result;
  }

  function claim(ids: string[]): void {
    const previous = claimedIds;
    claimedIds = ids;
    library.claim(claimToken, ids);
    library.release(previous);
  }

  async function loadBank(engineSources: EngineSource[], token: number): Promise<Bank | null> {
    const ids = engineSources.map(source => source.id);
    claim(ids);
    const buffers = await Promise.all(ids.map(id => library.load(id)));
    if (token !== bankToken) {
      library.release(ids);
      return null;
    }
    const candidate = buildBank(engineSources, buffers);
    return candidate.points.length ? candidate : null;
  }

  async function loadCar(id: string, fallback: EngineProfile, token: number): Promise<void> {
    await library.ready;
    if (token !== bankToken) return;
    const generated = generatedEngineAsset(library, id);
    if (generated?.rpmMap) {
      const candidate = await loadBank([{ id: generated.id }], token);
      if (token !== bankToken) return;
      if (candidate) {
        bank = candidate;
        profile = {
          ...fallback,
          cylinders: generated.rpmMap.cylinders ?? fallback.cylinders,
          turbo: generated.rpmMap.turbo ?? fallback.turbo,
        };
        return;
      }
    }
    const candidate = await loadBank(fallback.sources, token);
    if (token === bankToken) bank = candidate;
  }

  function scheduleGrain(
    bank: Bank, points: GrainPoint[], time: number, target: number, load: number, output: AudioNode,
    previous: ScheduledGrain | null, referenceCycle?: number,
  ): ScheduledGrain | null {
    const overlap = previous ? time - previous.time : Infinity;
    let continuation: GrainPoint | undefined;
    if (previous && overlap <= GRAIN - HOP / 2) {
      const offset = grainReadTime(previous, overlap);
      const buffer = bank.buffers[previous.point.source];
      if (offset + GRAIN * MAX_RATE + 0.03 < buffer.duration) {
        const map = bank.maps[previous.point.source];
        const sourceLoad = map.loadCurve ? valueAt(map.loadCurve, map.curveHz, offset) : previous.point.load;
        if (!bank.layers || Math.abs(sourceLoad - load) < 0.37) {
          continuation = { ...previous.point, time: offset, rpm: valueAt(map.curve, map.curveHz, offset), load: sourceLoad };
        }
      }
    }
    const choice = chooseGrain(points, target, load, bank.layers ? undefined : random, continuation);
    if (!choice) return null;
    const map = bank.maps[choice.point.source];
    let timing: GrainTiming;
    if (hasCrankTrace(map)) {
      const previousCycle = previous && previous.point.source === choice.point.source && overlap <= GRAIN - HOP / 2
        ? cycleAt(map, grainReadTime(previous, overlap + HOP / 2)) : undefined;
      timing = tuneGrain(map, choice.point.time, target, referenceCycle ?? previousCycle);
    } else {
      const offset = choice.point === continuation ? choice.point.time : Math.max(0, choice.point.time + (random() - 0.5) * 0.05);
      timing = { offset, rate: choice.rate, endRate: choice.rate };
    }
    const source = context.createBufferSource();
    const envelope = context.createGain();
    source.buffer = bank.buffers[choice.point.source];
    source.playbackRate.setValueAtTime(timing.rate, time);
    source.playbackRate.linearRampToValueAtTime(timing.endRate, time + GRAIN);
    envelope.gain.setValueCurveAtTime(HANN, time, GRAIN);
    source.connect(envelope).connect(output);
    source.start(time, timing.offset);
    pool.track(source, [envelope], time + GRAIN + 0.005);
    return { point: choice.point, time, ...timing };
  }

  function scheduleGrains(time: number, rpm: number): void {
    if (!bank || pool.voices.size >= pool.limit - 1) return;
    const trace = bank.maps[0];
    if (bank.layers && hasCrankTrace(trace)) {
      last = scheduleGrain(bank, bank.layers.coast, time, rpm, 0, coastBus, last);
      const phase = last ? cycleAt(trace, grainReadTime(last, HOP / 2)) : undefined;
      lastPower = scheduleGrain(bank, bank.layers.power, time, rpm, 1, powerBus, lastPower, phase);
    } else {
      last = scheduleGrain(bank, bank.points, time, rpm, load, sampleBus, last);
    }
    const timing = load > 0.5 ? lastPower ?? last : last;
    if (timing) stretch = Math.abs(Math.log((timing.rate + timing.endRate) / 2)) / Math.log(MAX_RATE);
  }

  /** Lift with boost up: the blow-off hiss, then the compressor-surge flutter (a chatter that slows and fades). */
  function blowOff(amount: number): void {
    const now = context.currentTime;
    const hiss = engineSoundOf(carId) === 'f40' ? 1 : 0.55;
    playNoise(kit, out, now, 0.32, 0.18 * amount * hiss, 2800, 'bandpass', 700, 1.3);
    playNoise(kit, out, now + 0.02, 0.14, 0.07 * amount * hiss, 5200, 'highpass');
    const count = Math.round(TURBO.flutterMin + (TURBO.flutterMax - TURBO.flutterMin) * clamp(amount, 0, 1));
    let at = now + 0.05;
    for (let index = 0; index < count; index++) {
      const fade = 1 - index / count;
      playNoise(kit, out, at, 0.04, (0.06 + 0.1 * amount) * fade, 1900 - index * 85, 'bandpass', 850, 2.4);
      at += 0.05 + index * 0.0065;
    }
  }

  function crackle(now: number, rpmRatio: number): void {
    if (now < nextCrackle) return;
    nextCrackle = now + 0.05 + random() * 0.22 / Math.max(0.3, rpmRatio);
    if (random() > 0.55) return;
    const volume = 0.05 + random() * 0.09;
    playNoise(kit, out, now + random() * 0.02, 0.035 + random() * 0.04, volume, 900 + random() * 1800, 'bandpass', 300, 0.9);
  }

  return {
    setCar(id) {
      if (id === carId) return banking;
      carId = id;
      profile = ENGINE_PROFILES[engineSoundOf(id)] ?? ENGINE_PROFILES['458'];
      const token = ++bankToken;
      bank = null;
      last = lastPower = null;
      nextGrain = 0;
      stretch = 1;
      load = audibleRpm = boost = lastThrottle = overrunUntil = nextCrackle = 0;
      pool.stopAll();
      claim([]);
      shaper.curve = makeShaperCurve(profile.grit);
      banking = loadCar(id, profile, token);
      return banking;
    },

    update(state, input, dt) {
      const now = context.currentTime;
      const step = clamp(dt, 0, 0.1);
      const throttle = clamp(input.throttle, 0, 1);
      const tuning = content.audio.profiles?.[state.car.id];
      const cut = state.shiftCut > 0;
      const targetLoad = cut ? throttle * 0.36 : throttle;
      load += (targetLoad - load) * (1 - Math.exp(-step / (targetLoad > load ? 0.047 : 0.034)));
      const targetRpm = clamp(state.rpm * (tuning?.pitch ?? 1), 700, 10000);
      if (!audible || audibleRpm === 0) audibleRpm = targetRpm;
      else audibleRpm += (targetRpm - audibleRpm) * (1 - Math.exp(-step / (cut ? 0.021 : 0.038)));
      const rpm = audibleRpm;
      const rpmRatio = clamp(rpm / state.car.redline, 0, 1);
      const limiter = targetRpm >= state.car.redline * 0.985 && throttle > 0.5;
      const firing = firingFrequency(rpm, profile.cylinders);

      if (!audible) { audible = true; setSmooth(out.gain, 1, context, 0.08); nextGrain = 0; }
      // Grains.
      const lookahead = clamp(step * 1.6 + 0.025, 0.065, 0.18);
      if (nextGrain < now || nextGrain > now + 0.5) nextGrain = now + 0.009;
      let scheduled = 0;
      while (nextGrain < now + lookahead && scheduled < 6) {
        scheduleGrains(nextGrain, rpm);
        nextGrain += HOP;
        scheduled += 1;
      }

      const generated = bank?.layers !== undefined;
      const blend = load ** 0.78;
      setSmooth(coastBus.gain, 1 - blend, context, 0.024);
      setSmooth(powerBus.gain, blend, context, 0.024);
      const sampleLoad = generated ? 0.79 : 0.55 + 0.45 * load;
      const sampleLevel = bank ? sampleLoad * (1 - 0.4 * stretch) * (0.75 + rpmRatio * 0.35) : 0;
      const synthBlend = generated ? 0.085 + 0.21 * stretch + 0.07 * load : 0.13 + 0.32 * stretch + 0.1 * load;
      const synthLevel = (bank ? synthBlend : 0.42 + 0.12 * load) * (0.7 + rpmRatio * 0.45);
      setSmooth(sampleBus.gain, sampleLevel, context, 0.025);
      setSmooth(sampleTone.frequency, 1050 + 1550 * rpmRatio + load * (2500 + 1500 * rpmRatio), context, 0.025);
      setSmooth(synthBus.gain, synthLevel * 0.55, context, 0.05);
      const [half, base, double] = profile.orders;
      [firing * 0.5, firing, firing * 2].forEach((frequency, index) => setSmooth(oscillators[index].frequency, frequency, context, 0.03));
      setSmooth(orderGains[0].gain, half * (0.7 + 0.3 * load), context, 0.05);
      setSmooth(orderGains[1].gain, base * (0.55 + 0.45 * load), context, 0.05);
      setSmooth(orderGains[2].gain, double * (0.4 + 0.6 * load * rpmRatio), context, 0.05);
      setSmooth(synthFilter.frequency, 380 + rpmRatio * 2600 + load * 1400, context, 0.06);
      setSmooth(breathFilter.frequency, clamp(firing * 3, 300, 5000), context, 0.06);
      setSmooth(breathGain.gain, load * (0.025 + rpmRatio * 0.045), context, 0.032);

      // Shift cut dip and limiter stutter.
      setSmooth(level.gain, (cut ? 0.34 : limiter ? 0.72 : 1) * (tuning?.gain ?? 1), context, cut ? 0.012 : 0.03);
      setSmooth(stutter.gain, limiter ? 0.3 : 0, context, 0.01);

      // A short overrun after lifting at high RPM. A closed throttle by itself does not keep triggering it.
      if (lastThrottle > 0.14 && throttle <= 0.14 && rpmRatio > 0.56 && state.speed > 40) {
        overrunUntil = now + 0.28 + 0.38 * rpmRatio;
        nextCrackle = now + 0.02;
      }
      if (throttle <= 0.14 && now < overrunUntil) crackle(now, rpmRatio);

      // Turbo: spools up with lag, winds down audibly after a lift.
      if (profile.turbo) {
        const target = targetLoad * clamp((rpmRatio - 0.3) / 0.5, 0, 1);
        if (lastThrottle > 0.7 && throttle < 0.25 && boost > 0.4) blowOff(boost);
        boost += (target - boost) * (1 - Math.exp(-(target > boost ? TURBO.spoolUp : TURBO.spoolDown) * step));
        const pitch = TURBO.whistleFrom + boost * TURBO.whistleRange;
        setSmooth(whistle.frequency, pitch, context, 0.05);
        setSmooth(whistleOctave.frequency, pitch * 2, context, 0.05);
        setSmooth(spoolFilter.frequency, pitch, context, 0.05);
        setSmooth(whistleGain.gain, boost * boost * TURBO.whistleGain, context, 0.05);
      } else {
        setSmooth(whistleGain.gain, 0, context, 0.05);
      }
      lastThrottle = throttle;

      // Transmission whine: high and thin, mostly in the upper half of the rev range.
      const whine = clamp((rpmRatio - 0.45) / 0.55, 0, 1);
      const rolling = clamp(state.speed / 60, 0, 1);
      setSmooth(gearWhine.frequency, gearWhineFrequency(rpm), context, 0.03);
      setSmooth(gearWhineGain.gain, cut ? 0 : WHINE.gain * whine * whine * (0.55 + 0.45 * load) * rolling, context, 0.04);
      setSmooth(driveWhine.frequency, 120 + state.speed * WHINE.finalDrive, context, 0.05);
      setSmooth(driveWhineGain.gain, WHINE.finalGain * clamp((state.speed - 120) / 200, 0, 1) * (1 - 0.5 * load), context, 0.08);
    },

    silence() {
      audible = false;
      last = lastPower = null;
      setSmooth(out.gain, 0, context, 0.04);
      setSmooth(whistleGain.gain, 0, context, 0.04);
      setSmooth(gearWhineGain.gain, 0, context, 0.04);
      setSmooth(driveWhineGain.gain, 0, context, 0.04);
      load = boost = lastThrottle = overrunUntil = 0;
    },

    dispose() {
      bankToken++;
      bank = null;
      last = lastPower = null;
      claim([]);
      pool.stopAll();
      for (const source of sources) { try { source.stop(); } catch { /* Already stopped. */ } }
      nodes.forEach(node => node.disconnect());
    },
  };
}
