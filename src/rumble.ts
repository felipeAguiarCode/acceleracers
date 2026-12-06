/**
 * Controller vibration through the Gamepad API's dual-rumble effect (Xbox pads, DualSense in Chrome/Edge): each
 * action has its own feel, scaled by the player's setting (off / weak / medium / strong).
 * - continuous: drift (light, with the angle), rail scrape (medium grind), shoulder (rough), high speed (a fine
 *   buzz from ~250 km/h), two-wheel driving (balance buzz, more when it scrapes or struggles);
 * - pulses: crashes (strong and short, by severity), gear shifts (a quick tick, more on a perfect shift), drift
 *   entry, near misses and the two-wheel landing.
 * Browsers or pads without vibration are ignored silently.
 */

export const RUMBLE = {
  /** Player setting → magnitude scale. */
  levels: [0, 0.4, 0.7, 1] as const,
  labels: ['DESLIGADA', 'FRACA', 'MÉDIA', 'FORTE'] as const,
  /** Continuous effects are re-sent this often (s) with a slightly longer duration, so they never gap. */
  refresh: 0.09,
  duration: 150,
  /** High-speed buzz range (km/h). */
  buzzStart: 250,
  buzzFull: 340,
};

export type RumblePulse = 'crash' | 'shift' | 'perfect-shift' | 'drift' | 'near-miss' | 'landing' | 'two-wheel-fail';

/** Pulse shapes: strong (low-frequency) and weak (high-frequency) motors, and how long they last (s). */
export const PULSES: Record<RumblePulse, { strong: number; weak: number; time: number }> = {
  crash: { strong: 1, weak: 0.85, time: 0.32 },
  shift: { strong: 0.18, weak: 0.32, time: 0.07 },
  'perfect-shift': { strong: 0.3, weak: 0.5, time: 0.1 },
  drift: { strong: 0.25, weak: 0.35, time: 0.12 },
  'near-miss': { strong: 0.1, weak: 0.4, time: 0.1 },
  landing: { strong: 0.55, weak: 0.35, time: 0.14 },
  'two-wheel-fail': { strong: 0.8, weak: 0.6, time: 0.24 },
};

export interface RumbleFrame {
  /** Racing (no vibration in menus, pauses or results). */
  active: boolean;
  speedKmh: number;
  drifting: boolean;
  /** Drift angle (rad, either sign). */
  slip: number;
  scraping: boolean;
  offRoad: boolean;
  /** Two-wheel driving lean 0..1, how much the body scrapes 0..1 and instability 0..1. */
  twoWheel?: number;
  twoWheelScrape?: number;
  twoWheelUnstable?: number;
}

export interface RumbleLevel { strong: number; weak: number }

const smooth = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Continuous motor levels for one frame, before the player's scale. */
export function continuousRumble(frame: RumbleFrame): RumbleLevel {
  if (!frame.active) return { strong: 0, weak: 0 };
  let strong = 0;
  let weak = 0;
  const add = (s: number, w: number) => { strong = Math.max(strong, s); weak = Math.max(weak, w); };
  const pace = smooth(20, 160, frame.speedKmh);
  if (frame.drifting) {
    const angle = smooth(0.1, 0.8, Math.abs(frame.slip));
    add(0.05 + 0.12 * angle * pace, 0.12 + 0.22 * angle * pace);
  }
  if (frame.scraping) add(0.42, 0.55);
  if (frame.offRoad && frame.speedKmh > 30) add(0.3 * pace, 0.34 * pace);
  const buzz = smooth(RUMBLE.buzzStart, RUMBLE.buzzFull, frame.speedKmh);
  if (buzz > 0) add(0.02 * buzz, 0.06 + 0.12 * buzz);
  const lean = frame.twoWheel ?? 0;
  if (lean > 0.05) add(0.06 * lean + 0.3 * (frame.twoWheelScrape ?? 0) + 0.25 * (frame.twoWheelUnstable ?? 0), 0.16 * lean + 0.32 * (frame.twoWheelScrape ?? 0));
  return { strong: Math.min(1, strong), weak: Math.min(1, weak) };
}

interface Actuator {
  playEffect?(type: string, params: Record<string, number>): Promise<unknown>;
  reset?(): Promise<unknown>;
}

export interface Rumble {
  /** Player setting: index into RUMBLE.levels (0 = off). */
  setLevel(level: number): void;
  readonly level: number;
  pulse(kind: RumblePulse, severity?: number): void;
  update(dt: number, frame: RumbleFrame): void;
  /** Stop at once (pause, menus, results). */
  stop(): void;
  /** What was last sent, after scaling (diagnostics and tests). */
  readonly output: RumbleLevel;
}

export function createRumble(getPad: () => Gamepad | null = defaultPad): Rumble {
  let level = 2;
  let since = Infinity;
  let playing = false;
  const pulses: { strong: number; weak: number; left: number; time: number }[] = [];
  const output: RumbleLevel = { strong: 0, weak: 0 };

  function actuator(): Actuator | null {
    const pad = getPad();
    const actuator = pad && (pad as unknown as { vibrationActuator?: Actuator }).vibrationActuator;
    return actuator && typeof actuator.playEffect === 'function' ? actuator : null;
  }

  function send(strong: number, weak: number, duration: number): void {
    const target = actuator();
    if (!target) return;
    try {
      void target.playEffect!('dual-rumble', { startDelay: 0, duration, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
    } catch { /* pads that refuse the effect */ }
  }

  function stop(): void {
    pulses.length = 0;
    output.strong = output.weak = 0;
    if (!playing) return;
    playing = false;
    const target = actuator();
    try { void target?.reset?.()?.catch?.(() => {}); } catch { /* ignore */ }
  }

  return {
    get level() { return level; },
    get output() { return output; },
    setLevel(next) {
      level = Math.max(0, Math.min(RUMBLE.levels.length - 1, Math.round(next)));
      if (level === 0) stop();
    },
    pulse(kind, severity = 1) {
      if (level === 0) return;
      const shape = PULSES[kind];
      const scale = Math.max(0.2, Math.min(1.4, severity));
      pulses.push({ strong: Math.min(1, shape.strong * scale), weak: Math.min(1, shape.weak * scale), left: shape.time, time: shape.time });
      if (pulses.length > 8) pulses.shift();
      since = Infinity; // send now
    },
    update(dt, frame) {
      if (level === 0 || !frame.active) { stop(); return; }
      const scale = RUMBLE.levels[level];
      const base = continuousRumble(frame);
      let strong = base.strong;
      let weak = base.weak;
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        // A pulse hits at full and tails off over its time.
        const fade = Math.max(0, pulse.left / pulse.time);
        strong = Math.max(strong, pulse.strong * (0.4 + 0.6 * fade));
        weak = Math.max(weak, pulse.weak * (0.4 + 0.6 * fade));
        pulse.left -= dt;
        if (pulse.left <= 0) pulses.splice(i, 1);
      }
      strong = Math.min(1, strong * scale);
      weak = Math.min(1, weak * scale);
      since += dt;
      const changed = Math.abs(strong - output.strong) > 0.08 || Math.abs(weak - output.weak) > 0.08;
      if (strong < 0.01 && weak < 0.01) {
        if (playing) stop();
        return;
      }
      if (since >= RUMBLE.refresh || changed) {
        send(strong, weak, RUMBLE.duration);
        playing = true;
        since = 0;
        output.strong = strong;
        output.weak = weak;
      }
    },
    stop,
  };
}

function defaultPad(): Gamepad | null {
  try {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    for (const pad of navigator.getGamepads()) if (pad && pad.connected !== false) return pad;
  } catch { /* no gamepad API */ }
  return null;
}
