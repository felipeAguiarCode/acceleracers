import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const locations = {
  'autumn-ring-mini': { hairpin:137, woodland:510, chicane:1040 },
  'nurburgring-gp': { arena:620, dunlop:2425, schumacher:2910, chicane:4560 },
  monaco: { casino:875, hairpin:1300, portal:1568, tunnel:1750, exit:1978, harbour:2340, rascasse:2985 },
  suzuka: { esses:1065, underpass:2300, spoon:3600, bridge:4672, wheel:5355 },
};
export default async function lapRace(game, { card = 'false', circuit = 'autumn-ring-mini' }) {
  await game.waitFor(s => s.assetsReady && !s.mobileWarning, 90000);
  await game.debug('panel', false);
  await game.debug('race', { game: 'laps', circuit, course: 'free' });
  await game.debug('skipLoading');
  await game.waitFor(s => s.mode === 'arrival',90000); await game.debug('battleSkipArrival');
  await game.waitFor(s => s.mode === 'versus',90000); await game.debug('battleSkipVersus');
  await game.waitFor(s => s.mode === 'race', 90000);
  const info = await game.debug('circuit');
  assert.equal(info.id, circuit);
  const length = info.total / 3;
  assert.equal((await game.getState()).battle.rule, 'laps');
  await game.evaluate(`document.head.appendChild(Object.assign(document.createElement('style'), {id:'inspection-view', textContent:'body > *:not(#viewport) { visibility: hidden !important; }'})) && true`);
  for (const [label, d] of Object.entries({grid:4,'timing-line':length-35,...locations[circuit]})) {
    await game.debug('teleport', d, 0, 1, 0);
    await game.debug('view', { ahead: -8, up: 4.6, left: 2, lookAhead: 30, lookUp: 1 });
    if (['hairpin','dunlop','harbour','bridge','wheel'].includes(label)) await game.debug('view', { ahead: -18, up: 20, left: 9, lookAhead: 25, lookUp: 0 });
    if (label === 'harbour') await game.debug('view', {ahead:-25,left:-10,up:15,lookAhead:65,lookLeft:24,lookUp:0,road:true});
    if (label === 'wheel') await game.debug('view', {ahead:-45,left:22,up:12,lookAhead:26,lookLeft:-64,lookUp:12,road:true});
    await game.sleep(550); const file = await game.shot(label, { png: true });
    if (card === 'true' && label === ({monaco:'harbour',suzuka:'wheel'}[circuit] ?? 'timing-line')) await sharp(file).resize(480,270).webp({ quality: 84 }).toFile('dist/assets/ui/circuits/'+circuit+'.webp');
  }
  const report = { circuit, lapLength:length, samples: 0, findings: [], maxSurfaceError: 0 };
  for (let d = 0; d < length; d += 240) {
    const part = await game.debug('roadAudit', d, Math.min(length, d + 240), 16);
    report.samples += part.samples;
    report.findings.push(...part.findings);
    report.maxSurfaceError = Math.max(report.maxSurfaceError, part.maxSurfaceError);
  }
  for (const at of [1,...Object.values(locations[circuit]),...(circuit==='monaco' ? [1312,1408,2192,2432,2784,2987] : []),length,2*length,info.total-1]) {
    const part = await game.debug('roadAudit', Math.max(0, at-22), Math.min(info.total, at+22), 2);
    report.samples += part.samples; report.findings.push(...part.findings);
    report.maxSurfaceError = Math.max(report.maxSurfaceError, part.maxSurfaceError);
  }
  await writeFile(join(game.outDir, 'track-audit.json'), JSON.stringify(report, null, 2));
  console.log('Track clearance', report.samples, 'samples,', report.findings.length, 'findings', report.findings.slice(0, 3));
  await game.debug('view', null);
  await game.evaluate("document.getElementById('inspection-view')?.remove()");
  for (const lap of [1,2,3]) {
    await game.debug('teleport', lap * length - 14, 122, 3, 0);
    await game.down('KeyW');
    if (lap < 3) {
      await game.waitFor(s => s.distance > lap * length + 5 && s.mode === 'race');
      assert.equal(await game.evaluate("document.querySelector('.bh [data-k=posKm]').textContent"), (lap+1)+'/3');
      await game.shot('lap-'+(lap+1));
    } else {
      const finish = await game.waitFor(s => s.battle?.outcome);
      assert.equal(finish.battle.outcome.reason, 'goal'); assert.equal(finish.battle.outcome.winner, 0);
    }
    await game.up('KeyW');
  }
  await game.debug('race', {game:'challenge', circuit});
  assert.equal((await game.debug('circuit')).id,'coast');
  assert.deepEqual(report.findings, []);
}
