import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EFFECTS, createDriftEffects, type EffectsFrame } from '../src/render/effects';
import { createExhaustFlames } from '../src/render/exhaustFlames';

const STEP = 1 / 60;

function driftFrame(overrides: Partial<EffectsFrame> = {}): EffectsFrame {
  return {
    active: true,
    wheels: [new THREE.Vector3(-0.8, 0.05, -1.3), new THREE.Vector3(0.8, 0.05, -1.3), new THREE.Vector3(-0.8, 0.05, 1.3), new THREE.Vector3(0.8, 0.05, 1.3)],
    forward: new THREE.Vector3(0, 0, 1),
    right: new THREE.Vector3(-1, 0, 0),
    velocity: new THREE.Vector3(0, 0, 42),
    speedKmh: 150,
    slip: 0.7,
    drifting: true,
    multiplier: 1,
    styleRank: -1,
    throttle: 1,
    braking: false,
    offRoad: false,
    heat: true,
    scraping: false,
    scrapeSide: 1,
    smokeColor: new THREE.Color('#f6f3ec'),
    camera: new THREE.PerspectiveCamera(),
    ...overrides,
  };
}

/** Runs the effects for `seconds` and records when sparks and flames first show up. */
function run(effects: ReturnType<typeof createDriftEffects>, frame: EffectsFrame, seconds: number, clock: { t: number; sparks?: number; flames?: number }): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    effects.update(STEP, frame);
    clock.t += STEP;
    const stats = effects.stats();
    if (clock.sparks === undefined && stats.sparks > 0) clock.sparks = clock.t;
    if (clock.flames === undefined && stats.flames > 0) clock.flames = clock.t;
  }
}

test('drift smoke starts thin and thickens over a few seconds', () => {
  const effects = createDriftEffects(new THREE.Scene());
  const clock = { t: 0 };
  run(effects, driftFrame(), 0.5, clock);
  const early = effects.levels().build;
  assert.ok(early > 0.05 && early < 0.25, `build after 0.5 s: ${early}`);
  run(effects, driftFrame(), EFFECTS.smokeBuildTime, clock);
  assert.equal(effects.levels().build, 1);
  // Straightening up thins it out again.
  run(effects, driftFrame({ drifting: false, slip: 0 }), EFFECTS.smokeFadeTime + 0.1, clock);
  assert.equal(effects.levels().build, 0);
  effects.dispose();
});

test('OutRun emits smoke and flame from the two rear tyres and the outside front tyre', () => {
  for (const side of [-1, 1]) {
    const scene = new THREE.Scene();
    const effects = createDriftEffects(scene);
    const frame = driftFrame({
      outrun: true, slip: side * 0.7, steering: side * 0.8, velocity: new THREE.Vector3(),
      wheels: [new THREE.Vector3(-30, 0, -40), new THREE.Vector3(30, 0, -40),
        new THREE.Vector3(-30, 0, 40), new THREE.Vector3(30, 0, 40)],
    });
    run(effects, frame, 20, { t: 0 });
    for (const pool of scene.children.slice(0, 2) as THREE.Mesh<THREE.InstancedBufferGeometry>[]) {
      const positions = pool.geometry.getAttribute('iPos');
      const data = pool.geometry.getAttribute('iData');
      const visible = Array.from({ length: pool.geometry.instanceCount }, (_, index) => index)
        .filter(index => data.getY(index) > 0);
      const front = visible.filter(index => positions.getZ(index) > 15);
      assert.ok(front.length > 0);
      assert.ok(front.every(index => Math.sign(positions.getX(index)) === side));
      for (const rear of [-1, 1]) {
        assert.ok(visible.some(index => positions.getZ(index) < -15 && Math.sign(positions.getX(index)) === rear));
      }
    }
    effects.dispose();
  }
});

test('tyre plumes point against the velocity of a sliding car and submit only live flames', () => {
  const scene = new THREE.Scene();
  const effects = createDriftEffects(scene);
  const frame = driftFrame({ velocity: new THREE.Vector3(30, 0, 42), multiplier: 5, styleRank: 6 });
  run(effects, frame, 15, { t: 0 });
  const flame = scene.children[1] as THREE.Mesh<THREE.InstancedBufferGeometry>;
  const { instanceCount } = flame.geometry;
  const trail = flame.geometry.getAttribute('iVel');
  assert.ok(instanceCount > 0 && instanceCount === effects.stats().flames);
  for (let i = 0; i < instanceCount; i++) {
    assert.ok(trail.getX(i) < 0 && trail.getZ(i) < 0, 'flame points back along the slide');
    assert.ok(trail.getY(i) > 0, 'flame lifts off the tyre contact patch');
  }
  effects.reset();
  assert.equal(flame.geometry.instanceCount, 0);
  effects.dispose();
});

test('the exhaust fires briefly from each configured outlet on a shift or high-rev throttle lift', () => {
  const car = new THREE.Group();
  const exhaust = createExhaustFlames(car);
  const jets = car.getObjectByName('exhaust-flames')!;
  const ports = [new THREE.Vector3(-0.6, 0.4, -2), new THREE.Vector3(0.6, 0.4, -2)];
  exhaust.setPorts(ports, new THREE.Color('red'));
  assert.equal(jets.visible, false);
  exhaust.update(STEP, 0.1, 1, 0.8);
  assert.equal(jets.visible, true);
  assert.deepEqual(jets.children.map(jet => jet.position.toArray()), ports.map(port => port.toArray()));
  for (let i = 0; i < 33; i++) exhaust.update(STEP, 0, 1, 0.8);
  assert.equal(jets.visible, false);
  exhaust.update(STEP, 0, 0, 0.8);
  assert.equal(jets.visible, true);
  exhaust.setPorts([], new THREE.Color('red'));
  exhaust.update(STEP, 0.1, 1, 0.8);
  assert.equal(jets.visible, false);
  exhaust.dispose();
});

test('a long drift heats the tyres up: sparks first, then small flames, then full fire, slowly', () => {
  const effects = createDriftEffects(new THREE.Scene());
  const clock: { t: number; sparks?: number; flames?: number } = { t: 0 };
  run(effects, driftFrame(), 3, clock);
  assert.equal(effects.stats().flames, 0, 'no fire in the first seconds');
  assert.ok(effects.levels().heat < EFFECTS.flameHeat[0]);
  run(effects, driftFrame(), 30, clock);
  assert.equal(effects.levels().heat, 1);
  assert.ok(clock.sparks !== undefined && clock.flames !== undefined);
  assert.ok(clock.sparks < clock.flames - 2, `sparks at ${clock.sparks.toFixed(1)} s, flames at ${clock.flames.toFixed(1)} s`);
  assert.ok(clock.flames > 4, `flames already at ${clock.flames.toFixed(1)} s`);
  assert.ok(effects.stats().flames > 0 && effects.stats().sparks > 0);
  effects.dispose();
});

test('full heat takes longer at ×1 than with a high multiplier and rank, and cools off after the drift', () => {
  const timeToFull = (multiplier: number, styleRank: number) => {
    const effects = createDriftEffects(new THREE.Scene());
    let t = 0;
    while (effects.levels().heat < 1 && t < 60) { effects.update(STEP, driftFrame({ multiplier, styleRank })); t += STEP; }
    effects.dispose();
    return t;
  };
  const slow = timeToFull(1, -1);
  const fast = timeToFull(5, 6);
  assert.ok(slow > 10 && slow < 25, `×1: ${slow.toFixed(1)} s`);
  assert.ok(fast < slow * 0.75, `×5 SSS: ${fast.toFixed(1)} s`);

  const effects = createDriftEffects(new THREE.Scene());
  run(effects, driftFrame({ multiplier: 5, styleRank: 6 }), 30, { t: 0 });
  run(effects, driftFrame({ drifting: false, slip: 0 }), EFFECTS.burnCoolTime + 0.2, { t: 0 });
  assert.equal(effects.levels().heat, 0);
  effects.dispose();
});

test('only the player in a race heats up (the title duel keeps plain smoke)', () => {
  const effects = createDriftEffects(new THREE.Scene());
  run(effects, driftFrame({ heat: false, multiplier: 5, styleRank: 6 }), 20, { t: 0 });
  assert.equal(effects.levels().heat, 0);
  assert.equal(effects.levels().build, 1);
  assert.equal(effects.stats().flames, 0);
  effects.dispose();
});

test('setting the same quality every frame keeps the smoke (the duel rival sets it each frame, R212 fix)', () => {
  const effects = createDriftEffects(new THREE.Scene());
  const frame = driftFrame({ heat: false });
  let peak = 0;
  for (let i = 0; i < 90; i++) {
    effects.setQuality('high');
    effects.update(STEP, frame);
    peak = Math.max(peak, effects.stats().smoke);
  }
  // A frame's worth is a handful of puffs; 1.5 s of drift keeps well over a hundred alive.
  assert.ok(peak > 100, `smoke alive ${peak}`);
  effects.setQuality('low');
  assert.equal((effects.update(STEP, driftFrame({ active: false })), effects.stats().smoke), 0, 'a real change still clears the pools');
  effects.dispose();
});
