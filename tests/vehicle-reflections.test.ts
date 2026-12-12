import test from 'node:test';
import assert from 'node:assert/strict';
import { RepeatWrapping, Vector3 } from 'three';
import { carSurface } from '../src/render/carSurface';
import { VehicleReflections } from '../src/render/vehicleReflections';

test('factory glass aliases stay local to the source car and exclude the lamp lenses', () => {
  assert.equal(carSurface('Material.004', 'rc_paint', 'honda-nsx'), 'glass');
  assert.equal(carSurface('Material.004', 'rc_paint', 'toyota-ae86'), undefined);
  assert.equal(carSurface('Glass', 'rc_paint', 'honda-civic-ek9'), 'glass');
  assert.equal(carSurface('glass', 'rc_paint', 'honda-civic-ek9'), undefined);
  assert.equal(carSurface('Taillight_Glass', 'Body_Color', '458'), undefined);
  assert.equal(carSurface('Body_01_MAT', 'rc_paint', 'lamborghini-diablo'), 'paint');
});

test('reflections stay anchored when the camera moves, repeat along the road, and stop scrolling in the studio', () => {
  const finish = new VehicleReflections();
  const strip = finish.texture;
  const car = new Vector3(25, 0, 40), right = new Vector3(-1, 0, 0), camera = new Vector3(26, 1, 32);
  function phase(distance: number) {
    finish.road(distance, right, car, camera, true, 1, 0);
    const frame = finish.travel.value;
    const raw = frame.z + (car.x - camera.x) * frame.x + (car.z - camera.z) * frame.y;
    return raw - Math.floor(raw);
  }
  const parked = phase(209);
  camera.z += 20;
  assert.ok(Math.abs(phase(209) - parked) < 1e-8);
  assert.ok(phase(211) < .02);
  finish.road(211, right, car, camera, true, 0, 1);
  assert.equal(finish.light.value.y, 0);
  finish.studio();
  assert.equal(finish.travel.value.lengthSq(), 0);
  assert.equal(finish.texture, strip);
  assert.equal(strip.wrapS, RepeatWrapping);
  assert.equal(strip.generateMipmaps, true);
  finish.dispose();
});
