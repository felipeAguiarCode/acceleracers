/**
 * Race audio façade (the interface main.ts uses). Built from src/audio/*:
 * - mixer: engine / sfx / music / ui buses into a compressor;
 * - engine: per-car generated audio, granular playback and combustion-frequency synthesis;
 * - sfx: tire squeal, wind rush, guardrail hits and scrape, crashes, backfires, Doppler pass-bys, bass rumble,
 *   nitro whoosh (CC0/CC-BY samples, synth layers and fallbacks);
 * - tunnel reverb on the engine and effects while the car is in a tunnel (mixer.setTunnel, circuits.tunnelAt);
 * - arcade: original synthesized cabinet blips, countdown, checkpoint / GOAL / TIME UP fanfares, skill stingers, and
 *   the short engine blips of the main menus (cut from the CC0 engine recordings, development/assets/make-menu-revs.mjs);
 * - music: the eurobeat radio, original songs composed in the project (development/audio-studio/eurobeat/eurobeat.ts) and pre-rendered to
 *   MP3 by `npm run music` (dist/assets/audio/music/); nothing is synthesized while the game runs;
 * - menu music (R347): the menus' own song (the generator's select style), streamed by a radio of its own on the music
 *   bus from the title to the setup, cut when a race loads and let go during races (src/audio/menuMusic.ts).
 * The AudioContext is created only by start() (a user gesture).
 */
import { engineSoundOf, type GameEvent, type GameState } from './game';
import { createAmbientZones } from './audio/zones';
import { CIRCUIT, tunnelAt } from './circuits';
import { createAudioLibrary, GENERATED_ENGINE_INDEX, type AudioLibrary, type RevWindow } from './audio/assets';
import { createArcadeSounds, ARCADE_SAMPLE_IDS, GO_VOICE, type ArcadeSounds, type BattleCue, type ResultCue, type UiCue } from './audio/arcade';
import { createNoise, playFm, playNoise, playTone, setSmooth, VoicePool, type SynthKit } from './audio/core';
import { createContinueMusic, type ContinueMusic } from './audio/continueMusic';
import { createEngineSound, generatedEngineAsset, type EngineSound } from './audio/engine';
import { createMenuMusic, type MenuMusic, type MenuMusicDebug } from './audio/menuMusic';
import { createMixer, DEFAULT_VOLUMES, type Mixer, type Volumes } from './audio/mixer';
import { createEurobeatRadio, type EurobeatRadio, type MusicTrackInfo } from './audio/music';
import { createSfx, SFX_IDS, type PassingCar, type SfxInput, type SfxPlayer } from './audio/sfx';
import type { AnimeSting } from './battle/mood';
import type { SeaAnimal, WildlifeSplash } from './world/taxiWildlife';

export type { UiCue, ResultCue, BattleCue } from './audio/arcade';
export type { Volumes } from './audio/mixer';
export type { MusicTrackInfo } from './audio/music';

export interface AudioInput { throttle: number; brake: number }

/**
 * The OUTRUN rival as heard (R207): its own engine, placed by where it is. `distance` is along the road
 * (positive ahead), `across` sideways in the view (positive to the right, m), `closing` the speed it comes at the
 * player (m/s, negative when pulling away).
 */
export interface RivalSound { state: GameState; throttle: number; distance: number; across: number; closing: number }

/** Rival engine mix: level by distance, pan, the air's lowpass, and a small Doppler on the revs. */
export const RIVAL_MIX = { gain: 0.9, near: 10, power: 1.3, aheadBoost: 1.15, silentBeyond: 350, panWidth: 4, maxPan: 0.8, lowpassMin: 900, lowpassNear: 16000, lowpassFalloff: 25, sound: 343, dopplerMin: 0.94, dopplerMax: 1.06 } as const;

/** Level, pan, lowpass and Doppler rate for the rival's engine (pure, for tests). */
export function rivalMix(distance: number, across: number, closing: number): { gain: number; pan: number; lowpass: number; doppler: number } {
  const d = Math.hypot(distance, across);
  const gain = d > RIVAL_MIX.silentBeyond ? 0 : RIVAL_MIX.gain / (1 + (d / RIVAL_MIX.near) ** RIVAL_MIX.power) * (distance > 0 ? RIVAL_MIX.aheadBoost : 1);
  const pan = Math.max(-RIVAL_MIX.maxPan, Math.min(RIVAL_MIX.maxPan, across / (Math.abs(across) + RIVAL_MIX.panWidth)));
  const lowpass = Math.max(RIVAL_MIX.lowpassMin, RIVAL_MIX.lowpassNear / (1 + d / RIVAL_MIX.lowpassFalloff));
  const doppler = Math.max(RIVAL_MIX.dopplerMin, Math.min(RIVAL_MIX.dopplerMax, RIVAL_MIX.sound / (RIVAL_MIX.sound - closing)));
  return { gain, pan, lowpass, doppler };
}

export interface RaceAudio {
  readonly enabled: boolean;
  readonly musicEnabled: boolean;
  readonly volumes: Volumes;
  start(): Promise<void>;
  setEnabled(enabled: boolean): void;
  setMusicEnabled(enabled: boolean): void;
  /** A race starts: the music moves on to the next song (from its intro). */
  newRace(): void;
  /** R347: every frame, true while the menus' song should play. */
  updateMenuMusic(playing: boolean): void;
  /** Fade the menu music as the race loads. */
  cutMenuMusic(): void;
  /** Called when a song starts from its beginning ("now playing"). */
  onMusicTrack(listener: (track: MusicTrackInfo) => void): void;
  setVolumes(volumes: Partial<Volumes>): void;
  setCameraMode(mode: string): void;
  /** Crash slow motion (R199) 0..1: the mix goes muffled. */
  setSlowMotion(amount: number): void;
  /** `traffic`: the cars around the player, for the Doppler pass-bys; `rival`: the duel rival's engine (R207). */
  update(state: GameState, active: boolean, dt: number, input?: AudioInput, traffic?: readonly PassingCar[], rival?: RivalSound | null): void;
  /** OUTRUN: build the rival's engine and decode its car's recordings (null: drop it). */
  prepareRival(carId: string | null): Promise<void>;
  /** OUTRUN cues (relay click, arrival screech, license card, VS impact, win/lose, low SP, lead). */
  playBattle(cue: BattleCue): void;
  prepareTaxiCall(id: string): Promise<void>;
  playTaxiCall(offset?: number): void;
  stopTaxiCall(): void;
  /** The rival's anime sting (R226). */
  playAnime(sting: AnimeSting): void;
  playEvent(event: GameEvent): void;
  playUi(cue: UiCue): void;
  playWildlifeSplash(splash: WildlifeSplash, side: number, kind: SeaAnimal): void;
  playCoverStar(index: number): void;
  /** Car select: a short throttle blip of the chosen car (real CC0 recording: idle, rev up, fall, rev again). */
  playRev(carId: string): void;
  /** Loading screen: decode this car's engine recordings now (resolves at once without audio). */
  prepareCar(carId: string): Promise<void>;
  /** GOAL / NEW RECORD / TIME UP fanfare (and a quiet CC0 jingle after it). */
  playResult(cue: ResultCue, rank?: string): void;
  /**
   * CONTINUE? (R337): `count` starts the second of tension music of a number (9…1, 0 the last beat); `hit` the loss
   * banner, `gameover` the end sting, `resume` the CONTINUE stab, `stop` silence.
   */
  continueCount(count: number): void;
  playContinue(cue: 'hit' | 'gameover' | 'resume' | 'stop'): void;
  /** Drift skill chain cues (see src/ui/driftHud.ts). */
  playSkill(level: number): void;
  playStyleRank(rank: number): void;
  playChainBanked(points: number): void;
  playChainLost(): void;
  /** The DRAFTING counter (R292): a run starts (`in`) or banks its points (`bank`). */
  playDraft(kind: 'in' | 'bank', points?: number): void;
  /** Diagnostics: context state, output RMS, active voices and decoded samples. */
  debug(): { state: string; level: number; voices: number; loaded: number; failed: number; bytes: number; tunnel: number; music: ReturnType<EurobeatRadio['debug']>; menu: MenuMusicDebug; continue: ReturnType<ContinueMusic['debug']> } | null;
  dispose(): void;
}

/** The rival's engine and its chain: engine → lowpass → level → pan → the engine bus. */
interface RivalVoice { engine: EngineSound; filter: BiquadFilterNode; gain: GainNode; panner: StereoPannerNode; carId: string }

interface Graph {
  context: AudioContext;
  kit: SynthKit;
  library: AudioLibrary;
  raceSamples: Promise<void>;
  mixer: Mixer;
  zones: ReturnType<typeof createAmbientZones>;
  engine: EngineSound;
  sfx: SfxPlayer;
  arcade: ArcadeSounds;
  continueMusic: ContinueMusic;
  music: EurobeatRadio;
  menuMusic: MenuMusic;
  wildlifePan: Record<WildlifeSplash, StereoPannerNode>;
}

const NO_INPUT: AudioInput = { throttle: 0, brake: 0 };

/** Rev windows in the fallback recordings. */
const REV_CLIPS: Record<string, RevWindow & { id: string }> = {
  'flat4-air': { id: 'engine-acceleration-1', start: 0.15, end: 1.8, gain: 0.9 },
  flat4: { id: 'engine-acceleration-1', start: 0.65, end: 2.75, gain: 1.05 },
  i4: { id: 'engine-acceleration-1', start: 0.35, end: 2.3, gain: 1 },
  i4t: { id: 'engine-import-dyno-turbo', start: 0.55, end: 2.8, gain: 1.05 },
  i6t: { id: 'engine-import-dyno-turbo', start: 0.8, end: 3.1, gain: 1.1 },
  f40: { id: 'engine-amg-s63-v8-revs', start: 0.45, end: 2.95, gain: 1.15 },
  '458': { id: 'engine-ferrari-360-spider', start: 0.8, end: 3.15, gain: 1.15 },
  aventador: { id: 'engine-lambo-rev', start: 1.05, end: 3.6, gain: 1.1 },
  v10: { id: 'engine-lambo-rev', start: 0.9, end: 3.4, gain: 1.12 },
};

export function createRaceAudio(initialVolumes: Volumes = DEFAULT_VOLUMES): RaceAudio {
  let graph: Graph | undefined;
  let enabled = false;
  let musicEnabled = false;
  let musicListener: ((track: MusicTrackInfo) => void) | undefined;
  let disposed = false;
  let lastActive = false;
  let lastEventTime = -10;
  let lastEventType = '';
  let volumes = { ...initialVolumes };
  let cameraMode = 'outrun';
  let currentGear = 1;
  const sfxInput: SfxInput = { throttle: 0, brake: 0, traffic: undefined };
  let callVoice: AudioBufferSourceNode | null = null;
  let callBuffer: AudioBuffer | null = null;
  let callId = '';
  let revVoice: AudioBufferSourceNode | null = null;
  let revToken = 0;
  function stopTaxiCall() {
    callVoice?.stop();
    callVoice = null;
  }

  function stopCarRev(): void {
    revToken++;
    revVoice?.stop();
    revVoice = null;
  }

  async function playCarRev(g: Graph, carId: string, token: number): Promise<void> {
    const current = () => token === revToken && enabled && running();
    await g.library.ready;
    if (!current()) return;
    const fallback = REV_CLIPS[engineSoundOf(carId)] ?? REV_CLIPS.f40;
    const generated = generatedEngineAsset(g.library, carId);
    const claim = {};
    const release = () => {
      if (!generated?.rev) return;
      g.library.claim(claim, []);
      g.library.release([generated.id]);
    };
    let clip: RevWindow = fallback;
    let buffer: AudioBuffer | null = null;
    if (generated?.rev) {
      g.library.claim(claim, [generated.id]);
      buffer = await g.library.load(generated.id);
      if (buffer && buffer.duration > generated.rev.start) clip = generated.rev;
      else buffer = null;
    }
    if (!buffer && current()) buffer = await g.library.load(fallback.id);
    if (!buffer || !current()) { release(); return; }

    const { context } = g;
    const length = Math.min(clip.end, buffer.duration) - clip.start;
    if (length <= 0) { release(); return; }
    const source = context.createBufferSource();
    const gain = context.createGain();
    const now = context.currentTime;
    source.buffer = buffer;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(clip.gain, now + Math.min(0.04, length / 2));
    gain.gain.setValueAtTime(clip.gain, now + Math.max(length / 2, length - 0.45));
    gain.gain.linearRampToValueAtTime(0, now + length);
    source.connect(gain).connect(g.mixer.buses.sfx);
    source.onended = () => {
      if (revVoice === source) revVoice = null;
      source.disconnect();
      gain.disconnect();
      release();
    };
    revVoice = source;
    source.start(now, clip.start, length);
  }

  let rivalVoice: RivalVoice | null = null;
  let rivalWanted: string | null = null;

  function ensureRivalVoice(g: Graph, carId: string): Promise<void> {
    if (!rivalVoice) {
      const { context } = g;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = RIVAL_MIX.lowpassMin;
      const gain = context.createGain();
      gain.gain.value = 0;
      const panner = context.createStereoPanner();
      filter.connect(gain).connect(panner).connect(g.mixer.engineEq.low);
      rivalVoice = { engine: createEngineSound(g.kit, g.library, filter), filter, gain, panner, carId: '' };
    }
    rivalVoice.carId = carId;
    return rivalVoice.engine.setCar(carId);
  }

  function dropRivalVoice(): void {
    if (!rivalVoice) return;
    rivalVoice.engine.silence();
    rivalVoice.engine.dispose();
    rivalVoice.filter.disconnect();
    rivalVoice.gain.disconnect();
    rivalVoice.panner.disconnect();
    rivalVoice = null;
  }

  function silenceRival(): void {
    if (!rivalVoice || !graph) return;
    rivalVoice.engine.silence();
    setSmooth(rivalVoice.gain.gain, 0, graph.context, 0.05);
  }

  function build(context: AudioContext): Graph {
    const kit: SynthKit = { context, pool: new VoicePool(56), noise: createNoise(context) };
    const library = createAudioLibrary(context, undefined, GENERATED_ENGINE_INDEX);
    const mixer = createMixer(context, volumes);
    mixer.setCameraMode(cameraMode);
    const engine = createEngineSound(kit, library, mixer.engineEq.low);
    const sfx = createSfx(kit, library, mixer.buses.sfx);
    const wildlifePan = { breach: context.createStereoPanner(), landing: context.createStereoPanner(), roar: context.createStereoPanner() };
    Object.values(wildlifePan).forEach(pan => pan.connect(mixer.buses.sfx));
    const arcade = createArcadeSounds(kit, library, mixer.buses.ui, mixer.jingles, (amount, seconds) => mixer.duck(amount, seconds));
    const continueMusic = createContinueMusic(kit, mixer.jingles, (amount, seconds) => mixer.duck(amount, seconds));
    const music = createEurobeatRadio(context, mixer.buses.music);
    if (musicListener) music.onTrack(musicListener);
    const menuMusic = createMenuMusic(context, mixer.buses.music);
    // Keep the UI and fallback rev clips ready. Generated takes are decoded on demand by the preview and race voices.
    const revIds = [...new Set(Object.values(REV_CLIPS).map(clip => clip.id))];
    library.pin(revIds);
    void library.preload([...ARCADE_SAMPLE_IDS, ...revIds]);
    const raceSamples = library.preload([...SFX_IDS, GO_VOICE.id]);
    return { context, kit, library, raceSamples, zones: createAmbientZones(context, mixer.buses.sfx), mixer, engine, sfx, arcade, continueMusic, music, menuMusic, wildlifePan };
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
    graph.zones.stop();
    graph.engine.silence();
    graph.sfx.silence();
    silenceRival();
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
      if (!value) { stopCarRev(); silenceDriving(); }
    },
    setMusicEnabled(value) { musicEnabled = value; },
    newRace() { graph?.music.newRace(); },
    updateMenuMusic(playing) { if (running()) graph!.menuMusic.update(playing && enabled); },
    cutMenuMusic() { graph?.menuMusic.cut(); },
    onMusicTrack(listener) { musicListener = listener; graph?.music.onTrack(listener); },
    setVolumes(next) { volumes = { ...volumes, ...next }; graph?.mixer.setVolumes(next); },
    setCameraMode(mode) { cameraMode = mode; graph?.mixer.setCameraMode(mode); },
    setSlowMotion(amount) { graph?.mixer.setSlowMotion(amount); },

    update(state, active, dt, input = NO_INPUT, traffic, rival) {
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
      g.zones.update(CIRCUIT.id, state.distance);
      g.engine.setCar(state.car.id);
      g.engine.update(state, input, dt);
      sfxInput.throttle = input.throttle;
      sfxInput.brake = input.brake;
      sfxInput.traffic = traffic;
      g.sfx.update(state, sfxInput, dt);
      g.mixer.setTunnel(tunnelAt(state.distance));
      g.music.update(musicEnabled);
      if (rival && rivalWanted) {
        if (!rivalVoice || rivalVoice.carId !== rival.state.car.id) void ensureRivalVoice(g, rival.state.car.id);
        const mix = rivalMix(rival.distance, rival.across, rival.closing);
        const voice = rivalVoice!;
        if (mix.gain <= 0.001) silenceRival();
        else {
          // The revs are heard Doppler-shifted (a copy of the state with the rpm scaled).
          voice.engine.update({ ...rival.state, rpm: rival.state.rpm * mix.doppler }, { throttle: rival.throttle }, dt);
          setSmooth(voice.gain.gain, mix.gain, g.context, 0.06);
          setSmooth(voice.panner.pan, mix.pan, g.context, 0.06);
          setSmooth(voice.filter.frequency, mix.lowpass, g.context, 0.08);
        }
      } else if (rivalVoice) silenceRival();
    },
    prepareRival(carId) {
      rivalWanted = carId;
      if (!carId) { dropRivalVoice(); return Promise.resolve(); }
      if (!graph || disposed) return Promise.resolve();
      return ensureRivalVoice(graph, carId);
    },
    playBattle(cue) { if (enabled && running()) graph!.arcade.battle(cue); },
    playAnime(sting) { if (enabled && running()) graph!.arcade.anime(sting); },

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
    playWildlifeSplash(splash, side, kind) {
      if (!enabled || !running()) return;
      const { wildlifePan, context, kit } = graph!;
      const output = wildlifePan[splash];
      const time = context.currentTime;
      const mass = kind === 'shark' ? 0.7 : kind === 'orca' ? 0.93 : 1.14;
      output.pan.setValueAtTime(side * 0.75, time);
      output.pan.linearRampToValueAtTime(side * 0.58, time + 1.4);
      if (splash === 'roar') {
        playFm(kit, output, { frequency: 66, start: time, duration: 1.19, volume: .15, ratio: 1.41, index: 3.8, attack: .16, scoop: -6 });
        playFm(kit, output, { frequency: 59, start: time + .14, duration: .91, volume: .075, ratio: 2.06, attack: .22, scoop: 3 });
        playNoise(kit, output, time + .13, 1.21, .33, 560, 'bandpass', 230, 1.5);
        playNoise(kit, output, time + .25, .86, .17, 1550, 'bandpass', 490, 2.1);
      } else if (splash === 'breach') {
        playNoise(kit, output, time, .48 * mass, .35 * mass, 450 / mass, 'lowpass', 1800);
        playNoise(kit, output, time + .036, .76, .23 * mass, 4100, 'bandpass', 1600, .66);
        playNoise(kit, output, time + .15, .87, .14 * mass, 1600, 'bandpass', 490, .55);
      } else {
        playNoise(kit, output, time, .55 * mass, .58 * mass, 760 / mass, 'lowpass', 135);
        playNoise(kit, output, time + .02, .94 * mass, .46 * mass, 3600, 'bandpass', 1100, .57);
        playNoise(kit, output, time + .17, 1.14, .28 * mass, 1400, 'bandpass', 240, .7);
        playNoise(kit, output, time + .36, .87, .15 * mass, 2050, 'bandpass', 740, .81);
      }
    },
    playCoverStar(index) {
      if (!enabled || !running()) return;
      const { context, kit, mixer } = graph!;
      const time = context.currentTime;
      playNoise(kit, mixer.buses.ui, time, .048, .19, 1900, 'bandpass', 650, 1.1);
      playTone(kit, mixer.buses.ui, 660 + index * 90, time + .012, .13, .15, 'triangle');
    },
    async prepareTaxiCall(id) {
      stopTaxiCall();
      callId = id;
      callBuffer = null;
      if (!graph) return;
      const response = await fetch(`./assets/audio/taxi/${id}.wav`);
      if (!response.ok) throw new Error(`Passenger recording ${id}: ${response.status}`);
      const buffer = await graph.context.decodeAudioData(await response.arrayBuffer());
      if (id === callId && !disposed) callBuffer = buffer;
    },
    playTaxiCall(offset = 0) {
      if (!enabled || !running() || !callBuffer || offset >= callBuffer.duration) return;
      stopTaxiCall();
      const source = graph!.context.createBufferSource();
      const filter = graph!.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1550;
      filter.Q.value = 0.62;
      source.buffer = callBuffer;
      source.connect(filter).connect(graph!.mixer.buses.ui);
      source.onended = () => { source.disconnect(); filter.disconnect(); if (callVoice === source) callVoice = null; };
      callVoice = source;
      source.start(0, Math.max(0, offset));
    },
    stopTaxiCall,
    prepareCar(carId) {
      if (!graph || disposed) return Promise.resolve();
      return Promise.all([graph.engine.setCar(carId), graph.raceSamples]).then(() => undefined);
    },
    playRev(carId) {
      if (!enabled || !running()) return;
      const g = graph!;
      g.arcade.stopRev();
      stopCarRev();
      void playCarRev(g, carId, revToken);
    },
    playResult(cue, rank) { if (enabled && running()) graph!.arcade.result(cue, rank); },
    continueCount(count) { if (enabled && running()) graph!.continueMusic.count(count); },
    playContinue(cue) {
      if (!graph) return;
      if (cue === 'stop' || !enabled || !running()) { graph.continueMusic.stop(); return; }
      if (cue === 'hit') graph.continueMusic.hit();
      else if (cue === 'gameover') graph.continueMusic.gameOver();
      else graph.continueMusic.resume();
    },
    playSkill(level) { if (enabled && running()) graph!.arcade.skill(level); },
    playStyleRank(rank) { if (enabled && running()) graph!.arcade.styleRank(rank); },
    playChainBanked(points) { if (enabled && running()) graph!.arcade.chainBanked(points); },
    playChainLost() { if (enabled && running()) graph!.arcade.chainLost(); },
    playDraft(kind, points) { if (enabled && running()) graph!.arcade.draft(kind, points); },
    debug() {
      if (!graph) return null;
      return { state: graph.context.state, level: graph.mixer.level(), buses: graph.mixer.busLevels(), voices: graph.kit.pool.voices.size, ...graph.library.stats(), tunnel: graph.mixer.tunnel, music: graph.music.debug(), menu: graph.menuMusic.debug(), continue: graph.continueMusic.debug() };
    },

    dispose() {
      stopTaxiCall();
      stopCarRev();
      callBuffer = null;
      disposed = true;
      if (!graph) return;
      graph.kit.pool.stopAll();
      graph.continueMusic.stop();
      graph.engine.dispose();
      dropRivalVoice();
      graph.music.dispose();
      graph.menuMusic.dispose();
      graph.sfx.dispose();
      graph.zones.dispose();
      graph.mixer.dispose();
      void graph.context.close().catch(() => undefined);
      graph = undefined;
    },
  };
}
