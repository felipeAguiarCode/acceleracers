import { build } from 'esbuild';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
await build({ entryPoints: ['src/main.ts'], bundle: true, format: 'esm', target: 'es2022', outfile: 'dist/game.js', minify: true, sourcemap: false, legalComments: 'eof' });
await Promise.all(['index.html', 'style.css'].map(name => copyFile(`src/${name}`, `dist/${name}`)));
await mkdir('dist/styles', { recursive: true });
await Promise.all((await readdir('src/styles')).filter(name => name.endsWith('.css')).map(name => copyFile(`src/styles/${name}`, `dist/styles/${name}`)));
console.log('MIDNIGHT MIAMI DRIFT built. All runtime assets are local.');
