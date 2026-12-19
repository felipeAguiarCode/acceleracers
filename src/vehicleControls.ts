import { VEHICLE_ACTIONS, vehicleActionIds, type VehicleAction } from './content/vehicleSetup';

export interface VehiclePadBindings {
  modifier: number;
  buttons: Record<VehicleAction, number | null>;
}

export interface VehicleControls {
  keys: Record<VehicleAction, string | null>;
  pad: VehiclePadBindings;
  rawPads: Record<string, VehiclePadBindings>;
}

export const VEHICLE_PAD_MODIFIER = 'modifier' as const;
const DEFAULT_MODIFIER = 10;
const STORAGE_KEY = 'rosso-vehicle-controls';
const actionEntries = <T>(entry: (action: VehicleAction) => T): Record<VehicleAction, T> =>
  Object.fromEntries(vehicleActionIds.map(action => [action, entry(action)])) as Record<VehicleAction, T>;

export const DEFAULT_VEHICLE_PAD: VehiclePadBindings = {
  modifier: DEFAULT_MODIFIER,
  buttons: actionEntries(action => VEHICLE_ACTIONS[action].pad),
};

export function validVehicleKey(key: unknown): key is string {
  return typeof key === 'string' && /^(Key[A-Z]|Digit[02-9]|Numpad[02-9]|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Minus|Equal|IntlBackslash|Backquote)$/.test(key);
}

export function validVehicleButton(button: unknown, raw = false): button is number {
  if (typeof button !== 'number' || !Number.isInteger(button) || button < 0) return false;
  return raw ? button < 128 : button <= 15 && button !== 6 && button !== 7 && button !== 9;
}

export function validVehicleModifier(button: unknown, raw = false): button is number {
  return validVehicleButton(button, raw) && (raw || button < 12);
}

function normalizePad(source?: Partial<VehiclePadBindings>, raw = false): VehiclePadBindings {
  const modifier = validVehicleModifier(source?.modifier, raw) ? source.modifier : DEFAULT_MODIFIER;
  const used = new Set([modifier]);
  const buttons = actionEntries(action => {
    const value = source?.buttons?.[action] === undefined ? DEFAULT_VEHICLE_PAD.buttons[action] : source.buttons[action];
    if (!validVehicleButton(value, raw) || used.has(value)) return null;
    used.add(value);
    return value;
  });
  return { modifier, buttons };
}

export function normalizeVehicleControls(source?: Partial<VehicleControls> | null, reservedKeys: readonly string[] = []): VehicleControls {
  const used = new Set(reservedKeys);
  const keys = actionEntries(action => {
    const value = source?.keys?.[action] === undefined ? VEHICLE_ACTIONS[action].key : source.keys[action];
    if (!validVehicleKey(value) || used.has(value)) return null;
    used.add(value);
    return value;
  });
  const rawPads = Object.fromEntries(Object.entries(source?.rawPads ?? {}).map(([id, profile]) => [id, normalizePad(profile, true)]));
  return { keys, pad: normalizePad(source?.pad), rawPads };
}

export function vehiclePadFor(settings: VehicleControls, rawPadId?: string): VehiclePadBindings {
  return rawPadId && Object.hasOwn(settings.rawPads, rawPadId) ? settings.rawPads[rawPadId] : settings.pad;
}

export function editVehicleKey(settings: VehicleControls, action: VehicleAction, key: string | null): VehicleControls {
  const keys = { ...settings.keys };
  const owner = key === null ? undefined : vehicleActionIds.find(other => other !== action && keys[other] === key);
  if (owner) keys[owner] = keys[action];
  keys[action] = key;
  return { ...settings, keys };
}

export function editVehicleButton(settings: VehicleControls, action: VehicleAction | typeof VEHICLE_PAD_MODIFIER,
  value: number | null, rawPadId?: string): VehicleControls {
  const prior = vehiclePadFor(settings, rawPadId);
  const pad = { ...prior, buttons: { ...prior.buttons } };
  const owner = value === null ? undefined : vehicleActionIds.find(other => other !== action && pad.buttons[other] === value);
  if (action === VEHICLE_PAD_MODIFIER) {
    if (value === null) return settings;
    if (owner) pad.buttons[owner] = pad.modifier;
    pad.modifier = value;
  } else {
    if (owner) pad.buttons[owner] = pad.buttons[action];
    pad.buttons[action] = value;
  }
  return rawPadId ? { ...settings, rawPads: { ...settings.rawPads, [rawPadId]: pad } } : { ...settings, pad };
}

export function loadVehicleControls(): VehicleControls {
  try { return normalizeVehicleControls(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')); }
  catch { return normalizeVehicleControls(); }
}

export function saveVehicleControls(settings: VehicleControls): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* storage unavailable */ }
}
