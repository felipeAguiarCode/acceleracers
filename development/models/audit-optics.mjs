// Run from the game root with node --import tsx development/models/audit-optics.mjs [car,car].
// The JSON report records the first visible material and the nearest matching lens for each pin.
import { mkdir, writeFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { Matrix4, Ray, Triangle, Vector2, Vector3 } from 'three';
import { headLamp, rearLensLayout } from '../../src/carLights.ts';
import { content } from '../../src/content/catalog.ts';
import { CARS } from '../../src/game.ts';
import { isRearLens } from '../../src/render/vehicleOptics.ts';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
});
const selection = new Set(process.argv[2]?.split(',') ?? CARS.map(car => car.id));
const frontName = /head.?lamp|head.?light|front.?light|projector|phare|scheinwerfer|silviacolor.*hlens|fl_casing|f_light_led|light_glass/i;
const diagnostics = [];
const round = value => Math.round(value * 1000) / 1000;

async function audit(car, path) {
  const model = car.taxiBase ?? content.cars[car.id]?.base ?? car.id;
  const doc = await io.read(`dist/${path}`);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const bounds = getBounds(scene);
  const scale = car.length / (bounds.max[2] - bounds.min[2]);
  const center = bounds.max.map((v, i) => i === 1 ? bounds.min[i] : (v + bounds.min[i]) / 2);
  const anchor = new Vector3(...center);
  const edit = content.cars[car.id];
  const [x, y, z] = headLamp(car.id, car.length);
  const [rx, ry, rz] = edit?.rear ?? [];
  const frontPins = [edit?.frontRight ?? [-x, y, z], [x, y, z]];
  const rearPins = edit?.rearLamps ?? rearLensLayout(car).flatMap(([px, py], group) => [
    group === 0 ? edit?.rearRight ?? [-(rx ?? px), ry ?? py, rz] : [-px, py],
    group === 0 ? [rx ?? px, ry ?? py, rz] : [px, py],
  ]);
  const pins = [...frontPins.map(p => ({ p, sign: 1 })), ...rearPins.map(p => ({ p, sign: -1 }))];
  const samples = pins.map(({ p, sign }) => [-0.12, -0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09, 0.12].flatMap(
    dy => [-0.15, -0.12, -0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09, 0.12, 0.15].map(dx => {
      const ray = new Ray(new Vector3(p[0] + dx, p[1] + dy, sign * (car.length / 2 + 0.3)), new Vector3(0, 0, -sign));
      return { ray, dxy: Math.hypot(dx, dy), hit: null };
    }),
  ));
  const tri = new Triangle();
  const bary = new Vector3();
  const intersection = new Vector3();
  const uv = new Vector2();
  const tmp = [];
  scene.traverse(node => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const world = new Matrix4().fromArray(node.getWorldMatrix());
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const index = prim.getIndices()?.getArray();
      const material = prim.getMaterial();
      const uvAccess = prim.getAttribute(`TEXCOORD_${material?.getBaseColorTextureInfo()?.getTexCoord() ?? 0}`);
      const vertices = Array.from({ length: pos.getCount() }, (_, i) => {
        const v = new Vector3().fromArray(pos.getElement(i, tmp)).applyMatrix4(world);
        return v.sub(anchor).multiplyScalar(scale);
      });
      for (let i = 0; i + 2 < (index?.length ?? vertices.length); i += 3) {
        const a = index?.[i] ?? i, b = index?.[i + 1] ?? i + 1, c = index?.[i + 2] ?? i + 2;
        tri.set(vertices[a], vertices[b], vertices[c]);
        const minZ = Math.min(tri.a.z, tri.b.z, tri.c.z), maxZ = Math.max(tri.a.z, tri.b.z, tri.c.z);
        if (minZ > -car.length * 0.22 && maxZ < car.length * 0.22) continue;
        const minX = Math.min(tri.a.x, tri.b.x, tri.c.x), maxX = Math.max(tri.a.x, tri.b.x, tri.c.x);
        const minY = Math.min(tri.a.y, tri.b.y, tri.c.y), maxY = Math.max(tri.a.y, tri.b.y, tri.c.y);
        for (let pin = 0; pin < pins.length; pin++) {
          const { p, sign } = pins[pin];
          if (p[0] < minX - 0.15 || p[0] > maxX + 0.15 || p[1] < minY - 0.12 || p[1] > maxY + 0.12) continue;
          if (sign === 1 ? maxZ < car.length * 0.22 : minZ > -car.length * 0.22) continue;
          for (const sample of samples[pin]) {
            const { ray, hit } = sample;
            if (ray.origin.x < minX || ray.origin.x > maxX || ray.origin.y < minY || ray.origin.y > maxY) continue;
            if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, intersection)) continue;
            if (hit && sign * hit.position[2] >= sign * intersection.z) continue;
            uv.set(0, 0);
            if (uvAccess && tri.getBarycoord(intersection, bary)) {
              for (const [id, weight] of [[a, bary.x], [b, bary.y], [c, bary.z]]) {
                const [u, v] = uvAccess.getElement(id, tmp);
                uv.x += u * weight;
                uv.y += v * weight;
              }
            }
            sample.hit = { position: intersection.toArray(), material, uv: uv.toArray(), part: node.getName() };
          }
        }
      }
    }
  });

  const textures = new Map();
  async function colorOf(hit) {
    const factor = hit.material?.getBaseColorFactor() ?? [1, 1, 1, 1];
    const tex = hit.material?.getBaseColorTexture();
    if (!tex?.getImage()) return factor.slice(0, 3).map(round);
    if (!textures.has(tex)) {
      const image = sharp(tex.getImage()).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }).catch(() => null);
      textures.set(tex, image);
    }
    const image = await textures.get(tex);
    if (!image) return factor.slice(0, 3).map(round);
    const { width, height, channels } = image.info;
    const [u, v] = hit.uv.map(value => ((value % 1) + 1) % 1);
    const offset = (Math.floor(v * height) * width + Math.floor(u * width)) * channels;
    return factor.slice(0, 3).map((value, i) => round(value * image.data[offset + i] / 255));
  }

  async function evidence(sample, sign) {
    const { hit, dxy } = sample;
    if (!hit) return null;
    const name = hit.material?.getName() ?? '';
    const color = await colorOf(hit);
    const red = color[0] > 0.19 && color[0] > Math.max(color[1], color[2]) * 1.65 && !/^rc_paint$/.test(name);
    const label = sign === 1
      ? frontName.test(name + ' ' + hit.part) && !/rear|tail|backlight/i.test(name + ' ' + hit.part)
      : isRearLens(name, model) || /tail.?light|rear.?lamp|back.?light/i.test(name);
    return { position: hit.position.map(round), name, color, label, red, dxy: round(dxy) };
  }
  const descriptions = [];
  for (const [i, { p, sign }] of pins.entries()) {
    const hits = (await Promise.all(samples[i].map(sample => evidence(sample, sign)))).filter(Boolean).sort((a, b) => a.dxy - b.dxy);
    const nearest = hits[0]?.dxy === 0 ? hits[0] : null;
    const lens = hits.find(hit => sign === 1 ? hit.label : hit.label && hit.red)
      ?? hits.find(hit => hit.label || sign === -1 && hit.red);
    descriptions.push({ p, nearest, lens });
  }
  return { front: descriptions.slice(0, 2), rear: descriptions.slice(2) };
}

for (const car of CARS.filter(car => selection.has(car.id))) {
  const modelPath = car.modelPath ?? `assets/models/${car.taxiBase ?? car.id}.glb`;
  const record = { id: car.id };
  for (const [label, path] of [['full', modelPath], ['lod', modelPath.replace(/\.glb$/, '-lod.glb')], ['ultra', modelPath.replace(/\.glb$/, '-lod-ultra.glb')]]) {
    try {
      record[label] = await audit(car, path);
    } catch (error) {
      record[label] = { error: error.message };
    }
  }
  diagnostics.push(record);
}
await mkdir('development/output', { recursive: true });
await writeFile('development/output/optics-audit.json', JSON.stringify(diagnostics, null, 2));
const pins = diagnostics.flatMap(record => [record.full, record.lod, record.ultra].flatMap(model => [...model.front ?? [], ...model.rear ?? []]));
console.log(`${diagnostics.length} cars, ${pins.length} pins, ${pins.filter(pin => !pin.nearest).length} pins without a surface. Report in development/output/optics-audit.json`);
