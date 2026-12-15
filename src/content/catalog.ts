import type { HandlingConfig } from '../physics/handling';
import type { CarConfig } from '../game';
import type { Placement } from '../world/common';
import type { CameraPreset } from '../render/camera';
import type { TrafficConfig } from '../courses';
import type { NightEvent } from '../heartRoads';
import type { MusicManifestTrack } from '../audio/music';

export type Point = [number, number, number];
export interface LampSettings {
  frontIntensity?: number;
  rearIntensity?: number;
  frontHalo?: number;
  rearHalo?: number;
  beamIntensity?: number;
  brakeIntensity?: number;
  frontColor?: string;
  rearColor?: string;
}
export interface VehicleEdit {
  base: string;
  props?: Partial<CarConfig>;
  limits?: number[];
  drift?: Partial<
    Pick<
      HandlingConfig,
      | 'gripAccel'
      | 'betaMin'
      | 'betaMax'
      | 'betaNeutral'
      | 'kick'
      | 'neutralTime'
      | 'driftAccel'
      | 'carveGain'
    >
  >;
  front?: Point;
  rear?: Point;
  frontRight?: Point;
  rearRight?: Point;
  /** Individual rear light centres in car space. An empty array disables glows and ribbons. */
  rearLamps?: Point[];
  lighting?: LampSettings;
  wheels?: Record<string, Point>;
  wheelNodes?: Record<string, string>;
}
export interface RoadSegment {
  start: number;
  end: number;
  radius: number;
  turn: number;
  grade: number;
}
export interface PropEdit extends Placement {
  id: string;
  model: string;
  hidden?: boolean;
  solid?: boolean;
  width?: number;
  length?: number;
}
export interface TrackEdit {
  base: string;
  name?: string;
  width?: number;
  lanes?: number[];
  grid?: { distance: number; solo: number; player: number; rival: number };
  segments?: RoadSegment[];
  checkpoints?: number[];
  areas?: string[][];
  bends?: number[][];
  props?: PropEdit[];
  groups?: Record<string, { lateral: number; height: number; scale: number }>;
}
export interface CameraMount {
  position: Point;
  rotation: [number, number, number, number];
  fov: number;
}
export interface Keyframe {
  roll?: number;
  time: number;
  position: Point;
  target: Point;
  fov: number;
}
export interface CameraEdit {
  mount?: CameraMount;
  props?: Partial<CameraPreset>;
  clips?: Record<string, Keyframe[]>;
}
export interface EnvironmentEdit {
  time?: 'day' | 'night' | 'cycle';
  skyTop?: string;
  skyHorizon?: string;
  fog?: string;
  key?: string;
  keyIntensity?: number;
  fogNear?: number;
  fogFar?: number;
  environment?: number;
  glitter?: number;
  seaDeep?: string;
  weather?: (NightEvent | null)[];
}
export interface AudioZone {
  track: string;
  start: number;
  end: number;
  file: string;
  volume: number;
}
export interface StudioCatalog {
  version: 1;
  cars: Record<string, VehicleEdit>;
  tracks: Record<string, TrackEdit>;
  cameras: Record<string, CameraEdit>;
  environment: Record<string, EnvironmentEdit>;
  traffic: { courses?: Record<string, Partial<TrafficConfig>>; fleet?: string[]; frequency?: number };
  effects: Partial<Record<'smoke' | 'sparks' | 'fire' | 'exhaust' | 'lines' | 'blur' | 'bloom', number>>;
  audio: {
    engine?: number;
    music?: number;
    sfx?: number;
    skid?: number;
    crash?: number;
    profiles?: Record<string, { pitch: number; gain: number }>;
    playlist?: MusicManifestTrack[];
    zones?: AudioZone[];
  };
  assets: Record<string, { file: string; name: string; author: string; license: string; source: string }>;
}
export const emptyCatalog = (): StudioCatalog => ({
  version: 1,
  cars: {},
  tracks: {},
  cameras: {},
  environment: {},
  traffic: {},
  effects: {},
  audio: {},
  assets: {},
});
// The build loads the published document before evaluating the game. The Studio preview serves a private snapshot at the same relative URL.
export const content: StudioCatalog =
  (globalThis as { midnightContent?: StudioCatalog }).midnightContent ?? emptyCatalog();

export function installCars(cars: CarConfig[]): void {
  if (!Object.keys(content.cars).length) return;
  const originals = new Map(cars.map((car) => [car.id, structuredClone(car)]));
  for (const [id, edit] of Object.entries(content.cars)) {
    const donor = originals.get(edit.base);
    if (!donor) continue;
    const existing = cars.find((car) => car.id === id);
    const car = Object.assign(
      existing ?? { ...donor, engineSound: donor.engineSound ?? donor.id },
      edit.props,
      { id },
    );
    if (edit.limits) {
      car.gears = edit.limits.length;
      car.maxSpeed = edit.limits[car.gears - 1];
      car.shiftSpeeds = edit.limits.slice(0, -1).map((speed) => (speed * car.shiftRpm) / car.redline);
    }
    if (!existing) cars.push(car);
  }
}
