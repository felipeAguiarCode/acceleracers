export interface VehicleSetup {
  edition: string;
  skin?: string;
  options: Record<string, boolean>;
}

export const FACTORY_SETUP: VehicleSetup = { edition: 'original', options: {} };

export interface VehicleOption { id: string; label: string; initial: boolean }
export interface VehicleEdition { id: string; label: string }
export interface VehicleSkin extends VehicleEdition { color?: string; fixedPaint?: boolean }

const originalSkin: VehicleSkin = { id: 'original', label: 'Original' };
const gulf: VehicleSkin = { id: 'gulf', label: 'Gulf', color: '#8ac9e8', fixedPaint: true };
const skins: Record<string, VehicleSkin[]> = {
  'porsche-917k': [{ ...originalSkin, label: 'Normal' }, { id: 'livery', label: 'Adesivada' }],
  'celica-st205': [originalSkin, { id: 'rally', label: 'Rali', color: '#fffffd' }],
  'ford-gt-2005': [{ ...originalSkin, label: 'Normal' }, gulf, { id: 'stripes', label: 'Duas faixas', color: '#2763d5' }],
  'nsx-na2-s-zero': [originalSkin, { id: 'circuit', label: 'Circuito', color: '#fffdf4' }],
  'ruf-scr-2025': [{ ...originalSkin, label: 'Normal' }, gulf, { id: 'castrol', label: 'Castrol', color: '#fffaf0', fixedPaint: true }],
  'starion-gsr-vr': [{ ...originalSkin, label: 'Normal' }, { id: 'race', label: 'Corrida', color: '#fffaf0', fixedPaint: true }],
  'honda-s2000-ap1': [originalSkin, gulf, { id: 'spoon', label: 'Spoon Sports', color: '#ffce00', fixedPaint: true }],
  'mazda-mx5-na': [originalSkin, gulf, { id: 'pacman', label: 'PAC-MAN', color: '#091035', fixedPaint: true }],
  'ruf-ctr-1987': [originalSkin, { id: 'rexy', label: 'REXY', color: '#05c963', fixedPaint: true }],
};
export const vehicleSkins = (id: string): readonly VehicleSkin[] => skins[id] ?? [];
export const selectedVehicleSkin = (id: string, setup: VehicleSetup = FACTORY_SETUP) =>
  vehicleSkins(id).find(skin => skin.id === (setup.skin ?? (id === 'porsche-917k' && setup.edition === 'livery' ? 'livery' : 'original')));

const sport: VehicleEdition = { id: 'sport', label: 'Sport' };
const street: VehicleEdition = { id: 'original', label: 'Original' };
const display: VehicleEdition = { id: 'display', label: 'Exposição' };
const editions: Record<string, VehicleEdition[]> = {
  'levin-ae85': [{ id: 'original', label: 'SR' }, sport],
  'mitsubishi-gto-1998': [{ id: 'original', label: 'Jan–Jul' }, { id: 'facelift', label: 'Ago–Dez' }, sport],
  'ferrari-enzo': [street, sport, display],
  'toyota-mr2-aw11': [street, sport, display],
};

export const SPORT_SETUP: Record<string, { paint: number; parts: Record<string, boolean>; lamps?: boolean }> = {
  'ferrari-f50': { paint: 2, parts: { roof: false, windows: true, rims: true } },
  'integra-type-r-dc2': { paint: 2, parts: { windows: true, rims: true } },
  'lamborghini-veneno': { paint: 1, parts: { windows: true, rims: true }, lamps: true },
  'nissan-350z': { paint: 2, parts: { windows: true, rims: true }, lamps: true },
  'plymouth-superbird': { paint: 2, parts: { windows: true, rims: true }, lamps: true },
};

export const vehicleEditions = (id: string): VehicleEdition[] => editions[id] ?? (SPORT_SETUP[id] ? [street, sport] : [street]);

const wingCars = new Set([
  '3000gt-z15a', 'impreza-22b', 'integra-type-r-dc2', 'lamborghini-veneno', 'levin-ae85',
  'mitsubishi-gto-1998', 'nissan-350z', 'plymouth-superbird', 'rx7-fd3s', 'silvia-s13',
  'supra-jza80', 'supra-mk4-a80', 'trueno-ae86', 'celica-st205',
]);
const wheelCars = new Set([
  'ferrari-enzo', 'ferrari-f50', 'ferrari-testarossa', 'integra-type-r-dc2', 'lamborghini-veneno',
  'levin-ae85', 'mitsubishi-gto-1998', 'nissan-350z', 'plymouth-superbird', 'supra-mk4-a80', 'toyota-mr2-aw11',
  'celica-st205', 'ford-gt-2005', 'nsx-na2-s-zero', 'ruf-scr-2025', 'starion-gsr-vr',
  'honda-s2000-ap1', 'mazda-mx5-na', 'ruf-ctr-1987',
]);
export const hasSoftTop = (id: string) => id === 'honda-s2000-ap1' || id === 'mazda-mx5-na';

export function vehicleOptions(id: string): VehicleOption[] {
  const options: VehicleOption[] = [];
  if (wingCars.has(id)) options.push({ id: 'wing', label: 'Aerofólio', initial: true });
  if (id === 'ferrari-f50') options.push({ id: 'roof', label: 'Teto rígido', initial: true });
  if (id === 'toyota-mr2-aw11') options.push({ id: 'roof', label: 'Retirar painéis T-bar', initial: false });
  if (hasSoftTop(id)) options.push({ id: 'roof', label: 'Capota', initial: false });
  if (wheelCars.has(id)) options.push({ id: 'rims', label: 'Rodas Sport', initial: false });
  return options;
}

export const hasVehicleVariants = (id: string) => vehicleEditions(id).length > 1 || vehicleSkins(id).length > 1 || vehicleOptions(id).length > 0;

export function vehicleOptionDefault(id: string, edition: string, option: VehicleOption, skin?: string): boolean {
  if (option.id === 'rims' && skin && skin !== 'original' && id !== 'ford-gt-2005' && wheelCars.has(id)) return true;
  if (option.id === 'roof' && id === 'honda-s2000-ap1' && skin === 'spoon') return true;
  if (edition !== 'sport') return option.initial;
  const preset = SPORT_SETUP[id]?.parts[option.id];
  if (preset !== undefined) return preset;
  return option.id === 'rims' && ['ferrari-enzo', 'toyota-mr2-aw11', 'levin-ae85', 'mitsubishi-gto-1998'].includes(id)
    ? true : option.initial;
}

export const VEHICLE_ACTIONS = {
  lights: { label: 'Luzes', key: 'KeyF', pad: 12 },
  pods: { label: 'Faróis escamoteáveis', key: 'KeyG', pad: 13 },
  doors: { label: 'Portas', key: 'KeyH', pad: 14 },
  hood: { label: 'Capô / tampa do motor', key: 'KeyJ', pad: 15 },
  windows: { label: 'Vidros', key: 'KeyL', pad: 0 },
  trunk: { label: 'Porta-malas', key: 'KeyK', pad: 1 },
  spoiler: { label: 'Spoiler móvel', key: 'KeyM', pad: 2 },
  roof: { label: 'Teto', key: 'KeyT', pad: 3 },
  horn: { label: 'Buzina', key: 'KeyN', pad: 4 },
  display: { label: 'Exposição', key: 'KeyU', pad: 5 },
  wing: { label: 'Aerofólio', key: 'KeyR', pad: 11 },
  dashboard: { label: 'Modo do painel', key: 'KeyI', pad: 8 },
  highBeams: { label: 'Faróis altos', key: 'KeyB', pad: null },
  fogLights: { label: 'Faróis de neblina', key: 'KeyY', pad: null },
  dayLights: { label: 'Luzes de posição / diurnas', key: 'Comma', pad: null },
  engineScreen: { label: 'Grade do motor', key: 'KeyO', pad: null },
} as const;
export type VehicleAction = keyof typeof VEHICLE_ACTIONS;
export const vehicleActionIds = Object.keys(VEHICLE_ACTIONS) as VehicleAction[];
