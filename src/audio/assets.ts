/**
 * Audio asset index (dist/assets/audio/audio-index.json, produced by development/assets/prepare-assets.mjs).
 * Files are already loudness-normalized (gainDb records the correction that was applied, ~-18 LUFS).
 * Buffers decode lazily and are cached; a missing file resolves to null and the caller falls back to synthesis.
 */
export interface EngineSegment { start: number; end: number; rpmStart: number; rpmEnd: number; load: 'on' | 'off'; label: string }

export interface RpmMap {
  cylinders: number | null;
  idleRpm: number;
  redlineRpm: number;
  rpmRange: [number, number];
  curveHz: number;
  curve: number[];
  segments: EngineSegment[];
}

export interface AudioAsset {
  id: string;
  file: string;
  role: string;
  loop: boolean;
  duration: number;
  gainDb: number;
  license: string;
  credit?: string;
  cues?: number[];
  rpmMap?: RpmMap;
}

export interface AudioIndex { baseUrl: string; files: AudioAsset[] }

export interface AudioLibrary {
  readonly ready: Promise<void>;
  asset(id: string): AudioAsset | undefined;
  /** Already decoded buffer, or null (starts decoding in the background). */
  peek(id: string): AudioBuffer | null;
  load(id: string): Promise<AudioBuffer | null>;
  preload(ids: string[]): Promise<void>;
  /** Forget decoded buffers (their memory is freed once nothing plays them); pinned and claimed ids are kept. */
  release(ids: string[]): void;
  /** Never release these (small clips that must play instantly). */
  pin(ids: string[]): void;
  /**
   * The ids a user (an engine voice) plays from, replacing its earlier claim; an empty list drops it. R294: in a duel
   * the rival's engine released every recording but its own, the player's too, while the player's grain bank still
   * played from them; the library then forgot buffers that were still in memory (its byte count fell short) and a
   * later load of one decoded a second copy. A claimed id is never released.
   */
  claim(owner: object, ids: string[]): void;
  /** Decoded buffer count / failed count and the decoded bytes (R294), for diagnostics. */
  stats(): { loaded: number; failed: number; bytes: number };
}

export function createAudioLibrary(context: BaseAudioContext, indexUrl = 'assets/audio/audio-index.json'): AudioLibrary {
  const assets = new Map<string, AudioAsset>();
  const buffers = new Map<string, AudioBuffer | null>();
  const pending = new Map<string, Promise<AudioBuffer | null>>();
  const pinned = new Set<string>();
  const claims = new Map<object, Set<string>>();
  const claimed = (id: string) => { for (const ids of claims.values()) if (ids.has(id)) return true; return false; };
  let baseUrl = 'assets/audio/';

  const ready = (typeof fetch === 'function' ? fetch(indexUrl) : Promise.reject(new Error('no fetch')))
    .then(response => { if (!response.ok) throw new Error(`audio index ${response.status}`); return response.json() as Promise<AudioIndex>; })
    .then(index => {
      baseUrl = index.baseUrl ?? baseUrl;
      for (const file of index.files) assets.set(file.id, file);
    })
    .catch(error => { console.warn('Audio samples unavailable, using synthesis only', error); });

  function load(id: string): Promise<AudioBuffer | null> {
    if (buffers.has(id)) return Promise.resolve(buffers.get(id)!);
    const existing = pending.get(id);
    if (existing) return existing;
    const promise = ready.then(async () => {
      const asset = assets.get(id);
      if (!asset) return null;
      const response = await fetch(baseUrl + asset.file);
      if (!response.ok) throw new Error(`${asset.file} ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    }).catch(error => { console.warn(`Audio asset ${id} failed`, error); return null; })
      .then(buffer => { buffers.set(id, buffer); pending.delete(id); return buffer; });
    pending.set(id, promise);
    return promise;
  }

  return {
    ready,
    asset: id => assets.get(id),
    peek(id) {
      if (buffers.has(id)) return buffers.get(id)!;
      void load(id);
      return null;
    },
    load,
    preload: ids => Promise.all(ids.map(load)).then(() => undefined),
    release(ids) { for (const id of ids) if (!pinned.has(id) && !claimed(id) && buffers.get(id)) buffers.delete(id); },
    pin(ids) { for (const id of ids) pinned.add(id); },
    claim(owner, ids) { if (ids.length) claims.set(owner, new Set(ids)); else claims.delete(owner); },
    stats() {
      let loaded = 0;
      let failed = 0;
      let bytes = 0;
      for (const buffer of buffers.values()) {
        if (buffer) { loaded += 1; bytes += buffer.length * buffer.numberOfChannels * 4; } else failed += 1;
      }
      return { loaded, failed, bytes };
    },
  };
}
