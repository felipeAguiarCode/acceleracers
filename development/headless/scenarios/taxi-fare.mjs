// Passenger call, trip SMS, movable fork cone, payout and mode isolation.
import assert from 'node:assert/strict';

export default async function taxiFare(game) {
  await game.waitFor(s => s.assetsReady && !s.mobileWarning, 90000);
  await game.debug('panel', false);
  await game.debug('studioSetup', 0, 'auto', 0, 'high');
  await game.debug('race', { game: 'taxi', circuit: 'cassino-laguna', course: 'free' });
  await game.debug('skipLoading');
  await game.waitFor(s => !s.loading && s.startTime < -5);
  await game.sleep(750);
  const line = await game.evaluate("document.querySelector('#hud .hp-message p').textContent");
  assert.match(line, /Taxi! I'm right here/);
  await game.shot('01-pickup');
  await game.waitFor(s => s.startTime >= -1.2 && s.mode === 'countdown');
  await game.sleep(160);
  assert.match(await game.evaluate("document.querySelector('#hud .hp-message p').textContent"), /guardrails/);
  await game.shot('02-message');
  const green = await game.waitFor(s => s.mode === 'race');
  const first = green.taxiCones[0].distance;
  assert.equal(green.heart.trip.kind, 'rail');
  await game.debug('teleport', first - 19, 130, 3, 0);
  await game.down('KeyW');
  const hit = await game.waitFor(s => s.taxiCones[0].height > 0.05);
  assert.ok(hit.taxiCones[0].distance > first);
  assert.equal(hit.collisions, 0);
  assert.equal(hit.heart.trip.failed, false);
  await game.up('KeyW'); await game.shot('03-cone');
  await game.debug('finish', true, 0, true);
  const result = await game.getState();
  assert.equal(result.heart.trip.earned, 25000);
  for (let i = 0; i < 80; i++) {
    if (await game.evaluate("!!document.querySelector('#cover-overlay.visible .mc-cover')")) break;
    await game.sleep(150);
  }
  await game.press('Enter', 2000);
  const sheet = await game.evaluate("document.querySelector('.rs-panel .taxi-stats')?.innerText");
  assert.match(sheet ?? '', /25,000 PTS/);
  assert.match(sheet, /TRIP SCORE/);
  await game.sleep(2600);
  await game.shot('04-result');
  await game.debug('race', { game: 'challenge', circuit: 'coast', course: 'free' });
  await game.debug('skipLoading');
  const other = await game.waitFor(s => !s.loading && s.mode === 'countdown');
  assert.equal(other.heart, null);
  assert.equal(other.taxiCones, undefined);
  assert.ok(other.startTime >= 0);
  console.log('Pickup, SMS, cone impact, 25,000-point tip, result sheet and solo isolation passed.');
}
