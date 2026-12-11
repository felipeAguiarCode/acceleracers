/**
 * Headlight beams (R253): what the lamps do to the night in front of a car, on top of the scene's one spot lamp.
 *
 * - Two soft light shafts, one from each lamp (the car's own lamp point, `carLights.ts`), aimed a little down at
 *   the road some 20 m ahead: a haze that is brightest on the beam's axis and near the lamp and dies away with the
 *   distance, never a hard-edged solid. Each shaft is a strip along the beam's axis that turns about it to face
 *   the camera (as the tail light trails do), shaded with a gaussian across, so it reads as a volume from behind,
 *   from the side and from the front alike; it fades out near the camera so one passing over the lens never washes
 *   the screen. They hang under the car's body group, so they follow its pitch, roll and yaw (a drift swings them
 *   across the road).
 * - A pool of light on the asphalt: a small strip laid on the road surface each frame along the car's heading,
 *   with two overlapping lobes (one per lamp) that open up and fade with the distance; it follows the slope of
 *   the road and fades off the tarmac, so it never floats over a drop or cuts into a bank.
 *
 * Cool white (the street lamps' pools are sodium orange: the cars' own light must not read as one of them). No
 * light objects (the scene's light count never changes, so no material recompiles), two draw calls a car, a few
 * dozen vertices updated per frame.
 */
import * as THREE from 'three';
import type { VehicleEdit } from '../content/catalog';
import { mirrorLamp } from './vehicleOptics';
import type { LampPoint } from '../carLights';

export const HEAD_BEAMS = {
  /** Shaft length (m), half-width at the lamp and at the far end (m). */
  length: 18,
  width: 0.12,
  spread: 1.9,
  /** Where the beam axis meets the road ahead of the lamp (m), and its outward toe (rad). */
  aim: 22,
  toe: 0.025,
  /** Shaft haze at full strength (additive). */
  haze: 0.2,
  /** Road pool: first and last metre ahead of the nose, rows and columns of the strip, half-width (m). */
  poolNear: 0.4,
  poolFar: 34,
  rows: 16,
  columns: 11,
  poolHalfWidth: 5.2,
  /** Pool brightness at full strength (additive) and the lamp colour. */
  pool: 0.5,
  color: 0xe9f0ff,
  /** Height over the road surface (m) of the pool strip. */
  lift: 0.035,
};

/**
 * Brightness of the road pool (0..1 before the strength) at `across` metres from the car's axis and `ahead`
 * metres in front of the nose, for lamps `lampX` metres either side of the axis: two lobes that widen with the
 * distance, dark right under the bumper, brightest a few metres ahead and dimming smoothly on to the far end.
 */
export function poolBrightness(across: number, ahead: number, lampX: number): number {
  const width = 0.45 + ahead * 0.16;
  const lobe = (x: number) => Math.exp(-(((across - x) / width) ** 2));
  const rise = smooth(0.1, 3.2, ahead);
  const dim = Math.exp(-ahead / 13);
  const fade = 1 - smooth(HEAD_BEAMS.poolFar * 0.45, HEAD_BEAMS.poolFar, ahead);
  return Math.min(1, (lobe(lampX) + lobe(-lampX)) * 0.7) * rise * dim * fade * 1.35;
}

/** Share of the pool kept at `lateral` metres from the road's centreline: all of it on the tarmac, none past the shoulder. */
export function poolOnRoad(lateral: number, roadHalfWidth: number, shoulderHalfWidth: number): number {
  return 1 - smooth(roadHalfWidth + 0.3, Math.max(roadHalfWidth + 0.6, shoulderHalfWidth + 0.4), Math.abs(lateral));
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Where the car is this frame, for the road pool (the shafts ride on the body group). */
export interface BeamPose {
  /** World position of the car's ground point and its horizontal heading (yaw about +Y, +Z forward at 0). */
  position: THREE.Vector3;
  yaw: number;
  /** Distance along the course and lateral offset (right-positive) of the car, and the road's heading there. */
  distance: number;
  lateral: number;
  roadHeading: number;
  /** Road height at a course distance (the road is flat across). */
  heightAt: (distance: number) => number;
  roadHalfWidth: number;
  shoulderHalfWidth: number;
}

export interface HeadBeams {
  /** The two shafts: add to the car's body group (car space). */
  readonly cones: THREE.Group;
  /** The road pool: add to the scene (world space). */
  readonly pool: THREE.Mesh;
  /** Place the shafts on the car's lamps and set where the pool starts (the nose, m ahead of the car's centre). */
  setLamps(lamp: LampPoint, nose: number, cool: boolean, edit?: Pick<VehicleEdit, 'frontRight' | 'lighting'>): void;
  /** Strength 0..1 (night × lamps on); 0 hides everything. Without a pose (off the road) only the shafts show. */
  update(strength: number, camera: THREE.Camera, pose: BeamPose | null): void;
  dispose(): void;
}

const SHAFT_VERTEX = /* glsl */ `
  attribute vec3 beam; // x: 0 at the lamp .. 1 at the far end, y: -1..1 across, z: -1 right lamp / +1 left lamp
  uniform vec3 lamp;
  uniform vec3 rightLamp;
  uniform vec3 rightAxis;
  uniform vec3 axis;   // the left lamp's beam direction (unit); mirrored likewise
  uniform vec3 cameraLocal;
  uniform float beamLength;
  uniform vec2 widths;
  varying vec2 vBeam;
  varying float vDepth;
  void main() {
    vec3 origin = beam.z > 0.0 ? lamp : rightLamp;
    vec3 direction = beam.z > 0.0 ? axis : rightAxis;
    vec3 p = origin + direction * beamLength * beam.x;
    // Turn about the axis to face the camera.
    vec3 across = cross(direction, cameraLocal - p);
    float size = length(across);
    across = size > 1e-4 ? across / size : vec3(1.0, 0.0, 0.0);
    p += across * mix(widths.x, widths.y, beam.x) * beam.y;
    vBeam = beam.xy;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const SHAFT_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying vec2 vBeam;
  varying float vDepth;
  void main() {
    float t = clamp(vBeam.x, 0.0, 1.0);
    float along = smoothstep(0.0, 0.04, t) * pow(1.0 - t, 1.6);
    float core = exp(-vBeam.y * vBeam.y * 3.2);
    float nearCamera = smoothstep(1.0, 4.5, vDepth);
    gl_FragColor = vec4(color * (strength * along * core * nearCamera), 1.0);
  }
`;

const POOL_VERTEX = /* glsl */ `
  attribute float glow;
  varying float vGlow;
  void main() {
    vGlow = glow;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POOL_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying float vGlow;
  void main() {
    gl_FragColor = vec4(color * (vGlow * strength), 1.0);
  }
`;

/** Rows along each shaft (the camera-facing turn is per vertex, so a few rows keep it straight on screen). */
const SHAFT_ROWS = 10;

export function createHeadBeams(): HeadBeams {
  const color = new THREE.Color(HEAD_BEAMS.color);
  // Shafts: two strips (right and left lamp), rows along the axis × two edges across.
  const beam: number[] = [];
  const shaftIndex: number[] = [];
  for (const side of [-1, 1]) {
    const base = beam.length / 3;
    for (let r = 0; r <= SHAFT_ROWS; r++) {
      const t = (r / SHAFT_ROWS) ** 1.4;
      beam.push(t, -1, side, t, 1, side);
    }
    for (let r = 0; r < SHAFT_ROWS; r++) {
      const a = base + r * 2;
      shaftIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const shaftGeometry = new THREE.BufferGeometry();
  // `position` is required by three (bounds, the draw range); the shader builds the real one from `beam`.
  shaftGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(beam.length), 3));
  shaftGeometry.setAttribute('beam', new THREE.BufferAttribute(new Float32Array(beam), 3));
  shaftGeometry.setIndex(shaftIndex);
  const shaftMaterial = new THREE.ShaderMaterial({
    uniforms: {
      color: { value: color },
      strength: { value: 0 },
      lamp: { value: new THREE.Vector3(0.6, 0.62, 2) },
      rightLamp: { value: new THREE.Vector3(-0.6, 0.62, 2) },
      rightAxis: { value: new THREE.Vector3(0, 0, 1) },
      axis: { value: new THREE.Vector3(0, 0, 1) },
      cameraLocal: { value: new THREE.Vector3() },
      beamLength: { value: HEAD_BEAMS.length },
      widths: { value: new THREE.Vector2(HEAD_BEAMS.width, HEAD_BEAMS.spread) },
    },
    vertexShader: SHAFT_VERTEX,
    fragmentShader: SHAFT_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const shafts = new THREE.Mesh(shaftGeometry, shaftMaterial);
  shafts.frustumCulled = false;
  shafts.renderOrder = 2;
  const cones = new THREE.Group();
  cones.name = 'head-beams';
  cones.add(shafts);
  cones.visible = false;

  // Pool strip: rows ahead × columns across, positions and glow rewritten each frame.
  const { rows, columns } = HEAD_BEAMS;
  const positions = new Float32Array(rows * columns * 3);
  const glow = new Float32Array(rows * columns);
  const poolGeometry = new THREE.BufferGeometry();
  poolGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  poolGeometry.setAttribute('glow', new THREE.BufferAttribute(glow, 1).setUsage(THREE.DynamicDrawUsage));
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = r * columns + c;
      // Counter-clockwise seen from above (columns run to the driver's right, rows ahead): faces up.
      index.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
    }
  }
  poolGeometry.setIndex(index);
  const poolMaterial = new THREE.ShaderMaterial({
    uniforms: { color: { value: color }, strength: { value: 0 } },
    vertexShader: POOL_VERTEX,
    fragmentShader: POOL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pool = new THREE.Mesh(poolGeometry, poolMaterial);
  pool.name = 'head-beam-pool';
  pool.frustumCulled = false;
  pool.renderOrder = 1;
  pool.visible = false;

  let lampX = 0.6;
  let nose = 2.2;

  let gain = 1;
  let poolOffset = 0;
  function setLamps(lamp: LampPoint, noseAhead: number, cool: boolean, edit?: Pick<VehicleEdit, 'frontRight' | 'lighting'>): void {
    const right = edit?.frontRight ?? mirrorLamp(lamp);
    gain = (edit?.lighting?.frontIntensity ?? 1) * (edit?.lighting?.beamIntensity ?? 1);
    poolOffset = (lamp[0] + right[0]) / 2;
    lampX = (lamp[0] - right[0]) / 2;
    nose = noseAhead;
    color.set(edit?.lighting?.frontColor ?? (cool ? HEAD_BEAMS.color : '#fff0d9'));
    shaftMaterial.uniforms.beamLength.value = HEAD_BEAMS.length * (cool ? 1 : 0.86);
    shaftMaterial.uniforms.widths.value.set(HEAD_BEAMS.width, HEAD_BEAMS.spread * (cool ? 0.9 : 1.12));
    shaftMaterial.uniforms.lamp.value.set(lamp[0], lamp[1], lamp[2] + 0.02);
    shaftMaterial.uniforms.rightLamp.value.set(right[0], right[1], right[2]+0.02);
    const rightPitch = Math.atan2(right[1], HEAD_BEAMS.aim);
    shaftMaterial.uniforms.rightAxis.value.set(-Math.sin(HEAD_BEAMS.toe)*Math.cos(rightPitch), -Math.sin(rightPitch), Math.cos(HEAD_BEAMS.toe)*Math.cos(rightPitch));
    // Down at the road `aim` m ahead, toed out a touch, like a real low beam.
    const pitch = Math.atan2(lamp[1], HEAD_BEAMS.aim);
    shaftMaterial.uniforms.axis.value.set(Math.sin(HEAD_BEAMS.toe) * Math.cos(pitch), -Math.sin(pitch), Math.cos(HEAD_BEAMS.toe) * Math.cos(pitch)).normalize();
  }

  const forward = new THREE.Vector2();
  const roadForward = new THREE.Vector2();
  const roadRight = new THREE.Vector2();
  function update(strength: number, camera: THREE.Camera, pose: BeamPose | null): void {
    strength *= gain;
    const on = strength > 0.01;
    cones.visible = on;
    pool.visible = on && pose !== null;
    if (!on) return;
    shaftMaterial.uniforms.strength.value = HEAD_BEAMS.haze * strength;
    cones.updateWorldMatrix(true, false);
    cones.worldToLocal(shaftMaterial.uniforms.cameraLocal.value.copy(camera.position));
    if (!pose) return;
    poolMaterial.uniforms.strength.value = HEAD_BEAMS.pool * strength;
    forward.set(Math.sin(pose.yaw), Math.cos(pose.yaw));
    roadForward.set(Math.sin(pose.roadHeading), Math.cos(pose.roadHeading));
    // Right of the driver (forward × up), as the track's `right`.
    roadRight.set(-roadForward.y, roadForward.x);
    const rightX = -forward.y;
    const rightZ = forward.x;
    for (let r = 0; r < rows; r++) {
      const ahead = HEAD_BEAMS.poolNear + (HEAD_BEAMS.poolFar - HEAD_BEAMS.poolNear) * (r / (rows - 1)) ** 1.35;
      const width = Math.min(HEAD_BEAMS.poolHalfWidth, 1.4 + ahead * 0.25);
      for (let c = 0; c < columns; c++) {
        const across = -width + (2 * width * c) / (columns - 1);
        const dx = forward.x * (nose + ahead) + rightX * across;
        const dz = forward.y * (nose + ahead) + rightZ * across;
        // Course distance and lateral offset of this point (the road is close enough to straight over 35 m).
        const distance = pose.distance + dx * roadForward.x + dz * roadForward.y;
        const lateral = pose.lateral + dx * roadRight.x + dz * roadRight.y;
        const i = r * columns + c;
        positions[i * 3] = pose.position.x + dx;
        positions[i * 3 + 1] = pose.heightAt(distance) + HEAD_BEAMS.lift;
        positions[i * 3 + 2] = pose.position.z + dz;
        // Symmetric lamps either side of the axis; the strip's own edges fade so it never shows a border.
        const edge = 1 - smooth(0.55, 1, Math.abs(across) / width);
        glow[i] = poolBrightness(across + poolOffset, ahead, lampX) * edge * poolOnRoad(lateral, pose.roadHalfWidth, pose.shoulderHalfWidth);
      }
    }
    poolGeometry.attributes.position.needsUpdate = true;
    poolGeometry.attributes.glow.needsUpdate = true;
  }

  return {
    cones,
    pool,
    setLamps,
    update,
    dispose() {
      shaftGeometry.dispose();
      shaftMaterial.dispose();
      poolGeometry.dispose();
      poolMaterial.dispose();
    },
  };
}
