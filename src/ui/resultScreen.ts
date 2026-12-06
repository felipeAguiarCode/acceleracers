/**
 * End of race, cabinet style (same frame as the front-end, see arcadeMenu.ts): a GOAL! / TIME UP splash across a
 * black band, then the RESULT board: the total score rolling up in big digits, the race figures sliding in line by
 * line, the rank stamped in a badge with a burst, the best stylish rank, the licence class, and CONTINUE? with a
 * round countdown and the choices. Another race spends a credit; with none left, the first press inserts a coin.
 */
import type { ResultRank } from '../game';
import type { MenuEdge } from './pauseMenu';
import { STYLE_RANKS } from '../skills';
import { coinRate, creditLabel, credits } from './credits';

export type ResultCue = 'cursor' | 'confirm' | 'cancel' | 'change' | 'error' | 'coin' | 'credit' | 'start';

export interface ResultData {
  finished: boolean;
  rank: ResultRank;
  score: number;
  best: number;
  record: boolean;
  course: string;
  courseJp: string;
  car: string;
  driver: string;
  elapsed: number;
  distance: number;
  courseLength: number;
  drift: number;
  bestDrift: number;
  /** R349: the points of the confirmed drifts only, and how many there were. */
  driftPoints: number;
  drifts: number;
  missions: number;
  nearMisses: number;
  collisions: number;
  maxMultiplier: number;
  /** Best style rank reached (index into STYLE_RANKS, −1 = none). */
  styleRank: number;
  classBefore: string;
  classAfter: string;
}

export interface ResultHost {
  /** Another race on the same course (the caller spends the credit). */
  retry(): void;
  courseSelect(): void;
  menu(): void;
  playUi(cue: ResultCue): void;
}

export interface ResultScreen {
  readonly open: boolean;
  show(data: ResultData): void;
  hide(): void;
  handle(edge: MenuEdge | 'start'): void;
  update(dt: number): void;
}

const SPLASH = 1.9;
const TALLY = 1.7;
export const CONTINUE_TIME = 20;
const CHOICES = [
  { id: 'retry', label: 'CONTINUE', jp: 'もう一度', note: 'MESMO PERCURSO · 1 CREDIT' },
  { id: 'course', label: 'COURSE SELECT', jp: 'コース選択', note: 'TROCAR PERCURSO E CARRO' },
  { id: 'menu', label: 'MENU', jp: 'メニュー', note: 'VOLTAR AO MENU PRINCIPAL' },
] as const;
const RING = 2 * Math.PI * 44;

const pad = (value: number, size = 6) => String(Math.max(0, Math.round(value))).padStart(size, '0');
const km1 = (meters: number) => (meters / 1000).toFixed(1).replace('.', ',');
const time = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}'${rest.toFixed(2).padStart(5, '0').replace('.', '"')}`;
};
const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** The best style rank of the race (D → SSS), in its colour, as a plate under the result rank. */
function styleBadge(index: number): string {
  const style = STYLE_RANKS[index];
  const label = style ? `Melhor stylish rank: ${style.letter}, ${style.name}` : 'Sem stylish rank';
  return `<div class="rs-style${style ? '' : ' none'}" style="--style:${style?.color ?? '#8a8f9c'}" aria-label="${escape(label)}">
    <small>BEST STYLISH RANK<i>スタイル</i></small>
    <b>${style ? style.letter : '—'}</b>
    <span>${style ? escape(style.name) : 'SEM RANK'}</span>
  </div>`;
}

export function createResultScreen(root: HTMLElement, host: ResultHost): ResultScreen {
  root.className = 'rs-root hidden';
  root.addEventListener('mousedown', event => event.preventDefault());
  let data: ResultData | null = null;
  let phase: 'splash' | 'tally' | 'menu' = 'splash';
  let clock = 0;
  let cursor = 0;
  let countdown = CONTINUE_TIME;
  let ticks = 0;
  let open = false;
  let shownCursor = -1;

  const q = (selector: string) => root.querySelector<HTMLElement>(selector);
  const restart = (node: Element | null | undefined, name: string) => { if (!node) return; node.classList.remove(name); void (node as HTMLElement).offsetWidth; node.classList.add(name); };

  credits.onChange(() => { if (open) render(); });

  function build(result: ResultData): void {
    const stats = [
      ['TIME', 'TEMPO', result.finished ? time(result.elapsed) : '— — —'],
      ['DISTANCE', 'PERCURSO', `${km1(result.distance)} / ${km1(result.courseLength)} KM`],
      ['DRIFT', 'DRIFT TOTAL', `${Math.round(result.drift).toLocaleString('pt-BR')} M`],
      ['BEST DRIFT', 'MELHOR DRIFT', `${Math.round(result.bestDrift).toLocaleString('pt-BR')} PTS`],
      ['MISSIONS', 'MISSÕES', String(result.missions)],
      ['NEAR MISS', 'POR UM FIO', String(result.nearMisses)],
      ['MULTIPLIER', 'MULTIPLICADOR', `×${result.maxMultiplier}`],
      ['CRASH', 'COLISÕES', String(result.collisions)],
    ];
    const rankUp = result.classAfter !== result.classBefore;
    root.dataset.rank = result.rank;
    root.innerHTML = `
      <div class="rs-splash ${result.finished ? 'goal' : 'timeup'}" aria-live="assertive">
        <i class="rs-splash-band"></i><i class="rs-splash-streaks"></i>
        <span class="rs-splash-jp">${result.finished ? 'ゴール' : 'タイムアップ'}</span>
        <strong data-text="${result.finished ? 'GOAL!' : 'TIME UP'}">${result.finished ? 'GOAL!' : 'TIME UP'}</strong>
        <small>${result.finished ? escape(result.course) + ' · CONCLUÍDO' : 'O RELÓGIO ZEROU'}</small>
      </div>
      <section class="rs-panel" aria-label="Resultado da corrida">
        <div class="cab-bg" aria-hidden="true"><i class="cab-bg-shade"></i><i class="cab-bg-manga"></i><i class="cab-bg-scan"></i></div>
        <b class="cab-watermark" aria-hidden="true">RESULT</b>
        <header class="cab-top">
          <div class="cab-top-title"><i class="cab-top-flag" aria-hidden="true"></i><div><h2>RESULT</h2><small>リザルト</small></div></div>
          <p class="rs-course"><b>${escape(result.course)}</b><span>${escape(result.courseJp)}</span><em>${escape(result.car)} · ${escape(result.driver)}</em></p>
          <div class="cab-timer rs-timer" data-r="timer" role="timer" aria-label="Continue">
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="cab-timer-track" cx="50" cy="50" r="44"/><circle class="cab-timer-ring" data-r="ring" cx="50" cy="50" r="44" stroke-dasharray="${RING.toFixed(1)}"/></svg>
            <b data-r="count">${CONTINUE_TIME}</b><small>CONTINUE</small>
          </div>
        </header>
        <div class="rs-main">
          <div class="rs-left">
            <div class="rs-score">
              <small>TOTAL SCORE<i>トータルスコア</i></small>
              <strong data-r="score">000000</strong>
              ${result.record ? '<span class="rs-record">NEW RECORD!</span>' : `<span class="rs-best">HI-SCORE ${pad(result.best)}</span>`}
            </div>
            <dl class="rs-stats"><div class="rs-wide" style="--i:0"><dt>DRIFT POINTS<small>PONTOS DE DRIFT · SÓ OS CONFIRMADOS</small></dt><dd><b data-r="drift-points">0</b> PTS<em>${result.drifts} ${result.drifts === 1 ? 'DRIFT' : 'DRIFTS'}</em></dd></div>${stats.map(([label, jp, value], index) => `<div style="--i:${index + 1}"><dt>${label}<small>${jp}</small></dt><dd>${value}</dd></div>`).join('')}</dl>
          </div>
          <div class="rs-right">
            <div class="rs-rank" aria-label="Rank ${result.rank}"><i class="rs-rank-burst" aria-hidden="true"></i><small>RANK</small><b>${result.rank}</b></div>
            ${styleBadge(result.styleRank)}
            <div class="rs-class${rankUp ? ' up' : ''}"><span>LICENSE CLASS</span><b>${result.classBefore}</b>${rankUp ? `<i>▶</i><b>${result.classAfter}</b><em>CLASS UP!</em>` : ''}</div>
          </div>
        </div>
        <div class="rs-continue">
          <span class="rs-continue-cap">CONTINUE?<small>コンティニュー</small></span>
          <ul class="rs-choices">${CHOICES.map((choice, index) => `<li class="cab-plate" data-i="${index}" style="--i:${index}"><strong>${choice.label}</strong><small data-note="${index}">${choice.jp} · ${choice.note}</small></li>`).join('')}</ul>
        </div>
        <footer class="cab-foot">
          <span class="cab-driver"><i>DRIVER</i><b>${escape(result.driver)}</b><em>CLASS ${result.classAfter}</em></span>
          <span class="cab-keys"><span class="cab-hint-key"><kbd class="cab-k">↑↓</kbd><em>SELECIONAR</em></span><span class="cab-hint-key"><kbd class="cab-k" data-g="confirm">ENTER</kbd><em>DECIDIR</em></span><span class="cab-hint-key"><kbd class="cab-k">R</kbd><em>CONTINUE</em></span></span>
          <span class="cab-credit" data-r="credit"></span>
        </footer>
      </section>`;
    root.querySelectorAll<HTMLElement>('[data-i]').forEach(item => {
      item.addEventListener('mouseenter', () => { if (phase === 'menu' && cursor !== Number(item.dataset.i)) { cursor = Number(item.dataset.i); host.playUi('cursor'); render(); } });
      item.addEventListener('click', event => { event.stopPropagation(); if (phase !== 'menu') skip(); else { cursor = Number(item.dataset.i); choose(); } });
    });
    root.addEventListener('click', skipOnClick);
  }

  function skipOnClick(): void { if (phase !== 'menu') skip(); }

  function render(): void {
    root.dataset.phase = phase;
    root.querySelectorAll('.rs-choices li').forEach((item, index) => item.classList.toggle('selected', index === cursor));
    if (phase === 'menu' && shownCursor !== cursor) { shownCursor = cursor; restart(root.querySelectorAll('.rs-choices li')[cursor], 'cab-arrive'); }
    const count = q('[data-r="count"]');
    if (count) count.textContent = String(Math.max(0, Math.ceil(countdown)));
    q('[data-r="ring"]')?.setAttribute('stroke-dashoffset', (RING * (1 - Math.max(0, countdown) / CONTINUE_TIME)).toFixed(1));
    q('[data-r="timer"]')?.classList.toggle('low', countdown <= 5);
    const credit = q('[data-r="credit"]');
    if (credit) { credit.textContent = credits.count ? creditLabel(credits.count) : 'INSERT COIN'; credit.classList.toggle('empty', credits.count === 0); }
    const note = q('[data-note="0"]');
    if (note) note.textContent = credits.count ? `${CHOICES[0].jp} · ${CHOICES[0].note}` : `INSERT COIN · ${coinRate(' = ')}`;
  }

  function setScore(value: number): void {
    const node = q('[data-r="score"]');
    if (node) node.textContent = pad(value);
    // R349: the drift points roll up with the total.
    const drift = q('[data-r="drift-points"]');
    if (drift && data) drift.textContent = Math.round(data.score > 0 ? data.driftPoints * Math.min(1, value / data.score) : data.driftPoints).toLocaleString('pt-BR');
  }

  function enterMenu(): void {
    if (!data || phase === 'menu') return;
    phase = 'menu';
    setScore(data.score);
    restart(q('.rs-score'), 'landed');
    host.playUi(data.record || data.classAfter !== data.classBefore ? 'coin' : 'confirm');
    countdown = CONTINUE_TIME;
    shownCursor = -1;
    render();
  }

  function skip(): void {
    if (phase === 'splash') { phase = 'tally'; clock = 0; render(); }
    else if (phase === 'tally') enterMenu();
  }

  function choose(): void {
    const choice = CHOICES[cursor].id;
    // CONTINUE needs a credit: with the box empty, the first press drops a coin in.
    if (choice === 'retry' && !credits.count) {
      credits.insert();
      host.playUi('credit');
      countdown = CONTINUE_TIME;
      render();
      return;
    }
    host.playUi(choice === 'retry' ? 'start' : 'confirm');
    restart(root.querySelectorAll('.rs-choices li')[cursor], 'cab-decide');
    if (choice === 'retry') host.retry();
    else if (choice === 'course') host.courseSelect();
    else host.menu();
  }

  return {
    get open() { return open; },
    show(result) {
      data = result;
      phase = 'splash';
      clock = 0;
      cursor = 0;
      ticks = 0;
      shownCursor = -1;
      countdown = CONTINUE_TIME;
      root.removeEventListener('click', skipOnClick);
      build(result);
      root.classList.remove('hidden');
      open = true;
      render();
    },
    hide() {
      open = false;
      root.classList.add('hidden');
    },
    handle(edge) {
      if (!open) return;
      if (phase !== 'menu') { if (edge === 'confirm' || edge === 'start' || edge === 'back') skip(); return; }
      countdown = CONTINUE_TIME;
      if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right') {
        cursor = (cursor + (edge === 'up' || edge === 'left' ? -1 : 1) + CHOICES.length) % CHOICES.length;
        host.playUi('cursor');
        render();
      } else if (edge === 'confirm' || edge === 'start') choose();
      else if (edge === 'back') { host.playUi('cancel'); host.menu(); }
    },
    update(dt) {
      if (!open || !data) return;
      clock += dt;
      if (phase === 'splash' && clock >= SPLASH) { phase = 'tally'; clock = 0; render(); }
      else if (phase === 'tally') {
        const t = Math.min(1, clock / TALLY);
        setScore(data.score * (1 - (1 - t) ** 3));
        // A short tick every few frames while the digits roll (the cabinet "counting" sound).
        const tick = Math.floor(t * 14);
        if (tick > ticks && t < 1) { ticks = tick; host.playUi('change'); }
        if (t >= 1) enterMenu();
      } else if (phase === 'menu') {
        const before = Math.ceil(countdown);
        countdown -= dt;
        render();
        if (Math.ceil(countdown) !== before && countdown > 0 && countdown <= 5) host.playUi('cursor');
        if (countdown <= 0) { countdown = CONTINUE_TIME; host.menu(); }
      }
    },
  };
}
