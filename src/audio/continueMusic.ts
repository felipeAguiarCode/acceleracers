/**
 * CONTINUE? countdown music (R337): an original tension cue, synthesized live, for the 9→0 count after a lost duel or
 * a TIME UP. The idea of an arcade "hurry" cue (the same short figure looping faster and higher while the time runs
 * out); the notes and rhythm are the game's own: an octave pedal in A minor whose off-beats fall to the tritone
 * (A · a · A · g · A · e · A · d#), never a rising chromatic line.
 *
 * Every number lasts one second and starts on a downbeat. Per number the figure:
 *  - plays more notes (4 → 6 → 8 → 12 a second: eighths at 120, 180, 240 BPM, then sixteenths);
 *  - climbs a semitone (9 is in A, 1 is eight semitones up);
 *  - gains layers: bass alone, then a square arpeggio (7), hats and a kick (6), brass stabs on each downbeat (4),
 *    a two-note bell alarm (3), a noise riser across the last second (1).
 * The steps run on a short lookahead scheduler (25 ms tick, 0.12 s ahead) so few voices are ever pending.
 * `gameOver()` is the falling brass and boom of the end, `resume()` the bright stab of a CONTINUE.
 */
import { frequencyForNote as hz, playBrass, playFm, playNoise, playTone, type SynthKit } from './core';

/** Notes a second, per number (9 … 1; 0 is the last, silent beat before GAME OVER). */
const STEPS: Readonly<Record<number, number>> = { 9: 4, 8: 4, 7: 4, 6: 6, 5: 6, 4: 8, 3: 8, 2: 8, 1: 12 };
/** The figure, in semitones over the root: the pedal on the even steps, a fall to the tritone on the odd ones. */
export const CONTINUE_FIGURE = [0, 12, 0, 10, 0, 7, 0, 6] as const;
const ROOT = 45; // A2
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

/** Tempo of the figure at this number, in eighth-note BPM (notes a second × 30). */
export function continueTempo(count: number): number {
  return (STEPS[count] ?? 0) * 30;
}

/** Semitones over A for this number: one more each second. */
export function continueTranspose(count: number): number {
  return Math.max(0, 9 - Math.min(9, count));
}

export type ContinueLayer = 'bass' | 'arp' | 'hats' | 'kick' | 'brass' | 'alarm' | 'riser';

/** The layers playing at this number (more as the count runs out). */
export function continueLayers(count: number): ContinueLayer[] {
  if (count <= 0 || count > 9) return [];
  const layers: ContinueLayer[] = ['bass'];
  if (count <= 7) layers.push('arp');
  if (count <= 6) layers.push('hats', 'kick');
  if (count <= 4) layers.push('brass');
  if (count <= 3) layers.push('alarm');
  if (count <= 1) layers.push('riser');
  return layers;
}

export interface ContinueMusic {
  /** A number appears: its second of music starts now (0: the accent alone, the figure stops). */
  count(count: number): void;
  /** The loss banner slams in (before the count). */
  hit(): void;
  /** No continue: the GAME OVER sting; the figure stops. */
  gameOver(): void;
  /** CONTINUE: a bright stab; the figure stops. */
  resume(): void;
  /** Stop at once (the screen closed some other way). */
  stop(): void;
  debug(): { count: number; bpm: number; transpose: number; layers: ContinueLayer[]; scheduled: number; playing: boolean };
}

export function createContinueMusic(kit: SynthKit, jingles: AudioNode, duck: (amount: number, seconds: number) => void): ContinueMusic {
  const { context } = kit;
  let bus: GainNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let current = -1;
  let numberStart = 0;
  let stepIndex = 0;
  let figureIndex = 0;
  let scheduled = 0;

  /** A fresh bus per countdown, so stopping it cuts the notes already scheduled. */
  function openBus(): GainNode {
    if (bus) return bus;
    bus = context.createGain();
    bus.gain.value = 1;
    bus.connect(jingles);
    return bus;
  }
  function closeBus(fade: number): void {
    if (timer) { clearInterval(timer); timer = null; }
    if (!bus) return;
    const old = bus;
    bus = null;
    const now = context.currentTime;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + fade);
    setTimeout(() => old.disconnect(), (fade + 0.2) * 1000);
  }

  function step(at: number, index: number, steps: number, count: number, out: AudioNode): void {
    const layers = continueLayers(count);
    const shift = continueTranspose(count);
    const length = 1 / steps;
    const note = ROOT + shift + CONTINUE_FIGURE[figureIndex % CONTINUE_FIGURE.length];
    figureIndex++;
    scheduled++;
    // Bass: a short saw an octave under, a square on top for bite.
    playTone(kit, out, hz(note), at, length * 0.85, 0.11, 'sawtooth');
    playTone(kit, out, hz(note + 12), at, length * 0.5, 0.035, 'square');
    if (layers.includes('arp')) {
      const arp = [12, 15, 19, 24, 19, 15][index % 6];
      playTone(kit, out, hz(ROOT + 24 + shift + arp), at + length * 0.5, length * 0.4, 0.028, 'square');
    }
    if (layers.includes('hats')) playNoise(kit, out, at + (index % 2 ? 0 : length * 0.5), 0.03, index % 2 ? 0.02 : 0.03, 8000, 'highpass');
    if (layers.includes('kick') && (index === 0 || (count <= 3 && index === steps / 2))) playTone(kit, out, 150, at, 0.18, 0.3, 'sine', 40);
    if (layers.includes('alarm') && index % 2 === 0) {
      const high = ROOT + 36 + shift + (index % 4 ? 6 : 0);
      playFm(kit, out, { frequency: hz(high), start: at, duration: length * 1.6, volume: 0.035, ratio: 3.5, index: 2, indexEnd: 0.2 });
    }
  }

  /** The downbeat of a number: a woodblock-like tick and a low tom; stabs and the riser on the late numbers. */
  function accent(count: number, at: number, out: AudioNode): void {
    const shift = continueTranspose(count);
    const late = count <= 3;
    playFm(kit, out, { frequency: late ? 1560 : 1180, start: at, duration: 0.09, volume: late ? 0.09 : 0.07, ratio: 2.76, index: 3, indexEnd: 0.2, attack: 0.001 });
    playTone(kit, out, late ? 220 : 180, at, 0.22, 0.2, 'sine', 70);
    const layers = continueLayers(count);
    if (layers.includes('brass')) {
      // A diminished stab: root, minor third, tritone (no resolution while the count runs).
      [12, 15, 18].forEach(semis => playBrass(kit, out, { frequency: hz(ROOT + 12 + shift + semis), start: at, duration: 0.16, volume: 0.15, brightness: 2600 + (4 - count) * 500 }));
    }
    if (layers.includes('riser')) playNoise(kit, out, at, 1, 0.07, 400, 'bandpass', 9000, 1.4);
  }

  function pump(): void {
    if (!bus || current <= 0) return;
    const steps = STEPS[current] ?? 0;
    const horizon = context.currentTime + LOOKAHEAD;
    while (stepIndex < steps) {
      const at = numberStart + stepIndex / steps;
      if (at > horizon) break;
      if (at >= context.currentTime - 0.02) step(Math.max(at, context.currentTime + 0.002), stepIndex, steps, current, bus);
      stepIndex++;
    }
  }

  return {
    count(count) {
      const out = openBus();
      current = count;
      numberStart = context.currentTime + 0.01;
      stepIndex = 0;
      if (count === 9) figureIndex = 0;
      duck(0.9, 1.4);
      accent(count, numberStart, out);
      if (count <= 0) { if (timer) { clearInterval(timer); timer = null; } return; }
      pump();
      timer ??= setInterval(pump, TICK_MS);
    },
    hit() {
      const out = openBus();
      const now = context.currentTime + 0.005;
      duck(0.9, 2);
      // Slam: a low boom, a noise crack and a falling minor brass hit.
      playTone(kit, out, 120, now, 0.5, 0.42, 'sine', 34);
      playNoise(kit, out, now, 0.35, 0.12, 2200, 'bandpass', 300, 0.9);
      [57, 60, 64].forEach(note => playBrass(kit, out, { frequency: hz(note), start: now, duration: 0.5, volume: 0.13, brightness: 2200 }));
      playTone(kit, out, hz(57), now + 0.05, 0.9, 0.05, 'sawtooth', hz(45));
    },
    gameOver() {
      current = -1;
      closeBus(0.08);
      const out = openBus();
      const now = context.currentTime + 0.02;
      duck(0.9, 4);
      // Three falling brass chords, slowing down, then a long low minor chord, a boom and a crash.
      [[64, 67, 71], [62, 65, 69], [60, 63, 67]].forEach((notes, index) => {
        notes.forEach(note => playBrass(kit, out, { frequency: hz(note), start: now + index * 0.28, duration: 0.24, volume: 0.13, brightness: 2400 - index * 400 }));
      });
      [45, 48, 52, 57].forEach(note => playBrass(kit, out, { frequency: hz(note), start: now + 0.9, duration: 1.6, volume: 0.12, brightness: 1300, release: 0.6 }));
      playTone(kit, out, hz(57), now + 0.9, 1.8, 0.07, 'sawtooth', hz(33));
      playTone(kit, out, 110, now + 0.9, 1.3, 0.45, 'sine', 30);
      playNoise(kit, out, now + 0.9, 2.2, 0.07, 6500, 'highpass');
      playNoise(kit, out, now + 0.9, 1.6, 0.08, 500, 'lowpass');
    },
    resume() {
      current = -1;
      closeBus(0.05);
      const out = openBus();
      const now = context.currentTime + 0.02;
      // Bright: a rising major arpeggio into an open major chord.
      [69, 73, 76, 81].forEach((note, index) => playFm(kit, out, { frequency: hz(note + 12), start: now + index * 0.05, duration: 0.5, volume: 0.05, ratio: 3.5, index: 2.2, indexEnd: 0.15 }));
      [69, 73, 76].forEach(note => playBrass(kit, out, { frequency: hz(note), start: now + 0.2, duration: 0.45, volume: 0.14, brightness: 4200 }));
      playNoise(kit, out, now + 0.2, 0.9, 0.04, 7000, 'highpass');
    },
    stop() { current = -1; closeBus(0.08); },
    debug() {
      return { count: current, bpm: continueTempo(current), transpose: current > 0 ? continueTranspose(current) : 0, layers: continueLayers(current), scheduled, playing: !!timer };
    },
  };
}
