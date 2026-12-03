/**
 * Unified race and menu input in the spirit of OutRun 2 Coast 2 Coast: accelerator, brake, wheel and
 * gearbox, no handbrake. Every keyboard column (arcade arrows + X/Z, WASD) works at the same time.
 * Gamepads (XInput / Xbox and PlayStation 5 DualSense) use OutRun 2's Xbox layout: RT accelerates, LT brakes,
 * X shifts up, B shifts down, Y changes the view, START pauses (✕ ○ □ △ on a DualSense). In menus A/✕
 * confirms and B/○ goes back. Steering is right-positive.
 */
import type { GameInput } from './game';

export type Action = 'steerLeft' | 'steerRight' | 'throttle' | 'brake' | 'shiftUp' | 'shiftDown' | 'camera' | 'pause' | 'driftTap';
export type Bindings = Record<Action, string[]>;
export type EdgeAction = 'shiftUp' | 'shiftDown' | 'camera' | 'pause' | 'start' | 'confirm' | 'back' | 'up' | 'down' | 'left' | 'right'
  /** Menu tabs (car select makers): LB / RB, Q / E, Page Up / Page Down. */
  | 'prevTab' | 'nextTab';
export type Device = 'keyboard' | 'gamepad' | 'touch';
export type TouchControl = 'left' | 'right' | 'throttle' | 'brake' | 'handbrake';

export const ACTIONS: Action[] = ['steerLeft', 'steerRight', 'throttle', 'brake', 'shiftUp', 'shiftDown', 'camera', 'pause', 'driftTap'];

export const KEYBOARD_PRESETS: Record<'arcade' | 'wasd', Bindings> = {
  arcade: {
    steerLeft: ['ArrowLeft'], steerRight: ['ArrowRight'], throttle: ['ArrowUp', 'KeyX'], brake: ['ArrowDown', 'KeyZ'],
    shiftUp: ['ShiftRight', 'KeyE'], shiftDown: ['ControlRight', 'KeyQ'], camera: ['KeyC'], pause: ['Escape', 'KeyP'], driftTap: ['Space'],
  },
  wasd: {
    steerLeft: ['KeyA'], steerRight: ['KeyD'], throttle: ['KeyW'], brake: ['KeyS'],
    shiftUp: ['KeyE'], shiftDown: ['KeyQ'], camera: ['KeyC'], pause: ['Escape'], driftTap: ['Space'],
  },
};

/** Default: both keyboard columns at once. */
export const DEFAULT_BINDINGS: Bindings = mergeBindings(KEYBOARD_PRESETS.arcade, KEYBOARD_PRESETS.wasd);

/** Standard Gamepad API button indices (Xbox names; DualSense: A = ✕, B = ○, X = □, Y = △, SELECT = Create, START = Options). */
export const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

/** Which button glyphs to show in hints. */
export type PadStyle = 'keyboard' | 'xbox' | 'playstation';

const SONY = /054c|dualsense|dualshock|playstation|wireless controller|ps5|ps4/i;

/** A pad read into the standard layout (buttons pressed/value, left stick), whatever the browser mapping. */
export interface PadReading { pressed: boolean[]; value: number[]; axisX: number; axisY: number; sony: boolean }

/**
 * Standard mapping (Chrome, Edge, Firefox with XInput) is used as is. A DualSense/DualShock that the browser
 * exposes without the standard mapping (Firefox on Windows, DirectInput) is remapped: its face buttons come as
 * □ ✕ ○ △, the triggers as axes 3/4 and the D-pad as a hat on axis 9.
 */
export function readPadLayout(pad: Gamepad): PadReading {
  const sony = SONY.test(pad.id);
  const rawPressed = pad.buttons.map(button => !!button?.pressed);
  const rawValue = pad.buttons.map(button => button?.value ?? 0);
  if (pad.mapping === 'standard' || !sony) {
    return { pressed: rawPressed, value: rawValue, axisX: pad.axes[0] ?? 0, axisY: pad.axes[1] ?? 0, sony };
  }
  const pressed: boolean[] = Array(17).fill(false);
  const value: number[] = Array(17).fill(0);
  const set = (index: number, down: boolean, amount = down ? 1 : 0) => { pressed[index] = pressed[index] || down; value[index] = Math.max(value[index], amount); };
  // DirectInput order: □ ✕ ○ △ L1 R1 L2 R2 Create Options L3 R3 PS Touchpad.
  const order = [PAD.X, PAD.A, PAD.B, PAD.Y, PAD.LB, PAD.RB, PAD.LT, PAD.RT, PAD.SELECT, PAD.START, 10, 11, 16];
  order.forEach((target, source) => set(target, !!rawPressed[source], rawValue[source] ?? 0));
  // Analog triggers on axes 3 (L2) and 4 (R2), resting at −1.
  const trigger = (axis: number) => { const raw = pad.axes[axis]; return raw === undefined || raw === 0 ? 0 : Math.max(0, Math.min(1, (raw + 1) / 2)); };
  const l2 = trigger(3), r2 = trigger(4);
  set(PAD.LT, l2 > 0.5, l2);
  set(PAD.RT, r2 > 0.5, r2);
  // Hat switch: −1 up, then clockwise in steps of 2/7; anything above 1.05 is centred.
  const hat = pad.axes[9];
  if (hat !== undefined && hat >= -1.05 && hat <= 1.05) {
    const step = Math.round((hat + 1) / (2 / 7));
    set(PAD.UP, step === 0 || step === 1 || step === 7);
    set(PAD.RIGHT, step >= 1 && step <= 3);
    set(PAD.DOWN, step >= 3 && step <= 5);
    set(PAD.LEFT, step >= 5 && step <= 7);
  }
  return { pressed, value, axisX: pad.axes[0] ?? 0, axisY: pad.axes[1] ?? 0, sony };
}

export const STEER_DEADZONE = 0.12;
/** Keyboard/D-pad wheel: rise to full lock in ~0.15 s, recentre in ~0.09 s. */
export const DIGITAL_RISE_RATE = 9.5;
export const DIGITAL_RETURN_RATE = 16;

export function mergeBindings(...sets: Bindings[]): Bindings {
  const merged = {} as Bindings;
  for (const action of ACTIONS) merged[action] = [...new Set(sets.flatMap(set => set[action] ?? []))];
  return merged;
}

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Analog stick: deadzone rescaled to 0..1, then a soft curve that keeps small corrections gentle. */
export function shapeAnalog(value: number, deadzone = STEER_DEADZONE): number {
  const magnitude = Math.abs(value);
  if (!Number.isFinite(value) || magnitude <= deadzone) return 0;
  const x = Math.min(1, (magnitude - deadzone) / (1 - deadzone));
  return Math.sign(value) * (0.45 * x + 0.55 * x * x);
}

/** Maximum digital lock: full at low speed and in a drift, ~72% at top speed while gripping. */
export function digitalSteerLimit(speedKmh: number, drifting: boolean): number {
  return drifting ? 1 : 1 - 0.12 * smooth(90, 300, speedKmh);
}

/** Keyboard ramp: a reversal recentres at the fast return rate before building lock on the other side. */
export function rampDigital(current: number, target: number, dt: number, rise = DIGITAL_RISE_RATE, back = DIGITAL_RETURN_RATE): number {
  if (current !== 0 && (target === 0 || Math.sign(target) !== Math.sign(current))) {
    const magnitude = Math.abs(current) - back * dt;
    return magnitude > 0 ? Math.sign(current) * magnitude : 0;
  }
  if (target === 0) return 0;
  const step = (Math.abs(target) < Math.abs(current) ? back : rise) * dt;
  return Math.abs(target - current) <= step ? target : current + Math.sign(target - current) * step;
}

export interface InputContext { speedKmh: number; drifting: boolean }

export interface KeyLikeEvent { code: string; repeat?: boolean; preventDefault?: () => void }

export interface InputController {
  readonly bindings: Bindings;
  readonly device: Device;
  /** Glyphs for hints: the last device used (keyboard, or the pad family). */
  readonly padStyle: PadStyle;
  /** Continuous race input for this frame. */
  sample(dt: number, context: InputContext): GameInput;
  /** Discrete presses since the previous call (keyboard and gamepad). */
  poll(): EdgeAction[];
  setBindings(bindings: Bindings): void;
  /** Next key pressed becomes the only binding for `action` ("PRESS A KEY"); Escape cancels. */
  rebind(action: Action): Promise<string | null>;
  setTouch(control: TouchControl, down: boolean): void;
  /** Should the browser default be suppressed for this key while racing? */
  isGameKey(code: string): boolean;
  reset(): void;
  handleKeyDown(event: KeyLikeEvent): void;
  handleKeyUp(event: KeyLikeEvent): void;
  attach(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>): () => void;
}

export interface InputOptions {
  bindings?: Bindings;
  getGamepads?: () => ReadonlyArray<Gamepad | null>;
}

const MENU_KEYS: Record<string, EdgeAction> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'confirm', NumpadEnter: 'confirm', Space: 'confirm', Escape: 'back', Backspace: 'back',
  KeyQ: 'prevTab', PageUp: 'prevTab', KeyE: 'nextTab', PageDown: 'nextTab',
};

export function createInput(options: InputOptions = {}): InputController {
  let bindings = mergeBindings(options.bindings ?? DEFAULT_BINDINGS);
  const getGamepads = options.getGamepads ?? (() => {
    try { return typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []; }
    catch { return []; }
  });
  const keys = new Set<string>();
  const touch = new Set<TouchControl>();
  const edges: EdgeAction[] = [];
  let padButtons: boolean[] = [];
  let padStickDirection = 0;
  let digitalSteer = 0;
  let device: Device = 'keyboard';
  let sonyPad = false;
  let pendingRebind: { action: Action; resolve: (code: string | null) => void } | null = null;
  const output: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

  const held = (action: Action) => bindings[action].some(code => keys.has(code));
  const pushEdge = (edge: EdgeAction) => { if (edges.length < 32) edges.push(edge); };

  function firstPad(): Gamepad | null {
    for (const pad of getGamepads()) if (pad && pad.connected !== false) return pad;
    return null;
  }

  function readPad(): { throttle: number; brake: number; analogSteer: number; digitalLeft: boolean; digitalRight: boolean } {
    const pad = firstPad();
    if (!pad) { padButtons = []; return { throttle: 0, brake: 0, analogSteer: 0, digitalLeft: false, digitalRight: false }; }
    const reading = readPadLayout(pad);
    const pressed = reading.pressed;
    const value = (index: number) => reading.value[index] ?? 0;
    const edge = (index: number) => pressed[index] && !padButtons[index];
    // OutRun 2 (Xbox): X up, B down; the shoulders shift too. Y and BACK change the view.
    if (edge(PAD.X) || edge(PAD.RB)) pushEdge('shiftUp');
    if (edge(PAD.B) || edge(PAD.LB)) pushEdge('shiftDown');
    if (edge(PAD.Y) || edge(PAD.SELECT)) pushEdge('camera');
    if (edge(PAD.START)) { pushEdge('start'); pushEdge('pause'); }
    // Menus: A/✕ confirms, B/○ (or BACK/Create) goes back. Race code ignores these edges.
    if (edge(PAD.A)) pushEdge('confirm');
    if (edge(PAD.LB)) pushEdge('prevTab');
    if (edge(PAD.RB)) pushEdge('nextTab');
    if (edge(PAD.B) || edge(PAD.SELECT)) pushEdge('back');
    if (edge(PAD.UP)) pushEdge('up');
    if (edge(PAD.DOWN)) pushEdge('down');
    if (edge(PAD.LEFT)) pushEdge('left');
    if (edge(PAD.RIGHT)) pushEdge('right');
    // Stick as menu cursor: one edge per push past 0.6.
    const axisX = reading.axisX;
    const axisY = reading.axisY;
    const direction = Math.abs(axisX) > 0.6 ? (axisX > 0 ? 4 : 3) : Math.abs(axisY) > 0.6 ? (axisY > 0 ? 2 : 1) : 0;
    if (direction !== padStickDirection && direction) pushEdge((['up', 'down', 'left', 'right'] as const)[direction - 1]);
    padStickDirection = direction;
    if (pressed.some(Boolean) || Math.abs(axisX) > 0.3) { device = 'gamepad'; sonyPad = reading.sony; }
    padButtons = pressed;
    return {
      // RT accelerates (A as a digital fallback for pads without analog triggers); LT brakes.
      throttle: Math.max(value(PAD.RT), pressed[PAD.A] ? 1 : 0),
      brake: value(PAD.LT),
      analogSteer: shapeAnalog(axisX),
      digitalLeft: !!pressed[PAD.LEFT],
      digitalRight: !!pressed[PAD.RIGHT],
    };
  }

  const controller: InputController = {
    get bindings() { return bindings; },
    get device() { return device; },
    get padStyle(): PadStyle { return device === 'gamepad' ? (sonyPad ? 'playstation' : 'xbox') : 'keyboard'; },
    sample(dt, context) {
      const pad = readPad();
      const left = held('steerLeft') || touch.has('left') || pad.digitalLeft;
      const right = held('steerRight') || touch.has('right') || pad.digitalRight;
      const limit = digitalSteerLimit(context.speedKmh, context.drifting);
      digitalSteer = rampDigital(digitalSteer, (Number(right) - Number(left)) * limit, Math.max(0, Math.min(dt, 0.1)));
      output.steer = left || right || digitalSteer !== 0 ? digitalSteer : pad.analogSteer * (0.82 + 0.18 * limit);
      output.throttle = Math.max(pad.throttle, held('throttle') || touch.has('throttle') ? 1 : 0);
      output.brake = Math.max(pad.brake, held('brake') || touch.has('brake') ? 1 : 0);
      output.handbrake = held('driftTap') || touch.has('handbrake');
      return output;
    },
    poll() {
      if (!firstPad()) padButtons = [];
      return edges.splice(0, edges.length);
    },
    setBindings(next) { bindings = mergeBindings(next); },
    rebind(action) {
      pendingRebind?.resolve(null);
      return new Promise(resolve => { pendingRebind = { action, resolve }; });
    },
    setTouch(control, down) {
      device = 'touch';
      if (down) touch.add(control); else touch.delete(control);
    },
    isGameKey(code) { return ACTIONS.some(action => bindings[action].includes(code)) || code in MENU_KEYS; },
    reset() {
      keys.clear();
      touch.clear();
      edges.length = 0;
      digitalSteer = 0;
      output.throttle = output.brake = output.steer = 0;
      output.handbrake = false;
    },
    handleKeyDown(event) {
      device = 'keyboard';
      if (pendingRebind) {
        event.preventDefault?.();
        if (event.repeat) return;
        const { action, resolve } = pendingRebind;
        pendingRebind = null;
        if (event.code === 'Escape') { resolve(null); return; }
        // A key belongs to one action: remove it elsewhere, then make it this action's only key.
        const next = mergeBindings(bindings);
        for (const other of ACTIONS) next[other] = next[other].filter(code => code !== event.code);
        next[action] = [event.code];
        bindings = next;
        resolve(event.code);
        return;
      }
      keys.add(event.code);
      if (event.repeat) return;
      if (bindings.shiftUp.includes(event.code)) pushEdge('shiftUp');
      if (bindings.shiftDown.includes(event.code)) pushEdge('shiftDown');
      if (bindings.camera.includes(event.code)) pushEdge('camera');
      if (bindings.pause.includes(event.code)) pushEdge('pause');
      if (event.code === 'Enter' || event.code === 'NumpadEnter') pushEdge('start');
      const menu = MENU_KEYS[event.code];
      if (menu) pushEdge(menu);
    },
    handleKeyUp(event) { keys.delete(event.code); },
    attach(target) {
      const down = (event: Event) => controller.handleKeyDown(event as unknown as KeyLikeEvent);
      const up = (event: Event) => controller.handleKeyUp(event as unknown as KeyLikeEvent);
      target.addEventListener('keydown', down);
      target.addEventListener('keyup', up);
      return () => { target.removeEventListener('keydown', down); target.removeEventListener('keyup', up); };
    },
  };
  return controller;
}

const BINDINGS_KEY = 'rosso-bindings';

export function loadBindings(): Bindings {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BINDINGS_KEY) : null;
    if (!raw) return mergeBindings(DEFAULT_BINDINGS);
    const parsed = JSON.parse(raw) as Partial<Bindings>;
    const result = mergeBindings(DEFAULT_BINDINGS);
    for (const action of ACTIONS) {
      const codes = parsed[action];
      if (Array.isArray(codes) && codes.every(code => typeof code === 'string') && codes.length) result[action] = codes.slice(0, 4);
    }
    return result;
  } catch { return mergeBindings(DEFAULT_BINDINGS); }
}

export function saveBindings(bindings: Bindings): void {
  try { localStorage.setItem(BINDINGS_KEY, JSON.stringify(bindings)); } catch { /* storage may be unavailable */ }
}

/** Human label for a KeyboardEvent.code, for HUD hints and the options screen. */
export function keyLabel(code: string): string {
  const named: Record<string, string> = {
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'ESPAÇO', Escape: 'ESC', Enter: 'ENTER',
    ShiftRight: 'SHIFT DIR.', ShiftLeft: 'SHIFT ESQ.', ControlRight: 'CTRL DIR.', ControlLeft: 'CTRL ESQ.', Backspace: '⌫',
  };
  if (named[code]) return named[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}
