import * as THREE from 'three';
import { $ } from './forms.js';

export function inspectRace(pick, report, move, onTelemetry) {
  const frame = $('#race'),
    bubble = $('#bubble'),
    message = $('#viewMessage');
  let generation = 0,
    metrics,
    runId,
    live;
  function stop() {
    generation++;
    live = undefined;
    clearInterval(metrics);
    bubble.hidden = true;
    bubble.replaceChildren();
    frame.removeAttribute('src');
    message.textContent = '';
  }
  async function waitFor(test, token) {
    const deadline = performance.now() + 120000;
    while (performance.now() < deadline) {
      if (token !== generation) return false;
      if (test()) return true;
      await new Promise((done) => setTimeout(done, 120));
    }
    throw Error('A corrida não concluiu o carregamento. Abra novamente a prévia.');
  }
  return {
    stop,
    simulateCrash() {
      if (live?.__rossoDebug.crash()) {
        frame.focus();
        live.focus();
      }
    },
    async start(url, options) {
      const token = ++generation;
      runId = token;
      const snapshot = new URL(url, location.origin);
      snapshot.searchParams.set('seed', options.seed);
      frame.src = snapshot.href;
      if (
        !(await waitFor(
          () =>
            frame.contentWindow?.location.href === snapshot.href &&
            frame.contentWindow.__rossoCoast?.getState().assetsReady,
          token,
        ))
      )
        return;
      const w = frame.contentWindow,
        api = w.__rossoDebug,
        game = w.__rossoCoast;
      api.studioSetup(options.seed, options.gear, Math.max(0, options.cam), options.quality);
      await api.race({
        car: options.car,
        circuit: options.track.id,
        course: options.course,
        game: options.track.areas ? 'taxi' : 'challenge',
      });
      if (token !== generation) return;
      api.skipLoading();
      if (
        !(await waitFor(() => {
          const s = game.getState();
          if (s.loading) api.skipLoading();
          if (s.mode === 'countdown' && !s.loading) api.auditStart();
          return s.mode === 'race';
        }, token))
      )
        return;
      for (const [i, f] of (game.getState().heartRoute ?? []).entries())
        if (f.chooseAt <= options.distance)
          api.teleport(f.chooseAt + 1, 0, 1, options.route[i] === 'R' ? 4 : -4);
      if (options.distance > 0) api.teleport(options.distance, 0, 1, 0);
      api.panel(false);
      if (options.kind === 'inspect') {
        api.drive({ throttle: 0, brake: 1, steer: 0, handbrake: false });
        let yaw = 0.7,
          range = 18,
          lift = 9,
          at = options.distance,
          down = null;
        const orbit = () =>
          api.view({
            ahead: Math.cos(yaw) * range,
            left: Math.sin(yaw) * range,
            up: lift,
            lookUp: 1,
            road: true,
          });
        orbit();
        const canvas = api.three().renderer.domElement;
        // Capture inspection gestures over the in-game HUD as well as over the canvas.
        let selected, editing;
        const rayAt = (e) => {
          const rect = canvas.getBoundingClientRect(),
            ray = new THREE.Raycaster();
          ray.setFromCamera(
            new THREE.Vector2(
              (2 * (e.clientX - rect.left)) / rect.width - 1,
              1 - (2 * (e.clientY - rect.top)) / rect.height,
            ),
            api.three().camera,
          );
          return ray;
        };
        w.addEventListener(
          'pointerdown',
          (e) => {
            down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY };
            if (!selected || (!e.shiftKey && !e.altKey)) return;
            const nodes = [];
            api.three().scene.traverseVisible((mesh) =>
              mesh.userData.mdkPlacements?.forEach((item, index) => {
                if (item?.id !== selected.id) return;
                const span = mesh.userData.mdkBatchSpans?.[index] ?? mesh.userData.mdkPlantSpans?.[index];
                if (span) {
                  const position = mesh.geometry.getAttribute('position');
                  const from = span.start * 3;
                  const original = position.array.slice(from, from + span.count * 3);
                  nodes.push({ mesh, span, position, original });
                  return;
                }
                const matrix = new THREE.Matrix4();
                mesh.getMatrixAt(index, matrix);
                nodes.push({ mesh, index, matrix });
              }),
            );
            const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -selected.anchor.y);
            const origin = rayAt(e).ray.intersectPlane(plane, new THREE.Vector3());
            if (origin) editing = { nodes, plane, origin, delta: new THREE.Vector3(), vertical: e.altKey };
          },
          true,
        );
        w.addEventListener(
          'pointermove',
          (e) => {
            if (!down) return;
            if (editing) {
              const end = rayAt(e).ray.intersectPlane(editing.plane, new THREE.Vector3());
              if (editing.vertical) editing.delta.set(0, (down.y - e.clientY) * 0.06, 0);
              else if (end) editing.delta.subVectors(end, editing.origin);
              const shift = new THREE.Matrix4().makeTranslation(...editing.delta.toArray());
              for (const { mesh, matrix, index, span, position, original } of editing.nodes) {
                if (span) {
                  for (let i = 0; i < span.count; i++) {
                    position.setXYZ(span.start + i, original[i * 3] + editing.delta.x,
                      original[i * 3 + 1] + editing.delta.y, original[i * 3 + 2] + editing.delta.z);
                  }
                  position.needsUpdate = true;
                  mesh.geometry.computeBoundingBox();
                  mesh.geometry.computeBoundingSphere();
                  continue;
                }
                mesh.setMatrixAt(index, shift.clone().multiply(matrix));
                mesh.instanceMatrix.needsUpdate = true;
                mesh.computeBoundingSphere();
              }
              return;
            }
            yaw += (e.clientX - down.lastX) * 0.009;
            lift = Math.max(1, lift + (e.clientY - down.lastY) * 0.08);
            down.lastX = e.clientX;
            down.lastY = e.clientY;
            orbit();
          },
          true,
        );
        w.addEventListener(
          'pointerup',
          (e) => {
            if (!down) return;
            const drag = Math.hypot(e.clientX - down.x, e.clientY - down.y);
            down = null;
            if (editing) {
              if (drag > 2) {
                const anchor = selected.anchor.clone().add(editing.delta);
                const before = api.studioPlacement(
                  ...selected.anchor.toArray(),
                  selected.item.distance,
                  selected.item.model === 'street-lamp',
                );
                const after = api.studioPlacement(
                  ...anchor.toArray(),
                  before.distance,
                  selected.item.model === 'street-lamp',
                );
                const next = { ...selected.item };
                for (const k of ['distance', 'lateral', 'height'])
                  next[k] = +(next[k] + after[k] - before[k]).toFixed(3);
                selected = { id: next.id, item: next, anchor };
                move(next);
              }
              editing = null;
              return;
            }
            if (drag > 5) return;
            const { scene, camera } = api.three(),
              rect = canvas.getBoundingClientRect();
            const ray = new THREE.Raycaster();
            ray.setFromCamera(
              new THREE.Vector2(
                (2 * (e.clientX - rect.left)) / rect.width - 1,
                1 - (2 * (e.clientY - rect.top)) / rect.height,
              ),
              camera,
            );
            const selectable = [];
            scene.traverseVisible((o) => {
              if (o.userData.mdkPlacements) selectable.push(o);
            });
            const itemAt = hit => hit.object.userData.mdkPlacements[
              hit.instanceId ?? hit.object.userData.mdkBatchFaces?.[hit.faceIndex] ?? hit.object.userData.mdkPlantFaces?.[hit.faceIndex]
            ];
            const hit = ray.intersectObjects(selectable, false).find(itemAt);
            if (hit) {
              const source = structuredClone(itemAt(hit));
              if (selected?.id !== source.id)
                selected = { id: source.id, item: source, anchor: hit.point.clone() };
              pick(selected.item);
            }
          },
          true,
        );
        w.addEventListener(
          'wheel',
          (e) => {
            e.preventDefault();
            range = Math.max(3, Math.min(180, range + Math.sign(e.deltaY) * 2));
            orbit();
          },
          { passive: false },
        );
        w.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              at = Math.max(0, Math.min(options.track.length, at + (e.key === 'ArrowUp' ? 20 : -20)));
              api.teleport(at, 0, 1, 0);
            }
          },
          true,
        );
        message.textContent =
          'Arraste para orbitar · clique para selecionar · Shift + arraste para mover · Alt + arraste para elevar · ↑ ↓ para percorrer';
      } else {
        frame.focus();
        w.focus();
        message.textContent =
          'Corrida de teste · ' + options.gear.toUpperCase() + ' · semente ' + options.seed;
      }
      live = w;
      bubble.hidden = !options.bubble;
      const update = () => {
        if (runId !== generation) return;
        try {
          const s = game.getState();
          onTelemetry(s);
          const p = s.trafficPool;
          if (!options.bubble || !p) return;
          const canvas = document.createElement('canvas');
          canvas.width = 180;
          canvas.height = 72;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#17262c';
          ctx.fillRect(0, 0, 180, 72);
          for (const npc of api.traffic().ahead) {
            ctx.fillStyle =
              npc.zone === 'active' ? '#c1f85b' : npc.zone === 'preparation' ? '#6dd8eb' : '#85909a';
            ctx.fillRect(86 + npc.lat * 5, 65 - npc.d * 0.1, 4, 5);
          }
          ctx.fillStyle = 'white';
          ctx.fillRect(86, 64, 5, 6);
          bubble.replaceChildren(
            document.createTextNode(
              'Traffic Bubble · ' + p.logical + ' lógicos / ' + p.active + ' vinculados\n',
            ),
            canvas,
          );
        } catch (e) {
          clearInterval(metrics);
          report(e);
        }
      };
      update();
      metrics = setInterval(update, 250);
    },
  };
}
