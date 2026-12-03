/**
 * Front-end menus in the style of a Japanese racing cabinet: a title screen with an animated highway scene, the
 * driver licence with name entry, mode, circuit, course (difficulty), manufacturer, car (a garage view: maker tabs,
 * a spec column with rated stats, the car running down a straight and a carousel of every car, with paint colours),
 * transmission and a machine setup before the race. Headings and signboards take after Japanese
 * street signs (brush and mincho type, red seals); layout cues are genre references only: every name, mark and
 * graphic here is original (manufacturer logos are their owners' trademarks, see docs/credits.md).
 *
 * Keyboard, gamepad and mouse share one model: `handle(edge)` moves the cursor; hover selects in place (no
 * rebuild), click confirms. Each screen builds its DOM once; cursor moves only toggle classes.
 */
import { CARS, STAGES, TOTAL_DISTANCE, type CarConfig, type Transmission } from '../game';
import { COURSES, COURSE_LEVELS, type CourseConfig } from '../courses';
import { CIRCUIT, CIRCUITS, type CircuitConfig } from '../circuits';
import { createFlatSample, getRoadSample } from '../track';
import { LANES, oncomingLanesOf } from '../traffic';
import { paintChoices, type Paint } from '../paints';
import type { GarageView } from '../renderer';
import type { MenuEdge, UiSound } from './pauseMenu';

export type MenuScreen = 'title' | 'license' | 'mode' | 'track' | 'course' | 'maker' | 'car' | 'setup' | 'options';

interface Setting<T> { get(): T; set(value: T): void }

export interface ArcadeMenuHost {
  getCar(): string;
  setCar(id: string): void;
  getTransmission(): Transmission;
  setTransmission(value: Transmission): void;
  /** Saved paint of a car (null: factory colour). */
  getPaint(carId: string): string | null;
  setPaint(carId: string, color: string | null): void;
  headlights: Setting<boolean>;
  camera: Setting<number> & { labels: string[] };
  quality: Setting<'high' | 'low'>;
  sound: Setting<boolean>;
  music: Setting<boolean>;
  fullscreen: { get(): boolean; toggle(): void };
  bestScore(): number;
  personality(id: string): { year: string; line: string; handling: string };
  /** Course (difficulty) id of the last race. */
  getCourse(): string;
  /** Circuit id now selected, and switching to another (rebuilds the scenery). */
  getCircuit(): string;
  setCircuit(id: string): void;
  /** Course select backdrop: show this course's traffic around `distance`. */
  previewCourse(id: string, distance: number): void;
  start(courseId: string): void;
  showControls(): void;
  showCredits(): void;
  setView(view: GarageView): void;
  playUi(sound: UiSound | 'start' | 'coin'): void;
  /** Throttle blip of the car (car and gear confirmations). */
  playRev(carId: string): void;
  /** 3/4 render of the car for the carousel, once available. */
  thumbnail(carId: string): string | null;
  /** Device last used, for the button glyphs in the key hints. */
  padStyle(): PadStyle;
}

export type PadStyle = 'keyboard' | 'xbox' | 'playstation';
export type MenuInput = MenuEdge | 'start' | 'prevTab' | 'nextTab';

export interface ArcadeMenu {
  readonly screen: MenuScreen;
  open(screen?: MenuScreen): void;
  hide(): void;
  handle(edge: MenuInput): void;
  update(dt: number): void;
  setLoading(progress: number, ready: boolean, failed?: boolean): void;
  refresh(): void;
}

export const GAME_TITLE = 'MIDNIGHT MIAMI DRIFT';
export const DRIVER_NAME_KEY = 'rosso-driver-name';
const NAME_LENGTH = 8;
const GRID = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '-', ' ', 'DEL', 'END'];
const GRID_COLUMNS = 9;
/** Seconds on the cabinet's select timer (car, gear and setup screens confirm by themselves at zero). */
const SELECT_TIME = { car: 30, setup: 20 };
/** Button glyphs per device (OutRun 2 Xbox layout; the DualSense names its face buttons by shape). */
const GLYPHS: Record<PadStyle, { confirm: string; back: string; tabs: [string, string]; lr: string; ud: string; dirs: string }> = {
  keyboard: { confirm: 'ENTER', back: 'ESC', tabs: ['Q', 'E'], lr: '← →', ud: '↑ ↓', dirs: '↑↓←→' },
  xbox: { confirm: 'A', back: 'B', tabs: ['LB', 'RB'], lr: '◀ ▶', ud: '▲ ▼', dirs: '✚' },
  playstation: { confirm: '✕', back: '○', tabs: ['L1', 'R1'], lr: '◀ ▶', ud: '▲ ▼', dirs: '✚' },
};
const LEGAL = 'All trademarks and copyrights associated with the manufacturers, cars, models, trade names, brands and visual images depicted in this game are the property of their respective owners.';

/** Lane diagram on the course cards. */
const LANE_COLORS = { same: '#29e7ff', oncoming: '#ff2d95', player: '#ffe14d' };

const MODES = [
  { id: 'arcade', label: 'ARCADE', jp: '走行', text: 'Escolha o circuito, o percurso, a montadora e o carro. Acelere contra o relógio: drift, trânsito e checkpoints.' },
  { id: 'license', label: 'LICENÇA', jp: '免許証', text: 'Seu cartão de piloto: nome, classe (C → S) e recorde.' },
  { id: 'options', label: 'OPÇÕES', jp: '設定', text: 'Horário, faróis, câmera, gráficos e som.' },
  { id: 'howto', label: 'COMO JOGAR', jp: '操作方法', text: 'Controles e as técnicas de drift: toque no freio e troca rápida Q → E.' },
  { id: 'credits', label: 'CRÉDITOS', jp: '協力', text: 'Modelos, cenários, fontes e licenças.' },
] as const;

const STEPS: { screen: MenuScreen; label: string }[] = [
  { screen: 'mode', label: 'MODE' }, { screen: 'track', label: 'CIRCUIT' }, { screen: 'course', label: 'COURSE' }, { screen: 'maker', label: 'MAKER' },
  { screen: 'car', label: 'CAR' }, { screen: 'setup', label: 'SETUP' },
];

/** Heading per screen: Latin title, Japanese subtitle and the kanji on the red seal. */
const HEADINGS: Record<MenuScreen, { title: string; jp: string; seal: string }> = {
  title: { title: '', jp: '', seal: '' },
  license: { title: 'DRIVER LICENSE', jp: '免許証登録', seal: '証' },
  mode: { title: 'MODE SELECT', jp: 'モード選択', seal: '選' },
  track: { title: 'CIRCUIT SELECT', jp: '舞台選択', seal: '道' },
  course: { title: 'COURSE SELECT', jp: '難易度選択', seal: '難' },
  maker: { title: 'MAKER SELECT', jp: 'メーカー選択', seal: '社' },
  car: { title: 'CAR SELECT', jp: '車両選択', seal: '車' },
  setup: { title: 'MACHINE SETUP', jp: 'マシン設定', seal: '整' },
  options: { title: 'OPTIONS', jp: '各種設定', seal: '設' },
};

/** Licence class from the best score (five-stage runs). */
export function licenseClass(best: number): 'C' | 'B' | 'A' | 'S' {
  return best >= 100000 ? 'S' : best >= 60000 ? 'A' : best >= 25000 ? 'B' : 'C';
}

/** Car ratings on a 1.0 … 10.0 scale (shown with one decimal and as a bar). */
const rate = (value: number) => Math.round(Math.max(1, Math.min(10, value)) * 10) / 10;
export function carStats(car: CarConfig): { label: string; jp: string; value: number }[] {
  return [
    { label: 'VELOCIDADE', jp: '最高速', value: rate((car.maxSpeed - 290) / 6.5) },
    { label: 'ACELERAÇÃO', jp: '加速', value: rate((car.acceleration - 36) / 1.8) },
    { label: 'CONTROLE', jp: '旋回', value: rate((car.handling - 0.8) / 0.03) },
    { label: 'DRIFT', jp: 'ドリフト', value: rate((car.driftControl - 0.75) / 0.035) },
  ];
}
/** Overall rating (the big number in the spec column): the mean of the four, out of 100. */
export const carRating = (car: CarConfig) => Math.round(carStats(car).reduce((sum, stat) => sum + stat.value, 0) / 4 * 10);
const decimal = (value: number) => value.toFixed(1).replace('.', ',');

/**
 * Manufacturers: logo files (Wikimedia Commons, trademarks of their owners; see docs/credits.md) or none, in which
 * case the plate shows the name set in type. Plate and ink colours are the house colours.
 */
const MAKER_INFO: Record<string, { country: string; jp: string; logo: string[]; text: string }> = {
  Ferrari: { country: 'MARANELLO · ITALIA', jp: 'フェラーリ', logo: ['ferrari-wordmark.svg'], text: 'V8 e V12 de Maranello: da 166 MM Barchetta de 1948 e dos clássicos Dino (cupê e spider GTS), 288 GTO, Testarossa e 512 TR ao 12Cilindri. Traseiras vivas, ótimas para drift.' },
  Lamborghini: { country: "SANT'AGATA · ITALIA", jp: 'ランボルギーニ', logo: ['lamborghini-wordmark.svg'], text: 'V10 e V12 de Sant’Agata, dos Countach 5000 QV e 25th e do Diablo SV ao Revuelto: muito rápidos e pesados. Antecipe as curvas.' },
  McLaren: { country: 'WOKING · UNITED KINGDOM', jp: 'マクラーレン', logo: ['mclaren-speedmark.svg', 'mclaren-wordmark.svg'], text: 'Leves e precisos: a lenda F1 LM, a 570S e a Elva sem para-brisa.' },
  Toyota: { country: 'TOYOTA CITY · JAPAN', jp: 'トヨタ', logo: [], text: 'O hachi-roku de tração traseira, rei das descidas de serra, e o Supra de seis cilindros.' },
  Mazda: { country: 'HIROSHIMA · JAPAN', jp: 'マツダ', logo: [], text: 'Os RX-7 de motor rotativo: o FC turbo dos anos 80 e o FD biturbo dos 90. Leves, equilibrados e feitos para a serra.' },
  Nissan: { country: 'YOKOHAMA · JAPAN', jp: '日産', logo: [], text: 'Do Fairlady Z de 1970 aos Skyline GT-R R32 e R34, Silvia S13 e S14, 180SX, Sileighty e 300ZX biturbo: a escola japonesa do drift.' },
  Honda: { country: 'TOKYO · JAPAN', jp: 'ホンダ', logo: [], text: 'O NSX de 1990: motor central V6 VTEC e chassi de alumínio. Preciso, de giro alto, pede técnica para sair de lado.' },
  Porsche: { country: 'STUTTGART · DEUTSCHLAND', jp: 'ポルシェ', logo: [], text: 'O 911 Carrera RS numa pintura de corrida própria e o 911 Turbo (930) de 1975: motor traseiro, um pêndulo nas curvas.' },
  'Miami Cab': { country: 'MIAMI · FLORIDA', jp: 'タクシー', logo: [], text: 'O táxi amarelo da madrugada: sedã V8 americano, longo e macio, feito para sair de lado com passageiro e tudo.' },
  Police: { country: 'PATRULHA · USA', jp: 'パトカー', logo: [], text: 'Sete viaturas, das patrulhas V8 dos anos 70 e 80 aos interceptores dos anos 90 e 2010: pesadas, macias e feitas para drifts longos. Pinturas genéricas, sem órgão real.' },
};

const absoluteAsset = (path: string) => new URL(path, document.baseURI).href;

/**
 * The maker plate: logos used as CSS masks, so CSS sets their colour. URLs are made absolute here: a relative url()
 * inside a custom property would resolve against the stylesheet's folder.
 */
function brandMark(brand: string): string {
  const logos = MAKER_INFO[brand]?.logo ?? [];
  if (!logos.length) return `<b class="ar-logo-type">${escape(brand.toUpperCase())}</b>`;
  return logos.map((file, index) => `<i class="ar-logo-mark${index ? ' sub' : ''}" style="--logo:url('${absoluteAsset(`assets/logos/${file}`)}')"></i>`).join('');
}

const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const pad = (value: number, size = 6) => String(Math.max(0, Math.round(value))).padStart(size, '0');
const km = (metres: number) => (metres / 1000).toFixed(1).replace('.', ',');

export function createArcadeMenu(root: HTMLElement, host: ArcadeMenuHost): ArcadeMenu {
  root.classList.add('ar-root');
  // Clicks must not focus menu buttons: a focused button would also fire on Enter/Space (double confirm).
  root.addEventListener('mousedown', event => event.preventDefault());
  let screen: MenuScreen = 'title';
  let cursor = 0;
  let row = 0;
  let timer = 0;
  let ready = false;
  let progress = 0;
  let failed = false;
  let name = (localStorage.getItem(DRIVER_NAME_KEY) ?? '').slice(0, NAME_LENGTH);
  let typedAt = 0;
  let courseIndex = 2;
  let trackIndex = 0;
  let makerIndex = 0;
  /** Course card lane diagrams: scroll phase (s) and seeded cars per course (about count / 3). */
  let laneTime = 0;
  let laneCars: { lane: number; y: number; rate: number; oncoming: boolean }[][] = [];
  let previewed: string | null = null;
  let built: MenuScreen | null = null;
  let wheelAt = 0;
  let sceneTime = 0;
  let keysShown = '';
  let keysStyle: PadStyle = 'keyboard';
  /** Coins in the cabinet (one goes in at PRESS START). */
  let credits = 0;
  const MAKERS = [...new Set(CARS.map(car => car.brand))];
  const currentCar = () => CARS.find(car => car.id === host.getCar()) ?? CARS[0];
  let maker: string = currentCar().brand;
  const carList = () => CARS.filter(car => car.brand === maker);
  /** Every car, grouped by maker in tab order: the car select carousel. */
  const GARAGE = MAKERS.flatMap(brand => CARS.filter(car => car.brand === brand));
  const garageIndex = () => Math.max(0, GARAGE.findIndex(car => car.id === host.getCar()));

  /** Key hints for the footer, in the glyphs of the device in use. */
  function keysHtml(): string {
    const style = host.padStyle();
    const glyph = GLYPHS[style];
    const key = (text: string, role = '') => `<kbd class="ar-k" data-pad="${style}"${role ? ` data-g="${role}"` : ''}>${text}</kbd>`;
    const hint = (keys: string, label: string) => `<span class="ar-hint-key">${keys}<em>${label}</em></span>`;
    const items = screen === 'car'
      ? [hint(key(glyph.lr), 'CARRO'), hint(key(glyph.ud), 'COR'), hint(key(glyph.tabs[0]) + key(glyph.tabs[1]), 'MONTADORA')]
      : [hint(key(glyph.dirs), 'ESCOLHER')];
    items.push(hint(key(glyph.confirm, 'confirm'), 'CONFIRMAR'), hint(key(glyph.back, 'back'), 'VOLTAR'));
    return items.join('');
  }
  function updateKeys(): void {
    const node = q('[data-r="keys"]');
    if (!node) return;
    const html = keysHtml();
    if (html !== keysShown || node.innerHTML === '') { keysShown = html; node.innerHTML = html; }
  }

  const frame = (body: string, extraClass = '') => {
    const heading = HEADINGS[screen];
    const step = STEPS.findIndex(item => item.screen === screen);
    const steps = step < 0 ? '' : `<ol class="ar-steps">${STEPS.map((item, index) => `<li class="${index < step ? 'done' : index === step ? 'now' : ''}">${item.label}</li>`).join('')}</ol>`;
    const timed = screen === 'car' || screen === 'setup';
    return `
      <div class="ar-bg" aria-hidden="true"><i class="ar-halftone"></i><i class="ar-band"></i><i class="ar-lines"></i></div>
      <header class="ar-head">
        <div class="ar-heading"><i class="ar-seal" aria-hidden="true">${heading.seal}</i><div><span class="ar-jp">${heading.jp}</span><h2 data-text="${heading.title}">${heading.title}</h2></div></div>
        ${steps}
        ${timed ? `<div class="ar-timer" data-r="timer"><small>SELECT TIME</small><b data-r="time">${Math.ceil(timer)}</b></div>` : ''}
      </header>
      <section class="ar-body ${extraClass}">${body}</section>
      <footer class="ar-foot">
        <span class="ar-credit">CREDIT ${pad(credits, 2)}</span>
        <span class="ar-driver">${escape(name || 'GUEST')} · CLASS ${licenseClass(host.bestScore())}</span>
        <span class="ar-keys" data-r="keys">${keysHtml()}</span>
      </footer>`;
  };

  // ---------- title ----------
  function buildTitle(): string {
    const status = failed ? 'FALHA NO CARREGAMENTO' : ready ? 'PRESS START BUTTON' : `LOADING · ${Math.round(progress)}%`;
    return `
      <canvas class="ar-scene" data-r="scene" aria-hidden="true"></canvas>
      <div class="ar-scene-shade" aria-hidden="true"></div>
      <div class="ar-hiscore">HI-SCORE <b>${pad(host.bestScore())}</b></div>
      <div class="ar-title">
        <div class="ar-brand" role="img" aria-label="${GAME_TITLE}">
          <i class="ar-brand-seal" aria-hidden="true">深夜</i>
          <div class="ar-brand-words" aria-hidden="true">
            <span class="ar-brand-kana">ミッドナイト・マイアミ</span>
            <b class="ar-brand-midnight" data-text="MIDNIGHT">MIDNIGHT</b>
            <b class="ar-brand-miami" data-text="MIAMI">MIAMI</b>
            <span class="ar-brand-banner"><i>DRIFT</i><em>ドリフト</em></span>
          </div>
        </div>
        <button class="ar-press${ready ? '' : ' wait'}" data-r="press" data-confirm="1">${status}</button>
      </div>
      <div class="ar-coin">INSERT A COIN</div>
      <p class="ar-legal">${LEGAL}<br>© ${new Date().getFullYear()} ${GAME_TITLE} · ORIGINAL ARCADE</p>`;
  }


  /**
   * Title backdrop while the 3D scene loads: an elevated highway running into the sunset over a city skyline,
   * street lights sweeping past and light trails, no cars (drawn here, every frame).
   */
  function drawScene(dt: number): void {
    const canvas = q<HTMLCanvasElement>('[data-r="scene"]');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const w = Math.round(canvas.clientWidth * Math.min(1, window.devicePixelRatio || 1));
    const h = Math.round(canvas.clientHeight * Math.min(1, window.devicePixelRatio || 1));
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    sceneTime += dt;
    const t = sceneTime;
    const horizon = h * 0.46, vx = w * 0.56;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#1c0730'); sky.addColorStop(0.45, '#7a1d55'); sky.addColorStop(0.8, '#ef6a2c'); sky.addColorStop(1, '#ffc066');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon + 1);
    // Sun with synthwave cut lines.
    const sunR = h * 0.2, sunX = vx + w * 0.06, sunY = horizon - h * 0.03;
    const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sun.addColorStop(0, '#fff3a8'); sun.addColorStop(0.55, '#ffa13a'); sun.addColorStop(1, '#ff4d6d');
    ctx.save();
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = sun; ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { const y = sunY + sunR * (0.05 + i * 0.14); ctx.fillRect(sunX - sunR, y, sunR * 2, 2 + i * 1.6); }
    ctx.restore();
    // Skyline.
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = '#2a0f35';
    for (let x = -10; x < w; ) {
      const bw = 14 + rand() * 46, bh = h * (0.03 + rand() ** 2 * 0.17);
      ctx.fillRect(x, horizon - bh, bw, bh + 1);
      x += bw + rand() * 6;
    }
    ctx.fillStyle = 'rgba(255, 190, 110, .75)';
    for (let i = 0; i < 160; i++) ctx.fillRect(rand() * w, horizon - rand() * h * 0.15, 2, 2);
    // Ground and road in perspective.
    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, '#3a1530'); ground.addColorStop(1, '#0c0410');
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, w, h - horizon);
    const roadAt = (z: number) => { const s = 1 / z; return { y: horizon + (h - horizon) * s * 0.9, half: w * 0.62 * s }; };
    ctx.fillStyle = '#24121f';
    ctx.beginPath(); ctx.moveTo(vx - 2, horizon); ctx.lineTo(vx + 2, horizon); ctx.lineTo(vx + w * 0.62 / 0.9 * 1.1, h); ctx.lineTo(vx - w * 0.62 / 0.9 * 1.1, h); ctx.fill();
    const scroll = (t * 2.6) % 1;
    for (let i = 0; i < 26; i++) {
      const z = 0.9 + (i - scroll) * 0.9;
      if (z < 0.95) continue;
      const a = roadAt(z), b = roadAt(z + 0.38);
      for (const lane of [-0.5, 0, 0.5]) {
        ctx.strokeStyle = lane === 0 ? 'rgba(255, 210, 90, .8)' : 'rgba(255, 230, 210, .55)';
        ctx.lineWidth = Math.max(1, 5 / z);
        ctx.beginPath(); ctx.moveTo(vx + a.half * lane, a.y); ctx.lineTo(vx + b.half * lane, b.y); ctx.stroke();
      }
      // Street lights on both sides, glowing.
      if (i % 3 === 0) for (const side of [-1, 1]) {
        const x = vx + a.half * 1.15 * side, top = a.y - h * 0.55 / z;
        ctx.strokeStyle = 'rgba(40, 14, 40, .9)'; ctx.lineWidth = Math.max(1, 4 / z);
        ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x, top); ctx.lineTo(x - side * a.half * 0.12, top); ctx.stroke();
        const glow = ctx.createRadialGradient(x - side * a.half * 0.12, top, 0, x - side * a.half * 0.12, top, 40 / z);
        glow.addColorStop(0, 'rgba(255, 220, 150, .95)'); glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
        ctx.fillStyle = glow; ctx.fillRect(x - side * a.half * 0.12 - 40 / z, top - 40 / z, 80 / z, 80 / z);
      }
    }
    // Light trails along the lanes.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const lane = -0.75 + (i % 4) * 0.5, phase = (t * (0.35 + (i % 3) * 0.12) + i * 0.37) % 1;
      const z0 = 1 + phase * 9, a = roadAt(z0), b = roadAt(z0 + 2.4);
      const trail = ctx.createLinearGradient(vx + a.half * lane, a.y, vx + b.half * lane, b.y);
      trail.addColorStop(0, i % 2 ? 'rgba(255, 60, 60, .7)' : 'rgba(255, 190, 90, .6)'); trail.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.strokeStyle = trail; ctx.lineWidth = Math.max(1.5, 7 / z0);
      ctx.beginPath(); ctx.moveTo(vx + a.half * lane, a.y); ctx.lineTo(vx + b.half * lane, b.y); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Dusk grade, speed lines and vignette.
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255, 120, 40, .45)'; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const y = (i * 97.3 + t * 900 * (0.6 + (i % 5) * 0.2)) % h, len = 80 + (i % 7) * 40;
      const x = (i * 211.7 + t * 1500) % (w + len) - len;
      ctx.fillStyle = 'rgba(255, 220, 180, .07)'; ctx.fillRect(x, y, len, 1.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.95);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(8,0,12,.75)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  }


  // ---------- licence, mode ----------
  function buildLicense(): string {
    const keys = GRID.map((key, index) => `<button class="ar-key${key.length > 1 ? ' wide' : ''}" data-i="${index}">${key === ' ' ? '␣' : key}</button>`).join('');
    return frame(`
      <div class="ar-card" data-r="card">
        <div class="ar-card-top"><span>${GAME_TITLE} · DRIVER LICENSE</span><span>免許証</span></div>
        <div class="ar-card-main">
          <div class="ar-card-photo" aria-hidden="true"><svg viewBox="0 0 64 40"><path d="M6 30h52l-4-9-12-3-8-7H22l-8 7-6 3z" fill="currentColor"/><circle cx="18" cy="31" r="5"/><circle cx="46" cy="31" r="5"/></svg></div>
          <div class="ar-card-fields">
            <small>NAME</small><strong class="ar-name" data-r="name"></strong>
            <small>HI-SCORE</small><b>${pad(host.bestScore())}</b>
          </div>
          <div class="ar-card-class"><small>CLASS</small><b>${licenseClass(host.bestScore())}</b></div>
        </div>
        <div class="ar-card-foot"><span>C → B → A → S</span><span>25.000 · 60.000 · 100.000 PTS</span></div>
      </div>
      <div class="ar-grid">${keys}</div>
      <p class="ar-hint">Digite no teclado ou escolha as letras. <b>END</b> confirma · <b>BACKSPACE</b> apaga · <b>ESC</b> volta.</p>`, 'ar-license');
  }

  function buildMode(): string {
    const items = MODES.map((item, index) => `<li class="ar-mode" data-i="${index}" data-confirm="1"><span><strong>${item.label}</strong><small>${item.jp}</small></span></li>`).join('');
    return frame(`<ul class="ar-modes">${items}</ul><aside class="ar-info"><strong data-r="infoTitle"></strong><p data-r="infoText"></p></aside>`, 'ar-mode-body');
  }

  // ---------- circuit ----------
  function circuitFacts(circuit: CircuitConfig): { drop: number; lanes: number } {
    const track = circuit.track();
    let top = -Infinity, bottom = Infinity;
    for (let d = 0; d <= circuit.profile.length; d += 50) { const y = track.elevation(d); top = Math.max(top, y); bottom = Math.min(bottom, y); }
    return { drop: Math.round(top - bottom), lanes: circuit.lanes.length };
  }

  function buildTrack(): string {
    const cards = CIRCUITS.map((circuit, index) => {
      const facts = circuitFacts(circuit);
      return `<li class="ar-track" data-i="${index}" data-confirm="1" style="--accent:${circuit.accent}">
        <div class="ar-track-top"><span>${escape(circuit.tag)}</span></div>
        <canvas width="320" height="150" data-track="${index}"></canvas>
        <strong>${escape(circuit.name)}</strong><small>${escape(circuit.jp)}</small>
        <dl class="ar-course-stats">
          <div><dt>DISTÂNCIA</dt><dd>${km(circuit.profile.length)} KM · ${circuit.stages.length} TRECHOS</dd></div>
          <div><dt>PISTA</dt><dd>${facts.lanes} FAIXAS · ${(circuit.profile.roadHalfWidth * 2).toFixed(0)} M</dd></div>
          <div><dt>DESNÍVEL</dt><dd>${facts.drop} M${circuit.profile.gradeShare ? ' · DESCIDA' : ''}</dd></div>
          <div><dt>${circuit.trafficScale === 0 ? 'TRÂNSITO' : 'HORÁRIO'}</dt><dd>${circuit.trafficScale === 0 ? 'ZERO · SÓ DRIFT' : 'NOITE ☾'}</dd></div>
        </dl>
        <div class="ar-course-meta"><span>${escape(circuit.place)}</span></div>
      </li>`;
    }).join('');
    return frame(`<ul class="ar-tracks">${cards}</ul>
      <div class="ar-course-foot"><p class="ar-course-text" data-r="trackText"></p><ol class="ar-stage-list" data-r="trackStages"></ol></div>`, 'ar-track-body');
  }

  /** Circuit card map: the centreline seen from above, stage boundaries, start and finish, and the elevation strip. */
  function drawTracks(): void {
    for (const canvas of qa('canvas[data-track]') as unknown as HTMLCanvasElement[]) {
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const circuit = CIRCUITS[Number(canvas.dataset.track)];
      const track = circuit.track();
      const sample = createFlatSample();
      const points: { x: number; z: number; y: number; d: number }[] = [];
      for (let d = 0; d <= circuit.profile.length; d += 25) { track.sampleInto(d, sample); points.push({ x: sample.x, z: sample.z, y: sample.y, d }); }
      const w = canvas.width, h = canvas.height, m = 12, profileH = 30;
      const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
      const minZ = Math.min(...points.map(p => p.z)), maxZ = Math.max(...points.map(p => p.z));
      // Lay the map along its longer side (the canvas is wide), start on the left.
      const turn = maxZ - minZ > (maxX - minX) * 1.2;
      const spanU = turn ? maxZ - minZ : maxX - minX, spanV = turn ? maxX - minX : maxZ - minZ;
      const scale = Math.min((w - m * 2) / Math.max(1, spanU), (h - profileH - m * 2) / Math.max(1, spanV));
      const ou = (w - spanU * scale) / 2, ov = (h - profileH - spanV * scale) / 2;
      const px = (p: { x: number; z: number }) => turn
        ? [ou + (p.z - minZ) * scale, ov + (p.x - minX) * scale] as const
        : [w - (ou + (p.x - minX) * scale), h - profileH - (ov + (p.z - minZ) * scale)] as const;
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = ctx.lineJoin = 'round';
      const stroke = (from: number, to: number, width: number, color: string) => {
        ctx.beginPath();
        points.filter(p => p.d >= from && p.d <= to).forEach((p, index) => { const [x, y] = px(p); if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
      };
      stroke(0, circuit.profile.length, 8, 'rgba(7,2,26,.9)');
      circuit.stages.forEach((stage, index) => stroke(stage.start, stage.end, 3.5, index % 2 ? circuit.accent : '#ffffff'));
      const [sx, sy] = px(points[0]);
      const [fx, fy] = px(points[points.length - 1]);
      ctx.fillStyle = '#29e7ff'; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff2d95'; ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
      // Elevation profile along the bottom.
      const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
      ctx.beginPath();
      points.forEach((p, index) => {
        const x = m + (p.d / circuit.profile.length) * (w - m * 2);
        const y = h - 4 - ((p.y - minY) / Math.max(20, maxY - minY)) * (profileH - 8);
        if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      });
      ctx.lineTo(w - m, h - 2); ctx.lineTo(m, h - 2); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
      ctx.strokeStyle = circuit.accent; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  // ---------- course ----------
  function buildLaneCars(): void {
    laneCars = COURSES.map((course, courseNumber) => {
      const cars: { lane: number; y: number; rate: number; oncoming: boolean }[] = [];
      const scaled = Math.round(course.traffic.count * CIRCUIT.trafficScale);
      const shown = scaled === 0 ? 0 : Math.max(3, Math.round(scaled / 3));
      const oncomingLanes = oncomingLanesOf(course.traffic);
      let seed = 977 + courseNumber * 131;
      const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < shown; i++) {
        const oncoming = oncomingLanes.length > 0 && ((i + 1) * 0.618034) % 1 < course.traffic.oncomingShare;
        const lanes = oncoming ? oncomingLanes : LANES.map((_, index) => index).filter(lane => !oncomingLanes.includes(lane));
        cars.push({ lane: lanes[Math.floor(next() * lanes.length)], y: next(), rate: oncoming ? 0.55 + next() * 0.25 : 0.12 + next() * 0.12, oncoming });
      }
      return cars;
    });
  }

  function buildCourse(): string {
    buildLaneCars();
    const maxCount = Math.max(...COURSES.map(course => course.traffic.count));
    const cards = COURSES.map((course, index) => {
      const empty = Math.round(course.traffic.count * CIRCUIT.trafficScale) === 0;
      const density = empty ? 0 : Math.max(1, Math.round(course.traffic.count / maxCount * 6));
      const twoWay = !empty && course.traffic.oncomingLanes.length > 0;
      const level = course.level === 0 ? '<span class="ar-level ar-free">LIVRE</span>'
        : `<span class="ar-level" title="Dificuldade ${course.level}/${COURSE_LEVELS}">${'★'.repeat(course.level)}<i>${'★'.repeat(COURSE_LEVELS - course.level)}</i></span>`;
      const time = { start: Math.round(course.time.start * CIRCUIT.timeScale.start), bonus: Math.round(course.time.bonus * CIRCUIT.timeScale.bonus) };
      return `<li class="ar-course" data-i="${index}" data-level="${course.level}" data-confirm="1">
        <div class="ar-course-top"><b>${course.level === 0 ? 'F' : String.fromCharCode(64 + course.level)}</b><span>${course.tag}</span></div>
        <canvas width="240" height="104" data-lanes="${index}"></canvas>
        <strong>${course.name}</strong><small>${course.jp}</small>
        <dl class="ar-course-stats">
          <div><dt>TRÂNSITO</dt><dd><span class="ar-meter" aria-hidden="true">${'<i class="on"></i>'.repeat(density)}${'<i></i>'.repeat(6 - density)}</span>${empty ? 'ZERO' : course.densityLabel}</dd></div>
          <div><dt>SENTIDO</dt><dd class="${twoWay ? 'ar-two-way' : ''}"><span class="ar-flow" aria-hidden="true">${empty ? '·' : twoWay ? '⇅' : '⇈'}</span>${empty ? 'SÓ DRIFT' : course.flowLabel}</dd></div>
          <div><dt>TEMPO</dt><dd>${time.start}s · +${time.bonus}s</dd></div>
        </dl>
        <div class="ar-course-meta"><span>${km(TOTAL_DISTANCE)} KM · ${STAGES.length} TRECHOS</span>${level}</div>
      </li>`;
    }).join('');
    const stages = STAGES.map(stage => `<li><b aria-hidden="true">◆</b>${escape(stage.name.toUpperCase())}</li>`).join('');
    return frame(`<ul class="ar-courses">${cards}</ul>
      <div class="ar-course-foot">
        <p class="ar-course-text" data-r="courseText"></p>
        <div class="ar-route"><span class="ar-route-cap">${escape(CIRCUIT.name)} · ${STAGES.length} TRECHOS · ${km(TOTAL_DISTANCE)} KM</span><canvas width="560" height="60" data-route="1"></canvas><ol>${stages}</ol></div>
      </div>`, 'ar-course-body');
  }

  // ---------- maker ----------
  function buildMaker(): string {
    const cards = MAKERS.map((brand, index) => {
      const info = MAKER_INFO[brand] ?? { country: '', jp: '', logo: [], text: '' };
      const cars = CARS.filter(car => car.brand === brand);
      return `<li class="ar-maker" data-i="${index}" data-confirm="1" data-brand="${brand.toLowerCase()}">
        <div class="ar-maker-plate">${brandMark(brand)}</div>
        <strong>${escape(brand.toUpperCase())}</strong><small>${escape(info.jp)}</small>
        <span class="ar-maker-country">${escape(info.country)}</span>
        <div class="ar-maker-cars" data-cars="${brand}">${cars.slice(0, 4).map(car => `<img alt="" draggable="false" data-thumb="${car.id}">`).join('')}</div>
      </li>`;
    }).join('');
    return frame(`<ul class="ar-makers">${cards}</ul><div class="ar-maker-foot"><p class="ar-course-text" data-r="makerText"></p></div>`, 'ar-maker-body');
  }

  // ---------- car ----------
  /**
   * Garage layout: maker tabs on top (LB / RB), the spec column on the left (name, badges, rated stats, figures,
   * paint), the car itself running down a straight in the 3D view, and a carousel of every car along the bottom.
   */
  function buildCar(): string {
    const tabs = MAKERS.map((brand, index) => `<button class="ar-tab" data-tab="${index}" data-brand="${brand.toLowerCase()}"><b>${escape(brand.toUpperCase())}</b></button>`).join('');
    const cards = GARAGE.map((car, index) => `<button class="ar-strip-card" data-car="${index}" data-brand="${car.brand.toLowerCase()}">
        <img alt="" draggable="false" data-thumb="${car.id}"><span><small>${escape(car.brand.toUpperCase())}</small><strong>${escape(car.name)}</strong><em>${escape(host.personality(car.id).year)}</em></span>
      </button>`).join('');
    return frame(`
      <nav class="ar-tabs" aria-label="Montadoras"><span class="ar-tab-key" data-r="tabPrev"></span>${tabs}<span class="ar-tab-key" data-r="tabNext"></span></nav>
      <aside class="ar-spec">
        <div class="ar-spec-top"><span class="ar-spec-plate" data-r="plate"></span><span class="ar-spec-country" data-r="country"></span></div>
        <h3 class="ar-spec-name" data-r="carName"></h3>
        <p class="ar-spec-line" data-r="carLine"></p>
        <ul class="ar-badges" data-r="badges"></ul>
        <div class="ar-spec-rating"><small>RATING<em>総合評価</em></small><b data-r="rating"></b></div>
        <div class="ar-stats" data-r="carSpecs"></div>
        <div class="ar-figs" data-r="figs"></div>
        <p class="ar-spec-text" data-r="carText"></p>
      </aside>
      <div class="ar-garage-paint"><div class="ar-paint" data-r="paint"></div></div>
      <div class="ar-strip">
        <button class="ar-strip-arrow" data-strip="-1" aria-label="Carro anterior">‹</button>
        <div class="ar-strip-view"><div class="ar-strip-track" data-r="strip">${cards}</div></div>
        <button class="ar-strip-arrow" data-strip="1" aria-label="Próximo carro">›</button>
      </div>`, 'ar-garage-body');
  }

  /** Pick a car of the carousel (index in GARAGE, wrapping). */
  function selectCar(index: number): void {
    const car = GARAGE[((index % GARAGE.length) + GARAGE.length) % GARAGE.length];
    if (car.id === host.getCar()) return;
    host.setCar(car.id);
    maker = car.brand;
    makerIndex = MAKERS.indexOf(car.brand);
    host.playUi('cursor');
    render();
  }

  /** LB / RB: the first car of the previous / next maker. */
  function tab(step: number): void {
    const next = MAKERS[(MAKERS.indexOf(currentCar().brand) + step + MAKERS.length) % MAKERS.length];
    selectCar(GARAGE.findIndex(car => car.brand === next));
  }

  function renderGarage(): void {
    const car = currentCar();
    const info = host.personality(car.id);
    const index = garageIndex();
    qa('.ar-tab').forEach(node => node.classList.toggle('selected', node.dataset.brand === car.brand.toLowerCase()));
    const glyph = GLYPHS[host.padStyle()];
    setHtml('tabPrev', `<kbd class="ar-k" data-pad="${host.padStyle()}">${glyph.tabs[0]}</kbd>`);
    setHtml('tabNext', `<kbd class="ar-k" data-pad="${host.padStyle()}">${glyph.tabs[1]}</kbd>`);
    // Carousel: the selected card centred, thumbnails filled in as the renders arrive.
    const strip = q('[data-r="strip"]');
    const cards = qa('.ar-strip-card');
    cards.forEach((card, i) => {
      card.classList.toggle('selected', i === index);
      card.classList.toggle('near', Math.abs(i - index) === 1);
    });
    const selected = cards[index];
    if (strip && selected) {
      const view = strip.parentElement!;
      strip.style.transform = `translateX(${(view.clientWidth / 2 - (selected.offsetLeft + selected.offsetWidth / 2)).toFixed(1)}px)`;
    }
    for (const image of qa('.ar-strip-card img[data-thumb]') as unknown as HTMLImageElement[]) {
      if (image.getAttribute('src')) continue;
      const source = host.thumbnail(image.dataset.thumb!);
      if (source) image.src = source;
    }
    const nameNode = q('[data-r="carName"]');
    if (nameNode && nameNode.dataset.car !== car.id) {
      nameNode.dataset.car = car.id;
      nameNode.textContent = car.name.toUpperCase();
      nameNode.classList.toggle('long', car.name.length > 11);
      nameNode.classList.remove('swap'); void nameNode.offsetWidth; nameNode.classList.add('swap');
      const makerInfo = MAKER_INFO[car.brand];
      setHtml('plate', brandMark(car.brand));
      q('[data-r="plate"]')?.setAttribute('data-brand', car.brand.toLowerCase());
      setText('country', makerInfo ? `${makerInfo.country} · ${makerInfo.jp}` : '');
      setText('carLine', info.line);
      setHtml('badges', [info.year, ...car.subtitle.split(' · '), `${car.gears} MARCHAS`].map(badge => `<li>${escape(badge)}</li>`).join(''));
      setText('rating', String(carRating(car)));
      setHtml('carSpecs', carStats(car).map(stat => `<div class="ar-stat"><span>${stat.label}<small>${stat.jp}</small></span><b>${decimal(stat.value)}</b><i><u style="--v:${stat.value / 10}"></u></i></div>`).join(''));
      setHtml('figs', `<span><b>${car.maxSpeed}</b>KM/H</span><span><b>${car.shiftRpm.toLocaleString('pt-BR')}</b>RPM</span><span><b>${car.length.toFixed(2).replace('.', ',')}</b>M</span>`);
      setText('carText', info.handling);
    }
    renderPaint(car);
    host.setView({ shot: 'showroom' });
  }

  /** Paint strip: factory colour plus the palette; ← / → cycle it, a click picks a swatch. */
  function renderPaint(car: CarConfig): void {
    const node = q('[data-r="paint"]');
    if (!node) return;
    const choices = paintChoices(car);
    const saved = host.getPaint(car.id);
    const index = Math.max(0, choices.findIndex(choice => (choice?.color ?? null) === saved));
    if (node.dataset.car !== car.id) {
      node.dataset.car = car.id;
      node.innerHTML = `<span class="ar-paint-cap">PINTURA <em>塗装</em></span><div class="ar-swatches">${choices.map((choice, i) =>
        `<button class="ar-swatch${choice ? '' : ' factory'}" data-paint="${i}" style="--paint:${choice?.color ?? car.color}" title="${choice ? escape(choice.name) : 'COR DE FÁBRICA'}"></button>`).join('')}</div><b class="ar-paint-name" data-r="paintName"></b>`;
      node.querySelectorAll<HTMLElement>('[data-paint]').forEach(button => button.addEventListener('click', () => setPaintIndex(car, Number(button.dataset.paint))));
      node.classList.toggle('fixed', !!car.fixedPaint);
    }
    node.querySelectorAll<HTMLElement>('[data-paint]').forEach(button => button.classList.toggle('selected', Number(button.dataset.paint) === index));
    const choice: Paint | null = choices[index] ?? null;
    setText('paintName', car.fixedPaint ? 'COR DE FÁBRICA · PINTURA ORIGINAL' : choice ? `${choice.name} · ${choice.jp}` : 'COR DE FÁBRICA');
  }

  function setPaintIndex(car: CarConfig, index: number): void {
    const choices = paintChoices(car);
    if (choices.length < 2) { host.playUi('error'); return; }
    const choice = choices[(index + choices.length) % choices.length];
    host.setPaint(car.id, choice?.color ?? null);
    host.playUi('change');
    render();
  }

  function cyclePaint(step: number): void {
    const car = currentCar();
    const choices = paintChoices(car);
    const saved = host.getPaint(car.id);
    const index = Math.max(0, choices.findIndex(choice => (choice?.color ?? null) === saved));
    setPaintIndex(car, index + step);
  }

  // ---------- setup (transmission and headlights), options ----------
  function buildSetup(): string {
    const car = currentCar();
    return frame(`
      <div class="ar-summary"><span>${escape(CIRCUIT.name)} · ${escape(COURSES[courseIndex].name)}</span><b>${escape(car.brand.toUpperCase())} ${escape(car.name.toUpperCase())}</b><em data-r="trans"></em></div>
      <ul class="ar-rows">
        <li class="ar-row" data-row="0"><span>TRANSMISSÃO <small>変速機</small></span><em><i>◀</i><b data-r="setup-trans"></b><i>▶</i></em></li>
        <li class="ar-row" data-row="1"><span>FARÓIS <small>前照灯</small></span><em><i>◀</i><b data-r="lights"></b><i>▶</i></em></li>
        <li class="ar-row ar-go" data-row="2" data-confirm="1"><span>START!</span><em>${escape(CIRCUIT.name)}</em></li>
      </ul>`, 'ar-setup-body');
  }

  type OptionRow = { label: string; jp: string; options: () => string[]; index: () => number; choose: (index: number) => void };
  const OPTION_ROWS: OptionRow[] = [
    { label: 'FARÓIS', jp: '前照灯', options: () => ['DESLIGADOS', 'LIGADOS'], index: () => host.headlights.get() ? 1 : 0, choose: index => host.headlights.set(index === 1) },
    { label: 'CÂMERA', jp: 'カメラ', options: () => host.camera.labels, index: () => host.camera.get(), choose: index => host.camera.set(index) },
    { label: 'GRÁFICOS', jp: '画質', options: () => ['LEVE', 'ALTA'], index: () => host.quality.get() === 'high' ? 1 : 0, choose: index => host.quality.set(index === 1 ? 'high' : 'low') },
    { label: 'SOM', jp: '音響', options: () => ['DESLIGADO', 'LIGADO'], index: () => host.sound.get() ? 1 : 0, choose: index => host.sound.set(index === 1) },
    { label: 'RÁDIO COAST FM', jp: 'BGM', options: () => ['DESLIGADA', 'LIGADA'], index: () => host.music.get() ? 1 : 0, choose: index => host.music.set(index === 1) },
    { label: 'TELA CHEIA', jp: '全画面', options: () => ['NÃO', 'SIM'], index: () => host.fullscreen.get() ? 1 : 0, choose: index => { if ((index === 1) !== host.fullscreen.get()) host.fullscreen.toggle(); } },
  ];
  function buildOptions(): string {
    const rows = OPTION_ROWS.map((option, index) => `<li class="ar-row" data-row="${index}"><span>${option.label} <small>${option.jp}</small></span><em><i>◀</i><b data-opt="${index}"></b><i>▶</i></em></li>`).join('');
    return frame(`<ul class="ar-rows ar-options">${rows}<li class="ar-row ar-back" data-row="${OPTION_ROWS.length}" data-confirm="1"><span>VOLTAR</span><em>戻る</em></li></ul>`, 'ar-options-body');
  }

  const BUILDERS: Record<MenuScreen, () => string> = { title: buildTitle, license: buildLicense, mode: buildMode, track: buildTrack, course: buildCourse, maker: buildMaker, car: buildCar, setup: buildSetup, options: buildOptions };

  const q = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector);
  const qa = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  const setText = (key: string, value: string) => { const node = q(`[data-r="${key}"]`); if (node && node.textContent !== value) node.textContent = value; };
  const setHtml = (key: string, value: string) => { const node = q(`[data-r="${key}"]`); if (node && node.innerHTML !== value) node.innerHTML = value; };

  /** Whole-route strip under the cards: the stages in alternating tones, checkpoints, start and goal. */
  function drawRoute(): void {
    const canvas = q<HTMLCanvasElement>('canvas[data-route]');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const points: { x: number; z: number; d: number }[] = [];
    for (let d = 0; d <= TOTAL_DISTANCE; d += 50) { const p = getRoadSample(d).position; points.push({ x: p.x, z: p.z, d }); }
    const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
    const minZ = Math.min(...points.map(p => p.z)), maxZ = Math.max(...points.map(p => p.z));
    const w = canvas.width, h = canvas.height, m = 12;
    // Draw along the longer extent, left → right.
    const alongZ = maxZ - minZ >= maxX - minX;
    const spanA = alongZ ? maxZ - minZ : maxX - minX, spanB = alongZ ? maxX - minX : maxZ - minZ;
    const scale = Math.min((w - m * 2) / Math.max(1, spanA), (h - m * 2) / Math.max(1, spanB));
    const px = (p: { x: number; z: number }) => alongZ
      ? [m + (p.z - minZ) * scale, h / 2 + (p.x - (minX + maxX) / 2) * scale] as const
      : [m + (maxX - p.x) * scale, h / 2 + (p.z - (minZ + maxZ) / 2) * scale] as const;
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = ctx.lineJoin = 'round';
    const stroke = (from: number, to: number, width: number, color: string) => {
      ctx.beginPath();
      points.filter(p => p.d >= from && p.d <= to).forEach((p, index) => { const [x, y] = px(p); if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
    };
    stroke(0, TOTAL_DISTANCE, 9, 'rgba(7,2,26,.85)');
    STAGES.forEach((stage, index) => stroke(stage.start, stage.end, 4, index % 2 ? '#29e7ff' : '#ffffff'));
    for (const stage of STAGES.slice(1)) {
      const [x, y] = px(getRoadSample(stage.start).position);
      ctx.fillStyle = '#ffe14d'; ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
    }
    const [sx, sy] = px(getRoadSample(0).position);
    const [fx, fy] = px(getRoadSample(TOTAL_DISTANCE).position);
    ctx.fillStyle = '#29e7ff'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2d95'; ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill();
  }

  /**
   * Course card lane diagram: the lanes seen from above, the player (yellow) in a right lane, traffic going our
   * way (cyan, slowly falling back) and oncoming traffic (pink, rushing down the left lanes).
   */
  function drawLanes(): void {
    const laneCount = LANES.length;
    for (const canvas of qa('canvas[data-lanes]') as unknown as HTMLCanvasElement[]) {
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const index = Number(canvas.dataset.lanes);
      const course = COURSES[index];
      const oncomingLanes = oncomingLanesOf(course.traffic);
      const twoWay = oncomingLanes.length > 0;
      const w = canvas.width, h = canvas.height;
      const road = laneCount === 4 ? 136 : 92, left = (w - road) / 2, lane = road / laneCount;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(12,6,34,.92)';
      ctx.fillRect(left, 0, road, h);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(left - 3, 0, 3, h);
      ctx.fillRect(left + road, 0, 3, h);
      // Lane lines scroll with the player's speed; a two-way road (or a mountain pass) gets a solid double centre line.
      const scroll = (laneTime * 90) % 18;
      for (let i = 1; i < laneCount; i++) {
        const x = left + i * lane;
        if (i === laneCount / 2 && (twoWay || laneCount === 2)) {
          ctx.fillStyle = '#ffe14d';
          ctx.fillRect(x - 3, 0, 2, h);
          ctx.fillRect(x + 1, 0, 2, h);
          continue;
        }
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        for (let y = -18 + scroll; y < h; y += 18) ctx.fillRect(x - 1, y, 2, 9);
      }
      for (const car of laneCars[index] ?? []) {
        const travel = car.oncoming ? car.rate : -car.rate;
        const y = (((car.y + laneTime * travel) % 1) + 1) % 1 * (h + 30) - 15;
        const x = left + (car.lane + 0.5) * lane;
        ctx.fillStyle = car.oncoming ? LANE_COLORS.oncoming : LANE_COLORS.same;
        ctx.fillRect(x - 6, y - 10, 12, 20);
        ctx.fillStyle = 'rgba(7,2,26,.75)';
        ctx.fillRect(x - 4, car.oncoming ? y + 2 : y - 6, 8, 4);
      }
      for (let i = 0; i < laneCount; i++) {
        const oncoming = oncomingLanes.includes(i);
        const x = left + (i + 0.5) * lane;
        ctx.fillStyle = 'rgba(7,2,26,.8)';
        ctx.fillRect(x - 9, 2, 18, 16);
        ctx.fillStyle = oncoming ? LANE_COLORS.oncoming : LANE_COLORS.same;
        ctx.beginPath();
        if (oncoming) { ctx.moveTo(x - 6, 6); ctx.lineTo(x + 6, 6); ctx.lineTo(x, 15); }
        else { ctx.moveTo(x - 6, 15); ctx.lineTo(x + 6, 15); ctx.lineTo(x, 6); }
        ctx.fill();
      }
      const px = left + (laneCount - 1.5) * lane, py = h - 20;
      ctx.fillStyle = LANE_COLORS.player;
      ctx.beginPath(); ctx.moveTo(px, py - 12); ctx.lineTo(px + 8, py + 10); ctx.lineTo(px - 8, py + 10); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#07021a'; ctx.stroke();
    }
  }

  function build(): void {
    root.dataset.screen = screen;
    root.innerHTML = BUILDERS[screen]();
    built = screen;
    if (screen === 'course') { drawRoute(); drawLanes(); }
    if (screen === 'track') drawTracks();
    if (screen === 'car') {
      q('.ar-strip')?.addEventListener('wheel', event => {
        event.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 140) return;
        wheelAt = now;
        move(event.deltaY + event.deltaX > 0 ? 'right' : 'left');
      }, { passive: false });
      for (const card of qa('.ar-strip-card')) card.addEventListener('click', () => {
        const index = Number(card.dataset.car);
        if (index === garageIndex()) confirm(); else selectCar(index);
      });
      for (const button of qa('[data-strip]')) button.addEventListener('click', () => move(Number(button.dataset.strip) < 0 ? 'left' : 'right'));
      for (const node of qa('[data-tab]')) node.addEventListener('click', () => selectCar(GARAGE.findIndex(car => car.brand === MAKERS[Number(node.dataset.tab)])));
      // The strip centres the selected card once the layout exists.
      requestAnimationFrame(() => { if (screen === 'car') renderGarage(); });
    }
    for (const node of qa('[data-i], [data-row], [data-t]')) {
      node.addEventListener('mouseenter', () => hover(node));
      node.addEventListener('click', () => { hover(node); confirm(); });
    }
    q('[data-r="press"]')?.addEventListener('click', () => confirm());
  }

  function selectMaker(index: number): void {
    makerIndex = (index + MAKERS.length) % MAKERS.length;
    maker = MAKERS[makerIndex];
    // Show the maker's car on the turntable: the current one if it is theirs, else their first.
    if (currentCar().brand !== maker) host.setCar(carList()[0].id);
  }

  function hover(node: HTMLElement): void {
    if (node.dataset.row !== undefined) row = Number(node.dataset.row);
    else if (node.dataset.i !== undefined) {
      const index = Number(node.dataset.i);
      if (screen === 'course' && index !== courseIndex) { courseIndex = index; host.playUi('cursor'); }
      else if (screen === 'track' && index !== trackIndex) { trackIndex = index; host.playUi('cursor'); }
      else if (screen === 'maker' && index !== makerIndex) { selectMaker(index); host.playUi('cursor'); }
      cursor = index;
    }
    render();
  }

  function render(): void {
    if (built !== screen) build();
    if (screen === 'title') {
      const press = q('[data-r="press"]');
      if (press) {
        press.textContent = failed ? 'FALHA NO CARREGAMENTO' : ready ? 'PRESS START BUTTON' : `LOADING · ${Math.round(progress)}%`;
        press.classList.toggle('wait', !ready);
      }
    } else if (screen === 'license') {
      const shown = (name + '_'.repeat(NAME_LENGTH)).slice(0, NAME_LENGTH).split('').map((char, index) => `<i class="${index === name.length ? 'caret' : ''}">${char === ' ' ? '&nbsp;' : escape(char)}</i>`).join('');
      const node = q('[data-r="name"]');
      if (node && node.innerHTML !== shown) node.innerHTML = shown;
      qa('.ar-key').forEach((key, index) => key.classList.toggle('selected', index === cursor));
    } else if (screen === 'mode') {
      qa('.ar-mode').forEach((item, index) => item.classList.toggle('selected', index === cursor));
      const mode = MODES[cursor];
      setText('infoTitle', mode.label);
      setText('infoText', mode.text);
    } else if (screen === 'track') {
      qa('.ar-track').forEach((item, index) => item.classList.toggle('selected', index === trackIndex));
      const circuit = CIRCUITS[trackIndex];
      setText('trackText', circuit.text);
      const list = q('[data-r="trackStages"]');
      const stages = circuit.stages.map(stage => `<li><b aria-hidden="true">◆</b>${escape(stage.name.toUpperCase())}<small>${escape(stage.jp)}</small></li>`).join('');
      if (list && list.dataset.circuit !== circuit.id) { list.dataset.circuit = circuit.id; list.innerHTML = stages; }
    } else if (screen === 'course') {
      qa('.ar-course').forEach((item, index) => item.classList.toggle('selected', index === courseIndex));
      const course = COURSES[courseIndex];
      setText('courseText', CIRCUIT.trafficScale === 0 ? `Descida pura de drift: nenhum carro na pista em nenhum nível. ${course.level === 0 ? 'Treino livre, com o maior relógio.' : 'O nível muda só o relógio.'}` : course.text);
      const distance = Math.round((CIRCUIT.previewShare[courseIndex] ?? 0.1) * TOTAL_DISTANCE);
      host.setView({ shot: 'course', distance });
      if (previewed !== course.id) { previewed = course.id; host.previewCourse(course.id, distance); }
    } else if (screen === 'maker') {
      qa('.ar-maker').forEach((item, index) => item.classList.toggle('selected', index === makerIndex));
      setText('makerText', MAKER_INFO[maker]?.text ?? '');
      for (const image of qa('img[data-thumb]') as unknown as HTMLImageElement[]) {
        if (image.getAttribute('src')) continue;
        const source = host.thumbnail(image.dataset.thumb!);
        if (source) image.src = source;
      }
      host.setView({ shot: 'showroom' });
    } else if (screen === 'car') {
      renderGarage();
    } else if (screen === 'setup') {
      qa('.ar-row').forEach(item => item.classList.toggle('selected', Number(item.dataset.row) === row));
      setText('setup-trans', host.getTransmission() === 'auto' ? 'AT · AUTOMÁTICO' : 'MT · MANUAL');
      setText('lights', host.headlights.get() ? 'LIGADOS' : 'DESLIGADOS');
      setText('trans', host.getTransmission() === 'auto' ? 'AT · AUTOMÁTICO' : 'MT · MANUAL');
      host.setView({ shot: 'showroom' });
    } else if (screen === 'options') {
      qa('.ar-row').forEach(item => item.classList.toggle('selected', Number(item.dataset.row) === row));
      qa('[data-opt]').forEach(node => { const option = OPTION_ROWS[Number(node.dataset.opt)]; const value = option.options()[option.index()] ?? ''; if (node.textContent !== value) node.textContent = value; });
    }
    // Title: only the logo, over a slow glide down the empty night road. Licence, mode and options: two cars
    // battling sideways behind the panels. The circuit select shows the scenery.
    if (screen === 'title') host.setView({ shot: 'scenery' });
    else if (screen === 'license' || screen === 'mode' || screen === 'options') host.setView({ shot: 'battle' });
    else if (screen === 'track') host.setView({ shot: 'title' });
    updateKeys();
    const time = q('[data-r="time"]');
    if (time) time.textContent = String(Math.max(0, Math.ceil(timer)));
    q('[data-r="timer"]')?.classList.toggle('low', timer <= 5);
  }

  function goTo(next: MenuScreen): void {
    screen = next;
    built = null;
    cursor = 0;
    row = 0;
    if (next === 'car') { maker = currentCar().brand; makerIndex = MAKERS.indexOf(currentCar().brand); }
    if (next === 'maker') { makerIndex = Math.max(0, MAKERS.indexOf(currentCar().brand)); maker = MAKERS[makerIndex]; }
    if (next === 'license') cursor = GRID.indexOf('END');
    if (next === 'track') trackIndex = Math.max(0, CIRCUITS.findIndex(circuit => circuit.id === host.getCircuit()));
    if (next === 'course') { courseIndex = Math.max(0, COURSES.findIndex(course => course.id === host.getCourse())); previewed = null; }
    if (next === 'car' || next === 'setup') timer = SELECT_TIME[next];
    root.classList.remove('ar-wipe'); void root.offsetWidth; root.classList.add('ar-wipe');
    render();
  }

  function saveName(): void {
    name = name.trimEnd().slice(0, NAME_LENGTH);
    localStorage.setItem(DRIVER_NAME_KEY, name || 'GUEST');
    if (!name) name = 'GUEST';
  }

  function typeChar(char: string): void {
    if (char === 'DEL') { name = name.slice(0, -1); host.playUi('cancel'); }
    else if (char === 'END') { saveName(); host.playUi('confirm'); goTo('mode'); return; }
    else if (name.length < NAME_LENGTH) { name += char; host.playUi('cursor'); }
    else host.playUi('error');
    render();
  }

  function startRace(): void {
    host.playUi('start');
    host.start(COURSES[courseIndex].id);
  }

  function confirm(): void {
    switch (screen) {
      case 'title':
        if (!ready) { host.playUi('error'); return; }
        credits = 1;
        host.playUi('coin');
        goTo(localStorage.getItem(DRIVER_NAME_KEY) ? 'mode' : 'license');
        return;
      case 'license': typeChar(GRID[cursor]); return;
      case 'mode': {
        const mode = MODES[cursor].id;
        host.playUi('confirm');
        if (mode === 'arcade') goTo('track');
        else if (mode === 'license') goTo('license');
        else if (mode === 'options') goTo('options');
        else if (mode === 'howto') host.showControls();
        else host.showCredits();
        return;
      }
      case 'track':
        host.playUi('confirm');
        host.setCircuit(CIRCUITS[trackIndex].id);
        goTo('course');
        return;
      case 'course': host.playUi('confirm'); goTo('maker'); return;
      case 'maker': host.playUi('confirm'); goTo('car'); return;
      case 'car': host.playUi('confirm'); host.playRev(host.getCar()); goTo('setup'); return;
      case 'setup':
        if (row === 2) { startRace(); return; }
        host.playUi('confirm'); row += 1; render(); return;
      case 'options':
        if (row === OPTION_ROWS.length) { host.playUi('cancel'); goTo('mode'); return; }
        change(1); return;
    }
  }

  function back(): void {
    const previous: Partial<Record<MenuScreen, MenuScreen>> = { license: 'mode', mode: 'title', track: 'mode', course: 'track', maker: 'course', car: 'maker', setup: 'car', options: 'mode' };
    if (screen === 'license' && !localStorage.getItem(DRIVER_NAME_KEY)) { goTo('title'); host.playUi('cancel'); return; }
    const target = previous[screen];
    if (!target) return;
    host.playUi('cancel');
    goTo(target);
  }

  function change(direction: number): void {
    if (screen === 'setup') {
      if (row === 0) host.setTransmission(host.getTransmission() === 'auto' ? 'manual' : 'auto');
      else if (row === 1) host.headlights.set(!host.headlights.get());
      else return;
      host.playUi('change');
    } else if (screen === 'options' && row < OPTION_ROWS.length) {
      const option = OPTION_ROWS[row];
      const count = option.options().length;
      option.choose((option.index() + direction + count) % count);
      host.playUi('change');
    }
    render();
  }

  function move(edge: 'up' | 'down' | 'left' | 'right'): void {
    const vertical = edge === 'up' || edge === 'down';
    const step = edge === 'up' || edge === 'left' ? -1 : 1;
    if (screen === 'license') {
      const columns = GRID_COLUMNS;
      cursor = vertical ? (cursor + step * columns + GRID.length) % GRID.length : (cursor + step + GRID.length) % GRID.length;
    } else if (screen === 'mode') {
      if (!vertical) return;
      cursor = (cursor + step + MODES.length) % MODES.length;
    } else if (screen === 'track') {
      trackIndex = (trackIndex + step + CIRCUITS.length) % CIRCUITS.length;
    } else if (screen === 'course') {
      courseIndex = (courseIndex + step + COURSES.length) % COURSES.length;
    } else if (screen === 'maker') {
      selectMaker(makerIndex + step);
    } else if (screen === 'car') {
      // ← / → walk the carousel; ↑ / ↓ change the paint of the car on show.
      if (vertical) cyclePaint(step);
      else selectCar(garageIndex() + step);
      return;
    } else if (screen === 'setup' || screen === 'options') {
      const rows = screen === 'setup' ? 3 : OPTION_ROWS.length + 1;
      if (vertical) row = (row + step + rows) % rows;
      else { change(step); return; }
    } else return;
    host.playUi('cursor');
    render();
  }

  // Typing the name directly on the keyboard (letters would otherwise also move the cursor).
  window.addEventListener('keydown', event => {
    if (screen !== 'license' || root.classList.contains('hidden') || event.repeat) return;
    if (/^Key[A-Z]$/.test(event.code) || /^Digit[0-9]$/.test(event.code) || event.code === 'Minus' || event.code === 'Period' || event.code === 'Space') {
      const char = event.code === 'Minus' ? '-' : event.code === 'Period' ? '.' : event.code === 'Space' ? ' ' : event.code.slice(-1);
      typedAt = performance.now();
      cursor = GRID.indexOf(char);
      typeChar(char);
    } else if (event.code === 'Backspace') {
      typedAt = performance.now();
      if (name.length) typeChar('DEL');
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      // On a keyboard, Enter finishes the name (gamepad A still presses the highlighted key).
      typedAt = performance.now();
      typeChar('END');
    }
  });

  return {
    get screen() { return screen; },
    open(next = 'title') {
      root.classList.remove('hidden');
      goTo(next);
    },
    hide() { root.classList.add('hidden'); },
    handle(edge) {
      const typed = performance.now() - typedAt < 120;
      if (typed) return;
      if (edge === 'confirm' || edge === 'start') confirm();
      else if (edge === 'back') back();
      else if (edge === 'prevTab' || edge === 'nextTab') {
        const step = edge === 'prevTab' ? -1 : 1;
        if (screen === 'car') tab(step);
        else if (screen === 'maker') { selectMaker(makerIndex + step); host.playUi('cursor'); render(); }
      }
      else move(edge);
    },
    update(dt) {
      if (root.classList.contains('hidden')) return;
      // The 2D highway runs while the models load; then the 3D title battle takes over behind the logo.
      if (screen === 'title' && !ready) drawScene(Math.min(dt, 0.05));
      if (host.padStyle() !== keysStyle) { keysStyle = host.padStyle(); updateKeys(); if (screen === 'car') renderGarage(); }
      if (screen === 'course') { laneTime += dt; drawLanes(); }
      if (screen === 'car' || screen === 'setup') {
        const before = Math.ceil(timer);
        timer -= dt;
        if (Math.ceil(timer) !== before) {
          render();
          if (timer > 0 && timer <= 5) host.playUi('cursor');
        }
        if (timer <= 0) {
          timer = 0;
          if (screen === 'car') { host.playUi('confirm'); host.playRev(host.getCar()); goTo('setup'); }
          else startRace();
        }
      }
    },
    setLoading(value, isReady, isFailed = false) {
      progress = value;
      ready = isReady;
      failed = isFailed;
      root.classList.toggle('ar-ready', isReady);
      if (screen === 'title') render();
    },
    // Settings changed from the pause menu during a race must not touch the hidden menu (or the garage camera).
    refresh() { if (!root.classList.contains('hidden')) render(); },
  };
}
