import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CIRCUITS, TUNNEL_FADE, selectCircuit, tunnelAt } from '../src/circuits';
import { STAGES } from '../src/stages';
import { RAIL_OFFSET } from '../src/track';
import { isCleared, keepClear, getMatrix, setClearZones } from '../src/world/common';
import { nearTunnel, tunnelClearZones } from '../src/world/tunnels';
import { createLightTrails, LIGHT_TRAILS } from '../src/render/lightTrails';
import { createChaseRig, SHIFT_KICK, type ChaseInput } from '../src/render/camera';
import { POST } from '../src/render/post';
import { bassRumbleAmount, dopplerRatios, RAIL_RING, SPEED_OF_SOUND } from '../src/audio/sfx';
import { gearWhineFrequency, WHINE } from '../src/audio/engine';
import { tunnelImpulse, TUNNEL_REVERB } from '../src/audio/mixer';

test('every circuit has its tunnels on the course, clear of the gates and the stage starts', () => {
  for (const circuit of CIRCUITS) {
    selectCircuit(circuit.id);
    assert.ok(circuit.tunnels.length >= 2, `${circuit.id}: tunnels`);
    for (const tunnel of circuit.tunnels) {
      assert.ok(tunnel.end - tunnel.start >= 300, `${circuit.id} ${tunnel.name}: long enough to feel`);
      assert.ok(tunnel.start > 200 && tunnel.end < circuit.profile.length - 200, `${circuit.id} ${tunnel.name}: away from start and finish`);
      for (const stage of STAGES) assert.ok(Math.abs(stage.start - tunnel.start) > 120 && (stage.start < tunnel.start - 120 || stage.start > tunnel.end + 120), `${circuit.id} ${tunnel.name}: checkpoint gate at ${stage.start}`);
      assert.ok(tunnel.name.length > 0 && tunnel.jp.length > 0);
    }
  }
  selectCircuit('coast');
});

test('tunnelAt: 0 in the open, rises through the portal, 1 deep inside, back to 0 after the exit', () => {
  const coast = CIRCUITS.find(circuit => circuit.id === 'coast')!;
  const [tunnel] = coast.tunnels;
  assert.equal(tunnelAt(tunnel.start - 50, coast), 0);
  assert.equal(tunnelAt((tunnel.start + tunnel.end) / 2, coast), 1);
  assert.equal(tunnelAt(tunnel.start + TUNNEL_FADE, coast), 1);
  assert.equal(tunnelAt(tunnel.end + 50, coast), 0);
  let previous = -1;
  for (let d = tunnel.start - 15; d <= tunnel.start + TUNNEL_FADE; d += 2.5) {
    const value = tunnelAt(d, coast);
    assert.ok(value >= previous, `monotonic at ${d}`);
    previous = value;
  }
  assert.ok(tunnelAt(tunnel.start - 5, coast) > 0 && tunnelAt(tunnel.start - 5, coast) < 0.3, 'the reverb starts just before the portal');
});

test('props stay out of the tunnels and the hills over them; the guardrail and its reflectors stay', () => {
  const coast = selectCircuit('coast');
  setClearZones(tunnelClearZones(coast));
  const [tunnel] = coast.tunnels;
  const middle = (tunnel.start + tunnel.end) / 2;
  assert.equal(isCleared(middle, 12.6, 0), true, 'a roadside tree inside the tunnel');
  assert.equal(isCleared(middle, -40, 3), true, 'a rock under the hill');
  assert.equal(isCleared(middle, RAIL_OFFSET - 0.08, 1), false, 'a reflector on the rail');
  assert.equal(isCleared(middle, 0, 7.6), true, 'a gantry beam would cut the vault');
  assert.equal(isCleared(tunnel.start - 200, 12.6, 0), false, 'outside the tunnel');
  // getMatrix drops a cleared prop (zero scale) only while a theme places its props.
  const basis = (matrix: THREE.Matrix4) => Math.hypot(...matrix.elements.slice(0, 11));
  assert.equal(basis(keepClear(() => getMatrix(middle, 12.6, 0, new THREE.Vector3(1, 1, 1)))), 0);
  assert.ok(basis(getMatrix(middle, 12.6, 0, new THREE.Vector3(1, 1, 1))) > 1);
  assert.equal(nearTunnel(coast, tunnel.start - 5, 12), true, 'no street lamp by the portal');
  assert.equal(nearTunnel(coast, tunnel.start - 50, 12), false);
  setClearZones([]);
});

test('tail light trails: only at very high speed under hard throttle, gone when braking', () => {
  const trails = createLightTrails();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2, -6);
  const lamps: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(-0.6, 0.8, 0), new THREE.Vector3(0.6, 0.8, 0)];
  const drive = (speedKmh: number, throttle: number, pulling: boolean, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      for (const lamp of lamps) lamp.z += speedKmh / 3.6 / 60;
      trails.update(1 / 60, { lamps, camera, speedKmh, throttle, pulling });
    }
  };
  drive(180, 1, true, 1.5);
  assert.equal(trails.strength < 0.01, true, 'not at 180 km/h');
  assert.equal(trails.object.visible, false);
  drive(LIGHT_TRAILS.full + 10, 1, true, 2);
  assert.ok(trails.strength > 0.8, `full at ${LIGHT_TRAILS.full} km/h: ${trails.strength}`);
  assert.equal(trails.object.visible, true);
  // The streak never gets longer than its bounded length (it is squeezed, not stretched by speed).
  const positions = trails.object.geometry.attributes.position.array as Float32Array;
  let longest = 0;
  for (let i = 0; i < LIGHT_TRAILS.samples * 2; i += 2) longest = Math.max(longest, Math.hypot(positions[i * 3] - positions[0], positions[i * 3 + 1] - positions[1], positions[i * 3 + 2] - positions[2]));
  assert.ok(longest <= LIGHT_TRAILS.length + 0.5, `streak ${longest.toFixed(2)} m`);
  drive(LIGHT_TRAILS.full + 10, 0, false, 1);
  assert.ok(trails.strength < 0.05, 'fades out under braking');
  trails.dispose();
});

test('gear shift kick: a short pitch kick on upshifts (bigger on a perfect shift), the other way on downshifts', () => {
  const peak = (up: boolean, perfect: boolean) => {
    const rig = createChaseRig();
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 2000);
    const input: ChaseInput = { position: new THREE.Vector3(), bodyYaw: 0, travelYaw: 0, roadYaw: 0, grade: 0, speedKmh: 200, slip: 0, steering: 0, drifting: false, driftTime: 0 };
    for (let i = 0; i < 60; i++) rig.update(camera, input, 1 / 60);
    rig.addShiftKick(up, perfect);
    let extreme = 0;
    for (let i = 0; i < 12; i++) { rig.update(camera, input, 1 / 60); if (Math.abs(rig.shiftKick) > Math.abs(extreme)) extreme = rig.shiftKick; }
    for (let i = 0; i < 60; i++) rig.update(camera, input, 1 / 60);
    return { extreme, settled: rig.shiftKick };
  };
  const up = peak(true, false);
  const perfect = peak(true, true);
  const down = peak(false, false);
  assert.ok(up.extreme > 0.004, `upshift kick ${up.extreme}`);
  assert.ok(perfect.extreme > up.extreme, 'perfect shift kicks harder');
  assert.ok(down.extreme < 0, 'downshift kicks the other way');
  assert.ok(Math.abs(perfect.extreme) <= SHIFT_KICK.maxAngle + 1e-9, 'kept small');
  for (const run of [up, perfect, down]) assert.ok(Math.abs(run.settled) < 0.002, `settles within a second: ${run.settled}`);
});

test('dynamic fisheye grows with speed and stays subtle', () => {
  assert.ok(POST.fisheye.start >= 100 && POST.fisheye.full > POST.fisheye.start);
  assert.ok(POST.fisheye.amount > 0 && POST.fisheye.amount <= 0.15);
});

test('audio maths: Doppler, bass rumble, gear whine, guardrail ring', () => {
  const [up, down] = dopplerRatios(40);
  assert.ok(up > 1.1 && down < 0.91, `${up} ${down}`);
  assert.ok(Math.abs(up - SPEED_OF_SOUND / (SPEED_OF_SOUND - 40)) < 1e-9);
  const [still, stillDown] = dopplerRatios(0);
  assert.equal(still, 1); assert.equal(stillDown, 1);
  assert.equal(bassRumbleAmount(200), 0);
  assert.equal(bassRumbleAmount(360), 1);
  assert.ok(bassRumbleAmount(300) > 0 && bassRumbleAmount(300) < bassRumbleAmount(330));
  assert.equal(gearWhineFrequency(6000), 6000 / 60 * WHINE.teeth);
  assert.ok(gearWhineFrequency(8000) > 2000, 'high pitched near the limiter');
  for (let i = 1; i < RAIL_RING.length; i++) {
    assert.ok(RAIL_RING[i][0] > RAIL_RING[i - 1][0] && RAIL_RING[i][1] < RAIL_RING[i - 1][1], 'higher partials die sooner');
    assert.ok(Math.abs(RAIL_RING[i][0] / RAIL_RING[0][0] - Math.round(RAIL_RING[i][0] / RAIL_RING[0][0])) > 0.05, 'inharmonic (metal, not a string)');
  }
});

test('tunnel reverb impulse: early slaps, then a tail that decays', () => {
  const channels: Float32Array[] = [];
  const fake = {
    sampleRate: 22050,
    createBuffer(count: number, length: number) {
      for (let i = 0; i < count; i++) channels.push(new Float32Array(length));
      return { getChannelData: (index: number) => channels[index] };
    },
  } as unknown as BaseAudioContext;
  tunnelImpulse(fake);
  assert.equal(channels.length, 2);
  const data = channels[0];
  assert.equal(data.length, Math.round(TUNNEL_REVERB.seconds * 22050));
  const rms = (from: number, to: number) => { let sum = 0; for (let i = from; i < to; i++) sum += data[i] * data[i]; return Math.sqrt(sum / (to - from)); };
  const tenth = Math.floor(data.length / 10);
  assert.ok(rms(0, tenth) > rms(data.length - tenth, data.length) * 20, 'the tail dies away');
  assert.ok(Math.abs(data[Math.round(TUNNEL_REVERB.early[0] * 22050)]) > 0.3, 'a first slap off the wall');
  assert.notDeepEqual(channels[0].slice(0, 2000), channels[1].slice(0, 2000), 'stereo');
});
