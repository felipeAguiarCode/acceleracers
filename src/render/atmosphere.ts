/**
 * Time of day: night (the default), day (a sunny run that warms up toward the end) or a
 * day → night run (stages 1–2 day, stage 3 golden hour, dusk on the cliffs of stage 4, night at the cape).
 *
 * `getDayPhase` turns the setting and the race distance into two factors (warmth, night); `getAtmosphere`
 * blends three palettes (day, sunset, night) into everything the renderer and the world need: sky, fog,
 * lights, sea, clouds, smoke, bloom/glare and the street lamps / car lights level.
 */
import * as THREE from 'three';

export type TimeOfDay = 'night' | 'day' | 'cycle';
export const TIMES_OF_DAY: readonly TimeOfDay[] = ['night', 'day', 'cycle'];
export type LightingChoice = 'circuit' | TimeOfDay;
export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = { night: 'NOITE', day: 'DIA', cycle: 'DIA → NOITE' };
export const DEFAULT_TIME_OF_DAY: TimeOfDay = 'night';
/** Low over the water on the coastal straight, high enough to light the road over a crest. */
export const SKY_SUN = new THREE.Vector3(-0.46, 0.36, 0.88).normalize();

export function parseTimeOfDay(value: string | null | undefined): TimeOfDay {
  return TIMES_OF_DAY.includes(value as TimeOfDay) ? value as TimeOfDay : DEFAULT_TIME_OF_DAY;
}

export interface DayPhase {
  /** 0..1 golden-hour warmth. */
  warmth: number;
  /** 0..1 night. */
  night: number;
}

const smooth = THREE.MathUtils.smoothstep;

export function getDayPhase(time: TimeOfDay, distance: number, raceLength = 17500): DayPhase {
  if (time === 'night') return { warmth: 0, night: 1 };
  if (time === 'day') return { warmth: smooth(distance, 9000, 16500) * 0.52, night: 0 };
  const progress = distance / raceLength;
  return { warmth: smooth(progress, 0.30, 0.50), night: smooth(progress, 0.60, 0.76) };
}

export interface Atmosphere {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  /** Resolved circuit sky for reflection, including the night palette and horizon haze. */
  waterSky?: { top: THREE.Color; horizon: THREE.Color };
  /** Low band over the horizon: afterglow at sunset, the coast's neon haze at night. */
  skyGlow: THREE.Color;
  glow: number;
  sunDisk: number;
  moonDisk: number;
  stars: number;
  fog: THREE.Color;
  fogNear: number;
  fogFar: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemi: number;
  /** Sun or moon light. */
  key: THREE.Color;
  keyIntensity: number;
  environment: number;
  seaDeep: THREE.Color;
  seaShallow: THREE.Color;
  seaFar: THREE.Color;
  /** Sun/moon glitter path on the sea. */
  glitter: number;
  glitterColor: THREE.Color;
  cloud: THREE.Color;
  cloudOpacity: number;
  smoke: THREE.Color;
  bloomStrength: number;
  bloomThreshold: number;
  glare: number;
  glareColor: THREE.Color;
  /** Street lamps, headlights and tail lights (0 off .. 1 full). */
  lamps: number;
}

/** Raw shader values (linear) for the sky and sea; hex for scene lights and fog. */
const rgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);
const hex = (value: string) => new THREE.Color(value);

const DAY: Atmosphere = {
  skyTop: rgb(0.14, 0.56, 0.76), skyHorizon: rgb(0.69, 0.86, 0.86), skyGlow: rgb(1, 0.83, 0.56), glow: 0,
  sunDisk: 1, moonDisk: 0, stars: 0,
  fog: hex('#b5d5d5'), fogNear: 240, fogFar: 1450,
  hemiSky: hex('#f3faff'), hemiGround: hex('#a28e78'), hemi: 1.75,
  key: rgb(1, 0.91, 0.75), keyIntensity: 2.6, environment: 0.6,
  seaDeep: rgb(0.045, 0.47, 0.56), seaShallow: rgb(0.075, 0.68, 0.69), seaFar: rgb(0.54, 0.77, 0.79),
  glitter: 0.85, glitterColor: rgb(1, 0.92, 0.72),
  cloud: hex('#fffaf0'), cloudOpacity: 0.6, smoke: hex('#e8e6e0'),
  // Threshold well above 1: only real light sources bloom (no white lane dashes, no sunlit paint).
  bloomStrength: 0.3, bloomThreshold: 1.35, glare: 0.8, glareColor: hex('#ffe2a8'), lamps: 0,
};

const SUNSET: Atmosphere = {
  skyTop: rgb(0.22, 0.3, 0.56), skyHorizon: rgb(1, 0.6, 0.36), skyGlow: rgb(1, 0.42, 0.24), glow: 0.55,
  sunDisk: 1, moonDisk: 0, stars: 0,
  fog: hex('#e6ad8a'), fogNear: 200, fogFar: 1300,
  hemiSky: hex('#ffe0c4'), hemiGround: hex('#776670'), hemi: 1.5,
  key: rgb(1, 0.7, 0.44), keyIntensity: 2.4, environment: 0.45,
  seaDeep: rgb(0.08, 0.26, 0.42), seaShallow: rgb(0.2, 0.38, 0.5), seaFar: rgb(0.86, 0.6, 0.48),
  glitter: 1, glitterColor: rgb(1, 0.72, 0.42),
  cloud: hex('#ffc59c'), cloudOpacity: 0.72, smoke: hex('#ffd9a0'),
  bloomStrength: 0.35, bloomThreshold: 1.25, glare: 0.9, glareColor: hex('#ffad6a'), lamps: 0.3,
};

const NIGHT: Atmosphere = {
  skyTop: rgb(0.004, 0.006, 0.03), skyHorizon: rgb(0.06, 0.03, 0.13), skyGlow: rgb(0.42, 0.07, 0.34), glow: 0.9,
  sunDisk: 0, moonDisk: 1, stars: 1,
  fog: hex('#17122f'), fogNear: 90, fogFar: 1150,
  hemiSky: hex('#8198c0'), hemiGround: hex('#39364b'), hemi: 1.22,
  key: hex('#cadaff'), keyIntensity: 1.26, environment: 0.26,
  seaDeep: rgb(0.006, 0.018, 0.045), seaShallow: rgb(0.012, 0.035, 0.075), seaFar: rgb(0.06, 0.03, 0.11),
  glitter: 1, glitterColor: rgb(0.75, 0.82, 1),
  cloud: hex('#3b3563'), cloudOpacity: 0.5, smoke: hex('#c3c8e2'),
  bloomStrength: 0.55, bloomThreshold: 1.05, glare: 0.3, glareColor: hex('#c2d2ff'), lamps: 1,
};

function mix(a: Atmosphere, b: Atmosphere, t: number, out: Atmosphere): Atmosphere {
  for (const key of Object.keys(a) as (keyof Atmosphere)[]) {
    const from = a[key];
    const to = b[key];
    if (from instanceof THREE.Color) (out[key] as THREE.Color).copy(from).lerp(to as THREE.Color, t);
    else (out as unknown as Record<string, number>)[key] = (from as number) + ((to as number) - (from as number)) * t;
  }
  return out;
}

function clone(source: Atmosphere): Atmosphere {
  const out = { ...source };
  for (const key of Object.keys(out) as (keyof Atmosphere)[]) {
    const value = out[key];
    if (value instanceof THREE.Color) (out as unknown as Record<string, THREE.Color>)[key] = value.clone();
  }
  return out;
}

/** Reusable output: blends day → sunset by warmth, then → night. */
export function createAtmosphere(): { get(phase: DayPhase): Atmosphere } {
  const out = clone(DAY);
  const warm = clone(DAY);
  return {
    get(phase) {
      mix(DAY, SUNSET, THREE.MathUtils.clamp(phase.warmth, 0, 1), warm);
      return mix(warm, NIGHT, THREE.MathUtils.clamp(phase.night, 0, 1), out);
    },
  };
}

// The moon stands where each circuit's sky puts it (R283, render/skies.ts).
