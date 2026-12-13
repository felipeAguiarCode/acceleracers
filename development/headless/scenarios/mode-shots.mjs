// Capture the selection cards from the game renderer at 16:9.
// node development/headless/run.mjs mode-shots --serve --mute [--only=mode-story,game-sp]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { withStorage } from '../driver.mjs';

const output = new URL('../../../dist/assets/ui/modes/', import.meta.url);
const lens = (ahead, up, left, lookAhead = 0, lookLeft = 0, lookUp = 0) =>
  ({ ahead, up, left, lookAhead, lookLeft, lookUp, road: true });

const scenes = {
  'mode-arcade': {
    game: 'race', circuit: 'aonami-crossway', car: 'nissan-skyline-r34', time: 'night',
    at: 7730, gap: 10, view: lens(-10, 2.8, 3.5, 14, 0, 1),
  },
  'mode-story': {
    story: true, car: 'toyota-celica-supra', time: 'night',
    at: 3100, gap: 5, view: lens(11, 1.65, -3.2, 2, 0, .8),
  },
  'mode-license': {
    circuit: 'monaco', game: 'laps', car: 'ferrari-166mm', time: 'day',
    at: 1510, speed: 0, gap: 90, view: lens(4.7, 1.45, 3.4, 0, 0, .3),
  },
  'mode-options': {
    circuit: 'underground', car: 'lamborghini-diablo', time: 'night',
    at: 5570, speed: 0, view: lens(-4.6, 1.45, 2.9, 0, 0, .25),
  },
  'mode-controls': {
    circuit: 'kurotake', car: 'honda-nsx', time: 'day',
    at: 1175, view: lens(-2.8, 2.25, .6, 18, 0, -.6),
  },
  'mode-credits': {
    circuit: 'coast', car: 'porsche-911', time: 'cycle',
    at: 9100, view: lens(-14, 5.8, 4.3, 21, -1, 1.7),
  },
  'game-challenge': {
    circuit: 'sakura', car: 'mazda-rx7-fd', time: 'day',
    at: 1840, speed: 115, view: lens(7, 1.85, 2.9, 0, 0, 1),
  },
  'game-sp': {
    circuit: 'kasumi-expressway', game: 'sp', rival: 'agent-nitro', car: 'ferrari-f40', time: 'night',
    at: 1590, gap: -4, view: lens(8, 1.55, -1.4, -2, -1.3, .8),
  },
  'game-race': {
    circuit: 'aonami-crossway', game: 'race', car: 'nissan-silvia-s15', time: 'night',
    at: 2395, gap: 6, view: lens(-7, 3, -3.3, 13, -.8, 1.2),
  },
  'game-laps': {
    circuit: 'suzuka', game: 'laps', car: 'honda-nsx-na2', time: 'day',
    at: 630, gap: 9, view: lens(-10, 3.7, 3.2, 17, -.6, .5),
  },
  'game-heart': {
    circuit: 'cassino-laguna', game: 'taxi', car: 'miami-cab', time: 'day',
    at: 875, speed: 65, view: lens(6, 2.5, -4, 0, 0, .9),
  },
};

async function startStory(game, scene) {
  await game.debug('selectCar', scene.car);
  await game.debug('menus', 'story');
  for (const next of ['maker', 'car', 'setup']) {
    await game.press('Enter', 1100);
    const deadline = Date.now() + 20000;
    while (await game.screen() !== next && Date.now() < deadline) await game.sleep(100);
    assert.equal(await game.screen(), next);
    await game.sleep(350);
  }
  await game.press('ArrowDown', 300);
  await game.tap('Enter');
}

async function waitForRace(game, scene) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'arrival') await game.debug('battleSkipArrival');
    if (state.mode === 'versus') await game.debug('battleSkipVersus');
    if (state.mode === 'countdown') await game.debug('auditStart');
    if (state.mode === 'race' && !state.loading) {
      if (scene.gap !== undefined) assert.equal((await game.debug('battleState'))?.phase, 'duel');
      return;
    }
    await game.sleep(150);
  }
  throw new Error(`The scene did not reach the race on ${scene.circuit ?? 'C1'}`);
}

export default async function modeShots(game, { only, write = 'true' } = {}) {
  const keys = only ? String(only).split(',') : Object.keys(scenes);
  await withStorage(game, {
    'rosso-driver-name': 'ROSSO', 'rosso-quality': 'ultra',
    'rosso-circuit': 'kasumi-expressway', 'rosso-track-lighting': 'night',
  });
  await game.waitFor(state => state.assetsReady, 90000);
  await game.debug('panel', false);
  await game.debug('load', 0, false);
  mkdirSync(output, { recursive: true });
  for (const key of keys) {
    const scene = scenes[key];
    assert.ok(scene, `Unknown scene ${key}`);
    console.log(`Capturing ${key}`);
    if (scene.story) {
      await startStory(game, scene);
    } else if (scene.rival) {
      await game.debug('menus', 'arcade');
      await game.debug('race', { circuit: scene.circuit, course: 'free' });
      await waitForRace(game, {});
      await game.debug('battle', { rule: 'sp', rival: scene.rival, car: scene.car, course: 'free' });
    } else {
      await game.debug('race', { game: scene.game ?? 'challenge', circuit: scene.circuit, car: scene.car, course: 'free' });
    }
    await waitForRace(game, scene);
    await game.debug('lighting', scene.time);
    await game.debug('view', scene.view);
    const position = [scene.at, scene.speed ?? 100, scene.speed === 0 ? 1 : 3, scene.lateral ?? 0];
    await game.evaluate(`window.__rossoDebug.teleport(...${JSON.stringify(position)}); if (${scene.gap !== undefined}) window.__rossoDebug.setGap(${scene.gap ?? 0});`);
    await game.evaluate(`(() => {
      const style = document.createElement('style');
      style.id = 'mode-shot-hide';
      style.textContent = 'body > *:not(#viewport) { visibility: hidden !important; opacity: 0 !important; }';
      document.head.append(style);
    })()`);
    await game.sleep(450);
    const image = await game.shot(key, { png: true });
    if (write !== 'false') {
      await sharp(image).resize(960, 540, { fit: 'cover' }).webp({ quality: 86 }).toFile(fileURLToPath(new URL(`${key}.webp`, output)));
    }
    await game.evaluate("document.getElementById('mode-shot-hide').remove()");
    await game.debug('view', null);
    await game.debug('menus', 'mode');
  }
}
