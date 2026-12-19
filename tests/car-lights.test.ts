import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';
import { CARS } from '../src/game.ts';
import { CAR_HEADLAMPS, flameHsl, headLamp, rearLayout } from '../src/carLights.ts';
import { HEAD_BEAMS, poolBrightness, poolOnRoad } from '../src/render/headBeams.ts';
import { headlightLevel } from '../src/render/vehicleOptics.ts';

const root = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => fs.readFileSync(resolve(root, ...parts), 'utf8');

test('night intros keep the headlights on even with a low road-light setting', () => {
  assert.equal(headlightLevel(0, 1, false), 1);
  assert.equal(headlightLevel(0.2, 1, true), 1);
  assert.equal(headlightLevel(0.6, 0, false), 0.6);
  assert.equal(headlightLevel(0, 0, true), 0.8);
});

test('R253: every car has its own measured headlamp point, on the front of its model', () => {
  for (const car of CARS) {
    const lamp = CAR_HEADLAMPS[car.id];
    assert.ok(lamp, `${car.id} has a lamp point`);
    const [x, y, z] = lamp;
    assert.ok(x > 0.3 && x < 0.85, `${car.id}: lamp ${x} m from the centre`);
    assert.ok(y > 0.3 && y < 0.95, `${car.id}: lamp ${y} m high`);
    assert.ok(z <= car.length / 2 && z > car.length / 2 - 0.7, `${car.id}: lamp at z ${z} (nose ${car.length / 2})`);
    assert.deepEqual(headLamp(car.id, car.length), lamp);
    const donor = CARS.find(entry => entry.id === car.taxiBase);
    if (donor?.modelPath === car.modelPath) assert.equal(lamp, CAR_HEADLAMPS[donor.id]);
  }
  // Measured, not one spot for all: the points differ from car to car.
  const distinct = new Set(Object.values(CAR_HEADLAMPS).map(point => point.join(',')));
  assert.ok(distinct.size >= CARS.filter(car => !car.taxiBase).length - 4, `${distinct.size} distinct points`);
  // A car with no measurement still gets a lamp, behind its nose.
  const [, , z] = headLamp('future-car', 4.4);
  assert.ok(z < 2.2);
});

test('R253: the glows, the spot lamp and the beams use the car\'s lamps, for the player and the rival', () => {
  const renderer = read('src', 'renderer.ts');
  assert.ok(!renderer.includes('0.66, 0.68, half + 0.1'), 'no shared fixed head glow point left');
  assert.equal(renderer.match(/headLamp\(car\.id, car\.length\)/g)?.length, 3, 'player, duel rival and pack rivals');
  assert.match(renderer, /front\.position\.set\(side \* lamp\[0\], lamp\[1\], lamp\[2\]/);
  assert.match(renderer, /headGlows\.forEach\(\(sprite, index\) => sprite\.position\.set\(\(index \? 1 : -1\) \* lamp\[0\], lamp\[1\], lamp\[2\]/);
  assert.match(renderer, /rivalHeadGlows\.forEach\(\(sprite, index\) => sprite\.position\.set\(\(index \? 1 : -1\) \* lamp\[0\], lamp\[1\], lamp\[2\]/);
  assert.match(renderer, /headlight\.position\.set\(0, lamp\[1\], half \+ 0\.2\)/);
  assert.match(renderer, /rivalHeadlight\.position\.y \+= rivalLampHeight/);
  // Beams on both cars: shafts on the body group, the pool in the scene, dark when the car is hidden.
  assert.match(renderer, /tilt\.add\(headBeams\.cones\)/);
  assert.match(renderer, /rivalTilt\.add\(rivalHeadBeams\.cones\)/);
  assert.match(renderer, /scene\.add\(headBeams\.pool\)/);
  assert.match(renderer, /scene\.add\(rivalHeadBeams\.pool\)/);
  assert.match(renderer, /rivalHeadBeams\.update\(0, camera, null\)/);
  assert.match(renderer, /headBeams\.update\(0, camera, null\)/);
});

test('rear lenses follow the taxi donor, while flame tints are distinct across the roster', () => {
  const colors = new Set<string>();
  for (const car of CARS) {
    const [x, y, width, outlets = [], pipeY, , heights] = rearLayout(car);
    assert.ok(x >= 0.4 && x < (car.id === 'chrysler-saratoga' ? 0.96 : 0.85) && y > 0.45 && y < 1.1 && width >= 0.12 && width < 0.65, car.id);
    const ports = outlets.map((port, i) => [port, heights?.[i] ?? pipeY].join(','));
    assert.ok(outlets.length <= 4 && new Set(ports).size === outlets.length && outlets.every(port => Math.abs(port) < 0.85), car.id);
    const donor = CARS.find(entry => entry.id === car.taxiBase);
    if (donor) assert.equal(rearLayout(car), rearLayout(donor));
    colors.add(flameHsl(car.id).join(','));
  }
  assert.equal(colors.size, CARS.length);
  // The Dino brakes on the inner red pair. The neighbouring amber pair sits further out.
  const dino = CARS.find(car => car.id === 'ferrari-dino')!;
  assert.ok(Math.abs(rearLayout(dino)[0] - .42) < .025);
});

test('R253: the light pool on the road — dark under the bumper, bright a few metres ahead, gone at the far end, on the tarmac only', () => {
  const lampX = 0.6;
  assert.equal(poolBrightness(0, 0, lampX), 0, 'nothing under the bumper');
  const near = poolBrightness(lampX, 6, lampX);
  assert.ok(near > 0.5, `bright a few metres ahead (${near.toFixed(2)})`);
  assert.ok(poolBrightness(lampX, 20, lampX) < near, 'dims with the distance');
  assert.equal(poolBrightness(0, HEAD_BEAMS.poolFar, lampX), 0, 'gone at the far end');
  // Symmetric about the car's axis, darker far off to the side.
  assert.equal(poolBrightness(-1.1, 8, lampX).toFixed(6), poolBrightness(1.1, 8, lampX).toFixed(6));
  assert.ok(poolBrightness(4, 6, lampX) < poolBrightness(0.6, 6, lampX) * 0.2);
  // Widens with the distance: at 2 m off the axis there is more light at 15 m than at 4 m (relative to the lobe).
  assert.ok(poolBrightness(2, 15, lampX) / poolBrightness(lampX, 15, lampX) > poolBrightness(2, 4, lampX) / poolBrightness(lampX, 4, lampX));
  // On the tarmac all of it, past the shoulder none.
  assert.equal(poolOnRoad(0, 5.5, 7), 1);
  assert.equal(poolOnRoad(5.7, 5.5, 7), 1);
  assert.equal(poolOnRoad(-9, 5.5, 7), 0);
  // Cool white, not the street lamps' sodium orange.
  const blue = HEAD_BEAMS.color & 0xff, red = HEAD_BEAMS.color >> 16;
  assert.ok(blue >= red, 'cool white');
});
