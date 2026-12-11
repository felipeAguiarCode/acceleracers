import * as THREE from 'three';
import type { CameraMount, Keyframe, Point } from './catalog';

export type CameraFrame = Omit<Keyframe, 'time'>;
const up = new THREE.Vector3(0, 1, 0);
const vector = new THREE.Vector3(),
  direction = new THREE.Vector3(),
  target = new THREE.Vector3();
const quaternion = new THREE.Quaternion(),
  inverse = new THREE.Quaternion();
const sight = new THREE.PerspectiveCamera();

// Camera paths are stored in the vehicle's yaw frame, independent of its place on the track.
export function captureCamera(
  camera: THREE.PerspectiveCamera,
  anchor: THREE.Vector3,
  yaw: number,
): CameraFrame {
  const position = vector.copy(camera.position).sub(anchor).applyAxisAngle(up, -yaw).toArray() as Point;
  camera.getWorldDirection(direction);
  sight.position.copy(camera.position);
  sight.lookAt(target.copy(camera.position).add(direction));
  quaternion.copy(sight.quaternion).invert().multiply(camera.quaternion);
  const roll = 2 * Math.atan2(quaternion.z, quaternion.w);
  target.copy(camera.position).addScaledVector(direction, 10).sub(anchor).applyAxisAngle(up, -yaw);
  return { position, target: target.toArray() as Point, fov: camera.fov, roll };
}

export const clipFadeOut = 0.25;
export function clipWeight(time: number, lastKey: number): number {
  return THREE.MathUtils.clamp(Math.min(time / 0.2, (lastKey + clipFadeOut - time) / clipFadeOut), 0, 1);
}

export function createClipSampler() {
  const from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    aim = new THREE.PerspectiveCamera();
  return (
    camera: THREE.PerspectiveCamera,
    frames: readonly Keyframe[],
    time: number,
    anchor: THREE.Vector3,
    yaw: number,
    weight = 1,
  ) => {
    if (!frames.length || weight <= 0) return;
    const index = frames.findIndex((k) => k.time >= time);
    const b = frames[index < 0 ? frames.length - 1 : index],
      a = index > 0 ? frames[index - 1] : b;
    const mix = b.time > a.time ? THREE.MathUtils.smoothstep(time, a.time, b.time) : 0;
    const sample = (field: 'position' | 'target') =>
      from.fromArray(a[field]).lerp(to.fromArray(b[field]), mix).applyAxisAngle(up, yaw).add(anchor);
    camera.position.lerp(sample('position'), weight);
    aim.position.copy(camera.position);
    aim.lookAt(sample('target'));
    const deltaRoll = (b.roll ?? 0) - (a.roll ?? 0);
    aim.rotateZ((a.roll ?? 0) + Math.atan2(Math.sin(deltaRoll), Math.cos(deltaRoll)) * mix);
    camera.quaternion.slerp(aim.quaternion, weight);
    camera.fov = THREE.MathUtils.lerp(camera.fov, THREE.MathUtils.lerp(a.fov, b.fov, mix), weight);
    camera.updateProjectionMatrix();
  };
}

// A mount is relative to the native lens. Its springs, drift swing, shake and speed-dependent FOV keep working.
export function measureMount(base: THREE.PerspectiveCamera, edited: THREE.PerspectiveCamera): CameraMount {
  inverse.copy(base.quaternion).invert();
  return {
    position: vector.copy(edited.position).sub(base.position).applyQuaternion(inverse).toArray() as Point,
    rotation: quaternion.copy(inverse).multiply(edited.quaternion).normalize().toArray(),
    fov: edited.fov - base.fov,
  };
}

export function applyMount(camera: THREE.PerspectiveCamera, mount: CameraMount) {
  camera.position.add(vector.fromArray(mount.position).applyQuaternion(camera.quaternion));
  camera.quaternion.multiply(quaternion.fromArray(mount.rotation));
  camera.fov = THREE.MathUtils.clamp(camera.fov + mount.fov, 12, 145);
  camera.updateProjectionMatrix();
}
