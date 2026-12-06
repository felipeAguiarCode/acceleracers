// crash: the Burnout-style crashes (R338). A CHALLENGE run on the coast with traffic: FPS cruising, then
// __rossoDebug.rearEnd puts the player 14 m behind the next car of its way at --kmh (240: past the R199 crash cam's
// 200 km/h) and the shots follow the wreck (thrown, tumbling, landing, sliding); then a glancing hit at --slow km/h,
// offset --offset m (a nudge or a spin). Reports __rossoDebug.wrecks() and the renderer's wreck and body stats at each
// shot, and the FPS with wrecks on the road.
// options: --circuit=coast --at=1500 --kmh=240 --slow=150 --offset=1.3
import { startRace } from '../driver.mjs';

export default async function crash(game, { circuit = 'coast', at = 1500, kmh = 240, slow = 150, offset = 1.3 } = {}) {
  await startRace(game, { circuit, course: 'normal' });
  await game.down('KeyW');
  await game.debug('teleport', Number(at), 200, 5, 2.05);
  await game.sleep(1500);
  // The JS of each frame (the game loop runs in a requestAnimationFrame callback), to tell a CPU cost from a GPU one.
  await game.evaluate(`(() => {
    if (window.__frameCost) return;
    const raf = window.requestAnimationFrame.bind(window);
    const cost = window.__frameCost = { total: 0, frames: 0, worst: 0 };
    window.requestAnimationFrame = cb => raf(t => { const t0 = performance.now(); cb(t); const d = performance.now() - t0; cost.total += d; cost.frames++; cost.worst = Math.max(cost.worst, d); });
  })()`);
  const frameCost = async (label, ms) => {
    await game.evaluate(`Object.assign(window.__frameCost, { total: 0, frames: 0, worst: 0 })`);
    const fps = await game.fps(ms);
    const cost = await game.evaluate(`window.__frameCost`);
    console.log(label, fps, `js ${(cost.total / Math.max(1, cost.frames)).toFixed(2)} ms/frame (worst ${cost.worst.toFixed(1)})`);
  };
  await frameCost('fps-cruise', 2500);
  const look = async (label) => {
    const wrecks = await game.debug('wrecks');
    const stats = await game.evaluate(`(() => { const r = window.__rossoCoast.getState().renderer; return r ? { wrecks: r.wrecks, body: r.body } : null; })()`);
    console.log(label, JSON.stringify({ wrecks, stats }));
    await game.shot(label);
  };
  const hit = await game.debug('rearEnd', Number(kmh), 0);
  console.log('rear-end', JSON.stringify(hit));
  // The first half second, sampled in the page: the player's speed and gap to the car hit, and when it takes off.
  const track = await game.evaluate(`(async () => {
    const out = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 450) {
      const s = window.__rossoCoast.getState();
      const w = window.__rossoDebug.wrecks()[0];
      out.push(Math.round(performance.now() - t0) + 'ms ' + Math.round(s.speed) + 'km/h ' + (w ? w.mode + ' h' + w.height : '-'));
      await new Promise(r => requestAnimationFrame(r));
    }
    return out.join(' | ');
  })()`);
  console.log('first-450ms', track);
  await game.sleep(20);
  await look('hard-1-takeoff');
  await game.sleep(200);
  await look('hard-2-flight');
  await game.sleep(400);
  await look('hard-3-tumble');
  await game.sleep(700);
  await look('hard-4-landed');
  await frameCost('fps-wrecks', 2000);
  await look('hard-5-slide');
  await game.sleep(1500);
  const glance = await game.debug('rearEnd', Number(slow), Number(offset));
  console.log('glancing', JSON.stringify(glance));
  await game.sleep(150);
  await look('glance-1');
  await game.sleep(450);
  await look('glance-2');
  await game.sleep(1200);
  await look('glance-3');
  await frameCost('fps-after', 2000);
  await game.up('KeyW');
  console.log('state', JSON.stringify(await game.getState().then(s => ({ mode: s.mode, speed: Math.round(s.speed), collisions: s.collisions }))));
  for (const entry of game.logs()) if (/Shader Error|ERROR:|CONTEXT_LOST/.test(entry.text)) console.log('log', entry.level, entry.text.slice(0, 900));
}
