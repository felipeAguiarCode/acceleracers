// Drive the cabinet menus in both directions and check which selections survive a circuit change.
import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function arcadeOrder(game, { modes = 'sp,race,challenge,heart,laps' } = {}) {
  const selected = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-label')`);
  async function go(key, target) {
    await game.tap(key);
    const until = Date.now() + 30000;
    while (await game.screen() !== target && Date.now() < until) await game.sleep(80);
    assert.equal(await game.screen(), target, `${key} should open ${target}`);
    assert.equal(await game.evaluate("document.querySelector('#garage .cab-top .cab-steps') === null"), true, `no step pills on ${target}`);
    await game.sleep(360);
  }
  for (const mode of modes.split(',')) {
    const duel = mode === 'sp' || mode === 'race' || mode === 'laps';
    await withStorage(game, { 'rosso-driver-name': 'TESTE', 'rosso-game-type': mode, 'rosso-circuit': 'coast', 'rosso-point-to-point-circuit': 'c1-inner', 'rosso-battle-distance': 'short' });
    await game.waitFor(state => state.assetsReady, 90000);
    await game.waitFor(state => !state.mobileWarning);
    await game.press('Digit1', 900);
    await go('Enter', 'mode');
    await go('Enter', 'arcade');
    if (mode !== 'heart') await go('Enter', 'maker');
    await go('Enter', 'car');
    const initialCar = await selected('.cab-strip-card.selected');
    await game.press('ArrowRight', 420);
    const carDeadline = Date.now() + 20000;
    while (await selected('.cab-strip-card.selected') === initialCar && Date.now() < carDeadline) await game.sleep(80);
    const car = await selected('.cab-strip-card.selected');
    assert.ok(car && car !== initialCar, 'the car carousel advanced');
    await go('Enter', 'paint');
    const paintName = () => game.evaluate("document.querySelector('[data-r=paintName]').textContent");
    const paintSave = () => game.evaluate("localStorage.getItem('rosso-car-colors')");
    if (await game.evaluate("document.querySelectorAll('[data-swatch]').length > 1")) {
      const original = await paintName();
      const saved = await paintSave();
      await game.press('ArrowRight', 350);
      assert.notEqual(await paintName(), original);
      assert.equal(await paintSave(), saved, 'changing a swatch only previews the paint');
      await go('Escape', 'car');
      await go('Enter', 'paint');
      assert.equal(await paintName(), original);
      await game.press('ArrowRight', 350);
    }
    if (mode === 'race') await game.shot('pintura', { png: true });
    const rival = () => game.evaluate("document.querySelector('.cab-rival-card.selected')?.dataset.rival");
    if (duel) {
      await go('Enter', 'rival');
      const previous = await rival();
      await game.press('ArrowRight', 350);
      const until = Date.now() + 8000;
      while (await rival() === previous && Date.now() < until) await game.sleep(100);
      assert.notEqual(await rival(), previous, 'rival carousel advanced');
    }
    const chosenRival = duel && await rival();
    if (duel) assert.ok(chosenRival);
    await go('Enter', 'track');
    await game.press('ArrowRight', 450);
    if (mode === 'laps') assert.deepEqual(await game.evaluate("Array.from(document.querySelectorAll('[data-circuit]'), n => n.dataset.circuit)"), ['autumn-ring-mini','nurburgring-gp','monaco','suzuka']);
    await go('Enter', 'time');
    const lighting = () => game.evaluate("document.querySelector('[data-lighting][aria-pressed=true]').dataset.lighting");
    assert.equal(await lighting(), 'night', mode + ' begins at night');
    await game.press('ArrowRight');
    const dayDeadline = Date.now() + 5000;
    while (await lighting() !== 'day' && Date.now() < dayDeadline) await game.sleep(80);
    assert.equal(await lighting(), 'day', mode + ' previews day with the right arrow');
    await go('Enter', mode === 'laps' ? 'setup' : 'course');
    await go('Escape', 'time');
    assert.equal(await lighting(), 'day', mode + ' restores the confirmed time on back');
    await go('Escape', 'track');
    if (duel) {
      await go('Escape', 'rival');
      assert.equal(await rival(), chosenRival);
    }
    await go('Escape', 'paint');
    await go('Escape', 'car');
    assert.equal(await selected('.cab-strip-card.selected'), car);
    await go('Enter', 'paint');
    if (duel) await go('Enter', 'rival');
    await go('Enter', 'track');
    await go('Enter', 'time');
    assert.equal(await lighting(), 'night', mode + ' resets to night after confirming the circuit again');
    if (mode !== 'laps') {
      await go('Enter', 'course');
      assert.equal((await game.debug('titleCover')).covered, true);
      assert.equal(await game.evaluate("document.querySelectorAll('[data-route], canvas[data-r=lanes]').length"), 0);
      if (mode === 'race') await game.shot('trafego');
    }
    if (mode === 'sp') {
      await go('Enter', 'duel-settings');
      assert.equal(await game.evaluate("document.querySelector('[data-set=distance].on')?.dataset.choice"), 'short');
      assert.equal(await game.evaluate("document.querySelector('[data-set=difficulty]')"), null);
      await game.press('ArrowDown');
    }
    await go('Enter', 'setup');
    if (mode === 'race') await game.shot('cambio');
    await go('Escape', mode === 'sp' ? 'duel-settings' : mode === 'laps' ? 'time' : 'course');
    console.log(mode, 'car, circuit, settings and back OK', car, chosenRival || '');
  }
}
