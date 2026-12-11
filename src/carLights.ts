import { content } from './content/catalog';
import { CARS, TAXIS, type CarConfig } from './game';

/**
 * Headlights per car (R253): where each car's front lamps sit on its own model, so the glow, the beam and the
 * light on the road start at the lamp and not at one spot shared by every car (which floated in front of some
 * noses and sank into others).
 *
 * Measured on each model in the space the renderer puts it in (`normalizeModel`: the model faces +Z with its
 * left at +X, scaled to `car.length`, centred in x and z, wheels on y = 0): [x, y, z] of the left lamp's centre in
 * metres. The right lamp mirrors it (−x). z is on the lens, found by casting a ray back from in front of the car.
 *
 * Cars with pop-up lamps get the lamp the model shows: the AE86 and the 180SX are modelled with them up, the NSX
 * with the lid down (the point sits on the lid), the RX-7s, the MX-5, the Countach, the Diablo, the Testarossa,
 * the F40 and the 288 GTO light from the fixed lamps in the nose or bumper.
 */

export type LampPoint = readonly [x: number, y: number, z: number];

const MODEL_HEADLAMPS: Record<string, LampPoint> = {
  'nissan-skyline-r33': [0.64, 0.70, 2.12],
  'honda-civic-ek9': [0.57, 0.61, 1.90],
  'honda-nsx-na2': [0.59, 0.63, 1.756],
  'ferrari-250gto': [0.71, 0.60, 1.76],
  'ferrari-enzo': [0.74, 0.62, 1.81],
  'ferrari-360-spider': [0.67, 0.71, 1.80],
  'ferrari-f50': [0.64, 0.54, 1.99],
  'mclaren-artura': [0.75, 0.62, 1.97],
  'mclaren-gt': [0.73, 0.6, 2.09],
  'bmw-m2': [0.7, 0.73, 2.03],
  'bmw-m4': [0.7, 0.74, 2.12],
  'bmw-m5': [0.73, 0.78, 2.19],
  f40: [0.63, 0.45, 1.964],
  'ferrari-testarossa': [0.52, 0.43, 2.203],
  'ferrari-512tr': [0.555, 0.585, 2.062],
  'ferrari-288gto': [0.55, 0.36, 2.016],
  'ferrari-dino': [0.655, 0.55, 1.535],
  'ferrari-dino-gts': [0.655, 0.55, 1.535],
  'ferrari-166mm': [0.525, 0.55, 1.74],
  '458': [0.69, 0.615, 1.938],
  'ferrari-f430': [0.686, 0.63, 1.836],
  'ferrari-488': [0.7, 0.62, 1.937],
  'ferrari-812': [0.72, 0.65, 2.005],
  'ferrari-sf90': [0.76, 0.585, 1.86],
  'ferrari-12cilindri': [0.78, 0.575, 1.986],
  'ferrari-roma': [0.76, 0.6, 1.969],
  aventador: [0.66, 0.53, 2.011],
  'lamborghini-countach': [0.59, 0.505, 1.865],
  'lamborghini-countach-qv': [0.62, 0.45, 1.859],
  'lamborghini-diablo': [0.52, 0.555, 1.996],
  'lamborghini-huracan': [0.62, 0.565, 1.856],
  'lamborghini-revuelto': [0.72, 0.55, 1.949],
  'lamborghini-temerario': [0.62, 0.595, 1.991],
  'mclaren-f1lm': [0.62, 0.565, 1.664],
  'mclaren-570s': [0.72, 0.6, 1.832],
  'mclaren-elva': [0.72, 0.625, 1.767],
  'toyota-ae86': [0.5, 0.63, 1.959],
  'toyota-supra': [0.53, 0.615, 2.076],
  'mazda-rx7-fc': [0.54, 0.555, 2.068],
  'mazda-rx7-fd': [0.62, 0.53, 1.989],
  'mazda-rx7-street': [0.63, 0.515, 2.004],
  'mazda-mx5-na': [0.49, 0.555, 1.863],
  'nissan-fairlady-240z': [0.655, 0.54, 1.642],
  'nissan-skyline-r32': [0.53, 0.612, 2.103],
  'nissan-skyline-r34': [0.55, 0.645, 2.103],
  'nissan-silvia-s13': [0.47, 0.57, 2.105],
  'nissan-silvia-s14': [0.55, 0.6, 2.071],
  'nissan-180sx': [0.51, 0.64, 2.07],
  'nissan-sileighty': [0.48, 0.58, 2.126],
  'nissan-300zx': [0.49, 0.59, 1.856],
  'honda-nsx': [0.59, 0.63, 1.756],
  'porsche-911': [0.58, 0.685, 1.862],
  'porsche-930': [0.615, 0.675, 1.82],
  'miami-cab': [0.62, 0.71, 2.468],
  'police-fairheaven': [0.62, 0.73, 2.404],
  'police-negotiator': [0.54, 0.685, 2.323],
  'police-phoenix': [0.68, 0.62, 2.36],
  'police-crownvic': [0.64, 0.65, 2.332],
  'police-thunderbolt': [0.53, 0.68, 2.361],
  'police-urban10': [0.56, 0.905, 2.16],
  'police-saba': [0.67, 0.72, 1.801],
};

export const CAR_HEADLAMPS: Readonly<Record<string, LampPoint>> = {
  ...MODEL_HEADLAMPS,
  ...Object.fromEntries(TAXIS.flatMap(taxi => taxi.taxiBase ? [[taxi.id, MODEL_HEADLAMPS[taxi.taxiBase]]] : [])),
};

/** A car without a measured lamp (a future car): a typical spot, a little behind the nose. */
export function headLamp(carId: string, length: number): LampPoint {
  return content.cars[carId]?.front ?? CAR_HEADLAMPS[carId] ?? CAR_HEADLAMPS[content.cars[carId]?.base] ?? [0.6, 0.62, length / 2 - 0.2];
}

/** Rear lens centres (metres), horizontal glow width and optional single/paired exhaust outlets. */
type RearLayout = readonly [x: number, y: number, width: number, exhaust?: readonly number[], exhaustHeight?: number, exhaustZ?: number];
const REAR_LAYOUTS: Readonly<Record<string, RearLayout>> = {
  'nissan-skyline-r33': [0.60, 0.85, 0.45, [-0.43, 0.43], 0.30],
  'honda-civic-ek9': [0.63, 0.77, 0.40, [-0.40], 0.26],
  'honda-nsx-na2': [0.63, 0.76, 0.57, [-0.54, 0.54], 0.30],
  'ferrari-250gto': [0.60, 0.61, 0.26, [-0.66, -0.55, 0.55, 0.66], 0.30],
  'ferrari-enzo': [0.74, 0.79, 0.38, [-0.78, -0.66, 0.66, 0.78], 0.39],
  'ferrari-360-spider': [0.71, 0.63, 0.39, [-0.68, -0.58, 0.58, 0.68], 0.26, -2.14],
  'ferrari-f50': [0.7, 0.67, 0.43, [-0.73, 0.73], 0.29],
  'mclaren-artura': [0.72, 0.72, 0.48, [-0.24, 0.24], 0.75],
  'mclaren-gt': [0.75, 0.7, 0.51, [-0.56, 0.56], 0.4],
  'bmw-m2': [0.75, 0.80, 0.54, [-0.55, -0.44, 0.44, 0.55], 0.30],
  'bmw-m4': [0.72, 0.84, 0.44, [-0.54, -0.43, 0.43, 0.54], 0.32],
  'bmw-m5': [0.73, 0.86, 0.56, [-0.70, -0.59, 0.59, 0.70], 0.33],
  f40: [0.71, 0.62, 0.40, [-0.13, 0, 0.13], 0.36],
  'ferrari-testarossa': [0.68, 0.64, 0.46, [-0.48, -0.40, 0.40, 0.48], 0.28],
  'ferrari-512tr': [0.69, 0.65, 0.49, [-0.64, -0.54, 0.54, 0.64], 0.26],
  'ferrari-288gto': [0.62, 0.65, 0.36, [-0.41, -0.32, 0.32, 0.41], 0.31],
  'ferrari-dino': [0.63, 0.56, 0.30, [-0.60, -0.49, 0.49, 0.60], 0.24],
  'ferrari-dino-gts': [0.63, 0.56, 0.30, [-0.60, -0.49, 0.49, 0.60], 0.24],
  'ferrari-166mm': [0.56, 0.50, 0.26],
  '458': [0.73, 0.84, 0.35, [-0.14, 0, 0.14], 0.43],
  'ferrari-f430': [0.70, 0.82, 0.40, [-0.77, -0.65, 0.65, 0.77], 0.37],
  'ferrari-488': [0.73, 0.80, 0.37, [-0.35, 0.35], 0.38],
  'ferrari-812': [0.72, 0.79, 0.42, [-0.73, -0.60, 0.60, 0.73], 0.34],
  'ferrari-sf90': [0.68, 0.78, 0.47, [-0.24, 0.24], 0.61],
  'ferrari-12cilindri': [0.70, 0.70, 0.55, [-0.73, -0.59, 0.59, 0.73], 0.39],
  'ferrari-roma': [0.68, 0.73, 0.48, [-0.68, -0.55, 0.55, 0.68], 0.38],
  aventador: [0.72, 0.68, 0.54, [0], 0.48],
  'lamborghini-countach': [0.69, 0.70, 0.46, [-0.40, -0.30, 0.30, 0.40], 0.40],
  'lamborghini-countach-qv': [0.73, 0.72, 0.50, [-0.45, -0.35, 0.35, 0.45], 0.38],
  'lamborghini-diablo': [0.72, 0.72, 0.39, [-0.36, -0.26, 0.26, 0.36], 0.28],
  'lamborghini-huracan': [0.71, 0.72, 0.50, [-0.32, 0.32], 0.54],
  'lamborghini-revuelto': [0.71, 0.74, 0.48, [-0.18, 0.18], 0.77],
  'lamborghini-temerario': [0.73, 0.68, 0.46, [0], 0.77],
  'mclaren-f1lm': [0.69, 0.70, 0.37, [-0.16, -0.055, 0.055, 0.16], 0.38],
  'mclaren-570s': [0.73, 0.70, 0.47, [-0.48, 0.48], 0.51],
  'mclaren-elva': [0.70, 0.70, 0.53, [-0.52, 0.52], 0.48],
  'toyota-ae86': [0.56, 0.66, 0.51, [-0.49]],
  'toyota-supra': [0.57, 0.79, 0.59, [0.52], 0.26],
  'mazda-rx7-fc': [0.62, 0.66, 0.55, [-0.52, 0.52]],
  'mazda-rx7-fd': [0.62, 0.73, 0.53, [-0.53]],
  'mazda-rx7-street': [0.62, 0.72, 0.54, [-0.52], 0.27],
  'mazda-mx5-na': [0.60, 0.58, 0.45, [-0.50]],
  'nissan-fairlady-240z': [0.59, 0.57, 0.49, [0.50], 0.24],
  'nissan-skyline-r32': [0.63, 0.74, 0.50, [0.54], 0.29],
  'nissan-skyline-r34': [0.65, 0.81, 0.51, [0.54], 0.26],
  'nissan-silvia-s13': [0.61, 0.67, 0.52, [0.51], 0.27],
  'nissan-silvia-s14': [0.63, 0.68, 0.58, [-0.54]],
  'nissan-180sx': [0.60, 0.69, 0.51, [0.50], 0.24],
  'nissan-sileighty': [0.60, 0.68, 0.54, [0.50], 0.24],
  'nissan-300zx': [0.66, 0.77, 0.56, [-0.58, -0.46, 0.46, 0.58], 0.27],
  'honda-nsx': [0.63, 0.76, 0.57, [-0.54, 0.54], 0.30],
  'porsche-911': [0.66, 0.69, 0.51, [-0.52, 0.52]],
  'porsche-930': [0.65, 0.62, 0.54, [-0.52]],
  'miami-cab': [0.78, 0.77, 0.50, [-0.62], 0.31],
  'police-fairheaven': [0.76, 0.77, 0.52, [-0.60, 0.60], 0.29],
  'police-negotiator': [0.76, 0.73, 0.52, [-0.56], 0.29],
  'police-phoenix': [0.65, 0.72, 0.55, [-0.51, 0.51], 0.41],
  'police-crownvic': [0.79, 0.77, 0.51, [-0.63, 0.63], 0.31],
  'police-thunderbolt': [0.71, 0.91, 0.48, [-0.48, 0.48], 0.36],
  'police-urban10': [0.70, 1.00, 0.42, [-0.39, 0.39], 0.40],
  'police-saba': [0.69, 0.91, 0.48, [-0.32, -0.23, 0.23, 0.32], 0.42],
};

export function rearLayout(car: CarConfig): RearLayout {
  return REAR_LAYOUTS[car.taxiBase ?? car.id] ?? REAR_LAYOUTS[content.cars[car.id]?.base] ?? [0.65, 0.65, 0.46];
}

const COOL_HEADLAMPS = new Set([
  'bmw-m2', 'bmw-m4', 'bmw-m5', 'mclaren-artura', 'mclaren-gt',
  '458', 'ferrari-488', 'ferrari-812', 'ferrari-sf90', 'ferrari-roma', 'ferrari-12cilindri',
  'aventador', 'lamborghini-huracan', 'lamborghini-revuelto', 'lamborghini-temerario',
  'mclaren-570s', 'mclaren-elva', 'police-thunderbolt', 'police-urban10', 'police-saba',
]);

export function hasCoolHeadlamps(car: CarConfig): boolean {
  return COOL_HEADLAMPS.has(car.taxiBase ?? content.cars[car.id]?.base ?? car.id);
}

const FLAME_HUES = [0.015, 0.57, 0.36, 0.755];
const CUSTOM_FLAMES: Readonly<Record<string, readonly [number, number, number]>> = {
  'ferrari-360-spider': [.982, .93, .57],
  'ferrari-f50': [.046, .98, .57],
  'mclaren-artura': [.488, .94, .56],
  'mclaren-gt': [.672, .91, .58],
  'bmw-m2': [.323, .90, .55],
  'bmw-m4': [.855, .90, .58],
  'bmw-m5': [.592, .97, .59],
};
const FLAME_COLOR_BY_CAR = new Map(CARS.filter(car => !CUSTOM_FLAMES[car.id]).map((car, index) => {
  const family = index % FLAME_HUES.length;
  const variant = Math.floor(index / FLAME_HUES.length);
  return [car.id, [FLAME_HUES[family] + variant * 0.005, 0.80 + variant * 0.01, 0.57] as const];
}));
export function flameHsl(carId: string): readonly [number, number, number] {
  return CUSTOM_FLAMES[carId] ?? FLAME_COLOR_BY_CAR.get(carId) ?? [0.015, 0.8, 0.57];
}

/**
 * Police lights per car (R258): the lamps of each patrol car's own light bar, measured on its model in the same
 * space as the headlamps (roof views, 10 cm grid). Red on the car's left (+x), blue on its right, as the bars are
 * painted; the late bars' two inner domes are the white strobes.
 *
 * - The 80s bars (Fairheaven, Negotiator, Crown Victoria) have rotating beacons in each half: `rotor`.
 * - The 90s and later bars (Thunderbolt, Urban '10, Saba) have seven domes set in a shallow V (the centre one
 *   furthest forward), flashed in a pattern: `strobe`.
 * - The Phoenix has no bar: its two round lamps on the windscreen pillars flash instead.
 */
export type SirenTone = 'red' | 'blue' | 'white';
export interface SirenLamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly tone: SirenTone;
  /** Where in the beacon's turn this lamp starts (share of a turn), so the beacons of a bar sweep one after another. */
  readonly phase: number;
}
export interface SirenBar {
  readonly style: 'rotor' | 'strobe';
  readonly lamps: readonly SirenLamp[];
}

/** Rotating beacons at ±x along one bar: red on the left half, blue on the right, each a quarter turn apart. */
function rotorBar(y: number, z: number, xs: readonly number[]): SirenBar {
  return {
    style: 'rotor',
    lamps: xs.flatMap((x, index) => [
      { x, y, z, tone: 'red' as const, phase: index * 0.25 },
      { x: -x, y, z, tone: 'blue' as const, phase: 0.5 + index * 0.25 },
    ]),
  };
}
/** Seven domes in a V: the centre one, then pairs outward [x, z]; the first pair is the white strobes. */
function domeBar(y: number, centre: number, pairs: readonly (readonly [number, number])[]): SirenBar {
  return {
    style: 'strobe',
    lamps: [
      { x: 0, y, z: centre, tone: 'red', phase: 0 },
      ...pairs.flatMap(([x, z], index) => [
        { x, y, z, tone: index ? 'red' as const : 'white' as const, phase: index },
        { x: -x, y, z, tone: index ? 'blue' as const : 'white' as const, phase: index },
      ]),
    ],
  };
}

export const CAR_SIRENS: Readonly<Record<string, SirenBar>> = {
  'police-fairheaven': rotorBar(1.515, -0.26, [0.25, 0.45]),
  'police-negotiator': rotorBar(1.53, -0.26, [0.25, 0.45]),
  'police-crownvic': rotorBar(1.515, -0.17, [0.22, 0.43]),
  'police-phoenix': rotorBar(1.1, 0.31, [0.86]),
  'police-thunderbolt': domeBar(1.73, -0.267, [[0.135, -0.33], [0.27, -0.402], [0.405, -0.476]]),
  'police-urban10': domeBar(1.82, -0.292, [[0.135, -0.351], [0.27, -0.419], [0.405, -0.499]]),
  'police-saba': domeBar(1.465, -0.195, [[0.122, -0.245], [0.245, -0.309], [0.363, -0.372]]),
};
