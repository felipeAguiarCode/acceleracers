// R265: SONS in the pause menu (and the options): sound on/off, music, cars and effects volumes.
// R266: the music a little louder than the cars by default.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_VOLUMES, JINGLE_TRIM, LEGACY_VOLUMES, SOUND_GROUPS, VOLUMES_VERSION, groupLevel, groupVolumes, migrateVolumes } from '../src/audio/mixer.ts';
import { GROUP_OPTIONS, OPTION_TEXT } from '../src/ui/menuOptions.ts';

const root = resolve(import.meta.dirname, '..', 'src');
const read = (...parts: string[]) => readFileSync(resolve(root, ...parts), 'utf8');
const trims = () => {
  const source = read('audio', 'mixer.ts');
  const match = /const BUS_TRIM = \{ engine: ([\d.]+), sfx: ([\d.]+), music: ([\d.]+), ui: ([\d.]+) \}/.exec(source)!;
  return { engine: +match[1], sfx: +match[2], music: +match[3], ui: +match[4] };
};

test('R266: by default the music sits a little above the cars (engine and tyres together), the mix as loud as before', () => {
  // RMS per unit of bus gain, measured in a duel at speed (headless, muted output; window.__rossoCoast.audio().buses).
  const PER_GAIN = { engine: 0.18, sfx: 0.082, music: 0.168 };
  const rms = (volumes: typeof DEFAULT_VOLUMES, trim: ReturnType<typeof trims>) => {
    const engine = PER_GAIN.engine * volumes.engine * trim.engine;
    const sfx = PER_GAIN.sfx * volumes.sfx * trim.sfx;
    return { cars: Math.hypot(engine, sfx), music: PER_GAIN.music * volumes.music * trim.music };
  };
  const now = rms(DEFAULT_VOLUMES, trims());
  const db = 20 * Math.log10(now.music / now.cars);
  assert.ok(db > 0.3 && db < 3, `music ${db.toFixed(1)} dB over the cars`);
  // Before: about 8 dB under them.
  const before = rms(LEGACY_VOLUMES, { engine: 0.62, sfx: 0.8, music: 0.42, ui: 0.55 });
  assert.ok(20 * Math.log10(before.music / before.cars) < -6);
  // The whole mix as loud as it was (within 1.5 dB).
  assert.ok(Math.abs(20 * Math.log10(Math.hypot(now.cars, now.music) / Math.hypot(before.cars, before.music))) < 1.5);
  assert.ok(DEFAULT_VOLUMES.music > DEFAULT_VOLUMES.engine && DEFAULT_VOLUMES.engine === DEFAULT_VOLUMES.sfx);
  // The on-screen jingles keep their level on the effects channel (they were on the car effects bus at 0.85 x 0.8).
  assert.ok(Math.abs(JINGLE_TRIM * DEFAULT_VOLUMES.ui * trims().ui - LEGACY_VOLUMES.sfx * 0.8) < 0.03);
});

test('R265: the SONS channels: music, cars (engine and tyres together), effects (what shows on screen)', () => {
  assert.deepEqual(Object.keys(SOUND_GROUPS), ['music', 'cars', 'effects']);
  assert.deepEqual(groupVolumes('cars', 0.4), { engine: 0.4, sfx: 0.4 });
  assert.deepEqual(groupVolumes('effects', 1.4), { ui: 1 });
  assert.equal(groupLevel({ ...DEFAULT_VOLUMES, engine: 0.2, sfx: 0.6 }, 'cars'), 0.4);
  assert.equal(groupLevel(DEFAULT_VOLUMES, 'music'), DEFAULT_VOLUMES.music);
});

test('R266: a saved mix: one from before keeps its choices against the old defaults; a new one stays as it is', () => {
  assert.deepEqual(migrateVolumes({}), DEFAULT_VOLUMES);
  assert.deepEqual(migrateVolumes({ ...LEGACY_VOLUMES }), DEFAULT_VOLUMES, 'untouched defaults become the new ones');
  const halved = migrateVolumes({ ...LEGACY_VOLUMES, music: 0.3 });
  assert.ok(Math.abs(halved.music - DEFAULT_VOLUMES.music / 2) < 1e-3);
  assert.equal(migrateVolumes({ music: 1 }).music, 1, 'clamped');
  assert.deepEqual(migrateVolumes({ master: 0.5, engine: 0.3, sfx: 0.3, music: 0.7, ui: 0.2, v: VOLUMES_VERSION }), { master: 0.5, engine: 0.3, sfx: 0.3, music: 0.7, ui: 0.2 });
  assert.equal(migrateVolumes({ music: Number.NaN, v: VOLUMES_VERSION }).music, DEFAULT_VOLUMES.music);
  const main = read('main.ts');
  assert.match(main, /return migrateVolumes\(JSON\.parse\(localStorage\.getItem\('rosso-volumes'\)/);
  assert.match(main, /setSaved\('rosso-volumes', JSON\.stringify\(\{ \.\.\.audio\.volumes, v: VOLUMES_VERSION \}\)\)/);
});

test('R265 (R301): the SOUND group holds SOM, RÁDIO EUROBEAT, MÚSICA, CARROS and EFEITOS, in the pause and in OPTIONS', () => {
  assert.deepEqual(GROUP_OPTIONS.sound.map(key => OPTION_TEXT[key].label), ['SOUND', 'EUROBEAT RADIO', 'MUSIC', 'CAR AUDIO', 'EFFECTS']);
  const pause = read('ui', 'pauseMenu.ts');
  const main = pause.slice(pause.indexOf('    main: ['), pause.indexOf("    game: groupItems('game')"));
  assert.doesNotMatch(main, /'sound'/, 'the sound switch lives in SOUND, not on the short pause');
  assert.match(pause, /sound: groupItems\('sound'\),/);
  for (const group of ['music', 'cars', 'effects']) assert.ok(pause.includes(`${group}: volumeItem('${group}', OPTION_TEXT.${group})`), `pause ${group}`);
  const options = read('ui', 'arcadeMenu.ts');
  for (const group of ['music', 'cars', 'effects']) assert.ok(options.includes(`${group}: volumeRow('${group}', '${group}')`), `options ${group}`);
  // The fanfares, voices and calls play on the effects channel.
  assert.match(read('audio.ts'), /createArcadeSounds\(kit, library, mixer\.buses\.ui, mixer\.jingles,/);
});
