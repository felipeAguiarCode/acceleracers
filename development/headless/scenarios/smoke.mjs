// smoke: from the title to a race, hold the throttle, steer, a brake-tap drift; screenshots and the state at each step.
// options: --circuit=coast --course=free
import { startRace } from '../driver.mjs';

export default async function smoke(game, { circuit = 'coast', course = 'free' } = {}) {
  const report = (label, s) => console.log(label, JSON.stringify({ mode: s.mode, car: s.car, speed: Math.round(s.speed), gear: s.gear, distance: Math.round(s.distance), lateral: +s.lateral.toFixed(2), drift: s.drift, kind: s.driftKind, frames: s.frames }));
  await game.shot('title');
  report('race', await startRace(game, { circuit, course }));
  await game.down('KeyW');
  await game.sleep(4000);
  report('throttle', await game.getState());
  await game.shot('throttle');
  // Brake tap with the wheel turned: the arcade drift entry.
  await game.down('KeyD');
  await game.tap('KeyS', 180);
  await game.sleep(1600);
  const drift = await game.getState();
  report('drift', drift);
  await game.shot('drift');
  await game.up('KeyD');
  await game.up('KeyW');
  console.log('fps', await game.fps());
  if (drift.speed < 20) throw new Error('the car did not get going');
}
