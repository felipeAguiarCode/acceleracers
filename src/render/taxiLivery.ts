import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { canvasTexture } from '../world/common';

const SIGN_SCALE = 0.84;

export function resizeOriginalTaxiSign(model: THREE.Group): void {
  const sign = model.getObjectByName('taxi_sign_taxi_sign_0');
  if (!(sign instanceof THREE.Mesh)) return;
  sign.geometry.computeBoundingBox();
  const bounds = sign.geometry.boundingBox!;
  const base = bounds.getCenter(new THREE.Vector3());
  base.y = bounds.min.y;
  base.multiply(sign.scale).applyQuaternion(sign.quaternion);
  sign.position.addScaledVector(base, 1 - SIGN_SCALE);
  sign.scale.multiplyScalar(SIGN_SCALE);
}

export function addTaxiLivery(model: THREE.Group, paint: string, height: number): void {
  const body: THREE.Mesh[] = [];
  model.traverse(part => {
    if (part instanceof THREE.Mesh && [part.material].flat().some(material => material.name === paint)) body.push(part);
  });
  const ray = new THREE.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const roofAt = (z: number) => {
    ray.ray.origin.set(0, height + 1, z);
    return ray.intersectObject(model, true)[0]?.point.y ?? 0;
  };
  const roofSamples = Array.from({ length: 11 }, (_, i) => {
    const z = (i - 6) * 0.08;
    return { z, y: roofAt(z) };
  });
  const peak = Math.max(...roofSamples.map(sample => sample.y));
  const crown = roofSamples.filter(sample => peak - sample.y < 0.024);
  const roofZ = crown.reduce((sum, sample) => sum + sample.z, 0) / crown.length;
  const roof = roofAt(roofZ) || height;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.19, 0.25),
    new THREE.MeshStandardMaterial({ color: '#e9a634', emissive: '#ffad35', emissiveIntensity: 0.36 }));
  sign.position.set(0, roof + 0.08 * SIGN_SCALE, roofZ);
  sign.scale.setScalar(SIGN_SCALE);

  const makeMark = (width: number, height: number, text: string) => canvasTexture(width, height, ctx => {
    ctx.fillStyle = '#ffbf4b';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#21272e';
    ctx.fillRect(0, 0, width, 4);
    for (let x = 0; x < width; x += 16) ctx.fillRect(x, height - 9, 8, 9);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(height * 0.61)}px sans-serif`;
    ctx.fillText(text, width / 2, height * 0.48, width - 12);
  });
  const signMaterial = new THREE.MeshBasicMaterial({ map: makeMark(128, 40, 'TAXI'), toneMapped: false });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.17), signMaterial);
    panel.position.z = side * 0.126;
    panel.rotation.y = side === 1 ? 0 : Math.PI;
    sign.add(panel);
  }

  if (body.length) {
    const doorMaterial = new THREE.MeshBasicMaterial({
      map: makeMark(160, 40, 'MIAMI CAB'), polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const doorHeight = height * 0.53;
      ray.set(new THREE.Vector3(side * 3, doorHeight, 0.04), new THREE.Vector3(-side, 0, 0));
      const hit = ray.intersectObjects(body, false)[0];
      if (!hit) continue;
      const orientation = new THREE.Euler(0, side * Math.PI / 2, 0);
      const geometry = new DecalGeometry(hit.object as THREE.Mesh, hit.point, orientation, new THREE.Vector3(0.77, 0.19, 0.21));
      const marking = new THREE.Mesh(geometry, doorMaterial);
      marking.userData.taxiDecal = true;
      marking.renderOrder = 1;
      model.add(marking);
    }
  }
  model.add(sign);
}
