// R294: the radio's songs in short pieces, for streaming. A decoded three-minute song is about 70 MB in the
// browser (32-bit float, stereo, at the audio device's 48 kHz), and the radio held the playing song whole plus the
// next one for its last 45 s: 70 to 140 MB, the largest thing the page kept. Racing games of the PS2 era (Burnout 3's
// Crash FM, Need for Speed's EA Trax) streamed their music from the disc through a small buffer instead; here the
// radio decodes one piece at a time just ahead of the play head (src/audio/music.ts).
//
// Each song becomes pieces of --length seconds (default 12) that overlap their neighbours by --overlap seconds on
// each side (default 0.5): piece k holds the song from k·length − overlap to (k+1)·length + overlap, cut to the
// sample from the 16-bit WAV master (source-assets/audio/music/<id>.wav) and encoded like the whole song (LAME,
// 192 kbps, with the gapless header, so each piece decodes to its exact length). The radio crossfades two pieces
// over a short window in the middle of their overlap: both hold the same music there, so the fade cannot be heard,
// and the edges of each piece (where an MP3 encoder and a resampler misbehave) fall outside it.
//
// Writes dist/assets/audio/music/chunks/<id>-NN.mp3 and adds `chunks` to each song of eurobeat.json. The whole MP3s
// stay (the manifest's `file`, the previews and the music documentation use them). --verify decodes every piece
// with ffmpeg and checks its length, then rebuilds each song from its pieces as the radio does and compares it with
// the WAV master and with the whole MP3 (signal-to-noise ratio, and the largest step at the piece boundaries
// against the largest anywhere else).
//
// usage: node development/audio-studio/eurobeat/chunk-music.mjs [--length=12] [--overlap=0.5] [--fade=0.1] [--only=id,id] [--verify] [--out=<dir>]
// render-music.mjs runs it after rendering the game's songs. Needs ffmpeg on PATH.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BITRATE = '192k';

/** The pieces of a song of `samples` samples: [start, end) of each, in samples. */
export function chunkPlan(samples, sampleRate, length = 12, overlap = 0.5) {
  const step = Math.round(length * sampleRate);
  const pad = Math.round(overlap * sampleRate);
  const count = Math.max(1, Math.ceil(samples / step));
  return Array.from({ length: count }, (_, k) => ({ k, start: Math.max(0, k * step - pad), end: Math.min(samples, (k + 1) * step + pad) }));
}

const pieceName = (id, k) => `chunks/${id}-${String(k).padStart(2, '0')}.mp3`;

/** Cuts and encodes the pieces of one song; returns the manifest entry. */
export function chunkSong({ id, wavPath, outDir, samples, sampleRate, length = 12, overlap = 0.5, fade = 0.1 }) {
  mkdirSync(join(outDir, 'chunks'), { recursive: true });
  for (const file of readdirSync(join(outDir, 'chunks'))) if (file.startsWith(`${id}-`)) rmSync(join(outDir, 'chunks', file));
  const plan = chunkPlan(samples, sampleRate, length, overlap);
  let bytes = 0;
  for (const piece of plan) {
    const output = join(outDir, pieceName(id, piece.k));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wavPath, '-af', `atrim=start_sample=${piece.start}:end_sample=${piece.end},asetpts=PTS-STARTPTS`,
      '-c:a', 'libmp3lame', '-b:a', BITRATE, '-ar', String(sampleRate), output]);
    bytes += statSync(output).size;
  }
  return { length, overlap, fade, step: Math.round(length * sampleRate), pad: Math.round(overlap * sampleRate), count: plan.length, pattern: `chunks/${id}-{n}.mp3`, bytes };
}

/** Decodes an audio file with ffmpeg to interleaved stereo float samples at its own rate. */
function decode(file, sampleRate) {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(sampleRate), '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
}

/** Rebuilds a song from its pieces with the radio's crossfade (linear, `fade` s around each boundary). */
function rebuild(pieces, plan, samples, step, fadeSamples) {
  const out = new Float32Array(samples * 2);
  const half = fadeSamples / 2;
  plan.forEach((piece, index) => {
    const data = pieces[index];
    const from = piece.k * step;
    const to = Math.min(samples, (piece.k + 1) * step);
    for (let i = piece.start; i < piece.end; i++) {
      let gain = 1;
      if (piece.k > 0) gain = Math.min(gain, Math.max(0, Math.min(1, (i - (from - half)) / fadeSamples)));
      if (index < plan.length - 1) gain = Math.min(gain, Math.max(0, Math.min(1, ((to + half) - i) / fadeSamples)));
      if (gain <= 0) continue;
      const local = i - piece.start;
      out[i * 2] += gain * data[local * 2];
      out[i * 2 + 1] += gain * data[local * 2 + 1];
    }
  });
  return out;
}

const snr = (reference, test) => {
  let signal = 0; let noise = 0;
  const n = Math.min(reference.length, test.length);
  for (let i = 0; i < n; i++) { signal += reference[i] ** 2; noise += (reference[i] - test[i]) ** 2; }
  return 10 * Math.log10(signal / Math.max(noise, 1e-20));
};

/** The signal-to-noise ratio only within `window` samples of the boundaries (stereo interleaved). */
const snrNear = (reference, test, boundaries, window) => {
  let signal = 0; let noise = 0;
  for (const boundary of boundaries) {
    for (let i = Math.max(0, boundary - window) * 2; i < Math.min(reference.length / 2, boundary + window) * 2; i++) { signal += reference[i] ** 2; noise += (reference[i] - test[i]) ** 2; }
  }
  return 10 * Math.log10(signal / Math.max(noise, 1e-20));
};

/** The largest sample-to-sample step of the difference signal near the boundaries and elsewhere. */
function steps(reference, test, boundaries, window) {
  let near = 0; let far = 0;
  const n = Math.min(reference.length, test.length) / 2;
  const isNear = new Uint8Array(n);
  for (const boundary of boundaries) for (let i = Math.max(0, boundary - window); i < Math.min(n, boundary + window); i++) isNear[i] = 1;
  let previous = [0, 0];
  for (let i = 0; i < n; i++) {
    const d = [test[i * 2] - reference[i * 2], test[i * 2 + 1] - reference[i * 2 + 1]];
    const jump = Math.max(Math.abs(d[0] - previous[0]), Math.abs(d[1] - previous[1]));
    previous = d;
    if (isNear[i]) near = Math.max(near, jump); else far = Math.max(far, jump);
  }
  return { near, far };
}

export function verifySong({ id, wavPath, mp3Path, outDir, samples, sampleRate, chunks }) {
  const plan = chunkPlan(samples, sampleRate, chunks.length, chunks.overlap);
  const pieces = plan.map(piece => decode(join(outDir, pieceName(id, piece.k)), sampleRate));
  const lengths = pieces.map((data, index) => data.length / 2 - (plan[index].end - plan[index].start));
  const master = decode(wavPath, sampleRate);
  const whole = decode(mp3Path, sampleRate);
  const rebuilt = rebuild(pieces, plan, samples, chunks.step, Math.round(chunks.fade * sampleRate));
  const boundaries = plan.slice(1).map(piece => piece.k * chunks.step);
  const window = Math.round(chunks.fade * sampleRate);
  return {
    id, pieces: plan.length,
    lengthErrors: lengths.filter(error => error !== 0).length, worstLengthError: Math.max(...lengths.map(Math.abs)),
    snrWhole: +snr(master, whole).toFixed(1), snrPieces: +snr(master, rebuilt).toFixed(1), snrPiecesVsWhole: +snr(whole, rebuilt).toFixed(1),
    snrWholeAtBoundaries: +snrNear(master, whole, boundaries, window).toFixed(1), snrPiecesAtBoundaries: +snrNear(master, rebuilt, boundaries, window).toFixed(1),
    stepsVsMaster: steps(master, rebuilt, boundaries, window), stepsWholeVsMaster: steps(master, whole, boundaries, window),
  };
}

// ------------------------------------------------------------------ command line

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const option = name => args.find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
  const length = Number(option('length') ?? 12);
  const overlap = Number(option('overlap') ?? 0.5);
  const fade = Number(option('fade') ?? 0.1);
  const only = option('only')?.split(',').filter(Boolean);
  const outDir = resolve(option('out') ?? join(root, 'dist/assets/audio/music'));
  const masters = join(root, 'source-assets/audio/music');
  const manifestPath = join(outDir, 'eurobeat.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const track of manifest.tracks) {
    if (only && !only.includes(track.id)) continue;
    const wavPath = join(masters, `${track.id}.wav`);
    if (!existsSync(wavPath)) { console.warn(`${track.id}: no master at ${wavPath}, skipped`); continue; }
    const sampleRate = track.sampleRate ?? 44100;
    const samples = track.samples ?? Math.round(track.duration * sampleRate);
    track.chunks = chunkSong({ id: track.id, wavPath, outDir, samples, sampleRate, length, overlap, fade });
    console.log(`${track.id}: ${track.chunks.count} pieces of ${length} s (+${overlap} s each side), ${(track.chunks.bytes / 1048576).toFixed(1)} MB`);
    if (args.includes('--verify')) {
      const report = verifySong({ id: track.id, wavPath, mp3Path: join(outDir, track.file), outDir, samples, sampleRate, chunks: track.chunks });
      console.log(`  verify: ${report.lengthErrors} pieces off in length (worst ${report.worstLengthError} samples); SNR vs master: whole MP3 ${report.snrWhole} dB, pieces ${report.snrPieces} dB; at the boundaries (±${fade} s): whole MP3 ${report.snrWholeAtBoundaries} dB, pieces ${report.snrPiecesAtBoundaries} dB; pieces vs whole MP3 ${report.snrPiecesVsWhole} dB; largest step of the error at the boundaries ${report.stepsVsMaster.near.toFixed(4)} vs ${report.stepsVsMaster.far.toFixed(4)} elsewhere (whole MP3: ${report.stepsWholeVsMaster.near.toFixed(4)} / ${report.stepsWholeVsMaster.far.toFixed(4)})`);
    }
  }
  if (!manifest.notes?.some(note => note.includes('chunks'))) {
    manifest.notes = [...(manifest.notes ?? []), 'chunks (R294): the same song in pieces of `length` s overlapping `overlap` s each side (piece k = samples k·step − pad to (k+1)·step + pad); the radio streams them, crossfading `fade` s around each boundary.'];
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`wrote ${manifestPath}`);
}
