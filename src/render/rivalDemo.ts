/**
 * The RIVAL SELECT demo (R264): behind the board, the chosen rival's own car shows how it drives. It takes turns
 * between a grip run down the road (weaving gently between the lanes) and a drift swinging from side to side in its
 * smoke, and now and then, rarely, a stretch up on two wheels. Each act eases into the next.
 *
 * Pure and seeded (no Math.random): the renderer turns the pose into the car on the road (src/renderer.ts).
 */
export const RIVAL_DEMO = {
  /** Grip run: how long (s, min..max), speed (m/s), lateral weave (m) and its period (s). */
  drive: { seconds: [4.5, 6] as const, speed: 36, sway: 1.5, period: 6 },
  /** Drift: how long, speed, peak slip angle (rad) and the side-to-side period (s). */
  drift: { seconds: [5.2, 6.8] as const, speed: 25, angle: 0.62, period: 3.4 },
  /** Two wheels: how long, speed, and the chance it takes the place of a grip run (rare). */
  two: { seconds: [3.4, 4.2] as const, speed: 26, chance: 0.16 },
  /** Acts before two wheels can first come up, and acts between two of them. */
  twoAfter: 2,
  twoGap: 4,
  /** Seconds to ease from one act into the next. */
  blend: 0.8,
  /** Slip angle (rad) past which the car counts as drifting (smoke). */
  drifting: 0.12,
} as const;

export type DemoAct = 'drive' | 'drift' | 'two';

export interface RivalDemo {
  act: DemoAct;
  previous: DemoAct;
  /** Seconds into this act, and how long it lasts. */
  time: number;
  length: number;
  /** Acts played so far, and the act count at the last two-wheel stretch. */
  count: number;
  lastTwo: number;
  /** The side it leans to on two wheels (right positive). */
  side: 1 | -1;
  /** Metres covered since the start (the renderer loops it on the road). */
  distance: number;
  /** Pose of the previous act as it ended (eased out of over RIVAL_DEMO.blend). */
  from: ActPose;
  rng: number;
  /** The next act, when one was asked for (debug screenshots). */
  forced: DemoAct | null;
}

interface ActPose { lateral: number; slip: number; steering: number; speed: number; lean: number }

export interface DemoPose extends ActPose {
  act: DemoAct;
  /** Metres covered since the start. */
  distance: number;
  /** Sideways enough for smoke. */
  drifting: boolean;
}

function random(demo: RivalDemo): number {
  let x = demo.rng;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  demo.rng = x;
  return x / 4294967296;
}

const smooth = (edge0: number, edge1: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function lengthOf(act: DemoAct, roll: number): number {
  const [low, high] = RIVAL_DEMO[act].seconds;
  return low + (high - low) * roll;
}

/** The act after `previous`: drift after a grip run or two wheels; after a drift, a grip run or (rarely) two wheels. */
export function nextAct(previous: DemoAct, roll: number, count: number, lastTwo: number): DemoAct {
  if (previous !== 'drift') return 'drift';
  const allowed = count >= RIVAL_DEMO.twoAfter && count - lastTwo >= RIVAL_DEMO.twoGap;
  return allowed && roll < RIVAL_DEMO.two.chance ? 'two' : 'drive';
}

export function createRivalDemo(seed = 1): RivalDemo {
  const demo: RivalDemo = {
    act: 'drive', previous: 'drive', time: 0, length: 0, count: 0, lastTwo: -Infinity, side: 1, distance: 0,
    from: { lateral: 0, slip: 0, steering: 0, speed: RIVAL_DEMO.drive.speed, lean: 0 }, rng: (seed >>> 0) || 0x2545f491, forced: null,
  };
  demo.length = lengthOf('drive', random(demo));
  return demo;
}

/** The pose an act holds `time` seconds in (before easing from the previous one). */
function actPose(demo: RivalDemo, act: DemoAct, time: number, length: number): ActPose {
  if (act === 'drift') {
    const { angle, period, speed } = RIVAL_DEMO.drift;
    // Swinging side to side (a feint, then the slide the other way), straight at both ends of the act.
    const envelope = smooth(0, 0.7, time) * smooth(0, 0.7, length - time);
    const phase = Math.sin((Math.PI * 2 * time) / period);
    return { lateral: -1.8 * Math.cos((Math.PI * 2 * time) / period) * envelope, slip: angle * phase * envelope, steering: -0.55 * phase * envelope, speed, lean: 0 };
  }
  if (act === 'two') {
    // Up on two wheels quickly, held with a slight sway, then back down before the act ends.
    const lean = smooth(0, 0.35, time) * smooth(0, 0.35, length - time);
    const sway = 0.04 * Math.sin(time * 5.3);
    return { lateral: demo.side * 0.6 * lean, slip: 0, steering: demo.side * 0.08 * lean, speed: RIVAL_DEMO.two.speed, lean: demo.side * Math.min(1, lean * (1 + sway)) };
  }
  const { sway, period, speed } = RIVAL_DEMO.drive;
  const omega = (Math.PI * 2) / period;
  // Weaving between the lanes: the nose points along the swerve (slip is the yaw off the road heading).
  const lateral = sway * Math.sin(omega * time);
  const across = sway * omega * Math.cos(omega * time);
  return { lateral, slip: -Math.atan2(across, speed) * 0.8, steering: -across / speed * 1.6, speed, lean: 0 };
}

/** End the act now and play `act` next (debug: screenshots of a rare two-wheel run). */
export function forceAct(demo: RivalDemo, act: DemoAct): void {
  demo.forced = act;
  demo.time = demo.length;
}

/** Advance the demo by `dt` seconds: the act changes when its time is up; the pose eases out of the last act. */
export function stepRivalDemo(demo: RivalDemo, dt: number): DemoPose {
  demo.time += Math.max(0, dt);
  if (demo.time >= demo.length) {
    demo.from = actPose(demo, demo.act, demo.length, demo.length);
    demo.previous = demo.act;
    demo.count++;
    demo.act = demo.forced ?? nextAct(demo.previous, random(demo), demo.count, demo.lastTwo);
    demo.forced = null;
    if (demo.act === 'two') { demo.lastTwo = demo.count; demo.side = random(demo) < 0.5 ? -1 : 1; }
    demo.time = Math.min(demo.time - demo.length, 0.05);
    demo.length = lengthOf(demo.act, random(demo));
  }
  const now = actPose(demo, demo.act, demo.time, demo.length);
  const w = demo.count === 0 ? 1 : smooth(0, RIVAL_DEMO.blend, demo.time);
  const mix = (a: number, b: number) => a + (b - a) * w;
  const pose: ActPose = {
    lateral: mix(demo.from.lateral, now.lateral),
    slip: mix(demo.from.slip, now.slip),
    steering: mix(demo.from.steering, now.steering),
    speed: mix(demo.from.speed, now.speed),
    lean: demo.act === 'two' ? now.lean : mix(demo.from.lean, 0),
  };
  demo.distance += pose.speed * Math.max(0, dt);
  return { ...pose, act: demo.act, distance: demo.distance, drifting: Math.abs(pose.slip) > RIVAL_DEMO.drifting };
}
