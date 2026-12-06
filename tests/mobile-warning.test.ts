import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOBILE_WARNING, phoneLike } from '../src/ui/mobileWarning';

const desk = { screenWidth: 1920, screenHeight: 1080, coarse: false };

test('phone warning (R279): phone-size screens get it, computers do not', () => {
  // Phones, upright and on their side.
  for (const [width, height] of [[390, 844], [412, 915], [360, 740], [844, 390], [915, 412], [320, 568]]) {
    assert.equal(phoneLike({ width, height, screenWidth: width, screenHeight: height, coarse: true }), true, `${width}×${height}`);
  }
  // A phone browser in desktop mode reports a big viewport, but the touch screen is still phone-sized.
  assert.equal(phoneLike({ width: 980, height: 1800, screenWidth: 393, screenHeight: 852, coarse: true }), true);
  // Computers and laptops, also with a small but usable window.
  for (const [width, height] of [[1280, 720], [1920, 1080], [1366, 768], [1024, 640], [800, 600]]) {
    assert.equal(phoneLike({ width, height, ...desk }), false, `${width}×${height}`);
  }
  // A desktop window squeezed to a phone's size gets it too (the screen is what it would be on a phone).
  assert.equal(phoneLike({ width: 420, height: 800, ...desk }), true);
  // Tablets (short side over the limit) are left alone.
  assert.equal(phoneLike({ width: 768, height: 1024, screenWidth: 768, screenHeight: 1024, coarse: true }), false);
  assert.equal(phoneLike({ width: 1180, height: 820, screenWidth: 1180, screenHeight: 820, coarse: true }), false);
  assert.ok(MOBILE_WARNING.storageKey.startsWith('rosso-'));
});
