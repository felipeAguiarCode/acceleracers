/**
 * Drift calls (R202), as the classic arcade cabinets shout at the player: when one drift goes on for a long time, a
 * big word now and then (GO!, GO! GO!, KEEP IT!…) bursts onto the screen in the Wangan cabinets' type: heavy
 * italic, gold chrome, black outline, a Japanese line under it. Never on every drift: only a long one, at random
 * moments, a roll of the dice each time, at most two per drift and a long quiet time after each.
 *
 * R353: a much bigger repertoire, and a king's line for the epic drift: the drift that reaches the top multiplier
 * (×5, 10 s) always gets one (LET'S GO!, KING OF THE NIGHT!…), once per drift, in its own chrome.
 * The first of a race is always LET'S GO! (R354: it was YOU ARE THE DRIFT KING!, which the player wanted in the skill
 * chain box instead: the hype line HYPE_KING in src/skills.ts).
 */

export interface DriftCallWord { text: string; jp: string }

/** Timing (s) and odds of the calls. */
export const DRIFT_CALL = {
  /** A drift must have lasted this long before anything can show. */
  minDrift: 4,
  /** From this long on, the louder lines. */
  strongAt: 7,
  /** R353: the king's line, once per drift, when the drift reaches the top multiplier (×5 from 10 s, src/game.ts). */
  kingAt: 10,
  /** Random wait once the drift is long enough, and between rolls in the same drift. */
  firstWait: [0.3, 2.4] as const,
  rollGap: [2.6, 5.2] as const,
  /** Chance that a roll shows a word. */
  chance: 0.45,
  maxPerDrift: 2,
  /** Quiet time after a call, also across drifts. */
  cooldown: 11,
  /** Time on screen (the king's line stays a little longer: it is longer and it is the moment). */
  life: 1.3,
  kingLife: 2,
  /** The king's line skips the quiet time, but never lands on a word still on screen: this long after the last one. */
  kingGap: 0.2,
} as const;

/** The first king's line of every race (R354, the player's own words; R353 had YOU ARE THE DRIFT KING! here). */
export const LETS_GO = { text: "LET'S GO!", jp: 'レッツゴー!' } as const;

export const DRIFT_CALL_WORDS: { normal: readonly DriftCallWord[]; strong: readonly DriftCallWord[]; king: readonly DriftCallWord[] } = {
  normal: [
    { text: 'GO!', jp: '行け!' },
    { text: 'GO! GO!', jp: 'いけいけ!' },
    { text: 'KEEP IT!', jp: 'キープ!' },
    { text: 'HOLD IT!', jp: '保て!' },
    { text: 'NO LIFT!', jp: 'アクセル全開!' },
    { text: 'STAY SIDEWAYS!', jp: '横向きのまま!' },
    { text: 'PUSH!', jp: '踏め!' },
    { text: 'MORE!', jp: 'もっと!' },
    // R353
    { text: 'NICE ANGLE!', jp: 'ナイスアングル!' },
    { text: 'SMOOTH!', jp: 'スムーズ!' },
    { text: 'SIDEWAYS!', jp: '真横だ!' },
    { text: 'STYLISH!', jp: 'スタイリッシュ!' },
    { text: 'CLEAN LINE!', jp: 'きれいなライン!' },
    { text: 'BURN RUBBER!', jp: 'タイヤを焦がせ!' },
    { text: 'SMOKE IT UP!', jp: '煙を上げろ!' },
    { text: 'LOOKING GOOD!', jp: 'いい感じ!' },
  ],
  strong: [
    { text: 'GO! GO! GO!', jp: 'いけいけいけ!' },
    { text: "DON'T STOP!", jp: '止まるな!' },
    { text: 'FULL SLIDE!', jp: 'フルスライド!' },
    { text: 'ALL THE WAY!', jp: '最後まで!' },
    { text: 'UNSTOPPABLE!', jp: '止まらない!' },
    { text: 'KEEP GOING!', jp: 'まだまだ!' },
    // R353
    { text: 'SMOKE SHOW!', jp: 'スモークショー!' },
    { text: 'PURE STYLE!', jp: 'これぞスタイル!' },
    { text: 'INSANE ANGLE!', jp: 'ありえない角度!' },
    { text: 'ON FIRE!', jp: '燃えてるぜ!' },
    { text: 'SIDEWAYS MASTER!', jp: '横滑りの達人!' },
    { text: 'TIRE SLAYER!', jp: 'タイヤキラー!' },
    { text: 'CROWD GOES WILD!', jp: '観客総立ち!' },
    { text: "THAT'S HOW IT'S DONE!", jp: 'これがお手本だ!' },
  ],
  // R353: the king's lines, for the drift that reaches ×5 (R354: LET'S GO! first).
  king: [
    LETS_GO,
    { text: 'KING OF THE NIGHT!', jp: '夜の王者!' },
    { text: 'LEGENDARY!', jp: '伝説だ!' },
    { text: 'MIDNIGHT LEGEND!', jp: '真夜中の伝説!' },
    { text: 'NOBODY DRIFTS LIKE YOU!', jp: '誰にも真似できない!' },
    { text: 'DRIFT GOD!', jp: 'ドリフトの神!' },
    { text: 'BOW TO THE KING!', jp: '王にひれ伏せ!' },
    { text: 'THE ROAD IS YOURS!', jp: '道はお前のものだ!' },
    { text: 'ABSOLUTE KING!', jp: '絶対王者!' },
    { text: 'HALL OF FAME!', jp: '殿堂入り!' },
  ],
};

/**
 * A word on screen. `tone`: gold chrome (default), the blue chrome of the louder lines, red (the duel's bad news) or
 * the king's chrome (R353). `king`: a king's line (its chrome, a longer life).
 */
export interface DriftCall extends DriftCallWord { strong: boolean; king?: boolean; tone?: 'gold' | 'blue' | 'red' | 'king' }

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
  // R353: the king's line: given in this drift yet, how many this race, time since the last word and its life.
  let kinged = false;
  let kings = 0;
  let sinceLast = Infinity;
  let lastLife: number = DRIFT_CALL.life;
  const pick = (strong: boolean): DriftCall => {
    const pool = strong ? DRIFT_CALL_WORDS.strong : DRIFT_CALL_WORDS.normal;
    let word = pool[Math.floor(random() * pool.length) % pool.length];
    if (word.text === last) word = pool[(pool.indexOf(word) + 1) % pool.length];
    return { ...word, strong };
  };
  const pickKing = (): DriftCall => {
    const pool = DRIFT_CALL_WORDS.king;
    let word: DriftCallWord = LETS_GO;
    if (kings > 0) {
      word = pool[Math.floor(random() * pool.length) % pool.length];
      if (word.text === last) word = pool[(pool.indexOf(word) + 1) % pool.length];
    }
    kings += 1;
    return { ...word, strong: true, king: true, tone: 'king' };
  };
  const shown_ = (call: DriftCall): DriftCall => {
    last = call.text;
    quiet = DRIFT_CALL.cooldown;
    sinceLast = 0;
    lastLife = call.king ? DRIFT_CALL.kingLife : DRIFT_CALL.life;
    return call;
  };
  return {
    step(dt, drifting, driftTime) {
      quiet = Math.max(0, quiet - dt);
      sinceLast += dt;
      if (!drifting) { wasDrifting = false; nextRoll = -1; shown = 0; kinged = false; return null; }
      if (!wasDrifting) { wasDrifting = true; nextRoll = -1; shown = 0; kinged = false; }
      // R353: the drift that reaches ×5 always gets its king's line, once, without the dice or the quiet time, but
      // never on top of a word still on screen.
      if (!kinged && driftTime >= DRIFT_CALL.kingAt) {
        if (sinceLast < lastLife + DRIFT_CALL.kingGap) return null;
        kinged = true;
        return shown_(pickKing());
      }
      if (driftTime < DRIFT_CALL.minDrift || shown >= DRIFT_CALL.maxPerDrift) return null;
      // Just before ×5 the screen is kept free for the king's line: a word now would still be up at 10 s.
      if (!kinged && driftTime >= DRIFT_CALL.kingAt - DRIFT_CALL.life - DRIFT_CALL.kingGap) return null;
      if (nextRoll < 0) nextRoll = driftTime + between(DRIFT_CALL.firstWait);
      if (driftTime < nextRoll) return null;
      nextRoll = driftTime + between(DRIFT_CALL.rollGap);
      if (quiet > 0 || random() >= DRIFT_CALL.chance) return null;
      shown += 1;
      return shown_(pick(driftTime >= DRIFT_CALL.strongAt));
    },
    reset() { quiet = 0; nextRoll = -1; shown = 0; wasDrifting = false; last = ''; kinged = false; kings = 0; sinceLast = Infinity; lastLife = DRIFT_CALL.life; },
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

/**
 * R353: how wide a call may be: on a side, about half the screen (the word is centred at 26% / 74%, so half the
 * screen keeps it between the edge and just past the middle); in the middle, most of the screen.
 */
export const CALL_FIT = { side: 0.48, centre: 0.9 } as const;

/** The size share a call of `width` px needs on a `screen` px wide view to fit its place (1: as the CSS sets it). */
export function callFontScale(width: number, screen: number, side: number): number {
  const room = screen * (side ? CALL_FIT.side : CALL_FIT.centre);
  return width > room && width > 0 ? room / width : 1;
}

/** Shrinks the word's font when the line is too long for its place (measured untransformed, at the CSS size). */
function fitCall(text: HTMLElement, side: number): void {
  text.style.fontSize = '';
  const screen = text.closest('.rh-call')?.parentElement?.clientWidth || window.innerWidth;
  const scale = callFontScale(text.offsetWidth, screen, side);
  if (scale < 1) text.style.fontSize = `${(parseFloat(getComputedStyle(text).fontSize) * scale).toFixed(1)}px`;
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
      node.classList.toggle('king', !!call.king);
      node.classList.toggle('stacked', stacked);
      node.classList.remove('on');
      // R353: a long line shrinks to fit its side of the screen (the CSS size is the most it can be).
      fitCall(text, side);
      void node.offsetWidth;
      node.classList.add('on');
      shown = side;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { node.classList.remove('on'); shown = null; }, (call.king ? DRIFT_CALL.kingLife : DRIFT_CALL.life) * 1000);
    },
    current: () => shown,
    clear() { window.clearTimeout(timer); node.classList.remove('on'); shown = null; },
  };
}
