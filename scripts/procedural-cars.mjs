import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('source-assets/procedural-cars/vehicles');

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
