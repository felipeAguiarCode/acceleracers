// Rendered road and vehicle-clearance audit. Example: track-audit --circuit=kurotake --step=16 --at=6595,6960
// Taxi Rush: --taxi=true --route=LRRL chooses a branch at each fork before sweeping the corresponding route.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default async function trackAudit(game, { circuit, step = '16', at = '', taxi = 'false', route = '' } = {}) {
  if (!circuit) throw new Error('Specify --circuit=<id>');
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('race', { game: taxi === 'true' ? 'taxi' : 'challenge', circuit, course: 'free' });
  await game.debug('skipLoading');
  const state = await game.waitFor(s => s.mode === 'race' || (s.mode === 'countdown' && !s.loading), 90000);
  if (state.mode === 'countdown') {
    await game.debug('auditStart');
    await game.waitFor(s => s.mode === 'race', 90000);
  }
  const info = await game.debug('circuit');
  assert.equal(info.id, circuit);
  const forks = state.heartRoute ?? [];
  const choices = String(route || 'L'.repeat(forks.length)).toUpperCase();
  assert.ok(choices.length === forks.length && /^[LR]*$/.test(choices), 'Use one L or R per fork');
  for (const [index, fork] of forks.entries()) {
    await game.debug('teleport', fork.chooseAt + 1, 0, 1, choices[index] === 'R' ? 4 : -4);
  }
  await game.debug('teleport', 0, 0, 1, 0);
  const ranges = [];
  for (let start = 0; start < info.total; start += 480) {
    ranges.push([start, Math.min(info.total, start + 480), Number(step)]);
  }
  for (const point of String(at).split(',').filter(Boolean).map(Number)) {
    assert.ok(Number.isFinite(point) && point >= 0 && point <= info.total, `Invalid inspection point ${point}`);
    ranges.push([Math.max(0, point - 32), Math.min(info.total, point + 32), 3]);
  }
  const report = { circuit, route: choices, samples: 0, maxSurfaceError: 0, minGrade: Infinity, maxGrade: -Infinity, findings: [] };
  for (const range of ranges) {
    const reading = await game.debug('roadAudit', ...range);
    report.samples += reading.samples;
    report.maxSurfaceError = Math.max(report.maxSurfaceError, reading.maxSurfaceError);
    report.minGrade = Math.min(report.minGrade, reading.minGrade);
    report.maxGrade = Math.max(report.maxGrade, reading.maxGrade);
    report.findings.push(...reading.findings);
  }
  const file = join(game.outDir, 'track-audit.json');
  writeFileSync(file, JSON.stringify(report, null, 2));
  const unexpected = report.findings.filter(finding => !finding.planned);
  console.log(circuit, choices || 'single route', report.samples, 'probes;', unexpected.length, 'unexpected findings;', file);
  if (unexpected.length) console.log(unexpected.slice(0, 8));
  for (const [i, finding] of unexpected.slice(0, 6).entries()) {
    await game.debug('teleport', Math.max(0, finding.distance - 14), 0, 1, 0);
    await game.sleep(300);
    await game.shot(`finding-${i + 1}-${Math.round(finding.distance)}m`);
  }
  assert.equal(unexpected.length, 0, `Review findings in ${file}`);
}
