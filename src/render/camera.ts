/**
 * Chase-camera rig in the spirit of OutRun 2 and the PS2-era Auto Modellista.
 *
 * The spring acts on the camera's OFFSET from the car, not on its absolute position: a spring on the
 * absolute position would trail tens of metres behind at 350 km/h. The rig is anchored on the direction of
 * travel (blended with the road axis), so during a drift the car rotates inside the frame and shows its flank.
 *
 * Drift cinematic: once a drift is held, the chase cameras swing low and close to the OUTSIDE of the slide,
 * framing the rear three-quarter of the car off-centre with a slight zoom and a Dutch tilt, then glide back
 * when the drift ends. Transfers swing the camera across to the new outside.
 */
import * as THREE from 'three';

export interface CameraPreset {
  id: string;
  label: string;
  /** Metres behind the car centre along the anchor direction. */
  distance: number;
  /** Metres above the road. */
  height: number;
  /** NFS Underground-style approach: metres the camera closes in at top speed (subtle). */
  approach: number;
  /** Share of the height lost at top speed (the camera sinks toward the road). */
  sink: number;
  /** Metres of lag per m/s² of longitudinal acceleration (hard throttle pulls back, braking closes in). */
  surge: number;
  /** High-speed shake amplitude in metres (road rumble + buzz). */
  rumble: number;
  lookAhead: number;
  lookHeight: number;
  fovMin: number;
  fovMax: number;
  /** Spring natural frequency (rad/s) and damping ratio for the offset. */
  frequency: number;
  damping: number;
  /** Share of the anchor taken from the travel direction (rest from the road axis). */
  travelBlend: number;
  /** Maximum camera roll in radians, applied into the corner/drift. */
  roll: number;
  /** FOV punch on shifts and drift entry, degrees. */
  punch: number;
  /** Mounted on the body (bumper/hood) instead of chasing. */
  mounted?: boolean;
  /** Strength of the drift cinematic (0 = off) for this preset. */
  cinematic: number;
}

/**
 * Drift cinematic framing, applied at full blend. Reference composition: camera low (tail-light height) and
 * close on the outside of the slide, aimed ahead into the corner, so the car fills the lower outside corner of
 * the frame, cut by the screen edge, while the view keeps creeping in for as long as the drift is held.
 */
export const DRIFT_CINEMATIC = {
  /** Seconds a drift must be held before the camera starts to move. */
  delay: 0.3,
  /** Blend rates (1/s): in is slower than out so the move reads as deliberate. */
  rateIn: 2.6,
  rateOut: 3.0,
  /** Small orbit to the outside of the slide (radians); the car's own yaw already shows the outer flank. */
  orbit: 0.06,
  /** Distance (from the car centre) and height multipliers: closer and lower. */
  distanceScale: 0.74,
  heightScale: 0.6,
  /** Extra distance per unit sin(slip), metres: the tail swings toward the camera at big angles. */
  slipClearance: 0.8,
  /** Aim: shorter, nearly level and turned into the corner (radians) so the car sits in the lower outside corner. */
  lookAheadScale: 0.6,
  lookHeight: 1.0,
  lookTurn: 0.34,
  /** FOV zoom-in at full blend, plus a slow creep while the drift lasts (degrees, seconds). */
  zoom: 6,
  creepZoom: 4,
  creepTime: 3.5,
  /** Dutch tilt into the slide (radians). */
  tilt: 0.06,
  /** Slip (radians) that counts as a full-strength drift for the framing. */
  fullSlip: 0.42,
};

/**
 * Speed feel shared by every preset: FOV and approach follow a curve over this speed range (km/h), so the
 * view keeps widening near top speed instead of flattening out; the shake starts at `rumbleStart`.
 */
export const SPEED_FEEL = {
  startKmh: 40,
  fullKmh: 330,
  curve: 1.25,
  rumbleStart: 150,
  rumbleFull: 320,
  /**
   * NFS Underground-style speed shake: a small, fast rotational jitter of the view from `shakeStart` (km/h),
   * full at `shakeFull`. Angles in radians (pitch / yaw); rotation reads far better on screen than position.
   */
  shakeStart: 200,
  shakeFull: 330,
  shakePitch: 0.0042,
  shakeYaw: 0.0026,
  /** Hard-acceleration lag clamp (metres). */
  surgeMax: 0.7,
};

/** The high chase camera is the default view. */
export const DEFAULT_CAMERA = 'high';

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'outrun', label: 'OUTRUN', distance: 5.2, height: 2.0, approach: 0.45, sink: 0.12, surge: 0.05, rumble: 0.022,
    lookAhead: 10, lookHeight: 0.8, fovMin: 60, fovMax: 82, frequency: 9, damping: 1, travelBlend: 0.7, roll: 0, punch: 4, cinematic: 1,
  },
  {
    id: 'modellista', label: 'MODELLISTA', distance: 4.2, height: 1.4, approach: 0.3, sink: 0.1, surge: 0.045, rumble: 0.02,
    lookAhead: 9, lookHeight: 0.7, fovMin: 62, fovMax: 86, frequency: 7.5, damping: 0.72, travelBlend: 0.75, roll: 0.06, punch: 6, cinematic: 1,
  },
  {
    id: 'high', label: 'ALTA', distance: 8.5, height: 4.2, approach: 1.9, sink: 0.14, surge: 0.08, rumble: 0.032,
    lookAhead: 14, lookHeight: 0.6, fovMin: 56, fovMax: 70, frequency: 8, damping: 1, travelBlend: 0.6, roll: 0, punch: 3, cinematic: 0.55,
  },
  {
    id: 'bumper', label: 'CAPÔ', distance: -2.4, height: 1.03, approach: 0, sink: 0, surge: 0, rumble: 0.012,
    lookAhead: 35, lookHeight: 1.9, fovMin: 70, fovMax: 92, frequency: 30, damping: 1, travelBlend: 0.15, roll: 0, punch: 4, mounted: true, cinematic: 0,
  },
];

/** 0..1 speed-feel curve (see SPEED_FEEL). */
export function speedFeel(speedKmh: number): number {
  const t = Math.min(1, Math.max(0, (speedKmh - SPEED_FEEL.startKmh) / (SPEED_FEEL.fullKmh - SPEED_FEEL.startKmh)));
  return t ** SPEED_FEEL.curve;
}

export interface ChaseInput {
  /** Interpolated car position on the road surface. */
  position: THREE.Vector3;
  /** Body yaw (Three.js rotation.y). */
  bodyYaw: number;
  /** Direction of travel as a yaw angle. */
  travelYaw: number;
  /** Road heading at the car. */
  roadYaw: number;
  /** Road grade (dy/ds), so the look-at point follows climbs. */
  grade: number;
  speedKmh: number;
  /** Filtered longitudinal acceleration (m/s²), for the surge. */
  accel?: number;
  /** Right-positive drift angle in radians, for roll. */
  slip: number;
  /** Right-positive steering −1..1. */
  steering: number;
  /** Drift state, for the drift cinematic. */
  drifting?: boolean;
  driftTime?: number;
}

/**
 * Gear shift kick (arcade NFS): every gear change gives the view a short pitch jolt — it nods back on an upshift
 * (the car squats and surges) and forward on a downshift — plus a small pull back. A stiff, underdamped spring
 * (about 2.6 Hz) settles it in a third of a second.
 */
export const SHIFT_KICK = { stiffness: 270, damping: 15, impulse: 0.34, perfect: 1.45, down: -0.6, maxAngle: 0.035, pullBack: 3.5 };

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const UP = new THREE.Vector3(0, 1, 0);

export function createChaseRig() {
  const offset = new THREE.Vector3();
  const offsetVelocity = new THREE.Vector3();
  const lookOffset = new THREE.Vector3();
  const lookVelocity = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const target = new THREE.Vector3();
  const shakeOffset = new THREE.Vector3();
  let anchorYaw = 0;
  let roll = 0;
  let punch = 0;
  let kick = 0;
  let kickVelocity = 0;
  let shake = 0;
  let shakeTime = 0;
  let surge = 0;
  const jitter = new THREE.Vector3();
  let initialized = false;
  let presetIndex = 0;
  let cinematicEnabled = true;
  /** 0..1 blend of the drift cinematic and its signed side (−1 = slide to the left). */
  let cine = 0;
  let cineSide = 0;

  function springStep(value: THREE.Vector3, velocity: THREE.Vector3, goal: THREE.Vector3, frequency: number, damping: number, dt: number): void {
    // Semi-implicit Euler in small substeps: stable for any frame time we accept (≤ 55 ms).
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      velocity.x += (frequency * frequency * (goal.x - value.x) - 2 * damping * frequency * velocity.x) * h;
      velocity.y += (frequency * frequency * (goal.y - value.y) - 2 * damping * frequency * velocity.y) * h;
      velocity.z += (frequency * frequency * (goal.z - value.z) - 2 * damping * frequency * velocity.z) * h;
      value.addScaledVector(velocity, h);
    }
  }

  return {
    get preset(): CameraPreset { return CAMERA_PRESETS[presetIndex]; },
    get presetIndex() { return presetIndex; },
    setPreset(index: number) {
      presetIndex = ((index % CAMERA_PRESETS.length) + CAMERA_PRESETS.length) % CAMERA_PRESETS.length;
      initialized = false;
    },
    reset() { initialized = false; shake = 0; punch = 0; kick = 0; kickVelocity = 0; cine = 0; cineSide = 0; surge = 0; },
    get cinematic() { return cine; },
    setCinematic(enabled: boolean) { cinematicEnabled = enabled; },
    addShake(amount: number) { shake = Math.min(1.2, shake + amount); },
    addPunch(amount = 1) { punch = Math.min(1.5, punch + amount); },
    /** Gear change jolt: `up` for an upshift (stronger on a perfect shift), otherwise a softer forward nod. */
    addShiftKick(up: boolean, perfect = false) {
      kickVelocity += SHIFT_KICK.impulse * (up ? (perfect ? SHIFT_KICK.perfect : 1) : SHIFT_KICK.down);
    },
    get shiftKick() { return kick; },
    update(camera: THREE.PerspectiveCamera, input: ChaseInput, dt: number): void {
      const preset = CAMERA_PRESETS[presetIndex];
      const speedRatio = THREE.MathUtils.clamp(input.speedKmh / 350, 0, 1.1);
      const feel = speedFeel(input.speedKmh);
      const surgeGoal = THREE.MathUtils.clamp((input.accel ?? 0) * preset.surge, -SPEED_FEEL.surgeMax * 0.6, SPEED_FEEL.surgeMax);
      surge += (surgeGoal - surge) * (1 - Math.exp(-3 * dt));
      // Drift cinematic blend: wait for a held drift, ease in, ease out when it ends.
      const held = !!input.drifting && (input.driftTime ?? 0) >= DRIFT_CINEMATIC.delay && input.speedKmh > 70;
      const strength = THREE.MathUtils.clamp(Math.abs(input.slip) / DRIFT_CINEMATIC.fullSlip, 0.55, 1);
      const cineGoal = cinematicEnabled && held ? strength * preset.cinematic : 0;
      cine += (cineGoal - cine) * (1 - Math.exp(-(cineGoal > cine ? DRIFT_CINEMATIC.rateIn : DRIFT_CINEMATIC.rateOut) * dt));
      if (!initialized) cine = cineGoal;
      if (held && Math.abs(input.slip) > 0.05) cineSide += (Math.sign(input.slip) - cineSide) * (1 - Math.exp(-5 * dt));
      const blend = cine * cine * (3 - 2 * cine);
      // Anchor yaw: mostly the travel direction, partly the road axis, eased so it never snaps.
      const goalYaw = input.roadYaw + wrap(input.travelYaw - input.roadYaw) * preset.travelBlend;
      if (!initialized) anchorYaw = goalYaw;
      else anchorYaw += wrap(goalYaw - anchorYaw) * (1 - Math.exp(-10 * dt));

      if (preset.mounted) {
        const forwardX = Math.sin(input.bodyYaw);
        const forwardZ = Math.cos(input.bodyYaw);
        camera.position.set(input.position.x + forwardX * -preset.distance, input.position.y + preset.height, input.position.z + forwardZ * -preset.distance);
        const lookYaw = input.bodyYaw + wrap(input.travelYaw - input.bodyYaw) * 0.35;
        target.set(input.position.x + Math.sin(lookYaw) * preset.lookAhead, input.position.y + preset.lookHeight + input.grade * preset.lookAhead, input.position.z + Math.cos(lookYaw) * preset.lookAhead);
      } else {
        // NFS Underground-style: a subtle approach and sink at speed while the FOV widens (the car stays big,
        // the world stretches), plus a surge that lags on hard acceleration.
        const back = (preset.distance - preset.approach * feel + surge) * THREE.MathUtils.lerp(1, DRIFT_CINEMATIC.distanceScale, blend)
          + DRIFT_CINEMATIC.slipClearance * Math.abs(Math.sin(input.slip)) * blend;
        const height = preset.height * (1 - preset.sink * feel) * THREE.MathUtils.lerp(1, DRIFT_CINEMATIC.heightScale, blend);
        // Positive orbit swings the camera to the driver's right; a slide to the left (slip < 0) puts it there.
        const orbitYaw = anchorYaw - cineSide * DRIFT_CINEMATIC.orbit * blend;
        desired.set(-Math.sin(orbitYaw) * back, height, -Math.cos(orbitYaw) * back);
        const lookAhead = preset.lookAhead * THREE.MathUtils.lerp(1, DRIFT_CINEMATIC.lookAheadScale, blend);
        const lookHeight = THREE.MathUtils.lerp(preset.lookHeight, DRIFT_CINEMATIC.lookHeight, blend);
        // Aim into the corner: yaw grows to the left, so a slide to the right (side +1) turns the aim right.
        const lookYaw = anchorYaw - cineSide * DRIFT_CINEMATIC.lookTurn * blend;
        desiredLook.set(Math.sin(lookYaw) * lookAhead, lookHeight + input.grade * lookAhead, Math.cos(lookYaw) * lookAhead);
        if (!initialized) {
          offset.copy(desired); offsetVelocity.set(0, 0, 0);
          lookOffset.copy(desiredLook); lookVelocity.set(0, 0, 0);
        } else {
          springStep(offset, offsetVelocity, desired, preset.frequency, preset.damping, dt);
          springStep(lookOffset, lookVelocity, desiredLook, preset.frequency * 1.3, 1, dt);
        }
        camera.position.copy(input.position).add(offset);
        target.copy(input.position).add(lookOffset);
      }

      // Shake: impacts (decaying) plus a light high-speed shake — a slow road wobble and a fine buzz.
      shakeTime += dt;
      const rumble = THREE.MathUtils.smoothstep(input.speedKmh, SPEED_FEEL.rumbleStart, SPEED_FEEL.rumbleFull) * preset.rumble;
      const impact = shake * 0.35;
      if (impact + rumble > 1e-4) {
        const t = shakeTime;
        shakeOffset.set(
          Math.sin(t * 47.3) * 0.6 + Math.sin(t * 89.1) * 0.4,
          Math.sin(t * 61.7) * 0.5 + Math.sin(t * 113.9) * 0.3,
          0,
        ).multiplyScalar(impact);
        jitter.set(
          Math.sin(t * 5.3) * 0.45 + Math.sin(t * 8.9 + 1.3) * 0.3 + Math.sin(t * 41.7) * 0.18,
          Math.sin(t * 6.7 + 0.4) * 0.4 + Math.sin(t * 11.3) * 0.3 + Math.sin(t * 53.1) * 0.22,
          0,
        ).multiplyScalar(rumble);
        camera.position.add(shakeOffset).add(jitter);
        target.addScaledVector(jitter, 0.35);
      }
      shake *= Math.exp(-5.5 * dt);

      // Roll into the corner / drift (MODELLISTA), eased.
      const rollGoal = -preset.roll * THREE.MathUtils.clamp(input.slip * 1.6 + input.steering * 0.5 * speedRatio, -1, 1)
        - cineSide * DRIFT_CINEMATIC.tilt * blend;
      roll += (rollGoal - roll) * (1 - Math.exp(-6 * dt));
      camera.up.copy(UP);
      camera.lookAt(target);
      if (Math.abs(roll) > 1e-4) camera.rotateZ(roll);
      // Speed shake (NFSU): uneven sums of fast sines so it buzzes without a visible rhythm; eased in by speed.
      const speedShake = THREE.MathUtils.smoothstep(input.speedKmh, SPEED_FEEL.shakeStart, SPEED_FEEL.shakeFull);
      if (speedShake > 1e-3 && preset.rumble > 0) {
        const t = shakeTime;
        const scale = speedShake * speedShake * (preset.rumble / 0.022);
        camera.rotateX((Math.sin(t * 71.3) * 0.5 + Math.sin(t * 113.7 + 0.7) * 0.32 + Math.sin(t * 23.9 + 2.1) * 0.18) * SPEED_FEEL.shakePitch * scale);
        camera.rotateY((Math.sin(t * 83.1 + 1.1) * 0.55 + Math.sin(t * 131.3) * 0.28 + Math.sin(t * 29.3 + 0.4) * 0.17) * SPEED_FEEL.shakeYaw * scale);
      }

      // Gear shift kick: integrate the spring in small steps, then nod the view and pull it back a little.
      const kickSteps = Math.max(1, Math.ceil(dt / (1 / 240)));
      for (let i = 0; i < kickSteps; i++) {
        const h = dt / kickSteps;
        kickVelocity += (-SHIFT_KICK.stiffness * kick - SHIFT_KICK.damping * kickVelocity) * h;
        kick = THREE.MathUtils.clamp(kick + kickVelocity * h, -SHIFT_KICK.maxAngle, SHIFT_KICK.maxAngle);
      }
      if (Math.abs(kick) > 1e-5 && !preset.mounted) {
        camera.rotateX(kick);
        camera.translateZ(Math.max(0, kick) * SHIFT_KICK.pullBack);
      } else if (Math.abs(kick) > 1e-5) camera.rotateX(kick * 0.6);

      punch *= Math.exp(-4 * dt);
      const creep = THREE.MathUtils.clamp(((input.driftTime ?? 0) - DRIFT_CINEMATIC.delay) / DRIFT_CINEMATIC.creepTime, 0, 1);
      const zoom = (DRIFT_CINEMATIC.zoom + DRIFT_CINEMATIC.creepZoom * creep) * blend;
      const fov = THREE.MathUtils.lerp(preset.fovMin, preset.fovMax, feel) + punch * preset.punch - zoom;
      camera.fov = initialized ? THREE.MathUtils.lerp(camera.fov, fov, 1 - Math.exp(-6 * dt)) : fov;
      camera.updateProjectionMatrix();
      initialized = true;
    },
  };
}

export type ChaseRig = ReturnType<typeof createChaseRig>;

/** Goal photo camera, around the car's own body: ahead (+) / behind, right (+) / left, height, aim height, lens. */
export interface CoverShot { along: number; side: number; height: number; look: number; fov: number }
/**
 * A random photographer for the goal photo (same seed, same shot). Anywhere around the car except straight
 * behind it, where the drift smoke trail would fill the lens; mostly low, now and then from up high.
 */
export function coverShotFor(seed: number): CoverShot {
  const pick = (index: number): number => { const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453; return x - Math.floor(x); };
  const angle = THREE.MathUtils.degToRad(-130 + pick(1) * 260);
  const fov = 30 + pick(2) * 12;
  const high = pick(4) < 0.2;
  // Far enough to keep the whole car in the portrait crop (longer lenses stand further back, so do high shots).
  const range = 6.2 + pick(3) * 2 + (42 - fov) * 0.14 + (high ? 1.2 : 0);
  return {
    along: Math.cos(angle) * range,
    side: Math.sin(angle) * range,
    height: high ? 2.8 + pick(5) * 1.2 : 0.45 + pick(5) * 1.5,
    look: 0.45 + pick(6) * 0.2,
    fov,
  };
}
