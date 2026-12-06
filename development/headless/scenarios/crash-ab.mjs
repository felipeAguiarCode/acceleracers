// crash-ab (R338): the same crash measured on two builds, for a before/after FPS comparison. Uses only what both
// builds have (__rossoDebug.teleport and rearEnd, from R199): a CHALLENGE on the coast with traffic, FPS cruising,
// then a rear-end at --kmh past the crash cam's 200 km/h, FPS while the crash plays out and after it. Each window
// also gives the JS of each frame (the game loop's requestAnimationFrame callback), to tell CPU from GPU.
// Point --url at the build to measure (e.g. a build of the source before R338 served on another port) and alternate
// the runs (A, B, A, B) at the same hour: a lone pair says little on a shared GPU.
// options: --circuit=coast --at=1500 --kmh=240 --hits=2
import { startRace } from '../driver.mjs';

export default async function crashAb(game, { circuit = 'coast', at = 1500, kmh = 240, hits = 2 } = {}) {
  await startRace(game, { circuit, course: 'normal' });
  await game.down('KeyW');
  await game.debug('teleport', Number(at), 200, 5, 2.05);
  await game.sleep(1500);
  await game.evaluate(`(() => {
    if (window.__frameCost) return;
    const raf = window.requestAnimationFrame.bind(window);
    const cost = window.__frameCost = { total: 0, frames: 0, worst: 0 };
    window.requestAnimationFrame = cb => raf(t => { const t0 = performance.now(); cb(t); const d = performance.now() - t0; cost.total += d; cost.frames++; cost.worst = Math.max(cost.worst, d); });
  })()`);
  const window_ = async (label, ms) => {
    await game.evaluate(`Object.assign(window.__frameCost, { total: 0, frames: 0, worst: 0 })`);
    const fps = await game.fps(ms);
    const cost = await game.evaluate(`window.__frameCost`);
    const js = cost.total / Math.max(1, cost.frames);
    console.log(label, fps, `js ${js.toFixed(2)} ms/frame (worst ${cost.worst.toFixed(1)})`);
    return { fps, js };
  };
  const out = { cruise: await window_('fps-cruise', 2500), crash: [], after: [] };
  for (let i = 0; i < Number(hits); i++) {
    const hit = await game.debug('rearEnd', Number(kmh));
    // The hit lands within half a second: the speed falls (the rules' speed loss) and the crash cam starts.
    const landed = await game.evaluate(`(async () => {
      const t0 = performance.now();
      let cam = false;
      while (performance.now() - t0 < 1500) {
        const s = window.__rossoCoast.getState();
        cam = cam || !!s.renderer?.body?.crash;
        if (s.speed < ${Number(kmh) * 0.6}) return { ms: Math.round(performance.now() - t0), speed: Math.round(s.speed), cam };
        await new Promise(r => requestAnimationFrame(r));
      }
      return { ms: null, cam };
    })()`);
    await game.sleep(150);
    const cam = await game.evaluate(`!!window.__rossoCoast.getState().renderer?.body?.crash`);
    console.log(`hit ${i + 1}`, hit ? 'placed' : 'no car ahead', 'landed', JSON.stringify(landed), 'crash cam', landed.cam || cam);
    if (!landed.ms) throw new Error(`hit ${i + 1} did not land`);
    out.crash.push(await window_(`fps-crash-${i + 1}`, 2500));
    out.after.push(await window_(`fps-after-${i + 1}`, 2500));
  }
  await game.up('KeyW');
  const mean = list => list.reduce((sum, item) => sum + item.fps, 0) / list.length;
  const meanJs = list => list.reduce((sum, item) => sum + item.js, 0) / list.length;
  console.log('summary', JSON.stringify({ cruise: out.cruise.fps, crash: +mean(out.crash).toFixed(1), after: +mean(out.after).toFixed(1), jsCruise: +out.cruise.js.toFixed(2), jsCrash: +meanJs(out.crash).toFixed(2), jsAfter: +meanJs(out.after).toFixed(2) }));
}
