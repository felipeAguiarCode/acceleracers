/**
 * CONTINUE? (R337): after a lost duel (OUTRUN, POINT-TO-POINT) or a TIME UP, the arcade countdown over the frozen
 * race. First the loss slams in (YOU LOSE / TIME UP and why), then GAME OVER, CONTINUE? and a huge 9 → 0, one number a
 * second, with a ring draining around it and the tension music (src/audio/continueMusic.ts) speeding up and climbing.
 *  - ENTER / A / ✕ / a click with a credit: CONTINUE, the same race again (main.ts spends the credit and starts it
 *    with LET'S RACE and the car's rev).
 *  - With no credit the first press drops a coin in (one credit, R352), the next one continues.
 *  - ESC / B speeds the count up a number, like the arcade's buttons.
 *  - At 0 with no answer: a big GAME OVER and its sting, then MODE SELECT.
 * Original layout (styles: continue.css).
 */
import { faceBox } from '../battle/faces';
import { creditLabel } from './credits';

/** Seconds: the loss banner, the count from `from` (one number a `beat`), the GAME OVER hold. */
export const CONTINUE_TIMING = { banner: 1.4, from: 9, beat: 1, gameOver: 3.2, confirmAfter: 0.5 } as const;

export type ContinuePhase = 'banner' | 'count' | 'gameover' | 'done';
/** What the screen shows: a phase of the timeline, or `continue` once the player took the CONTINUE. */
export type ContinueView = ContinuePhase | 'continue';

/** Where the screen is at `time` seconds after it opened. */
export function continueAt(time: number): { phase: ContinuePhase; count: number; fraction: number } {
  const { banner, from, beat, gameOver } = CONTINUE_TIMING;
  if (time < banner) return { phase: 'banner', count: from, fraction: 0 };
  const into = (time - banner) / beat;
  const count = from - Math.floor(into);
  if (count >= 0) return { phase: 'count', count, fraction: into - Math.floor(into) };
  if (time - banner < (from + 1) * beat + gameOver) return { phase: 'gameover', count: 0, fraction: 1 };
  return { phase: 'done', count: 0, fraction: 1 };
}

/** The call under the number. */
export const continuePrompt = (credits: number, key: string) => (credits > 0 ? `PRESS ${key} TO CONTINUE` : `PRESS ${key} TO INSERT A COIN`);
export const continueCredit = (credits: number) => (credits > 0 ? creditLabel(credits) : 'INSERT COIN');

export interface ContinueData {
  kind: 'duel' | 'timeup';
  /** The slam: YOU LOSE / TIME UP. */
  title: string;
  /** Under it: why (YOUR SP ZERO · VS NAOMI, or the course and the distance). */
  sub: string;
  /** Duels: the rival mocking the player, with its face. */
  rival?: { id: string; nick: string; color?: string; line?: string; face?: string };
  /** TIME ATTACK: the score line. */
  score?: string;
}

export interface ContinueHost {
  credits(): number;
  /** Spends a credit and starts the same race again (the screen stays until the race hides it). */
  continueRace(): void;
  /** No credit: a coin goes in (with its sound). */
  insertCoin(): void;
  /** No continue: back to MODE SELECT. */
  gameOver(): void;
  /** The music of a number (9…0). */
  count(count: number): void;
  sound(cue: 'hit' | 'gameover' | 'resume' | 'stop'): void;
  /** ENTER, A or ✕, for the call. */
  confirmKey(): string;
  /** The race view behind the screen is frozen; a cancel key name for the hint (ESC, B, ○). */
  backKey(): string;
}

export interface ContinueScreen {
  readonly open: boolean;
  show(data: ContinueData): void;
  hide(): void;
  update(dt: number): void;
  /** The credit box changed from outside (the 1 key, R346): the counter and the call follow, the counter bumps. */
  refreshCredits(): void;
  handle(edge: 'confirm' | 'back'): void;
  debug(): { open: boolean; phase: ContinueView; count: number; time: number; resolved: string; credits: number; prompt: string };
}

const RING = 2 * Math.PI * 46;

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

/** The screen's markup (pure, for the tests). */
export function continueHtml(data: ContinueData, credits: number, key: string, back: string): string {
  const extra = data.kind === 'duel' && data.rival
    ? `<div class="ct-rival" data-r="rival"><div class="ct-face" data-r="face"></div><p><b${data.rival.color ? ` style="color:${escapeHtml(data.rival.color)}"` : ''}>${escapeHtml(data.rival.nick)}</b><q>${escapeHtml(data.rival.line ?? '')}</q></p></div>`
    : data.score ? `<div class="ct-score" data-r="score">${escapeHtml(data.score)}</div>` : '';
  return `
    <div class="ct-film" aria-hidden="true"></div>
    <div class="ct-slam" data-r="slam"><b>${escapeHtml(data.title)}</b><span>${escapeHtml(data.sub)}</span></div>
    <div class="ct-tag" data-r="tag"><b>${escapeHtml(data.title)}</b><span>${escapeHtml(data.sub)}</span></div>
    <div class="ct-over"><b>GAME OVER</b><small>ゲームオーバー</small></div>
    <div class="ct-ask"><b>CONTINUE?</b><small>コンティニュー</small></div>
    <div class="ct-count">
      <svg class="ct-ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="ct-ring-bg" cx="50" cy="50" r="46"/><circle class="ct-ring-fg" data-r="ring" cx="50" cy="50" r="46" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="0"/></svg>
      <b class="ct-digit" data-r="digit">${CONTINUE_TIMING.from}</b>
    </div>
    <div class="ct-credit"><span data-r="credit">${continueCredit(credits)}</span><em data-r="press">${continuePrompt(credits, key)}</em></div>
    ${extra}
    <div class="ct-final" data-r="final"><b>GAME OVER</b><small>ゲームオーバー</small></div>
    <div class="ct-keys" data-r="keys"><span><kbd>${escapeHtml(key)}</kbd> CONTINUAR</span><span><kbd>${escapeHtml(back)}</kbd> ADIANTAR A CONTAGEM</span></div>`;
}

export function createContinueScreen(root: HTMLElement, host: ContinueHost): ContinueScreen {
  let open = false;
  let time = 0;
  let shown = -1;
  let resolved: '' | 'continue' | 'gameover' = '';
  let credits = 0;
  const q = (name: string) => root.querySelector<HTMLElement>(`[data-r="${name}"]`);

  function refreshCredit(): void {
    credits = host.credits();
    const credit = q('credit');
    const press = q('press');
    if (credit) { credit.textContent = continueCredit(credits); credit.classList.toggle('empty', credits === 0); }
    if (press) press.textContent = continuePrompt(credits, host.confirmKey());
  }

  function setPhase(phase: ContinueView): void {
    if (root.dataset.phase !== phase) root.dataset.phase = phase;
  }

  function punch(count: number): void {
    const digit = q('digit');
    if (!digit) return;
    digit.textContent = String(count);
    root.dataset.late = count <= 3 ? 'true' : 'false';
    digit.getAnimations?.().forEach(animation => animation.cancel());
    digit.animate?.([
      { transform: 'scale(1.9)', opacity: 0, filter: 'blur(8px)' },
      { transform: 'scale(0.94)', opacity: 1, filter: 'blur(0)', offset: 0.55 },
      { transform: 'scale(1)', opacity: 1, filter: 'blur(0)' },
    ], { duration: 260, easing: 'cubic-bezier(.2, .9, .3, 1.2)' });
  }

  function render(): void {
    const at = continueAt(time);
    setPhase(resolved === 'continue' ? 'continue' : at.phase);
    if (resolved === 'continue') return;
    if (at.phase === 'count' && at.count !== shown) {
      shown = at.count;
      punch(at.count);
      host.count(at.count);
    }
    const ring = q('ring');
    if (ring) ring.setAttribute('stroke-dashoffset', (RING * (at.phase === 'count' ? at.fraction : 1)).toFixed(2));
    if ((at.phase === 'gameover' || at.phase === 'done') && resolved !== 'gameover') {
      resolved = 'gameover';
      host.sound('gameover');
    }
    if (at.phase === 'done' && open) {
      open = false;
      host.gameOver();
    }
  }

  function confirm(): void {
    const at = continueAt(time);
    if (resolved === 'continue') return;
    if (at.phase === 'banner') { if (time >= CONTINUE_TIMING.confirmAfter) { time = CONTINUE_TIMING.banner; render(); } return; }
    if (at.phase === 'gameover' || at.phase === 'done') { time = Math.max(time, CONTINUE_TIMING.banner + (CONTINUE_TIMING.from + 1) * CONTINUE_TIMING.beat + CONTINUE_TIMING.gameOver); render(); return; }
    if (host.credits() <= 0) {
      host.insertCoin();
      refreshCredit();
      const credit = q('credit');
      credit?.animate?.([{ transform: 'scale(1.35)', filter: 'brightness(2)' }, { transform: 'scale(1)', filter: 'none' }], { duration: 320, easing: 'ease-out' });
      return;
    }
    resolved = 'continue';
    setPhase('continue');
    host.sound('resume');
    host.continueRace();
    refreshCredit();
  }

  function back(): void {
    const at = continueAt(time);
    if (resolved === 'continue') return;
    if (at.phase === 'banner') { time = CONTINUE_TIMING.banner; render(); return; }
    if (at.phase === 'count') {
      // The next number now (arcade: any other button hurries the count).
      time = CONTINUE_TIMING.banner + (CONTINUE_TIMING.from - at.count + 1) * CONTINUE_TIMING.beat;
      render();
      return;
    }
    confirm();
  }

  root.addEventListener('pointerdown', event => {
    if (!open) return;
    event.preventDefault();
    confirm();
  });

  return {
    get open() { return open; },
    show(data) {
      open = true;
      time = 0;
      shown = -1;
      resolved = '';
      credits = host.credits();
      root.dataset.kind = data.kind;
      root.dataset.late = 'false';
      root.innerHTML = continueHtml(data, credits, host.confirmKey(), host.backKey());
      if (data.rival) {
        const face = q('face');
        face?.append(faceBox(data.rival.id, data.rival.nick, { size: 'md', side: 'rival', label: false, expression: data.rival.face ?? 'laugh' }));
      }
      refreshCredit();
      setPhase('banner');
      root.classList.remove('hidden');
      host.sound('hit');
    },
    hide() {
      if (!root.classList.contains('hidden') && !resolved) host.sound('stop');
      open = false;
      root.classList.add('hidden');
      root.innerHTML = '';
    },
    update(dt) {
      if (!open || resolved === 'continue') return;
      time += Math.min(dt, 0.25);
      render();
    },
    handle(edge) {
      if (!open) return;
      if (edge === 'confirm') confirm();
      else back();
    },
    refreshCredits() {
      if (!open || host.credits() === credits) return;
      refreshCredit();
      q('credit')?.animate?.([{ transform: 'scale(1.35)', filter: 'brightness(2)' }, { transform: 'scale(1)', filter: 'none' }], { duration: 320, easing: 'ease-out' });
    },
    debug() {
      const at = continueAt(time);
      return { open, phase: resolved === 'continue' ? 'continue' : at.phase, count: at.count, time, resolved, credits: host.credits(), prompt: q('press')?.textContent ?? '' };
    },
  };
}
