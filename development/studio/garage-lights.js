import * as THREE from 'three';
import { createHeadBeams } from '../../src/render/headBeams.ts';
import { getGlowTexture, lightRear, mirrorLamp, styleLenses } from '../../src/render/vehicleOptics.ts';

export const lampIds = ['front', 'frontRight', 'rear', 'rearRight'];
export const lampPair = (id) => (id.startsWith('front') ? 'front' : 'rear');

export function lampPoints(car, edit = {}, rearSurface) {
  const rear = edit.rear ?? rearSurface?.left ?? car.rear;
  return {
    front: car.front,
    frontRight: edit.frontRight ?? mirrorLamp(car.front),
    rear,
    rearRight: edit.rearRight ?? (edit.rear ? undefined : rearSurface?.right) ?? mirrorLamp(rear),
  };
}

export function positionLamp(edit, id, position) {
  const pair = lampPair(id);
  // While linked, either side drives the same stored left-hand point.
  if (id !== pair && !edit[id]) edit[pair] = mirrorLamp(position);
  else edit[id] = [...position];
}

export function createGarageLights(scene) {
  const group = new THREE.Group(),
    texture = getGlowTexture();
  scene.add(group);
  const beams = createHeadBeams();
  group.add(beams.cones);
  scene.add(beams.pool);
  const pose = {
    position: new THREE.Vector3(),
    yaw: 0,
    distance: 0,
    lateral: 0,
    roadHeading: 0,
    heightAt: () => 0,
    roadHalfWidth: 40,
    shoulderHalfWidth: 42,
  };
  const sprites = {},
    handles = {};
  const handleShape = new THREE.OctahedronGeometry(0.065);
  for (const id of lampIds) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const handle = new THREE.Mesh(
      handleShape,
      new THREE.MeshBasicMaterial({
        color: 0xffbb69,
        wireframe: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    handle.renderOrder = 15;
    sprites[id] = sprite;
    handles[id] = handle;
    group.add(sprite, handle);
  }
  const heads = [sprites.frontRight, sprites.front],
    tails = [sprites.rearRight, sprites.rear];
  const forward = new THREE.Vector3(),
    toCamera = new THREE.Vector3();
  let car,
    edit,
    points,
    shown = false,
    braking = false,
    selected = '';
  function place(next) {
    points = next;
    for (const id of lampIds) {
      handles[id].position.fromArray(points[id]);
      sprites[id].position.copy(handles[id].position);
      if (id.startsWith('front')) sprites[id].position.z += 0.025;
    }
    beams.setLamps(points.front, car.length / 2, car.coolHeadlamps, {
      frontRight: points.frontRight,
      lighting: edit.lighting,
    });
  }
  group.visible = beams.pool.visible = false;
  return {
    configure(vehicle, data, anchors, marker, simulate, brake) {
      car = vehicle;
      edit = data;
      selected = marker;
      shown = simulate;
      braking = brake;
      group.visible = simulate || lampIds.includes(marker);
      for (const id of lampIds) {
        const paired = lampIds.includes(marker) && lampPair(id) === lampPair(marker);
        handles[id].visible = paired;
        handles[id].material.color.set(id === marker ? 0xffa94f : 0xe2e3ef);
        sprites[id].visible = simulate;
      }
      styleLenses(heads, tails, car.coolHeadlamps, car.rearWidth, edit.lighting);
      place(anchors);
      if (!simulate) {
        beams.cones.visible = false;
        beams.pool.visible = false;
      }
    },
    move(position) {
      if (!lampIds.includes(selected)) return;
      const pair = lampPair(selected),
        right = pair + 'Right',
        next = { ...points, [selected]: position };
      if (!edit[right]) next[selected === pair ? right : pair] = mirrorLamp(position);
      place(next);
    },
    update(camera, yaw, brakeAnimation) {
      group.rotation.y = yaw;
      if (!shown) return;
      pose.yaw = pose.roadHeading = yaw;
      forward.set(Math.sin(yaw), 0, Math.cos(yaw));
      const facing = toCamera.copy(camera.position).setY(0).normalize().dot(forward);
      for (const sprite of heads)
        sprite.material.opacity = 0.85 * THREE.MathUtils.smoothstep(facing, 0.15, 0.6);
      lightRear(tails, 1, braking || brakeAnimation, facing);
      beams.update(1, camera, pose);
    },
    hide() {
      shown = false;
      group.visible = beams.pool.visible = false;
    },
  };
}
