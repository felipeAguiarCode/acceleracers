import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyCatalog, type CameraMount } from '../src/content/catalog';
import { cameraTestCatalog } from '../development/studio/test-camera';

test('a global camera test uses the displayed scope even on a vehicle with its own camera', () => {
  const source = emptyCatalog();
  source.cameras.wangan = { props: { height: 4 } };
  source.cameras['wangan/f40'] = { props: { height: 8 } };
  source.cameras['wangan/f50'] = { props: { height: 6 } };
  const preview = cameraTestCatalog(source, 'wangan', 'f40', 'global');
  assert.deepEqual(preview.cameras.wangan, source.cameras.wangan);
  assert.equal(preview.cameras['wangan/f40'], undefined);
  assert.equal(source.cameras['wangan/f40'].props?.height, 8);
  assert.deepEqual(preview.cameras['wangan/f50'], source.cameras['wangan/f50']);
});
test('testing a free camera overlays only its pose on the selected car and preserves clips and the draft', () => {
  const source = emptyCatalog();
  source.cameras.outrun = {
    clips: { race: [{ time: 0, position: [1, 2, 3], target: [0, 1, 0], fov: 55 }] },
  };
  source.cameras['outrun/f40'] = { props: { height: 8 }, clips: { drift: [] } };
  const draft = structuredClone(source);
  const pose: CameraMount = { position: [2, 1, -3], rotation: [0, 0, 0, 1], fov: 8 };
  const preview = cameraTestCatalog(source, 'outrun', 'f40', 'car', pose);
  assert.deepEqual(preview.cameras['outrun/f40'], { ...source.cameras['outrun/f40'], mount: pose });
  pose.position[0] = 64;
  assert.equal(preview.cameras['outrun/f40'].mount?.position[0], 2);
  assert.deepEqual(source, draft);
});
