/**
 * Drift calls (R202), as the classic arcade cabinets shout at the player: when one drift goes on for a long time, a
 * big word now and then (GO!, GO! GO!, KEEP IT!…) bursts onto the screen in the Wangan cabinets' type: heavy
 * italic, gold chrome, black outline, a Japanese line under it. Never on every drift: only a long one, at random
 * moments, a roll of the dice each time, at most two per drift and a long quiet time after each.
 */

export interface DriftCallWord { text: string; jp: string }

/** Timing (s) and odds of the calls. */
export const DRIFT_CALL = {
  /** A drift must have lasted this long before anything can show. */
  minDrift: 4,
  /** From this long on, the louder lines. */
  strongAt: 7,
  /** Random wait once the drift is long enough, and between rolls in the same drift. */
  firstWait: [0.3, 2.4] as const,
  rollGap: [2.6, 5.2] as const,
  /** Chance that a roll shows a word. */
  chance: 0.45,
  maxPerDrift: 2,
  /** Quiet time after a call, also across drifts. */
  cooldown: 11,
  /** Time on screen. */
  life: 1.3,
} as const;

export const DRIFT_CALL_WORDS: { normal: readonly DriftCallWord[]; strong: readonly DriftCallWord[] } = {
  normal: [
    { text: 'GO!', jp: '行け!' },
    { text: 'GO! GO!', jp: 'いけいけ!' },
    { text: 'KEEP IT!', jp: 'キープ!' },
    { text: 'HOLD IT!', jp: '保て!' },
    { text: 'NO LIFT!', jp: 'アクセル全開!' },
    { text: 'STAY SIDEWAYS!', jp: '横向きのまま!' },
    { text: 'PUSH!', jp: '踏め!' },
    { text: 'MORE!', jp: 'もっと!' },
  ],
  strong: [
    { text: 'GO! GO! GO!', jp: 'いけいけいけ!' },
    { text: "DON'T STOP!", jp: '止まるな!' },
    { text: 'FULL SLIDE!', jp: 'フルスライド!' },
    { text: 'ALL THE WAY!', jp: '最後まで!' },
    { text: 'UNSTOPPABLE!', jp: '止まらない!' },
    { text: 'KEEP GOING!', jp: 'まだまだ!' },
  ],
};

/** A word on screen. `tone`: gold chrome (default), the blue chrome of the louder lines, or red (the duel's bad news). */
export interface DriftCall extends DriftCallWord { strong: boolean; tone?: 'gold' | 'blue' | 'red' }

export interface DriftCaller {
  /** One frame of the race: returns the word to show now, if any. */
  step(dt: number, drifting: boolean, driftTime: number): DriftCall | null;
  /** A new race: no call pending, no quiet time. */
  reset(): void;
}

export function createDriftCaller(random: () => number = Math.random): DriftCaller {
  const between = (range: readonly [number, number]) => range[0] + random() * (range[1] - range[0]);
  let quiet = 0;
  let nextRoll = -1;
  let shown = 0;
  let wasDrifting = false;
  let last = '';
  const pick = (strong: boolean): DriftCall => {
    const pool = strong ? DRIFT_CALL_WORDS.strong : DRIFT_CALL_WORDS.normal;
    let word = pool[Math.floor(random() * pool.length) % pool.length];
    if (word.text === last) word = pool[(pool.indexOf(word) + 1) % pool.length];
    last = word.text;
    return { ...word, strong };
  };
  return {
    step(dt, drifting, driftTime) {
      quiet = Math.max(0, quiet - dt);
      if (!drifting) { wasDrifting = false; nextRoll = -1; shown = 0; return null; }
      if (!wasDrifting) { wasDrifting = true; nextRoll = -1; shown = 0; }
      if (driftTime < DRIFT_CALL.minDrift || shown >= DRIFT_CALL.maxPerDrift) return null;
      if (nextRoll < 0) nextRoll = driftTime + between(DRIFT_CALL.firstWait);
      if (driftTime < nextRoll) return null;
      nextRoll = driftTime + between(DRIFT_CALL.rollGap);
      if (quiet > 0 || random() >= DRIFT_CALL.chance) return null;
      shown += 1;
      quiet = DRIFT_CALL.cooldown;
      return pick(driftTime >= DRIFT_CALL.strongAt);
    },
    reset() { quiet = 0; nextRoll = -1; shown = 0; wasDrifting = false; last = ''; },
  };
}

/**
 * Letter sizes along a call (R256): the word is set on a slant toward the middle of the screen, as if the centre were
 * its vanishing point, so its letters shrink toward the centre: from the first letter on the left side, from the
 * last one on the right (a word in the middle keeps them even). Shares of the full size, one per character.
 */
export const CALL_PERSPECTIVE = { smallest: 0.64 } as const;
export function letterScales(text: string, side: number): number[] {
  const count = [...text].length;
  if (!side) return [...text].map(() => 1);
  return [...text].map((_, index) => {
    const along = count > 1 ? index / (count - 1) : 0;
    const towardCentre = side > 0 ? 1 - along : along;
    return 1 - (1 - CALL_PERSPECTIVE.smallest) * towardCentre;
  });
}

/**
 * Where a duel call goes (R256): on its own side, like the drift calls, but never over the rival's phone (which
 * lives on the right, under the rival box) nor on top of a drift word already on screen: then it takes the other
 * side, and when that one is taken too it stacks above the drift word on its side. The outcome stays in the middle.
 * `driftSide` is the side of the drift word on screen now (null: none).
 */
export function placeDuelCall(preferred: number, blocked: { phone: boolean; driftSide: number | null }): { side: number; stacked: boolean } {
  if (!preferred) return { side: 0, stacked: false };
  const free = (side: number) => !(side > 0 && blocked.phone) && blocked.driftSide !== side;
  if (free(preferred)) return { side: preferred, stacked: false };
  if (free(-preferred)) return { side: -preferred, stacked: false };
  const side = preferred > 0 && blocked.phone ? -1 : preferred;
  return { side, stacked: blocked.driftSide === side };
}

export interface DriftCallView {
  /** Shows a word on the inside of the drift (`side` +1: the car points right; 0: straight in the middle). */
  show(call: DriftCall, side: number, stacked?: boolean): void;
  /** The side of the word on screen now, null when there is none. */
  current(): number | null;
  clear(): void;
}

/**
 * The word on screen: punches in, holds, streaks out (styles in src/styles/hud.css, `.rh-call`), on a side of the
 * screen, slanted toward the centre with its letters shrinking that way (R256). `variant` adds a class: the duel's
 * calls (R216) use the same system as `.rh-call.duel`, in the same places (see `placeDuelCall`).
 */
export function createDriftCallView(root: HTMLElement, variant?: string): DriftCallView {
  const node = document.createElement('div');
  node.className = variant ? `rh-call ${variant}` : 'rh-call';
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = '<div class="rh-call-burst"><b></b><small></small></div>';
  root.append(node);
  const text = node.querySelector('b')!;
  const jp = node.querySelector('small')!;
  let timer = 0;
  let shown: number | null = null;
  return {
    show(call, side, stacked = false) {
      const scales = letterScales(call.text, side);
      text.replaceChildren(...[...call.text].map((letter, index) => {
        const span = document.createElement('span');
        // A letter per box (inline-block): a plain space would collapse, so the gap between words is a hard one.
        span.textContent = letter === ' ' ? ' ' : letter;
        span.style.fontSize = `${(scales[index] * 100).toFixed(1)}%`;
        return span;
      }));
      text.setAttribute('aria-label', call.text);
      jp.textContent = call.jp;
      node.dataset.side = side < 0 ? 'left' : side > 0 ? 'right' : 'center';
      node.dataset.tone = call.tone ?? (call.strong ? 'blue' : 'gold');
      node.classList.toggle('strong', call.strong);
      node.classList.toggle('stacked', stacked);
      node.classList.remove('on');
      void node.offsetWidth;
      node.classList.add('on');
      shown = side;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { node.classList.remove('on'); shown = null; }, DRIFT_CALL.life * 1000);
    },
    current: () => shown,
    clear() { window.clearTimeout(timer); node.classList.remove('on'); shown = null; },
  };
}
