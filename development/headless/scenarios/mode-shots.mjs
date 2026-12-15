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
    at: 7730, gap: 7, view: lens(-4.1, 1.3, 3.0, .7, 0, .72),
  },
  'mode-story': {
    story: true, car: 'toyota-ae86', time: 'night',
    at: 3100, gap: -5, view: lens(4.7, 1.25, -3.1, .15, 0, .72),
  },
  'mode-license': {
    circuit: 'monaco', game: 'laps', car: 'ferrari-166mm', time: 'day',
    at: 1510, speed: 0, gap: 90, view: lens(3.8, 1.2, 2.8, .25, 0, .58),
  },
  'mode-options': {
    circuit: 'underground', car: 'lamborghini-diablo', time: 'night',
    at: 5570, speed: 0, view: lens(-3.35, 1.14, 2.6, -.3, 0, .68),
  },
  'mode-controls': {
    circuit: 'kurotake', car: 'honda-nsx', time: 'day',
    at: 1175, view: lens(3.8, 1.3, 2.9, .2, 0, .64),
  },
  'mode-credits': {
    circuit: 'coast', car: 'porsche-911', time: 'cycle',
    at: 9100, view: lens(-4.25, 1.4, -3.1, 0, 0, .69),
  },
  'game-challenge': {
    circuit: 'sakura', car: 'mazda-rx7-fd', time: 'day',
    at: 1840, speed: 115, view: lens(4.0, 1.15, 2.65, .15, 0, .68),
  },
  'game-sp': {
    circuit: 'kasumi-expressway', game: 'sp', rival: 'agent-nitro', car: 'ferrari-f40', time: 'night',
    at: 1590, gap: -4, view: lens(4.9, 1.2, -2.3, -.7, -.35, .61),
  },
  'game-race': {
    circuit: 'aonami-crossway', game: 'race', car: 'nissan-silvia-s15', time: 'night',
    at: 2395, gap: 5, view: lens(-4.2, 1.25, -2.6, .5, -.4, .72),
  },
  'game-laps': {
    circuit: 'suzuka', game: 'laps', car: 'honda-nsx-na2', time: 'day',
    at: 630, gap: 6, view: lens(-4.5, 1.48, 2.55, .7, .18, .62),
  },
  'game-heart': {
    circuit: 'cassino-laguna', game: 'taxi', car: 'miami-cab', time: 'day',
    at: 875, speed: 65, view: lens(4.25, 1.45, -3.2, .35, 0, .85),
  },
};

async function startStory(game, scene) {
  await game.debug('menus', 'story');
  for (const id of ['new', scene.car, 'create', 'next', 'ep-001', 'race-start']) {
    const clicked = await game.evaluate(`(() => {
      const button = document.querySelector('[data-story-id="${id}"]');
      if (!button) return false;
      button.click();
      return true;
    })()`);
    assert.ok(clicked, `Missing Story action ${id}`);
  }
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
