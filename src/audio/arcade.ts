/**
 * Arcade cabinet sounds, composed for Midnight Miami Drift (original, synthesized in Web Audio): square-wave menu blips,
 * FM bells and analog synth-brass stabs in the style of late-90s/2000s Japanese racing cabinets — coin, cursor,
 * confirm, countdown, checkpoint fanfare, GOAL fanfare, TIME UP, rank-up and drift skill-chain stingers.
 * CC0 UI clicks and finish jingles (Kenney / MintoDog) are layered quietly underneath when decoded; the coin drop
 * is a CC0 recording (Krokulator) with the cabinet's credit chime; a coin that buys credits (R346) ends on the
 * cabinet's new-credits ring instead (a pip per credit counting up, then a bright run and bells, all original). The start's GO! (R227) is the announcer's voice
 * (Kenney Voiceover Pack, CC0) with a short slap echo over the synth stab. The rival's anime stings (R226) are
 * synthesized here too.
 */
import type { AudioLibrary } from './assets';
import type { AnimeSting } from '../battle/mood';
import { frequencyForNote as hz, playBrass, playFm, playNoise, playTone, type SynthKit } from './core';
import { COIN_CREDITS } from '../ui/credits';

/** rev / rev-move: a short real engine blip when something is chosen / the selection moves in the main menus (R168). */
/** lets-race (R328): the shutter slamming shut before the NOW LOADING and the cabinet's sting under the call. */
/** credit (R346): a coin that goes in and buys credits: the coin falling, then the new-credits ring (coin: the chime). */
/** R348: LET'S RACE's power-down zap (Hz, s) as the menus' song stops, and the chip fanfare after the stab (semitones over A4). */
export const LETS_RACE_ZAP = { from: 1760, to: 70, time: 0.2 } as const;
export const LETS_RACE_CHIPS = [24, 28, 31, 36, 40] as const;
export type UiCue = 'cursor' | 'change' | 'confirm' | 'cancel' | 'error' | 'coin' | 'credit' | 'start' | 'shutter' | 'wipe' | 'rev' | 'rev-move' | 'count' | 'count-last' | 'lets-race';
export type ResultCue = 'goal' | 'record' | 'timeup';
/**
 * OUTRUN cues (R204, R210, R212): the headlight relay clicking twice (the rival's flash at the line), the
 * tyre screech of its arrival, the license card's stinger, the VS screen's impact, YOU WIN / YOU LOSE, the
 * low-SP warning and the lead. All original.
 */
export type BattleCue = 'flash' | 'screech' | 'card' | 'versus' | 'vs-draw' | 'win' | 'lose' | 'sp-low' | 'lead' | 'phone' | 'message' | 'talk' | 'taunt';

export interface ArcadeSounds {
  ui(cue: UiCue): void;
  /** Fades out a menu engine blip still sounding (the car select's full rev takes over). */
  stopRev(): void;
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
  /**
   * The DRAFTING counter (R292, NFS Underground 2 style): `in` a run starts (the air sucks the car in), `bank` its
   * points are paid (a cash-in stab, fuller for big runs).
   */
  draft(kind: 'in' | 'bank', points?: number): void;
  battle(cue: BattleCue): void;
  /** The rival's anime sting for some faces (R226): surprise, shock, anger, sweat, panic, sparkle, laugh, despair. */
  anime(sting: AnimeSting): void;
}

/** The announcer's GO! (R227): the voice, then two quieter repeats as the cabinet's slap echo. */
export const GO_VOICE = { id: 'voice-go', volume: 1.05, echoes: [[0.09, 0.3], [0.19, 0.12]] as const };

/**
 * Menu engine blips (R168): quick rises of the revs cut from the CC0 engine recordings by development/assets/make-menu-revs.mjs.
 * The trim evens out their loudness (they are peak-normalized, not loudness-normalized).
 */
const REV_BLIPS: readonly (readonly [id: string, trim: number])[] = [['ui-rev-a', 1.15], ['ui-rev-b', 0.8], ['ui-rev-c', 1.05], ['ui-rev-d', 1.4], ['ui-rev-e', 0.8]];
/** Light and short: moving the selection gives a quick, quiet blip; choosing something a slightly fuller one. */
const REV = {
  move: { volume: 0.2, rate: 1.18, length: 0.4, minGap: 0.14 },
  pick: { volume: 0.36, rate: 1.06, length: 0.68, minGap: 0 },
};

/**
 * Coin into the cabinet (R177): a CC0 recording of a coin pushed into a machine slot, rattling down and landing
 * (Freesound #696745 by Krokulator), played a little faster for a snappy arcade feel, with the cabinet's credit
 * chime when the coin mech accepts it. On the very first key press the AudioContext has only just opened: the
 * recording gets `wait` seconds to load; past that (or if it failed) the synthesized coin plays instead.
 */
const COIN = { id: 'ui-coin-drop', volume: 1, rate: 1.12, chimeAt: 0.3, wait: 0.7 };
/** R346: the new-credits ring: one pip per credit a coin buys (COIN_CREDITS in src/ui/credits.ts, one since R352), `step` s apart. */
export const CREDITS_RING = { pips: COIN_CREDITS, step: 0.075 };

export const ARCADE_SAMPLE_IDS = ['ui-cursor', 'ui-confirm', 'ui-cancel', 'ui-tick', 'ui-start', 'ui-error', COIN.id, 'jingle-finish-best', 'jingle-finish-good', 'jingle-finish-bad', GO_VOICE.id, ...REV_BLIPS.map(([id]) => id)];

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

  /** The story box's typing blips (R228): soft, a few notes apart, never closer than this (s). */
  const TALK_NOTES = [A4 + 12, A4 + 14, A4 + 16, A4 + 19, A4 + 21];
  let talkAt = -1;
  // One menu blip at a time: a new one fades the previous out, and fast scrolling skips blips closer than minGap.
  let revVoice: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let revClip = -1;
  let revAt = -10;
  function stopRev(fade = 0.04): void {
    if (!revVoice) return;
    const now = context.currentTime;
    revVoice.gain.gain.cancelScheduledValues(now);
    revVoice.gain.gain.setTargetAtTime(0, now, fade / 3);
    try { revVoice.source.stop(now + fade + 0.02); } catch { /* Already stopped. */ }
    revVoice = null;
  }
  function rev(kind: keyof typeof REV): void {
    const style = REV[kind];
    const now = context.currentTime;
    if (now - revAt < style.minGap || kit.pool.full) return;
    // A different recording from the last one, so repeated selections don't sound like a loop.
    let pick = Math.floor(Math.random() * REV_BLIPS.length);
    if (pick === revClip) pick = (pick + 1) % REV_BLIPS.length;
    const [id, trim] = REV_BLIPS[pick];
    const buffer = library.peek(id);
    if (!buffer) return;
    stopRev();
    revClip = pick;
    revAt = now;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = style.rate * (0.96 + Math.random() * 0.08);
    const length = Math.min(style.length, buffer.duration / source.playbackRate.value);
    const start = now + 0.005;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(style.volume * trim, start + 0.012);
    gain.gain.setValueAtTime(style.volume * trim, start + length * 0.55);
    gain.gain.linearRampToValueAtTime(0, start + length);
    source.connect(gain).connect(ui);
    source.start(start);
    source.stop(start + length + 0.02);
    kit.pool.track(source, [gain], start + length + 0.05);
    const voice = { source, gain };
    revVoice = voice;
    source.onended = () => { if (revVoice === voice) revVoice = null; };
  }

  /** The synthesized coin: a bright clink on the slot, the coin rattling down the chute, the thunk into the box. */
  function synthCoin(now: number, chime = true): void {
    clink(2380, now, 0.2, 0.08);
    clink(3910, now + 0.004, 0.13, 0.05);
    playNoise(kit, ui, now, 0.018, 0.05, 6500, 'highpass');
    [0.075, 0.12, 0.155, 0.183, 0.205].forEach((at, index) => clink(2900 + (index % 2 ? 420 : -260) + index * 60, now + at, 0.06, 0.035 * (1 - index * 0.15)));
    playTone(kit, ui, 190, now + 0.25, 0.1, 0.13, 'sine', 58);
    playNoise(kit, ui, now + 0.25, 0.07, 0.06, 420, 'lowpass');
    if (chime) { blip(83, now + 0.38, 0.07, 0.085); blip(88, now + 0.45, 0.34, 0.085); }
  }

  /**
   * R346: new credits on the cabinet, as the coin lands: one rising pip per credit (the counter going up), then a
   * quick bright run up the A-major chord and two bells ringing over it. Composed here, like the other cues.
   */
  function creditsRing(at: number): void {
    for (let index = 0; index < CREDITS_RING.pips; index++) {
      const pip = at + index * CREDITS_RING.step;
      blip(A4 + 16 + index * 3, pip, 0.05, 0.075);
      clink(2500 + index * 380, pip, 0.07, 0.022);
    }
    const run = at + CREDITS_RING.pips * CREDITS_RING.step + 0.03;
    [A4 + 24, A4 + 28, A4 + 31, A4 + 36].forEach((note, index) => blip(note, run + index * 0.028, 0.05, 0.06));
    const ring = run + 4 * 0.028;
    bell(A4 + 36, ring, 0.75, 0.075);
    bell(A4 + 31, ring + 0.012, 0.6, 0.05);
    blip(A4 + 36, ring, 0.22, 0.045);
  }

  /**
   * Coin drop: the recording as soon as it is decoded, else the synthesized coin; then the credit chime, or with
   * `credits` (R346, a coin that buys credits) the new-credits ring.
   */
  function coinDrop(credits = false): void {
    const asked = context.currentTime;
    const play = (buffer: AudioBuffer | null) => {
      const now = t();
      if (!buffer || now - asked > COIN.wait || kit.pool.full) { synthCoin(now, !credits); if (credits) creditsRing(now + 0.36); return; }
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = COIN.rate;
      gain.gain.value = COIN.volume;
      source.connect(gain).connect(ui);
      source.start(now);
      kit.pool.track(source, [gain], now + buffer.duration / COIN.rate + 0.05);
      if (credits) creditsRing(now + COIN.chimeAt);
      else { blip(83, now + COIN.chimeAt, 0.07, 0.07); blip(88, now + COIN.chimeAt + 0.07, 0.32, 0.07); }
    };
    const ready = library.peek(COIN.id);
    if (ready) { play(ready); return; }
    const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), COIN.wait * 1000));
    Promise.race([library.load(COIN.id), timeout]).then(play, () => play(null));
  }

  return {
    stopRev() { stopRev(0.06); },
    ui(cue) {
      const now = t();
      switch (cue) {
        case 'rev': rev('pick'); break;
        case 'rev-move': rev('move'); break;
        case 'cursor':
          blip(91, now, 0.035, 0.07);
          layer('ui-cursor', 0.35);
          break;
        case 'count':
          // R317: the SELECT TIME's beep in its last ten seconds, a short square pip like the cabinets'.
          blip(84, now, 0.06, 0.06);
          break;
        case 'count-last':
          // The last three seconds: higher and doubled, with a little bell.
          blip(91, now, 0.05, 0.075); blip(91, now + 0.075, 0.05, 0.06);
          bell(103, now, 0.18, 0.03);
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
          // Coin into the cabinet: the recorded coin drop and the credit chime (R177).
          coinDrop();
          break;
        case 'credit':
          // R346: a coin that buys credits: the recorded coin drop, then the new-credits ring.
          coinDrop(true);
          break;
        case 'wipe':
          // Screen change on the cabinet: the panels sweep across with an air whoosh and close with a soft thud.
          sweep(now, 0.24, 0.045);
          playNoise(kit, ui, now + 0.17, 0.05, 0.05, 380, 'lowpass');
          playTone(kit, ui, 120, now + 0.17, 0.08, 0.05, 'sine', 60);
          break;
        case 'shutter':
          // Camera shutter: click, clack.
          playNoise(kit, ui, now, 0.022, 0.09, 3800, 'bandpass', 2200, 1.4);
          playNoise(kit, ui, now + 0.085, 0.035, 0.07, 2600, 'bandpass', 1500, 1.2);
          playTone(kit, ui, 900, now + 0.085, 0.03, 0.03, 'square', 400);
          break;
        case 'lets-race': {
          // R328: the steel panels rush in (air) and slam (a low thud, a metal clang), then the cabinet's sting under
          // "LET'S RACE!": a fast rising square run into a big brass stab with a bell on top, a kick and a crash. The
          // car's own quick rev plays with it (audio.playRev, main.ts).
          const slam = now + 0.2;
          // R348: the cabinet's "music off" as the menus' song dives to silence (src/audio/menuMusic.ts): a falling
          // square zap with a detuned saw twin and a noise sweep down to the slam, then a chip fanfare after the stab.
          playTone(kit, ui, LETS_RACE_ZAP.from, now, LETS_RACE_ZAP.time, 0.05, 'square', LETS_RACE_ZAP.to);
          playTone(kit, ui, LETS_RACE_ZAP.from * 1.012, now + 0.006, LETS_RACE_ZAP.time, 0.03, 'sawtooth', LETS_RACE_ZAP.to * 1.1);
          playNoise(kit, ui, now, LETS_RACE_ZAP.time, 0.05, 6000, 'bandpass', 260, 2);
          sweep(now, 0.22, 0.05);
          playTone(kit, ui, 150, slam, 0.22, 0.2, 'sine', 38);
          playNoise(kit, ui, slam, 0.12, 0.12, 520, 'lowpass');
          clink(1240, slam, 0.28, 0.06);
          clink(1870, slam + 0.006, 0.2, 0.04);
          [A4 + 12, A4 + 16, A4 + 19, A4 + 24, A4 + 28].forEach((note, index) => blip(note, slam + 0.05 + index * 0.045, 0.05, 0.06));
          const stab = slam + 0.3;
          brass(chord(A4 + 12), stab, 0.55, 0.26, 4800);
          brass([A4], stab, 0.55, 0.12, 2400);
          bell(A4 + 24, stab, 0.8, 0.09);
          bell(A4 + 31, stab + 0.06, 0.7, 0.05);
          kick(stab, 0.3);
          cymbal(stab, 0.9, 0.07);
          layer('ui-start', 0.25, stab - now);
          LETS_RACE_CHIPS.forEach((note, index) => blip(A4 + note, stab + 0.36 + index * 0.05, index === LETS_RACE_CHIPS.length - 1 ? 0.26 : 0.05, 0.07));
          break;
        }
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
        // GO! (R227): the announcer over a bigger stab, a rising sweep and the kick.
        duck(0.55, 1.2);
        blip(A4 + 24, now, 0.5, 0.1, jingles);
        brass([...chord(A4), A4 + 12, A4 + 19], now, 0.7, 0.32, 5600);
        sweep(now, 0.55, 0.08);
        cymbal(now + 0.02, 1, 0.05);
        kick(now, 0.34);
        layer(GO_VOICE.id, GO_VOICE.volume, 0, jingles);
        for (const [delay, volume] of GO_VOICE.echoes) layer(GO_VOICE.id, volume, delay, jingles);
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

    draft(kind, points = 0) {
      const now = t();
      if (kind === 'in') {
        // Sucked in: a rising rush of air and a soft low thump.
        playNoise(kit, jingles, now, 0.42, 0.13, 320, 'bandpass', 2600, 1.1);
        playTone(kit, jingles, 92, now + 0.02, 0.2, 0.05, 'sine', 54);
        blip(A4 + 19, now + 0.16, 0.05, 0.022, jingles);
        return;
      }
      // Cash-in: the air lets go (a falling whoosh), then a bright stab and two bells, fuller for a big run.
      const big = points >= 1500;
      playNoise(kit, jingles, now, 0.26, 0.12, 3400, 'bandpass', 700, 1.2);
      brass(chord(A4 + 7), now + 0.06, 0.2 + (big ? 0.14 : 0), 0.16, 3800);
      bell(A4 + 19, now + 0.08, 0.32, 0.055, jingles);
      bell(A4 + 26, now + 0.13, 0.4, 0.05, jingles);
      if (big) { cymbal(now + 0.08, 0.6, 0.035); bell(A4 + 31, now + 0.2, 0.5, 0.04, jingles); }
    },

    chainLost() {
      const now = t();
      playTone(kit, jingles, hz(64), now, 0.22, 0.07, 'square', hz(52));
      playTone(kit, jingles, hz(57), now + 0.12, 0.3, 0.06, 'square', hz(45));
    },

    battle(cue) {
      const now = t();
      switch (cue) {
        case 'flash':
          // Headlight relay (the rival flashing at the line): two dry clicks, each a short tick of filtered noise
          // with a tiny body thump.
          for (const at of [0, 0.31]) {
            playNoise(kit, ui, now + at, 0.025, 0.16, 3200, 'bandpass', undefined, 2.2);
            playTone(kit, ui, 180, now + at, 0.03, 0.05, 'square', 90);
          }
          break;
        case 'screech':
          // The rival's tyres in its braking slide (R212): a narrow band of noise squealing down in pitch with two
          // wavering tones over it, and the rumble of the slide under them, about two seconds.
          playNoise(kit, jingles, now, 2.1, 0.16, 2900, 'bandpass', 1900, 7);
          playNoise(kit, jingles, now + 0.05, 1.9, 0.09, 1500, 'bandpass', 1100, 4);
          playNoise(kit, jingles, now, 1.8, 0.07, 380, 'lowpass', 160, 0.8);
          playTone(kit, jingles, 1420, now + 0.04, 1.7, 0.035, 'triangle', 1180);
          playTone(kit, jingles, 1755, now + 0.12, 1.45, 0.022, 'triangle', 1460);
          break;
        case 'card':
          // The license card (R212): a rising sweep into a minor power stab with a bright bell on top.
          duck(0.6, 1.4);
          sweep(now, 0.35, 0.08);
          brass([A4 - 12, A4 - 5, A4], now + 0.28, 0.42, 0.34, 4200);
          brass([A4 - 9, A4 - 2, A4 + 3], now + 0.72, 0.6, 0.3, 5200);
          bell(A4 + 27, now + 0.72, 0.8, 0.07, jingles);
          kick(now + 0.28, 0.32);
          kick(now + 0.72, 0.3);
          cymbal(now + 0.72, 1, 0.05);
          // Then the rival's little theme while it talks (R228): a minor riff on an electric piano over a pulsing
          // bass and light hats, closing on a brass chord. Original, about two and a half seconds.
          {
            const riff: [number, number, number][] = [[12, 0, 0.16], [15, 0.18, 0.16], [19, 0.36, 0.3], [17, 0.72, 0.16], [15, 0.9, 0.16], [12, 1.08, 0.5]];
            const at = now + 1.25;
            riff.forEach(([note, start, length]) => ep(A4 + note, at + start, length, 0.05));
            [0, 0.36, 0.72, 1.08].forEach(start => playTone(kit, jingles, hz(A4 - 24), at + start, 0.16, 0.05, 'sawtooth'));
            for (let i = 0; i < 8; i++) cymbal(at + i * 0.18, 0.04, 0.018);
            brass(chord(A4 - 12, true), at + 1.08, 0.75, 0.2, 3000);
          }
          break;
        case 'talk': {
          // A typing blip of the story box.
          if (now - talkAt < 0.045) break;
          talkAt = now;
          const note = TALK_NOTES[Math.floor(Math.random() * TALK_NOTES.length)];
          playTone(kit, ui, hz(note), now, 0.028, 0.016, 'square');
          break;
        }
        case 'phone':
          // The rival's phone (R230): two buzzes of the vibration motor, then a short two-note chime.
          for (const at of [0, 0.45]) {
            playTone(kit, ui, 150, now + at, 0.3, 0.045, 'square');
            playTone(kit, ui, 157, now + at, 0.3, 0.03, 'square');
          }
          bell(A4 + 19, now + 0.85, 0.35, 0.04);
          bell(A4 + 24, now + 0.97, 0.45, 0.04);
          break;
        case 'message':
          // A bubble lands (R241): a messenger-style "pop-pop", two quick bright notes, each dropping fast in pitch
          // like a water drop, with a tiny click on the first and a glint on the second. Original and synthesised.
          playNoise(kit, ui, now, 0.012, 0.05, 5200, 'bandpass', undefined, 1.5);
          playTone(kit, ui, 1320, now, 0.06, 0.13, 'sine', 760);
          playTone(kit, ui, 1760, now + 0.085, 0.075, 0.12, 'sine', 1040);
          playTone(kit, ui, 3520, now + 0.085, 0.035, 0.025, 'triangle', 2600);
          break;
        case 'taunt':
          // The crash cut-in slides in (R229): a swish, a soft thump and a glint.
          sweep(now, 0.28, 0.06);
          kick(now + 0.05, 0.18);
          bell(A4 + 24, now + 0.08, 0.3, 0.03);
          break;
        case 'versus':
          // VS impact: sub thump, a noise crack and a falling low brass hit.
          duck(0.7, 1.2);
          kick(now, 0.42);
          playTone(kit, jingles, 82, now, 0.6, 0.22, 'sine', 38);
          playNoise(kit, jingles, now, 0.32, 0.14, 1800, 'lowpass', 300, 0.9);
          brass([A4 - 24, A4 - 17, A4 - 12], now + 0.02, 0.7, 0.3, 2400);
          cymbal(now + 0.04, 1.2, 0.05);
          break;
        case 'win':
          duck(0.85, 3);
          [0, 0.14, 0.28].forEach(time => brass(chord(A4 + 2), now + time, 0.1, 0.26));
          brass([...chord(A4 + 7), A4 + 19], now + 0.44, 0.3, 0.28);
          brass([...chord(A4 + 2), A4 + 14, A4 + 18], now + 0.76, 1.4, 0.34, 5200);
          [A4 + 14, A4 + 18, A4 + 21, A4 + 26].forEach((note, index) => bell(note, now + 0.76 + index * 0.08, 1, 0.07, jingles));
          [0, 0.44, 0.76].forEach(time => kick(now + time, 0.3));
          cymbal(now + 0.76, 1.6, 0.06);
          break;
        case 'lose': {
          duck(0.85, 3);
          const line = [74, 72, 70, 69];
          line.forEach((note, index) => brass([note, note - 12], now + index * 0.2, 0.18, 0.22, 2200 - index * 300));
          brass(chord(50, true), now + 0.85, 1.3, 0.28, 1300);
          playTone(kit, jingles, hz(50), now + 0.9, 1.1, 0.06, 'sawtooth', hz(43));
          break;
        }
        case 'sp-low':
          // Warning: two low square pulses.
          blip(A4 - 7, now, 0.09, 0.08, jingles);
          blip(A4 - 7, now + 0.16, 0.12, 0.08, jingles);
          break;
        case 'lead':
          bell(A4 + 19, now, 0.25, 0.05, jingles);
          bell(A4 + 26, now + 0.05, 0.3, 0.04, jingles);
          break;
        case 'vs-draw':
          // The VS being drawn (R220): a pen-stroke hiss rising under a shimmer.
          playNoise(kit, jingles, now, 0.95, 0.05, 1800, 'bandpass', 7200, 2.2);
          playNoise(kit, jingles, now + 0.25, 0.8, 0.035, 3200, 'bandpass', 9000, 3);
          [A4 + 12, A4 + 19, A4 + 24].forEach((note, index) => bell(note, now + 0.2 + index * 0.24, 0.5, 0.025, jingles));
          break;
      }
    },

    anime(sting) {
      // Short, cartoonish and original: never a sample, never long.
      const now = t();
      switch (sting) {
        case 'surprise':
          // "Pikon!": a quick rising chirp and a bright bell.
          playTone(kit, ui, 900, now, 0.11, 0.1, 'sine', 2400);
          playTone(kit, ui, 1800, now + 0.05, 0.08, 0.04, 'square', 3200);
          bell(A4 + 31, now + 0.07, 0.4, 0.06);
          break;
        case 'shock':
          // "Gaan": a low minor stab with a falling sub and a dark hit.
          duck(0.4, 0.8);
          brass(chord(A4 - 24, true), now, 0.6, 0.26, 1700);
          playTone(kit, jingles, 120, now, 0.7, 0.18, 'sine', 48);
          playNoise(kit, jingles, now, 0.25, 0.08, 900, 'lowpass', 200, 0.8);
          bell(A4 - 3, now + 0.02, 0.9, 0.035, jingles);
          break;
        case 'anger':
          // The vein pops: a crisp snap, then a short angry buzz stepping up.
          playNoise(kit, ui, now, 0.03, 0.09, 4200, 'highpass');
          playTone(kit, ui, hz(A4 - 27), now + 0.02, 0.09, 0.06, 'sawtooth', hz(A4 - 26));
          playTone(kit, ui, hz(A4 - 22), now + 0.12, 0.12, 0.06, 'sawtooth', hz(A4 - 20));
          playTone(kit, ui, 1400, now + 0.01, 0.06, 0.04, 'square', 900);
          break;
        case 'sweat':
          // A drop: a falling whistle, then the plip.
          playTone(kit, ui, 1900, now, 0.32, 0.05, 'sine', 620);
          playTone(kit, ui, 1300, now + 0.3, 0.06, 0.07, 'sine', 2600);
          break;
        case 'panic':
          // "Wawawa": a fast wobble between two notes.
          for (let i = 0; i < 6; i++) blip(i % 2 ? A4 + 5 : A4 + 8, now + i * 0.05, 0.045, 0.035);
          playTone(kit, ui, 1500, now + 0.3, 0.12, 0.03, 'sine', 700);
          break;
        case 'sparkle':
          // "Kiran": a quick climbing twinkle with a shimmer.
          [A4 + 24, A4 + 28, A4 + 31, A4 + 36].forEach((note, index) => bell(note, now + index * 0.04, 0.45, 0.045));
          playNoise(kit, ui, now + 0.05, 0.4, 0.025, 9000, 'highpass');
          break;
        case 'laugh':
          // Two springy hops.
          playTone(kit, ui, 480, now, 0.08, 0.07, 'triangle', 1150);
          playTone(kit, ui, 560, now + 0.12, 0.09, 0.07, 'triangle', 1350);
          bell(A4 + 26, now + 0.2, 0.3, 0.03);
          break;
        case 'despair':
          // "Zuun": a heavy falling drone, slow and dark.
          playTone(kit, jingles, 320, now, 0.9, 0.06, 'sawtooth', 140);
          playTone(kit, jingles, 324, now, 0.9, 0.05, 'sawtooth', 142);
          playTone(kit, jingles, 82, now, 1, 0.12, 'sine', 55);
          break;
      }
    },
  };
}
