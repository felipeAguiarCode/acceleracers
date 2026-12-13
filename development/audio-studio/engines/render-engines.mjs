import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { generatedEngineId } from '../../../src/audio/assets.ts';
import { CARS, engineSoundOf } from '../../../src/game.ts';
import { PREVIEW, SAMPLE_RATE, synthesizeEngine } from './synth.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { values } = parseArgs({ options: { car: { type: 'string' } } });
const cars = values.car === undefined ? CARS : CARS.filter(car => car.id === values.car);
if (!cars.length) throw new Error(`Veículo desconhecido: ${values.car}`);
const prefix = 'engine/generated';
const path = join(root, values.car === undefined ? `dist/assets/audio/${prefix}` : 'development/output/engines');
mkdirSync(path, { recursive: true });

const files = cars.map(car => {
  const { pcm, rpmMap } = synthesizeEngine(car, engineSoundOf(car.id));
  const name = `${car.id}.mp3`;
  const output = join(path, name);
  const temporary = `${output}.${process.pid}.tmp`;
  try {
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(SAMPLE_RATE), '-ac', '1', '-i', 'pipe:0',
      '-c:a', 'libmp3lame', '-b:a', '80k', '-bitexact', '-id3v2_version', '0', '-f', 'mp3', temporary,
    ], { input: Buffer.from(pcm.buffer), stdio: ['pipe', 'ignore', 'inherit'] });
    renameSync(temporary, output);
  } finally {
    rmSync(temporary, { force: true });
  }
  return {
    id: generatedEngineId(car.id), file: `${prefix}/${name}`, role: 'engine',
    loop: false, duration: pcm.length / SAMPLE_RATE, gainDb: 0, channels: 1, sampleRate: SAMPLE_RATE,
    format: 'mp3', bytes: statSync(output).size, license: 'project-original',
    rev: PREVIEW, rpmMap,
  };
});

if (values.car === undefined) {
  const index = join(path, 'index.json');
  const temporary = `${index}.${process.pid}.tmp`;
  const rows = files.map(file => `    ${JSON.stringify(file)}`).join(',\n');
  writeFileSync(temporary, `{\n  "version": 1,\n  "baseUrl": "assets/audio/",\n  "files": [\n${rows}\n  ]\n}\n`);
  renameSync(temporary, index);
}
console.log(`${files.length} ${files.length === 1 ? 'som de motor gerado' : 'sons de motor gerados'} em ${path}`);
