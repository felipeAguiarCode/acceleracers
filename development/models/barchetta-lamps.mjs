import { Ray, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getBounds } from '@gltf-transform/functions';

/** Fit two small red lenses to the bare rear wings of the 166 MM donor after simplification. */
export function fitBarchettaLamps(doc) {
  const scene = doc.getRoot().listScenes()[0];
  const { min, max } = getBounds(scene);
  const unit = (max[2] - min[2]) / 3.62;
  const centreX = (min[0] + max[0]) / 2;
  const mounts = [-1, 1].map(side => new Vector3(centreX + side * .48 * unit, min[1] + .55 * unit, Infinity));
  const ray = new Ray(), hit = new Vector3();
  ray.direction.set(0, 0, 1);
  // The optimizer has baked node transforms. Sample the body, excluding tyres and chrome.
  for (const mesh of doc.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) {
    if (part.getMaterial()?.getName() !== 'rc_paint') continue;
    const pos = part.getAttribute('POSITION'), index = part.getIndices().getArray();
    const vertices = Array.from({ length: pos.getCount() }, (_, i) => new Vector3().fromArray(pos.getElement(i, [])));
    for (const mount of mounts) {
      ray.origin.set(mount.x, mount.y, min[2] - unit);
      for (let i = 0; i < index.length; i += 3) {
        if (ray.intersectTriangle(vertices[index[i]], vertices[index[i + 1]], vertices[index[i + 2]], false, hit)) {
          mount.z = Math.min(mount.z, hit.z);
        }
      }
    }
  }
  if (mounts.some(p => !Number.isFinite(p.z))) throw Error('No rear wing under the Barchetta lenses');
  const mesh = doc.createMesh('rear_lamps');
  const buffer = doc.getRoot().listBuffers()[0];
  const attr = (type, data) => doc.createAccessor().setType(type).setBuffer(buffer).setArray(data);
  for (const [name, radius, depth, offset, tint] of [
    ['lamp_chrome', .053, .025, .004, [.37, .38, .38, 1]],
    ['RC_Stop_Lens', .044, .023, .018, [.44, .009, .004, 1]],
  ]) {
    const geometry = mergeGeometries(mounts.map(p => new SphereGeometry(1, 14, 8)
      .scale(radius * unit, radius * unit, depth * unit).translate(p.x, p.y, p.z - offset * unit)));
    mesh.addPrimitive(doc.createPrimitive().setMaterial(doc.createMaterial(name).setBaseColorFactor(tint))
      .setAttribute('POSITION', attr('VEC3', geometry.attributes.position.array))
      .setAttribute('NORMAL', attr('VEC3', geometry.attributes.normal.array))
      .setIndices(attr('SCALAR', geometry.index.array)));
  }
  scene.addChild(doc.createNode('rear_lamps').setMesh(mesh));
}
