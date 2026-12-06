// Renders the eurobeat radio's songs once, ahead of time (R169): the game only loads and plays the files. Also the
// song generator's batch tool (R288): as many new original songs as asked, with a catalogue and previews.
// usage: npm run music   (node --import tsx development/audio-studio/eurobeat/render-music.mjs; needs ffmpeg on PATH)
//
// The game's songs: writes the 16-bit WAV masters to source-assets/audio/music/, the MP3s the game plays and their
// manifest (titles, BPM, loop point, exact length) to dist/assets/audio/music/, and (R294) each song in overlapping
// pieces of 12 s that the radio streams (chunks/, chunk-music.mjs). The songs are deterministic (seeded),
// so running it again gives the same audio. While development/audio-studio/eurobeat/playlist.ts is empty these are the four songs of
// eurobeat.ts, byte for byte; once it lists generated songs, those.
//   --only=id,id   render only these songs (the manifest keeps the other entries)
//   --out=<dir>    preview: WAV, MP3 and manifest go to <dir>; the game's files are not touched
//   --legacy       the four songs of eurobeat.ts (the game's songs until R289), byte for byte; with a playlist, only
//                  into --out (to put them back in the game, empty the playlist)
//   --menu         only the menus' song (R347, MENU_SONG in playlist.ts): its WAV master, MP3, pieces and its own
//                  manifest, menu.json (the radio's eurobeat.json is not touched)
//
// The generator (development/audio-studio/eurobeat/compose.ts + synth.ts), into development/output/music/batch-<seed>/ unless --out:
//   --generate=N   N new songs from the batch seed; each song's own seed is in the catalogue
//   --seed=S       the batch seed (default: from the clock, printed so the batch can be made again)
//   --seeds=a,b    exactly these song seeds instead of a batch
//   --style=id     force a style (classic, millennium, hyper, uplift; --list-styles); --form=radio for 2-minute cuts
//   --jobs=N       songs rendered at once (default: half the cores, at most 6)
//   --dry          plan only: catalogue with titles, styles, BPM and keys, no audio
// Each batch writes catalog.md / catalog.json, a WAV and an MP3 per song and a 30 s MP3 of its first chorus.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EUROBEAT_TRACKS, renderTrack } from './eurobeat.ts';
import { batchSeed, generateSong, planSong } from './compose.ts';
import { ALL_STYLE_IDS, STYLES, STYLE_IDS, keyName } from './styles.ts';
import { loudness, renderGeneratedSong } from './synth.ts';
import { GAME_PLAYLIST, MENU_SONG } from './playlist.ts';
import { chunkSong } from './chunk-music.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const root = resolve(dirname(SCRIPT), '..', '..', '..');
const SAMPLE_RATE = 44100;
const BITRATE = '192k';
const args = process.argv.slice(2);
const option = name => args.find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const flag = name => args.includes(`--${name}`);

function wav(left, right, sampleRate) {
  const frames = left.length;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + frames * 4, 4); buffer.write('WAVE', 8);
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(sampleRate, 24); buffer.writeUInt32LE(sampleRate * 4, 28); buffer.writeUInt16LE(4, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(frames * 4, 40);
  const pcm = value => Math.max(-32768, Math.min(32767, Math.round(value * 32767)));
  for (let k = 0; k < frames; k++) {
    buffer.writeInt16LE(pcm(left[k]), 44 + k * 4);
    buffer.writeInt16LE(pcm(right[k]), 46 + k * 4);
  }
  return buffer;
}

/** WAV → MP3. LAME writes its gapless header (encoder delay and padding), so browsers decode the exact original length.
 *  `before`/`after`: ffmpeg options for the input (a start time) and the output (filters). */
const mp3 = (input, output, { bitrate = BITRATE, before = [], after = [] } = {}) =>
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...before, '-i', input, ...after, '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', String(SAMPLE_RATE), output]);

// ------------------------------------------------------------------ one generated song (a worker process)

/** Renders one generated song: WAV master, MP3, and optionally a 30 s preview of its first chorus. */
function renderJob({ request, wavPath, mp3Path, previewPath }) {
  const started = Date.now();
  const song = generateSong(request);
  const { left, right } = renderGeneratedSong(song, SAMPLE_RATE);
  writeFileSync(wavPath, wav(left, right, SAMPLE_RATE));
  mp3(wavPath, mp3Path);
  let peak = 0;
  for (let k = 0; k < left.length; k++) peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  const chorus = song.sections.find(section => section.name === 'chorus');
  const chorusAt = chorus.startBar * song.barSeconds;
  if (previewPath) {
    // From one bar before the chorus (the B-melo's climb), 30 s, faded in and out.
    const from = Math.max(0, chorusAt - song.barSeconds);
    mp3(wavPath, previewPath, { bitrate: '160k', before: ['-ss', from.toFixed(3), '-t', '30'], after: ['-af', 'afade=t=in:d=0.5,afade=t=out:st=28:d=2'] });
  }
  return {
    samples: left.length, duration: +(left.length / SAMPLE_RATE).toFixed(6), loopStart: +song.loopStart.toFixed(6),
    chorusAt: +chorusAt.toFixed(3), lufs: +loudness(left, right, SAMPLE_RATE).toFixed(2), peak: +peak.toFixed(3),
    events: song.events.length, bars: song.bars, seconds: (Date.now() - started) / 1000,
  };
}

if (flag('worker')) {
  const job = JSON.parse(Buffer.from(option('job'), 'base64').toString('utf8'));
  process.stdout.write(`RESULT ${JSON.stringify(renderJob(job))}\n`);
  process.exit(0);
}

/** Runs jobs in child processes, `jobs` at a time; resolves with the results in order. */
async function runJobs(list, jobs, onDone) {
  const results = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const index = next++;
      const encoded = Buffer.from(JSON.stringify(list[index])).toString('base64');
      results[index] = await new Promise((resolvePromise, reject) => {
        const child = spawn(process.execPath, [...process.execArgv, SCRIPT, '--worker', `--job=${encoded}`], { stdio: ['ignore', 'pipe', 'inherit'] });
        let output = '';
        child.stdout.on('data', chunk => { output += chunk; });
        child.on('error', reject);
        child.on('exit', code => {
          const line = output.split('\n').find(text => text.startsWith('RESULT '));
          if (code !== 0 || !line) reject(new Error(`song ${list[index].request.seed} failed (exit ${code})`));
          else resolvePromise(JSON.parse(line.slice(7)));
        });
      });
      onDone?.(index, results[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, list.length)) }, worker));
  return results;
}

const defaultJobs = Math.max(1, Math.min(6, Math.floor(cpus().length / 2)));
const jobCount = Number(option('jobs') ?? defaultJobs);
const mmss = seconds => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ styles

if (flag('list-styles')) {
  for (const id of ALL_STYLE_IDS) console.log(`${id.padEnd(11)} ${STYLES[id].bpm.join('–')} BPM  ${STYLES[id].label}${STYLES[id].weight ? '' : ' (só forçado)'}`);
  process.exit(0);
}

// ------------------------------------------------------------------ a batch of new songs

if (option('generate') || option('seeds')) {
  const style = option('style');
  if (style && !ALL_STYLE_IDS.includes(style)) throw new Error(`unknown style ${style}; styles: ${ALL_STYLE_IDS.join(', ')}`);
  const form = option('form');
  if (form && form !== 'full' && form !== 'radio') throw new Error(`unknown form ${form}; forms: full, radio`);
  const base = Number(option('seed') ?? (Math.floor(Date.now() / 1000) % 1000000));
  const seeds = option('seeds') ? option('seeds').split(',').filter(Boolean).map(Number) : Array.from({ length: Number(option('generate')) }, (_, index) => batchSeed(base, index));
  if (!seeds.length || seeds.some(seed => !Number.isFinite(seed))) throw new Error('give --generate=N (N ≥ 1) or --seeds=a,b');
  const folder = resolve(option('out') ?? join(root, 'development/output/music', option('seeds') ? `seeds-${seeds[0]}` : `batch-${base}`));
  mkdirSync(folder, { recursive: true });
  const used = new Set();
  const plans = seeds.map(seed => planSong({ seed, ...(style ? { style } : {}), ...(form ? { form } : {}) }, used));
  const width = String(plans.length).length;
  const songs = plans.map((plan, index) => {
    const name = `${String(index + 1).padStart(Math.max(2, width), '0')}-${plan.id}`;
    return {
      index: index + 1, seed: plan.seed, id: plan.id, title: plan.title, jp: plan.jp, style: plan.style, styleLabel: STYLES[plan.style].label,
      form: plan.form, bpm: plan.bpm, key: plan.key, finalKey: keyName(plan.tonic, plan.home, plan.modulation), modulation: plan.modulation,
      riff: plan.riffSound, bass: plan.bass, arp: plan.arp, bridge: plan.bridge, extras: Object.entries(plan.extras).filter(([, on]) => on).map(([part]) => part),
      request: { seed: plan.seed, title: plan.title, jp: plan.jp, ...(style ? { style } : {}), ...(form ? { form } : {}) },
      files: flag('dry') ? null : { wav: `${name}.wav`, mp3: `${name}.mp3`, preview: `${name}.chorus.mp3` },
    };
  });
  console.log(`${songs.length} songs, batch seed ${base}${style ? `, style ${style}` : ''}${form ? `, form ${form}` : ''} → ${folder}`);
  const started = Date.now();
  if (!flag('dry')) {
    const results = await runJobs(songs.map(song => ({
      request: song.request, wavPath: join(folder, song.files.wav), mp3Path: join(folder, song.files.mp3), previewPath: join(folder, song.files.preview),
    })), jobCount, (index, result) => {
      const song = songs[index];
      console.log(`${String(song.index).padStart(width)} ${song.title} (${song.jp}) · ${song.style} · ${song.bpm} BPM · ${song.key} → ${song.finalKey} · ${mmss(result.duration)} · ${result.lufs} LUFS · ${result.seconds.toFixed(1)} s`);
    });
    results.forEach((result, index) => Object.assign(songs[index], result));
  }
  const catalog = {
    version: 1,
    generated: 'development/audio-studio/eurobeat/render-music.mjs (development/audio-studio/eurobeat/compose.ts + synth.ts): original songs composed and synthesized by the project, no samples, no existing melodies or lyrics',
    command: `npm run music -- ${args.filter(arg => !arg.startsWith('--out=') && arg !== '--dry').join(' ')}${option('seed') || option('seeds') ? '' : ` --seed=${base}`}`,
    batchSeed: option('seeds') ? null : base, style: style ?? null, form: form ?? 'full', sampleRate: SAMPLE_RATE, songs,
  };
  writeFileSync(join(folder, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  const rows = songs.map(song => `| ${song.index} | **${song.title}** | ${song.jp} | ${song.style} | ${song.bpm} | ${song.key} → ${song.finalKey} | ${song.duration ? mmss(song.duration) : '—'} | ${song.loopStart ? song.loopStart.toFixed(2) + ' s' : '—'} | ${song.riff} · ${song.bass} · ${song.bridge === 'solo' ? 'solo' : 'break'}${song.extras.length ? ' · ' + song.extras.join(', ') : ''} | ${song.seed} | ${song.files ? `[refrão](${song.files.preview}) · [MP3](${song.files.mp3})` : '—'} |`);
  writeFileSync(join(folder, 'catalog.md'), [
    `# Lote de eurobeat ${option('seeds') ? 'por seeds' : `· seed ${base}`}`,
    '',
    `Gerado por \`${catalog.command}\` (R288). Músicas originais, compostas e sintetizadas pelo projeto em \`development/audio-studio/eurobeat\`: sem samples, sem melodias, letras ou títulos de músicas existentes.`,
    '',
    '| # | Título | カタカナ | Estilo | BPM | Tom → refrão final | Duração | Loop | Riff · baixo · ponte · cores | Seed | Ouvir |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    '## Estilos',
    '',
    ...STYLE_IDS.map(id => `- **${id}** (${STYLES[id].bpm.join('–')} BPM): ${STYLES[id].label}`),
    '',
    '## Para colocar no jogo (só quando o usuário mandar)',
    '',
    'Copie as músicas escolhidas para `development/audio-studio/eurobeat/playlist.ts` e rode `npm run music`:',
    '',
    '```ts',
    'export const GAME_PLAYLIST: readonly SongRequest[] = [',
    ...songs.map(song => `  ${JSON.stringify(song.request).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')},`),
    '];',
    '```',
    '',
  ].join('\n'));
  console.log(`catalogue: ${relative(root, join(folder, 'catalog.md'))}${flag('dry') ? '' : ` · ${((Date.now() - started) / 1000).toFixed(1)} s with ${Math.min(jobCount, songs.length)} at once`}`);
  process.exit(0);
}

// ------------------------------------------------------------------ the game's songs

const only = option('only')?.split(',').filter(Boolean);
const preview = option('out');
const masters = preview ? resolve(preview) : join(root, 'source-assets/audio/music');
const out = preview ? resolve(preview) : join(root, 'dist/assets/audio/music');

// R347: the menus' song, on its own: the same render as a radio song, its pieces, and a manifest of one song that the
// game's menu radio (src/audio/menuMusic.ts) loops from its riff.
if (flag('menu')) {
  const plan = planSong(MENU_SONG);
  mkdirSync(masters, { recursive: true });
  mkdirSync(out, { recursive: true });
  const [result] = await runJobs([{ request: MENU_SONG, wavPath: join(masters, `${plan.id}.wav`), mp3Path: join(out, `${plan.id}.mp3`) }], 1,
    (index, done) => console.log(`${plan.title} (menu): ${done.duration.toFixed(1)} s, loop at ${done.loopStart.toFixed(3)} s, ${done.lufs} LUFS, peak ${done.peak}, ${done.seconds.toFixed(1)} s to render`));
  const track = {
    id: plan.id, file: `${plan.id}.mp3`, title: plan.title, jp: plan.jp, bpm: plan.bpm,
    sampleRate: SAMPLE_RATE, samples: result.samples, duration: result.duration, loopStart: result.loopStart,
    passes: 1, bytes: statSync(join(out, `${plan.id}.mp3`)).size,
  };
  track.chunks = chunkSong({ id: track.id, wavPath: join(masters, `${track.id}.wav`), outDir: out, samples: track.samples, sampleRate: SAMPLE_RATE });
  writeFileSync(join(out, 'menu.json'), JSON.stringify({
    version: 1,
    generated: 'development/audio-studio/eurobeat/render-music.mjs --menu (development/audio-studio/eurobeat/compose.ts + synth.ts, MENU_SONG of playlist.ts, style select; an original composition synthesized by the project)',
    notes: [
      'The menus\' song (R347): one song, played from 0, then again and again from loopStart (the first riff bar) while the menus are on.',
      'samples/sampleRate is the exact rendered length; the MP3 carries a LAME gapless header.',
      'chunks (R294): the same song in pieces of `length` s overlapping `overlap` s each side; the menu radio streams them like the race radio.',
    ],
    tracks: [track],
  }, null, 2) + '\n');
  console.log(`wrote the menus' song ${plan.title} to ${out}`);
  process.exit(0);
}

if (flag('legacy') && GAME_PLAYLIST.length && !preview) throw new Error('--legacy renders the old songs into --out=<dir>; to put them back in the game, empty development/audio-studio/eurobeat/playlist.ts');

if (GAME_PLAYLIST.length && !flag('legacy')) {
  // Generated songs (the replacement of R288): rendered in parallel, each played once through by the radio.
  const used = new Set();
  const plans = GAME_PLAYLIST.map(request => planSong(request, used));
  const unknown = only?.filter(id => !plans.some(plan => plan.id === id)) ?? [];
  if (unknown.length) throw new Error(`unknown song id ${unknown.join(', ')}; songs: ${plans.map(plan => plan.id).join(', ')}`);
  mkdirSync(masters, { recursive: true });
  mkdirSync(out, { recursive: true });
  const chosen = plans.map((plan, index) => ({ plan, request: GAME_PLAYLIST[index] })).filter(({ plan }) => !only || only.includes(plan.id));
  const results = await runJobs(chosen.map(({ plan, request }) => ({ request, wavPath: join(masters, `${plan.id}.wav`), mp3Path: join(out, `${plan.id}.mp3`) })), jobCount,
    (index, result) => console.log(`${chosen[index].plan.title}: ${result.duration.toFixed(1)} s, loop at ${result.loopStart.toFixed(3)} s, ${result.lufs} LUFS, ${result.seconds.toFixed(1)} s to render`));
  const tracks = chosen.map(({ plan }, index) => ({
    id: plan.id, file: `${plan.id}.mp3`, title: plan.title, jp: plan.jp, bpm: plan.bpm,
    sampleRate: SAMPLE_RATE, samples: results[index].samples, duration: results[index].duration, loopStart: results[index].loopStart,
    passes: plan.form === 'radio' ? 2 : 1, bytes: statSync(join(out, `${plan.id}.mp3`)).size,
  }));
  // R294: the same songs in overlapping pieces, which the radio streams (chunk-music.mjs).
  for (const track of tracks) track.chunks = chunkSong({ id: track.id, wavPath: join(masters, `${track.id}.wav`), outDir: out, samples: track.samples, sampleRate: SAMPLE_RATE });
  const manifest = {
    version: 1,
    generated: 'development/audio-studio/eurobeat/render-music.mjs (development/audio-studio/eurobeat/compose.ts + synth.ts from development/audio-studio/eurobeat/playlist.ts, original compositions synthesized by the project)',
    notes: [
      'Play a song from 0; when it ends, play it again from loopStart (the first riff bar) for a seamless loop; passes = plays before the next song.',
      'samples/sampleRate is the exact rendered length; the MP3 carries a LAME gapless header.',
      'chunks (R294): the same song in pieces of `length` s overlapping `overlap` s each side (piece k = samples k·step − pad to (k+1)·step + pad); the radio streams them, crossfading `fade` s around each boundary.',
    ],
    tracks,
  };
  const manifestPath = join(out, 'eurobeat.json');
  if (only && existsSync(manifestPath)) {
    const before = new Map(JSON.parse(readFileSync(manifestPath, 'utf8')).tracks.map(track => [track.id, track]));
    for (const track of tracks) before.set(track.id, track);
    manifest.tracks = plans.map(plan => before.get(plan.id)).filter(Boolean);
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`wrote ${tracks.length} songs to ${out}`);
  process.exit(0);
}

const unknown = only?.filter(id => !EUROBEAT_TRACKS.some(track => track.id === id)) ?? [];
if (unknown.length) throw new Error(`unknown song id ${unknown.join(', ')}; songs: ${EUROBEAT_TRACKS.map(track => track.id).join(', ')}`);
mkdirSync(masters, { recursive: true });
mkdirSync(out, { recursive: true });

const tracks = [];
for (let index = 0; index < EUROBEAT_TRACKS.length; index++) {
  const meta = EUROBEAT_TRACKS[index];
  if (only && !only.includes(meta.id)) continue;
  const started = Date.now();
  const { left, right, song } = renderTrack(index, SAMPLE_RATE);
  const master = join(masters, `${meta.id}.wav`);
  writeFileSync(master, wav(left, right, SAMPLE_RATE));
  const file = `${meta.id}.mp3`;
  mp3(master, join(out, file));
  tracks.push({
    id: meta.id, file, title: meta.title, jp: meta.jp, bpm: meta.bpm,
    sampleRate: SAMPLE_RATE, samples: left.length,
    duration: +(left.length / SAMPLE_RATE).toFixed(6), loopStart: +song.loopStart.toFixed(6),
    bytes: statSync(join(out, file)).size,
    chunks: chunkSong({ id: meta.id, wavPath: master, outDir: out, samples: left.length, sampleRate: SAMPLE_RATE }),
  });
  console.log(`${meta.title}: ${(left.length / SAMPLE_RATE).toFixed(1)} s, loop at ${song.loopStart.toFixed(3)} s, ${(Date.now() - started) / 1000} s to render`);
}
const manifest = {
  version: 1,
  generated: 'development/audio-studio/eurobeat/render-music.mjs (development/audio-studio/eurobeat/eurobeat.ts, original compositions synthesized by the project)',
  notes: [
    'Play a song from 0; when it ends, play it again from loopStart (the first riff bar) for a seamless loop.',
    'samples/sampleRate is the exact rendered length; the MP3 carries a LAME gapless header.',
    'chunks (R294): the same song in pieces of `length` s overlapping `overlap` s each side (piece k = samples k·step − pad to (k+1)·step + pad); the radio streams them, crossfading `fade` s around each boundary.',
  ],
  tracks,
};
// With --only, the songs not rendered keep their entries (in the composer's order).
const manifestPath = join(out, 'eurobeat.json');
if (only && existsSync(manifestPath)) {
  const before = new Map(JSON.parse(readFileSync(manifestPath, 'utf8')).tracks.map(track => [track.id, track]));
  for (const track of tracks) before.set(track.id, track);
  manifest.tracks = EUROBEAT_TRACKS.map(track => before.get(track.id)).filter(Boolean);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote ${tracks.length} songs to ${out}`);
