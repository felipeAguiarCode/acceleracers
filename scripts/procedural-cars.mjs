import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('source-assets/procedural-cars/vehicles');
const standalone = {
  'celica-st205': 'buildCelica',
  'ford-gt-2005': 'buildGt',
  'nsx-na2-s-zero': 'buildNsx',
  'ruf-scr-2025': 'buildScr',
  'starion-gsr-vr': 'buildStarion',
  'honda-s2000-ap1': 'buildS2000',
  'mazda-mx5-na': 'buildMx5',
  'ruf-ctr-1987': 'buildCtr',
};

// The source's standalone viewer owns the page. Bind its unchanged car specification to the
// game's per-instance controls and clock instead. Keep the original files available verbatim.
export async function proceduralEntries() {
  const vehicles = await readdir(source, { withFileTypes: true });
  return Object.fromEntries(vehicles.filter(entry => entry.isDirectory()).map(({ name }) => [
    `cars/${name}`, resolve(source, name, 'src/main.ts'),
  ]));
}

export const proceduralCars = {
  name: 'procedural-cars',
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/](?:main|rev)\.ts$/ }, async ({ path }) => {
      if (!path.startsWith(source + '/') && !path.startsWith(source + '\\')) return;
      let code = await readFile(path, 'utf8');
      if (/[\\/]rev\.ts$/.test(path)) {
        code = code.replace(/(export function createThrottle\([^\r\n]+)\) \{/, '$1, window, document) {');
      } else {
        const id = path.split(/[\\/]/).at(-3);
        if (Object.hasOwn(standalone, id)) {
          const paints = /^const PAINTS = (\[[\s\S]*?\n\])/m.exec(code)?.[1];
          if (!paints) throw Error(`No paint palette in ${path}`);
          return { loader: 'ts', contents: `
            import { ${standalone[id]} as build } from './car';
            import { getDisplayAnimation } from './display';
            import { beep } from './rev';
            import { standaloneSpec } from '../../../adapters/standalone';
            export const meta = { lights: false };
            export default () => standaloneSpec(${JSON.stringify(id)}, build, getDisplayAnimation, beep, ${paints});
          ` };
        }
        if (!/^startViewer\(\{/m.test(code) || !/\bcar: model\.car,/.test(code)) {
          throw Error(`Unsupported source car specification in ${path}`);
        }
        const throttle = /^import \{ createThrottle\b/m.test(code);
        code = code.replace(/^import \{ startViewer \} from .*\r?\n/m, '')
          .replace(/^import \{ createThrottle\b/m, 'import { createThrottle as sourceThrottle')
          .replace(/^startViewer\(\{/m, `export default (document, window, performance) => {
            ${throttle ? 'const createThrottle = (...args) => sourceThrottle(...args, window, document);' : ''}
            return ({`)
          .replace(/\bcar: model\.car,/, 'car: model.car, rig: model,');
        code += '\n}\nexport { meta };\n';
      }
      return { contents: code, loader: 'ts' };
    });
  },
};
