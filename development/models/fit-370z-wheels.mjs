// Complete the wheel-less KajbDrift donor with modeled tread, split spokes and brake discs.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { BoxGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const [source, output] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(source);
const root = doc.getRoot();
const scene = root.getDefaultScene();
const buffer = root.listBuffers()[0];
const tyre = doc.createMaterial('370Z Tyre').setBaseColorFactor([.027, .029, .032, 1]).setRoughnessFactor(.93);
const alloy = doc.createMaterial('370Z Alloy').setBaseColorFactor([.41, .43, .46, 1]).setMetallicFactor(.65).setRoughnessFactor(.28);
const brake = doc.createMaterial('370Z Brake Disc').setBaseColorFactor([.16, .17, .19, 1]).setMetallicFactor(.48).setRoughnessFactor(.46);

function primitive(geometry, finish) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  const attribute = name => doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(geo.attributes[name].array);
  return doc.createPrimitive().setMaterial(finish).setAttribute('POSITION', attribute('position')).setAttribute('NORMAL', attribute('normal'));
}

for (const [axle, z] of [['F', -11.53], ['R', -39.13]]) {
  for (const side of [-1, 1]) {
    const mesh = doc.createMesh(`370Z ${axle} ${side > 0 ? 'left' : 'right'} wheel`);
    const width = axle === 'R' ? 2.85 : 2.68;
    const tread = new TorusGeometry(3.10, 0.88, 14, 48).rotateY(Math.PI / 2).scale(width / 1.76, 1, 1);
    mesh.addPrimitive(primitive(tread, tyre));
    const spokes = [new CylinderGeometry(0.8, 0.96, 0.35, 24).rotateZ(Math.PI / 2).translate(side * 0.95, 0, 0)];
    spokes.push(new TorusGeometry(2.65, 0.15, 8, 44).rotateY(Math.PI / 2).translate(side * 1.09, 0, 0));
    for (let i = 0; i < 10; i++) {
      const angle = (Math.floor(i / 2) * 2 * Math.PI) / 5 + (i % 2 ? 0.13 : -0.13);
      const spoke = new BoxGeometry(0.3, 2.34, 0.26).translate(side * 0.96, 1.47, 0).rotateX(angle);
      spokes.push(spoke);
    }
    mesh.addPrimitive(primitive(mergeGeometries(spokes.map(geo => geo.index ? geo.toNonIndexed() : geo)), alloy));
    mesh.addPrimitive(primitive(new CylinderGeometry(2.30, 2.30, 0.32, 40).rotateZ(Math.PI / 2), brake));
    scene.addChild(doc.createNode(mesh.getName()).setMesh(mesh).setTranslation([11.97 + side * 9.52, 4.68, z]));
  }
}
await io.write(output, doc);
