// drift-calls (R353): every drift call on screen, in a race. Each line of the three pools (normal, strong and the
// king's lines) is shown with __rossoDebug.driftCall on the left and on the right; once it has landed (the call's
// hold), its box is measured: on screen, inside its half (a little past the middle allowed), the size it took (the CSS
// size or shrunk to fit), and whether its Japanese line has every glyph in the game's font. Captures of the longest
// line of each pool on both sides; a race per pool (a pool takes most of a race's clock). Options:
// --pool=normal,strong,king (default all), --shots=true.
import { startRace } from '../driver.mjs';

const MEASURE = `(() => {
  const call = [...document.querySelectorAll('#hud .rh-call:not(.duel)')].find(el => el.classList.contains('on'));
  if (!call) return null;
  const b = call.querySelector('b').getBoundingClientRect();
  const small = call.querySelector('small');
  const s = small.getBoundingClientRect();
  const jpFont = getComputedStyle(small).fontFamily;
  return {
    side: call.dataset.side, tone: call.dataset.tone, king: call.classList.contains('king'),
    box: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)],
    jpBox: [Math.round(s.left), Math.round(s.top), Math.round(s.right), Math.round(s.bottom)],
    size: getComputedStyle(call.querySelector('b')).fontSize, shrunk: !!call.querySelector('b').style.fontSize,
    glyphs: document.fonts.check('16px "Dela Gothic One"', small.textContent),
    jpFont,
  };
})()`;

export default async function driftCalls(game, { pool = 'normal,strong,king', shots = 'true' } = {}) {
  const problems = [];
  const tag = `${game.width}x${game.height}`;
  const width = game.width;
  const lines = [];
  for (const kind of pool.split(',')) {
    // A race per pool: walking a pool takes most of a race's clock.
    await startRace(game, { circuit: 'coast', course: 'free', extra: { 'rosso-hud-assist': 'drift' } });
    await game.debug('teleport', 1500, 0, 1, 0);
    await game.sleep(800);
    const words = (await game.evaluate('window.__rossoDebug.driftCallWords()'))[kind];
    const longest = words.reduce((best, word, index) => (word.text.length > words[best].text.length ? index : best), 0);
    for (let index = 0; index < words.length; index++) {
      for (const side of [-1, 1]) {
        const text = await game.debug('driftCall', kind === 'normal' ? false : kind === 'strong' ? true : 'king', side, index);
        // The hold: from 22% to 76% of the motion (1.3 s; the king's line 2 s).
        await game.sleep(kind === 'king' ? 700 : 480);
        const m = await game.evaluate(MEASURE);
        if (!m) { problems.push(`${text}: not on screen`); continue; }
        const [left, , right] = m.box;
        const inScreen = left >= -1 && right <= width + 1 && m.box[1] >= 0 && m.box[3] <= game.height;
        // Its half, a little past the middle allowed (the word leans toward the centre).
        const inHalf = side < 0 ? right <= width * 0.56 : left >= width * 0.44;
        lines.push(`${kind.padEnd(6)} ${side < 0 ? 'L' : 'R'} ${text.padEnd(24)} ${m.box.join(',')} ${m.size}${m.shrunk ? ' (fit)' : ''} ${m.glyphs ? '' : 'MISSING GLYPHS'}`);
        if (!inScreen) problems.push(`${kind} ${text} (${side}): off screen ${m.box}`);
        if (!inHalf) problems.push(`${kind} ${text} (${side}): past the middle ${m.box}`);
        if (!m.glyphs) problems.push(`${kind} ${text}: glyphs missing in the Japanese font`);
        if (kind === 'king' && (m.tone !== 'king' || !m.king)) problems.push(`${text}: not in the king's chrome (${m.tone})`);
        if (shots === 'true' && index === longest) await game.shot(`${tag}-${kind}-${side < 0 ? 'left' : 'right'}`);
        if (shots === 'true' && kind === 'king' && index === 0) await game.shot(`${tag}-king-first-${side < 0 ? 'left' : 'right'}`);
        await game.sleep(kind === 'king' ? 1500 : 1000);
      }
    }
  }
  console.log(lines.join('\n'));
  console.log('problems', problems.length ? `\n  ${problems.join('\n  ')}` : 'none');
  if (problems.length) throw new Error(`${problems.length} problem(s)`);
}
