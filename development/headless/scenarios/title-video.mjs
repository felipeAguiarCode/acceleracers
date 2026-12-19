// title-video (R342): the title screen's background video, captured from the game itself: the F40 and AGENT NITRO's
// RX-7 drifting side by side down the underground expressway's sodium tunnel, seen from ahead, ten seconds that loop
// with a seam that is hard to see.
//
// How: an OUTRUN duel on the underground circuit (ULTRA, the governor held on the full step). The page's clock is
// taken over (requestAnimationFrame and performance.now run on a virtual clock), so every frame is the same 1/30 s of
// game time however long its capture takes: no hitch, no dropped frame. Both cars are driven from a script in the page
// (`__rossoDebug.drive`): the rules, the drift director and the physics run as in play. They run side by side in their
// own lanes down the kilometre of straight of the Kawazoko Dive (the deep orange of the R341 print), slide into a left
// drift together with the arcade entry (wheel in, brake tap) and hold it: the wheel weaves round the director's
// line-holding 0.45 with a 2.5 s period (a driver's corrections; four fit the loop), a lane controller holds each car
// on its line and the throttle holds the speed and the rival alongside. At 144 km/h ten seconds are 400 m: a whole
// number of the tube's jet fan pairs (200 m), SOS niches (100 m) and cat-eyes (8 m), so the tunnel round the seam
// matches too. The lens is a camera car on the road (view `rail`): a fixed lane, a fixed distance ahead of the cars,
// looking back at them. Each video frame is the average of `--blur` renders (a short shutter), read straight from the
// WebGL canvas (no HTML on it: no HUD) into a 1920 × 1080 JPEG.
// Then, in Node: the loop is the start and the length (within --slack frames of --loop) whose first frames best match
// the frames one loop later (with their neighbours, so the motion matches too); its first `--fade` frames are blended
// from the frames that follow its end (the seam); ffmpeg writes dist/assets/ui/title-drift.mp4 (H.264) and .webm
// (AV1), and the loop's first frame becomes the poster, dist/assets/ui/title-drift.webp.
// options: --seconds=15.5 (captured from --from) --start=3540 --entry=3660 --from=3990 (m: run in, drift entry,
//          capture) --loop=300 (frames: 10 s, a multiple of the 75-frame weave) --slack=6 --fade=24 --blur=2 --fps=30
//          --speed=144 (km/h) --player=-3.3 --rival=1.3 (lanes, m) --gap=0.3 (rival m ahead) --ahead=7.5 --up=1.0
//          --look=1.2 (lens) --write=false (frames and video in the output folder only)
//          --frames=<folder> (no capture: loop and encode the frames of an earlier run)
// needs: npm run build first; npm install --prefix development (sharp); ffmpeg with libx264 and libaom-av1
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { withStorage } from '../driver.mjs';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const uiDir = join(project, 'dist', 'assets', 'ui');

/** The page's clock on a virtual one, and the driving script; installed once the duel runs. */
const PAGE_SETUP = `(() => {
  if (window.__tv) return 'already';
  const queue = [];
  const tv = window.__tv = { now: performance.now(), queue, t: 0, phase: 'approach', entry: 0, last: null };
  window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
  performance.now = () => tv.now;
  tv.tick = ms => { tv.now += ms; for (const cb of queue.splice(0)) cb(tv.now); };
  tv.canvas = document.querySelector('#viewport canvas');
  tv.out = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
  tv.ctx = tv.out.getContext('2d');
  tv.ctx.imageSmoothingQuality = 'high';
  return 'ok';
})()`;

/**
 * One video frame: `blur` sub-steps of 1/(fps·blur) s, each driven by the script then rendered and added to the
 * frame; returns the telemetry and, when `grab`, the frame as a JPEG data URL.
 */
const FRAME = ({ fps, blur, grab, cfg }) => `(() => {
  const tv = window.__tv, dbg = window.__rossoDebug, cfg = ${JSON.stringify(cfg)};
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const subMs = 1000 / ${fps} / ${blur};
  let telemetry = null;
  for (let k = 0; k < ${blur}; k++) {
    const s = window.__rossoCoast.getState();
    const b = dbg.battleState();
    const dt = subMs / 1000;
    const last = tv.last ?? { p: s.lateral, r: b.rival.lateral };
    const pVel = (s.lateral - last.p) / dt, rVel = (b.rival.lateral - last.r) / dt;
    tv.last = { p: s.lateral, r: b.rival.lateral };
    const gap = b.gap;
    // Lane keeping in grip (steer right-positive, lateral right-positive), throttle for the speed and the gap.
    const keep = (lat, vel, target) => clamp(0.22 * (target - lat) - 0.28 * vel, -0.6, 0.6);
    // The speed (km/h) and the gap held with an integral term: the slide's own drag would leave a steady error. The
    // throttle never drops under 0.12 (under 0.1 for a moment the director ends the slide).
    // The rival's own speed target is the player's plus a little for the gap (1.2 km/h per m, at most 6), and its
    // throttle holds that target the same way.
    // On the run in, a few km/h over: the entry's brake tap takes them off.
    const target = tv.phase === 'approach' ? cfg.speed + 3 : cfg.speed;
    const rivalTarget = s.speed + clamp(1.2 * (cfg.gap - gap), -6, 6);
    if (tv.phase !== 'entry') {
      tv.iSpeed = clamp((tv.iSpeed ?? 0) + (target - s.speed) * dt, -40, 40);
      tv.iRival = clamp((tv.iRival ?? 0) + (rivalTarget - b.rival.speed) * dt, -40, 40);
    }
    const speedThrottle = clamp(0.55 + 0.06 * (target - s.speed) + 0.05 * (tv.iSpeed ?? 0), 0.12, 1);
    const gapThrottle = clamp(0.55 + 0.06 * (rivalTarget - b.rival.speed) + 0.05 * (tv.iRival ?? 0), 0.12, 1);
    let p, r;
    if (tv.phase === 'approach') {
      p = { throttle: speedThrottle, brake: 0, steer: keep(s.lateral, pVel, cfg.player), handbrake: false };
      r = { throttle: gapThrottle, brake: 0, steer: keep(b.rival.lateral, rVel, cfg.rival), handbrake: false };
      if (s.distance >= cfg.entry) { tv.phase = 'entry'; tv.entry = 0; }
    }
    if (tv.phase === 'entry') {
      // The arcade entry on the straight: wheel in (left), a brake tap with the throttle held.
      tv.entry += dt;
      const tap = tv.entry < 0.2 ? 1 : 0;
      p = { throttle: 1, brake: tap, steer: -0.9, handbrake: false };
      r = { throttle: 1, brake: tap, steer: -0.9, handbrake: false };
      if (tv.entry > 0.45) tv.phase = 'hold';
    }
    if (tv.phase === 'hold') {
      tv.t += dt;
      // Into the slide (left: steer negative): the line-holding 0.45, a 2.5 s weave, more wheel when the car sits
      // outside its lane (lateral above the target) or moves out, less when it sits inside.
      const into = (lat, vel, target, phase) => clamp(0.45 + 0.13 * Math.sin(2 * Math.PI * tv.t / 2.5 + phase) + 0.2 * (lat - target) + 0.35 * vel, 0.2, 1);
      p = { throttle: speedThrottle, brake: 0, steer: -into(s.lateral, pVel, cfg.player, 0), handbrake: false };
      r = { throttle: gapThrottle, brake: 0, steer: -into(b.rival.lateral, rVel, cfg.rival, 1.9), handbrake: false };
      for (const car of [0, 1]) dbg.sp(car, b.battle?.spMax?.[car] ?? 100);
    }
    dbg.drive(p, r);
    // The camera car: a fixed lane between the two, a fixed distance ahead of the leading car, looking back.
    const lens = (cfg.player + cfg.rival) / 2;
    dbg.view({ ahead: cfg.ahead + Math.max(0, cfg.gap), up: cfg.up, left: 0, lookAhead: cfg.gap / 2, lookUp: cfg.look, rail: { lateral: lens, lookLateral: lens } });
    tv.tick(subMs);
    if (${grab}) {
      tv.ctx.globalAlpha = 1 / (k + 1);
      tv.ctx.drawImage(tv.canvas, 0, 0, 1920, 1080);
    }
    telemetry = { phase: tv.phase, d: Math.round(s.distance), gap: +gap.toFixed(2), thr: [+p.throttle.toFixed(2), +r.throttle.toFixed(2)], p: { lat: +s.lateral.toFixed(2), slip: +Math.abs(s.slip).toFixed(2), v: Math.round(s.speed), drift: s.drift }, r: { lat: +b.rival.lateral.toFixed(2), slip: +Math.abs(b.rival.slip).toFixed(2), v: Math.round(b.rival.speed), drift: b.rival.drifting }, outcome: b.battle?.outcome ?? null };
  }
  return { telemetry, jpeg: ${grab} ? tv.out.toDataURL('image/jpeg', 0.95) : null };
})()`;

async function grayThumb(file) {
  return sharp(file).resize(160, 90, { fit: 'fill' }).greyscale().raw().toBuffer();
}

function diff(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

/** The loop: its start, the seam's blend, the poster and the two encodings. */
async function makeLoop(framesDir, outDir, { loop, slack = 0, fade, fps, write }) {
  const files = readdirSync(framesDir).filter(name => /^f\d+\.jpg$/.test(name)).sort().map(name => join(framesDir, name));
  const n = files.length;
  const thumbs = [];
  for (const file of files) thumbs.push(await grayThumb(file));
  // The start and the length whose frames match, neighbours included (−2..+2: the motion too), the frames one loop later.
  let best = { start: -1, length: loop, cost: Infinity };
  const costs = [];
  for (let length = loop - slack; length <= loop + slack; length++) {
    for (let start = 2; start + length + fade + 2 < n; start++) {
      let cost = 0;
      for (let k = -2; k <= 2; k++) cost += diff(thumbs[start + k], thumbs[start + length + k]);
      cost /= 5;
      costs.push(cost);
      if (cost < best.cost) best = { start, length, cost };
    }
  }
  if (best.start < 0) throw new Error(`${n} frames: too few for a ${loop}-frame loop with a ${fade}-frame seam`);
  const typical = costs.slice().sort((a, b) => a - b)[Math.floor(costs.length / 2)];
  loop = best.length;
  // For scale: how much one frame differs from the next inside the loop.
  let step = 0;
  for (let i = best.start; i < best.start + loop; i++) step += diff(thumbs[i], thumbs[i + 1]);
  step /= loop;
  console.log('loop start', best.start, 'length', loop, 'of', n, 'frames · seam difference', best.cost.toFixed(2), '(median over the candidates', typical.toFixed(2), '· frame to frame', step.toFixed(2), '; grey levels of 255 at 160×90)');

  const loopDir = join(outDir, 'loop');
  mkdirSync(loopDir, { recursive: true });
  const { width, height } = await sharp(files[0]).metadata();
  for (let i = 0; i < loop; i++) {
    const own = files[best.start + i];
    const out = join(loopDir, `l${String(i).padStart(4, '0')}.jpg`);
    if (i >= fade) { copyFileSync(own, out); continue; }
    // The seam: frame i of the loop slides from the frame after the loop's end (what the last frame leads into) to its own.
    const w = (i + 1) / (fade + 1);
    const mix = w * w * (3 - 2 * w);
    const a = await sharp(files[best.start + loop + i]).raw().toBuffer();
    const b = await sharp(own).raw().toBuffer();
    const blended = Buffer.alloc(a.length);
    for (let j = 0; j < a.length; j++) blended[j] = Math.round(a[j] * (1 - mix) + b[j] * mix);
    await sharp(blended, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toFile(out);
  }
  // The seam as played: the loop's last frame, then its first.
  const seam = diff(await grayThumb(join(loopDir, `l${String(loop - 1).padStart(4, '0')}.jpg`)), await grayThumb(join(loopDir, 'l0000.jpg')));
  console.log('played seam (last → first frame)', seam.toFixed(2), '· frame to frame inside', step.toFixed(2));

  const webm = join(outDir, 'title-drift.webm');
  const mp4 = join(outDir, 'title-drift.mp4');
  const input = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(loopDir, 'l%04d.jpg')];
  // H.264 (the page's first choice: hardware decoding everywhere) and AV1 in WebM (for a browser without H.264). Not
  // VP9: this machine's Chrome failed to decode every VP9 stream tried (PIPELINE_ERROR_DECODE after the first frame).
  execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-g', String(loop), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4], { stdio: 'inherit' });
  execFileSync('ffmpeg', [...input, '-c:v', 'libaom-av1', '-crf', '34', '-b:v', '0', '-cpu-used', '4', '-row-mt', '1', '-g', String(loop), '-pix_fmt', 'yuv420p', '-an', webm], { stdio: 'inherit' });
  const poster = join(outDir, 'title-drift.webp');
  await sharp(join(loopDir, 'l0000.jpg')).webp({ quality: 84 }).toFile(poster);
  for (const file of [webm, mp4, poster]) console.log('  ', file, (statSync(file).size / 1024).toFixed(0), 'KB');
  if (write !== 'false') {
    for (const file of [webm, mp4, poster]) copyFileSync(file, join(uiDir, file.split(/[\\/]/).pop()));
    console.log('  -> written to', uiDir);
  }
  return { start: best.start, length: loop, cost: best.cost, seam, step };
}

export default async function titleVideo(game, {
  seconds = '15.5', start = '3540', entry = '3660', from = '3990', loop = '300', slack = '6', fade = '24', blur = '2', fps = '30',
  write = 'true', speed = '144', player = '-3.3', rival = '1.3', gap = '0.3', ahead = '7.5', up = '1.0', look = '1.2', frames,
} = {}) {
  const outDir = game.outDir ?? join(project, 'development', 'output', 'title-video');
  if (frames) { await makeLoop(String(frames), outDir, { loop: Number(loop), slack: Number(slack), fade: Number(fade), fps: Number(fps), write }); return; }
  const cfg = { entry: Number(entry), speed: Number(speed), player: Number(player), rival: Number(rival), gap: Number(gap), ahead: Number(ahead), up: Number(up), look: Number(look) };
  await withStorage(game, { 'rosso-circuit': 'underground', 'rosso-point-to-point-circuit': 'underground', 'rosso-course': 'free' });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('battle', { rival: 'agent-nitro', car: 'f40', rule: 'sp', course: 'free', distance: 'full' });
  for (let i = 0; i < 400; i++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'arrival') await game.debug('battleSkipArrival');
    if (state.mode === 'versus') await game.debug('battleSkipVersus');
    if (state.mode === 'race' && (await game.debug('battleState'))?.phase === 'duel') break;
    await game.sleep(250);
  }
  const duel = await game.debug('battleState');
  if (duel?.phase !== 'duel') throw new Error(`no duel (phase ${duel?.phase})`);
  console.log('duel', duel.rival.car, 'vs', (await game.getState()).car, 'traffic', JSON.stringify(await game.debug('traffic')).slice(0, 160));
  await game.debug('load', 0, false);
  // Side by side on the straight: the player in its lane, the rival alongside at the player's speed (both scripted:
  // the lane keeping brings the rival onto its line).
  await game.debug('teleport', Number(start), cfg.speed + 3, 4, cfg.player);
  await game.debug('setGap', cfg.gap);
  console.log('clock', await game.evaluate(PAGE_SETUP));

  const framesDir = join(outDir, 'frames');
  mkdirSync(framesDir, { recursive: true });
  const total = Math.round(Number(seconds) * Number(fps));
  let index = 0, steps = 0;
  const t0 = Date.now();
  while (index < total) {
    const state = await game.getState();
    const grab = state.distance >= Number(from);
    const { telemetry, jpeg } = await game.evaluate(FRAME({ fps: Number(fps), blur: Number(blur), grab, cfg }));
    steps++;
    if (steps % 15 === 0 || (grab && index % 30 === 0)) console.log(grab ? `frame ${index}` : `run ${steps}`, JSON.stringify(telemetry));
    if (telemetry.outcome) throw new Error(`the duel ended: ${JSON.stringify(telemetry.outcome)}`);
    if (steps > 4000) throw new Error('never reached the capture');
    if (!jpeg) continue;
    writeFileSync(join(framesDir, `f${String(index).padStart(4, '0')}.jpg`), Buffer.from(jpeg.split(',')[1], 'base64'));
    index++;
  }
  console.log(`captured ${total} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (total < Number(loop) + Number(slack) + Number(fade) + 6) { console.log('too few frames for the loop: the capture only (a trial run)'); return; }
  await makeLoop(framesDir, outDir, { loop: Number(loop), slack: Number(slack), fade: Number(fade), fps: Number(fps), write });
}
