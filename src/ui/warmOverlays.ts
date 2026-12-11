/**
 * R293: the race's heavier overlays drawn once, invisibly, while the loading screen is up.
 *
 * The first time the browser draws a kind of effect (a conic light burst, a large soft shadow, a blend mode, a
 * colour emoji, a big outlined title) it builds the GPU program for it, on the same GPU thread that runs the game's
 * WebGL: in a race, the rival's first cut-in or the first crash title cost one frame of 70–100 ms (the next ones
 * cost nothing). Here the real overlays are shown for 1.6 s (WARM_SECONDS) right under the loading screen, which is
 * opaque (R299: `.warm-ghost` in src/styles/controls.css), so those programs exist before the start and the player sees
 * none of it. It is removed once drawn, or when the loading screen leaves (src/main.ts), whichever comes first.
 */
import { LAUNCH, type CarConfig } from '../game';
import { createCrashOverlay } from './crashCam';
import { createDriftCallView, DRIFT_CALL_WORDS } from './driftCall';
import { createOnomatopoeia } from './onomatopoeia';
import { createRivalPhone, createTauntCutIn, type TalkSpeaker } from './rivalTalk';
import { createStartLights } from './startLights';
import { createTrip } from '../taxiTrip';
import { createHeartPhone } from './heartPhone';
import { createHeartRoutePreview, type HeartRoutePreview } from './heartRoutePreview';

/** How long the overlays stay up (s): enough for their entry animations and the phone's first bubble to land. */
const WARM_SECONDS = 1.6;

/** Show the overlays a race can open with; `rival` adds the duel's cut-in and phone. Returns a stop function. */
export function warmOverlays(car: CarConfig, rival: TalkSpeaker | null, taxiRoutes?: HeartRoutePreview): () => void {
  const ghost = document.createElement('div');
  ghost.className = 'warm-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  document.body.append(ghost);
  const crash = createCrashOverlay(ghost);
  crash.show(240);
  const sfxLayer = document.createElement('div');
  sfxLayer.className = 'warm-ghost-sfx';
  ghost.append(sfxLayer);
  const sfx = createOnomatopoeia(sfxLayer, side => ({ x: side > 0 ? 0.62 : 0.38, y: 0.8 }));
  sfx.trigger('crash', 1, true);
  const hud = document.createElement('div');
  hud.className = 'rh';
  ghost.append(hud);
  const lights = createStartLights(hud, 'rh-go-warm-gold');
  lights.show(car);
  lights.update(3, car.redline * LAUNCH.perfect[0]);
  lights.result('perfect');
  const driftCall = createDriftCallView(hud);
  driftCall.show({ ...DRIFT_CALL_WORDS.strong[0], strong: true }, -1);
  if (taxiRoutes) {
    createHeartPhone(hud).update({
      phase: 'active', title: 'DRIFT', instruction: 'Bank drift points through this zone.',
      detail: '300 m LEFT', progress: 0.6, average: 4, stageRating: { stage: 1, stars: 4 },
      tier: 'NORMAL', penalty: false, trip: createTrip(0).view(),
    });
    createHeartRoutePreview(hud)(taxiRoutes);
  }
  const cutIn = rival ? createTauntCutIn(hud) : null;
  const phone = rival ? createRivalPhone(hud, hud) : null;
  if (rival) {
    cutIn!.show(rival, 'カモン!! 🔥', 'angry', WARM_SECONDS);
    phone!.show(['😂🔥👋', 'GG?'], rival.color);
  }
  let left = WARM_SECONDS;
  let last = performance.now();
  let frame = 0;
  const stop = () => {
    if (!ghost.isConnected) return;
    cancelAnimationFrame(frame);
    cutIn?.hide();
    phone?.hide();
    lights.hide();
    driftCall.clear();
    crash.hide();
    sfx.clear();
    ghost.remove();
  };
  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    left -= dt;
    cutIn?.update(dt);
    phone?.update(dt * 2);
    sfx.update();
    if (left <= 0) { stop(); return; }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return stop;
}
