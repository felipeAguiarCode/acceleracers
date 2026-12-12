import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function circuitSelect(game) {
  async function waitForScreen(screen) {
    const deadline = Date.now() + 10000;
    while (await game.screen() !== screen && Date.now() < deadline) await game.sleep(80);
    assert.equal(await game.screen(), screen);
  }
  async function open(mode, key, id) {
    await withStorage(game, { 'rosso-game-type': mode, [key]: id, 'rosso-driver-name': 'TEST' });
    await game.waitFor(s => s.assetsReady, 90000);
    await game.debug('menus', 'track');
    await game.sleep(650);
    assert.equal(await game.evaluate("document.querySelector('.cab-track.selected').dataset.circuit"), id);
    assert.equal((await game.debug('titleCover')).covered, true);
    const photo = await game.evaluate("document.querySelector('.cab-track.selected img').decode().then(() => document.querySelector('.cab-track.selected img').naturalWidth)");
    assert.equal(photo, 480);
  }
  async function checkMarker() {
    const result = await game.evaluate(`(() => {
      const svg = document.querySelector('.cab-track-map svg'), runner = svg.querySelector('.cab-route-runner');
      const route = svg.querySelector('#cab-selected-route'), length = route.getTotalLength();
      svg.pauseAnimations();
      const errors = [0.08, 0.37, 0.78].map(f => {
        svg.setCurrentTime(f * 8);
        const m = svg.getScreenCTM().inverse().multiply(runner.getScreenCTM());
        const p = route.getPointAtLength(length*f), ahead = route.getPointAtLength(length*f + .2);
        const heading = Math.atan2(ahead.y - p.y, ahead.x - p.x);
        return { offset: Math.hypot(m.e - p.x, m.f - p.y), alignment: Math.cos(heading) * m.a + Math.sin(heading) * m.b };
      });
      svg.unpauseAnimations();
      return { length, errors };
    })()`);
    assert.ok(result.length > 100);
    for (const e of result.errors) {
      assert.ok(e.offset < 1, 'marker stays on the selected route: ' + e.offset);
      assert.ok(e.alignment > .9, 'marker faces the direction of travel: ' + e.alignment);
    }
    const position = () => game.evaluate("document.querySelector('.cab-route-runner').getScreenCTM().e");
    const x = await position();
    await game.sleep(350);
    assert.ok(Math.abs(x - await position()) > .1, 'marker moves in real time');
  }
  async function checkAllCards() {
    const bounds = await game.evaluate(`(() => {
      const arrow = document.querySelector('[data-track-step="1"]');
      const board = document.querySelector('.cab-track-board').getBoundingClientRect();
      const footer = document.querySelector('.cab-foot').getBoundingClientRect();
      const clipped = [];
      for (let i = 0; i < document.querySelectorAll('.cab-track').length; i++) {
        const info = document.querySelector('.cab-track-info').getBoundingClientRect();
        if (info.bottom > footer.top || info.top < board.top - 10) clipped.push(document.querySelector('.cab-track.selected').dataset.circuit);
        arrow.click();
      }
      return clipped;
    })()`);
    assert.deepEqual(bounds, [], 'the full circuit description fits between the carousel and the controls');
  }
  await open('race', 'rosso-point-to-point-circuit', 'c1-inner');
  assert.ok(await game.evaluate("document.querySelectorAll('.cab-track img[src]').length <= 5"));
  await checkMarker();
  await game.shot('c1-inner', { png: true });
  await game.evaluate("document.querySelector('[data-track-step=\"1\"]').click()");
  await game.sleep(400);
  assert.notEqual(await game.evaluate("document.querySelector('.cab-track.selected').dataset.circuit"), 'c1-inner');
  await checkMarker();
  await game.shot('point-to-point', { png: true });
  await game.press('ArrowLeft');
  assert.equal(await game.evaluate("document.querySelector('.cab-track.selected').dataset.circuit"), 'c1-inner');
  await game.press('Enter', 400);
  await waitForScreen('time');
  await game.sleep(350);
  await game.press('Escape', 400);
  await waitForScreen('track');
  await game.sleep(350);
  await checkAllCards();
  await open('laps', 'rosso-lap-circuit', 'suzuka');
  await checkMarker();
  await game.shot('suzuka', { png: true });
  await checkAllCards();
  await open('heart', 'rosso-heart-circuit', 'lunar-coast');
  await checkMarker();
  await game.shot('taxi', { png: true });
  await checkAllCards();
  await game.send('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion', value:'reduce' }] });
  assert.ok(await game.evaluate("getComputedStyle(document.querySelector('.cab-route-runner')).display === 'none' && getComputedStyle(document.querySelector('.cab-route-still')).display !== 'none'"));
}
