/**
 * LET'S RACE (R328): before the pre-race NOW LOADING, the cabinet's call to the race. Two heavy shutter panels slam
 * shut from the top and the bottom of the screen (a white flash and a jolt on the impact), "LET'S RACE!" punches in
 * on a red band across the seam in slanted chrome-red letters, speed lines bursting out behind it and a light sweep
 * running across the letters, over the car's quick rev and an arcade sting (src/audio/arcade.ts, 'lets-race'). The
 * loading screen goes up behind the closed shutter and the panels open on it. Original design: the lettering, the
 * panels, the stripes and the band are drawn in CSS (controls.css, `.lr-`).
 */

/** Seconds: the panels closing, the call held on the closed shutter, the panels opening on the loading screen. */
export const LETS_RACE = { close: 0.2, hold: 0.95, open: 0.42 };
/** Reduced motion: no slam, just a short fade in and out around the call. */
const CALM = { close: 0.12, hold: 0.8, open: 0.25 };

export interface LetsRace {
  /** True from the slam until the panels have opened again. */
  readonly active: boolean;
  /** Close the shutter and make the call; resolves once it is shut and the call has been seen (close + hold). */
  play(): Promise<void>;
  /** Open the shutter on whatever is behind it now (the loading screen), then step out of the way. */
  open(): void;
}

export function createLetsRace(parent: HTMLElement = document.body): LetsRace {
  const element = document.createElement('section');
  element.className = 'lr-root';
  element.hidden = true;
  element.setAttribute('aria-live', 'assertive');
  element.innerHTML = `
    <div class="lr-panel top" aria-hidden="true"><i></i></div>
    <div class="lr-panel bottom" aria-hidden="true"><i></i></div>
    <div class="lr-band" aria-hidden="true"></div>
    <div class="lr-burst" aria-hidden="true"></div>
    <div class="lr-call"><b class="lr-word" data-text="LET'S RACE!">LET'S RACE!</b><em>レッツ・レース</em></div>
    <i class="lr-flash" aria-hidden="true"></i>`;
  parent.appendChild(element);
  let active = false;
  let timer = 0;
  const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  return {
    get active() { return active; },
    play() {
      window.clearTimeout(timer);
      const time = calm() ? CALM : LETS_RACE;
      active = true;
      element.style.setProperty('--lr-close', `${time.close}s`);
      element.style.setProperty('--lr-open', `${time.open}s`);
      element.hidden = false;
      element.className = 'lr-root';
      void element.offsetWidth;
      element.classList.add('closing');
      return new Promise(resolve => {
        timer = window.setTimeout(() => {
          element.classList.add('shut');
          timer = window.setTimeout(resolve, time.hold * 1000);
        }, time.close * 1000);
      });
    },
    open() {
      if (!active) return;
      window.clearTimeout(timer);
      const time = calm() ? CALM : LETS_RACE;
      element.className = 'lr-root opening';
      timer = window.setTimeout(() => {
        element.hidden = true;
        element.className = 'lr-root';
        active = false;
      }, time.open * 1000 + 40);
    },
  };
}
