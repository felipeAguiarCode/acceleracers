#!/usr/bin/env node
// Builds runtime audio and fonts from source-assets/ as described by
// assets.manifest.json, then regenerates:
//   dist/assets/audio/audio-index.json
//   the generated block at the end of dist/assets/fonts/fonts.css
//   the generated block at the end of dist/assets/CREDITS.txt
//   docs/audio-assets.md
//
//   node development/assets/prepare-assets.mjs [--force] [--only=id,id]
//
// Requirements: ffmpeg/ffprobe on PATH. Font subsetting needs a Python with
// fontTools + brotli; set ROSSO_FONT_PYTHON to its interpreter (e.g. a venv's
// python.exe). Without it, existing subset fonts are kept and a warning is shown.
//
// Outputs are cached by (source sha256 + processing parameters) in
// source-assets/<audio|fonts>/.prepare-cache.json, so re-runs only redo what changed.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MANIFEST = join(ROOT, 'assets.manifest.json');
const DIST = join(ROOT, 'dist', 'assets');
const AUDIO_DIR = join(DIST, 'audio');
const SR = 44100;
const PIPELINE_VERSION = 5;
const KIND_DIR = { audio: 'audio', font: 'fonts' };

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const byId = new Map(manifest.map((e) => [e.id, e]));
const rel = (p) => relative(ROOT, p).split(sep).join('/');
const abs = (p) => join(ROOT, ...p.split('/'));
const sha = (s) => createHash('sha256').update(s).digest('hex');
const round = (v, d = 3) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
const TMP = mkdtempSync(join(tmpdir(), 'rosso-prepare-'));
process.on('exit', () => rmSync(TMP, { recursive: true, force: true }));

// ------------------------------------------------------------------ tools
function run(cmd, argv, { encoding = 'utf8', maxBuffer = 1 << 30 } = {}) {
  const r = spawnSync(cmd, argv, { encoding, maxBuffer, windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    const err = (r.stderr || '').toString().split('\n').slice(-15).join('\n');
    throw new Error(`${cmd} failed (${r.status}):\n${err}`);
  }
  return r;
}
const ffmpeg = (argv) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...argv]);

function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=codec_name,sample_rate,channels,duration_ts',
    '-of', 'json', file]);
  const j = JSON.parse(r.stdout);
  const s = j.streams?.[0] || {};
  return {
    duration: Number(j.format?.duration || 0), channels: Number(s.channels || 0), sampleRate: Number(s.sample_rate || 0),
    codec: s.codec_name, bitRate: Number(j.format?.bit_rate || 0),
  };
}

function decodePcm(file, sampleRate) {
  const r = run('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-ac', '1', '-ar', String(sampleRate), '-f', 'f32le', 'pipe:1'],
    { encoding: 'buffer' });
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

// loudnorm pass 1 on an already-rendered file; returns the measured stats.
function measure(file) {
  const r = run('ffmpeg', ['-hide_banner', '-nostdin', '-i', file, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const m = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/g);
  if (!m) throw new Error(`loudnorm produced no stats for ${file}`);
  const j = JSON.parse(m[m.length - 1]);
  const num = (k) => Number(j[k]);
  return { i: num('input_i'), tp: num('input_tp'), lra: num('input_lra'), thresh: num('input_thresh'), offset: num('target_offset'), raw: j };
}

function samplePeakDb(file) {
  const x = decodePcm(file, SR);
  let pk = 0;
  for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
  return 20 * Math.log10(pk + 1e-12);
}

const downmix = (srcCh, outCh) => {
  if (outCh === 1 && srcCh === 2) return ['pan=mono|c0=0.5*c0+0.5*c1'];
  if (outCh === 1 && srcCh > 2) return ['aformat=channel_layouts=mono'];
  if (outCh === 2 && srcCh === 1) return ['pan=stereo|c0=c0|c1=c0'];
  return [];
};
// swr (soxr is not compiled into every ffmpeg build); longer filter than the default
const RESAMPLE = `aresample=${SR}:resampler=swr:filter_size=64:phase_shift=12:cutoff=0.97`;

// Linear gain that reaches targetI without exceeding the true-peak ceiling.
function linearGain(m, { lufs, tp = -1.5, peak = -3 }, tmpFile) {
  const validI = Number.isFinite(m.i) && m.i > -70;
  if (validI) return { gain: Math.min(lufs - m.i, tp - m.tp), mode: lufs - m.i <= tp - m.tp ? 'lufs' : 'true-peak' };
  const pk = Number.isFinite(m.tp) && m.tp < 90 ? m.tp : samplePeakDb(tmpFile);
  return { gain: peak - pk, mode: 'peak' };
}

// ------------------------------------------------------------------ paths & cache
function sourcePathOf(entry) {
  if (entry.from) {
    const parent = byId.get(entry.from.archive);
    return join(ROOT, 'source-assets', KIND_DIR[parent.kind], parent.id, ...entry.from.member.split('/'));
  }
  const ext = entry.ext || posix.extname(new URL(entry.url).pathname).slice(1).toLowerCase();
  return join(ROOT, 'source-assets', KIND_DIR[entry.kind], `${entry.id}.${ext}`);
}
const caches = {};
function cacheFor(kind) {
  const file = join(ROOT, 'source-assets', KIND_DIR[kind], '.prepare-cache.json');
  if (!caches[kind]) caches[kind] = { file, data: existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {} };
  return caches[kind];
}
function saveCaches() {
  for (const c of Object.values(caches)) writeFileSync(c.file, JSON.stringify(c.data, null, 2) + '\n');
}

// ------------------------------------------------------------------ audio processors
function renderEngine(entry, src, out, info) {
  const p = entry.process;
  const tmp = join(TMP, `${entry.id}-pre.wav`);
  const inArgs = [];
  if (p.start != null) inArgs.push('-ss', String(p.start));
  if (p.end != null) inArgs.push('-to', String(p.end));
  const chain = [...downmix(info.channels, 1), RESAMPLE, 'afade=t=in:d=0.006', 'areverse', 'afade=t=in:d=0.006', 'areverse'];
  ffmpeg([...inArgs, '-i', src, '-af', chain.join(','), '-ac', '1', '-c:a', 'pcm_f32le', tmp]);
  const m = measure(tmp);
  const g = linearGain(m, { lufs: p.lufs ?? -18, tp: p.tp ?? -1 }, tmp);
  ffmpeg(['-i', tmp, '-af', `volume=${g.gain.toFixed(2)}dB`, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', '-map_metadata', '-1', out]);
  const rpmMap = analyzeEngine(out, p);
  return { loop: false, loopStart: null, loopEnd: null, gainDb: round(g.gain, 2), normalization: g.mode,
    sourceRange: [p.start ?? 0, p.end ?? round(info.duration, 3)], rpmMap };
}

function renderLoop(entry, src, out, info) {
  const p = entry.process;
  const tmp = join(TMP, `${entry.id}-loop.wav`);
  const pre = [...downmix(info.channels, 1), RESAMPLE];
  let n, sourceRange, seam;
  if (p.mode === 'prelooped') {
    // Source is already a seamless loop: tile it 3x, resample, keep the middle copy
    // so the resampler's edge effects are cut away and the seam stays continuous.
    n = Math.round(info.duration * SR);
    ffmpeg(['-stream_loop', '2', '-i', src, '-af', [...pre, `atrim=start_sample=${n}:end_sample=${2 * n}`, 'asetpts=N/SR/TB'].join(','),
      '-ac', '1', '-c:a', 'pcm_f32le', tmp]);
    sourceRange = [0, round(info.duration, 3)];
    seam = 'source loop (pre-edited), re-cut sample-exact after resampling';
  } else {
    // Equal-power crossfade of the region's tail into its head:
    //   A = src[s+X, s+L+X), B = src[s, s+X); out = acrossfade(A, B) -> length L.
    // out ends on src[s+X-1] and starts on src[s+X], so the wrap is continuous.
    const S = Math.round(p.start * SR), L = Math.round(p.length * SR), X = Math.round(p.crossfade * SR);
    n = L;
    const fc = `[0:a]${pre.join(',')},asplit=2[a][b];` +
      `[a]atrim=start_sample=${S + X}:end_sample=${S + L + X},asetpts=N/SR/TB[A];` +
      `[b]atrim=start_sample=${S}:end_sample=${S + X},asetpts=N/SR/TB[B];` +
      `[A][B]acrossfade=ns=${X}:c1=qsin:c2=qsin[out]`;
    ffmpeg(['-i', src, '-filter_complex', fc, '-map', '[out]', '-ac', '1', '-c:a', 'pcm_f32le', tmp]);
    sourceRange = [p.start, round(p.start + p.length + p.crossfade, 3)];
    seam = `equal-power crossfade ${p.crossfade}s (tail of region blended into its head)`;
  }
  const m = measure(tmp);
  const g = linearGain(m, { lufs: p.lufs ?? -20, tp: p.tp ?? -2 }, tmp);
  ffmpeg(['-i', tmp, '-af', `volume=${g.gain.toFixed(2)}dB`, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', '-map_metadata', '-1', out]);
  const x = decodePcm(out, SR);
  if (Math.abs(x.length - n) > 1) throw new Error(`${entry.id}: loop length ${x.length} != ${n}`);
  let d = 0;
  for (let i = 1; i < x.length; i++) d += Math.abs(x[i] - x[i - 1]);
  const seamJump = Math.abs(x[0] - x[x.length - 1]) / (d / (x.length - 1) || 1);
  return { loop: true, loopStart: 0, loopEnd: round(x.length / SR, 6), loopSamples: x.length, gainDb: round(g.gain, 2),
    normalization: g.mode, sourceRange, seam, seamJumpRatio: round(seamJump, 2) };
}

function renderOneShot(entry, src, out, info) {
  const p = { channels: 1, lufs: -16, tp: -1.5, peak: -3, trim: true, startThreshold: -50, endThreshold: -55,
    fadeIn: 0.004, fadeOut: 0.03, ...entry.process };
  const ch = p.channels;
  const bitrate = p.bitrate || (ch === 2 ? '160k' : '128k');
  const tmp = join(TMP, `${entry.id}-pre.wav`);
  const inArgs = [];
  if (p.start != null) inArgs.push('-ss', String(p.start));
  if (p.end != null) inArgs.push('-to', String(p.end));
  const chain = [...downmix(info.channels, ch), RESAMPLE];
  if (p.trim) chain.push(`silenceremove=start_periods=1:start_threshold=${p.startThreshold}dB:start_silence=0.005:detection=peak`);
  chain.push('areverse');
  if (p.trim) chain.push(`silenceremove=start_periods=1:start_threshold=${p.endThreshold}dB:start_silence=0.02:detection=peak`);
  chain.push(`afade=t=in:d=${p.fadeOut}:curve=qsin`, 'areverse', `afade=t=in:d=${p.fadeIn}`);
  ffmpeg([...inArgs, '-i', src, '-af', chain.join(','), '-ac', String(ch), '-c:a', 'pcm_f32le', tmp]);
  const m = measure(tmp);
  const g = linearGain(m, p, tmp);
  // Prefer ffmpeg loudnorm in linear mode (exactly a static gain); fall back to
  // a plain volume filter where loudnorm would refuse linear mode (very short
  // clips with no measurable LRA / integrated loudness).
  let filter = `volume=${g.gain.toFixed(2)}dB`, used = 'volume';
  const canLinear = g.mode !== 'peak' && m.lra > 0 && m.lra <= 50 && m.thresh > -70 && m.tp < 90;
  if (canLinear) {
    const effI = m.i + g.gain - 0.01; // stay just under the TP ceiling so loudnorm keeps linear mode
    filter = `loudnorm=I=${effI.toFixed(2)}:TP=${p.tp}:LRA=50:measured_I=${m.i}:measured_TP=${m.tp}:measured_LRA=${m.lra}` +
      `:measured_thresh=${m.thresh}:offset=0:linear=true:print_format=json,${RESAMPLE}`;
    used = 'loudnorm-linear';
  }
  const r = ffmpeg(['-i', tmp, '-af', filter, '-ar', String(SR), '-ac', String(ch), '-c:a', 'libmp3lame', '-b:a', bitrate,
    '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', out]);
  if (used === 'loudnorm-linear' && !/"normalization_type"\s*:\s*"linear"/.test(r.stderr)) {
    // loudnorm fell back to dynamic mode: redo with a static gain instead.
    ffmpeg(['-i', tmp, '-af', `volume=${g.gain.toFixed(2)}dB`, '-ar', String(SR), '-ac', String(ch), '-c:a', 'libmp3lame', '-b:a', bitrate,
      '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', out]);
    used = 'volume';
  }
  const res = { loop: false, loopStart: null, loopEnd: null, gainDb: round(g.gain, 2), normalization: `${g.mode} (${used})`,
    sourceRange: [p.start ?? 0, p.end ?? round(info.duration, 3)] };
  if (p.cues) res.cues = p.cues;
  return res;
}

// ------------------------------------------------------------------ engine analysis
// Rough RPM / load map for an engine recording. Tracks one harmonic line of the
// engine (the strongest line inside process.track = [loHz, hiHz]) with a
// Viterbi-smoothed spectral peak tracker, converts it to RPM with the
// hand-estimated reference process.refHz -> process.refRpm (read off
// spectrograms of the full source recording), then segments the curve by
// slope: rising = load "on", falling = load "off", flat near idle = idle (off),
// flat above idle = hold (on). These are estimates, not measurements.
function analyzeEngine(file, p) {
  const A = 8000, N = 1024, NFFT = 4096, HOP = 200; // 25 ms hop
  const x = decodePcm(file, A);
  const binHz = A / NFFT;
  const [lo, hi] = p.track;
  const STEPS = 48;
  const cands = [];
  for (let f = lo; f <= hi; f *= 2 ** (1 / STEPS)) cands.push(f);
  const C = cands.length;
  const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
  const halfBand = Math.round(60 / binHz);
  const frames = [];
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT);
  for (let s = 0; s + N <= x.length; s += HOP) {
    re.fill(0); im.fill(0);
    let e = 0;
    for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; e += x[s + i] * x[s + i]; }
    fft(re, im);
    const half = NFFT / 2;
    const L = new Float64Array(half);
    for (let k = 0; k < half; k++) L[k] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-14);
    // whiten: subtract a +-60 Hz moving average so line prominence counts, not broadband level
    const pre = new Float64Array(half + 1);
    for (let k = 0; k < half; k++) pre[k + 1] = pre[k] + L[k];
    const W = new Float64Array(half);
    for (let k = 0; k < half; k++) {
      const a = Math.max(0, k - halfBand), b = Math.min(half, k + halfBand + 1);
      W[k] = L[k] - (pre[b] - pre[a]) / (b - a);
    }
    const at = (f) => { const q = f / binHz, i = Math.floor(q), t = q - i; return i + 1 < half ? W[i] * (1 - t) + W[i + 1] * t : 0; };
    const score = new Float64Array(C);
    for (let c = 0; c < C; c++) score[c] = at(cands[c]) + 0.5 * at(2 * cands[c]);
    frames.push({ t: (s + N / 2) / A, rms: 10 * Math.log10(e / N + 1e-12), score });
  }
  const T = frames.length;
  // Viterbi: penalise pitch jumps (ALPHA per 1/48 octave), cap at MAXJ steps per frame
  const ALPHA = p.alpha ?? 0.35, MAXJ = 12;
  let prev = Float64Array.from(frames[0].score);
  const back = [];
  for (let t = 1; t < T; t++) {
    const cur = new Float64Array(C), bp = new Int32Array(C);
    for (let c = 0; c < C; c++) {
      let best = -Infinity, bi = c;
      for (let d = -MAXJ; d <= MAXJ; d++) {
        const q = c + d;
        if (q < 0 || q >= C) continue;
        const v = prev[q] - ALPHA * Math.abs(d);
        if (v > best) { best = v; bi = q; }
      }
      cur[c] = best + frames[t].score[c];
      bp[c] = bi;
    }
    back.push(bp);
    prev = cur;
  }
  let c = 0;
  for (let i = 1; i < C; i++) if (prev[i] > prev[c]) c = i;
  const path = new Array(T);
  path[T - 1] = c;
  for (let t = T - 2; t >= 0; t--) { c = back[t][c]; path[t] = c; }
  const maxRms = Math.max(...frames.map((f) => f.rms));
  const silent = frames.map((f) => f.rms < Math.max(-60, maxRms - 45));
  const logf = path.map((ci) => Math.log2(cands[ci]));
  const med = logf.map((_, i) => {
    const w = logf.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b);
    return w[w.length >> 1];
  });
  const idle = p.idleRpm ?? p.refRpm;
  const red = p.redlineRpm ?? 8000;
  const dt = HOP / A;
  const rpm = med.map((lf, i) => (silent[i] ? null : Math.min(red, Math.max(idle * 0.8, (p.refRpm * 2 ** lf) / p.refHz))));
  // Hand corrections (read off spectrograms) where the tracker jumped to another
  // harmonic: linear rpm ramp + forced label inside [start, end].
  const forced = new Array(T).fill(null);
  for (const o of p.overrides || []) {
    for (let i = 0; i < T; i++) {
      const t = frames[i].t;
      if (t < o.start || t >= o.end) continue;
      const u = (t - o.start) / (o.end - o.start);
      rpm[i] = o.rpmStart + (o.rpmEnd - o.rpmStart) * u;
      med[i] = Math.log2((rpm[i] * p.refHz) / p.refRpm);
      forced[i] = o.label;
    }
  }
  // slope in octaves/second (least squares over +-k frames)
  const slopeOver = (k) => med.map((_, i) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(T - 1, i + k); j++) {
      const tx = j * dt; sx += tx; sy += med[j]; sxx += tx * tx; sxy += tx * med[j]; n++;
    }
    return (n * sxy - sx * sy) / (n * sxx - sx * sx || 1);
  });
  const slope = slopeOver(4); // +-100 ms: blips, shifts
  const slopeLong = slopeOver(16); // +-400 ms: slow pulls / slow coast-downs
  const RISE = p.riseThreshold ?? 0.45, GENTLE = p.gentleThreshold ?? 0.12;
  const labels = frames.map((_, i) => {
    if (forced[i]) return forced[i];
    if (silent[i]) return 'silence';
    if (slope[i] > RISE) return 'rise';
    if (slope[i] < -RISE) return 'fall';
    if (rpm[i] < idle * 1.3 && Math.abs(slopeLong[i]) < 2 * GENTLE) return 'idle';
    if (slopeLong[i] > GENTLE) return 'rise';
    if (slopeLong[i] < -GENTLE) return 'fall';
    return 'hold';
  });
  // run-length encode, absorb (non hand-corrected) runs shorter than 0.2 s into the previous run
  let runs = [];
  for (let i = 0; i < T; i++) {
    const last = runs[runs.length - 1];
    if (last && last.label === labels[i] && last.forced === (forced[i] != null)) last.b = i;
    else runs.push({ label: labels[i], a: i, b: i, forced: forced[i] != null });
  }
  const minFrames = Math.round(0.2 / dt);
  const isShort = (r) => !r.forced && r.b - r.a + 1 < minFrames;
  for (let pass = 0; pass < 3; pass++) {
    const merged = [];
    for (const r of runs) {
      const last = merged[merged.length - 1];
      if (last && (isShort(r) || last.label === r.label)) { last.b = r.b; last.forced = last.forced && r.forced; }
      else merged.push({ ...r });
    }
    if (merged.length > 1 && isShort(merged[0])) { merged[1].a = merged[0].a; merged.shift(); }
    runs = merged;
  }
  const rpmAt = (i) => {
    const vals = [];
    for (let j = Math.max(0, i - 2); j <= Math.min(T - 1, i + 2); j++) if (rpm[j] != null) vals.push(rpm[j]);
    return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length / 10) * 10 : null;
  };
  const duration = x.length / A;
  const segments = runs.map((r, idx) => ({
    start: round(idx === 0 ? 0 : frames[r.a].t - dt / 2, 2),
    end: round(idx === runs.length - 1 ? duration : frames[r.b].t + dt / 2, 2),
    rpmStart: rpmAt(r.a),
    rpmEnd: rpmAt(r.b),
    load: r.label === 'rise' || r.label === 'hold' ? 'on' : 'off',
    label: r.label,
  }));
  // 10 Hz RPM curve (0 = silent) for quick lookups by the granular engine
  const curve = [];
  for (let t = 0; t < duration; t += 0.1) {
    const i = Math.min(T - 1, Math.max(0, Math.round((t - N / 2 / A) / dt)));
    curve.push(rpm[i] == null ? 0 : Math.round(rpm[i] / 10) * 10);
  }
  return {
    estimated: true,
    note: 'Estimated from the recording (spectral line tracking + hand-read reference); not measured RPM. Retune by ear.',
    method: `tracked ${lo}-${hi} Hz harmonic line, rpm = ${p.refRpm} * f / ${p.refHz} Hz`,
    handCorrected: (p.overrides || []).map((o) => [o.start, o.end]),
    cylinders: p.cylinders ?? null,
    idleRpm: idle,
    redlineRpm: red,
    rpmRange: [Math.min(...rpm.filter((v) => v != null)), Math.max(...rpm.filter((v) => v != null))].map((v) => Math.round(v / 10) * 10),
    curveHz: 10,
    curve,
    segments,
  };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang), h = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h;
        const br = re[b] * cr - im[b] * ci, bi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - br; im[b] = im[a] - bi; re[a] += br; im[a] += bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// ------------------------------------------------------------------ fonts
const LATIN_UNICODES = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,' +
  'U+2074,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD';
// Japanese subset: a fixed base list plus every kana/kanji/full-width character found in src/ (menus, HUD,
// stage names, onomatopoeia), so new UI text never falls back to a system font.
const UI_JA_BASE = 'ロッソ・コースト車両選択免許証入力名前設定操作音量画質決定戻る開始一時停止再挑戦結果順位記録時間得点区間漂移角度連続警告' +
  '右左曲線直線全開挑戦完了点検通過到着終了新記録昇格級ドリフトタイムアップゴールチェックポイントセレクトスタートランキングオプションキキーッ！ー';
function collectJapanese(dir = join(ROOT, 'src')) {
  const found = new Set();
  const walk = (folder) => {
    for (const item of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, item.name);
      if (item.isDirectory()) walk(path);
      else if (/\.(ts|html|css)$/.test(item.name)) {
        for (const char of readFileSync(path, 'utf8').match(/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/gu) ?? []) found.add(char);
      }
    }
  };
  walk(dir);
  return [...found].sort().join('');
}
const UI_JA_TEXT = [...new Set(UI_JA_BASE + collectJapanese())].join('');
// Latin too (accented PT-BR text, arrows, ★☆ ◀▶ ␣) so mixed lines render in one face.
const JA_EXTRA_UNICODES = `${LATIN_UNICODES},U+2190-2193,U+2605-2606,U+25B2,U+25B6,U+25BC,U+25C0,U+2423,U+3000-3002,U+300C-300D,U+30FB-30FC,U+FF01,U+FF1F`;

let fontPython;
function getFontPython() {
  if (fontPython !== undefined) return fontPython;
  const candidates = [process.env.ROSSO_FONT_PYTHON, 'python', 'python3'].filter(Boolean);
  fontPython = null;
  for (const py of candidates) {
    const r = spawnSync(py, ['-I', '-c', 'import fontTools, brotli; print(fontTools.version)'], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0) { fontPython = py; console.log(`  fontTools ${r.stdout.trim()} via ${py}`); break; }
  }
  return fontPython;
}

function renderFont(entry, src, out) {
  const p = entry.process;
  if (p.type === 'copy') { copyFileSync(src, out); return {}; }
  const py = getFontPython();
  if (!py) throw Object.assign(new Error('no Python with fontTools+brotli (set ROSSO_FONT_PYTHON)'), { code: 'NOFONTTOOLS' });
  const argv = ['-I', '-m', 'fontTools.subset', src, `--output-file=${out}`, '--flavor=woff2', '--layout-features=*',
    '--no-hinting', '--desubroutinize', '--name-IDs=*', '--drop-tables+=DSIG'];
  if (p.subset === 'latin') argv.push(`--unicodes=${LATIN_UNICODES}`);
  else if (p.subset === 'latin+ui-ja') {
    const tf = join(TMP, `${entry.id}-text.txt`);
    writeFileSync(tf, UI_JA_TEXT, 'utf8');
    argv.push(`--unicodes=${JA_EXTRA_UNICODES}`, `--text-file=${tf}`);
  } else throw new Error(`unknown subset ${p.subset}`);
  run(py, argv);
  return {};
}

// ------------------------------------------------------------------ main loop
const results = new Map();
const problems = [];
const SELECTED = (e) => !ONLY.length || ONLY.includes(e.id);
const trackedOutputs = manifest.filter((e) => e.output && !e.disabled && !e.skipped);

for (const entry of trackedOutputs) {
  const kind = entry.kind;
  const src = sourcePathOf(entry);
  const out = abs(entry.output);
  const cache = cacheFor(kind);
  const key = sha(JSON.stringify({ v: PIPELINE_VERSION, sha: entry.sha256, process: entry.process, output: entry.output,
    subsetText: entry.process?.subset === 'latin+ui-ja' ? UI_JA_TEXT + JA_EXTRA_UNICODES : entry.process?.subset === 'latin' ? LATIN_UNICODES : '' }));
  const cached = cache.data[entry.output];
  if (!SELECTED(entry)) { if (cached?.meta && existsSync(out)) results.set(entry.id, cached.meta); continue; }
  if (!FORCE && cached?.key === key && existsSync(out)) { results.set(entry.id, cached.meta); continue; }
  if (!existsSync(src)) { problems.push(`${entry.id}: missing source ${rel(src)} (run fetch-assets first)`); continue; }
  mkdirSync(dirname(out), { recursive: true });
  process.stdout.write(`${entry.id} -> ${entry.output}\n`);
  try {
    let meta = {};
    if (kind === 'audio') {
      const info = probe(src);
      const t = entry.process?.type;
      if (t === 'engine') meta = renderEngine(entry, src, out, info);
      else if (t === 'loop') meta = renderLoop(entry, src, out, info);
      else if (t === 'oneshot') meta = renderOneShot(entry, src, out, info);
      else throw new Error(`unknown audio process type ${t}`);
      const o = probe(out);
      Object.assign(meta, { duration: round(o.duration, 3), sampleRate: o.sampleRate, channels: o.channels, codec: o.codec,
        bytes: statSync(out).size });
      console.log(`  ${o.codec} ${o.channels}ch ${o.sampleRate} Hz ${meta.duration}s ${(meta.bytes / 1024).toFixed(0)} KiB gain ${meta.gainDb} dB [${meta.normalization}]` +
        (meta.loop ? ` loop 0..${meta.loopEnd}s seamJump ${meta.seamJumpRatio}` : ''));
    } else {
      meta = renderFont(entry, src, out);
      meta.bytes = statSync(out).size;
      console.log(`  ${(meta.bytes / 1024).toFixed(1)} KiB`);
    }
    cache.data[entry.output] = { key, meta };
    results.set(entry.id, meta);
    saveCaches();
  } catch (err) {
    if (err.code === 'NOFONTTOOLS' && existsSync(out)) {
      console.warn(`  ! ${err.message}; keeping existing ${entry.output}`);
      results.set(entry.id, cached?.meta || { bytes: statSync(out).size });
    } else {
      problems.push(`${entry.id}: ${err.message}`);
      console.error(`  ! ${err.message}`);
    }
  }
}
saveCaches();

// ------------------------------------------------------------------ audio-index.json
const LICENSE_INFO = {
  'CC0-1.0': { name: 'CC0 1.0 Universal (public domain dedication)', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  'CC-BY-3.0': { name: 'Creative Commons Attribution 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
  'CC-BY-4.0': { name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'OFL-1.1': { name: 'SIL Open Font License 1.1', url: 'https://openfontlicense.org/open-font-license-official-text/' },
};
const credit = (e) => (e.from ? { ...byId.get(e.from.archive), ...e, page: e.page || byId.get(e.from.archive).page } : e);
const audioEntries = trackedOutputs.filter((e) => e.kind === 'audio' && results.has(e.id));
const index = {
  version: 1,
  generated: 'development/assets/prepare-assets.mjs',
  baseUrl: 'assets/audio/',
  sampleRate: SR,
  notes: [
    'file is relative to baseUrl (dist/assets/audio/). Times are seconds.',
    'loop files are seamless over [loopStart, loopEnd] (whole file); set AudioBufferSourceNode.loop = true.',
    'engine files are continuous 44.1 kHz mono 16-bit recordings (long sources are a single unedited excerpt, see sourceRange) for granular synthesis.',
    'rpmMap values are ESTIMATES from spectral analysis of each recording, not measured RPM; retune by ear.',
  ],
  files: audioEntries.map((e) => {
    const m = results.get(e.id);
    const c = credit(e);
    const rec = {
      id: e.id,
      file: posix.relative('dist/assets/audio', e.output),
      role: e.role,
      loop: !!m.loop,
      loopStart: m.loop ? m.loopStart : null,
      loopEnd: m.loop ? m.loopEnd : null,
      duration: m.duration,
      channels: m.channels,
      sampleRate: m.sampleRate,
      format: e.output.endsWith('.wav') ? 'wav' : 'mp3',
      bytes: m.bytes,
      gainDb: m.gainDb,
      sourceRange: m.sourceRange,
      license: c.license,
      credit: `${c.title} by ${c.author}`,
    };
    if (m.loop) { rec.loopSamples = m.loopSamples; rec.seam = m.seam; }
    if (m.cues) rec.cues = m.cues;
    if (e.process?.variants) rec.variants = e.process.variants;
    if (m.rpmMap) rec.rpmMap = m.rpmMap;
    return rec;
  }),
};
mkdirSync(AUDIO_DIR, { recursive: true });
// pretty-print, but keep purely numeric arrays (curves, ranges) on one line
const indexJson = JSON.stringify(index, null, 2).replace(/\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)*)\s+\]/g,
  (_, inner) => `[${inner.split(/,\s+/).join(', ')}]`);
writeFileSync(join(AUDIO_DIR, 'audio-index.json'), indexJson + '\n');

// ------------------------------------------------------------------ fonts.css (generated block)
const CSS_BEGIN = '/* BEGIN generated by development/assets/prepare-assets.mjs (Saira, Dela Gothic One, DSEG7) */';
const CSS_END = '/* END generated by development/assets/prepare-assets.mjs */';
const fontFaces = manifest.filter((e) => e.kind === 'font' && e.css && e.output && existsSync(abs(e.output)));
const cssBlock = [CSS_BEGIN, ...fontFaces.map((e) => {
  const f = e.css;
  const lines = [`  font-family: '${f.family}';`, `  font-style: ${f.style};`, `  font-weight: ${f.weight};`];
  if (f.stretch) lines.push(`  font-stretch: ${f.stretch};`);
  lines.push('  font-display: swap;', `  src: url(./${posix.basename(e.output)}) format('woff2');`);
  return `@font-face {\n${lines.join('\n')}\n}`;
}), CSS_END].join('\n');
const cssPath = join(DIST, 'fonts', 'fonts.css');
let css = readFileSync(cssPath, 'utf8');
const bi = css.indexOf(CSS_BEGIN), ei = css.indexOf(CSS_END);
if (bi >= 0 && ei > bi) css = css.slice(0, bi) + cssBlock + css.slice(ei + CSS_END.length);
else css = css.replace(/\s*$/, '\n') + cssBlock + '\n';
writeFileSync(cssPath, css);

// ------------------------------------------------------------------ CREDITS.txt (generated block)
const CR_BEGIN = '==== BEGIN AUDIO AND FONT CREDITS (generated by development/assets/prepare-assets.mjs) ====';
const CR_END = '==== END AUDIO AND FONT CREDITS ====';
const runtime = trackedOutputs.filter((e) => results.has(e.id) && e.role !== 'license-text');
const GROUP = ['audio/engine/', 'audio/loops/', 'audio/sfx/', 'audio/ui/', 'audio/music/', 'fonts/'];
const groupOf = (e) => { const i = GROUP.findIndex((g) => e.output.includes(`/assets/${g}`)); return i < 0 ? GROUP.length : i; };
runtime.sort((a, b) => groupOf(a) - groupOf(b)); // stable: manifest order within each group
const modText = (e) => {
  const m = results.get(e.id) || {};
  if (e.kind === 'font') return e.process?.type === 'copy' ? 'unmodified copy' : 'subset (character set reduced) and converted to WOFF2';
  const parts = [];
  if (e.process?.type === 'engine') parts.push(m.sourceRange && (m.sourceRange[0] > 0 || e.process.end != null) ? 'trimmed (single continuous excerpt)' : 'kept whole', 'converted to 44.1 kHz mono 16-bit WAV', 'normalized');
  else if (e.process?.type === 'loop') {
    parts.push(e.process.mode === 'prelooped'
      ? 'trimmed/normalized/looped (resampled to 44.1 kHz 16-bit mono WAV, loudness-normalized, existing loop re-cut sample-exact at the seam)'
      : 'trimmed/normalized/looped (loop region cut from the source, equal-power crossfade at the seam, loudness-normalized, 44.1 kHz 16-bit mono WAV)');
  }
  else parts.push('trimmed', 'normalized', e.process?.channels === 2 ? 'converted to MP3' : 'downmixed to mono, converted to MP3');
  return parts.join(', ');
};
const creditLines = (e) => {
  const c = credit(e);
  const lic = LICENSE_INFO[c.license];
  const files = [rel(abs(e.output)).replace(/^dist\/assets\//, '')];
  return [
    `${files.join(', ')}`,
    `  "${c.title}" by ${c.author}`,
    `  Source: ${c.page}`,
    `  License: ${lic.name} - ${lic.url}`,
    `  Modified: ${modText(e)}`,
  ].join('\n');
};
const ccby = runtime.filter((e) => /^CC-BY/.test(credit(e).license));
const cc0 = runtime.filter((e) => credit(e).license === 'CC0-1.0');
const ofl = runtime.filter((e) => credit(e).license === 'OFL-1.1');
const creditsBlock = [
  CR_BEGIN,
  '',
  'AUDIO',
  '',
  'Attribution required (Creative Commons Attribution):',
  '',
  ...ccby.map(creditLines).flatMap((s) => [s, '']),
  'CC0 1.0 (public domain dedication; attribution not required, credited with thanks):',
  '',
  ...cc0.map(creditLines).flatMap((s) => [s, '']),
  'ADDITIONAL FONTS (SIL Open Font License 1.1)',
  '',
  ...ofl.map(creditLines).flatMap((s) => [s, '']),
  'Font license texts: licenses/Saira-OFL.txt, licenses/DelaGothicOne-OFL.txt, licenses/DSEG-OFL.txt',
  'Machine-readable audio index: audio/audio-index.json. Full table: docs/audio-assets.md.',
  CR_END,
].join('\n');
const creditsPath = join(DIST, 'CREDITS.txt');
let credits = readFileSync(creditsPath, 'utf8');
const cb = credits.indexOf(CR_BEGIN), ce = credits.indexOf(CR_END);
if (cb >= 0 && ce > cb) credits = credits.slice(0, cb) + creditsBlock + credits.slice(ce + CR_END.length);
else credits = credits.replace(/\s*$/, '\n\n') + creditsBlock + '\n';
writeFileSync(creditsPath, credits);

// ------------------------------------------------------------------ docs/audio-assets.md
const mdEsc = (s) => String(s).replace(/\|/g, '\\|');
const fmtDur = (d) => (d == null ? '' : `${d.toFixed(2)} s`);
const tableRows = runtime.map((e) => {
  const c = credit(e);
  const m = results.get(e.id) || {};
  const file = e.output.replace(/^dist\//, '');
  return `| \`${file}\` | ${mdEsc(e.role)} | ${fmtDur(m.duration)} | ${mdEsc(c.author)} | ${mdEsc(c.title)} | ${c.page} | [${c.license}](${LICENSE_INFO[c.license].url}) |`;
});
const audioBytes = audioEntries.reduce((s, e) => s + (results.get(e.id)?.bytes || 0), 0);
const fontBytes = runtime.filter((e) => e.kind === 'font').reduce((s, e) => s + (results.get(e.id)?.bytes || 0), 0);
const engineRows = audioEntries.filter((e) => e.process?.type === 'engine').map((e) => {
  const m = results.get(e.id);
  const segs = m.rpmMap.segments.map((s) => `${s.start}-${s.end}s ${s.label} ${s.rpmStart}->${s.rpmEnd}`).join('; ');
  return `| \`${posix.relative('dist/assets/audio', e.output)}\` | ${m.sourceRange[0]}-${m.sourceRange[1]} s | ${m.rpmMap.rpmRange.join('-')} | ${mdEsc(segs)} |`;
});
const loopRows = audioEntries.filter((e) => results.get(e.id)?.loop).map((e) => {
  const m = results.get(e.id);
  return `| \`${posix.relative('dist/assets/audio', e.output)}\` | ${m.loopStart} | ${m.loopEnd} | ${m.loopSamples} | ${mdEsc(m.seam)} |`;
});
const disabled = manifest.filter((e) => e.disabled);
const skipped = manifest.filter((e) => e.skipped);
const noteRows = runtime.filter((e) => e.kind === 'audio').map((e) => `- \`${posix.relative('dist/assets/audio', e.output)}\`: ${e.notes}` +
  (e.from ? ` (source: \`${e.from.member}\` in ${credit(e).title.split(':')[0]})` : ''));
const checkedOn = [...new Set(manifest.map((e) => e.licenseCheck?.checked).filter(Boolean))].join(', ');
const md = `# Audio and font assets

<!-- Generated by development/assets/prepare-assets.mjs from assets.manifest.json. Edit the manifest or the script, not this file. -->

Third-party audio and the extra UI fonts (Saira, Dela Gothic One, DSEG7) are downloaded by
\`development/assets/fetch-assets.mjs\` into \`source-assets/audio/\` and \`source-assets/fonts/\`, then converted by
\`development/assets/prepare-assets.mjs\` into \`dist/assets/audio/\`, \`dist/assets/fonts/\` and \`dist/assets/licenses/\`.

\`\`\`sh
node development/assets/fetch-assets.mjs && node development/assets/prepare-assets.mjs
# font subsetting needs fontTools + brotli in some Python (not installed globally):
#   python -m venv <somewhere>/fontvenv && <somewhere>/fontvenv/Scripts/pip install fonttools brotli
#   set ROSSO_FONT_PYTHON=<somewhere>/fontvenv/Scripts/python.exe
\`\`\`

Both scripts are idempotent: downloads are verified against the sha256 recorded in the manifest and skipped when
present; outputs are cached by source hash + parameters (\`--force\` rebuilds). \`fetch-assets\` re-checks each page's
license once (\`--recheck-licenses\` to repeat) and skips anything not CC0 / CC BY / OFL. Downloaded files are only
read as data (ffmpeg decoding, fontTools subsetting with \`python -I\`); nothing downloaded is executed.

## Runtime files and credits

| File | Role | Duration | Author | Title | Page | License |
| --- | --- | ---: | --- | --- | --- | --- |
${tableRows.join('\n')}

Totals: runtime audio ${(audioBytes / 1048576).toFixed(2)} MiB in ${audioEntries.length} files; fonts ${(fontBytes / 1024).toFixed(0)} KiB.
The only attribution-required item is the CC BY 3.0 tire squeal loop; its full credit line is in \`dist/assets/CREDITS.txt\`.
Licenses were re-checked on every source page on ${checkedOn || 'n/a'} (result stored per entry in \`assets.manifest.json\` as \`licenseCheck\`).
DSEG declares the Reserved Font Name "DSEG", so its release WOFF2 files are shipped byte-for-byte (no subsetting).
Freesound items are the official HQ MP3 previews, which download without login (original uploads need an account).

## Processing

- **Engine recordings** (\`audio/engine/*.wav\`): 44.1 kHz mono 16-bit PCM, one static gain to about -18 LUFS
  (true peak <= -1 dBTP), no compression, so the granular engine gets the original dynamics. Short takes are kept whole;
  long takes are one continuous, unedited excerpt (\`sourceRange\` in the index) to stay inside the ~12 MB audio budget.
- **Loops** (\`audio/loops/*.wav\`): 44.1 kHz mono 16-bit. The CC BY tire loop was already a seamless loop; it is
  resampled as three tiled copies and the middle copy is cut sample-exact. Wind and scrape loops cross-fade the tail of
  the selected region into its head with an equal-power (qsin) \`acrossfade\`, so the whole file loops seamlessly.
- **One-shots / UI / jingles** (\`*.mp3\`): leading/trailing silence trimmed (\`silenceremove\`), short fades, two-pass
  \`loudnorm\` in linear mode (a single static gain; very short UI blips fall back to peak normalization), mono
  128 kbps except stereo 160 kbps for the pass-by and music jingles.
- **Fonts**: Saira Italic variable (wdth 50-125, wght 100-900) subset to Latin; Dela Gothic One subset to Basic Latin,
  punctuation and the Japanese UI strings; DSEG7 Classic Bold / Bold Italic copied unmodified from the v0.46 release.
  @font-face rules are appended to \`dist/assets/fonts/fonts.css\` inside a generated block (Barlow rules untouched).

## Loop points

| File | loopStart (s) | loopEnd (s) | Samples | Seam |
| --- | ---: | ---: | ---: | --- |
${loopRows.join('\n')}

## Engine RPM maps (estimates)

\`rpmMap\` in \`audio-index.json\` is estimated: one harmonic line of the engine is tracked with a smoothed spectral peak
tracker, converted to RPM with a reference frequency read by hand from spectrograms of the full source recording, and
segmented by slope (rising = load on, falling = load off, flat near idle = idle, flat above idle = hold). Where the
tracker jumped to a neighbouring harmonic, the range was corrected by hand from the spectrogram (\`rpmMap.handCorrected\`,
\`process.overrides\` in the manifest). Absolute RPM depends on which engine order the tracked line is, which can only
be guessed from a recording, so expect errors of several hundred RPM (more for the unknown cars) and retune by ear.
Relative shape (where the ramps, peaks, shifts and idles are) is the reliable part. \`curve\` is the RPM estimate at
10 Hz for the whole file.

| File | Source range | RPM range | Segments (start-end label rpm) |
| --- | --- | --- | --- |
${engineRows.join('\n')}

## Selection notes

Audio was chosen and cut from waveforms/spectrograms; nothing was auditioned by ear, so give the SFX a listening pass.

${noteRows.join('\n')}

## Not shipped

${[...skipped.map((e) => `- \`${e.id}\`: skipped - ${e.skipped}`), ...disabled.map((e) => `- \`${e.id}\`: ${e.disabled}`)].join('\n') || '- nothing'}

## audio-index.json schema

\`\`\`ts
interface AudioIndex {
  version: 1;
  baseUrl: 'assets/audio/';          // prefix for file
  sampleRate: 44100;
  notes: string[];
  files: Array<{
    id: string;                      // manifest id
    file: string;                    // e.g. "engine/ferrari-360-spider.wav"
    role: string;                    // engine | tire-squeal-loop | wind-loop | scrape-loop | crash | ui-confirm | jingle-finish-best | ...
    loop: boolean;
    loopStart: number | null;        // seconds (loops: 0)
    loopEnd: number | null;          // seconds (loops: file duration)
    loopSamples?: number;            // loops only
    seam?: string;                   // loops only: how the seam was made
    duration: number; channels: 1 | 2; sampleRate: number; format: 'wav' | 'mp3'; bytes: number;
    gainDb: number;                  // static gain applied
    sourceRange: [number, number];   // seconds in the source recording
    license: 'CC0-1.0' | 'CC-BY-3.0' | 'CC-BY-4.0';
    credit: string;
    cues?: number[];                 // countdown files: onset times (s) of each beep / voice cue
    rpmMap?: {                       // engine recordings only - ESTIMATES
      estimated: true; note: string; method: string;
      handCorrected: Array<[number, number]>; // time ranges whose rpm/label were set by hand
      cylinders: number | null; idleRpm: number; redlineRpm: number; rpmRange: [number, number];
      curveHz: 10; curve: number[];  // rpm every 0.1 s, 0 = silence
      segments: Array<{ start: number; end: number; rpmStart: number; rpmEnd: number; load: 'on' | 'off';
                        label: 'idle' | 'rise' | 'fall' | 'hold' | 'silence' }>;
    };
  }>;
}
\`\`\`
`;
writeFileSync(join(ROOT, 'docs', 'audio-assets.md'), md);

console.log(`\naudio files: ${audioEntries.length}, audio bytes: ${audioBytes} (${(audioBytes / 1048576).toFixed(2)} MiB), font bytes: ${fontBytes}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
}
