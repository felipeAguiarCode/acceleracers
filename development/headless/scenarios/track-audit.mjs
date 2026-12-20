// Rendered road and vehicle-clearance audit. Example: track-audit --circuit=kurotake --step=16 --at=6595,6960
// --circuits=coast,kurotake runs a batch. --at=features refines seams, portals and tight apexes. --viewAt=preview uses the circuit preview point.
// Race: --race=true audits the lap circuit in an active duel.
// --gameType=sp|race checks a point-to-point duel. --viewAt=<metres> photographs both road and verge while driving.
// Taxi Rush: --taxi=true --route=LRRL chooses a branch at each fork before sweeping the corresponding route.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { placeForPhoto, waitForRaceStart, withStorage } from '../driver.mjs';

async function visibleRouteDetails(game, choices) {
  const sites = await game.evaluate(`(() => {
    const sites = [];
    window.__rossoDebug.three().scene.traverse(node => {
      if (node.userData.stageDetails) sites.push(...node.userData.stageDetails);
    });
    return sites;
  })()`);
  return sites.filter(site => !choices || site.column === [...choices.slice(0, site.stage - 1)].filter(choice => choice === 'R').length);
}

export default async function trackAudit(game, { circuit, circuits, step = '16', at = '', viewAt = '', taxi = 'false', race = 'false', gameType, route = '', batch = false, quality, reuse = false } = {}) {
  if (quality) await withStorage(game, { 'rosso-quality': quality, 'rosso-driver-name': 'VISTORIA' });
  if (circuits) {
    const errors = [];
    for (const id of String(circuits).split(',')) {
      const outDir = join(game.outDir, id);
      mkdirSync(outDir, { recursive: true });
      try {
        await trackAudit({ ...game, outDir, shot: (name, options) => game.shot(`${id}/${name}`, options) }, {
          circuit: id, step, at, viewAt, taxi, race, gameType, route,
        });
      } catch (error) {
        errors.push(new Error(id, { cause: error }));
        console.log(id, error.message);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Some circuits require review');
    return;
  }
  if (!circuit) throw new Error('Specify --circuit=<id>');
  if (route === 'all' && taxi === 'true') {
    const errors = [];
    for (const path of ['LLLL','LLLR','LLRL','RLLR','LRRL','RRLR','RRRL','RRRR']) {
      try {
        await trackAudit(game, { circuit, step, at, viewAt: path === 'LLLL' ? viewAt : '', taxi, race, route: path, batch: true, reuse: path !== 'LLLL' });
      } catch (error) {
        errors.push(error);
        console.log(circuit, path, error.message);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Some branches require review');
    return;
  }
  const ready = await game.waitFor(state => state.assetsReady, 90000);
  if (ready.mobileWarning) await game.press('Enter');
  const mode = gameType ?? (race === 'true' ? 'laps' : taxi === 'true' ? 'taxi' : 'challenge');
  if (!(reuse && ready.mode === 'race' && (await game.debug('circuit')).id === circuit)) {
    await game.debug('race', { game: mode, circuit, course: 'free' });
    await game.debug('skipLoading');
  }
  const state = await waitForRaceStart(game);
  const info = await game.debug('circuit');
  assert.equal(info.id, circuit);
  const forks = state.heartRoute ?? [];
  const choices = String(route || 'L'.repeat(forks.length)).toUpperCase();
  assert.ok(choices.length === forks.length && /^[LR]*$/.test(choices), 'Use one L or R per fork');
  if (forks.length) await game.debug('auditBranches', choices);
  await game.debug('teleport', 0, 0, 1, 0);
  const ranges = [];
  for (let start = 0; start < info.total; start += 480) {
    ranges.push([start, Math.min(info.total, start + 480), Number(step)]);
  }
  const automatic = at === 'seams' || at === 'features';
  const apexes = at === 'features' ? await game.debug('curveApexes') : [];
  const details = at === 'features' ? await visibleRouteDetails(game, choices) : [];
  const kinds = [...new Set(details.map(site => site.kind))];
  const stages = [...new Set(details.map(site => site.stage))];
  const structure = new Set(['scenicLookout', 'stoneRetainingWall', 'marshalPost', 'railSignal', 'freightStack', 'acousticScreen', 'tunnelSafetyPanel']);
  const byStage = stages.map(stage => details.find(site => site.stage === stage && structure.has(site.kind)) ?? details.find(site => site.stage === stage));
  const examples = [...new Set([...byStage, ...kinds.map(kind => details.find(site => site.kind === kind))])];
  const extra = automatic ? [...new Set([...info.stageStarts, ...info.portals, ...info.dividers, ...apexes, ...examples.map(site => site.distance)])].filter(point => point >= 0 && point <= info.total)
    : String(at).split(',').filter(Boolean).map(Number);
  for (const point of extra) {
    assert.ok(Number.isFinite(point) && point >= 0 && point <= info.total, `Invalid inspection point ${point}`);
    ranges.push([Math.max(0, point - 32), Math.min(info.total, point + 32), 3]);
  }
  const report = { circuit, route: choices, samples: 0, maxSurfaceError: 0, minGrade: Infinity, maxGrade: -Infinity, findings: [],
    ...(at === 'features' ? { stageDetails: { count: details.length, kinds, stages, examples } } : {}) };
  for (const range of ranges) {
    const reading = await game.debug('roadAudit', ...range);
    report.samples += reading.samples;
    report.maxSurfaceError = Math.max(report.maxSurfaceError, reading.maxSurfaceError);
    report.minGrade = Math.min(report.minGrade, reading.minGrade);
    report.maxGrade = Math.max(report.maxGrade, reading.maxGrade);
    report.findings.push(...reading.findings);
  }
  const file = join(game.outDir, batch ? 'track-audit-' + choices + '.json' : 'track-audit.json');
  if (batch && (choices === 'LLLL' || choices === 'RRRR')) {
    await game.debug('panel', false);
    for (const offset of [-38, 112]) {
      await game.debug('teleport', forks[1].chooseAt + offset, 50, 2, 0);
      await game.debug('view', { ahead: -12, up: offset < 0 ? 4 : 13, left: 3, lookAhead: 40, road: true });
      await game.sleep(350);
      await game.shot(choices + '-fork-' + offset);
    }
    await game.debug('view', null);
  }
  writeFileSync(file, JSON.stringify(report, null, 2));
  if (viewAt !== '') {
    const distance = viewAt === 'divider' && info.dividers.length ? info.dividers[0] - 42
      : ['preview', 'divider'].includes(viewAt) ? Math.round(info.total * info.previewShare[0]) : Number(viewAt);
    await game.debug('panel', false);
    await game.evaluate(`document.head.append(Object.assign(document.createElement('style'), {
      textContent: 'body:has(#garage.hidden) > :not(#viewport) { visibility: hidden !important; }'
    })) && true`);
    for (const [tag, side, height] of [['road', -2.7, 3.6], ['verge', 6.7, 8.4]]) {
      await placeForPhoto(game, distance, 55, 2, 0);
      await game.debug('view', { ahead: -11, up: height, left: side, lookAhead: 28, road: true });
      await game.down('KeyW');
      try { await game.waitFor(s => s.mode === 'race' && s.distance > distance + 1); }
      finally { await game.up('KeyW'); }
      await game.shot(tag);
    }
    if (details.length) {
      const interest = details.filter(site => structure.has(site.kind));
      const near = (interest.length ? interest : details).reduce((a, b) => Math.abs(a.distance - distance) <= Math.abs(b.distance - distance) ? a : b);
      await placeForPhoto(game, near.distance - 20, 0, 1, 0);
      await game.debug('view', { ahead: -4, up: 4.5, left: Math.sign(near.lateral) * 4.2, lookAhead: 28, lookLeft: near.lateral * .76, road: true });
      await game.sleep(500);
      await game.shot(`detail-${near.kind}`);
    }
    await game.debug('view', null);
  }
  const unexpected = report.findings.filter(finding => !finding.planned);
  console.log(circuit, choices || 'single route', report.samples, 'probes;', unexpected.length, 'unexpected findings;', file);
  if (unexpected.length) console.log(unexpected.slice(0, 8));
  for (const [i, finding] of unexpected.slice(0, 6).entries()) {
    await game.debug('teleport', Math.max(0, finding.distance - 14), 0, 1, 0);
    await game.sleep(300);
    await game.shot(`finding-${i + 1}-${Math.round(finding.distance)}m`);
  }
  assert.equal(unexpected.length, 0, `Review findings in ${file}`);
  if (at === 'features') assert.equal(stages.length, info.lapLength ? 1 : info.stageStarts.length, `Procedural details in every physical stage of ${file}`);
}
