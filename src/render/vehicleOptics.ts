import * as THREE from 'three';
import type { LampSettings, Point } from '../content/catalog';

export const mirrorLamp = ([x, y, z]: readonly number[]): Point => [-x, y, z];

// Read the lens on the normalized model before it is put in the world.
export function rearSurface(
  root: THREE.Object3D | undefined,
  length: number,
  x: number,
  y: number,
  gap: number,
) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(x, y, -length / 2 - 0.35),
    new THREE.Vector3(0, 0, 1),
    0,
    1.05,
  );
  const surface = root ? ray.intersectObject(root, true)[0]?.point.z : undefined;
  return new THREE.Vector3(x, y, (surface ?? -length / 2 + 0.09) - gap);
}

export function headTint(cool: boolean) {
  return cool ? '#e4efff' : '#fff1dc';
}
export const tailTint = '#ff1d32';
export function styleLenses(
  heads: THREE.Sprite[],
  tails: THREE.Sprite[],
  cool: boolean,
  width: number,
  edit: LampSettings = {},
) {
  for (const s of heads) {
    s.material.color
      .set(edit.frontColor ?? headTint(cool))
      .multiplyScalar(1.4 * (edit.frontIntensity ?? 1));
    const scale = edit.frontHalo ?? 1;
    s.scale.set((cool ? 0.48 : 0.42) * scale, (cool ? 0.25 : 0.37) * scale, 1);
  }
  for (const s of tails) {
    s.userData.lensWidth = width * (edit.rearHalo ?? 1);
    s.userData.tail = new THREE.Color(edit.rearColor ?? tailTint).multiplyScalar(
      1.45 * (edit.rearIntensity ?? 1),
    );
    s.userData.brake = new THREE.Color(edit.rearColor ?? '#ff462d').multiplyScalar(
      2.15 * (edit.rearIntensity ?? 1) * (edit.brakeIntensity ?? 1),
    );
  }
}
export function lightRear(glows: THREE.Sprite[], lamps: number, brake: boolean, forwardDot: number) {
  const facing = 1 - THREE.MathUtils.smoothstep(forwardDot, -0.72, 0.15);
  for (const s of glows) {
    // Detached cars can be drawn for a frame before their model finishes loading.
    const tint = brake ? s.userData.brake : s.userData.tail;
    if (tint) s.material.color.copy(tint);
    const w = s.userData.lensWidth ?? 0.46;
    s.material.opacity = facing * Math.min(0.98, lamps * (brake ? 0.84 : 0.66) + (brake ? 0.32 : 0.04));
    s.scale.set(w * (brake ? 1.36 : 1), w * (brake ? 0.9 : 0.61), 1);
  }
}
export function brakeEmission(lamps: number, braking: boolean, style: LampSettings = {}) {
  return (
    (style.rearIntensity ?? 1) *
    (braking ? (2.1 + lamps * 1.5) * (style.brakeIntensity ?? 1) : 0.28 + lamps * 1.1)
  );
}

export function getGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,.85)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,.22)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
