import * as THREE from 'three';

export const motionFade = 0.7;
const axleZ = new THREE.Vector3(0, 0, 1);
export function createGarageMotion(
  body: THREE.Object3D,
  root: THREE.Object3D,
  wheels: Record<string, THREE.Object3D>,
  clips: THREE.AnimationClip[],
) {
  const mixer = new THREE.AnimationMixer(root);
  const tracks = Object.entries(wheels).map(([id, node]) => ({
    node,
    front: id.startsWith('F'),
    base: node.quaternion.clone(),
    hub: node.name.startsWith('Wheel_') ? node.parent : null,
    hubBase: node.parent?.quaternion.clone(),
  }));
  const active = new Map<THREE.AnimationAction, number>();
  let mode = 'parado',
    selected: THREE.AnimationAction | undefined,
    age = 0,
    osc = 0,
    speed = 0,
    spin = 0,
    steer = 0,
    yaw = 0;
  function restoreWheels() {
    for (const t of tracks) {
      t.node.quaternion.copy(t.base);
      if (t.hub && t.hubBase) t.hub.quaternion.copy(t.hubBase);
    }
  }
  return {
    select(next: string) {
      if (next === mode) return;
      restoreWheels();
      mode = next;
      age = 0;
      const clip = next.startsWith('clip:') ? clips.find((c) => c.name === next.slice(5)) : undefined;
      selected = clip ? mixer.clipAction(clip) : undefined;
      if (selected && !active.has(selected)) {
        selected.reset().setEffectiveWeight(0).play();
        active.set(selected, 0);
      }
      for (const action of active.keys()) active.set(action, action.getEffectiveWeight());
    },
    update(dt: number) {
      restoreWheels();
      age += dt;
      osc += dt;
      const ease = THREE.MathUtils.smoothstep(age, 0, motionFade);
      for (const [action, start] of active) {
        action.setEffectiveWeight(THREE.MathUtils.lerp(start, action === selected ? 1 : 0, ease));
        if (ease === 1 && action !== selected) {
          action.stop();
          active.delete(action);
        }
      }
      mixer.update(dt);
      const rolling = mode === 'rodas' || mode === 'drift';
      const braking = mode === 'freio' ? 8 * (1 - THREE.MathUtils.smoothstep(age, 0.5, 1.8)) : 0;
      speed = THREE.MathUtils.damp(speed, rolling ? 8 : braking, 4, dt);
      steer = THREE.MathUtils.damp(
        steer,
        mode === 'esterço' || mode === 'drift' ? 0.48 * Math.sin(osc * 2) : 0,
        5,
        dt,
      );
      yaw = THREE.MathUtils.damp(yaw, mode === 'drift' ? 0.22 * Math.sin(osc * 1.5) : 0, 4, dt);
      if (selected) spin = THREE.MathUtils.damp(Math.atan2(Math.sin(spin), Math.cos(spin)), 0, 6, dt);
      else spin = (spin + speed * dt) % (2 * Math.PI);
      for (const t of tracks) {
        t.base.copy(t.node.quaternion);
        if (t.front) (t.hub ?? t.node).rotateY(steer);
        if (t.hub) t.node.rotateOnAxis(axleZ, spin);
        else t.node.rotateX(spin);
      }
      body.rotation.y = yaw;
    },
    dispose() {
      restoreWheels();
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      active.clear();
    },
  };
}
