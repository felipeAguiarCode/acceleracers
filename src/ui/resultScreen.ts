/**
 * End of race, cabinet style: a GOAL! / TIME UP splash, then the tally (score counting up, stats, the rank
 * stamped on screen, licence class and record) and CONTINUE? with a countdown back to the menu.
 * Same palette and panels as the front-end menus (attract.css, `rs-` classes).
 */
import type { ResultRank } from '../game';
import type { MenuEdge } from './pauseMenu';
import { STYLE_RANKS } from '../skills';

export type ResultCue = 'cursor' | 'confirm' | 'cancel' | 'change' | 'error' | 'coin' | 'start';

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
const CONTINUE_TIME = 20;
const CHOICES = [
  { id: 'retry', label: 'MAIS UMA', jp: 'リトライ' },
  { id: 'course', label: 'TROCAR PERCURSO', jp: 'コース選択' },
  { id: 'menu', label: 'MENU PRINCIPAL', jp: 'メニュー' },
] as const;

const pad = (value: number, size = 6) => String(Math.max(0, Math.round(value))).padStart(size, '0');
const km1 = (meters: number) => (meters / 1000).toFixed(1).replace('.', ',');
const time = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}'${rest.toFixed(2).padStart(5, '0').replace('.', '"')}`;
};
const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** The best style rank of the race (D → SSS), in its colour, as a stamped plate under the result rank. */
function styleBadge(index: number): string {
  const style = STYLE_RANKS[index];
  const label = style ? `Melhor stylish rank: ${style.letter}, ${style.name}` : 'Sem stylish rank';
  return `<div class="rs-style${style ? '' : ' none'}" style="--style:${style?.color ?? '#8a84a8'}" aria-label="${escape(label)}">
    <small>BEST STYLISH RANK <i>スタイル</i></small>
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

  const q = (selector: string) => root.querySelector<HTMLElement>(selector);

  function build(result: ResultData): void {
    const stats = [
      ['TEMPO', result.finished ? time(result.elapsed) : '— — —'],
      ['PERCURSO', `${km1(result.distance)} / ${km1(result.courseLength)} KM`],
      ['DRIFT TOTAL', `${Math.round(result.drift).toLocaleString('pt-BR')} M`],
      ['MELHOR DRIFT', `${Math.round(result.bestDrift).toLocaleString('pt-BR')} PTS`],
      ['MISSÕES', String(result.missions)],
      ['POR UM FIO', String(result.nearMisses)],
      ['MULTIPLICADOR', `×${result.maxMultiplier}`],
      ['COLISÕES', String(result.collisions)],
    ];
    const rankUp = result.classAfter !== result.classBefore;
    root.dataset.rank = result.rank;
    root.innerHTML = `
      <div class="rs-splash ${result.finished ? 'goal' : 'timeup'}" aria-live="assertive">
        <i class="rs-splash-band"></i>
        <span class="rs-splash-jp">${result.finished ? 'ゴール！' : 'タイムアップ'}</span>
        <strong>${result.finished ? 'GOAL!' : 'TIME UP'}</strong>
        <small>${result.finished ? escape(result.course) + ' · CONCLUÍDO' : 'O RELÓGIO ZEROU'}</small>
      </div>
      <section class="rs-panel" aria-label="Resultado da corrida">
        <header class="rs-head">
          <div><span class="ar-jp">リザルト</span><h2>RESULT</h2></div>
          <p><b>${escape(result.course)}</b><span>${escape(result.courseJp)}</span><em>${escape(result.car)} · ${escape(result.driver)}</em></p>
        </header>
        <div class="rs-score">
          <small>SCORE</small>
          <strong data-r="score">000000</strong>
          ${result.record ? '<span class="rs-record">NEW RECORD!</span>' : `<span class="rs-best">HI-SCORE ${pad(result.best)}</span>`}
        </div>
        <dl class="rs-stats">${stats.map(([label, value], index) => `<div style="--i:${index}"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
        <div class="rs-rank" aria-label="Rank ${result.rank}"><small>RANK</small><b>${result.rank}</b></div>
        ${styleBadge(result.styleRank)}
        <div class="rs-class${rankUp ? ' up' : ''}"><span>LICENSE CLASS</span><b>${result.classBefore}</b>${rankUp ? `<i>→</i><b>${result.classAfter}</b><em>CLASS UP!</em>` : ''}</div>
        <ul class="rs-choices">${CHOICES.map((choice, index) => `<li data-i="${index}"><strong>${choice.label}</strong><small>${choice.jp}</small></li>`).join('')}</ul>
        <div class="rs-continue">CONTINUE? <b data-r="count">${CONTINUE_TIME}</b></div>
      </section>`;
    root.querySelectorAll<HTMLElement>('[data-i]').forEach(item => {
      item.addEventListener('mouseenter', () => { if (phase === 'menu') { cursor = Number(item.dataset.i); render(); } });
      item.addEventListener('click', event => { event.stopPropagation(); if (phase !== 'menu') skip(); else { cursor = Number(item.dataset.i); choose(); } });
    });
    root.addEventListener('click', skipOnClick);
  }

  function skipOnClick(): void { if (phase !== 'menu') skip(); }

  function render(): void {
    root.dataset.phase = phase;
    root.querySelectorAll('.rs-choices li').forEach((item, index) => item.classList.toggle('selected', index === cursor));
    const count = q('[data-r="count"]');
    if (count) count.textContent = String(Math.max(0, Math.ceil(countdown)));
  }

  function setScore(value: number): void {
    const node = q('[data-r="score"]');
    if (node) node.textContent = pad(value);
  }

  function enterMenu(): void {
    if (!data || phase === 'menu') return;
    phase = 'menu';
    setScore(data.score);
    host.playUi(data.record || data.classAfter !== data.classBefore ? 'coin' : 'confirm');
    countdown = CONTINUE_TIME;
    render();
  }

  function skip(): void {
    if (phase === 'splash') { phase = 'tally'; clock = 0; render(); }
    else if (phase === 'tally') enterMenu();
  }

  function choose(): void {
    const choice = CHOICES[cursor].id;
    host.playUi(choice === 'retry' ? 'start' : 'confirm');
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
      if (edge === 'up' || edge === 'down') {
        cursor = (cursor + (edge === 'up' ? -1 : 1) + CHOICES.length) % CHOICES.length;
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
        if (Math.ceil(countdown) !== before) {
          render();
          if (countdown > 0 && countdown <= 5) host.playUi('cursor');
        }
        if (countdown <= 0) { countdown = CONTINUE_TIME; host.menu(); }
      }
    },
  };
}
