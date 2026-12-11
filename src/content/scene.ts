import * as THREE from 'three';
import {
  content,
  type CameraEdit,
  type EnvironmentEdit,
  type Keyframe,
  type PropEdit,
  type TrackEdit,
} from './catalog';
import { clipWeight, createClipSampler } from './cameraFraming';
import type { Atmosphere } from '../render/atmosphere';
import type { Chunk, Placement } from '../world/common';

export function placedProps(chunks: Chunk[], edit: TrackEdit | undefined, inspect: boolean): void {
  if (!inspect && !edit?.props?.length && !edit?.groups) return;
  const changes = new Map(edit?.props?.map((p) => [p.id, p]));
  const manual = new Map(changes);
  for (const chunk of chunks) {
    for (const [model, list] of Object.entries(chunk.placements)) {
      const group = edit?.groups?.[model];
      chunk.placements[model] = list.flatMap((p, index) => {
        const id = p.id ?? model + ':' + chunk.start + ':' + index;
        const replacement = changes.get(id);
        if (replacement) {
          if (replacement.hidden) manual.delete(id);
          return [];
        }
        const item = { ...p, id, model };
        if (group) {
          item.lateral += group.lateral;
          item.height += group.height;
          item.scale *= group.scale;
          if (item.width) item.width *= group.scale;
          if (item.length) item.length *= group.scale;
        }
        return [item];
      });
    }
  }
  for (const prop of manual.values()) {
    if (prop.hidden || prop.model === 'street-lamp') continue;
    const chunk = chunks.find((c) => prop.distance >= c.start && prop.distance < c.end);
    if (chunk) (chunk.placements[prop.model] ??= []).push(prop);
  }
}

export function setWheelPoints(container: THREE.Group, id: string): void {
  const points = content.cars[id]?.wheels;
  if (!points) return;
  for (const [key, position] of Object.entries(points)) {
    const node = container.getObjectByName('rc_wheel_' + key);
    if (!node?.parent) continue;
    node.position.copy(node.parent.worldToLocal(container.localToWorld(new THREE.Vector3(...position))));
  }
  container.updateMatrixWorld(true);
}

export function applyEnvironment(air: Atmosphere, edit: EnvironmentEdit | undefined): void {
  if (edit) {
    for (const key of ['skyTop', 'skyHorizon', 'fog', 'key', 'seaDeep'] as const)
      if (edit[key]) air[key].set(edit[key]!);
    for (const key of ['fogNear', 'fogFar', 'keyIntensity', 'environment', 'glitter'] as const)
      if (edit[key] !== undefined) air[key] = edit[key]!;
  }
  air.bloomStrength *= content.effects.bloom ?? 1;
}

export function cameraSequence() {
  let current: Keyframe[] | undefined,
    elapsed = 0;
  const sample = createClipSampler();
  return (
    camera: THREE.PerspectiveCamera,
    preset: string,
    car: string,
    event: string,
    anchor: THREE.Vector3,
    yaw: number,
    dt: number,
  ) => {
    const local: CameraEdit | undefined = content.cameras[preset + '/' + car];
    const clip = local?.clips?.[event] ?? content.cameras[preset]?.clips?.[event];
    if (clip !== current) {
      current = clip;
      elapsed = 0;
    }
    if (!clip?.length) return false;
    elapsed += dt;
    const last = clip[clip.length - 1].time;
    const weight = clipWeight(elapsed, last);
    if (!weight) return false;
    sample(camera, clip, elapsed, anchor, yaw, weight);
    return true;
  };
}

export type InspectablePlacement = Placement & Pick<PropEdit, 'id' | 'model'>;
