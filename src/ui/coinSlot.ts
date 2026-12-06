/**
 * R346: the cabinet's coin slot on the keyboard. 1 (top row or numpad) drops a coin in anywhere: the title, the menus,
 * the race, the pause, the result, CONTINUE? and GAME OVER. A coin buys COIN_CREDITS credit (one since R352; up to MAX_CREDITS),
 * with the coin falling and the cabinet's new-credits ring. With the box full the coin comes back (the error buzz
 * and CREDIT 09 · MAX).
 *
 * The key keeps its own job where it types or is being captured: the license name, a controls remap, a text field.
 * The slot listens in the capture phase and takes the key from every other listener, so on the title a coin does not
 * also count as the "any key" that starts the game, and in a race nothing else reads it (no action can have it, see
 * COIN_KEY). Where no credit counter is on screen (race, pause, a duel's result) a short CREDIT notice pops up at the
 * bottom; the menus, the result and CONTINUE? update their own counter.
 */
import { COIN_KEY } from '../input';
import { MAX_CREDITS, creditLabel, type CreditBox } from './credits';

export { COIN_KEY };

/** What a coin did: went in (credits bought), came back (box full), or the key was not the slot's. */
export type CoinResult = 'in' | 'full' | 'ignored';

/** The parts of a key event the slot reads. */
export interface CoinKeyEvent {
  code: string;
  repeat?: boolean;
  target?: EventTarget | null;
  preventDefault?(): void;
  stopImmediatePropagation?(): void;
}

export interface CoinSlotHost {
  credits: CreditBox;
  /** False while the key types or is captured: the license name, a controls remap. */
  accepts(): boolean;
  /** 'credit': a coin went in (the coin falling, the new-credits ring); 'error': the box is full. */
  sound(cue: 'credit' | 'error'): void;
  /** True where a credit counter is on screen (menus, result, CONTINUE?): no notice there, the counter updates. */
  counterShown(): boolean;
}

export interface CoinSlot {
  /** A keydown, in the capture phase: true when it was the coin key and the slot took it. */
  handleKey(event: CoinKeyEvent): boolean;
  /** One coin in (the key, or a debug call). */
  insert(): CoinResult;
  /** The notice element, once it has been shown (debug and tests). */
  readonly notice: HTMLElement | null;
}

/** How long the CREDIT notice stays (s); its CSS animation (hud.css) runs exactly this long. */
export const COIN_NOTICE_SECONDS = 1.9;

/** The notice's text: the credit count, and MAX when the coin came back. */
export const coinNoticeText = (count: number, full: boolean) => (full ? `${creditLabel(count)} · MAX` : creditLabel(count));

/** A key event aimed at a field that takes text (none in the game today; a safe default). */
function typingTarget(target: EventTarget | null | undefined): boolean {
  const element = target as { tagName?: string; isContentEditable?: boolean } | null | undefined;
  if (!element) return false;
  return element.isContentEditable === true || element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT';
}

export function createCoinSlot(host: CoinSlotHost, doc: Document | null = typeof document !== 'undefined' ? document : null): CoinSlot {
  let notice: HTMLElement | null = null;

  function showNotice(count: number, full: boolean): void {
    if (!doc) return;
    if (!notice) {
      notice = doc.createElement('div');
      notice.className = 'coin-notice';
      notice.setAttribute('role', 'status');
      notice.setAttribute('aria-live', 'polite');
      doc.body.append(notice);
    }
    notice.innerHTML = `<i class="coin-notice-coin" aria-hidden="true"></i><b>${coinNoticeText(count, full)}</b>`;
    notice.classList.toggle('full', full);
    // Restart the pop: the class off, a reflow, the class on.
    notice.classList.remove('show');
    void notice.offsetWidth;
    notice.classList.add('show');
  }

  function insert(): CoinResult {
    if (host.credits.count >= MAX_CREDITS) {
      host.sound('error');
      showNotice(host.credits.count, true);
      return 'full';
    }
    const count = host.credits.insert();
    host.sound('credit');
    if (!host.counterShown()) showNotice(count, false);
    return 'in';
  }

  return {
    handleKey(event) {
      if (!COIN_KEY.test(event.code) || typingTarget(event.target) || !host.accepts()) return false;
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      // A held key is one coin: its repeats are taken (nothing else reads them) and do nothing.
      if (!event.repeat) insert();
      return true;
    },
    insert,
    get notice() { return notice; },
  };
}
