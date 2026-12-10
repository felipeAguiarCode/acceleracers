const WHEEL_PROFILE = 'rosso-racing-wheel-v1';

export const WHEEL_BUTTONS = ['shiftUp', 'shiftDown', 'pause', 'confirm', 'back', 'up', 'down', 'left', 'right'] as const;
export type WheelAction = typeof WHEEL_BUTTONS[number];
export type WheelAxis = 'steering' | 'throttle' | 'brake';
type WheelControl = { device: string; index: number; source: 'axes' | 'buttons'; rest: number; end: number };
type WheelButton = { device: string; index: number };
export interface RacingWheelProfile {
  axes: Record<WheelAxis, WheelControl>;
  buttons: Partial<Record<WheelAction, WheelButton>>;
}

export interface WheelSnapshot {
  id: string;
  axes: readonly number[];
  buttons: readonly number[];
}

export function browserGamepads(): readonly (Gamepad | null)[] {
  try { return typeof navigator === 'undefined' ? [] : navigator.getGamepads?.() ?? []; }
  catch { return []; }
}

export function wheelSnapshot(pads = browserGamepads()): WheelSnapshot[] {
  return pads.flatMap(pad => pad && pad.connected !== false
    ? [{ id: pad.id, axes: [...pad.axes], buttons: pad.buttons.map(button => button.value ?? Number(button.pressed)) }]
    : []);
}

export function isWheelDevice(id: string, profile: RacingWheelProfile | null): boolean {
  return Object.values(profile?.axes ?? {}).some(axis => axis.device === id) ||
    Object.values(profile?.buttons ?? {}).some(button => button.device === id) ||
    /racing wheel|steering wheel|driving force|logitech.*(?:g2[579]|g920|g923|rs50)|thrustmaster.*(?:t128|t150|t248|t300|t598|t818|t500|tx wheel|t-gt|ts-pc)|fanatec|moza|simagic|simucube|asetek|pxn.*v[0-9]|(?:046d.*c(?:24f|260|261|262|266|267|26d|26e|29b|29c))|(?:044f.*b(?:65[def]|66[6e]|67[0-9a-f]))/i.test(id);
}

/** Match movement to the baseline from the same browser device. Steering requires an axis. */
export function captureWheelControl(before: WheelSnapshot[], after: WheelSnapshot[], action: WheelAxis | WheelAction): WheelControl | null {
  const sources = action === 'steering' ? ['axes'] as const
    : action === 'throttle' || action === 'brake' ? ['axes', 'buttons'] as const : ['buttons'] as const;
  let found: WheelControl | null = null;
  for (const source of sources) {
    let largestChange = source === 'axes' ? 0.33 : 0.55;
    for (const device of after) {
      const old = before.find(pad => pad.id === device.id);
      if (!old) continue;
      device[source].forEach((end, index) => {
        const rest = old[source][index];
        const delta = end - rest;
        const swing = source === 'axes' ? Math.abs(delta) : delta;
        if (swing < largestChange || !Number.isFinite(swing)) return;
        largestChange = swing;
        found = { device: device.id, index, source, rest, end };
      });
    }
    if (found) break;
  }
  return found;
}

export function sameWheelChannel(a: WheelControl, b: WheelControl): boolean {
  return a.device === b.device && a.index === b.index && a.source === b.source;
}

const validIndex = (index: unknown): index is number => typeof index === 'number' && Number.isInteger(index) && index >= 0;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1;

export function loadRacingWheel(): RacingWheelProfile | null {
  try {
    const profile = JSON.parse(localStorage.getItem(WHEEL_PROFILE) ?? 'null') as RacingWheelProfile | null;
    if (!profile?.axes || !profile.buttons) return null;
    for (const action of ['steering', 'throttle', 'brake'] as const) {
      const axis = profile.axes[action];
      if (!axis || !validIndex(axis.index) || typeof axis.device !== 'string' ||
          (axis.source !== 'axes' && axis.source !== 'buttons') ||
          !finite(axis.rest) || !finite(axis.end) || Math.abs(axis.end - axis.rest) < 0.25) return null;
    }
    for (const key of WHEEL_BUTTONS) {
      const button = profile.buttons[key];
      if (button && (!validIndex(button.index) || typeof button.device !== 'string')) return null;
    }
    return profile;
  } catch { return null; }
}

export function saveRacingWheel(profile: RacingWheelProfile | null): void {
  try {
    if (profile) localStorage.setItem(WHEEL_PROFILE, JSON.stringify(profile));
    else localStorage.removeItem(WHEEL_PROFILE);
  } catch { /* The calibration remains active for this session. */ }
}

export function readRacingWheel(profile: RacingWheelProfile, pads: readonly (Gamepad | null)[]) {
  const find = (id: string) => pads.find(pad => pad?.id === id && pad.connected !== false);
  const normalized = (control: WheelControl) => {
    const pad = find(control.device);
    const value = control.source === 'axes' ? pad?.axes[control.index] : pad?.buttons[control.index]?.value;
    if (value === undefined || !Number.isFinite(value)) return 0;
    const delta = (value - control.rest) / (control.end - control.rest);
    return Math.abs(delta) < 0.025 ? 0 : delta;
  };
  const clamp = (value: number, min: number) => Math.min(1, Math.max(min, value));
  const buttons = WHEEL_BUTTONS.filter(action => {
    const button = profile.buttons[action];
    return button && find(button.device)?.buttons[button.index]?.pressed;
  });
  const steering = find(profile.axes.steering.device);
  return {
    name: steering?.id.replace(/\s*\(.*$/, '') || '',
    steer: clamp(normalized(profile.axes.steering), -1),
    throttle: clamp(normalized(profile.axes.throttle), 0),
    brake: clamp(normalized(profile.axes.brake), 0),
    buttons,
  };
}
