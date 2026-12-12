/**
 * Loading screen before a race (R187), in the manner of the PS2 racers: "NOW LOADING", a progress bar and the
 * controls explained while the race loads. With a keyboard it shows a miniature keyboard with the bound keys lit
 * and what each one does; with a controller, a controller drawn only in lines with a callout per button. Keys and
 * buttons follow the player's bindings.
 *
 * It cannot be skipped (R196): it stays until everything is preloaded (circuit, car, shader compilation, engine
 * sounds) and for at least `LOADING.minimum` seconds, so the controls can be read, then it goes on by itself. The
 * steps drive the progress bar only: there is no list of them on screen (R203).
 */
import { keyLabel, type Bindings, type Device, type PadBindings, type PadStyle } from '../input';
import type { RacingWheelProfile, WheelAction } from '../racingWheel';
import { keyLegend, keyboardArt, padCallouts, padDiagram } from './controlArt';
import { faceBox } from '../battle/faces';

export const LOADING = {
  /** Shortest time on screen (s): it leaves once loaded and past this, never earlier (no skipping). */
  minimum: 5.5,
  /** Fade out (s). */
  fade: 0.35,
};

/** What the loading screen waits for, in order (they move the progress bar; not listed on screen, R203). */
export const LOADING_STEPS = ['circuit', 'car', 'shaders', 'sound'] as const;
export type LoadingStep = typeof LOADING_STEPS[number];

export interface LoadingContent {
  device: Device;
  padStyle: PadStyle;
  bindings: Bindings;
  padBindings: PadBindings;
  circuit: string;
  circuitJp: string;
  photo: string;
  course: string;
  car: string;
  tip: string;
  opponent?: { id: string; name: string; nick: string; quote: string; car: string; paint: string; photo: string | null; km: string };
}

type LoadingControls = Pick<LoadingContent, 'device' | 'padStyle' | 'bindings' | 'padBindings'> & {
  wheel?: string;
  wheelButtons?: RacingWheelProfile['buttons'];
};

export interface LoadingScreen {
  readonly active: boolean;
  /** Progress shown, 0..1 (tests and the debug state). */
  readonly progress: number;
  readonly mode: 'keyboard' | 'gamepad' | 'none';
  show(content: LoadingContent, done: () => void): void;
  setControls(content: LoadingControls): void;
  /** One preload step finished (ticked off in the footer, moves the bar). */
  stepDone(step: LoadingStep): void;
  /** Everything is loaded: the bar fills and the screen leaves once past `LOADING.minimum`. */
  markReady(): void;
  /** Debug only (`?debug`, tests): leave now if loaded. Players cannot skip. */
  forceLeave(): boolean;
  hide(): void;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

export function createLoadingScreen(parent: HTMLElement = document.body): LoadingScreen {
  const element = document.createElement('section');
  element.className = 'ld-root';
  element.hidden = true;
  element.setAttribute('aria-label', 'Loading race');
  parent.appendChild(element);
  let active = false;
  let ready = false;
  let started = 0;
  let progress = 0;
  let frame = 0;
  let onDone: (() => void) | null = null;
  let mode: 'keyboard' | 'gamepad' | 'none' = 'none';
  let bar: HTMLElement | null = null;
  let percent: HTMLElement | null = null;
  let shownControls: LoadingControls | undefined;
  const stepsDone = new Set<LoadingStep>();

  const elapsed = () => (performance.now() - started) / 1000;

  function finish(): void {
    if (!active) return;
    active = false;
    cancelAnimationFrame(frame);
    element.classList.add('leaving');
    const done = onDone;
    onDone = null;
    window.setTimeout(() => { if (!active) { element.hidden = true; element.classList.remove('leaving'); } }, LOADING.fade * 1000);
    done?.();
  }

  function tick(): void {
    if (!active) return;
    const t = elapsed();
    // The bar follows the steps done and the time (it never reaches the end before both are through).
    const steps = stepsDone.size / LOADING_STEPS.length;
    const time = Math.min(1, t / LOADING.minimum);
    const goal = ready ? Math.min(time, 1) : Math.min(0.92, Math.min(time, 0.25 + steps * 0.67));
    progress += (Math.max(goal, progress) - progress) * 0.12;
    if (ready && t >= LOADING.minimum) progress = 1;
    if (bar) bar.style.transform = `scaleX(${progress.toFixed(3)})`;
    if (percent) percent.textContent = `${Math.round(progress * 100)}%`;
    element.classList.toggle('loaded', ready);
    if (ready && t >= LOADING.minimum) { finish(); return; }
    frame = requestAnimationFrame(tick);
  }

  return {
    get active() { return active; },
    get progress() { return progress; },
    get mode() { return mode; },
    setControls(content) {
      if (shownControls?.device === content.device && shownControls.padStyle === content.padStyle &&
          shownControls.bindings === content.bindings && shownControls.padBindings === content.padBindings &&
          shownControls.wheel === content.wheel && shownControls.wheelButtons === content.wheelButtons) return;
      const panel = element.querySelector('.ld-controls');
      if (!panel) return;
      shownControls = content;
      mode = content.device === 'gamepad' ? 'gamepad' : 'keyboard';
      const wheelBinding = (action: WheelAction & keyof Bindings) => {
        const button = content.wheelButtons?.[action];
        return button ? `Wheel button ${button.index + 1}` : content.bindings[action].map(keyLabel).join(' / ');
      };
      const diagram = content.wheel
        ? `<ul class="ld-wheel-guide"><li>STEER <b>Wheel</b></li><li>ACCELERATE / BRAKE <b>Pedals</b></li><li>SHIFT UP / DOWN <b>${escape(wheelBinding('shiftUp'))} · ${escape(wheelBinding('shiftDown'))}</b></li><li>PAUSE <b>${escape(wheelBinding('pause'))}</b></li></ul>`
        : mode === 'gamepad'
        ? `<div class="ld-pad">${padDiagram(content.padStyle, padCallouts(content.padStyle, content.padBindings))}</div>`
        : `<div class="ld-keys">${keyboardArt(content.bindings)}<ul class="ld-legend">${keyLegend(content.bindings).map(row => `<li style="--tone:${row.tone}"><i></i><b>${escape(row.label)}</b><span>${escape(row.keys)}</span></li>`).join('')}</ul></div>`;
      element.dataset.mode = mode;
      panel.innerHTML = `<h2 class="ld-caption">${content.wheel ? 'RACING WHEEL' : mode === 'gamepad' ? 'CONTROLLER · コントローラー' : 'KEYBOARD · キーボード'}<small>${escape(content.wheel ?? (mode === 'gamepad' ? 'Race buttons' : 'Race keys'))}</small></h2>${diagram}`;
    },
    show(content, done) {
      cancelAnimationFrame(frame);
      shownControls = undefined;
      mode = 'none';
      const opponent = content.opponent;
      element.classList.toggle('ld-story', !!opponent);
      element.innerHTML = opponent ? `
        <img class="ld-story-road" src="${escape(content.photo)}" alt="" fetchpriority="high">
        <div class="ld-story-frame">
          <header class="ld-story-heading">
            <span class="ld-story-mode">POINT-TO-POINT</span>
            <h1>${escape(opponent.nick)}</h1>
            <p>${escape(content.circuit)} <span lang="ja">${escape(content.circuitJp)}</span></p>
            <b>${escape(opponent.km)} KM</b>
          </header>
          <section class="ld-story-entry">
            <div class="ld-story-driver"></div>
            <h2>${escape(opponent.name)}</h2>
            ${opponent.photo ? '<div class="ld-story-car" aria-hidden="true"></div>' : ''}
            <small>${escape(opponent.car)}</small>
            <blockquote lang="pt-BR">“${escape(opponent.quote)}”</blockquote>
          </section>
          <footer class="ld-story-foot"><strong>NOW LOADING</strong><div class="ld-bar"><span data-bar></span></div><span class="ld-percent" data-percent>0%</span></footer>
        </div>` : `
        <div class="ld-frame">
          <header class="ld-head">
            <img class="ld-race-art" src="${escape(content.photo)}" alt="" fetchpriority="high">
            <div class="ld-title"><b>NOW LOADING</b><em>ロード中</em></div>
            <div class="ld-race"><b>${escape(content.circuit)}</b><span>${escape(content.circuitJp)} · ${escape(content.course)}</span><small>${escape(content.car)}</small></div>
          </header>
          <section class="ld-controls"></section>
          <p class="ld-tip"><b>TIP</b>${escape(content.tip)}</p>
          <footer class="ld-foot">
            <div class="ld-bar"><span data-bar></span></div>
            <span class="ld-percent" data-percent>0%</span>
          </footer>
        </div>`;
      if (opponent) {
        element.querySelector('.ld-story-driver')!.append(faceBox(opponent.id, opponent.name, { label: false, expression: 'focus' }));
        const car = element.querySelector<HTMLElement>('.ld-story-car');
        if (car && opponent.photo) {
          const imageUrl = new URL(opponent.photo, document.baseURI).href;
          car.style.setProperty('--car-art', `url(${JSON.stringify(imageUrl)})`);
          car.style.setProperty('--paint', opponent.paint);
        }
      } else this.setControls(content);
      bar = element.querySelector<HTMLElement>('[data-bar]');
      percent = element.querySelector<HTMLElement>('[data-percent]');
      element.hidden = false;
      element.classList.remove('leaving', 'loaded');
      active = true;
      ready = false;
      progress = 0;
      stepsDone.clear();
      onDone = done;
      started = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stepDone(step) {
      if (!active) return;
      stepsDone.add(step);
    },
    markReady() {
      if (!active) return;
      for (const step of LOADING_STEPS) this.stepDone(step);
      ready = true;
    },
    forceLeave() {
      if (!active || !ready) return false;
      finish();
      return true;
    },
    hide() {
      active = false;
      onDone = null;
      cancelAnimationFrame(frame);
      element.hidden = true;
      element.classList.remove('leaving', 'loaded');
    },
  };
}
