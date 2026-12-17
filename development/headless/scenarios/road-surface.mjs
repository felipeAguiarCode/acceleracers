// Compare dry and wet asphalt with identical camera positions, with optional 1080p frame timings.
// --circuit=kurotake --at=2100,6700 --shelteredAt=6700 --time=night,day,cycle --qualities=high,low,ultra --samples=4 --car=toyota-ae86
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stats } from './bench.mjs';
import { waitForRaceStart, withStorage } from '../driver.mjs';

async function enter(game, circuit, mode, car) {
  await game.debug('race', { circuit, game: mode, course: 'free', car });
  await game.debug('skipLoading');
  const state = await waitForRaceStart(game);
  assert.equal((await game.debug('circuit')).id, circuit);
  if (car) assert.equal(state.car, car);
}

export default async function roadSurface(game, { circuit = 'kurotake', at = '2100', time = 'night', qualities = 'high',
  samples = '0', mode = 'challenge', view = 'chase', car, swap, cover = 'true', step = '0', drive = 'false', shelteredAt = '' } = {}) {
  const report = [];
  const points = String(at).split(',').map(Number);
  const times = String(time).split(',');
  const sheltered = new Set(String(shelteredAt).split(',').filter(Boolean).map(Number));
  const steps = Number(samples) > 0 ? ['dry', 'wet', 'wet', 'dry'] : ['dry', 'wet'];
  for (const quality of String(qualities).split(',')) {
    await withStorage(game, { 'rosso-driver-name': 'ROAD TEST', 'rosso-quality': quality, 'rosso-track-lighting': 'night', 'rosso-race-weather': 'dry' });
    await game.waitFor(s => s.assetsReady, 90000);
    await enter(game, circuit, mode, car);
    await game.debug('load', Number(step), false);
    if (cover === 'true') {
      await game.evaluate(`document.head.append(Object.assign(document.createElement('style'), {
        textContent: 'body:has(#garage.hidden) > :not(#viewport) { visibility: hidden !important; }'
      }));`);
    }
    for (const timeOfDay of times) for (const distance of points) {
      await game.debug('lighting', timeOfDay);
      await game.debug('teleport', distance, 0, 1, 0);
      if (['laps', 'sp', 'race'].includes(mode)) await game.debug('setGap', -35);
      const angle = view === 'side'
        ? { ahead: -4, up: 2, left: 4.5, lookAhead: 24, road: true }
        : { ahead: -6, up: 2.5, left: 0, lookAhead: 24, road: true };
      await game.debug('view', angle);
      for (const [index, surface] of steps.entries()) {
        const choice = surface === 'wet' ? 'rain' : 'dry';
        await game.debug('weather', choice);
        await game.sleep(700);
        const { roadSurface: asphalt, weather, calls, memory } = (await game.getState()).renderer;
        assert.equal(asphalt.wet, surface === 'wet' && circuit !== 'ghostline');
        if (asphalt.reflected) assert.ok(Math.max(...asphalt.size) <= (quality === 'ultra' ? 640 : 512));
        if (quality === 'low' || surface === 'dry' || Number(step) >= 4 && quality === 'high') assert.equal(asphalt.reflected, false);
        assert.equal(weather.drops > 0, choice === 'rain' && !sheltered.has(distance));
        if (sheltered.has(distance)) assert.equal(asphalt.reflected, false);
        assert.equal(await game.evaluate(`localStorage.getItem('rosso-race-weather')`), choice);
        if (index < 2) await game.shot(`${circuit}-${distance}-${timeOfDay}-${quality}-${surface}`);
        const timing = Number(samples) > 0 ? await game.evaluate(`new Promise(resolve => {
          const frames = [], until = performance.now() + ${Number(samples) * 1000};
          let last;
          function tick(now) {
            if (last !== undefined) frames.push(now - last);
            last = now;
            if (now < until) requestAnimationFrame(tick); else resolve(frames);
          }
          requestAnimationFrame(tick);
        })`) : [];
        const result = { circuit, quality, distance, timeOfDay, calls, textures: memory.textures, weather, ...asphalt, ...(timing.length ? stats(timing) : {}) };
        report.push(result);
        console.log(JSON.stringify(result));
      }
    }
    if (drive === 'true') {
      await game.debug('lighting', 'night');
      await game.debug('view', null);
      await game.debug('weather', 'rain');
      await game.debug('teleport', points[0], 125, 3, 0);
      await game.debug('drive', { throttle: 0, brake: 0.85, steer: -0.4, handbrake: false });
      await game.waitFor(s => s.distance > points[0] + 4 && s.renderer.roadSurface.wet && s.renderer.weather.spray);
      await game.shot(`${circuit}-${quality}-wet-braking`);
      await game.debug('drive', { throttle: 1, brake: 0, steer: -0.65, handbrake: true });
      await game.sleep(500);
      await game.shot(`${circuit}-${quality}-wet-turning`);
      await game.debug('drive', null);
      await game.debug('weather', 'dry');
      await game.waitFor(s => !s.renderer.weather.spray && s.renderer.weather.drops === 0);
    }
    if (swap) {
      if (quality === 'high' && Number(step) < 4) {
        await game.debug('weather', 'rain');
        await game.debug('load', 4, false);
        await game.waitFor(s => s.renderer.roadSurface.wet && !s.renderer.roadSurface.reflected);
        await game.debug('load', Number(step), false);
      }
      const before = (await game.getState()).renderer;
      let lastTextures;
      for (let i = 0; i < 2; i++) {
        await enter(game, swap, 'challenge');
        await game.debug('weather', 'rain');
        await game.sleep(500);
        const state = (await game.getState()).renderer;
        if (swap === 'ghostline') assert.equal(state.roadSurface.wet, false);
        await enter(game, circuit, mode, car);
        await game.debug('teleport', points[0], 0, 1, 0);
        await game.debug('weather', 'dry');
        await game.sleep(500);
        const { memory } = (await game.getState()).renderer;
        console.log('textures after circuit swap', i + 1, before.memory.textures, memory.textures);
        if (lastTextures !== undefined) assert.equal(memory.textures, lastTextures, 'Texture count stabilizes after returning to the same circuit');
        lastTextures = memory.textures;
      }
      await game.debug('weather', 'rain');
      await game.navigate();
      await game.waitFor(s => s.assetsReady);
      assert.equal((await game.getState()).renderer.weather.choice, 'rain');
    }
  }
  writeFileSync(join(game.outDir, 'road-surface.json'), JSON.stringify(report, null, 2));
  assert.deepEqual(game.errors(), []);
}
