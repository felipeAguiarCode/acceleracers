import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CIRCUITS, selectCircuit } from '../src/circuits';
import { RAIL_OFFSET, ROSSO_TRACK, TOTAL_LENGTH, getRoadSample } from '../src/track';
import { getChevronMatrix } from '../src/world/common';

test('bend chevrons stand outside the bend and point into it, on every circuit', () => {
  for (const circuit of CIRCUITS) {
    selectCircuit(circuit.id);
    let checked = 0;
    for (let s = 50; s < TOTAL_LENGTH - 50; s += 26) {
      const curvature = ROSSO_TRACK.curvature(s);
      if (Math.abs(curvature) <= 0.0017) continue;
      const sample = getRoadSample(s);
      const matrix = getChevronMatrix(s, curvature);
      const position = new THREE.Vector3().setFromMatrixPosition(matrix);
      // The arrow is the texture's +u: the plane's local +x after the instance transform (scale included).
      const arrow = new THREE.Vector3(1, 0, 0).transformDirection(matrix);
      const toSign = position.clone().sub(sample.position);
      const bend = Math.sign(curvature); // +1: right-hand bend
      // The arrow points toward the inside of the bend (the driver's right in a right-hand bend).
      assert.ok(arrow.dot(sample.right) * bend > 0.9, `${circuit.id} at ${s}: arrow into the bend`);
      // The sign stands on the outside rail (left of the road in a right-hand bend).
      assert.ok(toSign.dot(sample.right) * bend < -RAIL_OFFSET, `${circuit.id} at ${s}: sign outside the bend`);
      // It faces the oncoming driver.
      const normal = new THREE.Vector3(0, 0, 1).transformDirection(matrix);
      const ahead = sample.forward.clone().setY(0).normalize();
      assert.ok(normal.dot(ahead) < -0.9, `${circuit.id} at ${s}: facing the oncoming driver`);
      checked++;
    }
    // A straight circuit (the Neon Highway, R192) has no bend, so no chevron; every other one has several.
    assert.ok(circuit.straight ? checked === 0 : checked > 3, `${circuit.id}: bends with chevrons`);
  }
  selectCircuit('coast');
});
