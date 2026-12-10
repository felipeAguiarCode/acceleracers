/**
 * Crash shot overlay: letterbox bars, an impact flash and a stamped title with the speed of the hit.
 * The race HUD hides while it shows
 * (`body.crash-shot` in controls.css).
 */
export interface CrashOverlay {
  show(speedKmh: number): void;
  hide(): void;
  readonly visible: boolean;
}

export function crashTitle(speedKmh: number): { title: string; detail: string } {
  return { title: 'CRASH!', detail: `${Math.round(speedKmh)} KM/H · クラッシュ` };
}

export function createCrashOverlay(parent: HTMLElement): CrashOverlay {
  const root = document.createElement('div');
  root.className = 'crash-cam';
  root.hidden = true;
  root.setAttribute('aria-live', 'polite');
  root.innerHTML = `<div class="cc-bar cc-top" aria-hidden="true"></div><div class="cc-bar cc-bottom" aria-hidden="true"></div>
    <div class="cc-sparks" aria-hidden="true"></div><div class="cc-flash" aria-hidden="true"></div>
    <div class="cc-title"><b><span></span></b><small></small></div>`;
  parent.appendChild(root);
  const stamp = root.querySelector('.cc-title b') as HTMLElement;
  const title = stamp.querySelector('span')!;
  const detail = root.querySelector('.cc-title small') as HTMLElement;
  let visible = false;
  return {
    get visible() { return visible; },
    show(speedKmh) {
      const text = crashTitle(speedKmh);
      title.textContent = text.title;
      stamp.dataset.text = text.title;
      detail.textContent = text.detail;
      root.hidden = false;
      // Restart the entry animations on every crash.
      root.classList.remove('on');
      void root.offsetWidth;
      root.classList.add('on');
      visible = true;
    },
    hide() {
      if (!visible) return;
      root.classList.remove('on');
      root.hidden = true;
      visible = false;
    },
  };
}
