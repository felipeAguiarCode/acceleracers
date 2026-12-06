// glyphs (R298): which characters of a text the game's subset fonts do not have (they would fall back to a system
// font). Each character is drawn twice on a canvas: with the font first in the list, and with the fallback alone. The
// same pixels mean the font did not draw it. A control character known to be missing checks that the test can fail.
// options: --text="ポイント・トゥ・ポイント" --fonts="Dela Gothic One" (comma-separated) --missing=鬱
export default async function glyphs(game, { text = 'ポイント・トゥ・ポイント', fonts = 'Dela Gothic One', missing = '鬱' } = {}) {
  await game.waitFor(state => state.assetsReady, 90000);
  const result = await game.evaluate(`(async () => {
    const text = ${JSON.stringify(text)};
    const control = ${JSON.stringify(missing)};
    const out = {};
    for (const font of ${JSON.stringify(fonts.split(',').map(name => name.trim()))}) {
      await document.fonts.load('64px "' + font + '"', text + control);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const draw = (ch, fallback) => {
        ctx.clearRect(0, 0, 96, 96);
        ctx.font = '64px "' + font + '", ' + fallback;
        ctx.fillText(ch, 8, 72);
        return ctx.getImageData(0, 0, 96, 96).data.join(',');
      };
      const alone = ch => { ctx.clearRect(0, 0, 96, 96); ctx.font = '64px sans-serif'; ctx.fillText(ch, 8, 72); return ctx.getImageData(0, 0, 96, 96).data.join(','); };
      const has = ch => draw(ch, 'sans-serif') !== alone(ch);
      out[font] = { missing: [...new Set(text)].filter(ch => ch.trim() && !has(ch)), controlDetected: !has(control) };
    }
    return out;
  })()`);
  console.log('glyphs', JSON.stringify(result));
  for (const [font, r] of Object.entries(result)) {
    if (!r.controlDetected) throw new Error(`${font}: the control character was not detected as missing, the test cannot tell`);
    if (r.missing.length) throw new Error(`${font} lacks ${r.missing.join(' ')}`);
  }
}
