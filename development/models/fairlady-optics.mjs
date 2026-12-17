/** Fit the lamp internals flush to the existing Fairlady and R33 housings at each detail level. */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, draco, getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { Matrix4, Ray, Vector3 } from 'three';
import { CARS } from '../../src/game.ts';

const [source, output] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const specs = {
  'nissan-350z': { housing: 'Material.004', lenses: [[.56,.631,.043,.026],[.636,.665,.033,.021]] },
  'nissan-370z': { housing: 'front_light0', lenses: [[.591,.631,.034,.020],[.666,.658,.038,.023]] },
  'nissan-skyline-r33': { housing: 'Front_Bumper', lenses: [[.516,.642,.052,.026],[.635,.642,.050,.027]] },
};
await mkdir(output, { recursive: true });
for (const [id,{ housing, lenses }] of Object.entries(specs)) for (const suffix of ['', '-lod']) {
  const name = id + suffix + '.glb';
  const doc = await io.read(join(source,name));
  await doc.transform(dequantize());
  const root = doc.getRoot(), scene = root.getDefaultScene(), buffer = root.listBuffers()[0];
  const { min,max } = getBounds(scene);
  const length = CARS.find(car => car.id === id).length;
  const scale = length / (max[2] - min[2]);
  const anchor = new Vector3((min[0]+max[0])/2,min[1],(min[2]+max[2])/2);
  const faces = [];
  scene.traverse(node => {
    const matrix = new Matrix4().fromArray(node.getWorldMatrix());
    for (const part of node.getMesh()?.listPrimitives() ?? []) {
      if (part.getMaterial()?.getName() !== housing) continue;
      const p = part.getAttribute('POSITION'), indices = part.getIndices()?.getArray();
      const vectors = Array.from({length:p.getCount()}, (_, i) => new Vector3(...p.getElement(i,[])).applyMatrix4(matrix).sub(anchor).multiplyScalar(scale));
      for (let i=0;i<(indices?.length ?? vectors.length);i+=3) {
        const triangle = [0,1,2].map(k => vectors[indices?.[i+k] ?? i+k]);
        if (triangle.every(v=>v.z>length*.26)) faces.push(triangle);
      }
    }
  });
  const ray = new Ray(new Vector3(),new Vector3(0,0,-1)), hit = new Vector3();
  function surfaceZ(x,y) {
    ray.origin.set(x,y,length*.5+.25);
    let z = -Infinity;
    for (const triangle of faces) if (ray.intersectTriangle(...triangle,false,hit)) z = Math.max(z,hit.z);
    return z;
  }
  const bezel = doc.createMaterial('Projector bezel').setBaseColorFactor([.11,.13,.15,1]).setMetallicFactor(.53).setRoughnessFactor(.24);
  const glass = doc.createMaterial('Headlamp projector').setBaseColorFactor([.51,.56,.59,1]).setMetallicFactor(.38).setRoughnessFactor(.18);
  const fit = (x,y,w,h,material,advance) => {
    const base = surfaceZ(x,y);
    if (!Number.isFinite(base)) throw Error(`${name}: no lamp at ${x}, ${y}`);
    const points = [[x,y,base+advance]];
    const segments = suffix ? 12 : 20;
    for(let i=0;i<segments;i++) {
      const a = i*Math.PI*2/segments, px=x+w*Math.cos(a), py=y+h*Math.sin(a), z=surfaceZ(px,py);
      points.push([px,py,Math.max(base-.07,Math.min(base+.07,Number.isFinite(z) ? z : base))+advance]);
    }
    const vertices=[], normals=[];
    for(let i=0;i<segments;i++) {
      const [a,b,c]=[points[0],points[i+1],points[(i+1)%segments+1]].map(p=>new Vector3(...p));
      const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for(const v of [a,b,c]) { vertices.push(...v.divideScalar(scale).add(anchor).toArray()); normals.push(...n.toArray()); }
    }
    const attr = values => doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(new Float32Array(values));
    return doc.createPrimitive().setMaterial(material).setAttribute('POSITION',attr(vertices)).setAttribute('NORMAL',attr(normals));
  };
  for(const side of [-1,1]) {
    const mesh = doc.createMesh('Front projectors');
    for (const [x,y,w,h] of lenses) {
      mesh.addPrimitive(fit(side*x,y,w,h,bezel,.003));
      mesh.addPrimitive(fit(side*x,y,w*.74,h*.70,glass,.006));
    }
    scene.addChild(doc.createNode('Front projectors').setMesh(mesh));
  }
  await doc.transform(draco({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}));
  await io.write(join(output,name),doc);
}
