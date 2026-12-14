import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function recordedEngines(game) {
  await withStorage(game, { 'rosso-driver-name': 'AUDIO', 'rosso-sound': 'true', 'rosso-point-to-point-circuit': 'wangan-west' });
  await game.waitFor(state => state.assetsReady, 90000);
  const sounds = () => game.evaluate('window.__rossoCoast.audio()?.engines');

  await game.press('Digit1', 220);
  await game.debug('selectCar', 'mazda-rx7-fd');
  await game.debug('menus', 'car');
  for (let attempt = 0; attempt < 60; attempt++) {
    if (await game.evaluate("document.querySelector('.cab-strip-card.selected') && !document.querySelector('.cab-shutter.opening') && window.__rossoCoast.audio()?.state === 'running'")) break;
    await game.sleep(100);
  }
  await game.press('Enter', 120);
  let rev;
  for (let attempt = 0; attempt < 50; attempt++) {
    rev = (await sounds())?.lastRev;
    if (rev) break;
    await game.sleep(35);
  }
  assert.equal(rev, 'rec-rotary-rev', 'the showroom plays the selected car’s recording');

  const decoded = await game.evaluate(`(async () => {
    const context = new OfflineAudioContext(1, 1, 32000);
    const index = await (await fetch('assets/audio/engine/recorded/index.json')).json();
    const buffers = await Promise.all(index.files.map(async file => {
      const response = await fetch(index.baseUrl + file.file);
      if (!response.ok) throw new Error(file.file + ' ' + response.status);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      return buffer.duration > 0.2 && buffer.getChannelData(0).some(value => Math.abs(value) > 0.05);
    }));
    if (!buffers.every(Boolean)) throw new Error('The recorded bank contains a silent or truncated clip');
    return buffers.length;
  })()`);
  assert.ok(decoded >= 70);

  await game.debug('battle', { rival: 'blue-chip', car: 'mazda-rx7-fd', rule: 'race', course: 'free', difficulty: 'normal' });
  for (let attempt = 0; attempt < 220; attempt++) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'arrival') await game.debug('battleSkipArrival');
    if (state.mode === 'versus') await game.debug('battleSkipVersus');
    if (state.mode === 'race' && (await sounds())?.rival?.playing) break;
    await game.sleep(150);
  }
  const race = await sounds();
  assert.equal(race.player.profile, 'rotary');
  assert.equal(race.rival.profile, 'i6t');
  assert.ok(race.player.playing && race.rival.playing);
  assert.ok(race.player.recordings.every(id => id.startsWith('rec-rotary-')));
  assert.ok(race.rival.recordings.every(id => id.startsWith('rec-i6t-')));
  assert.equal(await game.evaluate('window.__rossoCoast.audio().failed'), 0);
  console.log(`${decoded} recorded clips decoded; showroom ${rev}; race ${race.player.profile} vs ${race.rival.profile}`);
}
