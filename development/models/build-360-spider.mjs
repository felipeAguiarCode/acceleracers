/** Build the game's original 360 Spider body and independent running gear in two detail levels. */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { draco, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const output = resolve(process.argv[2] ?? 'dist/assets/models');
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const matte = (name, color, roughness = .56, metalness = .05) =>
  new THREE.MeshStandardMaterial({ name, color, metalness, roughness, side: THREE.DoubleSide });
const paint = matte('rc_paint', '#d81c21', .22, .43);
const rubber = matte('tire', '#232327', .92);
const black = matte('mesh_grille', '#101319', .82);
const leather = matte('interior_leather', '#5d3b2a', .82);
const metal = matte('machined_alloy', '#b7bcc2', .32, .64);
const discs = matte('brake_disc', '#61636a', .62, .66);
const red = matte('Red_Lights', '#a60e19', .26, .18);
const lampTrim = matte('headlight_housing', '#32383b', .34, .32);
const lampGlass = matte('headlight_lens', '#bbc4c3', .21, .37);
const reflector = matte('Headlamp projector', '#cacfd0', .22, .7);
const trim = matte('weatherstrip', '#292127', .81);
const glass = new THREE.MeshStandardMaterial({
  name: 'window_glass', color: '#7fa1ae', opacity: .53, transparent: true, depthWrite: false,
  side: THREE.DoubleSide, roughness: .2, metalness: .12,
});

function mesh(parent, geometry, material, position, yaw = 0) {
  const part = new THREE.Mesh(geometry, material);
  if (position) part.position.set(...position);
  part.rotation.y = yaw;
  parent.add(part);
  return part;
}
function surface(parent, rings, material, accept = () => true) {
  const count = rings[0].length;
  const indices = [];
  for (let r = 0; r < rings.length - 1; r++) for (let c = 0; c < count - 1; c++) {
    if (!accept(r, c)) continue;
    const a = r * count + c;
    indices.push(a, a + count, a + 1, a + 1, a + count, a + count + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat(2), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent, geometry, material);
}
function oval(parent, material, x, y, z, width, height, thickness, detail) {
  const part = mesh(parent, new THREE.SphereGeometry(1, detail, Math.ceil(detail / 2)), material, [x, y, z]);
  part.scale.set(width, height, thickness);
  return part;
}

/** Cross sections of the open roadster, from the rear diffuser to the nose. */
const sections = [
  [-2.24,.68,.24,.54],[-2.15,.86,.21,.66],[-1.98,.945,.19,.77],[-1.66,.966,.17,.80],
  [-1.38,.965,.19,.78],[-1.03,.939,.20,.75],[-.70,.916,.19,.75],[-.37,.916,.175,.73],
  [ .02,.925,.175,.73],[ .42,.929,.175,.73],[ .74,.961,.18,.741],[1.13,.970,.19,.744],
  [1.37,.963,.205,.738],[1.69,.944,.19,.676],[1.97,.912,.167,.589],[2.16,.846,.173,.509],
  [2.24,.767,.194,.442],
];
const wheelZs = [-1.30, 1.30];
const wheelY = .328;
const arch = .374;
const cockpitStart = -.76;
const cockpitEnd = .68;

function sectionAt(z) {
  const i = sections.findIndex(row => row[0] >= z);
  if (i < 1) return sections[Math.max(0, i)];
  const a = sections[i - 1], b = sections[i], t = (z - a[0]) / (b[0] - a[0]);
  const before = sections[Math.max(0, i - 2)], after = sections[Math.min(sections.length - 1, i + 1)];
  return [z, ...[1, 2, 3].map(k => {
    const span = b[0] - a[0];
    const left = (b[k] - before[k]) / (b[0] - before[0]) * span;
    const right = (after[k] - a[k]) / (after[0] - a[0]) * span;
    return a[k] + left * t + (3 * (b[k] - a[k]) - 2 * left - right) * t * t
      + (2 * (a[k] - b[k]) + left + right) * t * t * t;
  })];
}

function batchStaticParts(group) {
  const batches = new Map();
  for (const child of [...group.children]) {
    if (child instanceof THREE.Group) { batchStaticParts(child); continue; }
    child.updateMatrix();
    const geometry = child.geometry.clone().applyMatrix4(child.matrix);
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    if (!batches.has(child.material)) batches.set(child.material, []);
    batches.get(child.material).push(geometry.index ? geometry.toNonIndexed() : geometry);
    group.remove(child);
  }
  for (const [material, geometries] of batches) mesh(group, mergeGeometries(geometries), material);
}
function panelHeight(x, z) {
  const [, half,, hood] = sectionAt(z);
  return hood + .069 * Math.max(0, 1 - (x / (half - .125)) ** 2);
}

function headlamp(parent, side, detail) {
  const outline = [[.62,2.015],[.73,1.975],[.801,1.84],[.807,1.66],[.752,1.449],[.676,1.43],[.636,1.64],[.602,1.88]];
  const center = [.706, 1.726];
  const ring = (factor, lift) => [...outline, outline[0]].map(([x,z]) => {
    x = side * (center[0] + (x - center[0]) * factor);
    z = center[1] + (z - center[1]) * factor;
    return [x, panelHeight(x,z) + lift, z];
  });
  surface(parent, [ring(1,.009),ring(.92,.014)], lampTrim);
  surface(parent, [ring(.92,.014),ring(.42,.027),ring(.025,.029)], lampGlass);
  for (const [x,z,r] of [[.713,1.62,.058],[.686,1.79,.045],[.655,1.914,.028]]) {
    const y = panelHeight(x,z) + .028;
    const cup = oval(parent, lampTrim, side*x,y,z,r,.013,r,detail);
    const lens = oval(parent, reflector, side*x,y+.011,z,r*.73,.012,r*.74,detail);
    cup.rotation.x = lens.rotation.x = .28;
  }
}

function noseIntake(parent, side, detail) {
  const shape = new THREE.Shape();
  shape.moveTo(.228,.277);
  shape.quadraticCurveTo(.221,.373,.281,.393);
  shape.quadraticCurveTo(.475,.426,.678,.425);
  shape.quadraticCurveTo(.773,.424,.746,.345);
  shape.quadraticCurveTo(.704,.273,.602,.264);
  shape.lineTo(.292,.253);
  shape.quadraticCurveTo(.236,.25,.228,.277);
  const geometry = new THREE.ShapeGeometry(shape, detail);
  const positions = geometry.attributes.position;
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i);
    positions.setXYZ(i,side*x,positions.getY(i),2.247 - Math.max(0,x-.67)*.43);
  }
  geometry.computeVertexNormals();
  mesh(parent,geometry,black);
  for (const y of [.287,.314,.342,.368]) {
    mesh(parent,new THREE.BoxGeometry(.405,.0045,.005),trim,[side*.464,y,2.250]);
  }
}
function axle(parent, side, front, detail) {
  const z = wheelZs[front ? 1 : 0];
  const group = new THREE.Group();
  group.name = 'rc_wheel_' + (front ? 'F' : 'R') + (side > 0 ? 'L' : 'R');
  group.position.set(side * (front ? .792 : .805), wheelY, z);
  parent.add(group);
  const tire = new THREE.LatheGeometry([
    new THREE.Vector2(.237, -.126), new THREE.Vector2(.295, -.126), new THREE.Vector2(.322, -.106),
    new THREE.Vector2(.328, -.082), new THREE.Vector2(.328, .082), new THREE.Vector2(.322, .108),
    new THREE.Vector2(.297, .132), new THREE.Vector2(.235, .132),
  ], detail * 2).rotateZ(Math.PI / 2);
  mesh(group, tire, rubber);
  const inner = new THREE.CylinderGeometry(.234, .234, .115, detail * 2).rotateZ(Math.PI / 2);
  mesh(group, inner, discs, [side * .025, 0, 0]);
  const rim = new THREE.TorusGeometry(.237, .012, 6, detail * 2).rotateY(Math.PI / 2);
  mesh(group, rim, metal, [side * .132, 0, 0]);
  mesh(group, new THREE.CylinderGeometry(.064, .077, .038, detail).rotateZ(Math.PI / 2), metal, [side * .118, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const outline = new THREE.Shape();
    outline.moveTo(-.031,.049); outline.lineTo(.032,.049);
    outline.lineTo(.018,.223); outline.quadraticCurveTo(0,.237,-.018,.223);
    outline.closePath();
    const spoke = mesh(group, new THREE.ExtrudeGeometry(outline, { depth: .023, bevelEnabled: detail > 12, bevelSize: .006, bevelThickness: .004, bevelSegments: 1 }), metal, [side*.105,0,0]);
    const a = i * Math.PI * .4;
    spoke.quaternion.setFromAxisAngle(new THREE.Vector3(1,0,0),a)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),side*Math.PI*.5));
    mesh(group,new THREE.CylinderGeometry(.011,.013,.006,6).rotateZ(Math.PI*.5),discs,
      [side*.141,Math.cos(a)*.037,Math.sin(a)*.037]);
  }
}

function makeCar(detail) {
  const scene = new THREE.Scene();
  const car = new THREE.Group();
  scene.add(car);
  const zSamples = [...new Set([...sections.map(row=>row[0]), cockpitStart, cockpitEnd,
    ...Array.from({ length: detail * 2 + 1 }, (_, i) => -2.24 + 4.48 * i / (detail * 2)),
    ...wheelZs.flatMap(z => Array.from({ length: detail + 1 }, (_, i) => z - arch + 2 * arch * i / detail))])]
    .sort((a,b) => a-b);
  for (const side of [-1,1]) {
    surface(car, zSamples.map(z => {
      const [, half, rocker, hood] = sectionAt(z);
      const offset = Math.min(...wheelZs.map(centre => Math.abs(z-centre)));
      const archY = offset < arch ? wheelY + Math.sqrt(arch ** 2 - offset ** 2) : rocker;
      const bottom = Math.max(rocker, archY);
      return [[side*(half-.095),bottom,z],[side*half,Math.max(bottom,rocker+.1),z],
        [side*(half-.018),Math.max(bottom,hood-.095),z],[side*(half-.125),hood,z]];
    }), paint);
    const inset = oval(car, black, side*.909, .524, -.78, .021,.093,.261, detail);
    inset.rotation.x = -.18;
    oval(car, paint, side*.622,.771,-1.041,.174,.098,.485,detail);
    oval(car, metal, side*.680,.665,.034,.10,.016,.025,detail);
    oval(car, paint, side*.972,.936,.560,.118,.048,.106,detail);
    oval(car, black, side*.850,.868,.566,.109,.023,.056,detail);
    const seat = oval(car, leather, side*.381,.624,-.20,.232,.132,.330,detail);
    seat.rotation.x = -.22;
    oval(car, leather, side*.385,.837,-.503,.221,.278,.125,detail).rotation.x = -.20;
    oval(car, leather, side*.388,1.042,-.543,.091,.084,.070,detail);
    mesh(car, new THREE.TorusGeometry(.126,.022,6,detail), black, [side*.392,1.025,-.643]);
    noseIntake(car,side,detail);
    headlamp(car,side,detail);
    for (const [x,z] of [[.651,-2.142],[.775,-2.111]]) {
      oval(car, trim, side*x,.630,z,.064,.064,.028,detail);
      oval(car, red, side*x,.630,z-.018,.052,.054,.017,detail);
    }
    for (const x of [.58,.68]) {
      mesh(car,new THREE.TorusGeometry(.043,.011,6,detail),metal,[side*x,.256,-2.117]);
    }
    axle(car,side,false,detail);
    axle(car,side,true,detail);
  }
  const fractions = [-1,-.82,-.60,-.35,0,.35,.60,.82,1];
  surface(car, zSamples.map(z => {
    const [,half,,hood] = sectionAt(z);
    return fractions.map(t=>[t*(half-.125),hood+.069*(1-t*t),z]);
  }),paint,(r,c)=>zSamples[r+1]<=cockpitStart||zSamples[r]>=cockpitEnd||c===0||c===fractions.length-2);
  for (const i of [0,sections.length-1]) {
    const [z,half,bottom,top]=sections[i];
    surface(car,[
      [[-half,bottom,z],[-half+.05,top,z],[half-.05,top,z],[half,bottom,z]],
      [[-half+.12,bottom-.035,z],[0,bottom-.045,z],[0,bottom-.045,z],[half-.12,bottom-.035,z]],
    ],paint);
  }
  const windshield = [[-.72,.795,.672],[-.43,.829,.732],[0,.838,.757],[.43,.829,.732],[.72,.795,.672]];
  const header = [[-.599,1.174,.299],[-.36,1.213,.283],[0,1.218,.275],[.36,1.213,.283],[.599,1.174,.299]];
  surface(car, [windshield,header], glass);
  for (const edge of [windshield,header,[windshield[0],header[0]],[windshield.at(-1),header.at(-1)]]) {
    const frame = new THREE.CatmullRomCurve3(edge.map(p=>new THREE.Vector3(...p)));
    mesh(car,new THREE.TubeGeometry(frame,detail,.016,6,false),paint);
  }
  mesh(car,new THREE.BoxGeometry(1.42,.13,1.43),black,[0,.436,-.015]);
  mesh(car,new THREE.BoxGeometry(1.37,.13,.173),black,[0,.734,.592]);
  const steering = mesh(car,new THREE.TorusGeometry(.124,.017,7,detail),black,[.355,.832,.385]);
  steering.rotation.x = .38;
  mesh(car,new THREE.BoxGeometry(.13,.193,1.12),leather,[0,.586,-.097]);
  const engine = oval(car,glass,0,.813,-1.308,.580,.026,.56,detail);
  engine.rotation.x=.012;
  for(let i=0;i<6;i++) mesh(car,new THREE.BoxGeometry(.69,.016,.031),black,[0,.788,-1.13-i*.081]);
  mesh(car,new THREE.BoxGeometry(.91,.111,.018),black,[0,.603,-2.193]);
  mesh(car,new THREE.BoxGeometry(.33,.022,.012),black,[0,.246,2.241]);
  for(let i=0;i<5;i++) mesh(car,new THREE.BoxGeometry(.029,.082,.015),black,[(i-2)*.074,.298,-2.239]);
  batchStaticParts(car);
  return scene;
}

await mkdir(output,{recursive:true});
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
for (const [suffix,detail] of [['',26],['-lod',12]]) {
  const buffer = await new GLTFExporter().parseAsync(makeCar(detail),{ binary:true });
  const doc = await io.readBinary(new Uint8Array(buffer));
  await doc.transform(weld(), draco({ quantizePosition: 14, quantizeNormal: 10 }));
  await io.write(resolve(output,'ferrari-360-spider'+suffix+'.glb'), doc);
}
