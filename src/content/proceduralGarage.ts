import type { CarConfig } from '../game';

type Vehicle = [id: string, brand: CarConfig['brand'], name: string, year: number, power: number,
  gears: number, length: number, wheelbase: number, engine: string, redline: number, color: string];

// Factory specifications are shown on the card. The race calibration is shared across the garage.
const vehicles: Vehicle[] = [
  ['f40', 'Ferrari', 'F40', 1987, 478, 5, 4.36, 2.45, 'f40', 7750, '#e42120'],
  ['porsche-917k', 'Porsche', '917K', 1970, 600, 5, 4.12, 2.30, 'flat6', 8400, '#e31719'],
  ['ferrari-enzo', 'Ferrari', 'Enzo', 2002, 660, 6, 4.70, 2.65, 'aventador', 8200, '#ee1018'],
  ['toyota-mr2-aw11', 'Toyota', 'MR2 AW11', 1988, 145, 5, 3.95, 2.32, 'i4', 7600, '#f8f8f0'],
  ['zonda-f', 'Pagani', 'Zonda F', 2005, 602, 6, 4.45, 2.73, 'aventador', 7300, '#c6c9ca'],
  ['trueno-ae86', 'Toyota', 'Trueno AE86', 1983, 130, 5, 4.20, 2.40, 'i4', 7600, '#f3f1e8'],
  ['levin-ae85', 'Toyota', 'Levin AE85', 1983, 85, 5, 4.18, 2.40, 'i4', 6900, '#e4e0d3'],
  ['fairlady-z-s30', 'Nissan', 'Fairlady Z S30', 1970, 130, 5, 4.12, 2.31, 'i6', 7000, '#165695'],
  ['rx7-fc3s', 'Mazda', 'RX-7 FC3S', 1990, 205, 5, 4.34, 2.43, 'rotary', 8100, '#e9ebec'],
  ['silvia-s13', 'Nissan', 'Silvia K’s S13', 1991, 205, 5, 4.47, 2.48, 'i4t', 7500, '#b9beb3'],
  ['nsx-na1', 'Honda', 'NSX NA1', 1990, 280, 5, 4.43, 2.53, 'v6', 8000, '#c71725'],
  ['mitsubishi-gto-1998', 'Mitsubishi', 'GTO Twin Turbo', 1998, 280, 6, 4.56, 2.47, 'v6', 7300, '#d3262f'],
  ['3000gt-z15a', 'Mitsubishi', '3000GT MR', 1999, 280, 6, 4.60, 2.47, 'v6', 7300, '#c8192b'],
  ['skyline-r34', 'Nissan', 'Skyline GT-R R34', 2000, 280, 6, 4.60, 2.67, 'i6t', 8000, '#165dad'],
  ['rx7-fd3s', 'Mazda', 'RX-7 FD3S', 2001, 280, 5, 4.29, 2.43, 'rotary', 8200, '#e7c93a'],
  ['supra-jza80', 'Toyota', 'Supra RZ JZA80', 1994, 280, 6, 4.52, 2.55, 'i6t', 7000, '#d44236'],
  ['supra-mk4-a80', 'Toyota', 'Supra Mk4 A80', 1998, 280, 6, 4.52, 2.55, 'i6t', 7000, '#de272c'],
  ['impreza-22b', 'Subaru', 'Impreza 22B STi', 1998, 280, 5, 4.37, 2.52, 'flat4', 7900, '#245bac'],
  ['integra-type-r-dc2', 'Honda', 'Integra Type R DC2', 1998, 200, 5, 4.38, 2.57, 'i4', 8600, '#f7f2de'],
  ['nissan-350z', 'Nissan', '350Z Track', 2003, 287, 6, 4.31, 2.65, 'v6', 6700, '#da6b37'],
  ['countach-lp400', 'Lamborghini', 'Countach LP400', 1974, 375, 5, 4.14, 2.45, 'aventador', 8000, '#ffcc35'],
  ['ferrari-testarossa', 'Ferrari', 'Testarossa Monospecchio', 1985, 390, 5, 4.49, 2.55, 'aventador', 6800, '#d01c27'],
  ['ferrari-f50', 'Ferrari', 'F50', 1995, 520, 6, 4.48, 2.58, 'aventador', 8700, '#d8242c'],
  ['porsche-930', 'Porsche', '911 Turbo 930', 1988, 300, 4, 4.29, 2.27, 'flat6', 6500, '#293645'],
  ['plymouth-superbird', 'Plymouth', 'Superbird 426 HEMI', 1970, 431, 4, 5.61, 2.95, 'v8us', 6300, '#ee7b32'],
  ['lamborghini-veneno', 'Lamborghini', 'Veneno LP 750-4', 2013, 750, 7, 5.02, 2.70, 'aventador', 8500, '#a6a8ab'],
  ['celica-st205', 'Toyota', 'Celica GT-Four ST205', 1994, 255, 5, 4.42, 2.535, 'i4t', 7500, '#f01b24'],
  ['ford-gt-2005', 'Ford', 'GT', 2005, 558, 6, 4.64, 2.71, 'v8us', 6500, '#f01b24'],
  ['nsx-na2-s-zero', 'Honda', 'NSX Type S-Zero NA2', 1997, 280, 6, 4.43, 2.53, 'v6', 8200, '#ff7711'],
  ['ruf-scr-2025', 'RUF', 'SCR', 2025, 510, 6, 4.36, 2.342, 'flat6', 8270, '#078851'],
  ['starion-gsr-vr', 'Mitsubishi', 'Starion GSR-VR', 1988, 175, 5, 4.41, 2.435, 'i4t', 6500, '#f01b24'],
  ['honda-s2000-ap1', 'Honda', 'S2000 AP1', 2002, 240, 6, 4.12, 2.40, 'i4', 9000, '#fffcf5'],
  ['mazda-mx5-na', 'Mazda', 'MX-5 Miata NA', 1990, 116, 5, 3.97, 2.265, 'i4', 7200, '#ff1424'],
  ['ruf-ctr-1987', 'RUF', 'CTR Yellowbird', 1987, 469, 5, 4.29, 2.273, 'flat6', 7000, '#ffce00'],
  ['lamborghini-huracan', 'Lamborghini', 'Huracán LP 610-4', 2015, 610, 7, 4.46, 2.62, 'v10', 8500, '#8bf31a'],
  ['lamborghini-aventador', 'Lamborghini', 'Aventador LP 700-4', 2012, 700, 7, 4.78, 2.70, 'aventador', 8500, '#ff580b'],
  ['lamborghini-diablo', 'Lamborghini', 'Diablo 5.7', 1991, 492, 5, 4.46, 2.65, 'aventador', 7200, '#e90d14'],
  ['lamborghini-gallardo', 'Lamborghini', 'Gallardo LP 560-4', 2009, 560, 6, 4.345, 2.56, 'v10', 8500, '#ffce07'],
  ['lamborghini-murcielago', 'Lamborghini', 'Murciélago LP 640-4', 2007, 640, 6, 4.61, 2.665, 'aventador', 8000, '#ffce03'],
  ['eclipse-1995', 'Mitsubishi', 'Eclipse GS-T', 1995, 213, 5, 4.37, 2.51, 'i4t', 7000, '#dc1622'],
  ['impreza-wrx', 'Subaru', 'Impreza WRX STI GDB', 2006, 280, 6, 4.465, 2.54, 'flat4', 8000, '#1457dc'],
  ['rx7-veilside', 'Mazda', 'RX-7 VeilSide Fortune', 1999, 280, 5, 4.37, 2.425, 'rotary', 8200, '#f3f2ef'],
  ['skyline-r32', 'Nissan', 'Skyline GT-R R32', 1991, 280, 5, 4.545, 2.615, 'i6t', 8000, '#63676f'],
  ['skyline-r33', 'Nissan', 'Skyline GT-R R33', 1997, 280, 5, 4.675, 2.72, 'i6t', 8000, '#592972'],
  ['charger-1970', 'Dodge', 'Charger R/T 426 HEMI', 1970, 431, 4, 5.296, 2.972, 'v8us', 6200, '#fb5508'],
  ['civic-ek9', 'Honda', 'Civic Type R EK9', 1999, 185, 5, 4.18, 2.62, 'i4', 9000, '#f5f2e3'],
  ['fusca-1967', 'Volkswagen', 'Fusca 1500', 1967, 44, 4, 4.07, 2.40, 'flat4', 5200, '#285069'],
  ['uno-mille', 'Fiat', 'Uno Mille Fire Economy', 2010, 66, 5, 3.69, 2.362, 'i4', 6750, '#f9f8f1'],
  ['bmw-m3-gtr-e46', 'BMW', 'M3 GTR E46', 2001, 450, 6, 4.49, 2.731, 'v8us', 8500, '#c0c4cc'],
  ['alpine-vision-gt', 'Alpine', 'Vision GT', 2015, 450, 7, 4.29, 2.582, 'v8us', 7500, '#f2f4f9'],
  ['mercedes-amg-vision-gt', 'Mercedes-Benz', 'AMG Vision GT', 2013, 585, 7, 4.63, 2.903, 'v8us', 7200, '#c1c6cf'],
  ['jaguar-vision-gt-coupe', 'Jaguar', 'Vision Gran Turismo Coupé', 2019, 1020, 6, 4.76, 2.791, 'electric', 10500, '#bfc3cb'],
  ['lambo-v12-vision-gt', 'Lamborghini', 'Lambo V12 Vision GT', 2019, 819, 7, 4.72, 2.94, 'aventador', 8500, '#7c8148'],
  ['mazda-lm55-vision-gt', 'Mazda', 'LM55 Vision GT', 2014, 800, 7, 4.46, 2.90, 'rotary', 9800, '#f0f1f4'],
  ['mclaren-ultimate-vision-gt', 'McLaren', 'Ultimate Vision GT', 2017, 1150, 7, 4.55, 2.96, 'v8us', 8750, '#d5e5f1'],
  ['peugeot-l750r-vision-gt', 'Peugeot', 'L750R HYbrid Vision GT', 2017, 750, 7, 4.64, 2.94, 'i4t', 9950, '#b5bec9'],
  // Collector cars at full scale. The power figures are game specifications.
  ['celero-gt', 'Hot Wheels', 'Celero GT', 2023, 720, 7, 4.60, 2.727, 'aventador', 8400, '#ef263b'],
  ['chicane', 'Hot Wheels', 'Chicane', 2005, 650, 6, 4.85, 2.937, 'v8us', 8000, '#087cf3'],
  ['hollowback', 'Hot Wheels', 'Hollowback', 2005, 740, 6, 4.84, 2.937, 'v8us', 8000, '#ef1822'],
  ['twin-mill', 'Hot Wheels', 'Twin Mill', 1969, 750, 5, 5.19, 3.09, 'v8us', 6500, '#f21d18'],
  ['porsche-917-rsai', 'Porsche', '917-RS AI', 2025, 750, 7, 4.85, 2.95, 'aventador', 8400, '#343e4d'],
];

export const vehicleDimensions = new Map(vehicles.map(([id, , , , , , , wheelbase]) => [id, { wheelbase }]));
export const vehicleYears = new Map(vehicles.map(([id, , , year]) => [id, String(year)]));

const gearRatios: Record<number, number[]> = {
  4: [.34, .56, .76], 5: [.27, .43, .58, .76], 6: [.25, .39, .53, .66, .79],
  7: [.22, .34, .46, .57, .68, .81],
};
const shortNames: Record<string, string> = {
  'trueno-ae86': 'AE86', 'levin-ae85': 'LEVIN AE85', 'fairlady-z-s30': 'FAIRLADY Z',
  'silvia-s13': 'SILVIA S13', 'mitsubishi-gto-1998': 'GTO TT', 'skyline-r34': 'GT-R R34',
  'supra-jza80': 'SUPRA RZ', 'supra-mk4-a80': 'SUPRA MK4', 'impreza-22b': 'IMPREZA 22B',
  'integra-type-r-dc2': 'INTEGRA DC2', 'countach-lp400': 'COUNTACH', 'ferrari-testarossa': 'TESTAROSSA',
  'porsche-930': '930 TURBO', 'plymouth-superbird': 'SUPERBIRD', 'lamborghini-veneno': 'VENENO',
  'celica-st205': 'CELICA GT4', 'nsx-na2-s-zero': 'NSX NA2', 'starion-gsr-vr': 'STARION',
  'mazda-mx5-na': 'MX-5 NA', 'ruf-ctr-1987': 'CTR', 'lamborghini-huracan': 'HURACÁN',
  'lamborghini-aventador': 'AVENTADOR', 'lamborghini-diablo': 'DIABLO',
  'lamborghini-gallardo': 'GALLARDO', 'lamborghini-murcielago': 'MURCIÉLAGO',
  'eclipse-1995': 'ECLIPSE', 'impreza-wrx': 'WRX STI GDB', 'rx7-veilside': 'RX-7 FD',
  'skyline-r32': 'GT-R R32', 'skyline-r33': 'GT-R R33',
  'charger-1970': 'CHARGER R/T', 'civic-ek9': 'CIVIC EK9', 'fusca-1967': 'FUSCA 1500', 'uno-mille': 'UNO MILLE',
  'alpine-vision-gt': 'VISION GT', 'mercedes-amg-vision-gt': 'AMG VISION',
  'jaguar-vision-gt-coupe': 'GT COUPÉ',
  'lambo-v12-vision-gt': 'V12 VISION', 'mazda-lm55-vision-gt': 'LM55',
  'mclaren-ultimate-vision-gt': 'ULTIMATE GT', 'peugeot-l750r-vision-gt': 'L750R',
  'porsche-917-rsai': '917-RS AI',
};
const concepts = new Set([
  'alpine-vision-gt', 'mercedes-amg-vision-gt', 'jaguar-vision-gt-coupe',
  'lambo-v12-vision-gt', 'mazda-lm55-vision-gt', 'mclaren-ultimate-vision-gt', 'peugeot-l750r-vision-gt',
  'porsche-917-rsai',
]);
const speedTrim: Record<string, number> = { 'skyline-r34': 4, 'nsx-na1': 3, 'impreza-22b': 2, 'honda-s2000-ap1': -1, 'bmw-m3-gtr-e46': 2 };

export const proceduralGarage: CarConfig[] = vehicles.map(([id, brand, name, year, powerPs, gears, length, , engineSound, redline, color], index) => {
  const maxSpeed = Math.round(310 + 14 * Math.min(665, Math.max(0, powerPs - 85)) / 665) + (speedTrim[id] ?? 0);
  return {
    id, brand, name, short: shortNames[id] ?? name.toUpperCase(), powerPs, gears, length, engineSound, redline, color,
    ...(concepts.has(id) ? { concept: true } : {}),
    subtitle: `${year} · ${powerPs} PS`, modelPath: `cars/${id}.js`, procedural: true, maxSpeed,
    shiftRpm: Math.round(redline * .95 / 50) * 50,
    shiftSpeeds: gearRatios[gears].map(ratio => Math.round(maxSpeed * ratio)),
    acceleration: 46 + (index % 5 - 2) * .35,
    handling: .98 + (index % 4) * .015,
    // The VeilSide needs a little more lateral grip to sustain the Shiosai loops.
    driftControl: id === 'rx7-veilside' ? 1.016 : .98 + (index % 5) * .012,
  };
});
