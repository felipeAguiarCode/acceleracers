import * as THREE from 'three';
import { createRaceRenderer } from '../../src/renderer.ts';
import { createGame } from '../../src/game.ts';
import { selectCircuit } from '../../src/circuits.ts';
import { createTraffic } from '../../src/traffic.ts';
import { CAMERA_PRESETS } from '../../src/render/camera.ts';
import {
  applyMount,
  captureCamera,
  clipFadeOut,
  clipWeight,
  createClipSampler,
  measureMount,
} from '../../src/content/cameraFraming.ts';

const up = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;

export async function openStage() {
  const params = new URLSearchParams(location.search),
    car = params.get('car');
  const circuit = selectCircuit(params.get('track'));
  const state = createGame(car, 'auto', 73451);
  const traffic = createTraffic(73451, 0);
  const renderer = createRaceRenderer(
    document.querySelector('#stage'),
    (loaded, total) => {
      window.frameElement?.dispatchEvent(
        new CustomEvent('camera-loading', { detail: Math.round((loaded / total) * 100) }),
      );
    },
    { previewCar: state.car.id },
  );
  let stopped = false,
    raf = 0;
  const resize = new ResizeObserver(() => renderer.resize());
  resize.observe(document.body);
  function dispose() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    resize.disconnect();
    renderer.dispose();
  }
  window.addEventListener('pagehide', dispose, { once: true });
  try {
    await renderer.ready;
  } catch (error) {
    dispose();
    throw error;
  }
  if (stopped) return;
  const canvas = renderer.debugThree().renderer.domElement;
  canvas.tabIndex = 0;
  const free = new THREE.PerspectiveCamera(),
    base = new THREE.PerspectiveCamera();
  const anchor = new THREE.Vector3(),
    vehicleRotation = new THREE.Quaternion(),
    inverse = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'),
    motion = new THREE.Vector3();
  const sampleClip = createClipSampler(),
    held = new Set();
  let config,
    scenario = 'race',
    control = 'follow',
    scenarioTime = 0,
    time = 0,
    playing = false,
    previewTransition = false,
    paused = false,
    suspended = false;
  let previous = performance.now(),
    dt = 0,
    baseYaw = 0,
    shownFrame,
    offset,
    keyIndex,
    drag;
  function focus() {
    canvas.focus({ preventScroll: true });
  }
  function setControl(next) {
    control = next;
    held.clear();
    drag = undefined;
    canvas.classList.toggle('fly', next === 'free');
  }
  function enterFree() {
    if (!shownFrame) return false;
    const camera = renderer.debugThree().camera;
    vehicleRotation.setFromAxisAngle(up, baseYaw);
    free.position.copy(camera.position).sub(anchor).applyQuaternion(inverse.copy(vehicleRotation).invert());
    free.quaternion.copy(inverse).multiply(camera.quaternion);
    free.fov = camera.fov;
    offset = measureMount(base, camera);
    playing = false;
    setControl('free');
    focus();
    return true;
  }
  function aimAtCar() {
    if (control !== 'free') return;
    free.lookAt(0, 0.85, 0);
    focus();
  }
  function moveFree() {
    motion.set(
      Number(held.has('KeyD') || held.has('ArrowRight')) -
        Number(held.has('KeyA') || held.has('ArrowLeft')),
      0,
      Number(held.has('KeyS') || held.has('ArrowDown')) - Number(held.has('KeyW') || held.has('ArrowUp')),
    );
    motion.normalize().applyQuaternion(free.quaternion);
    motion.y += Number(held.has('KeyE')) - Number(held.has('KeyQ'));
    free.position.addScaledVector(motion, dt * (held.has('ShiftLeft') || held.has('ShiftRight') ? 18 : 5));
  }
  const flyKeys = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyE',
    'KeyQ',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'ShiftLeft',
    'ShiftRight',
  ]);
  canvas.addEventListener('keydown', (e) => {
    if (control !== 'free') return;
    if (e.code === 'KeyF') {
      e.preventDefault();
      aimAtCar();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      setControl('follow');
      window.frameElement.dispatchEvent(new Event('camera-follow'));
      return;
    }
    if (flyKeys.has(e.code) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      held.add(e.code);
    }
  });
  canvas.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', (e) => {
    if (control !== 'free' || e.button !== 0) return;
    focus();
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    euler.setFromQuaternion(free.quaternion, 'YXZ');
    euler.y -= (e.clientX - drag.x) * 0.004;
    euler.x = clamp(euler.x - (e.clientY - drag.y) * 0.004, -Math.PI / 2 + 0.015, Math.PI / 2 - 0.015);
    free.quaternion.setFromEuler(euler);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (control !== 'free') return;
      e.preventDefault();
      free.fov = clamp(free.fov + Math.sign(e.deltaY) * 2, 12, 145);
    },
    { passive: false },
  );
  function direct(camera, position, yaw) {
    anchor.copy(position);
    baseYaw = yaw;
    base.position.copy(camera.position);
    base.quaternion.copy(camera.quaternion);
    base.fov = camera.fov;
    if (config.mount) applyMount(camera, config.mount);
    if (control === 'free') {
      moveFree();
      vehicleRotation.setFromAxisAngle(up, yaw);
      camera.position.copy(free.position).applyQuaternion(vehicleRotation).add(position);
      camera.quaternion.copy(vehicleRotation).multiply(free.quaternion);
      camera.fov = free.fov;
      camera.updateProjectionMatrix();
      offset = measureMount(base, camera);
    } else if (control === 'key' || control === 'clip') {
      const weight =
        control === 'clip' && previewTransition ? clipWeight(time, config.frames.at(-1).time) : 1;
      sampleClip(camera, config.frames, time, position, yaw, weight);
    }
    shownFrame = captureCamera(camera, position, yaw);
  }
  const extras = { directCamera: direct, showCameraCar: false };
  function tick(now) {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (!config || suspended) return;
    if (!paused) scenarioTime += dt;
    const drift = scenario === 'drift',
      speed = drift ? 145 : 175;
    const length = circuit.profile.length,
      start = clamp(config.distance, 0, Math.max(0, length - 2));
    state.distance = (start + (scenarioTime * speed) / 3.6) % length;
    state.speed = speed;
    state.elapsed = scenarioTime;
    state.drifting = drift;
    state.driftPhase = drift ? 'drift' : 'grip';
    state.driftTime = drift ? scenarioTime + 1 : 0;
    state.slip = state.yawOffset = drift ? 0.48 + 0.06 * Math.sin(scenarioTime * 0.85) : 0;
    state.steering = drift ? -0.48 : 0;
    state.multiplier = drift ? 2 : 1;
    if (playing && control === 'clip') {
      const duration = config.frames.at(-1)?.time ?? 0;
      time += dt;
      if (time >= duration + clipFadeOut) {
        playing = false;
        time = duration;
        setControl('follow');
      }
    }
    extras.showCameraCar = control !== 'follow' || !!config.mount?.position.some((v) => Math.abs(v) > 0.1);
    renderer.render(state, traffic, 'race', paused ? 0 : dt, now / 1000, config.index, 1, extras);
  }
  raf = requestAnimationFrame(tick);
  return {
    configure(next) {
      const changed = !config || config.id !== next.id || config.scope !== next.scope;
      const seek = !config || config.distance !== next.distance || scenario !== next.scenario;
      const lensChanged =
        changed || Object.keys(next.props).some((key) => config.props[key] !== next.props[key]);
      if (changed || scenario !== next.scenario || config?.event !== next.event) {
        setControl('follow');
        playing = false;
        time = 0;
      }
      scenario = next.scenario;
      if (seek) scenarioTime = 0;
      if (seek || lensChanged) renderer.resetView();
      Object.assign(CAMERA_PRESETS[next.index], next.props);
      config = next;
      if (control === 'key') {
        if (next.frames[keyIndex]) time = next.frames[keyIndex].time;
        else setControl('follow');
      }
      if (control === 'clip' && !next.frames.length) {
        setControl('follow');
        playing = false;
      }
      if (!playing) time = Math.min(time, next.frames.at(-1)?.time ?? 0);
    },
    free: enterFree,
    aimAtCar,
    focus,
    follow() {
      playing = false;
      setControl('follow');
    },
    showKey(index) {
      if (!config.frames[index]) return;
      playing = false;
      keyIndex = index;
      time = config.frames[index].time;
      setControl('key');
    },
    play(restart = false) {
      if (!config.frames.length) return;
      if (restart || control !== 'clip' || (time >= config.frames.at(-1).time && !previewTransition))
        time = 0;
      previewTransition = true;
      setControl('clip');
      playing = true;
    },
    scrub(value) {
      if (!config.frames.length) return;
      time = value;
      previewTransition = false;
      playing = false;
      setControl('clip');
    },
    pauseClip() {
      playing = false;
    },
    suspend(value) {
      suspended = value;
      held.clear();
    },
    pauseScene(value) {
      paused = value;
    },
    read() {
      return {
        control,
        scenario,
        frame: shownFrame,
        mount: control === 'free' ? offset : null,
        time: Math.min(time, config?.frames.at(-1)?.time ?? 0),
        playing,
        speed: state.speed,
        paused,
      };
    },
    dispose,
  };
}
