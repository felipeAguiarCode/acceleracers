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
  'lamborghini-huracan': 'buildHuracan',
  'lamborghini-aventador': 'buildAventador',
  'lamborghini-diablo': 'buildDiablo',
  'lamborghini-gallardo': 'buildGallardo',
  'lamborghini-murcielago': 'buildMurcielago',
  'eclipse-1995': 'buildEclipse',
  'impreza-wrx': 'buildWRX',
  'rx7-veilside': 'buildRX7',
  'skyline-r32': 'buildR32',
  'skyline-r33': 'buildR33',
  'charger-1970': 'buildCharger',
  'civic-ek9': 'buildCivic',
  'fusca-1967': 'buildBeetle',
  'uno-mille': 'buildUno',
  'bmw-m3-gtr-e46': 'buildM3',
  'alpine-vision-gt': 'buildAlpine',
  'mercedes-amg-vision-gt': 'buildVision',
  'lambo-v12-vision-gt': 'buildV12',
  'mazda-lm55-vision-gt': 'buildLM55',
  'mclaren-ultimate-vision-gt': 'buildMcLaren',
  'peugeot-l750r-vision-gt': 'buildL750R',
  'celero-gt': 'buildCeleroGT',
  chicane: 'buildChicane',
  hollowback: 'buildHollowback',
  'porsche-917-rsai': 'build917RSAI',
  'twin-mill': 'buildTwinMill',
};
const visionCockpitRig = `{
  ...rig, openDoors: rig.openCockpit, openHood: rig.openEngine, openTrunk: rig.openFront,
  openSpoiler: rig.raiseSpoiler, setWing: rig.setVane, switchGlass: rig.setScreen,
  setWindows: amount => rig.setScreen(!amount), setScreen: undefined,
}`;
// These viewers switch the engine lid at once and leave the front hubs to the game. The adapter's helpers animate the
// authored end poses and steer whichever wheel set is mounted.
const collectorRig = (doors, extra = '') => `{
  ...rig, openDoors: rig.${doors}, openHood: easeLid(rig.car, rig.setHood), openSpoiler: rig.raiseSpoiler,
  setWing: rig.setKit, switchGlass: rig.setScreen, setWindows: amount => rig.setScreen(!amount), setScreen: undefined,${extra}
}`;
const steeredHubs = ' ...steerHubs(rig.car, rig.setWheels),';
const studioRig = {
  'bmw-m3-gtr-e46': 'rig',
  'alpine-vision-gt': `{
    ...rig, openDoors: rig.openCockpit, openHood: rig.openEngine, openTrunk: rig.openFront,
    openSpoiler: rig.openBrakes, setWing: rig.setVane, switchGlass: rig.setScreen, setWindows: amount => rig.setScreen(!amount),
  }`,
  'mercedes-amg-vision-gt': `{
    ...rig, openDoors: rig.openCockpit, openHood: rig.openEngine,
    openSpoiler: rig.raiseSpoiler, setWing: rig.setVane, switchGlass: rig.setScreen, setWindows: amount => rig.setScreen(!amount),
  }`,
  'lambo-v12-vision-gt': visionCockpitRig,
  'mazda-lm55-vision-gt': visionCockpitRig,
  'mclaren-ultimate-vision-gt': visionCockpitRig,
  'peugeot-l750r-vision-gt': visionCockpitRig,
  'celero-gt': collectorRig('openCell'),
  'porsche-917-rsai': collectorRig('openCell'),
  chicane: collectorRig('openDoors', steeredHubs),
  hollowback: collectorRig('openDoors', steeredHubs),
  'twin-mill': `{
    ...rig, openDoors: rig.setCanopy, openHood: amount => rig.setIntakeClosed(!amount), openSpoiler: rig.raiseSpoiler,
    setWing: rig.setKit, switchGlass: rig.setGlazing, setWindows: amount => rig.setGlazing(!amount),${steeredHubs}
  }`,
};
export const studioPalette = (id, code) => studioRig[id] ? /^const PAINTS = (\[[\s\S]*?\n\])/m.exec(code)?.[1] : undefined;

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
    build.onLoad({ filter: /[\\/]src[\\/](?:main|rev|trim)\.ts$/ }, async ({ path }) => {
      if (!path.startsWith(source + '/') && !path.startsWith(source + '\\')) return;
      const id = path.split(/[\\/]/).at(-3);
      if (id === 'jaguar-vision-gt-coupe') return;
      const trim = /[\\/]trim\.ts$/.test(path);
      if (trim && id !== 'rx7-veilside') return;
      let code = await readFile(path, 'utf8');
      if (trim) {
        // The authored canvas is identical. Create it once per mounted car so the palette can load
        // without a DOM and disposing the player leaves the rival's vent material intact.
        const shared = 'const weave = honeycomb()';
        const duct = 'function extractor(g: T.Group, f: Finish, s: number, rear: boolean) {';
        if (!code.includes(shared) || !code.includes(duct)) throw Error(`Unsupported duct material in ${path}`);
        code = code.replace(shared, 'const weaveByFinish = new WeakMap<Finish, ReturnType<typeof honeycomb>>()')
          .replace(duct, `${duct}\n  let weave = weaveByFinish.get(f)\n  if (!weave) { weave = honeycomb(); weaveByFinish.set(f, weave) }`);
      } else if (/[\\/]rev\.ts$/.test(path)) {
        code = code.replace(/(export function createThrottle\([^\r\n]+)\) \{/, '$1, window, document) {');
      } else {
        if (Object.hasOwn(standalone, id)) {
          const paints = /^const PAINTS = (\[[\s\S]*?\n\])/m.exec(code)?.[1];
          if (!paints) throw Error(`No paint palette in ${path}`);
          const patrol = id === 'lamborghini-aventador';
          const display = id !== 'fusca-1967' && !studioRig[id];
          return { loader: 'ts', contents: `
            import { ${standalone[id]} as factory } from './car';
            ${display ? "import { getDisplayAnimation } from './display';" : ''}
            import { beep${patrol ? ', setSiren' : ''} } from './rev';
            import { easeLid, standaloneSpec, steerHubs } from '../../../adapters/standalone';
            export const meta = { lights: false };
            const build = ${studioRig[id] ? `() => { const rig = factory(); return ${studioRig[id]}; }` : 'factory'};
            export default () => standaloneSpec(${JSON.stringify(id)}, build, ${display ? 'getDisplayAnimation' : 'undefined'}, beep, ${paints}${patrol ? ', setSiren' : ''});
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
