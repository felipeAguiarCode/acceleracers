import test from 'node:test';
import assert from 'node:assert/strict';
import type { Mesh } from 'three';
import { SPEED_LINES, clearAt, createSpeedLines, streakWeight } from '../src/render/speedLines';

test('anime speed lines: dense at the sides and in the sky, sparse over the road, middle and car kept clear', () => {
  const right = streakWeight(0), left = streakWeight(Math.PI), up = streakWeight(-Math.PI / 2), down = streakWeight(Math.PI / 2);
  assert.ok(right > 0.95 && left > 0.95 && up > 0.95, 'sides and sky');
  assert.ok(down < 0.2, `road below: ${down}`);
  assert.ok(down > 0, 'never fully empty');
  assert.ok(clearAt(Math.PI / 2) > clearAt(0) + 0.3, 'more clearance straight below (the car)');
  assert.ok(clearAt(0) >= SPEED_LINES.clearRadius && SPEED_LINES.tipFar < 1);
});

test('the high-speed band adds visible streaks in both quality modes within the same geometry budget', () => {
  function measure(kmh: number, quality: 'high' | 'low') {
    const lines = createSpeedLines({ clientWidth: 1280, clientHeight: 720 } as HTMLElement);
    lines.setQuality(quality);
    const mesh = lines.overlay.scene.children[0] as Mesh;
    const buffer = mesh.geometry.getAttribute('position');
    let total = 0;
    for (let frame = 0; frame < 150; frame++) {
      lines.render(1 / 60, { active: true, drifting: false, speedKmh: kmh });
      const vertices = mesh.geometry.drawRange.count;
      assert.ok(vertices <= SPEED_LINES.slots[quality] * 6);
      if (frame >= 60) total += vertices;
    }
    assert.equal(mesh.geometry.getAttribute('position'), buffer);
    lines.dispose();
    return total;
  }
  for (const quality of ['high', 'low'] as const) assert.ok(measure(345, quality) > 1.15 * measure(300, quality));
});
