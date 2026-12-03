/** Coast FM: the original synthesized pentatonic/triad loop (unchanged from the first release; radio deferred). */
import { frequencyForNote, playNoise, playTone, type SynthKit } from './core';

const MUSIC_BPM = 112;
const MUSIC_STEP = 60 / MUSIC_BPM / 2;

function playMusicStep(kit: SynthKit, bus: AudioNode, step: number, time: number): void {
  const roots = [45, 42, 50, 52];
  const chordIndex = Math.floor(step / 16) % roots.length;
  const root = roots[chordIndex];
  const third = chordIndex === 1 ? 3 : 4;
  const phrase = [0, 7, 12, third, 7, 12, 19, 7];
  const note = root + 12 + phrase[step % phrase.length];
  playTone(kit, bus, frequencyForNote(note), time, 0.24, step % 2 === 0 ? 0.07 : 0.045);
  if (step % 4 === 0) {
    playTone(kit, bus, 125, time, 0.14, 0.22, 'sine', 43);
    playTone(kit, bus, frequencyForNote(root), time, 0.38, 0.14, 'sine');
  }
  if (step % 4 === 2) {
    playNoise(kit, bus, time, 0.11, 0.075, 1800, 'highpass');
    playTone(kit, bus, 175, time, 0.09, 0.035, 'triangle', 115);
  }
  playNoise(kit, bus, time, 0.045, step % 2 ? 0.036 : 0.022, 6100, 'highpass');
  if (step % 16 === 0) {
    [0, third, 7].forEach(interval => playTone(kit, bus, frequencyForNote(root + 12 + interval), time, MUSIC_STEP * 13, 0.019, 'sine'));
  }
}

export interface CoastFm {
  /** Schedules the next steps with a bounded look-ahead; call every frame while it should play. */
  update(playing: boolean): void;
}

export function createCoastFm(kit: SynthKit, bus: AudioNode): CoastFm {
  const { context } = kit;
  const level = context.createGain();
  level.gain.value = 0;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 3400;
  level.connect(filter).connect(bus);
  let nextTime = 0;
  let step = 0;
  let wasPlaying = false;
  return {
    update(playing) {
      const now = context.currentTime;
      if (playing !== wasPlaying) {
        level.gain.setTargetAtTime(playing ? 0.66 : 0, now, playing ? 0.12 : 0.08);
        wasPlaying = playing;
        nextTime = 0;
      }
      if (!playing) return;
      if (nextTime <= 0 || nextTime < now - 0.25) nextTime = now + 0.035;
      // A bounded look-ahead prevents bursts after a slow frame or resumed tab.
      let scheduled = 0;
      while (nextTime < now + 0.12 && scheduled < 2) {
        playMusicStep(kit, level, step, nextTime);
        nextTime += MUSIC_STEP;
        step = (step + 1) % 64;
        scheduled += 1;
      }
    },
  };
}
