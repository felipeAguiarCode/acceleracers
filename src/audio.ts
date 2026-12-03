/**
 * Race audio façade (the interface main.ts uses). Built from src/audio/*:
 * - mixer: engine / sfx / music / ui buses into a compressor;
 * - engine: hybrid granular sampler over CC0 engine recordings + combustion-frequency synth;
 * - sfx: tire squeal, wind rush, guardrail hits and scrape, crashes, backfires, Doppler pass-bys, bass rumble,
 *   nitro whoosh (CC0/CC-BY samples, synth layers and fallbacks);
 * - tunnel reverb on the engine and effects while the car is in a tunnel (mixer.setTunnel, circuits.tunnelAt);
 * - arcade: original synthesized cabinet blips, countdown, checkpoint / GOAL / TIME UP fanfares, skill stingers;
 * - music: the original Coast FM loop.
 * The AudioContext is created only by start() (a user gesture).
 */
import { engineSoundOf, type GameEvent, type GameState } from './game';
import { tunnelAt } from './circuits';
import { createAudioLibrary, type AudioLibrary } from './audio/assets';
import { createArcadeSounds, ARCADE_SAMPLE_IDS, type ArcadeSounds, type ResultCue, type UiCue } from './audio/arcade';
import { createNoise, VoicePool, type SynthKit } from './audio/core';
import { createEngineSound, type EngineSound } from './audio/engine';
import { createMixer, DEFAULT_VOLUMES, type Mixer, type Volumes } from './audio/mixer';
import { createCoastFm, type CoastFm } from './audio/music';
import { createSfx, SFX_IDS, type PassingCar, type SfxInput, type SfxPlayer } from './audio/sfx';

export type { UiCue, ResultCue } from './audio/arcade';
export type { Volumes } from './audio/mixer';

export interface AudioInput { throttle: number; brake: number }

export interface RaceAudio {
  readonly enabled: boolean;
  readonly musicEnabled: boolean;
  readonly volumes: Volumes;
  start(): Promise<void>;
  setEnabled(enabled: boolean): void;
  setMusicEnabled(enabled: boolean): void;
  setVolumes(volumes: Partial<Volumes>): void;
  setCameraMode(mode: string): void;
  /** `traffic`: the cars around the player, for the Doppler pass-bys. */
  update(state: GameState, active: boolean, dt: number, input?: AudioInput, traffic?: readonly PassingCar[]): void;
  playEvent(event: GameEvent): void;
  playUi(cue: UiCue): void;
  /** Car select: a short throttle blip of the chosen car (real CC0 recording: idle, rev up, fall, rev again). */
  playRev(carId: string): void;
  /** GOAL / NEW RECORD / TIME UP fanfare (and a quiet CC0 jingle after it). */
  playResult(cue: ResultCue, rank?: string): void;
  /** Drift skill chain cues (see src/ui/driftHud.ts). */
  playSkill(level: number): void;
  playStyleRank(rank: number): void;
  playChainBanked(points: number): void;
  playChainLost(): void;
  /** Diagnostics: context state, output RMS, active voices and decoded samples. */
  debug(): { state: string; level: number; voices: number; loaded: number; failed: number; tunnel: number } | null;
  dispose(): void;
}

interface Graph {
  context: AudioContext;
  kit: SynthKit;
  library: AudioLibrary;
  mixer: Mixer;
  engine: EngineSound;
  sfx: SfxPlayer;
  arcade: ArcadeSounds;
  music: CoastFm;
}

const NO_INPUT: AudioInput = { throttle: 0, brake: 0 };

/** Rev window per car in its engine recording (seconds, picked from the annotated rpm segments). */
const REV_CLIPS: Record<string, { id: string; start: number; end: number; gain: number }> = {
  f40: { id: 'engine-amg-s63-v8-revs', start: 0.45, end: 2.95, gain: 1.15 },
  '458': { id: 'engine-ferrari-360-spider', start: 0.8, end: 3.15, gain: 1.15 },
  aventador: { id: 'engine-lambo-rev', start: 1.05, end: 3.6, gain: 1.1 },
  v10: { id: 'engine-lambo-rev', start: 0.9, end: 3.4, gain: 1.12 },
};

export function createRaceAudio(initialVolumes: Volumes = DEFAULT_VOLUMES): RaceAudio {
  let graph: Graph | undefined;
  let enabled = false;
  let musicEnabled = false;
  let disposed = false;
  let lastActive = false;
  let lastEventTime = -10;
  let lastEventType = '';
  let volumes = { ...initialVolumes };
  let cameraMode = 'outrun';
  let currentGear = 1;
  const sfxInput: SfxInput = { throttle: 0, brake: 0, traffic: undefined };

  function build(context: AudioContext): Graph {
    const kit: SynthKit = { context, pool: new VoicePool(56), noise: createNoise(context) };
    const library = createAudioLibrary(context);
    const mixer = createMixer(context, volumes);
    mixer.setCameraMode(cameraMode);
    const engine = createEngineSound(kit, library, mixer.engineEq.low);
    const sfx = createSfx(kit, library, mixer.buses.sfx);
    const arcade = createArcadeSounds(kit, library, mixer.buses.ui, mixer.buses.sfx, (amount, seconds) => mixer.duck(amount, seconds));
    const music = createCoastFm(kit, mixer.buses.music);
    // UI, effects and the car select's rev clips stay loaded; each car's engine recordings load with the car
    // (engine.setCar) and are released when another car takes over.
    const revIds = [...new Set(Object.values(REV_CLIPS).map(clip => clip.id))];
    library.pin(revIds);
    void library.ready.then(() => library.preload([...ARCADE_SAMPLE_IDS, ...SFX_IDS, ...revIds]));
    return { context, kit, library, mixer, engine, sfx, arcade, music };
  }

  const running = () => !!graph && !disposed && graph.context.state === 'running';

  async function start(): Promise<void> {
    if (disposed || typeof window === 'undefined') return;
    if (!graph) {
      const AudioContextConstructor = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      graph = build(new AudioContextConstructor({ latencyHint: 'interactive' }));
    }
    if (graph.context.state === 'suspended') await graph.context.resume();
    // Preserve an opt-in set before initialization without implicitly enabling it.
    graph.mixer.setOn(enabled);
  }

  function silenceDriving(): void {
    if (!graph) return;
    graph.engine.silence();
    graph.sfx.silence();
    graph.mixer.setTunnel(0);
    graph.music.update(false);
  }

  return {
    get enabled() { return enabled; },
    get musicEnabled() { return musicEnabled; },
    get volumes() { return { ...volumes }; },
    start,
    setEnabled(value) {
      enabled = value;
      if (!graph) return;
      graph.mixer.setOn(value);
      if (!value) silenceDriving();
    },
    setMusicEnabled(value) { musicEnabled = value; },
    setVolumes(next) { volumes = { ...volumes, ...next }; graph?.mixer.setVolumes(next); },
    setCameraMode(mode) { cameraMode = mode; graph?.mixer.setCameraMode(mode); },

    update(state, active, dt, input = NO_INPUT, traffic) {
      currentGear = state.gear;
      if (!running()) return;
      const g = graph!;
      const racing = active && enabled;
      if (!racing) {
        if (lastActive) silenceDriving();
        lastActive = false;
        return;
      }
      lastActive = true;
      g.engine.setCar(state.car.id);
      g.engine.update(state, input, dt);
      sfxInput.throttle = input.throttle;
      sfxInput.brake = input.brake;
      sfxInput.traffic = traffic;
      g.sfx.update(state, sfxInput, dt);
      g.mixer.setTunnel(tunnelAt(state.distance));
      g.music.update(musicEnabled);
    },

    playEvent(event) {
      if (!enabled || !running()) return;
      const g = graph!;
      const now = g.context.currentTime;
      if (lastEventType === event.type && now - lastEventTime < 0.08) return;
      lastEventType = event.type;
      lastEventTime = now;
      switch (event.type) {
        case 'shift': {
          const message = event.message ?? '';
          if (message === 'VAI!') g.arcade.countdown(0);
          else if (/^[123]$/.test(message)) g.arcade.countdown(Number(message));
          else g.sfx.event(event, currentGear);
          break;
        }
        case 'checkpoint': g.arcade.checkpoint(); break;
        case 'challenge-complete': g.arcade.challenge(); break;
        case 'drift-bank': g.arcade.chainBanked(event.value ?? 0); break;
        case 'finish':
        case 'timeout':
          break; // main.ts calls playResult with the rank.
        default:
          g.sfx.event(event, currentGear);
      }
    },
    playUi(cue) { if (enabled && running()) graph!.arcade.ui(cue); },
    playRev(carId) {
      if (!enabled || !running()) return;
      const g = graph!;
      const clip = REV_CLIPS[engineSoundOf(carId)] ?? REV_CLIPS.f40;
      void g.library.load(clip.id).then(buffer => {
        if (!buffer || !running()) return;
        const { context } = g;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        const now = context.currentTime;
        const length = Math.min(clip.end, buffer.duration) - clip.start;
        // Quick fade in, hold, gentle tail so the cut never clicks.
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(clip.gain, now + 0.04);
        gain.gain.setValueAtTime(clip.gain, now + Math.max(0.05, length - 0.45));
        gain.gain.linearRampToValueAtTime(0, now + length);
        source.connect(gain).connect(g.mixer.buses.sfx);
        source.start(now, clip.start, length);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
      });
    },
    playResult(cue, rank) { if (enabled && running()) graph!.arcade.result(cue, rank); },
    playSkill(level) { if (enabled && running()) graph!.arcade.skill(level); },
    playStyleRank(rank) { if (enabled && running()) graph!.arcade.styleRank(rank); },
    playChainBanked(points) { if (enabled && running()) graph!.arcade.chainBanked(points); },
    playChainLost() { if (enabled && running()) graph!.arcade.chainLost(); },
    debug() {
      if (!graph) return null;
      return { state: graph.context.state, level: graph.mixer.level(), voices: graph.kit.pool.voices.size, ...graph.library.stats(), tunnel: graph.mixer.tunnel };
    },

    dispose() {
      disposed = true;
      if (!graph) return;
      graph.kit.pool.stopAll();
      graph.engine.dispose();
      graph.sfx.dispose();
      graph.mixer.dispose();
      void graph.context.close().catch(() => undefined);
      graph = undefined;
    },
  };
}
