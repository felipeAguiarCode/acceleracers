// Verify both lighting choices in gameplay and photograph the same stretch under each sky.
// --circuits=coast,monaco limits the run to those circuits.
import assert from 'node:assert/strict';
import { placeForPhoto, waitForRaceStart } from '../driver.mjs';

const locations = {
  coast: 320, touge: 1900, sakura: 2900, kurotake: 6940, shiosai: 8800,
  miami: 3600, highway: 7200, underground: 155, ghostline: 2600, 'c1-inner': 355, 'wangan-west': 21524, 'yokohane-down': 7048, 'hanshin-run': 1760,
  'lunar-coast': 450, 'night-observatory': 430, 'cassino-laguna': 380,
  'autumn-ring-mini': 380, 'nurburgring-gp': 530, monaco: 1480, suzuka: 730,
};
const pointToPoint = new Set(['c1-inner','wangan-west','yokohane-down','hanshin-run']);
const taxi = new Set(['lunar-coast', 'night-observatory', 'cassino-laguna']);
const laps = new Set(['autumn-ring-mini', 'nurburgring-gp', 'monaco', 'suzuka']);

export default async function timeOfDay(game, { circuits = Object.keys(locations).join(',') } = {}) {
  await game.waitFor(s => s.assetsReady, 90000);
  const selected = () => game.evaluate("document.querySelector('[data-lighting][aria-pressed=true]').dataset.lighting");
  async function waitScreen(...screens) {
    const deadline = Date.now() + 15000;
    while (!screens.includes(await game.screen()) && Date.now() < deadline) await game.sleep(80);
    assert.ok(screens.includes(await game.screen()), 'Expected ' + screens.join(' or '));
  }
  // Even someone who last raced by day starts the next circuit selection with Night highlighted.
  await game.evaluate("localStorage.setItem('rosso-track-lighting','day')");
  await game.evaluate("localStorage.setItem('rosso-race-weather','dry')");
  await game.navigate();
  await game.waitFor(s => s.assetsReady, 90000);
  await game.debug('menus', 'track');
  await game.press('ArrowRight');
  const chosenCircuit = await game.evaluate("document.querySelector('.cab-track.selected').dataset.circuit");
  await game.press('Enter');
  await waitScreen('time');
  assert.equal(await selected(), 'night');
  assert.equal((await game.debug('titleCover')).covered, true, '3D rendering pauses behind the stills');
  assert.notEqual((await game.debug('circuit')).id, chosenCircuit, 'the new circuit waits for confirmation');
  const photos = await game.evaluate(`Promise.all(Array.from(document.querySelectorAll('[data-lighting]'), async b => {
    const img = b.querySelector('img');
    await img.decode();
    return [b.dataset.lighting, img.getAttribute('src'), img.naturalWidth];
  }))`);
  assert.deepEqual(photos, ['night', 'day', 'cycle'].map(time => [time, 'assets/ui/circuits/time/' + chosenCircuit + '-' + time + '.webp', 960]));
  await game.sleep(700);
  await game.shot('horario');
  const dayButton = await game.evaluate(`(() => {
    const { x, y, width, height } = document.querySelector('[data-lighting="day"]').getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  })()`);
  await game.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...dayButton });
  assert.equal(await selected(), 'day');
  assert.ok(await game.evaluate("document.querySelector('.cab-time-scene').src.endsWith('-day.webp')"));
  await game.press('Escape');
  await waitScreen('track');
  await game.press('Enter');
  await waitScreen('time');
  await game.sleep(500);
  assert.equal(await selected(), 'night', 'a parked mouse does not change the default');
  await game.press('Enter');
  await waitScreen('weather');
  const selectedWeather = () => game.evaluate("document.querySelector('[data-weather][aria-pressed=true]').dataset.weather");
  assert.equal(await selectedWeather(), 'dry');
  await game.press('ArrowRight');
  assert.equal(await selectedWeather(), 'rain');
  await game.shot('clima-chovendo');
  await game.press('Escape');
  await waitScreen('time');
  assert.equal(await selected(), 'night');
  await game.press('Enter');
  await waitScreen('weather');
  await game.evaluate(`document.querySelector('[data-weather="rain"]').click()`);
  await waitScreen('course');
  assert.equal(await game.evaluate("localStorage.getItem('rosso-track-lighting')"), 'night');
  assert.equal(await game.evaluate("localStorage.getItem('rosso-race-weather')"), 'rain');
  assert.equal((await game.debug('circuit')).id, chosenCircuit);
  await game.debug('coin');
  await game.press('Enter');
  await waitScreen('setup');
  await game.press('ArrowUp');
  await game.press('Enter');
  await game.waitFor(s => s.loading || s.mode === 'countdown' || s.mode === 'race', 90000);
  await game.debug('skipLoading');
  await game.waitFor(s => s.mode === 'race', 90000);
  await game.waitFor(s => s.renderer.weather.choice === 'rain' && s.renderer.weather.drops > 0 && s.renderer.roadSurface.wet);
  assert.equal((await game.debug('sky')).stars, 0);
  await game.shot('corrida-na-chuva');
  await game.evaluate(`(() => {
    const style = document.createElement('style');
    style.textContent = 'body:has(#garage.hidden) > :not(#viewport) { visibility: hidden !important; }';
    document.head.append(style);
  })()`);

  for (const id of circuits.split(',')) {
    for (const time of ['night', 'day']) {
      await game.debug('menus', 'time');
      await game.evaluate(`document.querySelector('[data-lighting="${time}"]').click()`);
      await waitScreen('weather');
      await game.evaluate(`document.querySelector('[data-weather="dry"]').click()`);
      await waitScreen('course', 'duel-settings');
      assert.equal(await game.evaluate("localStorage.getItem('rosso-track-lighting')"), time);
      await game.debug('race', { circuit: id, course: 'free', game: laps.has(id) ? 'laps' : pointToPoint.has(id) ? 'race' : taxi.has(id) ? 'taxi' : 'challenge' });
      await game.debug('skipLoading');
      await waitForRaceStart(game);
      assert.equal((await game.debug('circuit')).id, id);
      await placeForPhoto(game, locations[id], 35, 2);
      await game.debug('panel', false);
      await game.debug('view', { ahead: -10, up: 3.7, left: -2.2, lookAhead: 28, road: true });
      const frame = (await game.getState()).frames;
      await game.waitFor(s => s.frames >= frame + 4);
      const sky = await game.debug('sky');
      assert.equal(sky.stars > 0, time === 'night', id + ' ' + time);
      await game.shot(id + '-' + time);
      await game.debug('view', null);
    }
    console.log(id, 'day and night OK');
  }
}
