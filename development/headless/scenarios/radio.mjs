// radio: the eurobeat radio's streaming checked in the browser's own audio engine (R294). The radio plays a song from
// pieces of about 12 s (development/audio-studio/eurobeat/chunk-music.mjs), crossfaded in the middle of their
// overlap. `__rossoDebug.radioRender(seconds)` renders the radio's real output offline (OfflineAudioContext at 48 kHz,
// the radio driven every 50 ms) and compares it, sample by sample, with the ideal: the same decoded pieces added with
// the crossfade's exact gains. A gap, a piece out of place by a sample or a click at a boundary shows as noise there.
// That the pieces themselves hold the song as faithfully as the whole MP3 is checked by
// `node development/audio-studio/eurobeat/chunk-music.mjs --verify` (against the WAV master).
// options: --seconds=200 (covers the first song, its end and the next song's start) --min=60 (dB required)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default async function radio(game, { seconds = 200, min = 60 } = {}) {
  await game.sleep(800);
  await game.waitFor(state => state.assetsReady, 90000);
  const result = await game.debug('radioRender', Number(seconds));
  console.log(`radio render over ${result.compared} s with ${result.boundaries} piece boundaries: SNR ${result.snr} dB against the ideal, ${result.snrAtBoundaries} dB within 0.2 s of the boundaries; largest error ${result.worstError} (${result.worstErrorAtBoundaries} at the boundaries); at most ${result.peakPieces} pieces, ${result.peakMB} MB decoded`);
  writeFileSync(join(game.outDir, 'radio.json'), JSON.stringify(result, null, 2));
  if (!(result.snr >= Number(min)) || !(result.snrAtBoundaries >= Number(min))) throw new Error(`the radio's output differs from its pieces (${result.snr} / ${result.snrAtBoundaries} dB, ${min} required)`);
}
