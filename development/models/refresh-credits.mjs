// Refreshes dist/assets/vehicle-credits.json after car files were rewritten in place (R329/R334: textures rebuilt from
// the sources by upgrade-textures.mjs): each file entry gets its current byte size and sha256. With --report=<textures.json>
// (the report upgrade-textures.mjs writes) the modifications of every car whose maps changed also get one sentence on the
// texture rebuild, worded from what actually happened to that car (raised from the source or only re-encoded).
// R335: a car with an ULTRA traffic file (dist/assets/models/<id>-lod-ultra.glb, the LOD with 512 px maps) gets a file
// entry for it (role lod-ultra, the LOD's geometry facts) next to its player and LOD files.
// Usage: node development/models/refresh-credits.mjs [--report=development/output/cars-hd/textures.json] [--dry]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..', '..');
const flag = (name, fallback) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback;
const dry = process.argv.includes('--dry');
const creditsFile = resolve(project, 'dist', 'assets', 'vehicle-credits.json');
const credits = JSON.parse(readFileSync(creditsFile, 'utf8'));
const reportFile = flag('report', null);
const report = reportFile ? new Map(JSON.parse(readFileSync(resolve(reportFile), 'utf8')).map(entry => [entry.file, entry])) : new Map();
const MARK = 'Textures rebuilt from the source images';

let files = 0;
let changed = 0;
let notes = 0;
let ultra = 0;
for (const vehicle of credits.vehicles) {
  const lodEntry = (vehicle.files ?? []).find(entry => entry.role === 'lod' || entry.role === 'traffic');
  const ultraUrl = lodEntry?.url.replace(/-lod\.glb$/, '-lod-ultra.glb');
  if (ultraUrl && ultraUrl !== lodEntry.url && existsSync(resolve(project, 'dist', ultraUrl.replace(/^\//, ''))) && !vehicle.files.some(entry => entry.url === ultraUrl)) {
    vehicle.files.splice(vehicle.files.indexOf(lodEntry) + 1, 0, { ...lodEntry, url: ultraUrl, role: 'lod-ultra' });
    ultra++;
  }
  let raised = 0;
  let recoded = 0;
  for (const entry of vehicle.files ?? []) {
    const file = resolve(project, 'dist', entry.url.replace(/^\//, ''));
    if (!existsSync(file)) { console.warn(`missing ${entry.url}`); continue; }
    const bytes = readFileSync(file);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    files++;
    if (entry.bytes !== bytes.length || entry.sha256 !== sha256) changed++;
    entry.bytes = bytes.length;
    entry.sha256 = sha256;
    const done = report.get(entry.url.split('/').pop());
    if (done) { raised += done.raised; recoded += done.recoded; }
  }
  if ((raised || recoded) && typeof vehicle.modifications === 'string' && !vehicle.modifications.includes(MARK)) {
    vehicle.modifications += raised
      ? ` ${MARK} (2026): maps raised up to 1024 px (traffic LOD 256 px) where the source is larger, all re-encoded as WebP at quality 95.`
      : ` ${MARK} (2026): maps re-encoded as WebP at quality 95 (the source maps are no larger than before).`;
    notes++;
  }
}
console.log(`${files} files, ${changed} with a new size/sha256, ${notes} modifications noted, ${ultra} ULTRA traffic files added${dry ? ' (dry run)' : ''}`);
/** The file was written with Python's json module: keep its float spelling (1e-05, not 0.00001 or 1e-5) so a refresh
 *  only shows the sizes, the hashes and the notes in a diff. */
const pythonFloats = text => text.replace(/(?<=[\s,[:])(-?)(\d+(?:\.\d+)?(?:e[+-]?\d+)?)(?=[\s,\]}])/g, (match, sign, digits) => {
  const value = Number(digits);
  if (!value || !/[.e]/.test(digits) || (value >= 1e-4 && value < 1e16)) return match;
  const [mantissa, exponent] = value.toExponential().split('e');
  const power = Number(exponent);
  return `${sign}${mantissa}e${power < 0 ? '-' : '+'}${String(Math.abs(power)).padStart(2, '0')}`;
});
if (!dry) writeFileSync(creditsFile, `${pythonFloats(JSON.stringify(credits, null, 2))}\n`);
