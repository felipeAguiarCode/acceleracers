import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

const save = game => game.evaluate("JSON.parse(localStorage.getItem('rosso-story-v2-HISTORIA'))");
const screen = game => game.evaluate("document.querySelector('.story-shell')?.dataset.storyPage ?? null");

async function waitUntil(game, check, timeout = 12000) {
  const end = Date.now() + timeout;
  while (!await check() && Date.now() < end) await game.sleep(100);
  assert.ok(await check(), 'Story screen or race state did not arrive');
}

const click = async (game, id) => {
  const found = await game.evaluate(`(() => {
    const button = document.querySelector('[data-story-id="${id}"]');
    if (!button || button.getAttribute('aria-disabled') === 'true') return false;
    button.click();
    return true;
  })()`);
  assert.ok(found, `Story action ${id} is unavailable`);
};

async function tour(game) {
  const visit = async (id, target) => {
    await click(game, id);
    assert.equal(await screen(game), target);
  };
  const back = async target => {
    await game.press('Escape', 100);
    assert.equal(await screen(game), target);
  };
  const shot = async name => {
    await waitUntil(game, () => game.evaluate(`
      Array.from(document.querySelectorAll('.story-feature > img, .story-episode-tile img, .story-rival-slot img')).every(img => img.complete && img.naturalWidth > 0) &&
      !document.querySelector('.story-rival-slot .face-box:not(.has-photo)')
    `));
    await waitUntil(game, () => game.evaluate("!document.querySelector('.cab-shutter.opening')"));
    const fit = await game.evaluate(`(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const title = document.querySelector('.story-shell h2');
      const body = document.querySelector('.story-browser') ? '.story-browser' : '.story-layout';
      return title.scrollWidth <= title.clientWidth && box(body).bottom <= box('.story-shell footer').top &&
        box('.story-shell footer').bottom <= innerHeight + 1 &&
        Array.from(document.querySelectorAll('.story-action, .story-episode-tile, .story-challenge-tile')).every(button => button.scrollWidth <= button.clientWidth + 1);
    })()`);
    assert.equal(fit, true, `${name} fits the viewport`);
    await game.shot(name);
  };
  await visit('chapters', 'map');
  const active = (selector) => game.evaluate(`document.querySelector('${selector}[aria-pressed=true]')?.dataset.storyId`);
  const firstChallenge = () => game.evaluate("document.querySelector('[data-story-challenge]').dataset.storyId");
  const lane = () => game.evaluate("document.querySelector('.story-browser').dataset.storyLane");
  const portraits = () => game.evaluate("document.querySelectorAll('.story-challenge-grid [data-story-rival]').length");
  assert.equal(await active('[data-story-group]'), 'chapter-1');
  assert.equal(await firstChallenge(), 'ep-001');
  assert.equal(await portraits(), 4);
  assert.equal(await game.evaluate("document.querySelectorAll('.story-challenge-grid [data-unknown]').length"), 6);
  await shot('episodios-e-desafios');
  await game.press('ArrowRight', 150);
  assert.equal(await active('[data-story-group]'), 'chapter-2');
  assert.equal(await firstChallenge(), 'ep-011', 'the lower rack changes without navigating away');
  assert.equal(await portraits(), 0);
  assert.ok(await game.evaluate("document.querySelector('.story-challenge-intel [data-unknown]') !== null"));
  assert.match(await game.evaluate("document.querySelector('.story-challenge-intel small').textContent"), /Bloqueado/);
  await click(game, 'chapter-1');
  await game.press('ArrowDown', 150);
  assert.equal(await lane(), 'challenges');
  await game.press('ArrowRight', 150);
  assert.equal(await active('[data-story-challenge]'), 'ep-002');
  assert.match(await game.evaluate("document.querySelector('.story-challenge-intel').textContent"), /BLUE CHIP/);
  assert.ok(await game.evaluate("document.querySelector('[data-story-id=ep-002] [data-story-rival]').dataset.storyRival === document.querySelector('.story-challenge-intel [data-story-rival]').dataset.storyRival"));
  await shot('selecao-do-desafio');
  await game.press('KeyE', 150);
  assert.equal(await lane(), 'challenges');
  assert.equal(await firstChallenge(), 'ep-011');
  await game.press('KeyQ', 150);
  assert.equal(await firstChallenge(), 'ep-001');
  await visit('ep-005', 'brief');
  assert.equal(await game.evaluate('document.querySelector("[data-story-id=race-start]").getAttribute("aria-disabled")'), 'true');
  await shot('episodio-bloqueado');
  await back('map');
  assert.equal(await active('[data-story-challenge]'), 'ep-005');
  assert.equal(await lane(), 'challenges');
  assert.match(await game.evaluate("document.querySelector('.story-challenge-locked').textContent"), /Conclua/);
  await shot('rival-bloqueado');
  await back('map');
  assert.equal(await lane(), 'episodes');
  await back('hub');
  await visit('side', 'side');
  await shot('historias-complementares');
  await visit('side-2', 'side');
  assert.equal(await firstChallenge(), 'side-2-1');
  await shot('arco-complementar');
  await back('hub');
  await visit('black-list', 'board');
  await game.press('ArrowDown', 180);
  assert.equal(await game.evaluate("document.querySelector('.story-feature h3').textContent"), 'SLOW BURN');
  assert.equal(await game.evaluate("document.querySelectorAll('.story-board li').length"), 10);
  await shot('black-list');
  await back('hub');
  await visit('garage', 'garage');
  await game.sleep(1400);
  await shot('oficina');
  await visit('setup', 'setup');
  await shot('car-setting');
  await back('garage');
  await visit('parts', 'parts');
  await shot('pecas');
  await back('garage');
  await visit('paint', 'paint');
  await shot('dress-up');
  await back('garage');
  await back('hub');
  await visit('card', 'card');
  await shot('tuning-card');
  await visit('titles', 'titles');
  await shot('titulos');
  await back('card');
  await back('hub');
  await visit('options', 'options');
  await shot('opcoes');
  await visit('reset', 'reset');
  await shot('reiniciar');
  await back('options');
  await back('hub');

  // A separate browser profile brings the late-campaign screens into the visual tour.
  await game.evaluate(`(() => {
    const key = 'rosso-story-v2-HISTORIA';
    const save = JSON.parse(localStorage.getItem(key));
    save.cleared = Array.from({ length: 100 }, (_, i) => 'ep-' + String(i + 1).padStart(3, '0'));
    save.cards = save.bindings.map(({position, rival, episodeId}) => ({position, rival, episode: episodeId, date: save.created}));
    save.clearedAt = save.created;
    save.rep = 1000;
    localStorage.setItem(key, JSON.stringify(save));
  })()`);
  await game.debug('menus', 'story');
  await waitUntil(game, async () => await screen(game) === 'welcome');
  await visit('continue', 'hub');
  await shot('campeao');
  await visit('endless', 'endless');
  assert.equal(await firstChallenge(), 'endless-1');
  await visit('endless-05', 'endless');
  assert.equal(await firstChallenge(), 'endless-6');
  await shot('endless-midnight');
}

export default async function story(game, { briefOnly = 'false', screens = 'false' } = {}) {
  const arcade = { 'rosso-driver-name': 'HISTORIA', 'rosso-story-v1-HISTORIA': '3', 'rosso-best': '1420',
    'rosso-game-type': 'challenge', 'rosso-circuit': 'coast', 'rosso-rival': 'blue-chip',
    'rosso-transmission': 'auto', 'rosso-battle-wins': '["blue-chip"]' };
  await withStorage(game, arcade);
  await game.waitFor(s => s.assetsReady && !s.mobileWarning, 90000);
  await game.debug('panel', false);
  await game.press('Digit1', 600);
  await game.tap('Enter');
  await waitUntil(game, async () => await game.screen() === 'mode');
  await game.press('ArrowRight', 350);
  await game.tap('Enter');
  await waitUntil(game, async () => await screen(game) === 'welcome');
  assert.match(await game.evaluate("document.querySelector('.story-shell header span').textContent"), /3\/9/);
  if (screens === 'true') await game.shot('story-mode');
  await click(game, 'new');
  await waitUntil(game, async () => await screen(game) === 'starter');
  assert.ok(await game.evaluate("document.querySelector('.story-shell').hasAttribute('data-preview')"));
  await game.press('ArrowRight', 120);
  assert.match(await game.evaluate("document.querySelector('.story-shell header span').textContent"), /BMW M2/);
  await game.sleep(2500);
  await game.shot('carros-iniciais');
  await click(game, 'toyota-ae86');
  await click(game, 'create');
  await waitUntil(game, async () => await screen(game) === 'hub');
  assert.equal((await save(game)).car, 'toyota-ae86');
  await game.shot('campanha');
  if (screens === 'true') { await tour(game); return; }
  await click(game, 'chapters');
  await game.press('Enter', 150);
  await click(game, 'ep-005');
  assert.equal(await game.evaluate('document.querySelector("[data-story-id=race-start]").getAttribute("aria-disabled")'), 'true');
  assert.match(await game.evaluate("document.querySelector('.story-detail').textContent"), /Nobody Knows Your Name/);
  await game.press('Escape', 160);
  await click(game, 'ep-001');
  assert.match(await game.evaluate("document.querySelector('.story-rival').textContent"), /MERCANT MAN/);
  await game.sleep(350);
  await game.shot('briefing');
  if (briefOnly === 'true') return;
  await click(game, 'race-start');
  await game.waitFor(s => s.mode === 'countdown' && !s.loading && s.startTime > 0, 90000);
  assert.match((await game.debug('battleState')).talk.intro[0], /Você veio sozinho/);
  await game.waitFor(s => s.mode === 'race', 90000);
  assert.equal((await game.getState()).car, 'toyota-ae86');
  assert.equal((await save(game)).active.episode, 'ep-001');
  assert.equal((await game.debug('battleState')).rival.car, 'fiat-uno');
  await game.down('KeyW');
  await game.sleep(1400);
  await game.shot('corrida');
  const state = await game.getState();
  const { battle } = await game.debug('battleState');
  const finish = state.distance + battle.remain;
  await game.evaluate(`window.__rossoDebug.teleport(${finish - 20}, 105, 3, 0); window.__rossoDebug.setGap(-40)`);
  await game.waitFor(s => s.mode === 'result', 90000);
  await game.up('KeyW');
  await waitUntil(game, async () => !!await game.evaluate("document.querySelector('.br-actions .selected')"));
  await game.sleep(600);
  assert.deepEqual((await save(game)).cleared, ['ep-001']);
  assert.equal((await save(game)).tuning.pending, 1);
  assert.equal((await save(game)).rep, 10);
  assert.ok((await save(game)).metres > 0 && (await save(game)).metres < 500, 'only driven metres count');
  await game.shot('resultado');
  await game.tap('Enter');
  await waitUntil(game, async () => await screen(game) === 'result');
  await click(game, 'upgrades');
  await click(game, 'power');
  assert.equal((await save(game)).tuning.bp, 1);
  await game.shot('oficina');
  await game.press('Escape', 120);
  assert.equal(await screen(game), 'result');
  await click(game, 'next');
  assert.equal(await screen(game), 'map');
  assert.equal(await game.evaluate("document.querySelector('.story-browser').dataset.storyLane"), 'challenges');
  assert.equal(await game.evaluate("document.querySelector('[data-story-challenge][aria-pressed=true]').dataset.storyId"), 'ep-002');
  assert.ok(await game.evaluate("document.querySelector('[data-story-id=ep-001][data-state=cleared] [data-story-rival]') !== null"));
  for (const [key, value] of Object.entries(arcade)) {
    assert.equal(await game.evaluate(`localStorage.getItem(${JSON.stringify(key)})`), value, key);
  }

  await game.navigate();
  await game.waitFor(s => s.assetsReady, 90000);
  await game.debug('menus', 'story');
  await waitUntil(game, async () => await screen(game) === 'welcome');
  await click(game, 'continue');
  assert.equal((await save(game)).car, 'toyota-ae86');
  assert.equal((await save(game)).tuning.bp, 1);
  await click(game, 'chapters');
  await game.press('Enter', 150);
  await click(game, 'ep-001');
  assert.match(await game.evaluate("document.querySelector('[data-story-id=race-start]').textContent"), /Rejogar/);
  await game.debug('race', { car: 'toyota-ae86', circuit: 'coast', course: 'free', game: 'challenge' });
  await waitUntil(game, async () => {
    const state = await game.getState();
    if (state.loading) await game.debug('skipLoading');
    if (state.mode === 'countdown') await game.debug('auditStart');
    return state.mode === 'race';
  }, 90000);
  assert.equal((await game.getState()).gameType, 'challenge');
  assert.equal(await game.debug('battleState'), null);
  assert.deepEqual((await save(game)).cleared, ['ep-001']);
}
