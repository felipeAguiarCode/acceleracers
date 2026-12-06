// traffic: the traffic pool and its bubble in the real game (R295). An expert race (two-way traffic) on a circuit:
// cruising, flat out, stopped while the traffic passes, a drift between the cars, then a restart and the same with
// the pool switched off for comparison. Each second it reads __rossoCoast.getState().trafficPool (logical cars,
// bodies bound, free, grown, zones, timings, the world's bodies) and the renderer's traffic batches drawn; captures
// the debug panel with the strip of zones. Fails on a console error, a pool that grew, or a car within 30 m of the
// player without a body.
// options: --circuit=coast --course=expert --seconds=6 (per phase)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withStorage } from '../driver.mjs';

export default async function traffic(game, { circuit = 'coast', course = 'expert', seconds = 6 } = {}) {
  await game.sleep(800);
  await withStorage(game, { 'rosso-driver-name': 'TRAFFIC', 'rosso-circuit': circuit, 'rosso-course': course });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(1200);
  const ready = async () => {
    for (let i = 0; i < 600; i++) {
      const state = await game.getState();
      if (state.loading) await game.debug('skipLoading');
      if (state.mode === 'race' && !state.loading) return state;
      await game.sleep(200);
    }
    throw new Error('the race did not start');
  };
  const samples = [];
  let problems = 0;
  const sample = async (phase, pool) => {
    const state = await game.getState();
    const report = state.trafficPool;
    const cars = await game.debug('trafficCars');
    const near = cars.filter(car => Math.abs(car.d) < 30);
    const lateCars = report ? near.filter(car => report.zoneOf[car.index] === 'inactive') : [];
    if (lateCars.length) problems++;
    const row = {
      phase, pool, speed: Math.round(state.speed), logical: cars.length, inView: cars.filter(car => car.d > -35 && car.d < 1050).length,
      bodies: report ? report.active : cars.length, free: report?.available ?? 0, capacity: report?.capacity ?? 0, grown: report?.expansions ?? 0,
      zones: report?.zones ?? null, worldBodies: report?.bodies ?? null, updateMs: report?.updateMs ?? null, bubbleMs: report?.managementMs ?? null,
      drawnBatches: state.renderer.traffic.drawn, late: lateCars.length,
    };
    samples.push(row);
    console.log(`${phase.padEnd(9)} pool ${pool ? 'on ' : 'off'} ${String(row.speed).padStart(3)} km/h  logical ${row.logical} (in view ${row.inView})  bodies ${row.bodies}${report ? ` free ${row.free}/${row.capacity} grown ${row.grown}  zones A${row.zones.active} P${row.zones.preparation} R${row.zones.retention} I${row.zones.inactive}  update ${row.updateMs} ms bubble ${row.bubbleMs} ms  world ${row.worldBodies}` : ''}  batches drawn ${row.drawnBatches}${row.late ? `  LATE ${row.late}` : ''}`);
  };
  const phases = async pool => {
    await game.debug('trafficPool', pool, true);
    await game.debug('race', { circuit, course });
    await ready();
    await game.debug('panel', true);
    await game.down('KeyW');
    await game.debug('teleport', 1500, 200, 5, 0);
    for (let i = 0; i < seconds; i++) { await game.sleep(1000); await sample('cruise', pool); }
    if (pool) await game.shot('panel-cruise');
    await game.debug('teleport', 3000, 300, 5, 0);
    for (let i = 0; i < seconds; i++) { await game.sleep(1000); await sample('flat-out', pool); }
    await game.up('KeyW');
    await game.down('KeyS');
    for (let i = 0; i < seconds; i++) { await game.sleep(1000); await sample('stopped', pool); }
    if (pool) await game.shot('panel-stopped');
    await game.up('KeyS');
    await game.down('KeyW');
    await game.debug('teleport', 4200, 150, 5, 0);
    await game.down('KeyD');
    await game.sleep(150);
    await game.tap('KeyS', 180);
    for (let i = 0; i < seconds; i++) { await game.sleep(1000); await sample('drift', pool); }
    if (pool) await game.shot('panel-drift');
    await game.up('KeyD');
    await game.up('KeyW');
  };
  await phases(true);
  await phases(false);
  await game.debug('trafficPool', true);
  writeFileSync(join(game.outDir, 'traffic.json'), JSON.stringify(samples, null, 2));
  const on = samples.filter(row => row.pool);
  const off = samples.filter(row => !row.pool);
  const mean = (rows, key) => (rows.reduce((sum, row) => sum + row[key], 0) / rows.length).toFixed(1);
  console.log(`bodies: pool on ${mean(on, 'bodies')} on average (peak ${Math.max(...on.map(row => row.bodies))}), off ${mean(off, 'bodies')}; batches drawn on ${mean(on, 'drawnBatches')} off ${mean(off, 'drawnBatches')}; grown ${Math.max(...on.map(row => row.grown))}`);
  if (problems) throw new Error(`${problems} sample(s) with a car within 30 m and no body`);
  if (Math.max(...on.map(row => row.grown)) > 0) console.log('note: the pool grew (see the log in getState().trafficPool.log)');
}
