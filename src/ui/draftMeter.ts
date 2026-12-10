/**
 * The DRAFTING counter on screen (R292), in the spirit of the style points of NFS Underground 2 (original art):
 * a chrome DRAFTING tag with chevrons pointing in at it, which light up with the slipstream's charge, and the run's
 * points ticking up under it. When the car pulls out the counter turns into a gold "+N" (the points banked); a run cut
 * short or crashed just fades. Under the HUD, a cold vignette closes in round the screen with the charge (the
 * wind tunnel; the post blur does the rest on high quality).
 */
import { DRAFT_RUN, draftPoints, type DraftRun } from '../draftRun';

export const DRAFT_METER = {
  /** Chevrons each side; they light from the outside in as the charge climbs from the run's mark to full. */
  chevrons: 5,
  /** Seconds the banked "+N" stays, and the lost run takes to fade. */
  bankTime: 1.6,
  lostTime: 0.45,
  /** Vignette opacity at full charge: on its own (light quality) and under the post blur (high). */
  tunnel: { alone: 0.8, withBlur: 0.45 },
} as const;

/** How many chevrons are lit for a charge 0..1 (none under the run's mark). */
export function litChevrons(charge: number): number {
  if (charge < DRAFT_RUN.charge) return 0;
  const share = (Math.min(1, charge) - DRAFT_RUN.charge) / (1 - DRAFT_RUN.charge);
  return Math.max(1, Math.min(DRAFT_METER.chevrons, Math.ceil(share * DRAFT_METER.chevrons)));
}

/** Points as the counter writes them (Brazilian thousands separator). */
export function formatDraftPoints(points: number): string {
  return Math.max(0, Math.round(points)).toLocaleString('en-US');
}

export interface DraftMeterView {
  run: DraftRun;
  /** The slipstream charge 0..1. */
  charge: number;
  /** Racing (not paused, no crash camera): otherwise everything hides. */
  active: boolean;
  /** True when the post blur draws the tunnel too (high quality): the vignette goes softer. */
  blur: boolean;
}

export interface DraftMeter {
  update(view: DraftMeterView, dt: number): void;
  /** The run banked these points. */
  bank(points: number): void;
  /** The run ended without paying. */
  lose(): void;
  reset(): void;
  dispose(): void;
}

export function createDraftMeter(hud: HTMLElement, viewport: HTMLElement): DraftMeter {
  const root = document.createElement('div');
  root.className = 'dm';
  root.setAttribute('aria-hidden', 'true');
  const chevrons = (side: 'l' | 'r') => `<span class="dm-chev dm-${side}">${'<i></i>'.repeat(DRAFT_METER.chevrons)}</span>`;
  root.innerHTML = `
    <div class="dm-head">${chevrons('l')}<b class="dm-label">DRAFTING</b>${chevrons('r')}</div>
    <div class="dm-count"><strong class="dm-points">0</strong><small>PTS</small></div>`;
  hud.append(root);
  const tunnel = document.createElement('div');
  tunnel.className = 'draft-tunnel';
  tunnel.setAttribute('aria-hidden', 'true');
  viewport.append(tunnel);
  const points = root.querySelector<HTMLElement>('.dm-points')!;
  // Left chevrons light from the outer edge in; the right ones mirror them.
  const left = [...root.querySelectorAll<HTMLElement>('.dm-l i')];
  const right = [...root.querySelectorAll<HTMLElement>('.dm-r i')].reverse();
  let banked = 0;
  let lost = 0;
  let shownPoints = -1;
  let shownLit = -1;
  let tunnelShown = 0;
  let lastTunnel = -1;

  const setLit = (lit: number) => {
    if (lit === shownLit) return;
    shownLit = lit;
    left.forEach((chevron, index) => chevron.classList.toggle('lit', index < lit));
    right.forEach((chevron, index) => chevron.classList.toggle('lit', index < lit));
  };

  return {
    update(view, dt) {
      const step = Math.max(0, Math.min(0.1, dt));
      banked = Math.max(0, banked - step);
      lost = Math.max(0, lost - step);
      const running = view.active && view.run.active;
      if (running) {
        const value = draftPoints(view.run);
        if (value !== shownPoints) { points.textContent = formatDraftPoints(value); shownPoints = value; }
        setLit(litChevrons(view.charge));
      }
      // Out of the draft for a moment (the grace): the counter holds and the tag dims; never once the run is over.
      root.classList.toggle('held', running && view.run.out > 0);
      root.classList.toggle('on', running || (view.active && (banked > 0 || lost > 0)));
      root.classList.toggle('banked', banked > 0);
      root.classList.toggle('lost', lost > 0 && !running);
      // The vignette follows the charge, eased so it breathes rather than blinks.
      const goal = view.active ? Math.min(1, Math.max(0, view.charge)) : 0;
      tunnelShown += (goal - tunnelShown) * (1 - Math.exp(-(goal > tunnelShown ? 5 : 3) * step));
      const opacity = tunnelShown * (view.blur ? DRAFT_METER.tunnel.withBlur : DRAFT_METER.tunnel.alone);
      const rounded = Math.round(opacity * 100) / 100;
      if (rounded !== lastTunnel) { tunnel.style.opacity = String(rounded); lastTunnel = rounded; }
    },
    bank(value) {
      banked = DRAFT_METER.bankTime;
      lost = 0;
      points.textContent = `+${formatDraftPoints(value)}`;
      shownPoints = -1;
      setLit(DRAFT_METER.chevrons);
      // Restart the pop animation.
      root.classList.remove('banked');
      void root.offsetWidth;
      root.classList.add('banked');
    },
    lose() {
      lost = DRAFT_METER.lostTime;
      banked = 0;
    },
    reset() {
      banked = 0;
      lost = 0;
      shownPoints = -1;
      tunnelShown = 0;
      setLit(0);
      root.classList.remove('on', 'banked', 'lost', 'held');
      tunnel.style.opacity = '0';
      lastTunnel = 0;
    },
    dispose() {
      root.remove();
      tunnel.remove();
    },
  };
}
