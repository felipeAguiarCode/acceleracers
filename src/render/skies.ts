/**
 * Night skies (R283): every circuit has its own, and it can change from one stage to the next.
 *
 * A sky is a placement (where its moon and its Milky Way stand, how big the moon is, which way the clouds drift)
 * and a look (gradient, horizon glow, light pollution, stars, Milky Way, moon colour and haze, clouds, horizon haze,
 * far lightning). The look of each stage is the circuit's base look with that stage's changes, blended over
 * `STAGE_BLEND` m around each stage boundary so nothing pops. The renderer's sky dome draws it (`createSky`).
 *
 * The moon disc and the Milky Way glow come from the Solar System Scope textures (CC BY 4.0, INOVE, based on NASA
 * data; `assets/sky/`); stars, clouds, haze and lightning are drawn by the shader.
 */
import * as THREE from 'three';
import { content } from '../content/catalog';
import { CIRCUITS, type CircuitId } from '../circuits';

/** Linear RGB, as the sky shader takes it. */
export type Rgb = readonly [number, number, number];

export interface SkyLookSpec {
  /** Gradient: zenith, middle of the sky, horizon. */
  top: Rgb;
  mid: Rgb;
  horizon: Rgb;
  /** Low band over the horizon, stronger on the moon side; height: how fast it falls off upward (higher = lower band). */
  glow: Rgb;
  glowStrength: number;
  glowHeight: number;
  /** Light pollution: a glow all around the horizon (a lit city or town). */
  city: Rgb;
  cityGlow: number;
  /** Star brightness and how many there are (1 = the default field). */
  stars: number;
  starDensity: number;
  /** Milky Way glow strength, its tint, and the texture level below which it is cut (how much of its faint edge shows). */
  milkyWay: number;
  milkyTint: Rgb;
  milkyCut: number;
  /** Moon colour, halo strength, a hazy corona ring (spring haze) and how veiled the disc is (0 crisp … 1 behind haze). */
  moonColor: Rgb;
  moonHalo: number;
  moonCorona: number;
  moonHaze: number;
  /** Clouds: share of the sky covered, opacity, moonlit and shaded colours, the colour lit from below (city), drift speed. */
  cloudCover: number;
  cloudOpacity: number;
  cloudLit: Rgb;
  cloudShade: Rgb;
  cloudUnder: Rgb;
  cloudSpeed: number;
  /** Haze over the horizon (mist, spring haze, smog). */
  haze: number;
  hazeColor: Rgb;
  /** Far lightning in the clouds, flashes per minute (0 none). */
  lightning: number;
}

export interface SkyPlacement {
  /** Degrees; azimuth as the road heading (atan2(x, z)), elevation above the horizon. Size: disc scale (1 default). */
  moon: { azimuth: number; elevation: number; size: number };
  /** Where the galactic centre stands and how steeply the band crosses the sky (0 along the horizon … 90 through the zenith). */
  galaxy: { azimuth: number; elevation: number; tilt: number };
  /** Cloud layer scale (bigger = smaller clouds) and the azimuth the wind blows toward. */
  cloudScale: number;
  wind: number;
}

export interface CircuitSky {
  /** What the sky is meant to feel like (docs and tests). */
  character: string;
  placement: SkyPlacement;
  base: SkyLookSpec;
  /** World azimuth in degrees and brightness of the night aurora, where used. */
  aurora?: { azimuth: number; intensity: number };
  /** Changes per stage, by stage index (missing or empty: the base look). */
  stages: readonly Partial<SkyLookSpec>[];
}

/** Metres over which the look blends across a stage boundary (half before, half after). */
export const STAGE_BLEND = 700;
/** Angular radius of a size-1 moon disc, radians. */
export const MOON_RADIUS = 0.026;

const COAST: CircuitSky = {
  character: 'Noite limpa do Mediterrâneo: lua prateada sobre o mar, brilho magenta no horizonte, Via Láctea suave e nuvens esparsas.',
  placement: { moon: { azimuth: -35, elevation: 11, size: 1 }, galaxy: { azimuth: 40, elevation: 20, tilt: 55 }, cloudScale: 0.32, wind: 20 },
  base: {
    top: [0.003, 0.006, 0.032], mid: [0.024, 0.016, 0.085], horizon: [0.075, 0.03, 0.15],
    glow: [0.46, 0.08, 0.36], glowStrength: 0.9, glowHeight: 11,
    city: [0.5, 0.2, 0.1], cityGlow: 0,
    stars: 1, starDensity: 1,
    milkyWay: 0.32, milkyTint: [0.34, 0.38, 0.66], milkyCut: 0.2,
    moonColor: [0.92, 0.95, 1], moonHalo: 1, moonCorona: 0, moonHaze: 0,
    cloudCover: 0.3, cloudOpacity: 0.75, cloudLit: [0.42, 0.4, 0.62], cloudShade: [0.05, 0.035, 0.11], cloudUnder: [0.1, 0.02, 0.08], cloudSpeed: 0.004,
    haze: 0.15, hazeColor: [0.2, 0.07, 0.22],
    lightning: 0,
  },
  stages: [
    {},
    // Passo del Sole: inland over the pass, darker horizon and more stars.
    { glowStrength: 0.7, stars: 1.2, milkyWay: 0.42, cloudCover: 0.22 },
    // Costa Dorata: a golden cast in the glow and on the clouds.
    { glow: [0.55, 0.2, 0.22], cloudCover: 0.36, cloudLit: [0.5, 0.42, 0.5] },
    // Scogliera del Vento: windy cliffs, more cloud racing past.
    { cloudCover: 0.5, cloudSpeed: 0.011, stars: 0.8, milkyWay: 0.2, top: [0.003, 0.008, 0.04] },
    // Capo Rosso: the town at the cape lights the haze red.
    { glow: [0.55, 0.08, 0.18], city: [0.55, 0.16, 0.06], cityGlow: 0.22, cloudUnder: [0.2, 0.05, 0.04], stars: 0.8 },
  ],
};

const TOUGE: CircuitSky = {
  character: 'Passo de ver a lua (tsukimi): lua cheia grande e dourada, ar de montanha limpo, muitas estrelas e Via Láctea forte.',
  placement: { moon: { azimuth: -55, elevation: 12, size: 1.7 }, galaxy: { azimuth: 20, elevation: 22, tilt: 60 }, cloudScale: 0.3, wind: -60 },
  base: {
    top: [0.002, 0.005, 0.025], mid: [0.012, 0.02, 0.07], horizon: [0.04, 0.045, 0.13],
    glow: [0.2, 0.12, 0.42], glowStrength: 0.7, glowHeight: 13,
    city: [0.6, 0.35, 0.15], cityGlow: 0,
    stars: 1.3, starDensity: 1.4,
    milkyWay: 0.6, milkyTint: [0.36, 0.42, 0.7], milkyCut: 0.15,
    moonColor: [1, 0.86, 0.58], moonHalo: 1.5, moonCorona: 0, moonHaze: 0,
    cloudCover: 0.18, cloudOpacity: 0.6, cloudLit: [0.5, 0.45, 0.42], cloudShade: [0.03, 0.035, 0.08], cloudUnder: [0.02, 0.02, 0.04], cloudSpeed: 0.003,
    haze: 0.1, hazeColor: [0.1, 0.12, 0.25],
    lightning: 0,
  },
  stages: [
    // Tsukimi Summit: the clearest sky of the game.
    { stars: 1.5, starDensity: 1.6, milkyWay: 0.72, cloudCover: 0.1 },
    {},
    // Shirakaba Forest: valley mist on the horizon.
    { haze: 0.4, hazeColor: [0.12, 0.14, 0.26], stars: 1.1, milkyWay: 0.45, cloudCover: 0.26 },
    // Mizuumi Finish: the lake town's faint glow and a wider moon halo.
    { cityGlow: 0.07, moonHalo: 2, glow: [0.24, 0.12, 0.4] },
  ],
};

const SAKURA: CircuitSky = {
  character: 'Noite de primavera enevoada (oborozuki): lua velada com coroa rosada, névoa lilás no horizonte, poucas estrelas.',
  placement: { moon: { azimuth: -20, elevation: 17, size: 1.35 }, galaxy: { azimuth: 70, elevation: 25, tilt: 50 }, cloudScale: 0.28, wind: 40 },
  base: {
    top: [0.006, 0.004, 0.03], mid: [0.04, 0.018, 0.08], horizon: [0.13, 0.05, 0.15],
    glow: [0.55, 0.16, 0.42], glowStrength: 0.8, glowHeight: 9,
    city: [0.65, 0.3, 0.25], cityGlow: 0,
    stars: 0.7, starDensity: 0.8,
    milkyWay: 0.16, milkyTint: [0.5, 0.36, 0.62], milkyCut: 0.22,
    moonColor: [1, 0.9, 0.92], moonHalo: 1.2, moonCorona: 1, moonHaze: 0.45,
    cloudCover: 0.34, cloudOpacity: 0.6, cloudLit: [0.6, 0.38, 0.55], cloudShade: [0.07, 0.03, 0.09], cloudUnder: [0.12, 0.03, 0.08], cloudSpeed: 0.003,
    haze: 0.45, hazeColor: [0.34, 0.12, 0.3],
    lightning: 0,
  },
  stages: [
    // Kasumi Ridge ("haze"): the thickest haze.
    { haze: 0.62, stars: 0.5, milkyWay: 0.08, moonHaze: 0.6 },
    // Tsuzura Switchbacks: up high the haze thins.
    { haze: 0.3, stars: 0.95, milkyWay: 0.28, moonHaze: 0.3, moonCorona: 0.7 },
    // Yozakura Sweep: lanterns warm the haze and the clouds from below.
    { cityGlow: 0.14, cloudUnder: [0.22, 0.07, 0.1] },
    // Hanami Valley: the widest corona.
    { moonCorona: 1.3, haze: 0.48 },
  ],
};

const MIAMI: CircuitSky = {
  character: 'Noite úmida de cidade: céu claro de poluição luminosa rosa e laranja, nuvens baixas acesas por baixo, relâmpagos ao longe.',
  placement: { moon: { azimuth: -45, elevation: 14, size: 0.85 }, galaxy: { azimuth: 60, elevation: 20, tilt: 55 }, cloudScale: 0.4, wind: 100 },
  base: {
    top: [0.008, 0.008, 0.045], mid: [0.04, 0.02, 0.1], horizon: [0.16, 0.05, 0.16],
    glow: [0.7, 0.12, 0.4], glowStrength: 0.9, glowHeight: 8,
    city: [0.6, 0.22, 0.18], cityGlow: 0.45,
    stars: 0.35, starDensity: 0.6,
    milkyWay: 0, milkyTint: [0.5, 0.45, 0.7], milkyCut: 0.3,
    moonColor: [1, 0.95, 0.85], moonHalo: 0.9, moonCorona: 0.2, moonHaze: 0.15,
    cloudCover: 0.44, cloudOpacity: 0.85, cloudLit: [0.3, 0.22, 0.38], cloudShade: [0.06, 0.025, 0.08], cloudUnder: [0.4, 0.08, 0.22], cloudSpeed: 0.005,
    haze: 0.3, hazeColor: [0.4, 0.1, 0.3],
    lightning: 1.2,
  },
  stages: [
    {},
    // MacArthur Causeway: out over the bay.
    { cityGlow: 0.35, stars: 0.5 },
    // Brickell Skyline: downtown, the brightest sky.
    { cityGlow: 0.7, stars: 0.15, cloudUnder: [0.5, 0.12, 0.25], cloudCover: 0.55, lightning: 0.5 },
    // Rickenbacker Bridge: open water, storms over the ocean.
    { cityGlow: 0.28, stars: 0.6, cloudCover: 0.38, lightning: 2.2 },
    // Key Biscayne: the darkest sky of the city, a hint of the Milky Way.
    { cityGlow: 0.18, stars: 0.8, milkyWay: 0.08, lightning: 2, top: [0.004, 0.006, 0.035] },
  ],
};

const HIGHWAY: CircuitSky = {
  character: 'Megacidade sob névoa: teto de nuvens acesas de laranja e magenta pelas luzes, quase sem estrelas, lua velada pela fumaça.',
  placement: { moon: { azimuth: 40, elevation: 15, size: 1.05 }, galaxy: { azimuth: -120, elevation: 30, tilt: 60 }, cloudScale: 0.42, wind: -30 },
  base: {
    top: [0.006, 0.012, 0.04], mid: [0.035, 0.025, 0.08], horizon: [0.18, 0.07, 0.1],
    glow: [0.8, 0.3, 0.12], glowStrength: 0.8, glowHeight: 7,
    city: [0.7, 0.32, 0.12], cityGlow: 0.55,
    stars: 0.22, starDensity: 0.5,
    milkyWay: 0, milkyTint: [0.5, 0.45, 0.7], milkyCut: 0.3,
    moonColor: [1, 0.8, 0.6], moonHalo: 1.1, moonCorona: 0.3, moonHaze: 0.35,
    cloudCover: 0.6, cloudOpacity: 0.85, cloudLit: [0.25, 0.2, 0.3], cloudShade: [0.05, 0.03, 0.06], cloudUnder: [0.45, 0.18, 0.12], cloudSpeed: 0.006,
    haze: 0.4, hazeColor: [0.45, 0.18, 0.12],
    lightning: 0,
  },
  stages: [
    {},
    // Glass Canyon: between the towers, the lowest and brightest ceiling.
    { cityGlow: 0.75, cloudCover: 0.7, cloudUnder: [0.55, 0.2, 0.3] },
    // Harbor Span: the sea breeze opens the sky, a cyan harbour tint.
    { cityGlow: 0.35, cloudCover: 0.38, stars: 0.45, glow: [0.3, 0.4, 0.6], haze: 0.25, hazeColor: [0.15, 0.2, 0.3] },
    // Neon Elevated: magenta neon under the clouds.
    { cloudUnder: [0.5, 0.1, 0.4], glow: [0.75, 0.15, 0.5] },
    // Final Mile: the clouds break up over the last straight.
    { cloudCover: 0.42, stars: 0.35, glow: [0.9, 0.38, 0.12] },
  ],
};

const SHIOSAI: CircuitSky = {
  character: 'Noite de vento do mar sobre as pontes: céu azul fundo e limpo, brilho verde-água no horizonte, lua prateada baixa à frente e nuvens rápidas.',
  placement: { moon: { azimuth: 10, elevation: 10, size: 1.15 }, galaxy: { azimuth: -70, elevation: 24, tilt: 58 }, cloudScale: 0.36, wind: -110 },
  base: {
    top: [0.002, 0.007, 0.03], mid: [0.01, 0.03, 0.08], horizon: [0.03, 0.09, 0.14],
    glow: [0.08, 0.42, 0.42], glowStrength: 0.8, glowHeight: 12,
    city: [0.45, 0.4, 0.22], cityGlow: 0.05,
    stars: 1.1, starDensity: 1.15,
    milkyWay: 0.36, milkyTint: [0.3, 0.44, 0.66], milkyCut: 0.18,
    moonColor: [0.9, 0.96, 1], moonHalo: 1.2, moonCorona: 0, moonHaze: 0.05,
    cloudCover: 0.26, cloudOpacity: 0.7, cloudLit: [0.36, 0.46, 0.56], cloudShade: [0.02, 0.045, 0.08], cloudUnder: [0.05, 0.06, 0.06], cloudSpeed: 0.007,
    haze: 0.18, hazeColor: [0.06, 0.18, 0.22],
    lightning: 0,
  },
  stages: [
    // Shiokaze Viaduct ("sea breeze"): the clearest stretch, the coast lights low under the glow.
    { stars: 1.25, milkyWay: 0.42, cloudCover: 0.18 },
    // Kamome Loops: the wind picks up, clouds race over the loops.
    { cloudCover: 0.44, cloudSpeed: 0.013, stars: 0.9, milkyWay: 0.24, top: [0.003, 0.009, 0.036] },
    // Tsukinami Ohashi ("moon waves"): the moon at its brightest, a wide halo over the water.
    { moonHalo: 1.9, cloudCover: 0.2, glow: [0.12, 0.46, 0.5], glowStrength: 0.95 },
    // Isaribi Bay: the fishing boats' lamps light the haze green-white from below.
    { city: [0.42, 0.72, 0.5], cityGlow: 0.2, cloudUnder: [0.12, 0.22, 0.15], haze: 0.26, hazeColor: [0.1, 0.24, 0.2], stars: 0.85 },
  ],
};

const UNDERGROUND: CircuitSky = {
  character: 'A cidade vista do fundo da trincheira, na largada e na saída do túnel: teto baixo de nuvens acesas de âmbar pelas luzes de sódio, lua cor de cobre na fumaça e quase nenhuma estrela.',
  placement: { moon: { azimuth: -25, elevation: 12, size: 0.95 }, galaxy: { azimuth: 150, elevation: 24, tilt: 50 }, cloudScale: 0.46, wind: 20 },
  base: {
    top: [0.007, 0.007, 0.03], mid: [0.04, 0.026, 0.05], horizon: [0.2, 0.1, 0.04],
    glow: [0.9, 0.45, 0.1], glowStrength: 0.85, glowHeight: 7.5,
    city: [0.75, 0.42, 0.12], cityGlow: 0.6,
    stars: 0.18, starDensity: 0.45,
    milkyWay: 0, milkyTint: [0.5, 0.45, 0.7], milkyCut: 0.3,
    moonColor: [1, 0.72, 0.48], moonHalo: 1.0, moonCorona: 0.25, moonHaze: 0.42,
    cloudCover: 0.66, cloudOpacity: 0.88, cloudLit: [0.3, 0.22, 0.16], cloudShade: [0.05, 0.035, 0.03], cloudUnder: [0.55, 0.3, 0.08], cloudSpeed: 0.005,
    haze: 0.45, hazeColor: [0.5, 0.28, 0.08],
    lightning: 0,
  },
  stages: [
    // Sodium Portal: the open cut at the start, the city's amber ceiling straight overhead.
    {},
    // Kawazoko Dive: over the river the clouds thin and a few stars show.
    { cloudCover: 0.48, stars: 0.32, cityGlow: 0.45, haze: 0.36, hazeColor: [0.3, 0.22, 0.12] },
    // Unga Crossing: the harbour cranes' lights tint the haze over the canal green-white.
    { city: [0.5, 0.6, 0.4], cloudUnder: [0.35, 0.36, 0.18], glow: [0.6, 0.55, 0.25] },
    // Last Light: the exit into the city centre, the brightest, lowest ceiling.
    { cityGlow: 0.78, cloudCover: 0.74, cloudUnder: [0.62, 0.34, 0.1], stars: 0.1, moonHaze: 0.55 },
  ],
};

const GHOSTLINE: CircuitSky = {
  character: 'Avenida de cidade americana à noite: nuvens baixas acesas de laranja pelas lâmpadas de sódio da avenida, lua branca meio velada atrás das caixas d\'água e poucas estrelas sobre o pátio de cargas.',
  // The avenue runs between 0° and 50°: the moon low ahead of it most of the way.
  placement: { moon: { azimuth: 20, elevation: 10, size: 1.1 }, galaxy: { azimuth: -140, elevation: 26, tilt: 56 }, cloudScale: 0.4, wind: 70 },
  base: {
    top: [0.005, 0.008, 0.034], mid: [0.03, 0.024, 0.07], horizon: [0.15, 0.08, 0.07],
    glow: [0.72, 0.36, 0.14], glowStrength: 0.8, glowHeight: 8,
    city: [0.68, 0.38, 0.14], cityGlow: 0.45,
    stars: 0.35, starDensity: 0.6,
    milkyWay: 0, milkyTint: [0.45, 0.45, 0.7], milkyCut: 0.3,
    moonColor: [0.96, 0.95, 0.9], moonHalo: 1.15, moonCorona: 0.15, moonHaze: 0.22,
    cloudCover: 0.5, cloudOpacity: 0.82, cloudLit: [0.32, 0.28, 0.32], cloudShade: [0.045, 0.035, 0.05], cloudUnder: [0.42, 0.22, 0.1], cloudSpeed: 0.005,
    haze: 0.3, hazeColor: [0.36, 0.2, 0.1],
    lightning: 0,
  },
  stages: [
    // Rivet Avenue: the sodium glow of the avenue under a broken ceiling of cloud.
    {},
    // Boxcar Yard: the open yard, fewer lights: the clouds thin out, more stars, a clearer moon, the floodlights' cold tint low.
    { cityGlow: 0.25, cloudCover: 0.3, stars: 0.75, starDensity: 0.85, moonHaze: 0.08, moonHalo: 1.35, glow: [0.45, 0.42, 0.3], haze: 0.2, hazeColor: [0.2, 0.22, 0.16] },
    // Vesper St. Station: smoke and the green-white of old mercury lamps over the dead station.
    { city: [0.42, 0.55, 0.36], cloudUnder: [0.26, 0.32, 0.18], glow: [0.4, 0.5, 0.3], haze: 0.42, hazeColor: [0.2, 0.26, 0.16], stars: 0.25, moonHaze: 0.35 },
    // Last Stop: downtown ahead, the brightest and lowest ceiling, a summer storm far over the river.
    { cityGlow: 0.68, cloudCover: 0.64, cloudUnder: [0.5, 0.24, 0.16], glow: [0.8, 0.32, 0.22], stars: 0.15, lightning: 0.8 },
  ],
};

const LUNAR_COAST: CircuitSky = {
  character: 'Noite oceânica, Via Láctea azul e horizonte cobre durante o eclipse.',
  placement: { moon: { azimuth: 6, elevation: 10, size: 1.46 }, galaxy: { azimuth: -18, elevation: 23, tilt: 37 }, cloudScale: 0.32, wind: 14 },
  base: { ...COAST.base, top: [0.002, 0.009, 0.031], horizon: [0.036, 0.073, 0.115], glow: [0.15, 0.36, 0.46], stars: 1.35, milkyWay: 0.54, cloudCover: 0.12 },
  stages: [
    {},
    { stars: 1.65, cloudCover: 0.06, milkyWay: 0.68 },
    { haze: 0.31, cloudCover: 0.44, stars: 0.8, glow: [0.14, 0.22, 0.4] },
    { cloudCover: 0.08, horizon: [0.093, 0.031, 0.047], glow: [0.5, 0.13, 0.04], moonHalo: 0.4 },
    { glow: [0.38, 0.08, 0.35], haze: 0.25, stars: 1.25 },
  ],
};
const OBSERVATORY: CircuitSky = {
  character: 'Serra violeta, lua baixa sobre as cúpulas e chuva de meteoros acima da ponte.',
  placement: { moon: { azimuth: -8, elevation: 10, size: 1.55 }, galaxy: { azimuth: 10, elevation: 32, tilt: 69 }, cloudScale: 0.36, wind: -45 },
  base: { ...TOUGE.base, top: [0.009, 0.003, 0.025], horizon: [0.067, 0.033, 0.109], glow: [0.29, 0.12, 0.43], stars: 1.4, milkyWay: 0.63, moonColor: [0.86, 0.89, 1] },
  stages: [
    {},
    { glow: [0.49, 0.09, 0.08], cloudCover: 0.07, moonHalo: 0.4 },
    { haze: 0.3, cloudCover: 0.42, stars: 0.82 },
    { stars: 1.68, milkyWay: 0.78, cloudCover: 0.05, glow: [0.12, 0.32, 0.45] },
    { glow: [0.49, 0.13, 0.39], moonHalo: 1.85 },
  ],
};
const LAGUNA: CircuitSky = {
  character: 'Luar sobre a lagoa e luz violeta dos cassinos no horizonte.',
  placement: { ...LUNAR_COAST.placement, moon: { azimuth: -9, elevation: 12, size: 1.38 } },
  base: { ...LUNAR_COAST.base, horizon: [0.044, 0.047, 0.093], glow: [0.33, 0.13, 0.31],
    city: [0.45, 0.21, 0.4], cityGlow: 0.21, stars: 1.1, milkyWay: 0.42 },
  stages: [
    {},
    { glow: [0.23, 0.36, 0.47], cloudCover: 0.16 },
    { cityGlow: 0.31, haze: 0.29, stars: 0.78 },
    { stars: 1.38, milkyWay: 0.6, cloudCover: 0.07 },
    { glow: [0.55, 0.22, 0.34], cityGlow: 0.36 },
  ],
};
const KUROTAKE_SKY: CircuitSky = {
  character: 'Noite azul-petróleo sobre copas escuras, com ar mais úmido na ravina e névoa fria no vale.',
  placement: { moon: { azimuth: -36, elevation: 11, size: 1.24 }, galaxy: { azimuth: 62, elevation: 29, tilt: 63 }, cloudScale: 0.4, wind: -21 },
  base: {
    top: [0.004, 0.011, 0.036], mid: [0.011, 0.028, 0.064], horizon: [0.028, 0.056, 0.073],
    glow: [0.12, 0.27, 0.37], glowStrength: 0.48, glowHeight: 11,
    city: [0.3, 0.22, 0.18], cityGlow: 0, stars: 0.94, starDensity: 1.12,
    milkyWay: 0.38, milkyTint: [0.36, 0.53, 0.72], milkyCut: 0.21,
    moonColor: [0.83, 0.92, 1], moonHalo: 0.89, moonCorona: 0.12, moonHaze: 0.12,
    cloudCover: 0.24, cloudOpacity: 0.73, cloudLit: [0.24, 0.33, 0.43],
    cloudShade: [0.028, 0.059, 0.082], cloudUnder: [0.024, 0.045, 0.07], cloudSpeed: 0.0038,
    haze: 0.16, hazeColor: [0.13, 0.28, 0.31], lightning: 0,
  },
  stages: [
    { cloudCover: 0.15, stars: 1.18, milkyWay: 0.46 },
    { top: [0.003, 0.009, 0.026], cloudCover: 0.33, glowStrength: 0.49 },
    { haze: 0.11, cloudCover: 0.18, cloudSpeed: 0.006, moonHalo: 1.06 },
    { cloudCover: 0.5, stars: 0.54, haze: 0.29, hazeColor: [0.12, 0.25, 0.26], moonHaze: 0.32 },
    { horizon: [0.068, 0.117, 0.142], haze: 0.33, moonCorona: 0.24, cloudCover: 0.22 },
  ],
};

const AUTUMN_SKY: CircuitSky = {
  ...COAST, character: 'Copper light above the maple woods and the illuminated paddock at dusk.',
  base: { ...COAST.base, horizon: [0.19, 0.059, 0.032], stars: 0.55, cloudCover: 0.27 }, stages: [],
};
export const SKIES: Readonly<Record<CircuitId, CircuitSky>> = { 'autumn-ring-mini': AUTUMN_SKY,
  'forja-solar': { ...COAST, character: 'High ocean clouds above the amber cliffs and the elevated racing deck.',
    base: { ...COAST.base, cloudCover: .36, cloudOpacity: .83, haze: .20, cityGlow: .04 },
    stages: [{}, { cloudCover: .47 }, { haze: .28 }, { cloudCover: .3 }] },
  'wangan-west': { ...SHIOSAI, character: 'Cool maritime haze over the floodlights of Haneda and the bay.', placement: { ...SHIOSAI.placement, moon: { azimuth: 140, elevation: 14, size: .98 } }, base: { ...SHIOSAI.base, cityGlow: .47, haze: .25 }, stages: [{haze:.28},{cityGlow:.6},{cloudCover:.29},{haze:.32},{stars:.65}] },
  'yokohane-down': { ...HIGHWAY, character: 'Amber light from the Kawasaki refineries beneath low cloud.', placement: { ...HIGHWAY.placement, moon: { azimuth: 165, elevation: 14, size: .98 } }, base: { ...HIGHWAY.base, city: [.72,.38,.18], cityGlow: .5, cloudCover: .35 }, stages: [{cloudCover:.25},{cityGlow:.4},{haze:.32},{cityGlow:.62},{cloudCover:.4}] },
  'hanshin-run': { ...HIGHWAY, character: 'Rose-coloured city glow between the towers above the Osaka canals.', placement: { ...HIGHWAY.placement, moon: { azimuth: 180, elevation: 14, size: .98 } }, base: { ...HIGHWAY.base, city: [.62,.32,.49], cityGlow: .57, haze: .18 }, stages: [{cityGlow:.48},{haze:.21},{stars:.27},{cityGlow:.72},{cloudCover:.35}] },
  'kasumi-expressway': {
    ...HIGHWAY, character: 'Cool cloud above the office towers, with amber reflected light over the freight district.',
    placement: { ...HIGHWAY.placement, moon: { azimuth: 92, elevation: 18, size: .9 } },
    base: { ...HIGHWAY.base, top: [.003, .006, .022], mid: [.009, .017, .04], horizon: [.033, .045, .084],
      glow: [.18, .26, .44], glowStrength: .35, city: [.23, .33, .54], cityGlow: .34,
      haze: .24, hazeColor: [.125, .15, .23], cloudCover: .36, stars: .31,
      cloudLit: [.09, .11, .17], cloudShade: [.018, .026, .055], cloudUnder: [.066, .084, .14],
      moonColor: [.84, .9, 1], moonHalo: .66, moonCorona: .13 },
    stages: [{ cityGlow: .41 }, { cloudCover: .44 }, { city: [.41, .26, .15], cloudUnder: [.11, .08, .07], haze: .29 },
      { cityGlow: .46, cloudCover: .24 }],
  },
  'aonami-crossway': {
    ...SHIOSAI, character: 'Steel-blue bay haze, port floodlights and a pale sky above the upper deck.',
    placement: { ...SHIOSAI.placement, moon: { azimuth: 35, elevation: 17, size: 1.05 } },
    base: { ...SHIOSAI.base, top: [.004, .009, .026], mid: [.01, .025, .052], horizon: [.047, .065, .106],
      glow: [.25, .32, .46], glowStrength: .42, city: [.29, .39, .55], cityGlow: .37,
      cloudLit: [.106, .15, .22], cloudShade: [.026, .04, .072], cloudUnder: [.069, .083, .13],
      haze: .32, hazeColor: [.14, .18, .24], stars: .36, cloudCover: .38 },
    stages: [{}, { haze: .42 }, { cloudCover: .24, cityGlow: .45 },
      { city: [.48, .27, .17], cloudUnder: [.13, .075, .06] }, { stars: .65, haze: .24 }],
  },
  'c1-inner': { ...HIGHWAY, character: 'A silver moon over Tokyo and a warm band of office light around the horizon.',
    placement: { ...HIGHWAY.placement, moon: { azimuth: 118, elevation: 17, size: .94 } },
    base: { ...HIGHWAY.base, cityGlow: .40, haze: .22, cloudCover: .26, horizon: [.075,.09,.16],
      glow: [.41,.39,.35], glowStrength: .42, city: [.48,.38,.28], moonColor: [.87,.93,1],
      cloudLit: [.19,.22,.31], cloudUnder: [.21,.22,.28], hazeColor: [.20,.23,.30] },
    stages: [{},{cityGlow:.57},{cloudCover:.32},{cityGlow:.28},{cityGlow:.48}] },
  yukimine: { ...TOUGE, character: 'Low winter clouds over Yukimine Pass.',
    base: { ...TOUGE.base, cloudCover: .72, cloudOpacity: .95, haze: .35, hazeColor: [.36, .47, .57],
      cloudLit: [.57, .66, .74], cloudUnder: [.24, .33, .42], stars: .15, milkyWay: 0, glowStrength: .22 },
    stages: [{ cloudCover: .79 }, { haze: .48 }, {}, { cloudCover: .68 }] },
  valbrume: { ...TOUGE, character: 'Green and violet aurora above the snowy ridge and the lights of the alpine village.',
    aurora: { azimuth: -9, intensity: 1.35 },
    base: { ...TOUGE.base, cloudCover: .47, cloudOpacity: .72, haze: .28, hazeColor: [.31, .43, .59],
      cloudLit: [.53, .65, .80], cloudUnder: [.24, .33, .48], glowStrength: .22, cityGlow: .05 },
    stages: [{}, { cloudCover: .56, haze: .32 }, { cloudCover: .50, haze: .40 }, { cloudCover: .42, cityGlow: .23 }] },
  'nurburgring-gp': { ...TOUGE, character: 'Cool, clear air above the firs in the Eifel hills.', base: { ...TOUGE.base, haze: 0.17 }, stages: [] },
  monaco: { ...COAST, character: 'Low maritime haze over the buildings and harbour.', base: { ...COAST.base, cityGlow: 0.48 }, stages: [] },
  suzuka: { ...SAKURA, character: 'Soft scattered cloud over the Suzuka parkland.', base: { ...SAKURA.base, cloudCover: 0.24 }, stages: [] }, coast: COAST, touge: TOUGE, sakura: SAKURA, kurotake: KUROTAKE_SKY, shiosai: SHIOSAI, miami: MIAMI, highway: HIGHWAY, underground: UNDERGROUND, ghostline: GHOSTLINE, 'lunar-coast': LUNAR_COAST, 'night-observatory': OBSERVATORY, 'cassino-laguna': LAGUNA };

/** The resolved look, as THREE colours and numbers (reused, no garbage per frame). */
export type SkyLook = { [K in keyof SkyLookSpec]: SkyLookSpec[K] extends Rgb ? THREE.Color : number };

const KEYS = Object.keys(COAST.base) as (keyof SkyLookSpec)[];
const isRgb = (value: unknown): value is Rgb => Array.isArray(value);

export function createSkyLook(): SkyLook {
  const look = {} as Record<string, THREE.Color | number>;
  for (const key of KEYS) look[key] = isRgb(COAST.base[key]) ? new THREE.Color() : 0;
  return look as SkyLook;
}

function stageSpec(sky: CircuitSky, index: number): SkyLookSpec {
  return { ...sky.base, ...(sky.stages[index] ?? {}) };
}
const STAGE_SPECS = new Map(Object.entries(SKIES).map(([id, sky]) => [
  id, Array.from({ length: CIRCUITS.find(circuit => circuit.id === id)?.stages.length ?? 1 }, (_, index) => stageSpec(sky, index)),
]));

function blendInto(out: SkyLook, a: SkyLookSpec, b: SkyLookSpec, t: number): SkyLook {
  const target = out as unknown as Record<string, THREE.Color | number>;
  for (const key of KEYS) {
    const from = a[key], to = b[key];
    if (isRgb(from) && isRgb(to)) {
      (target[key] as THREE.Color).setRGB(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t);
    } else target[key] = (from as number) + ((to as number) - (from as number)) * t;
  }
  return out;
}

/** The look of `circuit` at course distance `distance`, blended across stage boundaries, written into `out`. */
export function skyLookAt(circuit: CircuitId, distance: number, out: SkyLook = createSkyLook()): SkyLook {
  const base = (content.tracks[circuit]?.base ?? circuit) as CircuitId;
  const sky = SKIES[base];
  const specs = STAGE_SPECS.get(base)!;
  const stages = CIRCUITS.find(item => item.id === circuit)?.stages ?? [];
  const half = STAGE_BLEND / 2;
  for (let i = 1; i < stages.length; i++) {
    const boundary = stages[i].start;
    if (Math.abs(distance - boundary) < half) {
      const t = THREE.MathUtils.smoothstep(distance, boundary - half, boundary + half);
      return blendInto(out, specs[i - 1], specs[i], t);
    }
  }
  let index = 0;
  while (index + 1 < stages.length && distance >= stages[index + 1].start) index++;
  const spec = specs[index] ?? sky.base;
  return blendInto(out, spec, spec, 0);
}

const DEG = Math.PI / 180;

/** Unit vector for an azimuth (as road headings: atan2(x, z)) and an elevation, both in degrees. */
export function skyDirection(azimuth: number, elevation: number, target = new THREE.Vector3()): THREE.Vector3 {
  const a = azimuth * DEG, e = elevation * DEG;
  return target.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

export function moonDirection(circuit: CircuitId, target = new THREE.Vector3()): THREE.Vector3 {
  const { azimuth, elevation } = SKIES[(content.tracks[circuit]?.base ?? circuit) as CircuitId].placement.moon;
  return skyDirection(azimuth, elevation, target);
}

/**
 * World direction → galactic frame (rows: x, y = galactic north, z = galactic centre), so the shader can look the
 * Milky Way texture up by galactic longitude and latitude. The band is turned `tilt` degrees about its centre.
 */
export function galaxyMatrix(circuit: CircuitId, target = new THREE.Matrix3()): THREE.Matrix3 {
  const { azimuth, elevation, tilt } = SKIES[(content.tracks[circuit]?.base ?? circuit) as CircuitId].placement.galaxy;
  const centre = skyDirection(azimuth, elevation);
  const up = new THREE.Vector3(0, 1, 0);
  const north0 = up.clone().addScaledVector(centre, -up.dot(centre)).normalize();
  const north = north0.applyAxisAngle(centre, tilt * DEG).normalize();
  const x = new THREE.Vector3().crossVectors(north, centre).normalize();
  return target.set(x.x, x.y, x.z, north.x, north.y, north.z, centre.x, centre.y, centre.z);
}

/**
 * Far lightning (R283): flashes in the clouds at about `perMinute` a minute, each a short double flicker at a
 * pseudo-random azimuth low over the horizon. Pure function of the clock, so every frame agrees.
 */
export function lightningAt(time: number, perMinute: number, seed = 0): { amount: number; azimuth: number } {
  if (perMinute <= 0) return { amount: 0, azimuth: 0 };
  const SLOT = 5;
  const slot = Math.floor(time / SLOT);
  let amount = 0, azimuth = 0;
  // A flash can spill into the next slot: look at this one and the one before.
  for (const s of [slot - 1, slot]) {
    const roll = fract(Math.sin((s + seed * 101) * 12.9898) * 43758.5453);
    if (roll >= (perMinute * SLOT) / 60) continue;
    const start = s * SLOT + fract(roll * 7.31) * (SLOT - 1);
    const t = time - start;
    if (t < 0 || t > 1.2) continue;
    const flash = Math.exp(-t * 14) + (t > 0.16 ? 0.7 * Math.exp(-(t - 0.16) * 10) : 0) + (t > 0.42 ? 0.35 * Math.exp(-(t - 0.42) * 8) : 0);
    if (flash > amount) { amount = flash; azimuth = fract(roll * 3.17) * 360 - 180; }
  }
  return { amount: Math.min(1, amount), azimuth };
}

function fract(x: number): number { return x - Math.floor(x); }

/**
 * Tileable value-noise fbm for the cloud layer: `size`² RGBA, each channel its own base frequency (R 4, G 8, B 16,
 * A 2 cells per tile), wrapping seamlessly at the edges.
 */
export function cloudNoise(size = 256, seed = 1): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const lattice = (period: number, ix: number, iy: number, channel: number) => {
    const x = ((ix % period) + period) % period, y = ((iy % period) + period) % period;
    return fract(Math.sin(x * 127.1 + y * 311.7 + channel * 74.7 + seed * 19.19 + period * 3.3) * 43758.5453);
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (u: number, v: number, period: number, channel: number) => {
    const x = u * period, y = v * period;
    const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
    const a = lattice(period, ix, iy, channel), b = lattice(period, ix + 1, iy, channel);
    const c = lattice(period, ix, iy + 1, channel), d = lattice(period, ix + 1, iy + 1, channel);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
  const bases = [4, 8, 16, 2];
  const values = new Float32Array(size * size);
  const order = new Uint32Array(size * size);
  for (let channel = 0; channel < 4; channel++) {
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const u = i / size, v = j / size;
        let sum = 0, amp = 0.5, total = 0, period = bases[channel];
        for (let octave = 0; octave < 4; octave++) {
          sum += noise(u, v, period, channel * 4 + octave) * amp;
          total += amp;
          amp *= 0.5;
          period *= 2;
        }
        values[j * size + i] = sum / total;
      }
    }
    // Equalised: a level's rank is the share of the tile below it, so a cover of c clouds about c of the sky.
    for (let k = 0; k < order.length; k++) order[k] = k;
    order.sort((a, b) => values[a] - values[b]);
    for (let rank = 0; rank < order.length; rank++) data[order[rank] * 4 + channel] = Math.round((rank / (order.length - 1)) * 255);
  }
  return data;
}
