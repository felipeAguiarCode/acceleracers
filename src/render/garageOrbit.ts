import { Vector3, type PerspectiveCamera } from 'three';

export const GARAGE_ANGLES = [
  { id: 'studio', label: '3/4', yaw: 0.77, pitch: 0.21, distance: 1.82, ahead: 0, height: 0.16 },
  { id: 'front', label: 'Frente', yaw: 0, pitch: 0.16, distance: 1.7, ahead: 0, height: 0.14 },
  { id: 'side', label: 'Perfil', yaw: Math.PI / 2, pitch: 0.12, distance: 1.9, ahead: 0, height: 0.14 },
  { id: 'rear', label: 'Traseira', yaw: Math.PI, pitch: 0.2, distance: 1.7, ahead: 0, height: 0.16 },
  { id: 'top', label: 'Topo', yaw: 0, pitch: 1.52, distance: 1.9, ahead: 0, height: 0.14 },
  { id: 'cabin', label: 'Cabine', yaw: Math.PI / 2, pitch: 0.16, distance: 0.48, ahead: 0.04, height: 0.24 },
] as const;

export type GarageAngle = typeof GARAGE_ANGLES[number]['id'];

export function createGarageOrbit() {
  let yaw = 0, pitch = 0, distance = 1, ahead = 0, sideways = 0, height = 0;
  const target = new Vector3();
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  function preset(id: GarageAngle) {
    const angle = GARAGE_ANGLES.find(choice => choice.id === id) ?? GARAGE_ANGLES[0];
    ({ yaw, pitch, distance, ahead, height } = angle);
    sideways = 0;
  }
  preset('studio');
  return {
    preset,
    rotate(x: number, y: number) {
      yaw = (yaw + x) % (2 * Math.PI);
      pitch = clamp(pitch + y, -0.05, 1.55);
    },
    pan(x: number, y: number) {
      sideways = clamp(sideways + Math.cos(yaw) * x * distance, -1.1, 1.1);
      ahead = clamp(ahead - Math.sin(yaw) * x * distance, -1.1, 1.1);
      height = clamp(height + y * distance, 0.04, 1.4);
    },
    zoom(amount: number) { distance = clamp(distance * Math.exp(amount), 0.36, 4); },
    apply(camera: PerspectiveCamera, centre: Vector3, heading: number, length: number, width: number, viewportHeight: number, clear: boolean) {
      const forwardX = Math.sin(heading), forwardZ = Math.cos(heading);
      target.set(centre.x + length * (ahead * forwardX + sideways * forwardZ), centre.y + length * height,
        centre.z + length * (ahead * forwardZ - sideways * forwardX));
      const angle = heading + yaw;
      const portrait = Math.max(1, 1.35 / (width / viewportHeight));
      const radius = distance * length * portrait;
      camera.position.set(target.x + radius * Math.cos(pitch) * Math.sin(angle),
        Math.max(centre.y + 0.18, target.y + radius * Math.sin(pitch)),
        target.z + radius * Math.cos(pitch) * Math.cos(angle));
      camera.clearViewOffset();
      camera.fov = 37;
      camera.lookAt(target);
      if (!clear && width > 950) camera.setViewOffset(width, viewportHeight, width * 0.085, 0, width, viewportHeight);
      camera.updateProjectionMatrix();
    },
  };
}
