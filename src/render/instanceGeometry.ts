/**
 * R293: a geometry of its own for every instanced mesh, sharing the buffers.
 *
 * three.js keeps one vertex-array state (VAO) per geometry and shader program, and an instanced mesh's
 * per-instance matrices are part of that state. Instanced meshes that share one geometry (the same palm in every
 * chunk of scenery, the wheels of a traffic model) therefore described their whole vertex layout to the GPU again
 * at every draw: about 200 extra WebGL calls a frame in a race (vertexAttribPointer, bindBuffer…), on the GPU
 * process that is this game's bottleneck. The first mesh keeps the geometry; each next one gets a view of it: a
 * geometry with the same attribute and index objects (the same GPU buffers, no copy) and so a VAO of its own.
 *
 * Disposing a view frees only its vertex-array state: the buffers belong to the geometry it views, which frees
 * them when it is disposed itself (a circuit's scenery goes all at once).
 */
import * as THREE from 'three';

const given = new WeakSet<THREE.BufferGeometry>();

/** `source` for its first instanced mesh, a view sharing its buffers for each next one. */
export function geometryForInstances(source: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!given.has(source)) {
    given.add(source);
    return source;
  }
  const view = new THREE.BufferGeometry();
  view.name = source.name;
  for (const [name, attribute] of Object.entries(source.attributes)) view.setAttribute(name, attribute);
  view.setIndex(source.index);
  view.morphAttributes = source.morphAttributes;
  view.morphTargetsRelative = source.morphTargetsRelative;
  for (const group of source.groups) view.addGroup(group.start, group.count, group.materialIndex);
  view.setDrawRange(source.drawRange.start, source.drawRange.count);
  view.boundingBox = source.boundingBox?.clone() ?? null;
  view.boundingSphere = source.boundingSphere?.clone() ?? null;
  view.userData.viewOf = source.id;
  const release = THREE.BufferGeometry.prototype.dispose;
  view.dispose = () => {
    // Without its attributes the dispose event only drops the view's vertex-array state.
    view.index = null;
    view.attributes = {};
    view.morphAttributes = {};
    release.call(view);
  };
  return view;
}

/** Whether `geometry` is a view made by geometryForInstances (tests, checks). */
export function isInstanceView(geometry: THREE.BufferGeometry): boolean {
  return geometry.userData.viewOf !== undefined;
}
