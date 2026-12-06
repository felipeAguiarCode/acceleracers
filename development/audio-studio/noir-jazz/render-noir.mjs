// The neo-noir jazz generator's command line (R290): renders calm after-midnight tunes for the menus, with a catalogue
// and previews. Nothing goes into the game yet: everything is written to development/output/noir-jazz/ (or --out).
// usage: npm run noir -- [options]   (node --import tsx development/audio-studio/noir-jazz/render-noir.mjs; needs ffmpeg on PATH)
//
//   (no option)    the showcase: one tune of each mood, always the same, into development/output/noir-jazz/showcase/
//   --generate=N   N new tunes from the batch seed, into development/output/noir-jazz/batch-<seed>/
//   --seed=S       the batch seed (default: from the clock, printed so the batch can be made again)
//   --seeds=a,b    exactly these tune seeds instead of a batch
//   --mood=id      force a mood (smoke, rain, neon, velvet; --list-moods); --form=short for the 36-bar cut
//   --jobs=N       tunes rendered at once (default: half the cores, at most 4)
//   --dry          plan only: catalogue with titles, moods, BPM, keys and chords, no audio
//   --out=<dir>    write somewhere else
// Each run writes catalog.md / catalog.json, a WAV and an MP3 per tune and a 30 s MP3 preview of its first head.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOWCASE, batchSeed, generateTune, planTune, sectionChords } from './compose.ts';
import { MOODS, MOOD_IDS } from './moods.ts';
import { loudness, renderTuneSync } from './synth.ts';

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

/** WAV → MP3 (LAME's gapless header keeps the exact length, so the loop point holds). */
const mp3 = (input, output, { bitrate = BITRATE, before = [], after = [] } = {}) =>
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...before, '-i', input, ...after, '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', String(SAMPLE_RATE), output]);

// ------------------------------------------------------------------ one tune (a worker process)

function renderJob({ request, wavPath, mp3Path, previewPath }) {
  const started = Date.now();
  const tune = generateTune(request);
  const { left, right } = renderTuneSync(tune, SAMPLE_RATE);
  writeFileSync(wavPath, wav(left, right, SAMPLE_RATE));
  mp3(wavPath, mp3Path);
  let peak = 0;
  for (let k = 0; k < left.length; k++) peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  // The preview: the first head from its first note, 30 s, faded in and out.
  mp3(wavPath, previewPath, { bitrate: '160k', before: ['-ss', tune.loopStart.toFixed(3), '-t', '30'], after: ['-af', 'afade=t=in:d=0.4,afade=t=out:st=27:d=3'] });
  return {
    samples: left.length, duration: +(left.length / SAMPLE_RATE).toFixed(6), loopStart: +tune.loopStart.toFixed(6),
    lufs: +loudness(left, right, SAMPLE_RATE).toFixed(2), peak: +peak.toFixed(3), events: tune.events.length, bars: tune.bars,
    seconds: (Date.now() - started) / 1000,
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
          if (code !== 0 || !line) reject(new Error(`tune ${list[index].request.seed} failed (exit ${code})`));
          else resolvePromise(JSON.parse(line.slice(7)));
        });
      });
      onDone?.(index, results[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, list.length)) }, worker));
  return results;
}

const mmss = seconds => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

if (flag('help')) {
  console.log(readUsage());
  process.exit(0);
}
function readUsage() {
  return [
    'npm run noir                          one tune of each mood (the showcase)',
    'npm run noir -- --generate=8          eight new tunes (--seed=S to make a batch again)',
    'npm run noir -- --seeds=a,b           exactly these tunes',
    'npm run noir -- --mood=rain           force a mood (--list-moods); --form=short = 36 bars',
    'npm run noir -- --generate=40 --dry   catalogue only, no audio',
    'options: --jobs=N --out=<dir>',
  ].join('\n');
}

if (flag('list-moods')) {
  for (const id of MOOD_IDS) console.log(`${id.padEnd(7)} ${MOODS[id].bpm.join('–')} BPM  ${MOODS[id].label}`);
  process.exit(0);
}

// ------------------------------------------------------------------ a batch

const mood = option('mood');
if (mood && !MOOD_IDS.includes(mood)) throw new Error(`unknown mood ${mood}; moods: ${MOOD_IDS.join(', ')}`);
const form = option('form');
if (form && form !== 'full' && form !== 'short') throw new Error(`unknown form ${form}; forms: full, short`);
const showcase = !option('generate') && !option('seeds');
const base = Number(option('seed') ?? (Math.floor(Date.now() / 1000) % 1000000));
const requests = showcase
  ? SHOWCASE.map(request => ({ ...request, ...(form ? { form } : {}) }))
  : (option('seeds') ? option('seeds').split(',').filter(Boolean).map(Number) : Array.from({ length: Number(option('generate')) }, (_, index) => batchSeed(base, index)))
    .map(seed => ({ seed, ...(mood ? { mood } : {}), ...(form ? { form } : {}) }));
if (!requests.length || requests.some(request => !Number.isFinite(request.seed))) throw new Error('give --generate=N (N ≥ 1) or --seeds=a,b');
const folder = resolve(option('out') ?? join(root, 'development/output/noir-jazz', showcase ? 'showcase' : option('seeds') ? `seeds-${requests[0].seed}` : `batch-${base}`));
mkdirSync(folder, { recursive: true });
const used = new Set();
const plans = requests.map(request => planTune(request, used));
const width = Math.max(2, String(plans.length).length);
const tunes = plans.map((plan, index) => {
  const name = `${String(index + 1).padStart(width, '0')}-${plan.id}`;
  const head = plan.sections.find(section => section.name === 'head');
  const bridge = plan.sections.find(section => section.name === 'bridge');
  return {
    index: index + 1, seed: plan.seed, id: plan.id, title: plan.title, jp: plan.jp, mood: plan.mood, moodLabel: MOODS[plan.mood].label,
    form: plan.form, bpm: plan.bpm, swing: plan.swing, key: plan.key, lead: plan.lead, comp: plan.comp, bass: plan.bass, bassStyle: plan.bassStyle,
    drums: plan.drums, soloist: plan.form === 'full' ? plan.soloist : null, answerHorn: plan.colours.answer ? plan.answerHorn : null,
    colours: Object.entries(plan.colours).filter(([, on]) => on).map(([colour]) => colour), ambience: plan.ambience,
    progressions: { a: plan.progA, b: plan.progB }, chords: { a: sectionChords(plan, head), b: sectionChords(plan, bridge) },
    request: { seed: plan.seed, title: plan.title, jp: plan.jp, ...(requests[index].mood ? { mood: requests[index].mood } : {}), ...(requests[index].form ? { form: requests[index].form } : {}) },
    files: flag('dry') ? null : { wav: `${name}.wav`, mp3: `${name}.mp3`, preview: `${name}.head.mp3` },
  };
});
const jobCount = Number(option('jobs') ?? Math.max(1, Math.min(4, Math.floor(cpus().length / 2))));
console.log(`${tunes.length} tunes${showcase ? ' (showcase)' : option('seeds') ? '' : `, batch seed ${base}`}${mood ? `, mood ${mood}` : ''}${form ? `, form ${form}` : ''} → ${folder}`);
const started = Date.now();
if (!flag('dry')) {
  const results = await runJobs(tunes.map(tune => ({
    request: tune.request, wavPath: join(folder, tune.files.wav), mp3Path: join(folder, tune.files.mp3), previewPath: join(folder, tune.files.preview),
  })), jobCount, (index, result) => {
    const tune = tunes[index];
    console.log(`${String(tune.index).padStart(width)} ${tune.title} (${tune.jp}) · ${tune.mood} · ${tune.bpm} BPM · ${tune.key} · ${tune.lead} · ${mmss(result.duration)} · ${result.lufs} LUFS · ${result.seconds.toFixed(1)} s`);
  });
  results.forEach((result, index) => Object.assign(tunes[index], result));
}
const command = `npm run noir${args.filter(arg => !arg.startsWith('--out=') && arg !== '--dry').length ? ' -- ' : ''}${args.filter(arg => !arg.startsWith('--out=') && arg !== '--dry').join(' ')}${showcase || option('seed') || option('seeds') ? '' : ` --seed=${base}`}`;
writeFileSync(join(folder, 'catalog.json'), JSON.stringify({
  version: 1,
  generated: 'development/audio-studio/noir-jazz/render-noir.mjs (compose.ts + synth.ts): original neo-noir jazz composed and synthesized by the project, no samples, no existing melodies, titles or lyrics',
  command, batchSeed: showcase || option('seeds') ? null : base, mood: mood ?? null, form: form ?? null, sampleRate: SAMPLE_RATE,
  notes: ['Loop for menus: play from 0, then from loopStart (the first head) at every end; the tails are already wrapped into the loop start.'],
  tunes,
}, null, 2) + '\n');
const ambienceText = tune => [tune.ambience.rain >= 0.15 && `chuva ${tune.ambience.rain}`, tune.ambience.vinyl >= 0.15 && `vinil ${tune.ambience.vinyl}`, tune.ambience.city >= 0.15 && `cidade ${tune.ambience.city}`,
  tune.ambience.siren && 'sirene', tune.ambience.thunder && 'trovão', tune.ambience.car && `${tune.ambience.car} carro${tune.ambience.car > 1 ? 's' : ''}`].filter(Boolean).join(', ') || '—';
writeFileSync(join(folder, 'catalog.md'), [
  `# Jazz neo noir ${showcase ? '· vitrine (um de cada clima)' : option('seeds') ? 'por seeds' : `· lote ${base}`}`,
  '',
  `Gerado por \`${command}\` (R290). Músicas originais, compostas e sintetizadas pelo projeto em \`development/audio-studio/noir-jazz\`: sem samples, sem melodias, títulos ou letras de músicas existentes. Para os menus, no futuro: tocar do início e voltar ao **loop** a cada fim.`,
  '',
  '| # | Título | カタカナ | Clima | BPM | Swing | Tom | Solista · teclado · baixo | Duração | Loop | LUFS | Seed | Ouvir |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...tunes.map(tune => `| ${tune.index} | **${tune.title}** | ${tune.jp} | ${tune.mood} | ${tune.bpm} | ${tune.swing} | ${tune.key} | ${tune.lead} · ${tune.comp} · ${tune.bass} (${tune.bassStyle.head}) | ${tune.duration ? mmss(tune.duration) : '—'} | ${tune.loopStart ? tune.loopStart.toFixed(2) + ' s' : '—'} | ${tune.lufs ?? '—'} | ${tune.seed} | ${tune.files ? `[tema](${tune.files.preview}) · [MP3](${tune.files.mp3})` : '—'} |`),
  '',
  '## Harmonia e arranjo',
  '',
  ...tunes.flatMap(tune => [
    `### ${tune.index}. ${tune.title}`,
    '',
    `- **A** (${tune.progressions.a}): ${tune.chords.a}`,
    `- **B** (${tune.progressions.b}): ${tune.chords.b}`,
    `- Bateria: ${tune.drums} · cores: ${tune.colours.join(', ') || '—'}${tune.answerHorn ? ` (resposta: ${tune.answerHorn})` : ''}${tune.soloist ? ` · solo: ${tune.soloist}` : ''} · forma: ${tune.form}`,
    `- Cidade: ${ambienceText(tune)}`,
    '',
  ]),
  '## Climas',
  '',
  ...MOOD_IDS.map(id => `- **${id}** (${MOODS[id].bpm.join('–')} BPM): ${MOODS[id].label}`),
  '',
  '## Refazer exatamente estas músicas',
  '',
  '```ts',
  ...tunes.map(tune => `  ${JSON.stringify(tune.request).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')},`),
  '```',
  '',
].join('\n'));
console.log(`catalogue: ${relative(root, join(folder, 'catalog.md'))}${flag('dry') ? '' : ` · ${((Date.now() - started) / 1000).toFixed(1)} s with ${Math.min(jobCount, tunes.length)} at once`}`);
