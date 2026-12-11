import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRoadSample, roadPoint } from '../track';
import type { TaxiCone } from '../taxiCones';

export function createConeDisplay(scene: THREE.Scene, capacity: number) {
  const band = (low: number, high: number) => {
    const radius = (y: number) => 0.24 - 0.235 * (y - 0.05) / 0.76;
    return new THREE.CylinderGeometry(radius(high), radius(low), high - low, 10).translate(0, (high + low) / 2 - 0.4, 0);
  };
  const combine = (parts: THREE.BufferGeometry[]) => {
    const joined = mergeGeometries(parts)!;
    parts.forEach(part => part.dispose());
    return joined;
  };
  const layers = [
    [new THREE.BoxGeometry(0.63, 0.07, 0.63).translate(0, -0.365, 0), '#262932'],
    [combine([band(0.05, 0.30), band(0.41, 0.56), band(0.66, 0.81)]), '#ff6115'],
    [combine([band(0.30, 0.41), band(0.56, 0.66)]), '#fff5d9'],
  ] as const;
  const group = new THREE.Group();
  group.name = 'Taxi Rush movable cones';
  const meshes = layers.map(([geometry, color]) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.7, emissive: color, emissiveIntensity: color === '#fff5d9' ? 0.5 : 0.18 });
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0; group.add(mesh);
    return mesh;
  });
  scene.add(group);
  const pose = new THREE.Object3D();
  return {
    draw(cones: readonly TaxiCone[], distance: number) {
      let count = 0;
      for (const cone of cones) {
        if (cone.distance < distance - 90 || cone.distance > distance + 580) continue;
        const road = getRoadSample(cone.distance);
        roadPoint(road, cone.lateral, pose.position);
        pose.position.y += cone.height + 0.4 * Math.abs(Math.cos(cone.tilt)) + 0.28 * Math.abs(Math.sin(cone.tilt));
        pose.rotation.set(cone.tilt - Math.atan(road.forward.y), road.heading - cone.yaw, 0, 'YXZ');
        pose.updateMatrix();
        for (const mesh of meshes) mesh.setMatrixAt(count, pose.matrix);
        count++;
      }
      for (const mesh of meshes) { mesh.count = count; mesh.instanceMatrix.needsUpdate = true; }
      group.visible = count > 0;
    },
    hide() { group.visible = false; },
    dispose() { group.removeFromParent(); for (const mesh of meshes) { mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); } },
  };
}
