/**
 * Driving effects. Continuous loops: tire squeal (drift, hard braking and grip at the limit), wind (the recorded
 * loop plus a synthesized rush that climbs with speed and gusts), guardrail scrape (the metal grind panned to
 * the rail's side, a spark hiss and the thump of each post), off-road rumble, a sub-bass rumble at extreme
 * speed and the nitro hiss while the perfect-shift boost lasts. One-shots: crashes by severity (a guardrail hit
 * rings like a steel beam), backfires, gear clunks, drift chirps, Doppler pass-bys of the traffic and the boost
 * whoosh. Recorded CC0/CC-BY samples when decoded, synthesized layers and fallbacks otherwise.
 */
import type { GameEvent, GameState } from '../game';
import { instability, isLeaning, leanAmount } from '../twoWheel';
import type { AudioLibrary } from './assets';
import { clamp, playNoise, playTone, setSmooth, VoicePool, type SynthKit } from './core';

/** A traffic car as the pass-by sound needs it (course distance, right-positive lateral, km/h, way). */
export interface PassingCar { index: number; distance: number; lateral: number; speed: number; direction: 1 | -1; wreck?: { mode: string } | null }

export interface SfxInput {
  throttle: number;
  brake: number;
  /** Traffic around the player (Doppler pass-bys). */
  traffic?: readonly PassingCar[];
}

export interface SfxPlayer {
  update(state: GameState, input: SfxInput, dt: number): void;
  /** `gear`: the gear after the event (shift events compare it with the last one heard). */
  event(event: GameEvent, gear: number): void;
  silence(): void;
  dispose(): void;
}

export const SFX_IDS = [
  'loop-tire-squeal', 'loop-wind', 'loop-metal-scrape', 'sfx-crash-1', 'sfx-crash-2', 'sfx-crash-glass',
  'sfx-backfire-1', 'sfx-backfire-2', 'sfx-gear-shift', 'sfx-car-passby', 'sfx-tire-squeal-short',
];

/** Partials (Hz) and decays (s) of a struck steel guardrail beam: inharmonic, the low ones ring longest. */
export const RAIL_RING: readonly [number, number][] = [[188, 0.95], [517, 0.8], [806, 0.62], [1283, 0.5], [1923, 0.38], [2694, 0.26]];
/** Guardrail post spacing (m): the scrape thumps once per post. */
export const RAIL_POST_SPACING = 5;
/** Speed of sound (m/s) for the pass-by Doppler shift. */
export const SPEED_OF_SOUND = 343;
/** Pass-bys: lead time (s) before the crossing, the widest lateral gap heard (m), the slowest closing speed (m/s). */
export const PASS_BY = { lead: 0.6, maxGap: 9, minClosing: 7 };

/** Tire squeal amount 0..1: drift angle × speed, hard braking, or a grip corner near the limit. */
import { content } from '../content/catalog';

export function squealAmount(state: GameState, input: SfxInput): number {
  const speedFactor = clamp(state.speed / 140, 0, 1);
  const slide = clamp((Math.abs(state.slip) - 0.06) / 0.55, 0, 1) * speedFactor;
  const braking = input.brake > 0.45 && state.speed > 45 ? input.brake * 0.55 * clamp(state.speed / 160, 0, 1) : 0;
  const cornering = clamp((Math.abs(state.steering) * state.speed - 150) / 160, 0, 1) * 0.3;
  // Two wheels: the grounded tyres squeal while the car fights for its balance.
  const balancing = state.twoWheel && isLeaning(state.twoWheel) ? 0.45 * instability(state.twoWheel) * speedFactor : 0;
  return clamp(Math.max(state.drifting ? Math.max(0.35 * speedFactor, slide) : slide, braking, cornering, balancing), 0, 1);
}

/** Doppler pitch ratios (approaching, receding) for a closing speed `closing` (m/s). */
export function dopplerRatios(closing: number): [number, number] {
  const v = clamp(Math.abs(closing), 0, SPEED_OF_SOUND * 0.5);
  return [SPEED_OF_SOUND / (SPEED_OF_SOUND - v), SPEED_OF_SOUND / (SPEED_OF_SOUND + v)];
}

/** Sub-bass rumble share 0..1 at extreme speed (km/h). */
export function bassRumbleAmount(speedKmh: number): number {
  const t = clamp((speedKmh - 265) / 85, 0, 1);
  return t * t * (3 - 2 * t);
}

const smoothstep = (value: number, a: number, b: number) => { const t = clamp((value - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * The slipstream's sound (R254): a hollow tunnel of air (two resonant bands of noise with a slow buffet) that
 * swells with the charge and climbs a little with speed, while the open wind ducks under it (the car ahead takes
 * the air). Since R292 the cues are the DRAFTING counter's (src/audio/arcade.ts: `draft`), no longer a ping when
 * the charge fills.
 */
export const SLIP_SOUND = {
  /** Tunnel level at full charge; its first band (Hz) at rest and at full speed; the speed it needs (km/h). */
  tunnel: 0.3,
  band: [340, 620] as const,
  speed: [80, 160] as const,
  /** How much of the open wind is left at full charge. */
  duck: 0.55,
} as const;

/** Tunnel level (0..), its band frequency (Hz) and the share of open wind left, for a charge 0..1 at a speed (km/h). */
export function slipstreamSound(draft: number, speedKmh: number): { tunnel: number; band: number; wind: number } {
  const charge = clamp(draft, 0, 1);
  const pace = smoothstep(speedKmh, SLIP_SOUND.speed[0], SLIP_SOUND.speed[1]);
  const level = charge ** 1.3 * pace;
  const speedShare = clamp(speedKmh / 330, 0, 1);
  return {
    tunnel: level * SLIP_SOUND.tunnel,
    band: SLIP_SOUND.band[0] + (SLIP_SOUND.band[1] - SLIP_SOUND.band[0]) * speedShare + 60 * charge,
    wind: 1 - (1 - SLIP_SOUND.duck) * level,
  };
}


export function createSfx(kit: SynthKit, library: AudioLibrary, output: AudioNode): SfxPlayer {
  const { context } = kit;
  const pool = new VoicePool(24);
  const nodes: AudioNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
  const out = keep(context.createGain());
  out.gain.value = 1;
  out.connect(output);
  const stereo = typeof context.createStereoPanner === 'function';
  /** A fixed panner into `out` (a plain gain where stereo panning is missing). */
  const panner = (pan: number): AudioNode => {
    if (!stereo) {
      const gain = keep(context.createGain());
      gain.connect(out);
      return gain;
    }
    const node = keep(context.createStereoPanner());
    node.pan.value = pan;
    node.connect(out);
    return node;
  };
  const railSides = { left: panner(-0.6), right: panner(0.6) };
  const noiseSource = (rate = 1): AudioBufferSourceNode => {
    const source = keep(context.createBufferSource());
    source.buffer = kit.noise; source.loop = true; source.playbackRate.value = rate;
    source.start(context.currentTime, Math.random() * 1.5); sources.push(source);
    return source;
  };
  const oscillator = (type: OscillatorType, frequency: number): OscillatorNode => {
    const osc = keep(context.createOscillator());
    osc.type = type; osc.frequency.value = frequency;
    osc.start(); sources.push(osc);
    return osc;
  };
  const gainNode = (value = 0): GainNode => { const node = keep(context.createGain()); node.gain.value = value; return node; };
  const filterNode = (type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode => {
    const node = keep(context.createBiquadFilter());
    node.type = type; node.frequency.value = frequency; node.Q.value = q;
    return node;
  };

  interface Loop { gain: GainNode; source: AudioBufferSourceNode | null; fallback: GainNode; filter: BiquadFilterNode }
  /** A sample loop that starts once decoded; until then (or forever) a filtered-noise fallback plays. */
  function createLoop(id: string, fallbackType: BiquadFilterType, fallbackFrequency: number, fallbackQ = 0.8, target: AudioNode = out): Loop {
    const gain = gainNode(0);
    const filter = filterNode('lowpass', 18000);
    gain.connect(filter).connect(target);
    const noise = noiseSource(0.9 + Math.random() * 0.3);
    const shape = filterNode(fallbackType, fallbackFrequency, fallbackQ);
    const fallback = gainNode(0.6);
    noise.connect(shape).connect(fallback).connect(gain);
    const loop: Loop = { gain, source: null, fallback, filter };
    void library.load(id).then(buffer => {
      if (!buffer) return;
      const source = keep(context.createBufferSource());
      source.buffer = buffer; source.loop = true;
      source.connect(gain);
      source.start(context.currentTime, Math.random() * buffer.duration);
      sources.push(source);
      loop.source = source;
      fallback.gain.setTargetAtTime(0, context.currentTime, 0.05);
    });
    return loop;
  }

  const tires = createLoop('loop-tire-squeal', 'bandpass', 1500, 2.2);
  const wind = createLoop('loop-wind', 'lowpass', 900);
  // Guardrail scrape: the grind, a spark hiss and the post thumps all go through one panner on the rail's side.
  const scrapePan = stereo ? keep(context.createStereoPanner()) : null;
  const scrapeBus = gainNode(1);
  if (scrapePan) scrapeBus.connect(scrapePan).connect(out); else scrapeBus.connect(out);
  const scrape = createLoop('loop-metal-scrape', 'bandpass', 2600, 1.4, scrapeBus);
  const sparkGain = gainNode(0);
  noiseSource(1.3).connect(filterNode('highpass', 4800, 0.5)).connect(filterNode('peaking', 7600, 1.2)).connect(sparkGain).connect(scrapeBus);
  const sparkCrackle = gainNode(0);
  oscillator('square', 23).connect(sparkCrackle).connect(sparkGain.gain);
  const thumpGain = gainNode(0);
  noiseSource(0.6).connect(filterNode('lowpass', 170, 1.1)).connect(thumpGain).connect(scrapeBus);
  const thumpRate = oscillator('square', 10);
  const thumpDepth = gainNode(0);
  thumpRate.connect(thumpDepth).connect(thumpGain.gain);

  // Off-road rumble: always synthesized (low noise).
  const rumble = gainNode(0);
  rumble.connect(out);
  const rumbleFilter = filterNode('lowpass', 180);
  noiseSource(0.5).connect(rumbleFilter).connect(rumble);
  // Synth squeal tone on top of the tire loop when the sample is missing.
  const squealTone = oscillator('sine', 900);
  const squealToneGain = gainNode(0);
  squealTone.connect(squealToneGain).connect(out);
  // Wind rush: band of air that rises in pitch and level with speed, with slow gusts.
  const rushGain = gainNode(0);
  const rushFilter = filterNode('bandpass', 600, 0.6);
  noiseSource(1).connect(rushFilter).connect(rushGain).connect(out);
  const gustDepth = gainNode(0);
  oscillator('sine', 0.37).connect(gustDepth);
  oscillator('sine', 0.83).connect(gustDepth);
  gustDepth.connect(rushGain.gain);
  // Bass rumble at extreme speed: a sub tone and low noise, wobbling slowly.
  const bassGain = gainNode(0);
  bassGain.connect(out);
  const bassTone = oscillator('sine', 42);
  bassTone.connect(bassGain);
  const bassWobble = gainNode(0);
  oscillator('sine', 3.1).connect(bassWobble).connect(bassTone.frequency);
  const bassNoiseGain = gainNode(0.9);
  noiseSource(0.4).connect(filterNode('lowpass', 75, 0.9)).connect(bassNoiseGain).connect(bassGain);
  // Nitro hiss while the perfect-shift boost lasts.
  const nitroGain = gainNode(0);
  noiseSource(1.2).connect(filterNode('highpass', 2600, 0.6)).connect(nitroGain).connect(out);
  // Slipstream tunnel (R254): two resonant bands of one noise (a hollow tube), buffeting slowly.
  const tunnelGain = gainNode(0);
  tunnelGain.connect(out);
  const tunnelNoise = noiseSource(0.9);
  const tunnelLow = filterNode('bandpass', SLIP_SOUND.band[0], 5);
  const tunnelHigh = filterNode('bandpass', SLIP_SOUND.band[0] * 2.1, 7);
  tunnelNoise.connect(tunnelLow).connect(tunnelGain);
  tunnelNoise.connect(tunnelHigh).connect(gainNode(0.5)).connect(tunnelGain);
  const tunnelBuffet = gainNode(0);
  oscillator('sine', 5.3).connect(tunnelBuffet);
  oscillator('sine', 8.9).connect(tunnelBuffet);
  tunnelBuffet.connect(tunnelGain.gain);

  let squeal = 0;
  let lastGear = 0;
  let lastThrottle = 0;
  let nextPop = 0;
  let audible = false;
  let wasScraping = false;
  let lastLateral = 0;
  /** Cars with a pass-by already scheduled (index → time it can be heard again). */
  const passes = new Map<number, number>();

  function playSample(id: string, options: { offset?: number; duration?: number; volume?: number; rate?: number; pan?: number; panTo?: number; delay?: number } = {}): boolean {
    const buffer = library.peek(id);
    if (!buffer || pool.full) return false;
    const { offset = 0, rate = 1, delay = 0 } = options;
    const volume = (options.volume ?? 1) * (id.startsWith('sfx-crash') ? content.audio.crash ?? 1 : 1);
    const duration = Math.min(options.duration ?? buffer.duration - offset, buffer.duration - offset);
    const start = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.setValueAtTime(volume, start + Math.max(0, duration / rate - 0.06));
    envelope.gain.linearRampToValueAtTime(0.0001, start + duration / rate);
    const chain: AudioNode[] = [envelope];
    let tail: AudioNode = envelope;
    if (options.pan !== undefined && stereo) {
      const pan = context.createStereoPanner();
      pan.pan.setValueAtTime(options.pan, start);
      if (options.panTo !== undefined) pan.pan.linearRampToValueAtTime(options.panTo, start + duration / rate);
      envelope.connect(pan);
      tail = pan;
      chain.push(pan);
    }
    tail.connect(out);
    source.connect(envelope);
    source.start(start, offset, duration);
    pool.track(source, chain, start + duration / rate + 0.05);
    return true;
  }

  function backfire(volume: number): void {
    const id = Math.random() < 0.5 ? 'sfx-backfire-1' : 'sfx-backfire-2';
    if (!playSample(id, { volume, rate: 0.92 + Math.random() * 0.2, duration: id === 'sfx-backfire-1' ? 0.7 : undefined })) {
      const now = context.currentTime;
      playNoise(kit, out, now, 0.09, 0.35 * volume, 700, 'lowpass');
      playTone(kit, out, 90, now, 0.1, 0.25 * volume, 'square', 45);
    }
  }

  /** A guardrail hit: the steel beam rings (inharmonic partials), a sharp crack and a low thud, on the rail's side. */
  function railHit(severity: number, side: number): void {
    const now = context.currentTime;
    const target = side < 0 ? railSides.left : railSides.right;
    const detune = 0.94 + Math.random() * 0.12;
    RAIL_RING.forEach(([frequency, decay], index) => {
      playTone(kit, target, frequency * detune, now + index * 0.002, decay * (0.6 + 0.4 * severity), (0.075 - index * 0.008) * severity, 'sine');
    });
    playNoise(kit, target, now, 0.07 + 0.05 * severity, 0.22 * severity, 3200, 'highpass');
    playTone(kit, target, 82, now, 0.22, 0.28 * severity, 'sine', 38);
  }

  /** A traffic car going past: its engine hum and tyre roar, pitched down through the crossing (Doppler). */
  function passBy(delay: number, closing: number, gap: number, side: number): void {
    if (pool.full) return;
    const start = context.currentTime + 0.01;
    const cross = start + delay;
    const end = cross + 0.85;
    const [up, down] = dopplerRatios(closing);
    const swing = clamp(1.6 * Math.max(gap, 1.2) / Math.max(closing, 1), 0.06, 0.4);
    const peak = clamp(0.32 / (1 + gap * 0.35), 0.04, 0.26) * clamp(closing / 30, 0.45, 1);
    const hum = context.createOscillator();
    hum.type = 'sawtooth';
    const base = 78 + Math.random() * 46;
    const roar = context.createBufferSource();
    roar.buffer = kit.noise;
    for (const [param, value] of [[hum.frequency, base], [roar.playbackRate, 1]] as const) {
      param.setValueAtTime(value * up, start);
      param.setValueAtTime(value * up, Math.max(start, cross - swing));
      param.exponentialRampToValueAtTime(value * down, cross + swing);
    }
    const humFilter = context.createBiquadFilter();
    humFilter.type = 'lowpass'; humFilter.frequency.value = 650;
    const humGain = context.createGain();
    humGain.gain.value = 0.55;
    const roarFilter = context.createBiquadFilter();
    roarFilter.type = 'bandpass'; roarFilter.frequency.value = 850; roarFilter.Q.value = 0.7;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(peak, cross);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    hum.connect(humFilter).connect(humGain).connect(envelope);
    roar.connect(roarFilter).connect(envelope);
    const chain: AudioNode[] = [humFilter, humGain, roarFilter, envelope];
    if (stereo) {
      const pan = context.createStereoPanner();
      pan.pan.setValueAtTime(side * 0.25, start);
      pan.pan.linearRampToValueAtTime(side * 0.9, cross);
      pan.pan.linearRampToValueAtTime(side * 0.5, end);
      envelope.connect(pan).connect(out);
      chain.push(pan);
    } else envelope.connect(out);
    hum.start(start); roar.start(start, Math.random() * 1.2);
    pool.track(hum, chain, end + 0.02);
    pool.track(roar, [], end + 0.02);
  }

  /** R338: how loud a wreck is at `metres` from the player along the course (1 alongside, 0 from 150 m on). */
  function earshot(metres: number | undefined): number {
    if (metres === undefined) return 1;
    return Math.max(0, 1 - Math.abs(metres) / 150) ** 1.5;
  }

  /** Traffic the player is about to pass (or that is about to pass the player) within earshot. */
  function listenTraffic(state: GameState, traffic: readonly PassingCar[], now: number): void {
    const playerSpeed = state.speed / 3.6;
    for (const car of traffic) {
      // A wreck (R338) has no engine to roar past: its own sounds are the crash's.
      if (car.wreck?.mode === 'wreck') continue;
      const gap = Math.abs(car.lateral - state.lateral);
      if (gap > PASS_BY.maxGap) continue;
      const ahead = car.distance - state.distance;
      const closing = playerSpeed - car.direction * car.speed / 3.6;
      // Closing in on it from behind (ahead > 0), or it is catching the player (ahead < 0, closing < 0).
      const time = closing !== 0 ? ahead / closing : Infinity;
      if (!(time > 0.05 && time < PASS_BY.lead) || Math.abs(closing) < PASS_BY.minClosing) continue;
      if ((passes.get(car.index) ?? 0) > now) continue;
      passes.set(car.index, now + time + 1.5);
      passBy(time, Math.abs(closing), gap, Math.sign(car.lateral - state.lateral) || 1);
    }
    if (passes.size > 64) for (const [index, until] of passes) if (until < now) passes.delete(index);
  }

  /** Perfect-shift boost: a burst of air rushing up and away, with a low boom under it. */
  function nitroWhoosh(): void {
    const now = context.currentTime;
    playNoise(kit, out, now, 0.55, 0.3, 380, 'bandpass', 3400, 0.9);
    playNoise(kit, out, now + 0.12, 0.85, 0.16, 2600, 'bandpass', 520, 0.8);
    playTone(kit, out, 72, now, 0.38, 0.24, 'sine', 36);
  }

  return {
    update(state, input, dt) {
      const now = context.currentTime;
      if (!audible) { audible = true; setSmooth(out.gain, 1, context, 0.05); }
      const step = clamp(dt, 0, 0.1);
      const target = squealAmount(state, input) * (content.audio.skid ?? 1);
      squeal += (target - squeal) * (1 - Math.exp(-(target > squeal ? 14 : 6) * step));
      const speedRatio = clamp(state.speed / 330, 0, 1);
      setSmooth(tires.gain.gain, squeal * 0.85, context, 0.04);
      if (tires.source) setSmooth(tires.source.playbackRate, 0.82 + squeal * 0.3 + speedRatio * 0.12, context, 0.06);
      setSmooth(squealToneGain.gain, tires.source ? 0 : squeal * 0.08, context, 0.05);
      setSmooth(squealTone.frequency, 760 + squeal * 480 + Math.sin(now * 13) * 22, context, 0.05);

      // Wind: the recorded loop plus the synthesized rush (it takes over at the top end, with gusts); a little
      // louder with the car tipped up on two wheels.
      const tipped = state.twoWheel ? leanAmount(state.twoWheel) : 0;
      // In a slipstream (R254) the open wind ducks and the hollow tunnel of air swells with the charge.
      const slip = slipstreamSound(state.draft ?? 0, state.speed);
      setSmooth(wind.gain.gain, Math.pow(speedRatio, 1.7) * 0.75 * (1 + 0.18 * tipped) * slip.wind, context, 0.15);
      if (wind.source) setSmooth(wind.source.playbackRate, 0.75 + speedRatio * 0.6, context, 0.2);
      setSmooth(wind.filter.frequency, (1200 + speedRatio * 9000) * (0.55 + 0.45 * slip.wind), context, 0.2);
      setSmooth(tunnelGain.gain, slip.tunnel, context, 0.18);
      setSmooth(tunnelBuffet.gain, slip.tunnel * 0.25, context, 0.2);
      setSmooth(tunnelLow.frequency, slip.band, context, 0.25);
      setSmooth(tunnelHigh.frequency, slip.band * 2.1, context, 0.25);
      const rush = Math.pow(speedRatio, 2.2) * 0.34 * slip.wind;
      setSmooth(rushGain.gain, rush, context, 0.12);
      setSmooth(gustDepth.gain, rush * 0.22, context, 0.2);
      setSmooth(rushFilter.frequency, 450 + speedRatio * 2800, context, 0.15);

      // Guardrail scrape: grind + spark hiss + one thump per post, louder and faster with speed. On two wheels the
      // sill scraping the road uses the same grind and hiss (lighter, panned to the grounded side, no post thumps).
      const scraping = state.scraping && state.speed > 20;
      const underbody = state.twoWheel && state.twoWheel.side !== 0 ? clamp(state.twoWheel.scrape, 0, 1) * clamp((state.speed - 50) / 150, 0, 1) : 0;
      const side = scraping ? Math.sign(state.lateral) || 1 : state.twoWheel?.side || Math.sign(state.lateral) || 1;
      if (scraping && !wasScraping) railHit(0.32, side);
      wasScraping = scraping;
      if (scrapePan) setSmooth(scrapePan.pan, side * (scraping ? 0.55 : 0.35), context, 0.05);
      const grind = Math.max(scraping ? 0.55 + clamp(state.speed / 250, 0, 1) * 0.35 : 0, underbody * 0.42);
      const ramp = scraping || underbody > 0.05 ? 0.02 : 0.08;
      setSmooth(scrape.gain.gain, grind, context, ramp);
      if (scrape.source) setSmooth(scrape.source.playbackRate, (scraping ? 0.8 : 1.05) + clamp(state.speed / 300, 0, 1) * 0.5, context, 0.08);
      const sparks = Math.max(scraping ? 0.08 + 0.16 * clamp(state.speed / 260, 0, 1) : 0, underbody * 0.2);
      setSmooth(sparkGain.gain, sparks, context, ramp);
      setSmooth(sparkCrackle.gain, sparks * 0.6, context, ramp);
      const thump = scraping ? 0.22 + 0.18 * clamp(state.speed / 250, 0, 1) : 0;
      setSmooth(thumpGain.gain, thump / 2, context, ramp);
      setSmooth(thumpDepth.gain, thump / 2, context, ramp);
      setSmooth(thumpRate.frequency, clamp(state.speed / 3.6 / RAIL_POST_SPACING, 1, 30), context, 0.05);

      setSmooth(rumble.gain, state.offRoad ? 0.35 + speedRatio * 0.3 : 0, context, 0.08);
      setSmooth(rumbleFilter.frequency, 110 + speedRatio * 160, context, 0.1);

      // Bass rumble at extreme speed.
      const bass = bassRumbleAmount(state.speed);
      setSmooth(bassGain.gain, bass * 0.34, context, 0.15);
      setSmooth(bassTone.frequency, 36 + speedRatio * 12, context, 0.2);
      setSmooth(bassWobble.gain, bass * 4, context, 0.2);

      // Nitro hiss while the perfect-shift boost lasts.
      setSmooth(nitroGain.gain, smoothstep(state.shiftBoost, 0, 0.3) * 0.11, context, 0.06);

      if (input.traffic?.length) listenTraffic(state, input.traffic, now);

      // Lift-off pops at high RPM (sparse; the engine adds its own crackle).
      const rpmRatio = state.rpm / state.car.redline;
      if (lastThrottle > 0.8 && input.throttle < 0.2 && rpmRatio > 0.62 && now > nextPop) { backfire(0.55); nextPop = now + 0.5; }
      lastThrottle = input.throttle;
      lastGear = state.gear;
      lastLateral = state.lateral;
    },

    event(event, gear) {
      const now = context.currentTime;
      switch (event.type) {
        case 'collision': {
          const severity = clamp(event.severity ?? 1, 0.3, 1.6);
          const traffic = event.kind === 'traffic';
          if (!traffic) {
            // Guardrail: the steel rings over a lighter crash; the side comes from where the car is.
            railHit(clamp(0.45 + severity * 0.45, 0.4, 1.2), Math.sign(lastLateral) || 1);
            playSample('sfx-crash-2', { volume: 0.2 + severity * 0.25, rate: 1.12 - severity * 0.1 });
            break;
          }
          const played = playSample('sfx-crash-1', { offset: 0.3, duration: 1.6, volume: 0.45 + severity * 0.35, rate: 1.05 - severity * 0.1 });
          if (severity > 0.9) playSample('sfx-crash-glass', { volume: 0.35 + (severity - 0.9) * 0.5, delay: 0.04 });
          if (!played) {
            playNoise(kit, out, now, 0.25, 0.3 * severity, 460, 'lowpass');
            playTone(kit, out, 115, now, 0.25, 0.25 * severity, 'sine', 36);
          }
          // R338, Burnout punch: a low thump under the crunch, and the tyres yelping as the car is knocked aside.
          playTone(kit, out, 62, now, 0.34, 0.16 + 0.14 * severity, 'sine', 30);
          if (severity > 0.7) playSample('sfx-tire-squeal-short', { offset: 2.4 + Math.random(), duration: 0.45, volume: 0.22 + 0.12 * severity, rate: 0.92, delay: 0.05 });
          break;
        }
        // R338: the wrecks, quieter the farther from the player they are (`value`: metres along the course).
        case 'wreck-land': {
          const near = earshot(event.value);
          if (near <= 0) break;
          const severity = clamp(event.severity ?? 0.5, 0.15, 1.4);
          playSample('sfx-crash-2', { volume: (0.12 + 0.3 * severity) * near, rate: 0.74 + Math.random() * 0.1 })
            || playNoise(kit, out, now, 0.3, 0.22 * severity * near, 380, 'lowpass');
          playTone(kit, out, 68, now, 0.3, 0.2 * severity * near, 'sine', 32);
          if (severity > 0.6) playSample('sfx-crash-glass', { volume: 0.16 * severity * near, delay: 0.03, rate: 1.12 });
          break;
        }
        case 'wreck-scrape': {
          // Metal grinding on the asphalt: a narrow band of noise sliding down, with a fizz on top.
          const near = earshot(event.value);
          if (near <= 0) break;
          const severity = clamp(event.severity ?? 0.5, 0.2, 1);
          playNoise(kit, out, now, 0.24, 0.07 * severity * near, 2600 + Math.random() * 600, 'bandpass', 1500, 5);
          playNoise(kit, out, now, 0.2, 0.035 * severity * near, 5200, 'highpass');
          break;
        }
        case 'wreck-rail': {
          const near = earshot(event.value);
          if (near <= 0) break;
          const severity = clamp(event.severity ?? 0.5, 0.2, 1.4);
          playSample('sfx-crash-2', { volume: (0.1 + 0.22 * severity) * near, rate: 1.05 + Math.random() * 0.1 });
          playTone(kit, out, 880 + Math.random() * 120, now, 0.5, 0.04 * severity * near, 'sine');
          break;
        }
        case 'wreck-hit': {
          // A wreck taking another car along: a second crash, lighter.
          const near = earshot(event.value);
          if (near <= 0) break;
          const severity = clamp(event.severity ?? 0.5, 0.2, 1.4);
          playSample('sfx-crash-1', { offset: 0.3, duration: 1.2, volume: (0.22 + 0.3 * severity) * near, rate: 1.1 - severity * 0.08 })
            || playNoise(kit, out, now, 0.25, 0.25 * severity * near, 520, 'lowpass');
          playTone(kit, out, 74, now, 0.28, 0.14 * severity * near, 'sine', 34);
          break;
        }
        case 'shift': {
          if (event.message === 'VAI!' || /^[123]$/.test(event.message ?? '')) break;
          playSample('sfx-gear-shift', { offset: 0.28, duration: 0.32, volume: 0.35, rate: 1.1 }) || playNoise(kit, out, now, 0.045, 0.06, 700);
          const up = gear > lastGear;
          if (event.message === 'TROCA PERFEITA') nitroWhoosh();
          if (event.message === 'TROCA RÁPIDA' || event.message === 'TROCA PERFEITA' || (up && Math.random() < 0.45)) backfire(event.message === 'TROCA PERFEITA' ? 0.8 : 0.6);
          lastGear = gear;
          break;
        }
        case 'drift-start':
        case 'drift-transfer':
          playSample('sfx-tire-squeal-short', { offset: 2.6 + Math.random() * 1.5, duration: 0.55, volume: 0.55, rate: 1.05 })
            || playNoise(kit, out, now, 0.14, 0.06, 1500);
          break;
        case 'near-miss': {
          const side = Math.random() < 0.5 ? -0.8 : 0.8;
          playSample('sfx-car-passby', { offset: 0.9, duration: 1.4, volume: 0.6, rate: 1.15, pan: side, panTo: -side * 0.6 })
            || playNoise(kit, out, now, 0.3, 0.1, 1200, 'bandpass', 400);
          break;
        }
        case 'respawn':
          playNoise(kit, out, now, 0.35, 0.08, 3000, 'highpass', 600);
          break;
        // Two-wheel driving: weight transfer (a low heave and the chassis creaking) with a short tyre chirp; the
        // landing thump; and the impact when it is knocked down.
        case 'two-wheel-start':
          playTone(kit, out, 82, now, 0.22, 0.16, 'sine', 48);
          playNoise(kit, out, now + 0.02, 0.26, 0.05, 900, 'bandpass', 420);
          playSample('sfx-tire-squeal-short', { offset: 1.2 + Math.random(), duration: 0.28, volume: 0.28, rate: 1.15 })
            || playNoise(kit, out, now, 0.12, 0.04, 1800);
          break;
        case 'two-wheel-land': {
          const strength = clamp(event.severity ?? 0.6, 0.2, 1);
          playTone(kit, out, 64, now, 0.2, 0.18 + 0.2 * strength, 'sine', 34);
          playNoise(kit, out, now, 0.12, 0.06 + 0.08 * strength, 320, 'lowpass');
          playNoise(kit, out, now + 0.03, 0.08, 0.03 * strength, 2400, 'bandpass', 900);
          break;
        }
        case 'two-wheel-fail':
          playSample('sfx-crash-2', { volume: 0.22, rate: 1.2 }) || playNoise(kit, out, now, 0.2, 0.14, 500, 'lowpass');
          playTone(kit, out, 58, now, 0.26, 0.26, 'sine', 30);
          break;
        default:
          break;
      }
    },

    silence() {
      audible = false;
      squeal = 0;
      wasScraping = false;
      passes.clear();
      setSmooth(out.gain, 0, context, 0.04);
      for (const gain of [tires.gain, wind.gain, scrape.gain, rumble, squealToneGain, rushGain, gustDepth, sparkGain, sparkCrackle, thumpGain, thumpDepth, bassGain, nitroGain, tunnelGain, tunnelBuffet]) setSmooth(gain.gain, 0, context, 0.04);
    },

    dispose() {
      pool.stopAll();
      for (const source of sources) { try { source.stop(); } catch { /* Already stopped. */ } }
      nodes.forEach(node => node.disconnect());
    },
  };
}
