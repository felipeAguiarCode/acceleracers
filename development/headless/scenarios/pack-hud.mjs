import assert from 'node:assert/strict';
import { waitForRaceStart } from '../driver.mjs';

export default async function packHud(game) {
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('race', { car: 'f40', circuit: 'coast', course: 'free', game: 'race4' });
  for (let i = 0; i < 120 && (await game.getState()).loading; i++) {
    await game.debug('skipLoading');
    await game.sleep(100);
  }
  await waitForRaceStart(game);
  await game.debug('panel', false);
  await game.sleep(1400);

  const capture = yaw => game.evaluate(`new Promise(resolve => {
    const debug = window.__rossoDebug;
    debug.teleport(140, 0, 1, 0);
    debug.packPlaceRival(0, 151, 0, -3);
    debug.packPlaceRival(1, 157, 0, 0, ${yaw});
    debug.packPlaceRival(2, 164, 0, .25, ${-yaw});
    requestAnimationFrame(() => {
      const { scene } = debug.three();
      const extras = scene.children.filter(group =>
        group.visible && group.children.some(child => child.userData.originalVehicleSurface));
      const projected = debug.packState().markers;
      const markers = Array.from(document.querySelectorAll('.bh-pack-marker'), node => {
        const transform = new DOMMatrix(getComputedStyle(node).transform);
        return { x: transform.e + node.offsetWidth / 2, y: transform.f + node.offsetHeight, visible: node.classList.contains('on') };
      });
      const cards = Array.from(document.querySelectorAll('.bh-pack-card'), node => {
        const { x, y } = node.getBoundingClientRect();
        return { x, y };
      });
      resolve({ extras: extras.map(group => group.rotation.y), projected, markers, cards, width: innerWidth, height: innerHeight });
    });
  })`);

  const straight = await capture(0);
  const drifting = await capture(.32);
  assert.equal(straight.extras.length, 2);
  assert.equal(drifting.extras.length, 2);
  const yawChange = (before, after) => Math.atan2(Math.sin(after - before), Math.cos(after - before));
  assert.ok(yawChange(straight.extras[0], drifting.extras[0]) < -.2, 'one rival points into its slide');
  assert.ok(yawChange(straight.extras[1], drifting.extras[1]) > .2, 'the other rival can slide in the opposite direction');
  assert.equal(drifting.cards.length, 3);
  assert.ok(drifting.cards.every(card => card.y === drifting.cards[0].y), 'rival cards share a row');
  assert.ok(drifting.cards[0].x < drifting.cards[1].x && drifting.cards[1].x < drifting.cards[2].x);
  for (const [i, point] of drifting.projected.entries()) {
    const marker = drifting.markers[i];
    assert.ok(point?.onScreen && marker.visible);
    assert.ok(Math.abs(marker.x - point.x * drifting.width) < 2, 'marker follows the roof horizontally');
    assert.ok(Math.abs(marker.y - point.y * drifting.height) < 2, 'marker follows the roof vertically');
  }
  assert.ok(Math.abs(drifting.markers[1].y - drifting.markers[2].y) < 50, 'neighbouring markers can overlap');
  await game.shot('rivals-inline');
}
