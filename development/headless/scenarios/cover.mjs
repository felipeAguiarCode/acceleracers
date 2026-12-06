// cover: the goal magazine cover (src/ui/coverShot.ts) filled with the longest names in the game, both magazines, checked
// for text clipped by the cover's edges (R285: "ANGLE" of STREET ANGLE ran off the right edge). The module is bundled
// from src with esbuild and mounted on the game page, so the page's fonts and styles apply; run `npm run build` first
// so dist has the current CSS.
// options: --cases=<json file> (list of { tag, style: 'jp'|'us', data: CoverData }) to try other texts
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { clippedText } from '../driver.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const base = { photo: './assets/sky/milkyway.jpg', bestDrift: 900, record: true };
const long = { ...base, rank: 'A', score: 9999999, driver: 'WWWWWWWW', brand: 'Lamborghini', car: 'Countach 25th Anniversary', circuit: 'HANAFUBUKI TOUGE', drift: 99999, maxMultiplier: 12, style: 'SSS' };
const short = { ...base, rank: 'S', score: 152340, driver: 'GUEST', brand: 'Ferrari', car: 'F40', circuit: 'COSTA ROSSA', drift: 4210, maxMultiplier: 6, style: 'SS' };
const battle = { ...base, rank: 'S', score: 52340, driver: 'MMMMMMMM', brand: 'Nissan', car: 'Skyline GT-R V-spec II (R34)', circuit: 'MIDNIGHT MIAMI', drift: 2210, maxMultiplier: 4, style: '', record: false,
  // R339: the longest headlines of the roster now (AGENT NITRO II left the game): AGENT WHEEL in Japanese, NAMELESS LEADER.
  headline: { jp: ['エージェント・ホイール撃破', 'NAMELESS LEADER GOES DOWN'], us: ['TROUBLE & DOUBLE DOWN', 'MMMMMMMM beats KAI & JIN on Neon Highway'] } };
const CASES = ['jp', 'us'].flatMap(style => [{ tag: `${style}-short`, style, data: short }, { tag: `${style}-long`, style, data: long }, { tag: `${style}-battle`, style, data: battle }]);

export default async function cover(game, { cases } = {}) {
  const list = cases ? JSON.parse(readFileSync(resolve(cases), 'utf8')) : CASES;
  const bundle = await build({ entryPoints: [join(root, 'src', 'ui', 'coverShot.ts')], bundle: true, format: 'iife', globalName: 'CoverLab', write: false, logLevel: 'silent' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(1500);
  await game.evaluate(`${bundle.outputFiles[0].text}; true`);
  let clippedTotal = 0;
  for (const item of list) {
    // The cover's first random() picks the magazine: pin it.
    await game.evaluate(`(async () => {
      const seq = [${item.style === 'jp' ? 0.1 : 0.9}, 0.01]; let i = 0;
      window.__coverLab = CoverLab.createCoverShot(document.getElementById('cover-overlay'), () => seq[Math.min(i++, seq.length - 1)]);
      window.__coverLab.show(${JSON.stringify(item.data)}, () => {});
      await new Promise(r => setTimeout(r, 1300));
    })()`);
    const clipped = await clippedText(game, '#cover-overlay .mc-cover', { untilt: ['#cover-overlay .mc-stage'] });
    const barcode = await game.evaluate(`(() => { const c = document.querySelector('#cover-overlay .mc-cover').getBoundingClientRect(); return [...document.querySelectorAll('#cover-overlay .mc-barcode')].some(b => b.getBoundingClientRect().right > c.right + 0.5); })()`);
    if (barcode) clipped.push('barcode runs past the right edge');
    clippedTotal += clipped.length;
    console.log(item.tag, clipped.length ? `\n  ${clipped.join('\n  ')}` : 'ok');
    await game.shot(`cover-${item.tag}`);
    await game.evaluate('window.__coverLab.hide(); true');
    await game.sleep(300);
  }
  if (clippedTotal) throw new Error(`${clippedTotal} clipped texts on the cover`);
}
