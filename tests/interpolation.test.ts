import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, stepGame } from '../src/game.ts';

/**
 * Mirrors the main loop: fixed 1/120 s steps, render at irregular refresh intervals and interpolate
 * between the last two steps. Without interpolation, rendered displacement per second jumps between
 * 0 and 2 steps' worth on 144/165 Hz displays (the visible "tremor").
 */
function renderedSpeeds(interpolate: boolean): number[] {
  const STEP = 1 / 120;
  const state = createGame('458', 'auto', 1);
  state.speed = 200;
  state.gear = 5;
  let accumulator = 0;
  let previous = state.distance;
  let lastRendered = state.distance;
  const intervals = [1 / 144, 1 / 60, 1 / 165, 1 / 144, 1 / 144, 1 / 165, 1 / 60];
  const speeds: number[] = [];
  for (let frame = 0; frame < 420; frame++) {
    const dt = intervals[frame % intervals.length];
    accumulator += dt;
    while (accumulator >= STEP) {
      previous = state.distance;
      // Coast at constant speed so the true motion is uniform.
      stepGame(state, { throttle: 0.62, brake: 0, steer: 0, handbrake: false }, STEP, { curvature: 0, halfWidth: 8.2 });
      accumulator -= STEP;
    }
    const alpha = accumulator / STEP;
    const rendered = interpolate ? previous + (state.distance - previous) * alpha : state.distance;
    // Normalise by the true per-step velocity so gentle acceleration does not count as stutter.
    const trueSpeed = (state.distance - previous) / STEP;
    if (frame > 20) speeds.push((rendered - lastRendered) / dt / trueSpeed);
    lastRendered = rendered;
  }
  return speeds;
}

/** Largest deviation from the true speed (ratio 1). */
const spread = (values: number[]) => Math.max(...values.map(value => Math.abs(value - 1)));

test('fixed-step interpolation keeps rendered motion smooth at irregular refresh rates', () => {
  const raw = spread(renderedSpeeds(false));
  const smooth = spread(renderedSpeeds(true));
  assert.ok(raw > 0.5, `raw stepping should stutter (spread ${raw})`);
  assert.ok(smooth < 0.05, `interpolated motion should vary < 5% (spread ${smooth})`);
});
