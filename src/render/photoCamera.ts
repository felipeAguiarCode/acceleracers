import { Euler, MathUtils, Mesh, PerspectiveCamera, Raycaster, Vector2, Vector3, type Object3D, type Scene } from 'three';
import { photoFrame, type PhotoSettings } from '../photoMode';

export interface PhotoMovement {
  right: number;
  up: number;
  forward: number;
  yaw: number;
  pitch: number;
}

export function createPhotoCamera() {
  const original = new PerspectiveCamera();
  const position = new Vector3();
  const rotation = new Euler(0, 0, 0, 'YXZ');
  const movement = new Vector3();
  const worldUp = new Vector3(0, 1, 0);
  const offset = new Vector3();
  const heading = new Vector3();
  const ray = new Raycaster();
  const point = new Vector2();
  let freePlaced = false;
  let preserveNearView = false;
  let settings: PhotoSettings | null = null;

  return {
    get settings() { return settings; },
    open(camera: PerspectiveCamera, next: PhotoSettings, fromStudio = false) {
      original.copy(camera, false);
      settings = next;
      freePlaced = false;
      preserveNearView = fromStudio;
    },
    reset() { freePlaced = false; },
    close(camera: PerspectiveCamera) {
      if (!settings) return;
      const aspect = camera.aspect;
      camera.copy(original, false);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      settings = null;
    },
    move(delta: PhotoMovement, target: Vector3) {
      if (settings?.camera !== 'free' || !freePlaced) return;
      rotation.y -= delta.yaw;
      rotation.x = MathUtils.clamp(rotation.x - delta.pitch, -Math.PI * .485, Math.PI * .485);
      movement.set(delta.right, 0, -delta.forward).applyAxisAngle(worldUp, rotation.y);
      position.add(movement);
      position.y += delta.up;
      offset.copy(position).sub(target).clampLength(0, 120);
      position.copy(target).add(offset);
    },
    apply(camera: PerspectiveCamera, target: Vector3, carYaw: number) {
      if (!settings) return;
      if (settings.camera === 'free') {
        if (!freePlaced) {
          position.copy(original.position);
          if (!preserveNearView && position.distanceToSquared(target) < 9) {
            position.copy(target).add(offset.set(-Math.sin(carYaw) * 6, 2.5, -Math.cos(carYaw) * 6));
            camera.position.copy(position);
            camera.up.set(0, 1, 0);
            camera.lookAt(offset.copy(target).add(movement.set(0, .65, 0)));
            rotation.setFromQuaternion(camera.quaternion, 'YXZ');
          } else rotation.setFromQuaternion(original.quaternion, 'YXZ');
          rotation.z = 0;
          freePlaced = true;
        }
        camera.position.copy(position);
        camera.quaternion.setFromEuler(rotation);
      } else {
        camera.position.copy(original.position);
        camera.quaternion.copy(original.quaternion);
      }
      camera.rotateZ(MathUtils.degToRad(settings.roll));
      const lens = Math.tan(MathUtils.degToRad(original.fov) / 2) / settings.zoom;
      camera.fov = MathUtils.radToDeg(2 * Math.atan(lens));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    focusDistance(camera: PerspectiveCamera, target: Vector3): number {
      if (settings?.focus === 'manual') return settings.focusDistance;
      camera.getWorldDirection(heading);
      return MathUtils.clamp(offset.copy(target).sub(camera.position).dot(heading), 2, 120);
    },
    inclination(camera: PerspectiveCamera): number {
      const up = offset.copy(worldUp).transformDirection(camera.matrixWorldInverse);
      return MathUtils.radToDeg(Math.atan2(up.x, up.y));
    },
    focusAt(camera: PerspectiveCamera, scene: Scene, x: number, y: number): number | null {
      ray.setFromCamera(point.set(x, y), camera);
      ray.far = 120;
      const hits = ray.intersectObjects(scene.children, true);
      const hit = hits.find(({ object }) => {
        if (!(object instanceof Mesh)) return false;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.every(material => material.transparent || !material.visible)) return false;
        for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
        return true;
      });
      if (!hit) return null;
      camera.getWorldDirection(heading);
      return MathUtils.clamp(offset.copy(hit.point).sub(camera.position).dot(heading), 1, 120);
    },
  };
}

export function exportPhoto(source: HTMLCanvasElement, ratio: PhotoSettings['ratio']): Promise<Blob | null> {
  const frame = photoFrame(source.width, source.height, ratio);
  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  context.drawImage(source, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}
