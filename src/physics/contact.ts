/**
 * Car-to-car contact in a duel (OUTRUN, R204): how hard it was and who caused it. Pure, no physics engine.
 *
 * The blame splits between the two cars by what each did into the other:
 * - from behind: the trailing car running into the one ahead (its extra speed along the road);
 * - from the side: the car moving or steering sideways toward the other.
 * A car that was simply there takes (almost) none of it.
 */

export interface ContactCar {
  /** World velocity (m/s, planar x/z). */
  vx: number;
  vz: number;
  /** Distance along the course (m): who is behind. */
  distance: number;
  /** Smoothed wheel, right-positive −1..1. */
  steer: number;
}

export interface ContactResult {
  /** Closing speed along the contact normal (m/s). */
  closing: number;
  /** 0.25 (a brush) .. 1.6 (a heavy hit). */
  severity: number;
  /** Shares of the blame for car A and car B; they add up to 1. */
  blame: [number, number];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const EPSILON = 0.05;
/** A full lock toward the other car weighs like this much sideways speed (m/s). */
const STEER_WEIGHT = 1.5;

/**
 * `nx, nz`: unit normal from A to B (world). `heading`: the road's heading at the contact (forward is
 * (sin h, cos h), right is (−cos h, sin h), as in vehicle.ts).
 */
export function contactBlame(a: ContactCar, b: ContactCar, nx: number, nz: number, heading: number): ContactResult {
  const length = Math.hypot(nx, nz) || 1;
  nx /= length; nz /= length;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const rx = -Math.cos(heading), rz = Math.sin(heading);
  const closing = Math.max(0, (a.vx - b.vx) * nx + (a.vz - b.vz) * nz);
  const severity = clamp(0.25 + closing / 12, 0.25, 1.6);
  const along = Math.abs(nx * fx + nz * fz);
  const across = Math.abs(nx * rx + nz * rz);
  const forward = (car: ContactCar) => car.vx * fx + car.vz * fz;
  const sideways = (car: ContactCar) => car.vx * rx + car.vz * rz;
  const score = (self: ContactCar, other: ContactCar, towardX: number, towardZ: number) => {
    const trailing = self.distance < other.distance;
    const rearEnd = trailing ? Math.max(0, forward(self) - forward(other)) : 0;
    // Which side the other car is on, seen from this one (+1 right).
    const side = Math.sign(towardX * rx + towardZ * rz) || 0;
    const swipe = Math.max(0, sideways(self) * side) + STEER_WEIGHT * Math.max(0, self.steer * side);
    return along * rearEnd + across * swipe;
  };
  const sa = score(a, b, nx, nz);
  const sb = score(b, a, -nx, -nz);
  const shareA = (sa + EPSILON) / (sa + sb + 2 * EPSILON);
  return { closing, severity, blame: [shareA, 1 - shareA] };
}
