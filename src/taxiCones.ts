import type { GameState } from './game';
import type { HeartFork } from './heartRoads';

export interface TaxiCone {
  distance: number; lateral: number; height: number; tilt: number; yaw: number;
  forward: number; across: number; lift: number; spin: number; touching: boolean; moving: boolean;
}

// A dotted centre divider grows into two short rows. Both driving lanes stay open.
export function createTaxiCones(forks: readonly HeartFork[]) {
  const cones: TaxiCone[] = [];
  for (const fork of forks) {
    for (const [lead, spread] of [[102, 0], [82, 0], [63, 0], [46, 0], [31, 0.48], [17, 0.78], [6, 1.05]]) {
      for (const lateral of spread ? [-spread, spread] : [0]) {
        cones.push({ distance: fork.chooseAt - lead, lateral, height: 0, tilt: 0, yaw: 0,
          forward: 0, across: 0, lift: 0, spin: 0, touching: false, moving: false });
      }
    }
  }
  return cones;
}

type ConeCar = Pick<GameState, 'distance' | 'lateral' | 'speed' | 'yawOffset' | 'car'>;
export function stepTaxiCones(cones: TaxiCone[], before: Pick<ConeCar, 'distance' | 'lateral'>, car: ConeCar, dt: number) {
  const travel = car.distance - before.distance;
  const halfLength = car.car.length / 2 + 0.28;
  const halfWidth = 1.02 + Math.abs(Math.sin(car.yawOffset)) * halfLength;
  for (const cone of cones) {
    if (Math.abs(car.distance - cone.distance) > 120 && !cone.moving) { cone.touching = false; continue; }
    const u = travel === 0 ? 1 : Math.max(0, Math.min(1, (cone.distance - before.distance) / travel));
    const gap = cone.lateral - (before.lateral + (car.lateral - before.lateral) * u);
    const contact = Math.abs(travel) <= Math.max(6, car.speed / 3.6 * dt + 3) && Math.abs(gap) < halfWidth + 0.25 &&
      Math.abs(cone.distance - before.distance - travel * u) < halfLength && cone.height < 1.5;
    if (contact && !cone.touching && car.speed > 3) {
      const speed = car.speed / 3.6;
      const side = Math.sign(gap || Math.sin(cone.distance)) || 1;
      cone.forward = Math.min(23, speed * 0.52);
      cone.across = side * Math.min(9, 1.2 + speed * 0.14);
      cone.lift = Math.min(6.8, 0.8 + speed * 0.095);
      cone.spin = side * Math.min(12, 2.7 + speed * 0.18);
      cone.yaw = Math.atan2(cone.across, cone.forward);
      cone.moving = true;
    }
    cone.touching = contact;
    if (!cone.moving) continue;
    cone.distance += cone.forward * dt;
    cone.lateral += cone.across * dt;
    cone.lift -= 9.81 * dt;
    cone.height += cone.lift * dt;
    cone.tilt += cone.spin * dt;
    if (cone.height > 0) continue;
    cone.height = 0;
    if (cone.lift < -1.15) {
      cone.lift *= -0.31;
      cone.forward *= 0.69; cone.across *= 0.69; cone.spin *= 0.67;
    } else {
      cone.lift = 0;
      const drag = Math.exp(-5.5 * dt);
      cone.forward *= drag; cone.across *= drag; cone.spin *= drag;
      const rest = Math.PI / 2 + Math.round((cone.tilt - Math.PI / 2) / Math.PI) * Math.PI;
      cone.tilt += (rest - cone.tilt) * (1 - Math.exp(-12 * dt));
      if (Math.hypot(cone.forward, cone.across) < 0.12 && Math.abs(rest - cone.tilt) < 0.035) {
        cone.tilt = rest; cone.moving = false;
      }
    }
  }
}
