import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import type { GameState } from '../game';
import { getRoadSample, RAIL_OFFSET, roadPoint } from '../track';

export interface RollingShot {
  time: number;
  /** Seconds until the rival starts pulling ahead during the last message. */
  passIn: number;
}

const aim = new Vector3();
const { clamp, lerp, smootherstep } = MathUtils;

/** A banked front-quarter tracking shot, then a reverse angle on the pass. */
export function frameRollingIntro(camera: PerspectiveCamera, shot: RollingShot, player: GameState, rival: GameState,
  playerPosition: Vector3, rivalPosition: Vector3): void {
  const side = Math.sign(rival.lateral - player.lateral) || -1;
  const rail = RAIL_OFFSET - 1;
  const framing = Math.max(1, (16 / 9) / camera.aspect);
  let roll = 0;
  camera.up.set(0, 1, 0);
  if (shot.passIn > 0) {
    const push = smootherstep(shot.time, 0, 2.15);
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
  } else {
    // Shoot from behind the two lanes so the rival visibly clears the player's nose.
    const pass = smootherstep(-shot.passIn, 0, 2);
    const road = getRoadSample(player.distance - (6.2 + player.car.length * .38 + pass) * framing);
    roadPoint(road, clamp(rival.lateral + side * .9, -rail, rail), camera.position);
    camera.position.y += 1.18 + .58 * pass;
    aim.copy(playerPosition).lerp(rivalPosition, .68 + .2 * pass).addScaledVector(road.right, -1.1);
    aim.y += .6;
    roll = -side * .045 * (1 - pass);
    camera.fov = 54 - 4 * pass;
  }
  camera.lookAt(aim);
  camera.rotateZ(roll);
  camera.updateProjectionMatrix();
}
