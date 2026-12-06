// title-screen (R341, R342, R345): the title screen on its own. Text cut by the screen's edge, the pieces of the layout
// clear of each other (top band, logo and its Japanese line, PRESS START, bottom band: series mark, credit, legal
// line; R345: the series mark in the band's low left step, the credit centred in its raised tab, no cabinet badge),
// the print loaded at full size, the video over it (R342: playing, muted, looping, no controls, the print as
// its poster; followed for 12 s, it must come round to the start by itself and go on, at what rate), then what the
// title does: a coin (ENTER) gives the credits and drops the coin into the slot, PRESS START reads TO START, a click
// on it (as a pad's confirm or the mouse) goes on to the next screen. Two captures half a second apart catch both
// phases of the PRESS blink.
// options: --name=TESTE (a saved driver name: the start goes to MODE SELECT; --name= empty goes to the license)
//          --fps=2 (A/B/C rounds before the coin, FPS and the video's pace: the title as it is (the 3D under the
//          print not drawn, R342); the 3D drawn under the video anyway; the print alone over the 3D (R341); 0 skips)
//          --reduced=true (the page asks for reduced motion: no video, the print stays)
import { clippedText, withStorage } from '../driver.mjs';

const VIDEO = `(() => {
  const v = document.querySelector('.cab-title-video');
  return v && { paused: v.paused, ended: v.ended, muted: v.muted, loop: v.loop, controls: v.controls, src: v.currentSrc.split('/').pop(), poster: v.getAttribute('poster'),
    duration: +v.duration.toFixed(2), time: +v.currentTime.toFixed(2), ready: v.readyState, width: v.videoWidth, height: v.videoHeight,
    frames: v.getVideoPlaybackQuality?.().totalVideoFrames ?? null, dropped: v.getVideoPlaybackQuality?.().droppedVideoFrames ?? null,
    fit: getComputedStyle(v).objectPosition, filter: getComputedStyle(v).filter };
})()`;

const RECTS = `(() => {
  const rect = sel => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
  const text = sel => { const el = document.querySelector(sel); if (!el) return null; const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
  return {
    top: rect('.cab-title-top'), hiscore: rect('.cab-hiscore'), rate: text('.cab-coin-rate'),
    logo: rect('.cab-logo'), jp: text('.cab-title-jp'), press: text('.cab-press'), start: rect('.cab-title-start'),
    foot: rect('.cab-title-foot'), series: rect('.cab-series'), credit: text('.cab-credit'), legal: text('.cab-legal'),
    badge: !!document.querySelector('.cab-title-foot .cab-maker') || /ROSSO COAST/.test(document.querySelector('.cab-title-foot')?.textContent ?? ''),
    u: Math.min(innerHeight / 100, innerWidth * 1.7778 / 100),
    photo: (() => { const img = document.querySelector('.cab-title-photo img'); return img && { complete: img.complete, width: img.naturalWidth, height: img.naturalHeight, src: img.getAttribute('src') }; })(),
    jpFont: document.fonts.check('800 20px "M PLUS 1p"', document.querySelector('.cab-title-jp')?.textContent ?? ''),
  };
})()`;

/** a must end left of b (x) or above b (y), with a gap of at least `gap` px. */
function clear(problems, label, a, b, axis, gap = 2) {
  if (!a || !b) { problems.push(`${label}: missing`); return; }
  const room = axis === 'x' ? b.left - a.right : b.top - a.bottom;
  if (room < gap) problems.push(`${label}: ${room.toFixed(1)} px`);
}

export default async function titleScreen(game, { name = 'TESTE', fps = '2', reduced = 'false' } = {}) {
  await game.sleep(1000);
  if (reduced === 'true') await game.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await withStorage(game, { 'rosso-circuit': 'coast', 'rosso-course': 'free', 'rosso-driver-name': name });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.sleep(2600);
  if ((await game.screen()) !== 'title') throw new Error(`not on the title (${await game.screen()})`);
  await game.shot('title-a');
  await game.sleep(550);
  await game.shot('title-b');

  const clipped = await clippedText(game, '#garage', { boxSelector: 'body' });
  console.log('clipped', clipped.length ? `\n  ${clipped.join('\n  ')}` : 'none');
  const r = await game.evaluate(RECTS);
  const problems = [];
  if (!r.photo?.complete || r.photo.width !== 1920 || r.photo.height !== 1080) problems.push(`print not loaded at 1920×1080: ${JSON.stringify(r.photo)}`);
  clear(problems, 'HI-SCORE ↔ coin rate', r.hiscore, r.rate, 'x', 12);
  clear(problems, 'top band ↔ logo', r.top, r.logo, 'y', 0);
  clear(problems, 'logo ↔ Japanese line', r.logo, r.jp, 'y', -4);
  clear(problems, 'Japanese line ↔ PRESS', r.jp, r.press, 'y', 20);
  clear(problems, 'PRESS block ↔ bottom band', r.start, r.foot, 'y', 4);
  clear(problems, 'series ↔ credit', r.series, r.credit, 'x', 12);
  for (const key of ['series', 'credit']) clear(problems, `${key} ↔ legal line`, r[key], r.legal, 'y', 1);
  // R345: no cabinet badge; the series mark under the low left step's edge (6.4u down, left of 15%), the credit
  // inside the raised tab (31%..69% across, centred) and under the band's top.
  if (r.badge) problems.push('the cabinet badge is still on the bottom band');
  if (r.foot && r.series && r.u) {
    const width = r.foot.right - r.foot.left;
    if (r.series.top < r.foot.top + 6.4 * r.u + 2 || r.series.right > r.foot.left + 0.15 * width) problems.push(`series mark out of the low step: ${JSON.stringify(r.series)}`);
    if (r.credit && (r.credit.left < r.foot.left + 0.31 * width || r.credit.right > r.foot.left + 0.69 * width || r.credit.top < r.foot.top + 2)) problems.push(`credit out of the raised tab: ${JSON.stringify(r.credit)}`);
    if (r.credit && Math.abs((r.credit.left + r.credit.right) / 2 - (r.foot.left + width / 2)) > 3) problems.push(`credit off centre: ${((r.credit.left + r.credit.right) / 2 - (r.foot.left + width / 2)).toFixed(1)} px`);
  }
  if (r.legal && r.foot && (r.legal.bottom > r.foot.bottom || r.legal.left < r.foot.left)) problems.push('legal line out of the band');
  // R342: the video over the print.
  const video = await game.evaluate(VIDEO);
  if (reduced === 'true') {
    console.log('reduced motion: video', JSON.stringify(video));
    if (video) problems.push('a video with reduced motion');
  } else {
    await game.sleep(1000);
    const later = await game.evaluate(VIDEO);
    console.log('video', JSON.stringify(video), '→ 1 s later at', later?.time, 's, frames', later?.frames, 'dropped', later?.dropped);
    if (!video) problems.push('no video');
    else {
      if (video.paused || !video.muted || !video.loop || video.controls) problems.push(`video state ${JSON.stringify(video)}`);
      if (video.width !== 1920 || video.height !== 1080 || video.duration < 9.5 || video.duration > 10.5) problems.push(`video size/length ${video.width}×${video.height} ${video.duration} s`);
      if (video.poster !== r.photo?.src) problems.push(`poster ${video.poster} is not the print ${r.photo?.src}`);
      if (!(later.time > video.time || later.time < 1)) problems.push(`video not playing: ${video.time} → ${later.time}`);
      // Followed for 12 s (longer than the loop): it must come round to the start by itself and keep playing. The
      // rate is video seconds per real second (1: on time).
      const samples = await game.evaluate(`(async () => {
        const v = document.querySelector('.cab-title-video'), out = [], t0 = performance.now();
        while (performance.now() - t0 < 12000) { out.push([performance.now() - t0, v.currentTime, v.paused, v.readyState]); await new Promise(r => setTimeout(r, 200)); }
        return out;
      })()`);
      let wraps = 0, played = 0;
      for (let i = 1; i < samples.length; i++) {
        const step = samples[i][1] - samples[i - 1][1];
        if (step < -1) { wraps++; played += samples[i][1] + (video.duration - samples[i - 1][1]); } else played += Math.max(0, step);
      }
      const seconds = (samples.at(-1)[0] - samples[0][0]) / 1000;
      const after = samples.findIndex((sample, i) => i > 0 && sample[1] < samples[i - 1][1] - 1);
      const goesOn = after > 0 && samples.slice(after).some(sample => sample[1] > samples[after][1] + 0.2);
      console.log('loop: over', seconds.toFixed(1), 's, wraps', wraps, '· goes on after the wrap', goesOn, '· rate', (played / seconds).toFixed(2), '· paused at the end', samples.at(-1)[2]);
      if (wraps < 1 || !goesOn || samples.at(-1)[2]) problems.push(`the loop did not come round and go on (wraps ${wraps}, goes on ${goesOn})`);
      await game.shot('title-video-later');
    }
  }
  console.log('layout', problems.length ? `\n  ${problems.join('\n  ')}` : 'ok', JSON.stringify({ jp: r.jp && Math.round(r.jp.right - r.jp.left), logo: r.logo && Math.round(r.logo.right - r.logo.left), legalLines: r.legal && Math.round((r.legal.bottom - r.legal.top) / 1), jpFont: r.jpFont }));

  // A/B/C: FPS and the video's pace (video seconds per real second) as it is (the 3D under the print not drawn,
  // R342), with the 3D drawn under the video anyway (__rossoDebug.titleCover(false)), and the print alone over the 3D
  // as R341 had it (the video hidden and paused).
  const ab = { skip: [], drawn: [], print: [] };
  const pace = async () => {
    const before = await game.evaluate(`[performance.now(), document.querySelector('.cab-title-video')?.currentTime ?? 0]`);
    const frames = await game.fps(3000);
    const after = await game.evaluate(`[performance.now(), document.querySelector('.cab-title-video')?.currentTime ?? 0]`);
    let moved = after[1] - before[1];
    if (moved < -1) moved += 9.9;
    return `${frames} FPS, video ×${(moved / ((after[0] - before[0]) / 1000)).toFixed(2)}`;
  };
  for (let round = 0; round < Number(fps); round++) {
    ab.skip.push(await pace());
    await game.debug('titleCover', false);
    await game.sleep(400);
    ab.drawn.push(await pace());
    await game.evaluate(`document.querySelector('.cab-title-video')?.pause()`);
    await game.evaluate(`(() => { const style = document.createElement('style'); style.id = 'r342-off'; style.textContent = '.cab-title-video { display: none !important; }'; document.head.append(style); })()`);
    await game.sleep(400);
    ab.print.push(await game.fps(3000));
    await game.evaluate(`(() => { document.getElementById('r342-off')?.remove(); document.querySelector('.cab-title-video')?.play()?.catch(() => {}); })()`);
    await game.debug('titleCover', true);
    // The video picks up again after its pause: let it settle before the next round.
    await game.sleep(1500);
  }
  if (Number(fps)) console.log(['A/B/C', `  3D skipped under the video: ${ab.skip.join(' / ')}`, `  3D drawn under the video:   ${ab.drawn.join(' / ')}`, `  the print alone, 3D drawn:  ${ab.print.join(' / ')}`].join(String.fromCharCode(10)));

  // What the title does: a coin, the credits, PRESS ... TO START, then the start.
  const before = await game.evaluate(`(() => { const credit = document.querySelector('.cab-credit'); const audio = window.__rossoCoast.audio?.(); return { credit: credit?.textContent, color: credit && getComputedStyle(credit).color, press: document.querySelector('.cab-press')?.textContent, audio: audio && { keys: Object.keys(audio), music: audio.music ?? null, context: audio.context ?? audio.state ?? null } }; })()`);
  await game.press('Enter', 250);
  const coined = await game.evaluate(`({ credit: document.querySelector('.cab-credit')?.textContent, press: document.querySelector('.cab-press')?.textContent, coined: document.querySelector('.cab-press')?.classList.contains('coined'), drop: document.querySelector('.cab-coin')?.classList.contains('drop') })`);
  await game.shot('title-coin');
  console.log('before', JSON.stringify({ credit: before.credit, color: before.color, press: before.press }), 'audio', JSON.stringify(before.audio)?.slice(0, 300));
  // The empty credit, red on the silver band (the cabinet face of R319 would make it yellow outlined in black).
  if (before.color !== 'rgb(200, 16, 28)') problems.push(`INSERT COIN colour ${before.color}`);
  console.log('coin', JSON.stringify(coined));
  // The audio starts with the first key (the browser's gesture rule): the coin sound's mixer, and the music state.
  const audio = await game.evaluate(`(() => { const a = window.__rossoCoast.audio(); return a && { keys: Object.keys(a).slice(0, 12), music: a.music ?? null }; })()`);
  console.log('audio after the coin', JSON.stringify(audio)?.slice(0, 400));
  if (!/CREDIT/.test(coined.credit ?? '') || !/TO START/.test(coined.press ?? '') || !coined.drop) problems.push('the coin did not give credits / PRESS START / the coin drop');
  await game.evaluate(`document.querySelector('.cab-press').click()`);
  await game.sleep(1800);
  const next = await game.screen();
  console.log('after PRESS START', next);
  await game.shot(`title-next-${next}`);
  if (next !== (name ? 'mode' : 'license')) problems.push(`PRESS START went to ${next}`);
  if (problems.length || clipped.length) throw new Error(`title-screen: ${[...clipped, ...problems].join('; ')}`);
}
