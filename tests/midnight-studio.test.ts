import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import * as THREE from 'three';
import { content, emptyCatalog, installCars } from '../src/content/catalog';
import { installTracks } from '../src/content/roads';
import { assignWheelNodes } from '../src/content/vehicleRig';
import { placedProps } from '../src/content/scene';
import { CARS, getGearLimit } from '../src/game';
import { CIRCUITS } from '../src/circuits';
import { stageWeather } from '../src/heartRoads';
import type { Chunk } from '../src/world/common';

afterEach(() => Object.assign(content, emptyCatalog()));
test('an empty studio catalog keeps every circuit instance and all gear limits', () => {
  assert.ok(installTracks(CIRCUITS).every((c, i) => c === CIRCUITS[i]));
  const cars = structuredClone(CARS);
  installCars(cars);
  assert.deepEqual(cars, CARS);
});
test('a cloned drivetrain uses its own gear cutoffs without modifying its donor', () => {
  const base = CARS[0],
    cars = structuredClone(CARS);
  content.cars.custom = { base: base.id, props: { acceleration: 53 }, limits: [80, 147, 290] };
  installCars(cars);
  const car = cars.at(-1)!;
  assert.equal(car.acceleration, 53);
  assert.deepEqual(
    [1, 2, 3].map((g) => Math.round(getGearLimit(car, g))),
    [80, 147, 290],
  );
  assert.deepEqual(cars[0], base);
});
test('a track draft uses the authored grade, lane offsets, checkpoints and obstacle footprint', () => {
  const base = CIRCUITS.find((c) => c.id === 'highway')!;
  const checkpoints = base.stages.slice(1).map((s) => s.start + 4);
  content.tracks.custom = {
    base: base.id,
    width: 20,
    lanes: [-6, -2, 2, 6],
    checkpoints,
    segments: [{ start: 150, end: 300, turn: 1, radius: 400, grade: 4 }],
    props: [
      {
        id: 'crate',
        model: 'rock_small',
        distance: 80,
        lateral: 4,
        height: 0,
        angle: Math.PI / 2,
        scale: 2,
        solid: true,
        width: 2,
        length: 6,
      },
    ],
  };
  const c = installTracks([base])[1];
  assert.ok(Math.abs(c.track().grade(200) - 0.04) < 1e-7);
  assert.ok(Math.abs(c.track().curvature(200) - 1 / 400) < 1e-7);
  assert.equal(c.profile.roadHalfWidth, 10);
  assert.deepEqual(
    c.stages.slice(1).map((s) => s.start),
    checkpoints,
  );
  assert.equal(c.obstacles![0].lateral, -4);
  assert.equal(c.obstacles![0].halfWidth, 3);
  assert.equal(c.obstacles![0].end - c.obstacles![0].start, 2);
});
test('moving one generated prop across chunks replaces the original only once', () => {
  const prop = { distance: 20, lateral: 4, height: 2, angle: 0, scale: 1 };
  const chunk = (start: number): Chunk => ({
    start,
    end: start + 100,
    group: new THREE.Group(),
    detail: new THREE.Group(),
    placements: { rock_small: start ? [] : [prop] },
  });
  const chunks = [chunk(0), chunk(100)];
  placedProps(
    chunks,
    { base: 'coast', props: [{ ...prop, id: 'rock_small:0:0', model: 'rock_small', distance: 112 }] },
    true,
  );
  assert.deepEqual(chunks[0].placements.rock_small, []);
  assert.equal(chunks[1].placements.rock_small[0].distance, 112);
});
test('assigning imported wheel meshes keeps their world coordinates and creates a hub at the centre', () => {
  const root = new THREE.Group(),
    wheel = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  root.position.set(8, 2, 2);
  wheel.position.set(1, 0, 3);
  root.add(wheel);
  const old = wheel.getWorldPosition(new THREE.Vector3());
  assignWheelNodes(root, { FR: '0' });
  assert.equal(wheel.parent?.name, 'rc_wheel_FR');
  assert.ok(wheel.getWorldPosition(new THREE.Vector3()).distanceTo(old) < 1e-6);
});
test('a hidden wagon removes only its collision from the coupled consist', () => {
  const c = CIRCUITS.find((c) => c.id === 'ghostline')!,
    wagon = c.obstacles!.find((w) => w.cars > 1)!;
  content.tracks.custom = {
    base: c.id,
    props: [
      {
        id: 'wagon:' + wagon.start + ':0',
        model: 'ghost_boxcar',
        distance: wagon.start,
        lateral: 0,
        height: 0,
        scale: 1,
        angle: 0,
        hidden: true,
      },
    ],
  };
  const result = installTracks([c])[1].obstacles!;
  assert.ok(result.every((w) => w.start !== wagon.start));
  assert.ok(result.some((w) => w.start > wagon.start && w.end <= wagon.end + 0.01));
});
test('a weather schedule blends adjoining eclipse stages and keeps automatic Taxi events available', () => {
  assert.equal(stageWeather('eclipse-in', 'eclipse-out', 0, 2699, 2700).eclipse, 1);
  assert.equal(stageWeather('eclipse-out', undefined, 1, 920, 2700).eclipse, 0);
  const road = CIRCUITS.find((c) => c.id === 'cassino-laguna')!.heartRoad!;
  content.environment[road.id] = { weather: [null, 'fog', null, null, null] };
  road.reset(() => 0.1);
  assert.equal(road.weather(2800).event, 'fog');
  assert.equal(typeof road.weather(0).event, 'string');
});
