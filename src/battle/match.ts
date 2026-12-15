import type { CarConfig } from '../game';

const unit = (value: number) => Math.max(0, Math.min(1, value));

/** Fixed duel profile, shared by both drivers and independent of the opponent or the save. */
export function duelCar(car: CarConfig): CarConfig {
  const speedShare = unit((car.maxSpeed - 249) / (355 - 249));
  const powerShare = unit((car.acceleration - 29) / (55 - 29));
  const maxSpeed = 310 + 14 * speedShare;
  // Give the shorter-legged cars some extra pull while keeping a share of their original acceleration.
  const acceleration = 42 + 6 * powerShare + 4 * (0.5 - speedShare);
  const ratio = maxSpeed / car.maxSpeed;
  return { ...car, maxSpeed, acceleration, shiftSpeeds: car.shiftSpeeds.map(speed => speed * ratio) };
}
