/**
 * The menus' song (R347): an original eurobeat of the project's generator in its select style (a character-select
 * feel: jazz-funk piano, brass, a sing-along hook), pre-rendered like the radio's songs by
 * `npm run music -- --menu` (development/audio-studio/eurobeat/render-music.mjs, MENU_SONG in playlist.ts) into
 * dist/assets/audio/music/ with its own manifest (menu.json). It plays on the music bus (SOM and the MÚSICA volume)
 * from the title to the setup, streamed in pieces by a radio of its own (src/audio/music.ts, one song that loops from
 * its riff), and goes away when the menus are left, so a race never holds its decoded pieces.
 *
 * LET'S RACE (R348) cuts it like a cabinet: the song dives through a lowpass and drops to silence by the shutter's
 * slam (MENU_CUT), under the call's arcade sound, then its radio is let go. Back in the menus it starts again from the
 * top.
 */
import { createEurobeatRadio, type EurobeatRadio } from './music';

export const MENU_MANIFEST_URL = 'assets/audio/music/menu.json';

/**
 * The LET'S RACE cut: `dive` s from full to silence (the shutter slams 0.2 s into the call), the lowpass falling from
 * `from` to `to` Hz over it; the radio is let go `release` s after the cut. A stop without a cut (a screen that is not
 * a menu) fades with the radio's own release and lets it go after `idle` s.
 */
export const MENU_CUT = { dive: 0.2, from: 18000, to: 120, release: 0.35, idle: 0.6 } as const;

export interface MenuMusicDebug { alive: boolean; playing: boolean; cut: boolean; track: string | null; position: number; pieces: number; bytes: number; starts: number; cuts: number }

export interface MenuMusic {
  /** Call every frame: true while the menus' song should play. */
  update(playing: boolean): void;
  /** LET'S RACE: dive to silence by the slam, then let go; it plays again once the menus stop and ask again. */
  cut(): void;
  debug(): MenuMusicDebug;
  dispose(): void;
}

interface Chain { radio: EurobeatRadio; filter: BiquadFilterNode; gain: GainNode }

export function createMenuMusic(context: AudioContext, bus: AudioNode, makeRadio: (out: AudioNode) => EurobeatRadio = out => createEurobeatRadio(context, out, MENU_MANIFEST_URL)): MenuMusic {
  let chain: Chain | null = null;
  /** After a cut: no song until update(false) has been seen (the menus were left). */
  let latched = false;
  /** When the chain is let go (context time), after a cut or a stop; −1 = not scheduled. */
  let releaseAt = -1;
  let stoppedAt = -1;
  let starts = 0;
  let cuts = 0;

  function build(): Chain {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = MENU_CUT.from;
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.value = 1;
    filter.connect(gain).connect(bus);
    starts += 1;
    return { radio: makeRadio(filter), filter, gain };
  }

  function release(): void {
    if (!chain) return;
    chain.radio.dispose();
    chain.filter.disconnect();
    chain.gain.disconnect();
    chain = null;
    releaseAt = -1;
    stoppedAt = -1;
  }

  return {
    update(playing) {
      const now = context.currentTime;
      if (releaseAt >= 0 && now >= releaseAt) release();
      if (!playing) {
        latched = false;
        if (chain && releaseAt < 0) {
          chain.radio.update(false);
          if (stoppedAt < 0) stoppedAt = now;
          if (now - stoppedAt >= MENU_CUT.idle) release();
        }
        return;
      }
      if (latched) return;
      if (chain && releaseAt >= 0) return; // still diving after a cut
      stoppedAt = -1;
      chain ??= build();
      chain.radio.update(true);
    },
    cut() {
      latched = true;
      if (!chain || releaseAt >= 0) return;
      cuts += 1;
      const now = context.currentTime;
      const { filter, gain } = chain;
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setValueAtTime(MENU_CUT.from, now);
      filter.frequency.exponentialRampToValueAtTime(MENU_CUT.to, now + MENU_CUT.dive);
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(1, now);
      gain.gain.linearRampToValueAtTime(0, now + MENU_CUT.dive);
      releaseAt = now + MENU_CUT.dive + MENU_CUT.release;
    },
    debug() {
      const radio = chain?.radio.debug();
      return {
        alive: !!chain, playing: !!radio?.playing && releaseAt < 0, cut: releaseAt >= 0, track: radio?.track ?? null,
        position: radio?.position ?? 0, pieces: radio?.pieces ?? 0, bytes: radio?.bytes ?? 0, starts, cuts,
      };
    },
    dispose() { release(); },
  };
}
