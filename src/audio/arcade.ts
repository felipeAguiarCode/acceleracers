/**
 * Arcade cabinet sounds, composed for Midnight Miami Drift (original, synthesized in Web Audio): square-wave menu blips,
 * FM bells and analog synth-brass stabs in the style of late-90s/2000s Japanese racing cabinets — coin, cursor,
 * confirm, countdown, checkpoint fanfare, GOAL fanfare, TIME UP, rank-up and drift skill-chain stingers.
 * CC0 UI clicks and finish jingles (Kenney / MintoDog) are layered quietly underneath when decoded.
 */
import type { AudioLibrary } from './assets';
import { frequencyForNote as hz, playBrass, playFm, playNoise, playTone, type SynthKit } from './core';

export type UiCue = 'cursor' | 'change' | 'confirm' | 'cancel' | 'error' | 'coin' | 'start' | 'shutter';
export type ResultCue = 'goal' | 'record' | 'timeup';

export interface ArcadeSounds {
  ui(cue: UiCue): void;
  /** 3, 2, 1 → step 3..1; GO → 0. */
  countdown(step: number): void;
  checkpoint(): void;
  result(cue: ResultCue, rank?: string): void;
  challenge(): void;
  /** Drift skill chain: a skill joins the chain (level 0..n raises the pitch). */
  skill(level: number): void;
  /** Style rank reached (0 = D … 6 = SSS). */
  styleRank(rank: number): void;
  chainBanked(points: number): void;
  chainLost(): void;
}

export const ARCADE_SAMPLE_IDS = ['ui-cursor', 'ui-confirm', 'ui-cancel', 'ui-tick', 'ui-start', 'ui-error', 'jingle-finish-best', 'jingle-finish-good', 'jingle-finish-bad'];

/** A-major arcade palette (MIDI notes). */
const A4 = 69;
const chord = (root: number, minor = false) => [root, root + (minor ? 3 : 4), root + 7];

export function createArcadeSounds(kit: SynthKit, library: AudioLibrary, ui: AudioNode, jingles: AudioNode, duck: (amount: number, seconds: number) => void): ArcadeSounds {
  const { context } = kit;
  const t = () => context.currentTime + 0.005;

  function layer(id: string, volume: number, delay = 0, target: AudioNode = ui): void {
    const buffer = library.peek(id);
    if (!buffer || kit.pool.full) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(target);
    const start = context.currentTime + delay;
    source.start(start);
    kit.pool.track(source, [gain], start + buffer.duration + 0.05);
  }

  const bell = (note: number, start: number, duration: number, volume: number, target = ui) =>
    playFm(kit, target, { frequency: hz(note), start, duration, volume, ratio: 3.5, index: 2.4, indexEnd: 0.15 });
  const ep = (note: number, start: number, duration: number, volume: number, target = jingles) =>
    playFm(kit, target, { frequency: hz(note), start, duration, volume, ratio: 1, index: 1.6, indexEnd: 0.3, attack: 0.004 });
  const brass = (notes: number[], start: number, duration: number, volume: number, brightness = 3200) =>
    notes.forEach(note => playBrass(kit, jingles, { frequency: hz(note), start, duration, volume: volume / Math.sqrt(notes.length), brightness }));
  const blip = (note: number, start: number, duration: number, volume: number, target = ui) =>
    playTone(kit, target, hz(note), start, duration, volume, 'square');
  /** Struck metal: FM with an inharmonic ratio, a fast decay. */
  const clink = (frequency: number, start: number, duration: number, volume: number) =>
    playFm(kit, ui, { frequency, start, duration, volume, ratio: 2.76, index: 3.2, indexEnd: 0.2, attack: 0.001 });
  const cymbal = (start: number, duration: number, volume: number) => playNoise(kit, jingles, start, duration, volume, 7000, 'highpass');
  const sweep = (start: number, duration: number, volume: number) => playNoise(kit, jingles, start, duration, volume, 600, 'bandpass', 9000, 1.2);
  const kick = (start: number, volume: number) => playTone(kit, jingles, 140, start, 0.16, volume, 'sine', 42);

  return {
    ui(cue) {
      const now = t();
      switch (cue) {
        case 'cursor':
          blip(91, now, 0.035, 0.07);
          layer('ui-cursor', 0.35);
          break;
        case 'change':
          blip(88, now, 0.03, 0.06); blip(93, now + 0.035, 0.04, 0.06);
          layer('ui-tick', 0.35);
          break;
        case 'confirm':
          [81, 85, 88, 93].forEach((note, index) => bell(note, now + index * 0.032, 0.32, 0.09));
          blip(93, now, 0.05, 0.04);
          layer('ui-confirm', 0.3);
          break;
        case 'cancel':
          blip(88, now, 0.06, 0.06); blip(81, now + 0.065, 0.09, 0.06);
          layer('ui-cancel', 0.3);
          break;
        case 'error':
          playTone(kit, ui, 110, now, 0.18, 0.09, 'square'); playTone(kit, ui, 104, now + 0.09, 0.2, 0.08, 'square');
          layer('ui-error', 0.3);
          break;
        case 'coin':
          // Coin into the cabinet: a bright clink on the slot, the coin rattling down the chute, the thunk into the
          // box, then the credit chime.
          clink(2380, now, 0.2, 0.08);
          clink(3910, now + 0.004, 0.13, 0.05);
          playNoise(kit, ui, now, 0.018, 0.05, 6500, 'highpass');
          [0.075, 0.12, 0.155, 0.183, 0.205].forEach((at, index) => clink(2900 + (index % 2 ? 420 : -260) + index * 60, now + at, 0.06, 0.035 * (1 - index * 0.15)));
          playTone(kit, ui, 190, now + 0.25, 0.1, 0.13, 'sine', 58);
          playNoise(kit, ui, now + 0.25, 0.07, 0.06, 420, 'lowpass');
          blip(83, now + 0.38, 0.07, 0.085); blip(88, now + 0.45, 0.34, 0.085);
          break;
        case 'shutter':
          // Camera shutter: click, clack.
          playNoise(kit, ui, now, 0.022, 0.09, 3800, 'bandpass', 2200, 1.4);
          playNoise(kit, ui, now + 0.085, 0.035, 0.07, 2600, 'bandpass', 1500, 1.2);
          playTone(kit, ui, 900, now + 0.085, 0.03, 0.03, 'square', 400);
          break;
        case 'start':
          brass(chord(A4 + 12), now, 0.32, 0.22, 4200);
          bell(A4 + 24, now + 0.02, 0.6, 0.08);
          sweep(now, 0.4, 0.06);
          layer('ui-start', 0.28);
          break;
      }
    },

    countdown(step) {
      const now = t();
      if (step > 0) {
        blip(A4 + 12, now, 0.16, 0.12, jingles);
        bell(A4 + 24, now, 0.22, 0.05, jingles);
      } else {
        blip(A4 + 24, now, 0.5, 0.11, jingles);
        brass([...chord(A4), A4 + 12], now, 0.55, 0.3, 5200);
        sweep(now, 0.5, 0.07);
        kick(now, 0.3);
      }
    },

    checkpoint() {
      const now = t();
      duck(0.6, 1.4);
      // Triplet pickup, then a held major chord with a bell answer.
      [A4, A4 + 4, A4 + 7].forEach((note, index) => brass([note, note + 12], now + index * 0.085, 0.08, 0.2));
      brass([...chord(A4 + 5), A4 + 12 + 5], now + 0.26, 0.18, 0.26);
      brass([...chord(A4 + 7), A4 + 19], now + 0.46, 0.7, 0.3, 4600);
      [A4 + 19, A4 + 24, A4 + 28, A4 + 31].forEach((note, index) => bell(note, now + 0.5 + index * 0.07, 0.6, 0.06, jingles));
      cymbal(now + 0.46, 0.9, 0.05);
      kick(now + 0.46, 0.25);
    },

    result(cue, rank = 'C') {
      const now = t();
      duck(0.85, 4.5);
      if (cue === 'timeup') {
        // Descending line that slows down, closing on a minor chord with a falling filter.
        const line = [76, 74, 72, 71, 69];
        line.forEach((note, index) => brass([note, note - 12], now + index * (0.16 + index * 0.03), 0.15 + index * 0.02, 0.22, 2400 - index * 300));
        brass(chord(57, true), now + 1.2, 1.2, 0.28, 1400);
        ep(45, now + 1.2, 1.6, 0.12);
        playTone(kit, jingles, hz(57), now + 1.25, 1.1, 0.06, 'sawtooth', hz(50));
        cymbal(now + 1.2, 1.4, 0.03);
        layer('jingle-finish-bad', 0.3, 2.9, jingles);
        return;
      }
      // GOAL: brass rhythm I · IV · V → I with a rising bell melody and a cymbal swell.
      const hits = [0, 0.15, 0.3];
      hits.forEach(time => brass(chord(A4), now + time, 0.12, 0.26));
      brass(chord(A4 + 5), now + 0.45, 0.3, 0.27);
      brass(chord(A4 + 7), now + 0.8, 0.28, 0.28);
      brass([...chord(A4), A4 + 12, A4 + 16], now + 1.1, 1.6, 0.34, 5200);
      [A4 + 16, A4 + 19, A4 + 21, A4 + 24, A4 + 28].forEach((note, index) => bell(note, now + index * 0.15, 0.5, 0.07, jingles));
      [A4 + 24, A4 + 28, A4 + 31, A4 + 36].forEach((note, index) => bell(note, now + 1.1 + index * 0.08, 1.2, 0.07, jingles));
      [0, 0.45, 0.8, 1.1].forEach(time => kick(now + time, 0.3));
      sweep(now + 0.7, 0.4, 0.06);
      cymbal(now + 1.1, 1.8, 0.07);
      if (cue === 'record') [A4 + 31, A4 + 36, A4 + 40, A4 + 43].forEach((note, index) => bell(note, now + 2 + index * 0.06, 0.8, 0.05, jingles));
      const follow = cue === 'record' || rank === 'S' || rank === 'A' ? 'jingle-finish-best' : 'jingle-finish-good';
      layer(follow, 0.32, 3.1, jingles);
    },

    challenge() {
      const now = t();
      [A4 + 12, A4 + 16, A4 + 19, A4 + 24].forEach((note, index) => bell(note, now + index * 0.06, 0.45, 0.08, jingles));
      brass(chord(A4 + 12), now + 0.24, 0.3, 0.18, 4000);
    },

    skill(level) {
      const now = t();
      const base = A4 + 12 + Math.min(12, level * 2);
      bell(base, now, 0.28, 0.07, jingles);
      bell(base + 7, now + 0.045, 0.3, 0.05, jingles);
      blip(base + 12, now, 0.03, 0.03, jingles);
    },

    styleRank(rank) {
      const now = t();
      const root = A4 - 12 + [0, 2, 4, 5, 7, 9, 12][Math.max(0, Math.min(6, rank))];
      // Power-chord stinger, brighter and longer as the rank climbs.
      brass([root, root + 7, root + 12], now, 0.18 + rank * 0.03, 0.22 + rank * 0.02, 2600 + rank * 500);
      bell(root + 24, now + 0.02, 0.35, 0.05 + rank * 0.006, jingles);
      if (rank >= 4) sweep(now, 0.3, 0.05);
      if (rank >= 6) cymbal(now + 0.05, 0.9, 0.05);
    },

    chainBanked(points) {
      const now = t();
      const big = points >= 20000;
      blip(83, now, 0.06, 0.07, jingles); blip(88, now + 0.06, 0.25, 0.07, jingles);
      [A4 + 12, A4 + 19, A4 + 24].forEach((note, index) => bell(note + (big ? 5 : 0), now + 0.05 + index * 0.05, 0.5, 0.06, jingles));
      if (big) brass(chord(A4 + 5), now + 0.18, 0.4, 0.2, 4500);
    },

    chainLost() {
      const now = t();
      playTone(kit, jingles, hz(64), now, 0.22, 0.07, 'square', hz(52));
      playTone(kit, jingles, hz(57), now + 0.12, 0.3, 0.06, 'square', hz(45));
    },
  };
}
