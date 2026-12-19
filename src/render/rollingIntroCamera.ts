import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import type { GameState } from '../game';
import { tunnelAt } from '../circuits';
import { getRoadSample, RAIL_OFFSET, roadPoint } from '../track';

export interface RollingShot {
  time: number;
  /** Seconds until the rival starts pulling ahead during the last message. */
  passIn: number;
  variant?: RollingIntroVariant;
  pass?: RollingPassVariant;
}

export interface PackShot { variant: number; progress: number }

type CameraKey = readonly [distance: number, lateral: number, height: number, fov: number, roll: number];
interface OpeningShot { start: CameraKey; end: CameraKey; focus: number; lookAhead: number; lookHeight: number }

const OPENING_SHOTS = {
  overhead: { start: [8, 2.1, 10, 56, -.12], end: [3, 3.1, 6.8, 48, -.04], focus: .68, lookAhead: 2.4, lookHeight: .3 },
  'rear-wheel': { start: [-13, 2.05, 1.45, 48, .07], end: [-7.4, 2.65, .88, 42, .02], focus: 1, lookAhead: 1.8, lookHeight: .55 },
  'head-on': { start: [21, .55, 2.25, 43, .04], end: [7.4, .6, 1.14, 40, .01], focus: .60, lookAhead: .2, lookHeight: .6 },
  'door-level': { start: [-8, 3.6, 1.48, 58, .14], end: [1, 3.3, 1.22, 56, .055], focus: .87, lookAhead: .75, lookHeight: .65 },
  'across-lanes': { start: [15, -2.7, 3.05, 49, -.07], end: [6.5, -3.1, 1.72, 56, -.025], focus: .56, lookAhead: .8, lookHeight: .65 },
  'high-chase': { start: [-21, 1.8, 7, 50, -.08], end: [-8, 2.15, 4.7, 54, -.035], focus: .50, lookAhead: 2, lookHeight: .35 },
  'side-sweep': { start: [-14, 3.25, 2.65, 50, -.06], end: [5.3, 3.7, 1.70, 56, .08], focus: .85, lookAhead: .6, lookHeight: .68 },
} satisfies Record<string, OpeningShot>;

export type RollingIntroVariant = 'front-quarter' | keyof typeof OPENING_SHOTS;
type RollingPassVariant = 'rear' | 'flank' | 'front';
const variants: readonly RollingIntroVariant[] = ['front-quarter', 'overhead', 'rear-wheel', 'head-on', 'door-level', 'across-lanes', 'high-chase', 'side-sweep'];
const passes: readonly RollingPassVariant[] = ['rear', 'flank', 'front'];

export function rollingIntroAt(index: number): { variant: RollingIntroVariant; pass: RollingPassVariant } {
  return { variant: variants[index % variants.length], pass: passes[index % passes.length] };
}

const aim = new Vector3();
const { clamp, lerp, smootherstep } = MathUtils;

/** Follow the passing pack, with three cuts between low, side and high views. */
export function framePackIntro(camera: PerspectiveCamera, shot: PackShot, player: GameState, playerPosition: Vector3,
  rivals: readonly Vector3[]): void {
  const cuts: readonly (readonly (readonly [number, number, number, number])[])[] = [
    [[-27, -2, 2.5, 60], [-10, 4, 2.2, 62], [24, 0, 5, 58]],
    [[-19, -3, 4, 65], [6, 4, 2.5, 67], [-23, 1, 7, 57]],
    [[-27, 1, 8, 60], [14, -3, 4, 65], [29, 1, 5.5, 56]],
  ];
  const segment = Math.min(2, Math.floor(shot.progress * 3));
  const t = smootherstep(shot.progress * 3 - segment, 0, 1);
  const [along, lateral, height, fov] = cuts[shot.variant % cuts.length][segment];
  const station = player.distance + along + (along < 0 ? 3 : -3) * t;
  const road = getRoadSample(station);
  roadPoint(road, clamp(lateral, -RAIL_OFFSET + 1, RAIL_OFFSET - 1), camera.position);
  camera.position.y += Math.min(height, tunnelAt(station) > .1 ? 3.6 : height);
  aim.copy(playerPosition);
  for (const position of rivals) aim.add(position);
  aim.multiplyScalar(1 / (1 + rivals.length));
  aim.y += 1;
  camera.up.set(0, 1, 0);
  camera.lookAt(aim);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

/** Frame the approach and the pass in the road's coordinate system. */
export function frameRollingIntro(camera: PerspectiveCamera, shot: RollingShot, player: GameState, rival: GameState,
  playerPosition: Vector3, rivalPosition: Vector3): void {
  const side = Math.sign(rival.lateral - player.lateral) || -1;
  const rail = RAIL_OFFSET - 1;
  const framing = Math.max(1, (16 / 9) / camera.aspect);
  let roll = 0;
  camera.up.set(0, 1, 0);
  if (shot.passIn > 0) {
    const push = smootherstep(shot.time, 0, 2.15);
    const preset = shot.variant && shot.variant !== 'front-quarter' ? OPENING_SHOTS[shot.variant] : undefined;
    if (preset) {
      const { start, end, focus, lookAhead, lookHeight } = preset;
      const station = rival.distance + lerp(start[0], end[0], push) * framing;
      const road = getRoadSample(station);
      const lane = lerp(player.lateral, rival.lateral, focus) + side * lerp(start[1], end[1], push);
      roadPoint(road, clamp(lane, -rail, rail), camera.position);
      const height = lerp(start[2], end[2], push) * framing;
      const cover = Math.max(tunnelAt(station - 20), tunnelAt(station), tunnelAt(station + 20));
      camera.position.y += lerp(height, Math.min(height, 4.2), smootherstep(cover, 0, .14));
      aim.copy(playerPosition).lerp(rivalPosition, focus).addScaledVector(road.forward, lookAhead);
      aim.y += lookHeight;
      roll = side * lerp(start[4], end[4], push);
      camera.fov = lerp(start[3], end[3], push);
    } else {
      const arc = smootherstep(shot.time, 2.15, Math.max(2.2, shot.time + shot.passIn));
      const along = lerp(22, 4.5 + rival.car.length * .30, push) - .75 * arc;
      const lane = clamp(rival.lateral + side * (1.8 + 1.3 * push + 0.8 * arc), -rail, rail);
      const road = getRoadSample(rival.distance + along * framing);
      roadPoint(road, lane, camera.position);
      camera.position.y += lerp(1.85, 1.02, push) + .38 * arc;
      // Reserve the lower-left of the frame for the phone while the car fills the opposite side.
      aim.copy(rivalPosition).addScaledVector(road.right, .65 + .48 * push).addScaledVector(road.forward, .35 * push);
      aim.y += .5 - .24 * push;
      roll = -side * lerp(.22, .08, .4 * push + .6 * arc);
      camera.fov = lerp(43, 37, push) + 3 * arc;
    }
  } else {
    const pass = smootherstep(-shot.passIn, 0, 2);
    const center = lerp(player.lateral, rival.lateral, .65);
    if (shot.pass === 'front') {
      const road = getRoadSample(rival.distance + (9.5 + 3.6 * pass) * framing);
      roadPoint(road, clamp(center - side * lerp(2.4, 1.3, pass), -rail, rail), camera.position);
      camera.position.y += lerp(1.65, 2.55, pass);
      aim.copy(playerPosition).lerp(rivalPosition, lerp(.52, .78, pass));
      aim.y += .72;
      roll = side * .08 * (1 - pass);
      camera.fov = lerp(51, 48, pass);
    } else if (shot.pass === 'flank') {
      const road = getRoadSample(player.distance - (4.5 + 2.7 * pass) * framing);
      roadPoint(road, clamp(center + side * lerp(3.55, 2.65, pass), -rail, rail), camera.position);
      camera.position.y += lerp(1.1, 1.7, pass);
      aim.copy(playerPosition).lerp(rivalPosition, lerp(.60, .80, pass));
      aim.y += .63;
      roll = side * .06 * (1 - pass);
      camera.fov = lerp(59, 51, pass);
    } else {
      const road = getRoadSample(player.distance - (6.2 + player.car.length * .38 + pass) * framing);
      roadPoint(road, clamp(rival.lateral + side * .9, -rail, rail), camera.position);
      camera.position.y += 1.18 + .58 * pass;
      aim.copy(playerPosition).lerp(rivalPosition, .68 + .2 * pass).addScaledVector(road.right, -1.1);
      aim.y += .6;
      roll = -side * .045 * (1 - pass);
      camera.fov = 54 - 4 * pass;
    }
  }
  camera.lookAt(aim);
  camera.rotateZ(roll);
  camera.updateProjectionMatrix();
}
