// Drive the cabinet menus in both directions and check which selections survive a circuit change.
import assert from 'node:assert/strict';
import { withStorage } from '../driver.mjs';

export default async function arcadeOrder(game, { modes = 'sp,race,challenge,heart' } = {}) {
  const selected = selector => game.evaluate(`document.querySelector(${JSON.stringify(selector)})?.getAttribute('aria-label')`);
  async function go(key, target) {
    await game.tap(key);
    const until = Date.now() + 10000;
    while (await game.screen() !== target && Date.now() < until) await game.sleep(80);
    assert.equal(await game.screen(), target, `${key} should open ${target}`);
    await game.sleep(360);
  }
  for (const mode of modes.split(',')) {
    const duel = mode === 'sp' || mode === 'race';
    await withStorage(game, { 'rosso-driver-name': 'TESTE', 'rosso-game-type': mode, 'rosso-circuit': 'coast' });
    await game.waitFor(state => state.assetsReady, 90000);
    await game.waitFor(state => !state.mobileWarning);
    await game.press('Digit1', 900);
    await go('Enter', 'mode');
    await go('Enter', 'arcade');
    if (mode !== 'heart') await go('Enter', 'maker');
    await go('Enter', 'car');
    await game.press('ArrowRight', 420);
    const car = await selected('.cab-strip-card.selected');
    assert.ok(car, 'selected player car');
    if (duel) {
      await go('Enter', 'rival');
      await game.press('ArrowRight', 350);
    }
    const rival = () => game.evaluate("document.querySelector('.cab-rival-card.selected')?.dataset.rival");
    const chosenRival = duel && await rival();
    if (duel) assert.ok(chosenRival);
    await go('Enter', 'track');
    await game.press('ArrowRight', 450);
    await go('Enter', 'course');
    await go('Escape', 'track');
    if (duel) {
      await go('Escape', 'rival');
      assert.equal(await rival(), chosenRival);
    }
    await go('Escape', 'car');
    assert.equal(await selected('.cab-strip-card.selected'), car);
    if (duel) await go('Enter', 'rival');
    await go('Enter', 'track');
    await go('Enter', 'course');
    if (duel) {
      await go('Enter', 'duel-settings');
      await game.press('ArrowDown');
      await game.press('ArrowDown');
    }
    await go('Enter', 'setup');
    await go('Escape', duel ? 'duel-settings' : 'course');
    console.log(mode, 'car, circuit, settings and back OK', car, chosenRival || '');
  }
}
