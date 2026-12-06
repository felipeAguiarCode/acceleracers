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
import type { Bindings, Device, PadBindings, PadStyle } from '../input';
import { keyLegend, keyboardArt, padCallouts, padDiagram } from './controlArt';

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
  course: string;
  car: string;
  tip: string;
}

export interface LoadingScreen {
  readonly active: boolean;
  /** Progress shown, 0..1 (tests and the debug state). */
  readonly progress: number;
  readonly mode: 'keyboard' | 'gamepad' | 'none';
  show(content: LoadingContent, done: () => void): void;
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
  element.setAttribute('aria-label', 'Carregando a corrida');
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
    show(content, done) {
      cancelAnimationFrame(frame);
      mode = content.device === 'gamepad' ? 'gamepad' : 'keyboard';
      const diagram = mode === 'gamepad'
        ? `<div class="ld-pad">${padDiagram(content.padStyle, padCallouts(content.padStyle, content.padBindings))}</div>`
        : `<div class="ld-keys">${keyboardArt(content.bindings)}<ul class="ld-legend">${keyLegend(content.bindings).map(row => `<li style="--tone:${row.tone}"><i></i><b>${escape(row.label)}</b><span>${escape(row.keys)}</span></li>`).join('')}</ul></div>`;
      element.dataset.mode = mode;
      element.innerHTML = `
        <div class="ld-frame">
          <header class="ld-head">
            <div class="ld-title"><b>NOW LOADING</b><em>ロード中</em></div>
            <div class="ld-race"><b>${escape(content.circuit)}</b><span>${escape(content.circuitJp)} · ${escape(content.course)}</span><small>${escape(content.car)}</small></div>
          </header>
          <h2 class="ld-caption">${mode === 'gamepad' ? 'CONTROLE · コントローラー' : 'TECLADO · キーボード'}<small>${mode === 'gamepad' ? 'o que cada botão faz na corrida' : 'o que cada tecla faz na corrida'}</small></h2>
          ${diagram}
          <p class="ld-tip"><b>DICA</b>${escape(content.tip)}</p>
          <footer class="ld-foot">
            <div class="ld-bar"><span data-bar></span></div>
            <span class="ld-percent" data-percent>0%</span>
          </footer>
        </div>`;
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
