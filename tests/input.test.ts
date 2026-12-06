import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_BINDINGS, DEFAULT_PAD_BINDINGS, PAD, assignPadButton, createInput, digitalSteerLimit, mergePadBindings, padButtonLabel, padGears, rampDigital, shapeAnalog } from '../src/input.ts';

const CONTEXT = { speedKmh: 0, drifting: false };

function fakePad(options: { axis?: number; pressed?: number[]; values?: Record<number, number> } = {}): Gamepad {
  const buttons = Array.from({ length: 17 }, (_, index) => {
    const value = options.values?.[index] ?? (options.pressed?.includes(index) ? 1 : 0);
    return { pressed: value > 0.5 || !!options.pressed?.includes(index), touched: false, value } as GamepadButton;
  });
  return { axes: [options.axis ?? 0, 0, 0, 0], buttons, connected: true, id: 'test', index: 0, mapping: 'standard', timestamp: 0 } as unknown as Gamepad;
}

function settle(controller: ReturnType<typeof createInput>, frames = 30) {
  let result = controller.sample(1 / 60, CONTEXT);
  for (let i = 1; i < frames; i++) result = controller.sample(1 / 60, CONTEXT);
  return { ...result };
}

test('D, the right arrow, the D-pad and the stick to the right all steer right (positive)', () => {
  for (const code of ['KeyD', 'ArrowRight']) {
    const controller = createInput({ getGamepads: () => [] });
    controller.handleKeyDown({ code });
    assert.ok(settle(controller).steer > 0.9, code);
  }
  for (const code of ['KeyA', 'ArrowLeft']) {
    const controller = createInput({ getGamepads: () => [] });
    controller.handleKeyDown({ code });
    assert.ok(settle(controller).steer < -0.9, code);
  }
  const stick = createInput({ getGamepads: () => [fakePad({ axis: 0.8 })] });
  assert.ok(settle(stick).steer > 0.4);
  const dpad = createInput({ getGamepads: () => [fakePad({ pressed: [PAD.RIGHT] })] });
  assert.ok(settle(dpad).steer > 0.9);
});

test('both keyboard columns accelerate and brake at the same time (arrows/X/Z and WASD)', () => {
  for (const code of ['ArrowUp', 'KeyX', 'KeyW']) {
    const controller = createInput({ getGamepads: () => [] });
    controller.handleKeyDown({ code });
    assert.equal(controller.sample(1 / 60, CONTEXT).throttle, 1, code);
  }
  for (const code of ['ArrowDown', 'KeyZ', 'KeyS']) {
    const controller = createInput({ getGamepads: () => [] });
    controller.handleKeyDown({ code });
    assert.equal(controller.sample(1 / 60, CONTEXT).brake, 1, code);
  }
  assert.ok(DEFAULT_BINDINGS.shiftUp.includes('ShiftRight') && DEFAULT_BINDINGS.shiftDown.includes('ControlRight'));
});

test('gamepad: OutRun 2 Xbox layout (RT/LT pedals, X up, B down, Y view); by default only X and B shift', () => {
  const triggers = createInput({ getGamepads: () => [fakePad({ values: { [PAD.RT]: 0.6, [PAD.LT]: 0.3 } })] });
  const sample = triggers.sample(1 / 60, CONTEXT);
  assert.equal(sample.throttle, 0.6);
  assert.equal(sample.brake, 0.3);
  assert.equal(triggers.padStyle, 'xbox');
  let pressed: number[] = [PAD.X];
  const buttons = createInput({ getGamepads: () => [fakePad({ pressed })] });
  const pressedSample = buttons.sample(1 / 60, CONTEXT);
  assert.equal(pressedSample.brake, 0, 'X is a gear button, not the brake');
  const step = (next: number[]) => { pressed = []; buttons.sample(1 / 60, CONTEXT); pressed = next; buttons.sample(1 / 60, CONTEXT); };
  step([PAD.B]);
  step([PAD.LB]);
  step([PAD.RB]);
  step([PAD.Y]);
  const edges = buttons.poll();
  assert.deepEqual(edges.filter(edge => edge.startsWith('shift')), ['shiftUp', 'shiftDown'], 'LB/RB are menu tabs, not gears, by default');
  assert.ok(edges.includes('prevTab') && edges.includes('nextTab'));
  assert.ok(edges.includes('camera'));
  assert.ok(edges.includes('back'), 'B also goes back in menus');
  assert.deepEqual(padGears(DEFAULT_PAD_BINDINGS), { shiftUp: [PAD.X], shiftDown: [PAD.B] });
});

test('gamepad gear buttons can be rebound (PRESS A BUTTON); START cancels; bad saved values fall back to X/B', async () => {
  let pressed: number[] = [];
  const controller = createInput({ getGamepads: () => [fakePad({ pressed })] });
  const press = (button: number) => { pressed = [button]; controller.sample(1 / 60, CONTEXT); pressed = []; controller.sample(1 / 60, CONTEXT); };
  controller.sample(1 / 60, CONTEXT);
  const pending = controller.rebindPad('shiftUp');
  press(PAD.A);   // not bindable (accelerator fallback / confirm): ignored, still waiting
  press(PAD.RB);
  assert.equal(await pending, PAD.RB);
  assert.deepEqual(padGears(controller.padBindings), { shiftUp: [PAD.RB], shiftDown: [PAD.B] });
  assert.ok(!controller.poll().includes('confirm'), 'the presses while waiting reach no menu');
  // Taking the other gear's button swaps the two: neither gear is ever left without one.
  const second = controller.rebindPad('shiftDown');
  press(PAD.RB);
  assert.equal(await second, PAD.RB);
  assert.deepEqual(padGears(controller.padBindings), { shiftUp: [PAD.B], shiftDown: [PAD.RB] });
  press(PAD.RB);
  press(PAD.B);
  assert.deepEqual(controller.poll().filter(edge => edge.startsWith('shift')), ['shiftDown', 'shiftUp']);
  assert.deepEqual(assignPadButton(DEFAULT_PAD_BINDINGS, 'shiftUp', PAD.B), { ...DEFAULT_PAD_BINDINGS, shiftUp: [PAD.B], shiftDown: [PAD.X] });
  const cancelled = controller.rebindPad('shiftUp');
  press(PAD.START);
  assert.equal(await cancelled, null);
  // START (pause) and the D-pad (steering) are never a gear; a gear with no button falls back (R336: RT now can be one).
  assert.deepEqual(mergePadBindings({ shiftUp: [PAD.START], shiftDown: [] }), DEFAULT_PAD_BINDINGS);
  assert.deepEqual(mergePadBindings({ shiftUp: [PAD.UP] }), DEFAULT_PAD_BINDINGS);
  assert.deepEqual(mergePadBindings({ shiftUp: [PAD.Y], shiftDown: [PAD.Y] }), DEFAULT_PAD_BINDINGS, 'the gears never share a button');
  assert.equal(padButtonLabel(PAD.X, 'playstation'), '□');
  assert.equal(padButtonLabel(PAD.B, 'xbox'), 'B');
});

test('gamepad: a DualSense without the standard mapping is remapped (□ ✕ ○ △, triggers on axes, D-pad hat)', () => {
  const buttons = Array.from({ length: 14 }, () => ({ pressed: false, touched: false, value: 0 }) as GamepadButton);
  const axes = [0, 0, 0, -1, 0.8, 0, 0, 0, 0, 3.28];
  const pad = { axes, buttons, connected: true, id: '054c-0ce6-Wireless Controller', index: 0, mapping: '', timestamp: 0 } as unknown as Gamepad;
  const controller = createInput({ getGamepads: () => [pad] });
  buttons[0] = { pressed: true, touched: true, value: 1 } as GamepadButton;   // □ → gear up
  const sample = controller.sample(1 / 60, CONTEXT);
  assert.ok(Math.abs(sample.throttle - 0.9) < 1e-6, 'R2 on axis 4');
  assert.equal(sample.brake, 0);
  assert.equal(controller.padStyle, 'playstation');
  buttons[0] = { pressed: false, touched: false, value: 0 } as GamepadButton;
  axes[9] = -1 + 2 / 7 * 2;   // hat: right
  controller.sample(1 / 60, CONTEXT);
  buttons[1] = { pressed: true, touched: true, value: 1 } as GamepadButton;   // ✕ → confirm
  controller.sample(1 / 60, CONTEXT);
  const edges = controller.poll();
  assert.deepEqual(edges.filter(edge => edge === 'shiftUp' || edge === 'right' || edge === 'confirm'), ['shiftUp', 'right', 'confirm']);
});

test('keyboard steering ramps in and recentres faster than it builds', () => {
  let value = 0;
  const frames = (target: number, until: (v: number) => boolean) => {
    let count = 0;
    while (!until(value) && count < 200) { value = rampDigital(value, target, 1 / 120); count++; }
    return count;
  };
  const rise = frames(1, v => v >= 1);
  const back = frames(0, v => v === 0);
  // Arcade: full lock in ~0.1 s (OutRun-style snappy keyboard steering), never a binary jump.
  assert.ok(rise >= 10 && rise <= 15, `rise frames ${rise}`);
  assert.ok(back < rise, `return ${back} should beat rise ${rise}`);
  value = 0.8;
  value = rampDigital(value, -1, 1 / 120);
  assert.ok(value < 0.8 && value > 0, 'a reversal first recentres');
});

test('digital lock is trimmed slightly at speed while gripping, full in a drift', () => {
  assert.equal(digitalSteerLimit(40, false), 1);
  const top = digitalSteerLimit(320, false);
  assert.ok(top < 0.95 && top >= 0.85, `top-speed lock ${top}`);
  assert.equal(digitalSteerLimit(320, true), 1);
});

test('analog deadzone and soft response curve', () => {
  assert.equal(shapeAnalog(0.1), 0);
  assert.equal(shapeAnalog(-0.12), 0);
  assert.equal(shapeAnalog(1), 1);
  assert.equal(shapeAnalog(-1), -1);
  const half = shapeAnalog(0.56);
  assert.ok(half > 0.2 && half < 0.5, `mid-stick ${half}`);
  assert.ok(shapeAnalog(0.3) < shapeAnalog(0.6));
});

test('edges: shifts, camera and pause fire once per press, not on key repeat', () => {
  const controller = createInput({ getGamepads: () => [] });
  controller.handleKeyDown({ code: 'KeyQ' });
  controller.handleKeyDown({ code: 'KeyQ', repeat: true });
  controller.handleKeyDown({ code: 'KeyE' });
  controller.handleKeyDown({ code: 'KeyC' });
  controller.handleKeyDown({ code: 'Escape' });
  const edges = controller.poll();
  assert.deepEqual(edges.filter(edge => ['shiftUp', 'shiftDown', 'camera', 'pause'].includes(edge)), ['shiftDown', 'shiftUp', 'camera', 'pause']);
  assert.deepEqual(controller.poll(), []);
});

test('rebinding replaces an action key and frees it from other actions; Escape cancels', async () => {
  const controller = createInput({ getGamepads: () => [] });
  const pending = controller.rebind('throttle');
  controller.handleKeyDown({ code: 'KeyE' });
  assert.equal(await pending, 'KeyE');
  assert.deepEqual(controller.bindings.throttle, ['KeyE']);
  assert.ok(!controller.bindings.shiftUp.includes('KeyE'));
  const cancelled = controller.rebind('brake');
  controller.handleKeyDown({ code: 'Escape' });
  assert.equal(await cancelled, null);
  assert.ok(controller.bindings.brake.includes('ArrowDown'));
});

test('touch controls map to the same race input', () => {
  const controller = createInput({ getGamepads: () => [] });
  controller.setTouch('right', true);
  controller.setTouch('throttle', true);
  const result = settle(controller);
  assert.ok(result.steer > 0.9);
  assert.equal(result.throttle, 1);
  controller.setTouch('right', false);
  assert.ok(settle(controller).steer === 0);
});
