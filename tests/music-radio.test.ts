import test from 'node:test';
import assert from 'node:assert/strict';
import { createEurobeatRadio, type MusicManifestTrack } from '../src/audio/music';

// The radio's play order (R169, R288): each song from its intro, then loops from the riff `passes` times in all
// (2 by default, the four short songs; 1 for the generated full-length ones), then the next song from its intro.

async function playOrder(tracks: MusicManifestTrack[], seconds: number, fetches: [string, number][] = []): Promise<string[]> {
  const starts: string[] = [];
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const context = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect() {}, disconnect() {} }),
    createBufferSource() {
      const source = {
        buffer: null as null | { duration: number; file: string },
        onended: null as null | (() => void),
        connect() {}, disconnect() {}, stop() {},
        start(_at: number, offset: number) { starts.push(`${source.buffer!.file}@${offset}`); },
      };
      return source;
    },
    decodeAudioData(bytes: ArrayBuffer) {
      const file = new TextDecoder().decode(bytes);
      return Promise.resolve({ duration: tracks.find(track => track.file === file)!.duration, file });
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => (fetches.push([String(url).split('/').pop()!, context.currentTime]), {
    ok: true,
    json: async () => ({ tracks }),
    arrayBuffer: async () => new TextEncoder().encode(String(url).split('/').pop()).buffer,
  })) as unknown as typeof fetch;
  try {
    const radio = createEurobeatRadio(context as unknown as AudioContext, {} as AudioNode, 'manifest.json');
    const settle = () => new Promise(resolve => setImmediate(resolve));
    await settle();
    for (let t = 0; t <= seconds; t += 0.25) {
      context.currentTime = t;
      radio.update(true);
      await settle();
    }
    radio.dispose();
  } finally {
    globalThis.fetch = realFetch;
  }
  return starts;
}

const track = (id: string, extra: Partial<MusicManifestTrack> = {}): MusicManifestTrack =>
  ({ id, file: `${id}.mp3`, title: id.toUpperCase(), jp: '', bpm: 156, duration: 10, loopStart: 2, ...extra });

test('the four short songs: intro pass, one loop from the riff, then the next song', async () => {
  const order = await playOrder([track('a'), track('b')], 36);
  assert.deepEqual(order.slice(0, 4), ['a.mp3@0', 'a.mp3@2', 'b.mp3@0', 'b.mp3@2']);
});

test('generated full-length songs (passes 1 in the manifest) play once through before the next', async () => {
  const order = await playOrder([track('a', { passes: 1 }), track('b', { passes: 1 }), track('c')], 40);
  assert.deepEqual(order.slice(0, 4), ['a.mp3@0', 'b.mp3@0', 'c.mp3@0', 'c.mp3@2']);
});

test('only the playing song is kept: the next one is fetched in the last 45 s of the current one', async () => {
  const fetches: [string, number][] = [];
  const order = await playOrder([track('a', { passes: 1, duration: 120 }), track('b', { passes: 1, duration: 120 })], 130, fetches);
  assert.deepEqual(order.slice(0, 2), ['a.mp3@0', 'b.mp3@0']);
  const b = fetches.find(([file]) => file === 'b.mp3');
  assert.ok(b && b[1] >= 120 - 45 - 1 && b[1] < 120 - 30, `b fetched at ${b?.[1]} s`);
  // Two passes of a short song (40 s, then 36 s from the riff): 45 s before the end of the second pass.
  const short: [string, number][] = [];
  await playOrder([track('a', { duration: 40, loopStart: 4 }), track('b', { duration: 40, loopStart: 4 })], 80, short);
  const next = short.find(([file]) => file === 'b.mp3')!;
  assert.ok(next[1] >= 76 - 45 - 1 && next[1] < 76 - 30, `b fetched at ${next[1]} s`);
});

// R294: songs in pieces (development/audio-studio/eurobeat/chunk-music.mjs), streamed like the PS2-era racers'
// soundtracks: a few pieces decoded at a time, each handed to the audio clock just before its turn and crossfaded
// with the previous one in the middle of their overlap.

interface Start { file: string; at: number; offset: number }
interface Ramp { file: string; kind: 'in' | 'out'; at: number; to: number }

async function streamRun(tracks: MusicManifestTrack[], seconds: number) {
  const starts: Start[] = [];
  const ramps: Ramp[] = [];
  const fetches: [string, number][] = [];
  let peakPieces = 0;
  let peakBytes = 0;
  const rate = 44100;
  /** Seconds of a piece file: chunks/<id>-NN.mp3 → the samples it holds; a whole file → the song. */
  const lengthOf = (file: string) => {
    const match = /chunks\/(\w+)-(\d+)\.mp3$/.exec(file);
    if (!match) return tracks.find(track => track.file === file)!.duration;
    const track = tracks.find(entry => entry.id === match[1])!;
    const chunks = track.chunks!;
    const piece = Number(match[2]);
    const samples = track.samples!;
    return (Math.min(samples, (piece + 1) * chunks.step + chunks.pad) - Math.max(0, piece * chunks.step - chunks.pad)) / rate;
  };
  const context = {
    currentTime: 0,
    createGain() {
      let file = '';
      let last = 1;
      const gain = {
        value: 1,
        cancelScheduledValues() {}, setTargetAtTime() {},
        setValueAtTime(value: number) { last = value; },
        linearRampToValueAtTime(to: number, at: number) { ramps.push({ file, kind: to > last ? 'in' : 'out', at, to }); last = to; },
      };
      return { gain, connect() {}, disconnect() {}, name(value: string) { file = value; } };
    },
    createBufferSource() {
      const source = {
        buffer: null as null | { duration: number; file: string; length: number; numberOfChannels: number },
        onended: null as null | (() => void),
        connect(node: { name?: (file: string) => void }) { node.name?.(source.buffer!.file); }, disconnect() {}, stop() {},
        start(at: number, offset: number) { starts.push({ file: source.buffer!.file, at, offset }); },
      };
      return source;
    },
    decodeAudioData(bytes: ArrayBuffer) {
      const file = new TextDecoder().decode(bytes);
      const duration = lengthOf(file);
      return Promise.resolve({ duration, file, length: Math.round(duration * 48000), numberOfChannels: 2 });
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => {
    const file = String(url).replace(/^.*music\//, '');
    fetches.push([file, context.currentTime]);
    return { ok: true, json: async () => ({ tracks }), arrayBuffer: async () => new TextEncoder().encode(file).buffer };
  }) as unknown as typeof fetch;
  try {
    const radio = createEurobeatRadio(context as unknown as AudioContext, {} as AudioNode, 'manifest.json');
    const settle = () => new Promise(resolve => setImmediate(resolve));
    await settle();
    for (let t = 0; t <= seconds; t += 0.25) {
      context.currentTime = t;
      radio.update(true);
      await settle();
      const state = radio.debug();
      peakPieces = Math.max(peakPieces, state.pieces);
      peakBytes = Math.max(peakBytes, state.bytes);
    }
    radio.dispose();
  } finally {
    globalThis.fetch = realFetch;
  }
  return { starts, ramps, fetches, peakPieces, peakBytes };
}

/** A song of `duration` s in pieces of 10 s overlapping 0.5 s each side, crossfaded over 0.1 s. */
const piecesTrack = (id: string, duration: number, extra: Partial<MusicManifestTrack> = {}): MusicManifestTrack => {
  const rate = 44100;
  const samples = Math.round(duration * rate);
  const step = 10 * rate;
  return track(id, {
    duration, sampleRate: rate, samples,
    chunks: { length: 10, overlap: 0.5, fade: 0.1, step, pad: 0.5 * rate, count: Math.ceil(samples / step), pattern: `chunks/${id}-{n}.mp3` },
    ...extra,
  });
};

test('a song in pieces: each piece starts just before its crossfade, to the sample, and the fades meet', async () => {
  const run = await streamRun([piecesTrack('a', 35, { passes: 1, loopStart: 4 }), piecesTrack('b', 35, { passes: 1 })], 34);
  const a = run.starts.filter(start => start.file.startsWith('chunks/a-'));
  assert.deepEqual(a.map(start => start.file), ['chunks/a-00.mp3', 'chunks/a-01.mp3', 'chunks/a-02.mp3', 'chunks/a-03.mp3']);
  const t0 = a[0].at;
  assert.equal(a[0].offset, 0);
  for (let k = 1; k < a.length; k++) {
    // Song time k·10 − 0.05 s, which is 0.45 s into the piece (it begins 0.5 s before its boundary).
    assert.ok(Math.abs(a[k].at - (t0 + k * 10 - 0.05)) < 1e-9, `piece ${k} at ${a[k].at}`);
    assert.ok(Math.abs(a[k].offset - 0.45) < 1e-9, `piece ${k} offset ${a[k].offset}`);
    const fadeIn = run.ramps.find(ramp => ramp.file === a[k].file && ramp.kind === 'in')!;
    const fadeOut = run.ramps.find(ramp => ramp.file === a[k - 1].file && ramp.kind === 'out')!;
    // Linear fades over the same 0.1 s: the two gains add up to 1 throughout.
    assert.ok(Math.abs(fadeIn.at - (t0 + k * 10 + 0.05)) < 1e-9 && fadeIn.to === 1);
    assert.ok(Math.abs(fadeOut.at - fadeIn.at) < 1e-9 && fadeOut.to === 0);
  }
  // The last piece ends with the song: no fade out.
  assert.ok(!run.ramps.some(ramp => ramp.file === 'chunks/a-03.mp3' && ramp.kind === 'out'));
});

test('in pieces: the loop goes back to the riff at the end of the pass, to the sample, then the next song from its intro', async () => {
  const run = await streamRun([piecesTrack('a', 32, { loopStart: 13 }), piecesTrack('b', 32, { passes: 1 })], 66);
  const t0 = run.starts[0].at;
  const loop = run.starts.find(start => start.at > t0 + 31.5 && start.file.startsWith('chunks/a-'))!;
  // 13 s is in piece 1 (it begins at 9.5 s): 3.5 s into it, exactly when the song ends.
  assert.equal(loop.file, 'chunks/a-01.mp3');
  assert.ok(Math.abs(loop.offset - 3.5) < 1e-9 && Math.abs(loop.at - (t0 + 32)) < 1e-9, JSON.stringify(loop));
  const b = run.starts.find(start => start.file === 'chunks/b-00.mp3')!;
  assert.ok(Math.abs(b.at - (t0 + 32 + 19)) < 1e-9 && b.offset === 0, JSON.stringify(b));
});

test('in pieces: only a few pieces are decoded at once, and the next song is fetched only near the end', async () => {
  const run = await streamRun([piecesTrack('a', 180, { passes: 1 }), piecesTrack('b', 180, { passes: 1 })], 200);
  // The piece playing, two ahead, and two of what follows near the end of a pass.
  assert.ok(run.peakPieces <= 5, `peak ${run.peakPieces} pieces`);
  // About 11 s of 48 kHz stereo float each: under a third of the 69 MB of the whole song (which the radio held
  // with the next song's 69 MB for its last 45 s).
  const whole = 180 * 48000 * 2 * 4;
  assert.ok(run.peakBytes < whole / 3, `peak ${(run.peakBytes / 1048576).toFixed(1)} MB`);
  const firstB = run.fetches.find(([file]) => file.startsWith('chunks/b-'))!;
  assert.ok(firstB[1] > 180 - 30 && firstB[1] < 180, `b fetched at ${firstB[1]} s`);
  // Every piece of the song played, in order, once.
  const a = run.starts.filter(start => start.file.startsWith('chunks/a-')).map(start => start.file);
  assert.deepEqual(a, Array.from({ length: 18 }, (_, k) => `chunks/a-${String(k).padStart(2, '0')}.mp3`));
});

test('in pieces: a pause resumes at the same point of the same piece', async () => {
  const run = await streamRun([piecesTrack('a', 60, { passes: 1 })], 0);
  assert.ok(run.starts.length <= 1);
  // Pause/resume through the radio itself.
  const starts: Start[] = [];
  const tracks = [piecesTrack('a', 60, { passes: 1 })];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => ({ tracks }), arrayBuffer: async () => new TextEncoder().encode(String(url).replace(/^.*music\//, '')).buffer })) as unknown as typeof fetch;
  const context = {
    currentTime: 0,
    createGain: () => ({ gain: { value: 1, cancelScheduledValues() {}, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} }),
    createBufferSource() {
      const source = { buffer: null as null | { file: string }, onended: null, connect() {}, disconnect() {}, stop() {}, start(at: number, offset: number) { starts.push({ file: source.buffer!.file, at, offset }); } };
      return source;
    },
    decodeAudioData: (bytes: ArrayBuffer) => Promise.resolve({ file: new TextDecoder().decode(bytes), duration: 11, length: 528000, numberOfChannels: 2 }),
  };
  try {
    const radio = createEurobeatRadio(context as unknown as AudioContext, {} as AudioNode, 'manifest.json');
    const settle = () => new Promise(resolve => setImmediate(resolve));
    await settle();
    for (let t = 0; t <= 23; t += 0.25) { context.currentTime = t; radio.update(true); await settle(); }
    const before = radio.debug().position;
    context.currentTime = 23.25; radio.update(false); await settle();
    for (let t = 30; t <= 31; t += 0.25) { context.currentTime = t; radio.update(true); await settle(); }
    const resumed = starts.find(start => start.at >= 30)!;
    // Paused 23.25 s into the song (song time ~23.2): piece 2 (from 19.5 s), ~3.7 s into it.
    assert.equal(resumed.file, 'chunks/a-02.mp3');
    assert.ok(Math.abs(resumed.offset - (before + 0.25 - 19.5)) < 0.3, `${resumed.offset} vs ${before}`);
    radio.dispose();
  } finally {
    globalThis.fetch = realFetch;
  }
});
