import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, unpartition, weld } from '@gltf-transform/functions';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const input = process.argv[2];
if (!input) throw Error('Informe a pasta dist dos seis GLBs originais do Jaguar.');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const result = new Document();

function unpack(raw) {
  const length = raw.readUInt32LE(12);
  const json = JSON.parse(raw.toString('utf8', 20, 20 + length));
  const bytes = view => {
    const { byteOffset = 0, byteLength } = json.bufferViews[view];
    return raw.subarray(length + 28 + byteOffset, length + 28 + byteOffset + byteLength);
  };
  return { json, bytes };
}

for (const skin of ['original', 'british', 'heritage']) {
  const name = 'jaguar-vision-gt-coupe' + (skin === 'original' ? '' : '-' + skin);
  const closed = await readFile(resolve(input, `${name}.glb`));
  const opened = await readFile(resolve(input, `${name}-exposicao.glb`));
  const a = unpack(closed);
  const b = unpack(opened);
  for (const key of ['accessors', 'meshes', 'materials', 'textures', 'scenes']) assert.deepEqual(a.json[key], b.json[key]);
  for (const key of ['accessors', 'images']) {
    a.json[key].forEach((item, i) => assert.ok(a.bytes(item.bufferView).equals(b.bytes(b.json[key][i].bufferView)), `${name}: ${key} ${i}`));
  }
  const source = await io.readBinary(closed);
  const scene = source.getRoot().listScenes()[0].setName(skin);
  const byName = new Map(source.getRoot().listNodes().map(node => [node.getName(), node]));
  const transforms = ['translation', 'rotation', 'scale'];
  a.json.nodes.forEach((node, i) => {
    const posed = b.json.nodes[i];
    const pose = Object.fromEntries(transforms.filter(key => JSON.stringify(node[key]) !== JSON.stringify(posed[key])).map(key => [key, posed[key]]));
    const fixed = ({ translation, rotation, scale, ...rest }) => rest;
    assert.deepEqual(fixed(node), fixed(posed));
    if (Object.keys(pose).length) {
      const target = byName.get(node.name);
      assert.ok(target && a.json.nodes.filter(other => other.name === node.name).length === 1, node.name);
      target.setExtras({ ...target.getExtras(), showroomPose: pose });
    }
  });
  mergeDocuments(result, source);
  if (skin === 'original') result.getRoot().setDefaultScene(result.getRoot().listScenes().find(entry => entry.getName() === scene.getName()));
}

// Remove exact duplicates only. UV seams, authored normals, clearcoat and joint nodes are kept.
await result.transform(dedup({ keepUniqueNames: true }), weld({ tolerance: 0 }), dedup({ keepUniqueNames: true }), unpartition());
const output = resolve('dist/assets/cars/jaguar-vision-gt-coupe.glb.gz');
const binary = await io.writeBinary(result);
const packed = gzipSync(binary, { level: 9 });
await mkdir(resolve(output, '..'), { recursive: true });
await writeFile(output, packed);
console.log(`Jaguar: ${binary.byteLength} bytes GLB, ${packed.byteLength} bytes gzip`);
