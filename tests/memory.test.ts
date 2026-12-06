import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collectResources, disposeResources } from '../src/render/dispose';
import { geometryForInstances } from '../src/render/instanceGeometry';
import { meterContext } from '../src/render/gpuMeter';
import { createAudioLibrary } from '../src/audio/assets';
// @ts-expect-error a plain .mjs tool without types
import { chunkPlan } from '../development/audio-studio/eurobeat/chunk-music.mjs';

// R294: memory management in the spirit of the PS2-era racers (Burnout 3, Need for Speed): nothing kept that is out
// of use, a budget measured in development builds, the music streamed through a small buffer.

test('a circuit\'s instanced props give their instance buffers back: dispose reaches every InstancedMesh', () => {
  const root = new THREE.Group();
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshBasicMaterial();
  const meshes = [0, 1, 2].map(() => new THREE.InstancedMesh(geometryForInstances(geometry), material, 8));
  for (const mesh of meshes) root.add(mesh);
  const disposed: string[] = [];
  meshes.forEach((mesh, index) => mesh.addEventListener('dispose', () => disposed.push(`mesh ${index}`)));
  geometry.addEventListener('dispose', () => disposed.push('geometry'));
  const resources = collectResources(root);
  assert.equal(resources.instanced?.size, 3);
  disposeResources(resources);
  // Each mesh's own dispose (three.js then deletes its instanceMatrix / instanceColor buffers), and the shared
  // geometry once (the views only drop their vertex-array state).
  assert.deepEqual(disposed.sort(), ['geometry', 'mesh 0', 'mesh 1', 'mesh 2']);
});

test('what `keep` lists is not disposed, instanced meshes included', () => {
  const root = new THREE.Group();
  const kept = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  const gone = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  root.add(kept, gone);
  let keptDisposed = false;
  let goneDisposed = false;
  kept.addEventListener('dispose', () => { keptDisposed = true; });
  gone.addEventListener('dispose', () => { goneDisposed = true; });
  disposeResources(collectResources(root), { keep: collectResources(kept) });
  assert.equal(keptDisposed, false);
  assert.equal(goneDisposed, true);
});

/** A WebGL2 context good enough for the meter: bindings, and the allocating calls as no-ops. */
function fakeGl() {
  const C = {
    ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, ARRAY_BUFFER_BINDING: 0x8894, ELEMENT_ARRAY_BUFFER_BINDING: 0x8895,
    TEXTURE_2D: 0x0de1, TEXTURE_CUBE_MAP: 0x8513, TEXTURE_BINDING_2D: 0x8069, TEXTURE_BINDING_CUBE_MAP: 0x8514,
    TEXTURE_3D: 0x806f, TEXTURE_2D_ARRAY: 0x8c1a, TEXTURE_BINDING_3D: 0x806a, TEXTURE_BINDING_2D_ARRAY: 0x8c1d,
    RENDERBUFFER: 0x8d41, RENDERBUFFER_BINDING: 0x8ca7, RGBA: 0x1908, RGBA8: 0x8058, UNSIGNED_BYTE: 0x1401, DEPTH24_STENCIL8: 0x88f0,
    RGBA16F: 0x881a, HALF_FLOAT: 0x140b, FLOAT: 0x1406, RED: 0x1903, RG: 0x8227,
  };
  const bound: Record<number, unknown> = {};
  const gl = {
    ...C,
    bindBuffer(target: number, buffer: unknown) { bound[target === C.ARRAY_BUFFER ? C.ARRAY_BUFFER_BINDING : C.ELEMENT_ARRAY_BUFFER_BINDING] = buffer; },
    bindTexture(target: number, texture: unknown) { bound[target === C.TEXTURE_2D ? C.TEXTURE_BINDING_2D : C.TEXTURE_BINDING_CUBE_MAP] = texture; },
    bindRenderbuffer(_target: number, renderbuffer: unknown) { bound[C.RENDERBUFFER_BINDING] = renderbuffer; },
    getParameter(name: number) { return bound[name] ?? null; },
  } as Record<string, unknown> & typeof C & { bindBuffer(target: number, buffer: unknown): void; bindTexture(target: number, texture: unknown): void; bindRenderbuffer(target: number, renderbuffer: unknown): void };
  const noop = (..._args: unknown[]) => undefined;
  for (const name of ['bufferData', 'deleteBuffer', 'texImage2D', 'texImage3D', 'texStorage2D', 'texStorage3D', 'texSubImage2D', 'compressedTexImage2D', 'generateMipmap', 'deleteTexture', 'renderbufferStorage', 'renderbufferStorageMultisample', 'deleteRenderbuffer']) gl[name] = noop;
  return gl as typeof gl & Record<string, (...args: unknown[]) => void>;
}

test('the GPU meter counts what WebGL is asked to allocate, by kind, and forgets what is deleted', () => {
  const gl = fakeGl();
  const meter = meterContext(gl as unknown as WebGL2RenderingContext);
  const vertices = {};
  const indices = {};
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(300), 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(60), 0);
  const image = {};
  gl.bindTexture(gl.TEXTURE_2D, image);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, { width: 256, height: 128 });
  gl.generateMipmap(gl.TEXTURE_2D);
  const target = {};
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 64, 32);
  const msaa = {};
  gl.bindRenderbuffer(gl.RENDERBUFFER, msaa);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH24_STENCIL8, 100, 50);
  let report = meter.report();
  assert.equal(report.buffers, 300 * 4 + 60 * 2);
  assert.equal(report.images, 256 * 128 * 4 + Math.round(256 * 128 * 4 / 3));
  assert.equal(report.targets, 64 * 32 * 8);
  assert.equal(report.renderbuffers, 100 * 50 * 4 * 4);
  assert.deepEqual(report.counts, { buffers: 2, textures: 2, renderbuffers: 1 });
  gl.deleteBuffer(vertices);
  gl.deleteTexture(image);
  gl.deleteRenderbuffer(msaa);
  report = meter.report();
  assert.equal(report.buffers, 120);
  assert.equal(report.images, 0);
  assert.equal(report.renderbuffers, 0);
  assert.ok(report.peak >= 300 * 4 + 120 + 256 * 128 * 4);
});

test('the music\'s pieces: every sample covered, neighbours overlapping on both sides, the last ending with the song', () => {
  const rate = 44100;
  const samples = Math.round(190.037 * rate);
  const plan = chunkPlan(samples, rate, 12, 0.5) as { k: number; start: number; end: number }[];
  assert.equal(plan.length, Math.ceil(samples / (12 * rate)));
  assert.equal(plan[0].start, 0);
  assert.equal(plan.at(-1)!.end, samples);
  for (let k = 1; k < plan.length; k++) {
    // Piece k begins 0.5 s before its boundary, the previous one ends 0.5 s after it.
    assert.equal(plan[k].start, k * 12 * rate - 0.5 * rate);
    assert.equal(plan[k - 1].end, Math.min(samples, k * 12 * rate + 0.5 * rate));
    assert.ok(plan[k - 1].end - plan[k].start >= rate, 'a second of overlap around each boundary');
  }
});

test('a recording another engine voice plays from is never released: in a duel the rival keeps the player\'s (claims)', async () => {
  const originalFetch = globalThis.fetch;
  const index = { baseUrl: 'a/', files: [{ id: 'player-engine', file: 'p.mp3', license: 'x' }, { id: 'rival-engine', file: 'r.mp3', license: 'x' }] };
  globalThis.fetch = (async () => ({ ok: true, json: async () => index, arrayBuffer: async () => new ArrayBuffer(8) })) as unknown as typeof fetch;
  try {
    let decoded = 0;
    const context = { decodeAudioData: async () => { decoded++; return { length: 48000, numberOfChannels: 2 } as AudioBuffer; } };
    const library = createAudioLibrary(context as unknown as BaseAudioContext, 'index.json');
    const player = {};
    const rival = {};
    await library.load('player-engine');
    library.claim(player, ['player-engine']);
    await library.load('rival-engine');
    library.claim(rival, ['rival-engine']);
    // The rival's engine lets go of every recording it does not use, as engine.setCar does.
    library.release(['player-engine']);
    assert.equal(library.stats().loaded, 2, 'the player\'s recording is still counted');
    await library.load('player-engine');
    assert.equal(decoded, 2, 'and loading it again does not decode a second copy');
    // Once the player's voice lets go of it (another car, or dispose), it can be released.
    library.claim(player, []);
    library.release(['player-engine']);
    assert.equal(library.stats().loaded, 1);
    assert.equal(library.stats().bytes, 48000 * 2 * 4);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
