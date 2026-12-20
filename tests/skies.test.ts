// R283: refined night skies, each circuit with its own character, changing from stage to stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { CIRCUITS, type CircuitId } from '../src/circuits';
import { getDayPhase } from '../src/render/atmosphere';
import { COAST_PROFILE, COAST_TRACK, getRoadSample, setActiveTrack } from '../src/track';
import {
  MOON_RADIUS, SKIES, STAGE_BLEND, cloudNoise, galaxyMatrix, lightningAt, moonDirection, skyDirection, skyLookAt, type SkyLookSpec,
} from '../src/render/skies';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const IDS = CIRCUITS.map(circuit => circuit.id);
const base = (id: CircuitId) => SKIES[id].base;
const lum = (rgb: readonly number[]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

test('day and night stay fixed across every stage, and a cycle reaches night before the finish on short circuits too', () => {
  for (const circuit of CIRCUITS) {
    const total = circuit.profile.length;
    for (const stage of circuit.stages) {
      assert.equal(getDayPhase('day', stage.end, total).night, 0, circuit.id);
      assert.equal(getDayPhase('night', stage.start, total).night, 1, circuit.id);
    }
    assert.equal(getDayPhase('cycle', 0, total).night, 0, circuit.id);
    const dusk = getDayPhase('cycle', total * 0.68, total);
    assert.ok(dusk.warmth === 1 && dusk.night > 0 && dusk.night < 1, circuit.id);
    assert.equal(getDayPhase('cycle', total * 0.9, total).night, 1, circuit.id);
  }
});

test('every circuit has its own night sky, with sane values', () => {
  assert.deepEqual(Object.keys(SKIES).sort(), [...IDS].sort());
  const keys = Object.keys(base('coast')).sort();
  for (const id of IDS) {
    const sky = SKIES[id];
    const stages = CIRCUITS.find(circuit => circuit.id === id)!.stages;
    assert.ok(sky.character.length > 30, `${id}: says what it should feel like`);
    assert.deepEqual(Object.keys(sky.base).sort(), keys, `${id}: a full base look`);
    assert.ok(sky.stages.length <= stages.length, `${id}: no changes for stages that do not exist`);
    for (const spec of [sky.base, ...sky.stages.map(change => ({ ...sky.base, ...change }))]) {
      for (const key of ['stars', 'starDensity', 'milkyWay', 'cloudCover', 'cloudOpacity', 'haze', 'cityGlow', 'moonHaze'] as const) {
        assert.ok(spec[key] >= 0 && spec[key] <= 2, `${id}.${key} = ${spec[key]}`);
      }
      assert.ok(spec.cloudCover <= 0.8, `${id}: never a closed overcast (the moon and stars must show)`);
      assert.ok(spec.lightning >= 0 && spec.lightning <= 3, `${id}: lightning stays rare`);
      // Always night: the zenith stays dark and the horizon only glows.
      assert.ok(lum(spec.top) < 0.02, `${id}: a dark zenith (${spec.top})`);
      assert.ok(lum(spec.horizon) < 0.12, `${id}: a night horizon (${spec.horizon})`);
    }
  }
});

test('the skies have different characters: sea, moon pass, spring haze, sea bridges, city glow, smog', () => {
  // No two circuits share a base look.
  for (let i = 0; i < IDS.length; i++) {
    for (let j = i + 1; j < IDS.length; j++) assert.notDeepEqual(base(IDS[i]), base(IDS[j]), `${IDS[i]} vs ${IDS[j]}`);
  }
  // Mountains: the clearest air, the most stars and the strongest Milky Way.
  for (const id of ['coast', 'sakura', 'shiosai', 'miami', 'highway', 'ghostline'] as const) {
    assert.ok(base('touge').stars > base(id).stars, `touge has more stars than ${id}`);
    assert.ok(base('touge').milkyWay > base(id).milkyWay, `touge has a stronger Milky Way than ${id}`);
    // Tsukimi ("moon viewing"): the biggest moon, golden.
    assert.ok(SKIES.touge.placement.moon.size > SKIES[id].placement.moon.size, `touge has the biggest moon (vs ${id})`);
  }
  assert.ok(base('touge').moonColor[0] > base('touge').moonColor[2] + 0.3, 'a golden harvest moon');
  // Hanafubuki: hazy spring moon with a corona, the haziest horizon.
  for (const id of ['coast', 'touge', 'shiosai', 'miami', 'highway', 'ghostline'] as const) assert.ok(base('sakura').haze > base(id).haze, `sakura is hazier than ${id}`);
  assert.ok(base('sakura').moonCorona > 0.5 && base('sakura').moonHaze > 0.3, 'oborozuki: a veiled moon with a corona');
  // The cities: light pollution, few stars, no Milky Way, clouds lit from below.
  // R357: the Ghost Line's avenue too (sodium-lit clouds over Brickport).
  for (const id of ['miami', 'highway', 'ghostline'] as const) {
    assert.ok(base(id).cityGlow >= 0.4 && base(id).milkyWay === 0 && base(id).stars < 0.5, `${id}: a light-polluted sky`);
    assert.ok(lum(base(id).cloudUnder) > lum(base('coast').cloudUnder) * 2, `${id}: clouds lit from below by the city`);
  }
  assert.ok(base('miami').lightning > 0, 'Miami: far heat lightning over the water');
  for (const id of ['coast', 'touge', 'sakura', 'shiosai', 'highway', 'ghostline'] as const) assert.equal(base(id).lightning, 0, `${id}: no lightning`);
  // Costa Rossa keeps its signature: a magenta glow over the sea, a silver moon.
  const glow = base('coast').glow;
  assert.ok(glow[0] > glow[1] * 3 && glow[2] > glow[1] * 3, 'coast: magenta horizon glow');
  assert.ok(base('coast').moonColor[2] >= base('coast').moonColor[0], 'coast: a silver moon');
});

test('the sky changes from stage to stage and blends smoothly across the boundaries', () => {
  for (const id of IDS) {
    const stages = CIRCUITS.find(circuit => circuit.id === id)!.stages;
    const changed = SKIES[id].stages.filter(change => Object.keys(change).length > 0).length;
    if (CIRCUITS.find(circuit => circuit.id === id)?.lapLength) assert.equal(changed, 0, 'same sky on every lap');
    else assert.ok(changed >= 3, `${id}: at least three stages with their own sky (${changed})`);
    // Mid-stage, the look is exactly the stage's.
    stages.forEach((stage, index) => {
      const look = skyLookAt(id, (stage.start + stage.end) / 2);
      const spec: SkyLookSpec = { ...SKIES[id].base, ...(SKIES[id].stages[index] ?? {}) };
      assert.ok(Math.abs(look.stars - spec.stars) < 1e-9 && Math.abs(look.cloudCover - spec.cloudCover) < 1e-9, `${id} stage ${index + 1}`);
      assert.ok(Math.abs(look.top.r - spec.top[0]) < 1e-9);
    });
    // Nothing pops: 5 m apart, no value moves by more than a sliver.
    const length = stages[stages.length - 1].end;
    let previous = skyLookAt(id, 0);
    let worst = 0;
    for (let s = 5; s <= length; s += 5) {
      const look = skyLookAt(id, s);
      for (const key of ['stars', 'milkyWay', 'cloudCover', 'cityGlow', 'haze', 'glowStrength', 'cloudSpeed', 'lightning'] as const) {
        worst = Math.max(worst, Math.abs(look[key] - previous[key]));
      }
      previous = { ...look, top: look.top.clone() } as typeof look;
    }
    assert.ok(worst < 0.03, `${id}: largest step per 5 m ${worst.toFixed(4)} (blend ${STAGE_BLEND} m)`);
  }
});

test('the moon stands low over the horizon, clear of the top HUD, and is often in front of the driver', () => {
  try {
    for (const circuit of CIRCUITS) {
      const { elevation, size } = SKIES[circuit.id].placement.moon;
      assert.ok(elevation >= 8 && elevation <= 20, `${circuit.id}: moon at ${elevation}°`);
      assert.ok(size * MOON_RADIUS < 0.05, `${circuit.id}: a moon, not a planet`);
      const moon = moonDirection(circuit.id);
      assert.ok(Math.abs(moon.length() - 1) < 1e-9 && moon.y > 0);
      setActiveTrack(circuit.track(), circuit.profile);
      const length = circuit.profile.length;
      let ahead = 0, total = 0;
      for (let s = 0; s < length; s += 20) {
        const forward = getRoadSample(s).forward;
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(moon.x, moon.z) - Math.atan2(forward.x, forward.z)), Math.cos(Math.atan2(moon.x, moon.z) - Math.atan2(forward.x, forward.z))));
        if (off < THREE.MathUtils.degToRad(50)) ahead++;
        total++;
      }
      assert.ok(ahead / total >= 0.15, `${circuit.id}: moon ahead ${(ahead / total * 100).toFixed(0)}% of the course`);
    }
  } finally {
    setActiveTrack(COAST_TRACK, COAST_PROFILE);
  }
});

test('the Milky Way frame is a rotation that puts the galactic centre where the circuit wants it', () => {
  for (const id of IDS) {
    const m = galaxyMatrix(id);
    const { azimuth, elevation, tilt } = SKIES[id].placement.galaxy;
    assert.ok(Math.abs(m.determinant() - 1) < 1e-6, `${id}: a proper rotation`);
    const centre = skyDirection(azimuth, elevation).applyMatrix3(m);
    assert.ok(centre.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-6, `${id}: centre → galactic (0, 0, 1)`);
    // The band climbs at least as high as the circuit's tilt asks (and well above the horizon).
    const north = new THREE.Vector3(m.elements[1], m.elements[4], m.elements[7]);
    const top = Math.asin(Math.sqrt(Math.max(0, 1 - north.y * north.y)));
    assert.ok(THREE.MathUtils.radToDeg(top) > Math.max(30, Math.min(tilt, 60) - 5), `${id}: band peaks at ${THREE.MathUtils.radToDeg(top).toFixed(0)}°`);
  }
});

test('far lightning: rare double flickers, at about the asked rate, the same every run', () => {
  assert.deepEqual(lightningAt(123.4, 0), { amount: 0, azimuth: 0 });
  let flashes = 0, on = false, peak = 0;
  for (let t = 0; t < 3600; t += 0.05) {
    const { amount } = lightningAt(t, 1.2, 4);
    assert.ok(amount >= 0 && amount <= 1);
    peak = Math.max(peak, amount);
    if (amount > 0.3 && !on) flashes++;
    on = amount > 0.05;
  }
  assert.ok(peak > 0.9, 'a flash is bright');
  assert.ok(flashes > 40 && flashes < 110, `≈ 72 flashes in an hour at 1.2/min (got ${flashes})`);
  assert.deepEqual(lightningAt(1000.25, 2, 4), lightningAt(1000.25, 2, 4));
});

test('the cloud noise is equalised and tiles without a seam', () => {
  const size = 64;
  const data = cloudNoise(size, 1);
  assert.equal(data.length, size * size * 4);
  for (let channel = 0; channel < 4; channel++) {
    let sum = 0;
    for (let i = channel; i < data.length; i += 4) sum += data[i];
    assert.ok(Math.abs(sum / (size * size) - 127.5) < 2, `channel ${channel} is equalised`);
    // The step across the wrap is no bigger than a step inside the tile.
    let inside = 0, wrap = 0;
    for (let j = 0; j < size; j++) {
      inside += Math.abs(data[(j * size + size / 2) * 4 + channel] - data[(j * size + size / 2 - 1) * 4 + channel]);
      wrap += Math.abs(data[(j * size) * 4 + channel] - data[(j * size + size - 1) * 4 + channel]);
    }
    assert.ok(wrap < inside * 2 + size * 4, `channel ${channel}: wraps (${wrap} vs ${inside})`);
  }
});

test('the sky textures ship with source copies, licence note and credits (Solar System Scope, CC BY 4.0)', () => {
  for (const file of ['moon.jpg', 'milkyway.jpg']) {
    const shipped = resolve(project, 'dist', 'assets', 'sky', file);
    assert.ok(existsSync(shipped) && statSync(shipped).size > 20_000 && statSync(shipped).size < 400_000, `dist/assets/sky/${file}`);
    assert.ok(existsSync(resolve(project, 'source-assets', 'sky', file)), `source-assets/sky/${file}`);
  }
  const note = read('source-assets', 'sky', 'solarsystemscope-textures.license.txt');
  assert.match(note, /Creative Commons Attribution 4\.0/);
  assert.match(note, /2k_moon\.jpg/);
  assert.match(note, /8k_stars_milky_way\.jpg/);
  for (const [name, text] of [
    ['docs/credits.md', read('docs', 'credits.md')], ['LICENSES.md', read('LICENSES.md')],
    ['CREDITS.txt', read('dist', 'assets', 'CREDITS.txt')], ['credits dialog', read('src', 'main.ts')],
  ] as const) {
    assert.match(text, /Solar System Scope/, `${name} credits Solar System Scope`);
    assert.match(text, /CC BY 4\.0|creativecommons\.org\/licenses\/by\/4\.0/, `${name} names CC BY 4.0`);
  }
});

test('the renderer draws the circuit sky stage by stage; the old sprite clouds and the fixed moon are gone', () => {
  const renderer = read('src', 'renderer.ts');
  assert.match(renderer, /sky\.apply\(world\.circuit, distance, atmo, time, inTunnel, weather, pose\.heading, palette, rainExposure\b/);
  assert.doesNotMatch(renderer, /getTexture\('cloud'\)|sky\.clouds/);
  assert.match(renderer, /glareDirection\.copy\(moon > 0\.5 \? sky\.moonDirection : SKY_SUN\)/, 'the glare follows the circuit moon');
  assert.doesNotMatch(read('src', 'render', 'atmosphere.ts'), /export const MOON_DIRECTION/);
  // Nothing reactive in the sky: petals and the like stay on Hanafubuki only (R281).
  for (const file of ['skies.ts', 'skyDome.ts']) assert.doesNotMatch(read('src', 'render', file), /petal|canop/i, file);
  const nightCircuits = new Set(['kasumi-expressway', 'aonami-crossway', 'valbrume']);
  for (const circuit of CIRCUITS) assert.equal(circuit.defaultTime, nightCircuits.has(circuit.id) ? 'night' : 'day', circuit.id);
  assert.match(read('src', 'main.ts'), /renderer\.setTimeOfDay\(CIRCUIT.defaultTime\);/);
  const dome = read('src', 'render', 'skyDome.ts');
  assert.match(dome, /'\.\/assets\/sky\/moon\.jpg'/);
  assert.match(dome, /'\.\/assets\/sky\/milkyway\.jpg'/);
});
