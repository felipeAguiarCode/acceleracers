import assert from 'node:assert/strict';
import test from 'node:test';
import type { DetailGenerator, DetailShape } from '../src/procedural/stageDetails/batch.ts';
import { acousticScreen } from '../src/procedural/stageDetails/acousticScreen.ts';
import { distancePost } from '../src/procedural/stageDetails/distancePost.ts';
import { drainageGrate } from '../src/procedural/stageDetails/drainageGrate.ts';
import { freightStack } from '../src/procedural/stageDetails/freightStack.ts';
import { marshalPost } from '../src/procedural/stageDetails/marshalPost.ts';
import { navigationBeacon } from '../src/procedural/stageDetails/navigationBeacon.ts';
import { railSignal } from '../src/procedural/stageDetails/railSignal.ts';
import { scenicLookout } from '../src/procedural/stageDetails/scenicLookout.ts';
import { serviceCabinet } from '../src/procedural/stageDetails/serviceCabinet.ts';
import { stoneRetainingWall } from '../src/procedural/stageDetails/stoneRetainingWall.ts';
import { tunnelSafetyPanel } from '../src/procedural/stageDetails/tunnelSafetyPanel.ts';

const details: Record<string, DetailGenerator> = { acousticScreen, distancePost, drainageGrate, freightStack,
  marshalPost, navigationBeacon, railSignal, scenicLookout, serviceCabinet, stoneRetainingWall, tunnelSafetyPanel };

test('stage furniture fits its placement envelope in every variant', () => {
  for (const [name, generator] of Object.entries(details)) for (let variation = 0; variation < 4; variation++) {
    const foundation = .63;
    const [width, length, height] = generator.size;
    let parts = 0;
    const check: DetailShape['box'] = (x, y, z, w, h, d, _color, tilt = 0) => {
      assert.ok([w, h, d].every(value => value > 0), `${name} has positive dimensions`);
      const halfY = (Math.abs(h * Math.cos(tilt)) + Math.abs(d * Math.sin(tilt))) / 2;
      const halfZ = (Math.abs(d * Math.cos(tilt)) + Math.abs(h * Math.sin(tilt))) / 2;
      assert.ok(Math.abs(x) + w / 2 <= width + 1e-6, `${name} stays within its width`);
      assert.ok(Math.abs(z) + halfZ <= length + 1e-6, `${name} stays within its length`);
      assert.ok(y + halfY <= height + 1e-6 && y - halfY >= -foundation - 1e-6, `${name} stays within its height`);
      parts++;
    };
    generator.draw({ box: check, lens: check,
      cylinder: (x, y, z, radius, h, color) => check(x, y, z, radius * 2, h, radius * 2, color) },
    { distance: 12345, stage: 4, side: variation % 2 ? -1 : 1, accent: '#fcba6e', variation, snow: variation > 1, foundation });
    assert.ok(parts > 0, name);
  }
});
