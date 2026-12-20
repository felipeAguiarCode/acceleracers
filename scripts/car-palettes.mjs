import { readFile, readdir, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { studioPalette } from './procedural-cars.mjs';

// Run after the build when updating the source garage. Only read the specification,
// so the menu and Story can use the original palette without assembling the car.
const directory = new URL('../dist/cars/', import.meta.url);
const files = (await readdir(directory)).filter(file => file.endsWith('.js')).sort();
const standard = [
  { label: 'Prata titânio', swatch: '#c7d0da' }, { label: 'Vermelho Ímola', swatch: '#e61a20' },
  { label: 'Amarelo Modena', swatch: '#ffc221' }, { label: 'Azul meia-noite', swatch: '#226cce' },
  { label: 'Grafite', swatch: '#353945' },
];
const entries = await Promise.all(files.map(async file => {
  const id = file.slice(0, -3);
  const source = await readFile(new URL(`../source-assets/procedural-cars/vehicles/${id}/src/main.ts`, import.meta.url), 'utf8');
  const authored = studioPalette(id, source);
  // Some original viewers create Canvas textures as soon as their modules are imported.
  if (authored) return [id, runInNewContext(authored).map(({ label, swatch }) => ({ label, swatch }))];
  const { default: createSpec } = await import(new URL(file, directory).href);
  const spec = createSpec(undefined, undefined, undefined);
  return [spec.id, (spec.paints ?? standard).map(({ label, swatch }) => ({ label, swatch }))];
}));
await writeFile(new URL('../source-assets/procedural-cars/palettes.json', import.meta.url), JSON.stringify(Object.fromEntries(entries), null, 2) + '\n');
