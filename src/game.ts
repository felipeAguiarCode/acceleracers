/** Deterministic arcade simulation. Distances are metres, speed is km/h. */
import { content, installCars } from './content/catalog';
import { createTwoWheel, TWO_WHEEL, type TwoWheelEvent, type TwoWheelState } from './twoWheel';
import { REFERENCE_DISTANCE, STAGES, TOTAL_DISTANCE } from './stages';
import { DEFAULT_COURSE, type CourseTime } from './courses';
import { shiftTiming } from './shiftTiming';

export { STAGES, TOTAL_DISTANCE };
export type Transmission = 'manual' | 'auto';
export type GameStatus = 'running' | 'finished' | 'failed';
export type ChallengeKind = 'distance' | 'duration' | 'score' | 'angle' | 'angle-hold' | 'near-miss' | 'near-miss-any'
  | 'drift-count' | 'switchback' | 'speed-drift' | 'single-score' | 'top-speed' | 'clean-run' | 'overtake' | 'perfect-shift';

export interface CarConfig {
  id: string;
  name: string;
  /** R313: the model's short name only, no maker (F40, F1 LM, AE86): shown over its card in the car select's strip. */
  short: string;
  brand: 'Ferrari' | 'Lamborghini' | 'McLaren' | 'Toyota' | 'Mazda' | 'Nissan' | 'Honda' | 'Porsche' | 'Miami Cab' | 'Police' | 'BMW' | 'Fiat' | 'Volkswagen' | 'Pagani' | 'Chrysler' | 'Dodge' | 'Mitsubishi' | 'Subaru' | 'Ford' | 'Koenigsegg' | 'RUF' | 'Mercedes-Benz';
  subtitle: string;
  color: string;
  /** Catalog power in metric horsepower. Fictional builds use a game specification. */
  powerPs: number;
  gears: number;
  maxSpeed: number;
  redline: number;
  shiftRpm: number;
  shiftSpeeds: number[];
  acceleration: number;
  handling: number;
  driftControl: number;
  /** Nominal body length in metres, used for collisions and rendering scale. */
  length: number;
  modelPath: string;
  /** Engine sound profile in src/audio/engine.ts (defaults to the car id). */
  engineSound?: string;
  /** Paint baked into the model's texture atlas: the colour cannot be changed in the car select. */
  fixedPaint?: boolean;
  /** Car whose driving setup the taxi uses. */
  taxiBase?: string;
}

export const CARS: CarConfig[] = [
  {
    id: 'f40', name: 'F40', short: 'F40', brand: 'Ferrari', subtitle: 'V8 TWIN TURBO · REAR-WHEEL DRIVE',
    powerPs: 478,
    color: '#ee392d', gears: 5, maxSpeed: 324, redline: 7750, shiftRpm: 7400,
    shiftSpeeds: [78, 126, 179, 239], acceleration: 43, handling: 0.94, driftControl: 0.88, length: 4.358,
    modelPath: 'assets/models/ferrari-f40.glb',
  },
  // The 80s classics ("arcade spec" like the Japanese cars: quick enough for every circuit's clock).
  {
    id: 'ferrari-testarossa', name: 'Testarossa', short: 'TESTAROSSA', brand: 'Ferrari', subtitle: 'FLAT-12 · 390 PS · MID-ENGINE',
    powerPs: 390,
    color: '#d0121b', gears: 5, maxSpeed: 302, redline: 6800, shiftRpm: 6500,
    shiftSpeeds: [84, 134, 188, 246], acceleration: 42, handling: 0.96, driftControl: 1.08, length: 4.485,
    modelPath: 'assets/models/ferrari-testarossa.glb', engineSound: 'aventador',
  },
  {
    id: 'ferrari-512tr', name: '512 TR', short: '512 TR', brand: 'Ferrari', subtitle: 'FLAT-12 4.9 · 428 PS · TESTAROSSA EVOLUTION',
    powerPs: 428,
    color: '#c8101a', gears: 5, maxSpeed: 308, redline: 7300, shiftRpm: 7000,
    shiftSpeeds: [86, 138, 192, 250], acceleration: 44, handling: 0.97, driftControl: 1.06, length: 4.48,
    modelPath: 'assets/models/ferrari-512tr.glb', engineSound: 'aventador',
  },
  {
    id: 'ferrari-288gto', name: '288 GTO', short: '288 GTO', brand: 'Ferrari', subtitle: 'V8 TWIN TURBO · GROUP B HOMOLOGATION · 400 PS',
    powerPs: 400,
    color: '#c8141c', gears: 5, maxSpeed: 306, redline: 7800, shiftRpm: 7500,
    shiftSpeeds: [80, 128, 182, 242], acceleration: 43, handling: 0.98, driftControl: 0.98, length: 4.29,
    modelPath: 'assets/models/ferrari-288gto.glb', engineSound: 'f40',
  },
  {
    id: 'ferrari-dino', name: 'Dino 246', short: 'DINO', brand: 'Ferrari', subtitle: 'V6 2.4 · 195 PS · MID-ENGINE',
    powerPs: 195,
    color: '#c41e1a', gears: 5, maxSpeed: 290, redline: 7800, shiftRpm: 7600,
    shiftSpeeds: [82, 130, 182, 236], acceleration: 41, handling: 1.04, driftControl: 1.1, length: 4.235,
    modelPath: 'assets/models/ferrari-dino.glb', engineSound: '458',
  },
  {
    id: 'ferrari-dino-gts', name: 'Dino 246 GTS', short: 'DINO GTS', brand: 'Ferrari', subtitle: 'V6 2.4 · 195 PS · TARGA-TOP SPIDER',
    powerPs: 195,
    color: '#e2a41c', gears: 5, maxSpeed: 287, redline: 7800, shiftRpm: 7600,
    shiftSpeeds: [82, 129, 180, 234], acceleration: 40.5, handling: 1.05, driftControl: 1.12, length: 4.235,
    modelPath: 'assets/models/ferrari-dino-gts.glb', engineSound: '458',
  },
  {
    id: 'ferrari-166mm', name: '166 MM Barchetta', short: '166 MM', brand: 'Ferrari', subtitle: 'V12 2.0 COLOMBO · 140 PS · 1948 SPIDER',
    powerPs: 140,
    color: '#b8121b', gears: 5, maxSpeed: 270, redline: 7000, shiftRpm: 6800,
    shiftSpeeds: [70, 112, 160, 214], acceleration: 38, handling: 1.08, driftControl: 1.14, length: 3.62,
    modelPath: 'assets/models/ferrari-166mm.glb', engineSound: 'aventador',
  },
  {
    id: '458', name: '458 Italia', short: '458', brand: 'Ferrari', subtitle: 'V8 NATURALLY ASPIRATED · DUAL CLUTCH',
    powerPs: 570,
    color: '#f8c848', gears: 7, maxSpeed: 325, redline: 9000, shiftRpm: 8700,
    shiftSpeeds: [74, 108, 145, 189, 236, 286], acceleration: 48, handling: 1.06, driftControl: 1.08, length: 4.527,
    modelPath: 'assets/models/ferrari-458.glb',
  },
  {
    id: 'ferrari-f430', name: 'F430', short: 'F430', brand: 'Ferrari', subtitle: 'V8 NATURALLY ASPIRATED · F1 GEARBOX · 490 PS',
    powerPs: 490,
    color: '#d8141c', gears: 6, maxSpeed: 315, redline: 8500, shiftRpm: 8200,
    shiftSpeeds: [78, 119, 166, 220, 277], acceleration: 44, handling: 1.0, driftControl: 1.02, length: 4.512,
    modelPath: 'assets/models/ferrari-f430.glb', engineSound: '458', fixedPaint: true,
  },
  {
    id: 'ferrari-488', name: '488 Pista', short: '488', brand: 'Ferrari', subtitle: 'V8 TWIN TURBO · SPIDER · 720 PS',
    powerPs: 720,
    color: '#ecebe4', gears: 7, maxSpeed: 335, redline: 8000, shiftRpm: 7700,
    shiftSpeeds: [76, 111, 149, 195, 243, 295], acceleration: 50, handling: 1.05, driftControl: 1.04, length: 4.605,
    modelPath: 'assets/models/ferrari-488.glb', engineSound: 'f40',
  },
  {
    id: 'ferrari-812', name: '812 Superfast', short: '812', brand: 'Ferrari', subtitle: 'V12 NATURALLY ASPIRATED · 800 PS',
    powerPs: 800,
    color: '#c8161d', gears: 7, maxSpeed: 340, redline: 8900, shiftRpm: 8600,
    shiftSpeeds: [78, 113, 152, 198, 247, 299], acceleration: 51, handling: 0.97, driftControl: 1.02, length: 4.657,
    modelPath: 'assets/models/ferrari-812.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'ferrari-sf90', name: 'SF90 XX', short: 'SF90', brand: 'Ferrari', subtitle: 'V8 HYBRID · ALL-WHEEL DRIVE · 1030 PS',
    powerPs: 1030,
    color: '#e0262c', gears: 8, maxSpeed: 330, redline: 8000, shiftRpm: 7700,
    shiftSpeeds: [70, 100, 131, 166, 206, 247, 290], acceleration: 55, handling: 1.04, driftControl: 0.96, length: 4.85,
    modelPath: 'assets/models/ferrari-sf90.glb', engineSound: 'f40',
  },
  {
    id: 'ferrari-12cilindri', name: '12Cilindri', short: '12CILINDRI', brand: 'Ferrari', subtitle: 'V12 NATURALLY ASPIRATED · 830 PS · 9,500 RPM',
    powerPs: 830,
    color: '#3d8bd6', gears: 8, maxSpeed: 340, redline: 9500, shiftRpm: 9200,
    shiftSpeeds: [72, 103, 135, 171, 212, 254, 299], acceleration: 51, handling: 0.98, driftControl: 1.0, length: 4.733,
    modelPath: 'assets/models/ferrari-12cilindri.glb', engineSound: 'aventador',
  },
  {
    id: 'ferrari-roma', name: 'Roma', short: 'ROMA', brand: 'Ferrari', subtitle: 'V8 TWIN TURBO · GRAN TURISMO · 620 PS',
    powerPs: 620,
    color: '#9ccbe0', gears: 8, maxSpeed: 320, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [68, 97, 127, 161, 199, 239, 282], acceleration: 46, handling: 1.0, driftControl: 1.0, length: 4.656,
    modelPath: 'assets/models/ferrari-roma.glb', engineSound: 'f40',
  },
  {
    id: 'aventador', name: 'Aventador SVJ', short: 'AVENTADOR', brand: 'Lamborghini', subtitle: 'V12 NATURALLY ASPIRATED · 770 PS',
    powerPs: 770,
    color: '#a3ed57', gears: 7, maxSpeed: 350, redline: 8700, shiftRpm: 8400,
    shiftSpeeds: [80, 124, 171, 218, 269, 312], acceleration: 52, handling: 0.99, driftControl: 0.98, length: 4.943,
    modelPath: 'assets/models/lamborghini-aventador.glb',
  },
  {
    id: 'lamborghini-countach', name: 'Countach 25th Anniversary', short: 'COUNTACH 25', brand: 'Lamborghini', subtitle: 'V12 5.2 QUATTROVALVOLE · 455 PS',
    powerPs: 455,
    color: '#f2f0e8', gears: 5, maxSpeed: 304, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [84, 134, 188, 246], acceleration: 43, handling: 0.94, driftControl: 1.0, length: 4.2,
    modelPath: 'assets/models/lamborghini-countach.glb', engineSound: 'aventador',
  },
  {
    id: 'lamborghini-countach-qv', name: 'Countach 5000 QV', short: 'COUNTACH QV', brand: 'Lamborghini', subtitle: 'V12 5.2 · 455 PS · SIX WEBERS AND REAR WING',
    powerPs: 455,
    color: '#c8161d', gears: 5, maxSpeed: 300, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [84, 134, 188, 246], acceleration: 43, handling: 0.93, driftControl: 1.02, length: 4.14,
    modelPath: 'assets/models/lamborghini-countach-qv.glb', engineSound: 'aventador',
  },
  {
    id: 'lamborghini-diablo', name: 'Diablo SV', short: 'DIABLO', brand: 'Lamborghini', subtitle: 'V12 5.7 · 510 PS · REAR-WHEEL DRIVE',
    powerPs: 510,
    color: '#f2c500', gears: 5, maxSpeed: 318, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [88, 142, 198, 258], acceleration: 46, handling: 0.95, driftControl: 1.02, length: 4.47,
    modelPath: 'assets/models/lamborghini-diablo.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'lamborghini-huracan', name: 'Huracán EVO', short: 'HURACÁN', brand: 'Lamborghini', subtitle: 'V10 NATURALLY ASPIRATED · 640 PS',
    powerPs: 640,
    color: '#ff8f1f', gears: 7, maxSpeed: 325, redline: 8500, shiftRpm: 8200,
    shiftSpeeds: [74, 108, 145, 189, 236, 286], acceleration: 49, handling: 1.04, driftControl: 1.06, length: 4.52,
    modelPath: 'assets/models/lamborghini-huracan.glb', engineSound: 'v10',
  },
  {
    id: 'lamborghini-revuelto', name: 'Revuelto', short: 'REVUELTO', brand: 'Lamborghini', subtitle: 'V12 HYBRID · 1015 PS',
    powerPs: 1015,
    color: '#14a096', gears: 8, maxSpeed: 350, redline: 9500, shiftRpm: 9200,
    shiftSpeeds: [74, 106, 139, 176, 218, 262, 308], acceleration: 55, handling: 1.0, driftControl: 0.95, length: 4.947,
    modelPath: 'assets/models/lamborghini-revuelto.glb', engineSound: 'aventador',
  },
  {
    id: 'lamborghini-temerario', name: 'Temerario', short: 'TEMERARIO', brand: 'Lamborghini', subtitle: 'V8 TWIN TURBO HYBRID · 10,000 RPM',
    powerPs: 920,
    color: '#9b5cff', gears: 8, maxSpeed: 343, redline: 10000, shiftRpm: 9700,
    shiftSpeeds: [73, 104, 136, 173, 214, 257, 302], acceleration: 54, handling: 1.02, driftControl: 1.0, length: 4.706,
    modelPath: 'assets/models/lamborghini-temerario.glb', engineSound: 'f40',
  },
  {
    id: 'mclaren-f1lm', name: 'F1 LM', short: 'F1 LM', brand: 'McLaren', subtitle: 'MID-ENGINE V12 · 680 PS · LE MANS',
    powerPs: 680,
    color: '#ff7a12', gears: 6, maxSpeed: 355, redline: 7800, shiftRpm: 7500,
    shiftSpeeds: [88, 134, 187, 248, 312], acceleration: 50, handling: 0.96, driftControl: 0.9, length: 4.36,
    modelPath: 'assets/models/mclaren-f1lm.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'mclaren-570s', name: '570S', short: '570S', brand: 'McLaren', subtitle: 'V8 TWIN TURBO · SPORTS SERIES · 570 PS',
    powerPs: 570,
    color: '#c4ccd6', gears: 7, maxSpeed: 328, redline: 8500, shiftRpm: 8200,
    shiftSpeeds: [75, 109, 146, 191, 238, 289], acceleration: 45, handling: 1.02, driftControl: 1.02, length: 4.53,
    modelPath: 'assets/models/mclaren-570s.glb', engineSound: 'f40',
  },
  {
    id: 'mclaren-elva', name: 'Elva', short: 'ELVA', brand: 'McLaren', subtitle: 'V8 TWIN TURBO · ROADSTER · 815 PS',
    powerPs: 815,
    color: '#ff3d8b', gears: 7, maxSpeed: 326, redline: 8100, shiftRpm: 7800,
    shiftSpeeds: [74, 108, 145, 190, 237, 287], acceleration: 52, handling: 1.06, driftControl: 1.02, length: 4.611,
    modelPath: 'assets/models/mclaren-elva.glb', engineSound: 'f40',
  },
  // Japanese classics of the mountain passes (tuned "arcade spec": quick enough for every circuit's clock).
  {
    id: 'toyota-trueno-zenki', name: 'Sprinter Trueno Zenki', short: 'AE86 ZENKI', brand: 'Toyota', subtitle: '4A-GE 1.6 · EARLY THREE-DOOR',
    powerPs: 130, color: '#f0eee3', gears: 5, maxSpeed: 288, redline: 7700, shiftRpm: 7300,
    shiftSpeeds: [70, 113, 163, 216], acceleration: 39, handling: 1.13, driftControl: 1.18, length: 4.205,
    modelPath: 'assets/models/toyota-trueno-zenki.glb', engineSound: 'i4',
  },
  {
    id: 'chrysler-saratoga', name: 'Saratoga Hardtop', short: 'SARATOGA', brand: 'Chrysler', subtitle: '383 GOLDEN LION V8 · TORQUEFLITE',
    powerPs: 330, color: '#55b9b6', gears: 3, maxSpeed: 279, redline: 5100, shiftRpm: 4750,
    shiftSpeeds: [108, 184], acceleration: 38, handling: 0.95, driftControl: 1.02, length: 5.573,
    modelPath: 'assets/models/chrysler-saratoga.glb', engineSound: 'v8us',
  },
  {
    id: 'ford-gt', name: 'GT', short: 'GT', brand: 'Ford', subtitle: '5.4 SUPERCHARGED V8 · MID ENGINE',
    powerPs: 558, color: '#be2026', gears: 6, maxSpeed: 330, redline: 6500, shiftRpm: 6250,
    shiftSpeeds: [88, 138, 185, 233, 282], acceleration: 50, handling: 1.06, driftControl: 1.01, length: 4.643,
    modelPath: 'assets/models/ford-gt.glb', engineSound: 'v8us',
  },
  {
    id: 'dodge-viper-gts', name: 'Viper GTS (SR II)', short: 'VIPER GTS', brand: 'Dodge', subtitle: '8.0 V10 · SIX-SPEED COUPÉ',
    powerPs: 456, color: '#17499d', gears: 6, maxSpeed: 322, redline: 6000, shiftRpm: 5700,
    shiftSpeeds: [85, 132, 179, 226, 274], acceleration: 47, handling: 0.98, driftControl: 1.04, length: 4.488,
    modelPath: 'assets/models/dodge-viper-gts.glb', engineSound: 'v10',
  },
  {
    id: 'mitsubishi-lancer-evo-vii', name: 'Lancer Evolution VII', short: 'EVO VII', brand: 'Mitsubishi', subtitle: 'CT9A · 4G63 TURBO AWD',
    powerPs: 280, color: '#a1ba32', gears: 5, maxSpeed: 303, redline: 7600, shiftRpm: 7200,
    shiftSpeeds: [74, 121, 172, 231], acceleration: 45, handling: 1.13, driftControl: 0.98, length: 4.455,
    modelPath: 'assets/models/mitsubishi-lancer-evo-vii.glb', engineSound: 'i4t', fixedPaint: true,
  },
  {
    id: 'subaru-impreza-gdb', name: 'Impreza WRX STI (GDB)', short: 'WRX STI', brand: 'Subaru', subtitle: 'EJ207 · TURBO BOXER AWD',
    powerPs: 280, color: '#194da1', gears: 6, maxSpeed: 308, redline: 8000, shiftRpm: 7500,
    shiftSpeeds: [66, 105, 150, 198, 249], acceleration: 46, handling: 1.10, driftControl: 1.01, length: 4.465,
    modelPath: 'assets/models/subaru-impreza-gdb.glb', engineSound: 'flat4',
  },
  {
    id: 'toyota-ae86', name: 'Sprinter Trueno GT-APEX', short: 'AE86', brand: 'Toyota', subtitle: '4A-GE 1.6 TWIN CAM · REAR-WHEEL DRIVE',
    powerPs: 130,
    color: '#f2f2ec', gears: 5, maxSpeed: 292, redline: 7800, shiftRpm: 7500,
    shiftSpeeds: [72, 116, 165, 218], acceleration: 40, handling: 1.12, driftControl: 1.16, length: 4.18,
    modelPath: 'assets/models/toyota-ae86.glb', engineSound: 'i4',
  },
  {
    id: 'toyota-supra', name: 'Supra RZ', short: 'SUPRA', brand: 'Toyota', subtitle: '2JZ-GTE 3.0 TWIN TURBO · STRAIGHT-SIX',
    powerPs: 280,
    color: '#f07c1a', gears: 6, maxSpeed: 318, redline: 7000, shiftRpm: 6800,
    shiftSpeeds: [80, 126, 176, 232, 284], acceleration: 45, handling: 0.98, driftControl: 1.02, length: 4.515,
    modelPath: 'assets/models/toyota-supra.glb', engineSound: 'i6t',
  },
  {
    id: 'fiat-uno', name: 'Uno Mille Fire com escada', short: 'UNO MILLE', brand: 'Fiat', subtitle: 'FIRE 1.0 · ROOF LADDER',
    powerPs: 55, color: '#e8e6db', gears: 5, maxSpeed: 282, redline: 6500, shiftRpm: 6000,
    shiftSpeeds: [65, 108, 156, 211], acceleration: 38, handling: 1.08, driftControl: 0.84, length: 3.692,
    modelPath: 'assets/models/fiat-uno.glb', engineSound: 'i4',
  },
  {
    id: 'volkswagen-fusca', name: 'Fusca 1300', short: 'FUSCA', brand: 'Volkswagen', subtitle: 'BOXER 1.3 · AIR COOLED',
    powerPs: 46, color: '#83a992', gears: 4, maxSpeed: 276, redline: 4600, shiftRpm: 4100,
    shiftSpeeds: [74, 139, 205], acceleration: 37, handling: 1.01, driftControl: 0.98, length: 4.07,
    modelPath: 'assets/models/volkswagen-fusca.glb', engineSound: 'flat4-air',
  },
  {
    id: 'pagani-zonda', name: 'Zonda C12', short: 'ZONDA C12', brand: 'Pagani', subtitle: 'AMG V12 6.0 · MID ENGINE',
    powerPs: 394, color: '#afb2b5', gears: 5, maxSpeed: 325, redline: 6800, shiftRpm: 6400,
    shiftSpeeds: [83, 137, 191, 251], acceleration: 48, handling: 1.04, driftControl: 1.05, length: 4.395,
    modelPath: 'assets/models/pagani-zonda.glb', engineSound: 'aventador',
  },
  {
    id: 'toyota-86-gt', name: '86 GT (ZN6)', short: '86 GT', brand: 'Toyota', subtitle: 'FA20 BOXER 2.0 · ZN6',
    powerPs: 200, color: '#cf451e', gears: 6, maxSpeed: 300, redline: 7450, shiftRpm: 7100,
    shiftSpeeds: [66, 112, 160, 207, 252], acceleration: 43, handling: 1.11, driftControl: 1.12, length: 4.24,
    modelPath: 'assets/models/toyota-86-gt.glb', engineSound: 'flat4',
  },
  {
    id: 'toyota-2000gt', name: '2000GT (MF10)', short: '2000GT', brand: 'Toyota', subtitle: '3M TWIN CAM 2.0 · MF10',
    powerPs: 150, color: '#e7dfc7', gears: 5, maxSpeed: 289, redline: 7000, shiftRpm: 6600,
    shiftSpeeds: [68, 117, 166, 217], acceleration: 40, handling: 1.05, driftControl: 1.06, length: 4.175,
    modelPath: 'assets/models/toyota-2000gt.glb', engineSound: 'i6',
  },
  {
    id: 'toyota-celica-supra', name: 'Celica Supra (MA61L)', short: 'CELICA XX', brand: 'Toyota', subtitle: '5M-GE 2.8 · MA61L',
    powerPs: 175, color: '#992b31', gears: 5, maxSpeed: 296, redline: 6600, shiftRpm: 6000,
    shiftSpeeds: [72, 119, 170, 222], acceleration: 41, handling: 1.01, driftControl: 1.07, length: 4.66,
    modelPath: 'assets/models/toyota-celica-supra.glb', engineSound: 'i6',
  },
  {
    id: 'toyota-mr2', name: 'MR2 GT-S (SW20)', short: 'MR2 GT-S', brand: 'Toyota', subtitle: '3S-GTE 2.0 · MID ENGINE',
    powerPs: 245, color: '#247278', gears: 5, maxSpeed: 306, redline: 7200, shiftRpm: 6800,
    shiftSpeeds: [73, 122, 172, 229], acceleration: 44, handling: 1.1, driftControl: 1.04, length: 4.17,
    modelPath: 'assets/models/toyota-mr2.glb', engineSound: 'i4t',
  },
  {
    id: 'toyota-chaser', name: 'Chaser Tourer V (JZX100)', short: 'CHASER', brand: 'Toyota', subtitle: '1JZ-GTE 2.5 · JZX100',
    powerPs: 280, color: '#e5e1d6', gears: 5, maxSpeed: 307, redline: 7000, shiftRpm: 6400,
    shiftSpeeds: [74, 124, 177, 233], acceleration: 44, handling: 0.99, driftControl: 1.13, length: 4.715,
    modelPath: 'assets/models/toyota-chaser.glb', engineSound: 'i6t',
  },
  {
    id: 'toyota-mark-ii', name: 'Mark II Tourer V (JZX100)', short: 'MARK II', brand: 'Toyota', subtitle: '1JZ-GTE 2.5 · JZX100',
    powerPs: 280, color: '#e2d6bc', gears: 5, maxSpeed: 304, redline: 7000, shiftRpm: 6400,
    shiftSpeeds: [73, 122, 174, 230], acceleration: 43, handling: 0.97, driftControl: 1.1, length: 4.76,
    modelPath: 'assets/models/toyota-mark-ii.glb', engineSound: 'i6t',
  },
  {
    id: 'toyota-soarer', name: 'Soarer 2.5GT Twin Turbo', short: 'SOARER', brand: 'Toyota', subtitle: '1JZ-GTE 2.5 · JZZ30',
    powerPs: 280, color: '#8f2530', gears: 5, maxSpeed: 301, redline: 7200, shiftRpm: 6800,
    shiftSpeeds: [77, 126, 179, 235], acceleration: 44, handling: 0.98, driftControl: 1.06, length: 4.86,
    modelPath: 'assets/models/toyota-soarer.glb', engineSound: 'i6t',
  },
  // Rotary Mazdas: light, balanced, a buzzing twin-rotor note.
  {
    id: 'mazda-rx7-fc', name: 'Savanna RX-7 (FC3S)', short: 'RX-7 FC', brand: 'Mazda', subtitle: '13B TWO-ROTOR TURBO · REAR-WHEEL DRIVE',
    powerPs: 185,
    color: '#eceef1', gears: 5, maxSpeed: 296, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [74, 120, 170, 226], acceleration: 42, handling: 1.06, driftControl: 1.12, length: 4.31,
    modelPath: 'assets/models/mazda-rx7-fc.glb', engineSound: 'rotary',
  },
  {
    id: 'mazda-rx7-fd', name: 'RX-7 Type R (FD3S)', short: 'RX-7 FD', brand: 'Mazda', subtitle: '13B-REW TWO-ROTOR TWIN TURBO · REAR-WHEEL DRIVE',
    powerPs: 255,
    color: '#f2c21b', gears: 5, maxSpeed: 306, redline: 8000, shiftRpm: 7700,
    shiftSpeeds: [78, 124, 174, 232], acceleration: 44, handling: 1.08, driftControl: 1.12, length: 4.295,
    modelPath: 'assets/models/mazda-rx7-fd.glb', engineSound: 'rotary',
  },
  {
    id: 'mazda-rx7-veilside', name: 'RX-7 VeilSide Fortune', short: 'FORTUNE', brand: 'Mazda', subtitle: 'TOKYO DRIFT · SINGLE-TURBO ROTARY',
    powerPs: 360, color: '#e86713', gears: 5, maxSpeed: 317, redline: 8000, shiftRpm: 7500,
    shiftSpeeds: [77, 124, 179, 239], acceleration: 46, handling: 1.06, driftControl: 1.15, length: 4.40,
    modelPath: 'assets/models/mazda-rx7-veilside.glb', engineSound: 'rotary', fixedPaint: true,
  },
  // R246: a street-tuned FD (lowered, wide wheels) and the light roadster that revived the genre.
  {
    id: 'mazda-rx7-street', name: 'RX-7 Street (FD3S)', short: 'RX-7 STREET', brand: 'Mazda', subtitle: '13B-REW TWO-ROTOR TWIN TURBO · LOWERED STREET BUILD',
    powerPs: 265,
    color: '#17191d', gears: 5, maxSpeed: 310, redline: 8200, shiftRpm: 7900,
    shiftSpeeds: [80, 127, 178, 236], acceleration: 45, handling: 1.1, driftControl: 1.14, length: 4.295,
    modelPath: 'assets/models/mazda-rx7-street.glb', engineSound: 'rotary',
  },
  {
    id: 'mazda-mx5-na', name: 'MX-5 Miata (NA)', short: 'MX-5', brand: 'Mazda', subtitle: 'B6 1.6 DOHC · LIGHTWEIGHT ROADSTER',
    powerPs: 115,
    color: '#c8102e', gears: 5, maxSpeed: 282, redline: 7200, shiftRpm: 7000,
    shiftSpeeds: [70, 112, 160, 214], acceleration: 39, handling: 1.16, driftControl: 1.16, length: 3.97,
    modelPath: 'assets/models/mazda-mx5-na.glb', engineSound: 'i4',
  },
  {
    id: 'nissan-fairlady-240z', name: 'Fairlady Z (S30)', short: '240Z', brand: 'Nissan', subtitle: 'L24 STRAIGHT-SIX · 1970S COUPE',
    powerPs: 153,
    color: '#1d3f8c', gears: 5, maxSpeed: 286, redline: 7000, shiftRpm: 6700,
    shiftSpeeds: [72, 116, 164, 220], acceleration: 39, handling: 1.06, driftControl: 1.12, length: 4.115,
    modelPath: 'assets/models/nissan-fairlady-240z.glb', engineSound: 'i6',
  },
  {
    id: 'nissan-skyline-r32', name: 'Skyline GT-R (R32)', short: 'GT-R R32', brand: 'Nissan', subtitle: 'RB26DETT TWIN TURBO · ATTESA E-TS',
    powerPs: 280,
    color: '#3c3f45', gears: 5, maxSpeed: 308, redline: 8000, shiftRpm: 7700,
    shiftSpeeds: [80, 126, 176, 234], acceleration: 45, handling: 1.03, driftControl: 0.95, length: 4.545,
    modelPath: 'assets/models/nissan-skyline-r32.glb', engineSound: 'i6t',
  },
  {
    id: 'nissan-skyline-r33', name: 'Skyline GT-R (R33)', short: 'GT-R R33', brand: 'Nissan', subtitle: 'RB26DETT TWIN TURBO · ATTESA E-TS',
    powerPs: 280,
    color: '#3d51b8', gears: 5, maxSpeed: 291, redline: 8250, shiftRpm: 7800,
    shiftSpeeds: [66, 110, 159, 216], acceleration: 36, handling: 1.04, driftControl: 1.04, length: 4.675,
    modelPath: 'assets/models/nissan-skyline-r33.glb', engineSound: 'i6t',
  },
  {
    id: 'nissan-skyline-r34', name: 'Skyline GT-R (R34)', short: 'GT-R R34', brand: 'Nissan', subtitle: 'RB26DETT TWIN TURBO · ALL-WHEEL DRIVE',
    powerPs: 280,
    color: '#2456c9', gears: 6, maxSpeed: 312, redline: 8000, shiftRpm: 7700,
    shiftSpeeds: [78, 122, 170, 224, 276], acceleration: 46, handling: 1.04, driftControl: 0.94, length: 4.6,
    modelPath: 'assets/models/nissan-skyline-r34.glb', engineSound: 'i6t',
  },
  {
    id: 'nissan-silvia-s13', name: "Silvia K's (S13)", short: 'SILVIA S13', brand: 'Nissan', subtitle: 'SR20DET TURBO · REAR-WHEEL DRIVE',
    powerPs: 205,
    color: '#d7dbe0', gears: 5, maxSpeed: 298, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [74, 120, 170, 228], acceleration: 42, handling: 1.08, driftControl: 1.14, length: 4.47,
    modelPath: 'assets/models/nissan-silvia-s13.glb', engineSound: 'i4t',
  },
  {
    id: 'nissan-silvia-s14', name: "Silvia K's (S14)", short: 'SILVIA S14', brand: 'Nissan', subtitle: 'SR20DET TURBO · REAR-WHEEL DRIVE',
    powerPs: 220,
    color: '#e9eaec', gears: 5, maxSpeed: 300, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [76, 122, 172, 230], acceleration: 43, handling: 1.08, driftControl: 1.14, length: 4.5,
    modelPath: 'assets/models/nissan-silvia-s14.glb', engineSound: 'i4t',
  },
  {
    id: 'nissan-silvia-s15', name: 'Silvia Spec-R Custom (S15)', short: 'SILVIA S15', brand: 'Nissan', subtitle: 'SR20DET · SIX-SPEED · CUSTOM',
    powerPs: 250, color: '#c1c6d0', gears: 6, maxSpeed: 307, redline: 7500, shiftRpm: 7100,
    shiftSpeeds: [71, 114, 158, 204, 255], acceleration: 44, handling: 1.07, driftControl: 1.17, length: 4.445,
    modelPath: 'assets/models/nissan-silvia-s15.glb', engineSound: 'i4t',
  },
  {
    id: 'nissan-180sx', name: '180SX Type X', short: '180SX', brand: 'Nissan', subtitle: 'SR20DET TURBO · POP-UP HEADLIGHTS',
    powerPs: 205,
    color: '#c9ccd1', gears: 5, maxSpeed: 296, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [74, 120, 170, 226], acceleration: 42, handling: 1.08, driftControl: 1.16, length: 4.54,
    modelPath: 'assets/models/nissan-180sx.glb', engineSound: 'i4t',
  },
  {
    id: 'nissan-sileighty', name: 'Sileighty', short: 'SILEIGHTY', brand: 'Nissan', subtitle: 'S13 FRONT ON 180SX · SR20DET TURBO',
    powerPs: 205,
    color: '#b3121b', gears: 5, maxSpeed: 298, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [74, 120, 170, 228], acceleration: 42, handling: 1.09, driftControl: 1.16, length: 4.52,
    modelPath: 'assets/models/nissan-sileighty.glb', engineSound: 'i4t',
  },
  {
    id: 'nissan-300zx', name: 'Fairlady Z 300ZX (Z32)', short: '300ZX', brand: 'Nissan', subtitle: 'VG30DETT V6 TWIN TURBO · 280 PS',
    powerPs: 280,
    color: '#c41a1a', gears: 5, maxSpeed: 310, redline: 7000, shiftRpm: 6800,
    shiftSpeeds: [80, 128, 180, 238], acceleration: 45, handling: 1.0, driftControl: 1.02, length: 4.31,
    modelPath: 'assets/models/nissan-300zx.glb', engineSound: 'i6t',
  },
  {
    id: 'honda-civic-ek9', name: 'Civic Type R (EK9)', short: 'CIVIC EK9', brand: 'Honda', subtitle: 'B16B VTEC · FRONT-WHEEL DRIVE',
    powerPs: 185,
    color: '#e8e5db', gears: 5, maxSpeed: 249, redline: 9000, shiftRpm: 8500,
    shiftSpeeds: [58, 95, 139, 185], acceleration: 29, handling: 1.11, driftControl: 1.06, length: 4.18,
    modelPath: 'assets/models/honda-civic-ek9.glb', engineSound: 'i4',
  },
  {
    id: 'honda-nsx-na2', name: 'NSX 3.2 (NA2)', short: 'NSX NA2', brand: 'Honda', subtitle: 'C32B V6 VTEC · SIX-SPEED MANUAL',
    powerPs: 280,
    color: '#e1ad39', gears: 6, maxSpeed: 296, redline: 8200, shiftRpm: 7800,
    shiftSpeeds: [67, 108, 150, 193, 242], acceleration: 38, handling: 1.09, driftControl: 1.09, length: 4.43,
    modelPath: 'assets/models/honda-nsx-na2.glb', engineSound: 'v6',
  },
  {
    id: 'honda-nsx', name: 'NSX (NA1)', short: 'NSX', brand: 'Honda', subtitle: 'C30A V6 VTEC · MID-ENGINE · ALUMINUM',
    powerPs: 280,
    color: '#f1f1ee', gears: 5, maxSpeed: 310, redline: 8000, shiftRpm: 7800,
    shiftSpeeds: [80, 128, 180, 238], acceleration: 45, handling: 1.08, driftControl: 1.04, length: 4.405,
    modelPath: 'assets/models/honda-nsx.glb', engineSound: 'v6',
  },
  {
    id: 'honda-s2000', name: 'S2000 (AP1)', short: 'S2000', brand: 'Honda', subtitle: 'F20C · 9,000 RPM · REAR-WHEEL DRIVE',
    powerPs: 250, color: '#c42729', gears: 6, maxSpeed: 304, redline: 9000, shiftRpm: 8600,
    shiftSpeeds: [70, 113, 158, 202, 249], acceleration: 44, handling: 1.13, driftControl: 1.10, length: 4.135,
    modelPath: 'assets/models/honda-s2000.glb', engineSound: 'i4',
  },
  {
    id: 'honda-integra-sj', name: 'Integra SJ VXi', short: 'INTEGRA SJ', brand: 'Honda', subtitle: 'D15B VTEC · FRONT-WHEEL DRIVE',
    powerPs: 130, color: '#a7ced2', gears: 5, maxSpeed: 286, redline: 7400, shiftRpm: 7000,
    shiftSpeeds: [68, 110, 158, 217], acceleration: 39, handling: 1.11, driftControl: .92, length: 4.45,
    modelPath: 'assets/models/honda-integra-sj.glb', engineSound: 'i4',
  },
  // A rear-engined 911 in an original green, red and white race livery (baked into its texture, so fixed paint).
  {
    id: 'porsche-911', name: '911 Carrera RS', short: '911 RS', brand: 'Porsche', subtitle: 'FLAT-SIX 2.7 · REAR ENGINE',
    powerPs: 210,
    color: '#f3f2ec', gears: 5, maxSpeed: 300, redline: 7400, shiftRpm: 7100,
    shiftSpeeds: [76, 122, 172, 232], acceleration: 42, handling: 1.06, driftControl: 1.12, length: 4.15,
    modelPath: 'assets/models/porsche-911.glb', engineSound: '458', fixedPaint: true,
  },
  {
    id: 'porsche-930', name: '911 Turbo (930)', short: '930 TURBO', brand: 'Porsche', subtitle: 'FLAT-SIX 3.0 TURBO · FOUR-SPEED',
    powerPs: 260,
    color: '#1e1e21', gears: 4, maxSpeed: 296, redline: 7000, shiftRpm: 6800,
    shiftSpeeds: [86, 142, 204], acceleration: 43, handling: 0.98, driftControl: 1.1, length: 4.29,
    modelPath: 'assets/models/porsche-930.glb', engineSound: 'i6t',
  },
  // The late-night yellow cab: a big soft American V8 sedan that slides everywhere (an original fictional fleet).
  {
    id: 'miami-cab', name: 'Cab 2001', short: 'CAB 2001', brand: 'Miami Cab', subtitle: 'V8 4.6 · AMERICAN SEDAN · TAXI',
    powerPs: 224,
    color: '#ffc21a', gears: 4, maxSpeed: 290, redline: 5600, shiftRpm: 5300,
    shiftSpeeds: [92, 158, 224], acceleration: 40, handling: 0.96, driftControl: 1.2, length: 5.39,
    modelPath: 'assets/models/miami-cab.glb', engineSound: 'v8us', fixedPaint: true,
  },
  // Police: big American patrol cars and interceptors in generic liveries (no real agency), each one its own
  // category in the garage. Fixed paint: the livery is the texture.
  {
    id: 'police-fairheaven', name: "Fairheaven LT '80", short: 'FAIRHEAVEN', brand: 'Police', subtitle: 'V8 5.7 · PATROL SEDAN',
    powerPs: 170,
    color: '#f2f2ee', gears: 4, maxSpeed: 290, redline: 5500, shiftRpm: 5200,
    shiftSpeeds: [90, 156, 222], acceleration: 40, handling: 0.95, driftControl: 1.18, length: 5.35,
    modelPath: 'assets/models/police-fairheaven.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-negotiator', name: "Negotiator '80", short: 'NEGOTIATOR', brand: 'Police', subtitle: 'V8 5.9 · HIGHWAY PATROL',
    powerPs: 195,
    color: '#e9e9e4', gears: 4, maxSpeed: 292, redline: 5400, shiftRpm: 5100,
    shiftSpeeds: [92, 158, 224], acceleration: 40, handling: 0.95, driftControl: 1.17, length: 5.2,
    modelPath: 'assets/models/police-negotiator.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-phoenix', name: "Phoenix 455 '71", short: 'PHOENIX', brand: 'Police', subtitle: 'V8 7.5 · PURSUIT MUSCLE CAR',
    powerPs: 340,
    color: '#1b1d22', gears: 4, maxSpeed: 300, redline: 5800, shiftRpm: 5500,
    shiftSpeeds: [96, 160, 228], acceleration: 43, handling: 0.96, driftControl: 1.14, length: 5.1,
    modelPath: 'assets/models/police-phoenix.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-crownvic', name: "Crown Victoria '98", short: 'CROWN VIC', brand: 'Police', subtitle: 'V8 4.6 · PATROL CAR',
    powerPs: 215,
    color: '#111318', gears: 4, maxSpeed: 294, redline: 5800, shiftRpm: 5500,
    shiftSpeeds: [92, 158, 224], acceleration: 41, handling: 0.96, driftControl: 1.16, length: 5.39,
    modelPath: 'assets/models/police-crownvic.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-thunderbolt', name: "Thunderbolt '96", short: 'THUNDERBOLT', brand: 'Police', subtitle: 'V8 5.7 · INTERCEPTOR',
    powerPs: 285,
    color: '#f2f2f2', gears: 4, maxSpeed: 298, redline: 5800, shiftRpm: 5500,
    shiftSpeeds: [94, 160, 226], acceleration: 42, handling: 0.98, driftControl: 1.12, length: 5.15,
    modelPath: 'assets/models/police-thunderbolt.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-urban10', name: "Urban '10 Enforcer", short: 'ENFORCER', brand: 'Police', subtitle: 'V8 5.7 · MODERN PURSUIT',
    powerPs: 370,
    color: '#f2f2f2', gears: 5, maxSpeed: 302, redline: 6200, shiftRpm: 5900,
    shiftSpeeds: [82, 130, 184, 244], acceleration: 44, handling: 1.0, driftControl: 1.06, length: 4.8,
    modelPath: 'assets/models/police-urban10.glb', engineSound: 'v8us', fixedPaint: true,
  },
  {
    id: 'police-saba', name: "Saba V12 '95", short: 'SABA V12', brand: 'Police', subtitle: 'V12 5.4 · HIGHWAY INTERCEPTOR',
    powerPs: 375,
    color: '#141414', gears: 6, maxSpeed: 305, redline: 6500, shiftRpm: 6200,
    shiftSpeeds: [76, 122, 170, 222, 270], acceleration: 44, handling: 1.0, driftControl: 1.04, length: 4.6,
    modelPath: 'assets/models/police-saba.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'ferrari-f50', name: 'F50', short: 'F50', brand: 'Ferrari', subtitle: 'NATURALLY ASPIRATED V12',
    powerPs: 520,
    color: '#e1352a', gears: 6, maxSpeed: 325, redline: 8700, shiftRpm: 8450,
    shiftSpeeds: [83, 126, 174, 222, 279], acceleration: 46, handling: 1.02, driftControl: 0.96, length: 4.48,
    modelPath: 'assets/models/ferrari-f50.glb', engineSound: 'aventador',
  },
  {
    id: 'ferrari-250gto', name: '250 GTO', short: '250 GTO', brand: 'Ferrari', subtitle: 'COLOMBO V12 · REAR-WHEEL DRIVE',
    powerPs: 300,
    color: '#d83225', gears: 5, maxSpeed: 278, redline: 8000, shiftRpm: 7550,
    shiftSpeeds: [63, 104, 153, 208], acceleration: 33, handling: 1.02, driftControl: 1.04, length: 4.325,
    modelPath: 'assets/models/ferrari-250gto.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'ferrari-enzo', name: 'Enzo', short: 'ENZO', brand: 'Ferrari', subtitle: 'NATURALLY ASPIRATED V12 · F1 GEARBOX',
    powerPs: 660,
    color: '#d83026', gears: 6, maxSpeed: 350, redline: 8200, shiftRpm: 7900,
    shiftSpeeds: [84, 128, 178, 230, 286], acceleration: 49, handling: 1.03, driftControl: 0.96, length: 4.702,
    modelPath: 'assets/models/ferrari-enzo.glb', engineSound: 'aventador',
  },
  {
    id: 'ferrari-laferrari', name: 'LaFerrari', short: 'LAFERRARI', brand: 'Ferrari', subtitle: '6.3 V12 HY-KERS · 963 PS',
    powerPs: 963,
    color: '#df251e', gears: 7, maxSpeed: 355, redline: 9250, shiftRpm: 9000,
    shiftSpeeds: [81, 120, 161, 205, 252, 305], acceleration: 54, handling: 1.04, driftControl: .96, length: 4.702,
    modelPath: 'assets/models/ferrari-laferrari.glb', engineSound: 'aventador',
  },
  {
    id: 'mclaren-artura', name: 'Artura', short: 'ARTURA', brand: 'McLaren', subtitle: 'HYBRID TWIN-TURBO V6',
    powerPs: 700,
    color: '#ff8c2a', gears: 8, maxSpeed: 330, redline: 8400, shiftRpm: 8050,
    shiftSpeeds: [65, 102, 139, 178, 217, 254, 292], acceleration: 50, handling: 1.1, driftControl: 1.02, length: 4.539,
    modelPath: 'assets/models/mclaren-artura.glb', engineSound: 'i6t',
  },
  {
    id: 'mclaren-gt', name: 'GT', short: 'GT', brand: 'McLaren', subtitle: 'TWIN-TURBO V8 GRAND TOURER',
    powerPs: 620,
    color: '#278ca5', gears: 7, maxSpeed: 326, redline: 8300, shiftRpm: 7900,
    shiftSpeeds: [75, 111, 151, 193, 239, 289], acceleration: 47, handling: 1.07, driftControl: 0.99, length: 4.683,
    modelPath: 'assets/models/mclaren-gt.glb', engineSound: 'f40',
  },
  {
    id: 'bmw-m2', name: 'M2 G87', short: 'M2 G87', brand: 'BMW', subtitle: 'TWIN-TURBO STRAIGHT-SIX COUPE',
    powerPs: 460,
    color: '#4c8655', gears: 6, maxSpeed: 295, redline: 7350, shiftRpm: 7000,
    shiftSpeeds: [68, 111, 155, 201, 249], acceleration: 40, handling: 1.07, driftControl: 1.16, length: 4.58,
    modelPath: 'assets/models/bmw-m2.glb', engineSound: 'i6t',
  },
  {
    id: 'bmw-m4', name: 'M4 Competition', short: 'M4 COMP', brand: 'BMW', subtitle: 'TWIN-TURBO STRAIGHT-SIX COUPE',
    powerPs: 510,
    color: '#dbbd37', gears: 8, maxSpeed: 302, redline: 7350, shiftRpm: 7000,
    shiftSpeeds: [56, 91, 126, 162, 200, 241, 272], acceleration: 43, handling: 1.09, driftControl: 1.14, length: 4.794,
    modelPath: 'assets/models/bmw-m4.glb', engineSound: 'i6t',
  },
  {
    id: 'bmw-m5', name: 'M5 F90', short: 'M5 F90', brand: 'BMW', subtitle: 'TWIN-TURBO V8 SPORTS SEDAN',
    powerPs: 600,
    color: '#315d9f', gears: 8, maxSpeed: 312, redline: 7200, shiftRpm: 6800,
    shiftSpeeds: [57, 93, 129, 166, 207, 251, 283], acceleration: 46, handling: 1.01, driftControl: 1.04, length: 4.966,
    modelPath: 'assets/models/bmw-m5.glb', engineSound: 'v8us',
  },
  {
    id: 'bmw-m3-e46', name: 'M3 Coupé (E46)', short: 'M3 E46', brand: 'BMW', subtitle: 'S54 3.2 · SIX-SPEED MANUAL',
    powerPs: 343, color: '#a3acbd', gears: 6, maxSpeed: 293, redline: 8000, shiftRpm: 7900,
    shiftSpeeds: [66, 116, 169, 216, 258], acceleration: 42, handling: 1.06, driftControl: 1.14, length: 4.492,
    modelPath: 'assets/models/bmw-m3-e46.glb', engineSound: 'i6',
  },
  {
    id: 'mitsubishi-lancer-evo-ix', name: 'Lancer Evolution IX GSR', short: 'EVO IX', brand: 'Mitsubishi', subtitle: 'CT9A · 4G63 MIVEC · AWD',
    powerPs: 280, color: '#b51621', gears: 6, maxSpeed: 298, redline: 7600, shiftRpm: 7200,
    shiftSpeeds: [62, 104, 147, 193, 243], acceleration: 45, handling: 1.1, driftControl: 0.99, length: 4.49,
    modelPath: 'assets/models/mitsubishi-lancer-evo-ix.glb', engineSound: 'i4t',
  },
  {
    id: 'dodge-challenger-rt', name: 'Challenger R/T 426', short: 'CHALLENGER', brand: 'Dodge', subtitle: '426 HEMI V8 · FOUR-SPEED MANUAL',
    powerPs: 431, color: '#e76d29', gears: 4, maxSpeed: 284, redline: 6500, shiftRpm: 6000,
    shiftSpeeds: [81, 147, 214], acceleration: 42, handling: 0.96, driftControl: 1.16, length: 4.86,
    modelPath: 'assets/models/dodge-challenger-rt.glb', engineSound: 'v8us',
  },
  {
    id: 'pagani-zonda-revolucion', name: 'Zonda Revolución', short: 'REVOLUCIÓN', brand: 'Pagani', subtitle: 'AMG V12 · SIX-SPEED SEQUENTIAL',
    powerPs: 800, color: '#f4f4f4', gears: 6, maxSpeed: 350, redline: 8000, shiftRpm: 7800,
    shiftSpeeds: [77, 126, 180, 233, 284], acceleration: 53, handling: 1.16, driftControl: 0.94, length: 4.886,
    modelPath: 'assets/models/pagani-zonda-revolucion.glb', engineSound: 'aventador', fixedPaint: true,
  },
  {
    id: 'koenigsegg-agera-rs', name: 'Agera RS', short: 'AGERA RS', brand: 'Koenigsegg', subtitle: '5.0 TWIN-TURBO V8 · SEVEN SPEEDS',
    powerPs: 1176, color: '#d09c34', gears: 7, maxSpeed: 355, redline: 8250, shiftRpm: 7950,
    shiftSpeeds: [85, 130, 176, 220, 263, 308], acceleration: 55, handling: 1.06, driftControl: 0.97, length: 4.293,
    modelPath: 'assets/models/koenigsegg-agera-rs.glb', engineSound: 'f40',
  },
  {
    id: 'honda-s800', name: 'S800 Roadster ’67', short: 'S800', brand: 'Honda', subtitle: '791 CC DOHC · FOUR-SPEED MANUAL',
    powerPs: 70, color: '#ae2425', gears: 4, maxSpeed: 273, redline: 8500, shiftRpm: 8200,
    shiftSpeeds: [71, 140, 209], acceleration: 36, handling: 1.15, driftControl: 1.05, length: 3.335,
    modelPath: 'assets/models/honda-s800.glb', engineSound: 'i4',
  },
  {
    id: 'nissan-240sx', name: '240SX Fastback ’92', short: '240SX', brand: 'Nissan', subtitle: 'S13 · KA24DE · FIVE-SPEED MANUAL',
    powerPs: 157, color: '#9a3033', gears: 5, maxSpeed: 283, redline: 6900, shiftRpm: 6400,
    shiftSpeeds: [68, 120, 172, 229], acceleration: 40, handling: 1.04, driftControl: 1.17, length: 4.52,
    modelPath: 'assets/models/nissan-240sx.glb', engineSound: 'i4',
  },
  {
    id: 'dodge-viper-acr', name: 'Viper GTS ACR ’99', short: 'VIPER ACR', brand: 'Dodge', subtitle: 'SR II · AMERICAN CLUB RACER · V10',
    powerPs: 466, color: '#b7bbbd', gears: 6, maxSpeed: 326, redline: 6000, shiftRpm: 5700,
    shiftSpeeds: [85, 132, 179, 229, 279], acceleration: 49, handling: 1.03, driftControl: 1.02, length: 4.488,
    modelPath: 'assets/models/dodge-viper-acr.glb', engineSound: 'v10',
  },
  {
    id: 'ruf-ctr', name: 'CTR Yellowbird', short: 'CTR', brand: 'RUF', subtitle: '1987 · 3.4 TWIN-TURBO FLAT SIX',
    powerPs: 469, color: '#eeac19', gears: 5, maxSpeed: 333, redline: 7000, shiftRpm: 6600,
    shiftSpeeds: [95, 149, 212, 270], acceleration: 49, handling: 1.00, driftControl: 1.11, length: 4.29,
    modelPath: 'assets/models/ruf-ctr.glb', engineSound: 'flat6',
  },
  {
    id: 'ruf-btr', name: 'BTR Widebody', short: 'BTR', brand: 'RUF', subtitle: '1986 · 3.4 SINGLE-TURBO FLAT SIX',
    powerPs: 380, color: '#174362', gears: 5, maxSpeed: 303, redline: 6800, shiftRpm: 6300,
    shiftSpeeds: [80, 128, 182, 235], acceleration: 44, handling: 0.98, driftControl: 1.07, length: 4.29,
    modelPath: 'assets/models/ruf-btr.glb', engineSound: 'flat6',
  },
  {
    id: 'ruf-scr', name: 'SCR 3.2', short: 'SCR', brand: 'RUF', subtitle: '1978 · 3.2 NATURALLY ASPIRATED FLAT SIX',
    powerPs: 217, color: '#aa2b23', gears: 5, maxSpeed: 255, redline: 6800, shiftRpm: 6200,
    shiftSpeeds: [67, 108, 151, 200], acceleration: 35, handling: 1.06, driftControl: 1.11, length: 4.29,
    modelPath: 'assets/models/ruf-scr.glb', engineSound: 'flat6',
  },
  {
    id: 'nissan-350z', name: 'Fairlady Z (Z33) Custom', short: '350Z', brand: 'Nissan', subtitle: 'VQ35 · SIX-SPEED MANUAL',
    powerPs: 280, color: '#d76825', gears: 6, maxSpeed: 297, redline: 6800, shiftRpm: 6500,
    shiftSpeeds: [67, 111, 159, 209, 257], acceleration: 42, handling: 1.03, driftControl: 1.12, length: 4.315,
    modelPath: 'assets/models/nissan-350z.glb', engineSound: 'v6',
  },
  {
    id: 'nissan-370z', name: 'Fairlady Z (Z34) Custom', short: '370Z', brand: 'Nissan', subtitle: 'VQ37 VVEL · SIX-SPEED MANUAL',
    powerPs: 336, color: '#b7bcc9', gears: 6, maxSpeed: 303, redline: 7500, shiftRpm: 7200,
    shiftSpeeds: [71, 118, 168, 216, 263], acceleration: 43, handling: 1.07, driftControl: 1.11, length: 4.25,
    modelPath: 'assets/models/nissan-370z.glb', engineSound: 'v6',
  },
  {
    id: 'mitsubishi-lancer-evo-x', name: 'Lancer Evolution X Time Attack', short: 'EVO X', brand: 'Mitsubishi', subtitle: 'CZ4A · 4B11T · AWD',
    powerPs: 300, color: '#d24335', gears: 5, maxSpeed: 302, redline: 7500, shiftRpm: 7000,
    shiftSpeeds: [69, 113, 163, 221], acceleration: 45, handling: 1.11, driftControl: 1.02, length: 4.495,
    modelPath: 'assets/models/mitsubishi-lancer-evo-x.glb', engineSound: 'i4t',
  },
  {
    id: 'bmw-m3-e92', name: 'M3 Coupé (E92) Track', short: 'M3 E92', brand: 'BMW', subtitle: 'S65 4.0 V8 · SIX-SPEED MANUAL',
    powerPs: 420, color: '#adccdf', gears: 6, maxSpeed: 309, redline: 8400, shiftRpm: 8000,
    shiftSpeeds: [73, 120, 170, 220, 265], acceleration: 45, handling: 1.08, driftControl: 1.1, length: 4.615,
    modelPath: 'assets/models/bmw-m3-e92.glb', engineSound: 'v8us',
  },
  {
    id: 'mercedes-sls-amg', name: 'SLS AMG Roadster', short: 'SLS AMG', brand: 'Mercedes-Benz', subtitle: 'M159 6.2 V8 · SEVEN-SPEED DCT',
    powerPs: 571, color: '#9f9fa9', gears: 7, maxSpeed: 319, redline: 7500, shiftRpm: 7100,
    shiftSpeeds: [74, 111, 151, 194, 235, 276], acceleration: 46, handling: 1.03, driftControl: 1.03, length: 4.638,
    modelPath: 'assets/models/mercedes-sls-amg.glb', engineSound: 'v8us',
  },
];

const TAXI_CONVERSIONS: readonly (Pick<CarConfig, 'id' | 'name' | 'short' | 'subtitle' | 'color'> &
  { base: string })[] = [
  { base: 'mclaren-f1lm', id: 'taxi-v12-express', name: 'V12 Express', short: 'V12 EXPRESS', subtitle: 'HYPERCAR CAB · MID-ENGINE V12', color: '#ffc42e' },
  { base: 'honda-nsx', id: 'taxi-pearl', name: 'Pearl Executive', short: 'PEARL', subtitle: 'YELLOW CAB · MID-ENGINE VTEC', color: '#ffd453' },
  { base: 'nissan-fairlady-240z', id: 'taxi-fairlady', name: 'Fairlady Z', short: 'FAIRLADY Z', subtitle: 'S30 CAB · STRAIGHT-SIX', color: '#f6bc25' },
  { base: 'toyota-ae86', id: 'taxi-redline', name: 'Redline 86', short: 'REDLINE 86', subtitle: 'YELLOW COMPACT CAB · TWIN CAM', color: '#ffe147' },
  { base: 'f40', id: 'taxi-f40', name: 'F40', short: 'F40', subtitle: 'FERRARI CAB · TWIN-TURBO V8', color: '#ffd02e' },
  { base: 'ferrari-f50', id: 'taxi-f50', name: 'F50', short: 'F50', subtitle: 'FERRARI CAB · NATURALLY ASPIRATED V12', color: '#ffc92d' },
  { base: 'bmw-m5', id: 'taxi-bmw-m5', name: 'M5', short: 'M5', subtitle: 'BMW CAB · TWIN-TURBO V8', color: '#ffe15a' },
];

for (const { base, ...conversion } of TAXI_CONVERSIONS) {
  const donor = CARS.find(car => car.id === base)!;
  CARS.push({
    ...donor, ...conversion, brand: 'Miami Cab',
    engineSound: donor.engineSound ?? donor.id, fixedPaint: true, taxiBase: donor.id,
  });
}

installCars(CARS);

export const byPower = (a: CarConfig, b: CarConfig): number => a.powerPs - b.powerPs;
export const TAXIS = CARS.filter(car => car.id === 'miami-cab' || content.cars[car.id]?.base === 'miami-cab' || car.taxiBase !== undefined).sort(byPower);
const TAXI_SAVE_ALIASES: Readonly<Record<string, string>> = {
  'taxi-boulevard': 'taxi-fairlady', 'taxi-fastback': 'taxi-fairlady', 'taxi-diablo': 'taxi-f40',
};
export function carForMode(id: string, taxi: boolean): CarConfig {
  const fleet = taxi ? TAXIS : CARS;
  const selection = TAXI_SAVE_ALIASES[id] ?? id;
  return fleet.find(car => car.id === selection) ?? (taxi ? CARS.find(car => car.id === 'miami-cab')! : fleet[0]);
}

/** "Brand Name" for titles, without repeating a word the two share ("Miami Cab" + "Cab 2001" → "Miami Cab 2001"). */
export function carTitle(car: { brand: string; name: string }): string {
  const last = car.brand.split(' ').pop()!.toLowerCase();
  const [first, ...rest] = car.name.split(' ');
  return first.toLowerCase() === last && rest.length ? `${car.brand} ${rest.join(' ')}` : `${car.brand} ${car.name}`;
}

/** Engine sound profile of a car (cars share the recordings of the closest engine layout). */
export function engineSoundOf(carId: string): string {
  return CARS.find(car => car.id === carId)?.engineSound ?? carId;
}


export interface GameInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  /** Two-wheel driving: modifier held, and the deliberate direction now (−1, 0, +1; 0 for none or both). */
  lean?: boolean;
  leanDirection?: number;
  /** Allow the physics recovery routine when an AI driver cannot make forward progress. */
  recoverIfStalled?: boolean;
}

export interface RoadState { curvature: number; halfWidth: number }

/**
 * OutRun 2 style drift techniques. `brake`: tap the brake while steering (instant with the throttle held,
 * otherwise on throttle within the window). `downshift`: shift down, steer and throttle. `flick`: shift down and
 * straight back up while steering. `button`: optional one-key shortcut. `transfer`: a new trigger toward the
 * other side during a drift flips it and keeps the combo.
 */
export type DriftEntryKind = 'brake' | 'downshift' | 'flick' | 'button' | 'transfer';
export const DRIFT_MIN_SPEED = 75;
export const BRAKE_TAP_MAX = 0.2;
export const BRAKE_ENTRY_WINDOW = 0.65;
export const DOWNSHIFT_ENTRY_WINDOW = 0.75;
export const SHIFT_FLICK_WINDOW = 0.45;
/** Yaw kick multiplier per technique (consumed by the drift director). */
export const DRIFT_KICK: Record<DriftEntryKind, number> = { brake: 1, downshift: 1, button: 1, flick: 1.15, transfer: 1.25 };
const BASE_ENTRY_SLIP = 0.28;

export interface GameEvent {
  type: 'drift-start' | 'drift-bank' | 'collision' | 'challenge-complete' | 'challenge-new'
    | 'checkpoint' | 'shift' | 'near-miss' | 'air-scrape' | 'finish' | 'timeout' | 'drift-transfer' | 'respawn'
    /** Two-wheel driving: lean start, back on four wheels, knocked down. `value` is the side (+1 right). */
    | TwoWheelEvent
    /**
     * R338: a hit traffic car (`other`) landing, bouncing off a rail, grinding on its roof or a side, or a wreck
     * sliding into it; `value` is its distance from the player along the course (m, sound and effects).
     */
    | 'wreck-land' | 'wreck-rail' | 'wreck-scrape' | 'wreck-hit';
  message?: string;
  value?: number;
  /** Collisions: what was hit and how hard (0..1.6), for sound and effects. `car`: the other duel car (OUTRUN). */
  kind?: 'traffic' | 'wall' | 'car';
  severity?: number;
  /** Collisions: the player's speed (km/h) at the moment of the hit, before the crash took it away (R199). */
  speed?: number;
  /** Index of the traffic car involved in an impact or air scrape. */
  other?: number;
  /** R357: a wall collision with a wagon standing on the road (the HUD says so). */
  obstacle?: boolean;
  /** Car-to-car contact (OUTRUN): this car's share of the blame (0..1). */
  blame?: number;
  /**
   * R338: collisions: where the car was hit, as the unit direction from its centre toward the contact in its own
   * frame (`right` +1 the right side, `forward` +1 the nose). Air scrapes use it for the side of the pass.
   */
  contact?: { right: number; forward: number };
}

export interface Challenge {
  id: string;
  kind: ChallengeKind;
  title: string;
  description: string;
  progress: number;
  target: number;
  unit: string;
  complete: boolean;
  baseline: number;
  completionTime: number;
  /** Threshold of parameterised missions (angle in degrees, speed in km/h). */
  param?: number;
}

export interface GameState {
  car: CarConfig;
  transmission: Transmission;
  /** Free run: no traffic on the road, so no traffic missions. */
  noTraffic: boolean;
  /** A straight acceleration run (the Neon Highway): speed missions only, no drift missions. */
  straight: boolean;
  /** Wrong way: every car comes at the player, so there is nothing to overtake. */
  wrongWay: boolean;
  status: GameStatus;
  distance: number;
  speed: number;
  lateral: number;
  slip: number;
  gear: number;
  rpm: number;
  timeLeft: number;
  elapsed: number;
  stageIndex: number;
  score: number;
  comboScore: number;
  multiplier: number;
  drifting: boolean;
  driftTime: number;
  driftDistance: number;
  totalDriftDistance: number;
  bestDrift: number;
  challenge: Challenge;
  challengesCompleted: number;
  collisions: number;
  nearMisses: number;
  collisionCooldown: number;
  shiftFeedback: string;
  shiftFeedbackTime: number;
  /** Internal integrator/mission state; read-only to the presentation layer. */
  lateralVelocity: number;
  steering: number;
  driftGrace: number;
  driftEntryWindow: number;
  brakeWasDown: boolean;
  handbrakeWasDown: boolean;
  shiftCooldown: number;
  shiftCut: number;
  shiftBoost: number;
  /**
   * Launch from the start lights (R180): engine share and how long it lasts (s), the revs held at the line that
   * drop as the clutch bites, the wheelspin smoke 0..1 and the grade of the start.
   */
  launchBoost: number;
  launchScale: number;
  launchRpm: number;
  launchSpin: number;
  launchGrade: LaunchGrade | '';
  /** Perfect start (R193): seconds left of the front lift (the nose rises a little and settles). */
  launchLift: number;
  totalDriftScore: number;
  totalAngleTime: number;
  driftNearMisses: number;
  bestDriftTime: number;
  lastNearMissTime: number;
  rngState: number;
  challengeNumber: number;
  maxMultiplier: number;
  /** Drift technique state. */
  brakeHeldTime: number;
  entryWindowKind: 'brake' | 'downshift';
  flickWindow: number;
  flickFromGear: number;
  flickEntryWindow: number;
  driftDirection: number;
  driftEntryKind: DriftEntryKind | '';
  /** Right-positive body yaw relative to the road heading (render yaw = heading − yawOffset). */
  yawOffset: number;
  /** Physics drift director phase (legacy model stays 'grip'/'drift'). */
  driftPhase: DriftPhase;
  /** Outside the asphalt (shoulder drag applies). */
  offRoad: boolean;
  /** Body touching a rail or a fixed obstacle this step (sparks, scrape sound). */
  scraping: boolean;
  /** Body touching a guard rail this step. */
  railContact: boolean;
  /** Side of the surface against the body, right-positive. */
  scrapeSide?: number;
  /** Active body-to-body contact in the car's frame, for sustained friction effects. */
  carScrape?: { right: number; forward: number };
  /** Whole-fare contacts, including soft touches during crash cooldown. */
  taxiRailContact?: boolean;
  taxiTrafficContact?: boolean;
  /** Counters for missions. */
  driftsBanked: number;
  /** R349: the points of the confirmed drifts only (DRIFT CONFIRMADO, 25 points and more); a drift lost in a crash
   *  never gets here. The result's DRIFT POINTS (the score itself is unchanged). */
  driftPoints: number;
  driftTransfers: number;
  carsPassed: number;
  perfectShifts: number;
  lastCollisionDistance: number;
  /** Where this run starts (0 = the start line; a later stage only for practice and tests). */
  courseStart: number;
  /** Seconds added at each checkpoint (set by the course). */
  checkpointBonus: number;
  /** Two-wheel driving (src/twoWheel.ts): flat on four wheels unless the player leans. */
  twoWheel: TwoWheelState;
  /**
   * Which rules run on this car: `challenge` and `heart` (the clock, checkpoints and finish, plus mode objectives),
   * `battle` (the player in a duel: drift scoring only, the duel session decides the end) or `ai` (the rival:
   * dynamics and drift scoring, which drives its smoke/spark/fire tiers).
   */
  rules: CarRules;
  /** The AI's fixed upshift point, as a share of the car's optimum. */
  aiShiftPoint?: number;
  /** Performance multipliers (rubber band, OUTRUN): top speed, engine and grip. 1 = the car as it is. */
  perf: { top: number; accel: number; grip: number };
  /** Slipstream charge 0..1 (src/slipstream.ts): more top speed and engine while tucked behind a car. */
  draft: number;
}

export type CarRules = 'challenge' | 'heart' | 'battle' | 'ai';

export function hasRaceClock(rules: CarRules): boolean {
  return rules === 'challenge' || rules === 'heart';
}

/** Slipstream gains at full charge (R208): top speed share and engine share. */
export const DRAFT_GAIN = { top: 0.06, accel: 0.30 } as const;

/** The car's top speed now: its own, times the performance multiplier, plus the slipstream (R206, R208). */
export function topSpeed(state: GameState): number {
  return state.car.maxSpeed * (state.perf?.top ?? 1) * (1 + DRAFT_GAIN.top * (state.draft ?? 0));
}

export type DriftPhase = 'grip' | 'entry' | 'drift' | 'recovery';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const finite = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
const approach = (value: number, target: number, speed: number, dt: number) =>
  value + (target - value) * (1 - Math.exp(-speed * dt));

function getRandom(state: GameState): number {
  let seed = state.rngState | 0;
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  state.rngState = seed >>> 0;
  return state.rngState / 4294967296;
}

export function getGearLimit(car: CarConfig, gear: number): number {
  if (gear >= car.gears) return car.maxSpeed;
  return car.shiftSpeeds[Math.max(0, gear - 1)] * car.redline / car.shiftRpm;
}

export function getRpm(state: GameState): number {
  return clamp(state.speed / getGearLimit(state.car, state.gear) * state.car.redline, 1100, state.car.redline);
}

function getChallengeBaseline(state: GameState, kind: ChallengeKind): number {
  switch (kind) {
    case 'distance': return state.totalDriftDistance;
    case 'score': return state.totalDriftScore;
    case 'near-miss': return state.driftNearMisses;
    case 'near-miss-any': return state.nearMisses;
    case 'drift-count': return state.driftsBanked;
    case 'switchback': return state.driftTransfers;
    case 'overtake': return state.carsPassed;
    case 'perfect-shift': return state.perfectShifts;
    case 'clean-run': return state.distance;
    case 'duration': return state.driftTime;
    default: return 0;
  }
}

interface ChallengeSpec { title: string; description: string; target: number; unit: string; param?: number }
const pickFrom = <T,>(state: GameState, list: readonly T[]): T => list[Math.floor(getRandom(state) * list.length) % list.length];
const decimal = (value: number) => value.toFixed(1);
const thousands = (value: number) => Math.round(value).toLocaleString('en-US');

/** Every mission, parameterised by level (stage 0..4 → level 0..3) so targets and thresholds vary from run to run. */
const CHALLENGES: Record<ChallengeKind, (state: GameState, level: number) => ChallengeSpec> = {
  distance: (_s, level) => {
    const target = 180 + level * 70;
    return { title: `${target} M DRIFTING`, description: 'Cover distance in a drift while holding your line.', target, unit: 'm' };
  },
  duration: (_s, level) => {
    const target = 3.5 + level * 0.7;
    return { title: `DRIFT FOR ${decimal(target)} s`, description: 'Hold a single drift under control.', target, unit: 's' };
  },
  score: (_s, level) => {
    const target = 1300 + level * 650;
    return { title: `BANK ${thousands(target)} PTS`, description: 'Exit your drifts cleanly to bank the points.', target, unit: 'pts' };
  },
  angle: (state, level) => {
    const param = pickFrom(state, [25, 30, 35]);
    const target = 2.5 + level * 0.6;
    return { title: `${decimal(target)} s ABOVE ${param}°`, description: `Accumulate time above a ${param}° drift angle.`, target, unit: 's', param };
  },
  'angle-hold': (state, level) => {
    const param = pickFrom(state, [30, 35, 40]);
    const target = 1.6 + level * 0.5;
    return { title: `${param}° FOR ${decimal(target)} s`, description: `Hold over ${param}° in a single drift.`, target, unit: 's', param };
  },
  'near-miss': (_s, level) => {
    const target = 1 + Math.floor(level / 2);
    return { title: `${target}× CLOSE PASSES WHILE DRIFTING`, description: 'Pass close to traffic while drifting.', target, unit: 'times' };
  },
  'near-miss-any': (_s, level) => {
    const target = 3 + level;
    return { title: `${target} CLOSE PASSES`, description: 'Pass close to cars without contact.', target, unit: 'times' };
  },
  'drift-count': (_s, level) => {
    const target = 3 + level;
    return { title: `${target} CLEAN DRIFTS`, description: 'Start, hold, and exit each drift without contact.', target, unit: 'drifts' };
  },
  switchback: (_s, level) => {
    const target = 2 + level;
    return { title: `SWITCH DRIFT DIRECTION ${target}×`, description: 'Switch drift direction with the brake or a quick shift.', target, unit: 'times' };
  },
  'speed-drift': (state, level) => {
    const requested = pickFrom(state, [180, 200, 220]) + level * 10;
    const param = Math.min(requested, Math.floor(state.car.maxSpeed * 0.9 / 5) * 5);
    const target = 2 + level * 0.6;
    return { title: `DRIFT AT ${param} KM/H`, description: `Hold a drift above ${param} km/h for ${decimal(target)} s.`, target, unit: 's', param };
  },
  'single-score': (_s, level) => {
    const target = 1800 + level * 1200;
    return { title: `${thousands(target)} PTS IN ONE DRIFT`, description: 'Score the target in a single drift.', target, unit: 'pts' };
  },
  'top-speed': (state, level) => {
    const target = Math.min(state.car.maxSpeed - 8, 260 + level * 20);
    return { title: `REACH ${target} KM/H`, description: 'Use full throttle on a straight and time your shifts.', target, unit: 'km/h' };
  },
  'clean-run': (_s, level) => {
    const target = 1200 + level * 400;
    return { title: `${thousands(target)} M WITHOUT CONTACT`, description: 'Avoid the guardrails and traffic.', target, unit: 'm' };
  },
  overtake: (_s, level) => {
    const target = 6 + level * 3;
    return { title: `PASS ${target} CARS`, description: 'Get past traffic however you can.', target, unit: 'cars' };
  },
  'perfect-shift': (_s, level) => {
    const target = 3 + level;
    return { title: `${target} PERFECT SHIFTS`, description: 'Shift up when the tachometer flashes.', target, unit: 'shifts' };
  },
};

const FIRST_CHALLENGES: ChallengeKind[] = ['distance', 'duration', 'angle', 'drift-count', 'overtake', 'top-speed'];
/** Missions that need cars on the road. */
const TRAFFIC_CHALLENGES: readonly ChallengeKind[] = ['overtake', 'near-miss', 'near-miss-any'];
/** Missions of a straight acceleration run: speed, shifts and traffic, no drifting. */
export const STRAIGHT_CHALLENGES: readonly ChallengeKind[] = ['top-speed', 'perfect-shift', 'clean-run', 'overtake', 'near-miss-any'];

export function createChallenge(state: GameState, initial = false): Challenge {
  const all = Object.keys(CHALLENGES) as ChallengeKind[];
  const kinds = (state.straight ? STRAIGHT_CHALLENGES : initial ? FIRST_CHALLENGES : all)
    .filter(kind => kind !== 'perfect-shift' || state.transmission === 'manual')
    .filter(kind => !state.noTraffic || !TRAFFIC_CHALLENGES.includes(kind))
    .filter(kind => kind !== 'overtake' || !state.wrongWay);
  const previous = state.challenge?.kind;
  const pool = kinds.filter(kind => kind !== previous);
  const kind = pool[Math.floor(getRandom(state) * pool.length)];
  const spec = CHALLENGES[kind](state, Math.min(state.stageIndex, 3));
  state.challengeNumber += 1;
  return {
    id: `${state.stageIndex}-${state.challengeNumber}-${kind}`,
    kind, ...spec, progress: 0, complete: false,
    baseline: getChallengeBaseline(state, kind), completionTime: 0,
  };
}

/**
 * Every course runs the whole coast (five stages). `startStage` > 0 starts at that stage's checkpoint
 * (practice and tests); `time` is the course's clock (start seconds, checkpoint bonus).
 */
export function createGame(carId: string, transmission: Transmission, seed = Date.now(), startStage = 0, time: CourseTime = DEFAULT_COURSE.time, noTraffic = false, run: { straight?: boolean; wrongWay?: boolean; rules?: CarRules; car?: CarConfig } = {}): GameState {
  const car = run.car ?? CARS.find(candidate => candidate.id === carId) ?? CARS[0];
  const state: GameState = {
    car, transmission, noTraffic, straight: !!run.straight, wrongWay: !!run.wrongWay, status: 'running', distance: 0, speed: 0, lateral: 0, slip: 0,
    gear: 1, rpm: 1100, timeLeft: time.start, elapsed: 0, stageIndex: 0, score: 0,
    comboScore: 0, multiplier: 1, drifting: false, driftTime: 0, driftDistance: 0,
    totalDriftDistance: 0, bestDrift: 0, challenge: undefined as unknown as Challenge,
    challengesCompleted: 0, collisions: 0, nearMisses: 0, collisionCooldown: 0,
    shiftFeedback: '', shiftFeedbackTime: 0, lateralVelocity: 0, steering: 0,
    driftGrace: 0, driftEntryWindow: 0, brakeWasDown: false, handbrakeWasDown: false,
    shiftCooldown: 0, shiftCut: 0, shiftBoost: 0, launchBoost: 0, launchScale: 1, launchRpm: 0, launchSpin: 0, launchGrade: '', launchLift: 0, totalDriftScore: 0,
    totalAngleTime: 0, driftNearMisses: 0, bestDriftTime: 0, lastNearMissTime: -10,
    rngState: (seed >>> 0) || 0x6d2b79f5, challengeNumber: 0, maxMultiplier: 1,
    brakeHeldTime: 0, entryWindowKind: 'brake', flickWindow: 0, flickFromGear: 0, flickEntryWindow: 0,
    driftDirection: 0, driftEntryKind: '', yawOffset: 0, driftPhase: 'grip', offRoad: false, scraping: false, railContact: false,
    driftsBanked: 0, driftPoints: 0, driftTransfers: 0, carsPassed: 0, perfectShifts: 0, lastCollisionDistance: -1,
    courseStart: 0, checkpointBonus: time.bonus,
    twoWheel: createTwoWheel(),
    rules: run.rules ?? 'challenge', perf: { top: 1, accel: 1, grip: 1 }, draft: 0,
  };
  const stage = Math.max(0, Math.min(STAGES.length - 1, Math.floor(startStage)));
  if (stage > 0) {
    state.stageIndex = stage;
    state.distance = STAGES[stage].start;
    state.lastCollisionDistance = state.distance - 1;
    state.courseStart = state.distance;
  }
  state.challenge = createChallenge(state, true);
  return state;
}

export type ResultRank = 'S' | 'A' | 'B' | 'C' | 'D';

/**
 * Final grade: D when the clock ran out; otherwise score, distance drifted and missions completed (S also
 * needs ≤ 5 collisions). The targets are for the whole coast road (17.5 km) and scale with the distance run, so
 * a shorter circuit or a later start needs proportionally less.
 */
export function getResultRank(state: GameState): ResultRank {
  if (state.status !== 'finished') return 'D';
  const share = Math.max(0.2, (TOTAL_DISTANCE - state.courseStart) / REFERENCE_DISTANCE);
  const meets = (score: number, drift: number, missions: number) =>
    state.score >= score * share && state.totalDriftDistance >= drift * share && state.challengesCompleted >= Math.ceil(missions * share);
  if (meets(30000, 3300, 10) && state.collisions <= 5) return 'S';
  if (meets(15000, 2000, 7)) return 'A';
  if (meets(6000, 850, 3)) return 'B';
  return 'C';
}

function openEntryWindow(state: GameState, kind: 'brake' | 'downshift', seconds: number): void {
  if (seconds >= state.driftEntryWindow) {
    state.driftEntryWindow = seconds;
    state.entryWindowKind = kind;
  }
}

/** Engine braking of a downshift above the lower gear's limit. Deferred during a possible shift flick. */
function applyDownshiftCut(state: GameState): void {
  const limit = getGearLimit(state.car, state.gear);
  if (state.speed <= limit) return;
  state.speed = Math.max(limit, state.speed * 0.87);
  state.shiftFeedback = 'REDUÇÃO ALTA';
  state.shiftFeedbackTime = 1.15;
  state.shiftCut = shiftTiming(state.car).down + 0.14;
  state.rpm = getRpm(state);
}

export function shiftGear(state: GameState, direction: 1 | -1): GameEvent | null {
  if (state.status !== 'running') return null;
  const nextGear = clamp(state.gear + direction, 1, state.car.gears);
  if (nextGear === state.gear) return null;
  // Shift flick: back up toward the gear held before the downshift, inside the window. Ignores the cooldown
  // so a quick Q then E works, and carries no early-shift or over-rev penalty.
  const flick = direction > 0 && state.flickWindow > 0 && nextGear <= state.flickFromGear;
  if (state.shiftCooldown > 0 && !flick) return null;
  const rpm = getRpm(state);
  const ratio = rpm / state.car.shiftRpm;
  const timing = shiftTiming(state.car);
  const cut = direction > 0 ? timing.up : timing.down;
  state.shiftCooldown = flick ? 0.08 : cut + 0.06;
  state.shiftCut = cut;
  state.shiftFeedbackTime = 1.15;
  if (flick) {
    state.shiftFeedback = 'TROCA RÁPIDA';
    state.shiftCut = 0;
    if (nextGear === state.flickFromGear) state.flickWindow = 0;
    if (state.speed > DRIFT_MIN_SPEED) state.flickEntryWindow = 0.16;
  } else if (direction > 0) {
    state.flickWindow = 0;
    if (ratio >= 0.965 && ratio <= 1.035) {
      state.shiftFeedback = 'TROCA PERFEITA';
      state.shiftBoost = 0.65;
      state.perfectShifts += 1;
      if (state.transmission === 'manual') state.score += 75;
    } else if (ratio > 1.035) {
      state.shiftFeedback = 'NO LIMITADOR';
      state.shiftCut = cut + 0.13;
    } else if (ratio >= 0.87) {
      state.shiftFeedback = 'BOA TROCA';
    } else {
      state.shiftFeedback = 'TROCA ANTECIPADA';
      state.shiftCut = cut + 0.23;
    }
  } else {
    state.shiftFeedback = 'FREIO MOTOR';
    if (state.speed > DRIFT_MIN_SPEED) openEntryWindow(state, 'downshift', DOWNSHIFT_ENTRY_WINDOW);
    if (state.transmission === 'manual' && state.speed > DRIFT_MIN_SPEED) {
      if (state.flickWindow <= 0) state.flickFromGear = state.gear;
      state.flickWindow = SHIFT_FLICK_WINDOW;
    }
  }
  state.gear = nextGear;
  if (direction < 0 && state.flickWindow <= 0) applyDownshiftCut(state);
  state.rpm = getRpm(state);
  return { type: 'shift', message: state.shiftFeedback, value: state.gear };
}

function clearDrift(state: GameState): void {
  state.drifting = false;
  state.driftTime = 0;
  state.driftDistance = 0;
  state.comboScore = 0;
  state.multiplier = 1;
  state.driftGrace = 0;
  state.driftDirection = 0;
  state.driftEntryKind = '';
}

function bankDrift(state: GameState): GameEvent | null {
  const points = Math.round(state.comboScore);
  state.bestDrift = Math.max(state.bestDrift, points);
  state.bestDriftTime = Math.max(state.bestDriftTime, state.driftTime);
  state.totalDriftScore += points;
  state.score += points;
  clearDrift(state);
  if (points >= 25) { state.driftsBanked += 1; state.driftPoints += points; }
  return points >= 25 ? { type: 'drift-bank', message: 'DRIFT CONFIRMADO', value: points } : null;
}

/**
 * Register a crash. `severity` scales the speed penalty (1 = the classic full hit); the physics model derives it
 * from the approach speed along the contact normal. Time penalty and combo loss are fixed.
 */
export function collide(state: GameState, kind: 'traffic' | 'wall' | 'car', severity = 1, blame?: number, resolvedSpeed?: number): GameEvent[] {
  if (state.rules === 'heart' && (kind === 'traffic' || kind === 'car')) state.taxiTrafficContact = true;
  if (state.status !== 'running' || state.collisionCooldown > 0) return [];
  const level = clamp(finite(severity, 1), 0, 1.6);
  const impactSpeed = state.speed;
  if (kind === 'car') {
    // Two duel cars rubbing: a smaller speed loss, a short cooldown, and the drift survives a light touch.
    state.collisionCooldown = 0.5;
    state.speed = resolvedSpeed ?? state.speed * Math.max(0.5, 1 - 0.10 * level);
    const lost = level >= 0.9 ? Math.round(state.comboScore) : 0;
    if (level >= 0.9) {
      state.collisions += 1;
      state.lastCollisionDistance = state.distance;
      state.slip *= 0.4;
      state.driftEntryWindow = 0;
      state.flickEntryWindow = 0;
      clearDrift(state);
    }
    return [{ type: 'collision', message: 'CONTATO', value: lost, kind, severity: level, speed: impactSpeed, blame }];
  }
  const lost = Math.round(state.comboScore);
  state.collisions += 1;
  state.lastCollisionDistance = state.distance;
  state.collisionCooldown = kind === 'traffic' ? 1.35 : 1.08;
  if (level >= .62) state.shiftBoost = 0;
  const loss = (kind === 'traffic' ? 0.46 : 0.35) * level;
  state.speed = resolvedSpeed ?? state.speed * Math.max(0.3, 1 - loss);
  const clock = hasRaceClock(state.rules);
  if (clock) state.timeLeft = Math.max(0, state.timeLeft - (kind === 'traffic' ? 2 : 1));
  state.slip *= 0.22;
  state.lateralVelocity *= -0.14;
  state.driftEntryWindow = 0;
  state.flickEntryWindow = 0;
  clearDrift(state);
  const message = kind === 'traffic' ? (clock ? 'COLISÃO · −2s' : 'COLISÃO') : (clock ? 'GUARD RAIL · −1s' : 'GUARD RAIL');
  return [{ type: 'collision', message, value: lost, kind, severity: level, speed: impactSpeed }];
}

export function registerNearMiss(state: GameState): GameEvent[] {
  if (state.status !== 'running' || state.collisionCooldown > 0 || state.speed < 85) return [];
  if (state.elapsed - state.lastNearMissTime < 0.65) return [];
  state.lastNearMissTime = state.elapsed;
  state.nearMisses += 1;
  const points = state.drifting ? 350 * state.multiplier : 100;
  if (state.drifting) {
    state.driftNearMisses += 1;
    state.comboScore += points;
  } else state.score += points;
  return [{ type: 'near-miss', message: state.drifting ? 'DRIFT POR UM FIO' : 'POR UM FIO', value: points }];
}

function updateTimers(state: GameState, dt: number): void {
  state.elapsed += dt;
  if (hasRaceClock(state.rules)) state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.flickWindow > 0 && state.flickWindow <= dt) {
    state.flickWindow = 0;
    applyDownshiftCut(state);
  }
  for (const key of ['collisionCooldown', 'shiftCooldown', 'shiftFeedbackTime', 'shiftCut', 'shiftBoost', 'launchBoost', 'launchLift', 'driftEntryWindow', 'flickWindow', 'flickEntryWindow'] as const) {
    state[key] = Math.max(0, state[key] - dt);
  }
  // Off the line: the held revs fall as the clutch bites, the wheelspin smoke clears.
  state.launchRpm = Math.max(0, state.launchRpm - LAUNCH.clutchDrop * dt);
  state.launchSpin = Math.max(0, state.launchSpin - dt / LAUNCH.spinFade);
  if (state.shiftFeedbackTime === 0) state.shiftFeedback = '';
}

function updateDriftEntry(state: GameState, input: GameInput, dt: number, events: GameEvent[]): void {
  const brakeDown = input.brake > 0.1;
  const throttleOn = input.throttle > 0.12;
  let trigger: DriftEntryKind | null = null;
  if (brakeDown && !state.brakeWasDown) {
    state.brakeHeldTime = 0;
    if (throttleOn) trigger = 'brake'; // OutRun 2: with the throttle pinned the tap itself throws the car
  } else if (brakeDown) {
    state.brakeHeldTime += dt;
  } else if (state.brakeWasDown && state.brakeHeldTime <= BRAKE_TAP_MAX) {
    openEntryWindow(state, 'brake', BRAKE_ENTRY_WINDOW); // a tap, not a braking zone
  }
  if (!trigger && state.driftEntryWindow > 0 && throttleOn) trigger = state.entryWindowKind;
  if (input.handbrake && !state.handbrakeWasDown) trigger = 'button';
  if (state.flickEntryWindow > 0) trigger = 'flick';
  state.brakeWasDown = brakeDown;
  state.handbrakeWasDown = input.handbrake;
  if (!trigger || state.speed <= DRIFT_MIN_SPEED || Math.abs(input.steer) <= 0.2 || state.collisionCooldown > 0) return;
  const side = Math.sign(input.steer);
  if (state.drifting) {
    if (side === state.driftDirection) {
      // Q with the throttle pinned already threw the car; the E that completes the flick upgrades the entry.
      if (trigger === 'flick' && state.driftEntryKind === 'downshift') {
        state.driftEntryKind = 'flick';
        state.slip = side * Math.max(Math.abs(state.slip), BASE_ENTRY_SLIP * DRIFT_KICK.flick);
        state.flickEntryWindow = 0;
      }
      return; // same side: keep holding the drift
    }
    state.driftDirection = side;
    state.driftEntryKind = 'transfer';
    state.slip = side * BASE_ENTRY_SLIP * DRIFT_KICK.transfer;
    state.driftGrace = 0.7;
    state.driftEntryWindow = state.flickEntryWindow = 0;
    state.driftTransfers += 1;
    events.push({ type: 'drift-transfer', message: 'TRANSIÇÃO' });
    return;
  }
  state.drifting = true;
  state.driftDirection = side;
  state.driftEntryKind = trigger;
  state.slip = side * BASE_ENTRY_SLIP * DRIFT_KICK[trigger];
  state.driftGrace = 0.7;
  state.driftEntryWindow = state.flickEntryWindow = 0;
  state.driftTime = 0;
  state.driftDistance = 0;
  state.comboScore = 0;
  events.push({ type: 'drift-start', message: trigger === 'flick' ? 'SHIFT DRIFT' : 'DRIFT' });
}

export interface SpeedOptions {
  /** Extra deceleration (km/h per s) off the asphalt. */
  shoulderLoss: number;
  /** km/h per second added by the road grade (downhill > 0). */
  gradeAccel?: number;
  /** Engine share kept while drifting (legacy 1, physics model 0.8). */
  driftEngineScale?: number;
  /** Two-wheel driving penalties (1 = none): engine and brake shares. */
  accelScale?: number;
  brakeScale?: number;
  /** Eased two-wheel lean (0..1), adding drag and easing down the top speed. */
  lean?: number;
}

/**
 * Two-wheel engine share: fade the torque penalty near top speed, where lean drag and the lowered speed cap apply.
 */
function leanEngineShare(state: GameState, share = 1): number {
  if (share >= 1) return 1;
  const t = clamp((state.speed / state.car.maxSpeed - 0.85) / 0.12, 0, 1);
  return 1 - (1 - share) * (1 - t * t * (3 - 2 * t));
}

/** Engine, gearbox, drag and brakes on `state.speed` (km/h), including the gear limiter. */
export function integrateSpeed(state: GameState, input: GameInput, dt: number, options: SpeedOptions): void {
  const rpmRatio = getRpm(state) / state.car.redline;
  const torque = state.gear === 1 ? Math.max(0.68, rpmRatio / 0.5) : rpmRatio / 0.52;
  const speedDrag = 1.2 + 0.000055 * state.speed * state.speed;
  const highGearLoss = 1 - (state.gear - 1) * 0.028;
  const shiftLoss = state.shiftCut > 0 ? 0.08 : 1;
  const boost = state.shiftBoost > 0 ? 1.14 : 1;
  const launch = state.launchBoost > 0 ? state.launchScale : 1;
  const driftEngine = state.drifting ? options.driftEngineScale ?? 1 : 1;
  // Rubber band and slipstream (R206, R208): engine share and top speed; 1 and 0 for an ordinary car.
  const recovery = clamp((state.collisionCooldown - .58) / .65, 0, 1);
  const perfAccel = (1 + ((state.perf?.accel ?? 1) - 1) * (1 - recovery)) * (1 + DRAFT_GAIN.accel * (state.draft ?? 0) * (1 - recovery));
  const lean = options.lean ?? 0;
  const top = topSpeed(state) * (1 - (1 - TWO_WHEEL.speed) * lean);
  const engine = state.car.acceleration * (1 - state.speed / state.car.maxSpeed * 0.68) * perfAccel
    * clamp(torque, 0.09, 1) * highGearLoss * shiftLoss * boost * launch * driftEngine * leanEngineShare(state, options.accelScale)
    * (1 - .62 * recovery);
  const driftLoss = state.drifting ? (2 + Math.abs(state.slip) * 7) : 0;
  const coastLoss = input.throttle < 0.05 ? 4.2 : 0;
  const deceleration = input.brake * 85 * (options.brakeScale ?? 1) + (input.handbrake ? 33 : 0)
    + speedDrag + driftLoss + coastLoss + options.shoulderLoss + TWO_WHEEL.drag * lean;
  // When a temporary speed ceiling recedes, ease off the excess as the engine loses its pull.
  const ceiling = Math.max(top, state.speed - 18 * dt);
  state.speed = clamp(state.speed + (engine * input.throttle - deceleration + (options.gradeAccel ?? 0)) * dt, 0, ceiling);
  // During a shift flick the over-revved lower gear does not scrub speed (the limiter bounces instead).
  const limitGear = state.flickWindow > 0 ? Math.max(state.gear, state.flickFromGear) : state.gear;
  const limit = limitGear >= state.car.gears ? top : getGearLimit(state.car, limitGear);
  if (limitGear < state.car.gears && state.speed > limit) state.speed = Math.max(limit, state.speed - 130 * dt);
  // Just after the start the engine comes down from the revs held at the line instead of dropping to the wheels'.
  state.rpm = Math.max(getRpm(state), Math.min(state.car.redline, state.launchRpm));
}

/**
 * Start lights (R180), in the spirit of NFS ProStreet's launch: the car waits at the line while the lights go red,
 * yellow, green, and the accelerator already works: the engine revs freely (it never moves). At the green the
 * revs decide the start. Shares of the redline: inside `perfect` a PERFECT start (a strong pull and the boost's
 * nitro), inside `good` a good one, below it the engine bogs, at the limiter (`spin` and up) the tyres spin up in
 * smoke. Times in seconds, rates in rpm per second.
 */
export const LAUNCH = {
  idle: 1100,
  /** Shares of the redline at the green. PERFECT is a narrow slot in the middle of the meter (R193). */
  perfect: [0.63, 0.68] as const,
  good: [0.45, 0.86] as const,
  spin: 0.94,
  /** Free revving: rise and fall at full pedal, and how far the limiter cuts back. */
  riseRate: 9000,
  fallRate: 4600,
  limiterCut: 380,
  /** After the green: the held revs fall this fast, the wheelspin smoke clears in this long. */
  clutchDrop: 7000,
  spinFade: 1.3,
  /** Perfect start (R193): rear tyre smoke 0..1, and the front lift (s, peak nose-up angle in rad). */
  perfectSmoke: 0.65,
  lift: { time: 1.15, angle: 0.072 },
  grades: {
    perfect: { scale: 1.72, time: 1.8, boost: 1.4, label: 'LARGADA PERFEITA!', tone: 'good' },
    good: { scale: 1.22, time: 1.0, boost: 0, label: 'BOA LARGADA', tone: 'good' },
    bog: { scale: 0.62, time: 0.9, boost: 0, label: 'LARGADA LENTA', tone: 'bad' },
    spin: { scale: 0.55, time: 1.1, boost: 0, label: 'PATINOU NA LARGADA', tone: 'bad' },
  },
} as const;
export type LaunchGrade = keyof typeof LAUNCH.grades;

/** The start a car gets from these revs at the green. */
export function launchGrade(car: CarConfig, rpm: number): LaunchGrade {
  const share = rpm / car.redline;
  if (share >= LAUNCH.spin) return 'spin';
  if (share >= LAUNCH.perfect[0] && share <= LAUNCH.perfect[1]) return 'perfect';
  if (share >= LAUNCH.good[0] && share <= LAUNCH.good[1]) return 'good';
  return share > LAUNCH.good[1] ? 'spin' : 'bog';
}

/**
 * Nose-up angle (rad) of a perfect start (R193) from the lift time left: rises in under 0.2 s, holds, eases back
 * down by the end with a small dip as the front lands. The renderer pivots the body on the rear axle.
 */
export function launchLiftAngle(left: number): number {
  if (left <= 0 || left > LAUNCH.lift.time) return 0;
  const step = (x: number, a: number, b: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const elapsed = LAUNCH.lift.time - left;
  const rise = step(elapsed, 0, 0.18);
  const fall = 1 - step(elapsed, 0.42, LAUNCH.lift.time - 0.16);
  const landing = LAUNCH.lift.time - 0.2;
  const land = elapsed > landing ? -0.16 * Math.sin((elapsed - landing) / 0.2 * Math.PI) : 0;
  return LAUNCH.lift.angle * (rise * fall + land);
}

/**
 * Revving at the line: the revs climb toward the pedal's share of the range and fall back when it is released;
 * at the redline the limiter cuts them back (the bounce). The car stays put; the tachometer and the engine sound
 * follow `state.rpm`.
 */
export function revInPlace(state: GameState, throttle: number, dt: number): void {
  const pedal = clamp(throttle, 0, 1);
  const redline = state.car.redline;
  const target = LAUNCH.idle + pedal * (redline * 1.04 - LAUNCH.idle);
  const rpm = state.rpm < target
    ? Math.min(target, state.rpm + LAUNCH.riseRate * (0.35 + 0.65 * pedal) * dt)
    : Math.max(target, state.rpm - LAUNCH.fallRate * dt);
  state.rpm = rpm >= redline ? redline - LAUNCH.limiterCut : Math.max(LAUNCH.idle, rpm);
  state.speed = 0;
}

/** The green: the grade of the start from the revs now, and its pull (or bog) for the first metres. */
export function applyLaunch(state: GameState): LaunchGrade {
  const grade = launchGrade(state.car, state.rpm);
  const effect = LAUNCH.grades[grade];
  state.launchGrade = grade;
  state.launchScale = effect.scale;
  state.launchBoost = effect.time;
  state.launchRpm = state.rpm;
  state.launchSpin = grade === 'spin' ? 1 : grade === 'perfect' ? LAUNCH.perfectSmoke : 0;
  // A perfect start bites through the rear tyres: the nose lifts a little (renderer) while they smoke.
  state.launchLift = grade === 'perfect' ? LAUNCH.lift.time : 0;
  if (effect.boost > 0) state.shiftBoost = Math.max(state.shiftBoost, effect.boost);
  return grade;
}

/** Wheel smoothing shared by both models: quicker with grip, calmer while sliding. */
export function smoothSteering(state: GameState, input: GameInput, dt: number, gripRate = 6.5, driftRate = 4.6): void {
  state.steering = approach(state.steering, input.steer, state.drifting ? driftRate : gripRate, dt);
}

function updateSteering(state: GameState, input: GameInput, road: RoadState, dt: number): void {
  const speedMps = state.speed / 3.6;
  smoothSteering(state, input, dt);
  if (state.drifting) {
    const absSteer = Math.abs(state.steering);
    const targetSlip = absSteer > 0.08 ? Math.sign(state.steering) * (0.22 + 0.58 * absSteer) : 0;
    const control = state.car.driftControl * (input.throttle > 0.15 ? 1.9 : 3.4);
    state.slip = approach(state.slip, targetSlip, control, dt);
  } else {
    state.slip = approach(state.slip, state.steering * Math.min(0.085, speedMps * 0.003), 5, dt);
  }
  const centrifugal = road.curvature * speedMps * speedMps * (state.drifting ? 0.20 : 0.25);
  const steeringPower = state.drifting ? 0.072 : 0.105;
  const driftSideways = state.drifting ? state.slip * speedMps * 0.034 : 0;
  const desiredLateralSpeed = state.steering * speedMps * steeringPower * state.car.handling
    + driftSideways - centrifugal;
  state.lateralVelocity = approach(state.lateralVelocity, desiredLateralSpeed, state.drifting ? 3.4 : 5.5, dt);
  state.lateral += state.lateralVelocity * dt;
}

function updateDriftScore(state: GameState, input: GameInput, dt: number, distanceStep: number, events: GameEvent[]): void {
  if (!state.drifting) return;
  const angle = Math.abs(state.slip) * 180 / Math.PI;
  const validDrift = state.speed >= 65 && angle >= 11 && input.brake < 0.75;
  if (!validDrift) state.driftGrace -= dt;
  else state.driftGrace = 0.55;
  if (state.driftGrace <= 0 || state.speed < 45) {
    const event = bankDrift(state);
    if (event) events.push(event);
    return;
  }
  if (!validDrift) return;
  state.driftTime += dt;
  state.driftDistance += distanceStep;
  state.totalDriftDistance += distanceStep;
  state.bestDriftTime = Math.max(state.bestDriftTime, state.driftTime);
  state.multiplier = Math.min(5, 1 + Math.floor(state.driftTime / 2.5));
  state.maxMultiplier = Math.max(state.maxMultiplier, state.multiplier);
  state.comboScore += (state.speed * 0.78 + angle * 7.5) * state.multiplier * dt;
  if (angle > 28) state.totalAngleTime += dt;
}

function updateChallenge(state: GameState, events: GameEvent[], dt: number): void {
  const challenge = state.challenge;
  if (challenge.complete) {
    if (state.elapsed - challenge.completionTime >= 3.2) {
      state.challenge = createChallenge(state);
      events.push({ type: 'challenge-new', message: state.challenge.title });
    }
    return;
  }
  const angle = Math.abs(state.slip) * 180 / Math.PI;
  const param = challenge.param ?? 0;
  switch (challenge.kind) {
    case 'duration':
      // A mission that begins halfway through a drift counts only its remaining duration.
      challenge.progress = Math.max(challenge.progress, state.driftTime - challenge.baseline);
      if (!state.drifting) challenge.baseline = 0;
      break;
    case 'angle':
      if (state.drifting && angle > param) challenge.progress += dt;
      break;
    case 'angle-hold':
      // `baseline` holds the current unbroken streak above the angle.
      challenge.baseline = state.drifting && angle > param ? challenge.baseline + dt : 0;
      challenge.progress = Math.max(challenge.progress, challenge.baseline);
      break;
    case 'speed-drift':
      if (state.drifting && state.speed >= param) challenge.progress += dt;
      break;
    case 'single-score':
      challenge.progress = Math.max(challenge.progress, state.drifting ? state.comboScore : 0);
      break;
    case 'top-speed':
      challenge.progress = Math.max(challenge.progress, state.speed);
      break;
    case 'clean-run':
      challenge.progress = state.distance - Math.max(challenge.baseline, state.lastCollisionDistance);
      break;
    default:
      challenge.progress = getChallengeBaseline(state, challenge.kind) - challenge.baseline;
  }
  challenge.progress = clamp(challenge.progress, 0, challenge.target);
  if (challenge.progress + 1e-6 < challenge.target) return;
  challenge.complete = true;
  challenge.completionTime = state.elapsed;
  state.challengesCompleted += 1;
  const bonus = 500 + state.stageIndex * 250;
  state.score += bonus;
  state.timeLeft += 4;
  events.push({ type: 'challenge-complete', message: 'DESAFIO COMPLETO · +4s', value: bonus });
}

function updateProgress(state: GameState, events: GameEvent[]): void {
  if (state.distance >= TOTAL_DISTANCE) {
    state.distance = TOTAL_DISTANCE;
    const bank = bankDrift(state);
    if (bank) events.push(bank);
    state.status = 'finished';
    state.score += Math.round(state.timeLeft * 25) + 2000;
    events.push({ type: 'finish', message: 'COSTA CONQUISTADA', value: state.score });
    return;
  }
  const stage = STAGES[state.stageIndex];
  if (state.distance >= stage.end) {
    state.timeLeft += state.checkpointBonus;
    state.stageIndex += 1;
    state.score += 1000;
    if (state.rules === 'challenge') state.challenge = createChallenge(state);
    events.push({ type: 'checkpoint', message: `CHECKPOINT · +${state.checkpointBonus}s`, value: state.stageIndex });
  }
  if (state.timeLeft <= 0) {
    const bank = bankDrift(state);
    if (bank) events.push(bank);
    state.status = 'failed';
    events.push({ type: 'timeout', message: 'TEMPO ESGOTADO', value: state.score });
  }
}

export function sanitizeInput(rawInput: GameInput): GameInput {
  return {
    throttle: clamp(finite(rawInput.throttle), 0, 1), brake: clamp(finite(rawInput.brake), 0, 1),
    steer: clamp(finite(rawInput.steer), -1, 1), handbrake: Boolean(rawInput.handbrake),
    lean: Boolean(rawInput.lean), leanDirection: Math.sign(finite(rawInput.leanDirection ?? 0)),
    recoverIfStalled: rawInput.recoverIfStalled === true,
  };
}

export interface StepStart { input: GameInput; dt: number; events: GameEvent[] }

/** Rules before any motion: timers, drift-technique triggers and transfers. Null when nothing should run. */
export function beginStep(state: GameState, rawInput: GameInput, delta: number): StepStart | null {
  if (state.status !== 'running') return null;
  const dt = clamp(finite(delta), 0, 0.1);
  if (dt <= 0) return null;
  const input = sanitizeInput(rawInput);
  const events: GameEvent[] = [];
  updateTimers(state, dt);
  updateDriftEntry(state, input, dt, events);
  return { input, dt, events };
}

/** Rules after motion: drift scoring, automatic gearbox, challenges, checkpoints and the finish. */
export function endStep(state: GameState, input: GameInput, dt: number, distanceStep: number, events: GameEvent[]): GameEvent[] {
  updateDriftScore(state, input, dt, distanceStep, events);
  // The duel rival's AI drives the pedals and the wheel only: its gearbox always shifts by itself (R212: from a
  // standing start a manual rival would otherwise stay in first).
  if (state.transmission === 'auto' || state.rules === 'ai') {
    // Off the line the gearbox goes by the wheels, not by the revs still held from the start lights.
    const rpm = state.launchRpm > 0 ? getRpm(state) : state.rpm;
    const shiftPoint = state.car.shiftRpm * (state.aiShiftPoint ?? 1);
    const direction = rpm >= shiftPoint ? 1 : rpm < state.car.redline * 0.36 ? -1 : 0;
    if (direction !== 0) {
      const event = shiftGear(state, direction);
      if (event) events.push(event);
    }
  }
  if (state.rules === 'challenge') updateChallenge(state, events, dt);
  if (hasRaceClock(state.rules)) updateProgress(state, events);
  return events;
}

/**
 * Legacy road-space model (distance + lateral offset), kept as the reference and for `?model=legacy`.
 * The game runs a fixed 1/120 s tick for repeatable feel.
 */
export function stepGame(state: GameState, rawInput: GameInput, delta: number, rawRoad: RoadState): GameEvent[] {
  const start = beginStep(state, rawInput, delta);
  if (!start) return [];
  const { input, dt, events } = start;
  const road = { curvature: clamp(finite(rawRoad.curvature), -0.035, 0.035), halfWidth: Math.max(3, finite(rawRoad.halfWidth, 8.5)) };
  integrateSpeed(state, input, dt, { shoulderLoss: Math.abs(state.lateral) > road.halfWidth - 0.75 ? 19 : 0 });
  updateSteering(state, input, road, dt);
  if (Math.abs(state.lateral) > road.halfWidth) {
    state.lateral = Math.sign(state.lateral) * (road.halfWidth - 0.18);
    if (state.rules === 'heart') state.taxiRailContact = true;
    events.push(...collide(state, 'wall'));
  }
  const distanceStep = state.speed / 3.6 * dt * (state.drifting ? 0.985 : 1);
  state.distance += distanceStep;
  state.yawOffset = state.slip;
  state.driftPhase = state.drifting ? 'drift' : 'grip';
  return endStep(state, input, dt, distanceStep, events);
}
