import { EPISODES } from '../battle/story';
/**
 * Front-end menus laid out like the start menu of a modern Japanese touge/highway arcade cabinet. Since R309 every
 * screen but the title wears the look of the highway cabinets' select screens (src/styles/wangan.css: light silver
 * paper over captured race scenes, charcoal glass panels, chrome rings, red for what is chosen, yellow-orange chevrons ≪ ≫,
 * teal lines): a glossy title bar with the Japanese call ("…を選んでください") under a round TIME badge that confirms by
 * itself at zero; picture cards whose chosen one is bigger, in a red glow, with its label in yellow; the control pill
 * at the bottom and a plain "CREDIT 03" in the corner. The driver card (portrait, name, class badge) stays alone at
 * top left where a screen needs it (R316: no car card). The title screen keeps its blue look (R170). Confirm = stepped white
 * blink, ring burst and screen flash; charcoal shutter panels between screens. Every name, mark and graphic here is
 * original (manufacturer logos are their owners' trademarks, see docs/credits.md); the game logo is the project's
 * own artwork.
 *
 * Screens: title (PRESS ENTER TO INSERT A COIN: one coin, one credit since R352), driver licence with name entry, mode,
 * arcade game (TIME ATTACK, OUTRUN, POINT-TO-POINT: R204; a card per game, picked with the cabinet's steering wheel
 * and pedals, R303/R304/R307), rival (duels only), circuit (in-game prints of each circuit over its map, R310), course (difficulty),
 * manufacturer, its showroom (stats, paint and a strip of that maker's cars),
 * duel settings, transmission select, options, controls (R336: keyboard
 * or joystick, every action remapped by pressing the new key or button, SALVAR / PADRÃO / BACK; src/ui/controlsSetup.ts).
 *
 * Keyboard, gamepad and mouse share one model: `handle(edge)` moves the cursor; hover selects list rows in place,
 * a click on a carousel card brings it to the middle (or confirms it there). Each screen builds its DOM once;
 * cursor moves only toggle classes and carousel slots.
 */
import { QUALITIES, QUALITY_LABEL, type Quality } from '../render/quality';
import { DEFAULT_TIME_OF_DAY, TIMES_OF_DAY, TIME_OF_DAY_LABELS, type TimeOfDay } from '../render/atmosphere';
import { CARS, TAXIS, byPower, carForMode, carTitle, type CarConfig, type Transmission } from '../game';
import { METER_TYPES, METER_TYPE_LABELS, type MeterType } from './meters';
import { content } from '../content/catalog';
import { CIRCUIT, circuitGroup, circuitsForMode, circuitCourses, type CircuitConfig } from '../circuits';
import { drawCircuitMap, MAP_WIDTH, MAP_HEIGHT } from './circuitMap';
import { PAINT_VISIBLE, paintChoices, paintWindow, type Paint } from '../paints';
import { stripLayout } from './stripLayout';
import type { GarageView } from '../renderer';
import { MENU_PRINTS } from './menuPrints';
import type { MenuEdge, UiSound } from './pauseMenu';
import { groupLevel, groupVolumes, type SoundGroup, type Volumes } from '../audio/mixer';
import { GROUP_OPTIONS, OPTION_GROUPS, OPTION_TEXT, PAUSE_TEXT, menuIconHtml, type OptionKey } from './menuOptions';
import { coinRate, creditLabel, credits } from './credits';
import { PERF_CORNERS, PERF_LEVELS } from './perfOverlay';
import { faceBox, setFaceExpression } from '../battle/faces';
import { BOSS, rivalById, STYLE_LABEL, rivalAccent, rivalCar, rivalPaint, rivalSp, selectableRivals, type RivalProfile } from '../battle/rivals';
import { DIFFICULTIES, type Difficulty } from '../battle/rubberBand';
import { BATTLE_DISTANCES, DISTANCE_METERS, type BattleDistance } from '../battle/session';
import { WHEEL, createWheel, pedalHtml, stepWheel, steeringWheelHtml, wheelLeds } from './steeringWheel';
import { COIN_KEY, RESERVED_KEY, assignKeySlot, assignPadSlot, clearKeySlot, clearPadSlot, keyLabel, padButtonLabel, type Action, type Bindings, type ConnectedPad, type PadAction, type PadBindings } from '../input';
import {
  BUTTONS, DEVICE_TEXT, LEAVE_CHOICES, SETUP_DEVICES, actionName, cardsOf, chipLabels, cloneDraft, controlsBodyHtml, factoryDraft, firstFocus, fixedLabels,
  moveFocus, padGlyphStyle, padName, padStatus, sameDraft, type ControlDraft, type Focus, type SetupDevice,
} from './controlsSetup';

export type MenuScreen = 'title' | 'license' | 'story' | 'mode' | 'arcade' | 'track' | 'time' | 'course' | 'maker' | 'car' | 'rival' | 'duel-settings' | 'setup' | 'options' | 'controls';
/** What ARCADE plays (R204): the run against the clock, or a 1x1 duel by SP or to the line. */
export type GameType = 'challenge' | 'sp' | 'race' | 'heart' | 'laps';
export const isDuelGame = (type: GameType): boolean => type === 'sp' || type === 'race' || type === 'laps';

interface Setting<T> { get(): T; set(value: T): void }


/** R326/R332: a circle arc that turns while it grows and shrinks, like a video player's loading spinner. */
const CAR_LOADING = '<div class="cab-car-loading" data-r="carLoading" role="progressbar" aria-label="Loading car"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"></circle></svg></div>';

export interface ArcadeMenuHost {
  getCar(): string;
  setCar(id: string): void;
  getTransmission(): Transmission;
  setTransmission(value: Transmission): void;
  /** Saved paint of a car (null: factory colour). */
  getPaint(carId: string): string | null;
  setPaint(carId: string, color: string | null): void;
  /** Stylish rank shown in the race HUD (off by default, R194). */
  styleRank: Setting<boolean>;
  /** The car's own meter or the racing meter (R200). */
  meter: Setting<MeterType>;
  camera: Setting<number> & { labels: string[] };
  /** The drift camera (low, close and turning into the corner in a held drift), shared with the pause (R301). */
  cinematic: Setting<boolean>;
  /** Camera roll in corners and controller vibration (index into labels). */
  cameraRoll: Setting<number> & { labels: string[] };
  rumble: Setting<number> & { labels: string[] };
  /** Gamepad gear buttons (R179): index into labels (the bindable buttons) for each gear. */
  padGear: { labels: string[]; get(action: 'shiftUp' | 'shiftDown'): number; set(action: 'shiftUp' | 'shiftDown', index: number): void };
  quality: Setting<Quality>;
  sound: Setting<boolean>;
  music: Setting<boolean>;
  /** Volumes of the SONS channels (R265): music, cars, effects. */
  volumes: { get(): Volumes; set(volumes: Partial<Volumes>): void };
  fullscreen: { get(): boolean; toggle(): void };
  /** R344: OPTIONS › DEVELOPER: the performance overlay's level (index into PERF_LEVELS) and corner (PERF_CORNERS). */
  perf: { level: Setting<number>; corner: Setting<number> };
  bestScore(): number;
  personality(id: string): { year: string; line: string; handling: string };
  /** Course (difficulty) id of the last race. */
  getCourse(): string;
  /** Circuit id now selected, and switching to another (rebuilds the scenery). */
  getCircuit(): string;
  setCircuit(id: string): void;
  lighting: Setting<TimeOfDay>;
  /** Starts a race on this course (the caller spends the credit). */
  start(courseId: string): void;
  /**
   * R336: the CONTROLS screen: the keys and pad buttons in use, the device chosen, the pad plugged in, the capture of
   * the next key or button (nothing is bound until SALVAR), saving (persists and applies) and the drift guide.
   */
  controlSetup: {
    bindings(): Bindings;
    padBindings(): PadBindings;
    device(): SetupDevice;
    connectedPad(): ConnectedPad | null;
    captureKey(): Promise<string | null>;
    capturePad(): Promise<number | null>;
    cancelCapture(): void;
    save(bindings: Bindings, padBindings: PadBindings, device: SetupDevice): void;
    showTechniques(): void;
    calibrateWheel(): void;
  };
  showCredits(): void;
  setView(view: GarageView): void;
  carLoading(): { x: number; y: number } | null;
  /** R317: 'count' / 'count-last' are the SELECT TIME's beeps in its last seconds. */
  playUi(sound: UiSound | 'start' | 'coin' | 'credit' | 'wipe' | 'count' | 'count-last'): void;
  /** Throttle blip of the car (car and gear confirmations). */
  playRev(carId: string): void;
  /** 3/4 render of the car for the carousel, once available. */
  thumbnail(carId: string): string | null;
  /** Device last used, for the button glyphs in the key hints. */
  padStyle(): PadStyle;
  /** ARCADE game (R204) and whether the duels can run (they need the Rapier physics). */
  gameType: Setting<GameType>;
  battleAvailable(): boolean;
  story: { active(): boolean; cleared(): number; select(index: number): void; leave(): void };
  /** OUTRUN: the rival chosen, the difficulty, the distance and the rivals already beaten (WIN stamps). */
  rival: Setting<string>;
  battleDifficulty: Setting<Difficulty>;
  battleDistance: Setting<BattleDistance>;
  rivalWins(): ReadonlySet<string>;
  /** Live driving input, for the cabinet's wheel and pedals on the ARCADE MODE screen (R303, R304): steering −1 left … 1
   * right (keys held, the pad's stick), accelerator and brake 0 … 1. */
  steer(): number;
  throttle(): number;
  brake(): number;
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
  /** Whether the menu covers the entire 3D viewport. */
  coversScene(): boolean;
}

export const GAME_TITLE = 'MIDNIGHT MIAMI DRIFT';
export const DRIVER_NAME_KEY = 'rosso-driver-name';
/** The game logo (the project's own artwork), shown on the title screen. */
export const LOGO_FILE = 'assets/ui/midnight-miami-drift-logo.webp';
/**
 * R341: the title's background, a print of the game itself: two cars drifting side by side through a bend of the
 * underground expressway at night, seen from ahead, no HUD (development/headless/scenarios/title-shot.mjs makes it).
 */
export const TITLE_PHOTO = 'assets/ui/title-drift.webp';
/**
 * R342: the title's background moves: ten seconds of the same two cars holding a drift side by side down the tube,
 * captured from the game on a virtual clock and looped where the frames match best, the seam blended
 * (development/headless/scenarios/title-video.mjs). H.264 in MP4 first (hardware decoding everywhere), AV1 in WebM for
 * a browser without H.264; no VP9, which this machine's Chrome failed to decode. The print above is the loop's first
 * frame: the poster while the video loads, and the background when motion is reduced or the video fails.
 */
export const TITLE_VIDEO = { mp4: 'assets/ui/title-drift.mp4', webm: 'assets/ui/title-drift.webm' };
/** R341: the Japanese line under the logo, as the arcade title screens of the genre carry one. */
export const GAME_TITLE_JP = 'ミッドナイト・マイアミ・ドリフト';
/** R341: the series mark on the title's bottom band, in its lower left step (the cabinet badge left it in R345). */
export const TITLE_SERIES = { label: 'SERIES', number: '#1' };
const NAME_LENGTH = 8;
const GRID = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '-', ' ', 'DEL', 'END'];
const GRID_COLUMNS = 9;
/**
 * Seconds on the cabinet's SELECT TIME. Every selection screen runs one and confirms the current choice at zero,
 * as on the machines; the options page has none. The clock stops while a help dialog is open.
 */

export const SELECT_TIME: Partial<Record<MenuScreen, number>> = { license: 60, mode: 40, arcade: 30, track: 30, time: 20, course: 30, maker: 30, car: 30, rival: 30, 'duel-settings': 20, setup: 20 };
/** Milliseconds of the confirm flash and of each half of the screen shutter. */
export const MENU_FX = { decide: 260, close: 230, open: 320 };
/** Button glyphs per device (OutRun 2 Xbox layout; the DualSense names its face buttons by shape). */
const GLYPHS: Record<PadStyle, { confirm: string; back: string; tabs: [string, string]; lr: string; ud: string; dirs: string }> = {
  keyboard: { confirm: 'ENTER', back: 'ESC', tabs: ['Q', 'E'], lr: '← →', ud: '↑ ↓', dirs: '↑↓←→' },
  xbox: { confirm: 'A', back: 'B', tabs: ['LB', 'RB'], lr: '◀ ▶', ud: '▲ ▼', dirs: '✚' },
  playstation: { confirm: '✕', back: '○', tabs: ['L1', 'R1'], lr: '◀ ▶', ud: '▲ ▼', dirs: '✚' },
};
const LEGAL = 'All trademarks and copyrights associated with the manufacturers, cars, models, trade names, brands and visual images depicted in this game are the property of their respective owners.';

const MODES = [
  { id: 'arcade', label: 'ARCADE', text: 'Escolha o tipo de corrida e entre na pista.' },
  { id: 'story', label: 'STORY', text: 'Enfrente rivais e avance nos episódios.' },
  { id: 'license', label: 'LICENSE', text: 'Consulte sua classe e seus recordes.' },
  { id: 'options', label: 'OPTIONS', text: 'Ajuste som, câmera e gráficos.' },
  { id: 'controls', label: 'CONTROLS', text: 'Configure teclado, controle e volante.' },
  { id: 'credits', label: 'CREDITS', text: 'Conheça quem criou o jogo e seus recursos.' },
] as const;

const GAMES: readonly { id: GameType; text: string }[] = [
  { id: 'challenge', text: 'Ganhe tempo nos checkpoints e vença o relógio.' },
  { id: 'sp', text: 'Abra vantagem e esgote o SP do rival.' },
  { id: 'race', text: 'Chegue antes do rival ao fim do percurso.' },
  { id: 'laps', text: 'Dispute três voltas em um circuito fechado.' },
  { id: 'heart', text: 'Leve passageiros e conquiste cinco estrelas.' },
];

/** The labels of the duel setup rows. */
const DIFFICULTY_TEXT: Record<Difficulty, { label: string; note: string }> = {
  easy: { label: 'EASY', note: 'MATCHED CARS · BOTH DRIVERS ASSISTED' },
  normal: { label: 'NORMAL', note: 'MATCHED CARS · RIVAL ASSISTED' },
  hard: { label: 'HARD', note: 'FULL CAR PERFORMANCE' },
};
const DISTANCE_TEXT: Record<BattleDistance, { label: string; note: string }> = {
  short: { label: `${DISTANCE_METERS.short / 1000} KM`, note: 'SHORT' },
  medium: { label: `${DISTANCE_METERS.medium / 1000} KM`, note: 'MEDIUM' },
  full: { label: 'FULL COURSE', note: 'TO THE FINISH' },
};
/**
 * What the player reads; the ids stay (R298: race → POINT-TO-POINT; R302: sp → OUTRUN, called SP battle until then;
 * R308: challenge → TIME ATTACK).
 */
export const GAME_LABEL: Record<GameType, string> = { challenge: 'TIME ATTACK', sp: 'OUTRUN', race: 'POINT-TO-POINT', heart: 'TAXI RUSH', laps: 'RACE' };

const STEPS: readonly MenuScreen[] = [
  'mode', 'arcade', 'maker', 'car', 'rival', 'track', 'time', 'course', 'duel-settings', 'setup',
];

/** Heading per screen: Latin title and Japanese caption. */
const HEADINGS: Record<MenuScreen, { title: string; jp: string }> = {
  title: { title: '', jp: '' },
  license: { title: 'ENTRY', jp: 'ドライバー登録' },
  mode: { title: 'MODE SELECT', jp: 'モードセレクト' },
  story: { title: 'MODO HISTÓRIA', jp: 'ストーリー' },
  arcade: { title: 'ARCADE MODE', jp: 'アーケードモード' },
  track: { title: 'CIRCUIT SELECT', jp: 'サーキットセレクト' },
  time: { title: 'HORÁRIO DA CORRIDA', jp: '時間帯選択' },
  course: { title: 'TRÁFEGO', jp: '交通量選択' },
  maker: { title: 'MAKER SELECT', jp: 'メーカーセレクト' },
  car: { title: 'CAR SELECT', jp: 'カーセレクト' },
  rival: { title: 'RIVAL SELECT', jp: 'ライバルセレクト' },
  setup: { title: 'TRANSMISSION SELECT', jp: 'トランスミッション選択' },
  'duel-settings': { title: 'DUEL SETTINGS', jp: '対戦設定' },
  options: { title: 'OPTIONS', jp: 'オプション' },
  controls: { title: 'CONTROLS', jp: '操作設定' },
};

/** The cabinet's prompt band: what to do on each screen (Japanese, then Portuguese). */
const PROMPTS: Record<MenuScreen, { jp: string; en: string }> = {
  title: { jp: '', en: '' },
  license: { jp: '名前を入力してください', en: 'ENTER DRIVER NAME' },
  mode: { jp: 'メニューを選んでください', en: 'SELECT MODE' },
  story: { jp: '物語を選んでください', en: 'ESCOLHA O EPISÓDIO' },
  arcade: { jp: 'ハンドルで選んでください', en: 'STEER TO SELECT A GAME' },
  track: { jp: 'サーキットを選んでください', en: 'SELECT A CIRCUIT' },
  time: { jp: '時間帯を選んでください', en: 'ESCOLHA O HORÁRIO' },
  course: { jp: '交通量を選んでください', en: 'ESCOLHA A DENSIDADE DO TRÁFEGO' },
  maker: { jp: 'メーカーを選んでください', en: 'SELECT A MANUFACTURER' },
  car: { jp: '車両を選んでください', en: 'SELECT A CAR AND COLOR' },
  rival: { jp: 'ライバルを選んでください', en: 'SELECT A RIVAL' },
  setup: { jp: 'トランスミッションを選んでください', en: 'CHOOSE AUTOMATIC OR MANUAL' },
  'duel-settings': { jp: '難易度と距離', en: 'CHOOSE DIFFICULTY AND DISTANCE' },
  options: { jp: '設定を変更できます', en: 'ADJUST SETTINGS' },
  controls: { jp: '操作を設定してください', en: 'CHOOSE A DEVICE AND REMAP CONTROLS' },
};

/** R310: the picture on each circuit's card, a shot of its main stretch taken in the game (development/headless circuit-shots). */
export const circuitShot = (id: string) => `assets/ui/circuits/${content.tracks[id]?.base ?? id}.webp`;
export const circuitTimeShot = (id: string, time: TimeOfDay) => `assets/ui/circuits/time/${content.tracks[id]?.base ?? id}-${time}.webp`;

/** Driver portrait on the license card (R280): the project's own helmet sprite, white with pink stripes. */
export const LICENSE_HELMET_FILE = 'assets/ui/license-helmet.webp';
const PORTRAIT = `<img src="${LICENSE_HELMET_FILE}" alt="" draggable="false">`;

/** Licence class from the best score (five-stage runs). */
export function licenseClass(best: number): 'C' | 'B' | 'A' | 'S' {
  return best >= 100000 ? 'S' : best >= 60000 ? 'A' : best >= 25000 ? 'B' : 'C';
}

/** Grade inside the class (1–9) for the badge on the driver card. */
export function classGrade(best: number): number {
  const bands: Record<'C' | 'B' | 'A' | 'S', [number, number]> = { C: [0, 25000], B: [25000, 60000], A: [60000, 100000], S: [100000, 200000] };
  const [low, high] = bands[licenseClass(best)];
  return Math.max(1, Math.min(9, 1 + Math.floor(9 * (best - low) / (high - low))));
}

/** Car ratings on a 1.0 … 10.0 scale (shown with one decimal and as a segmented bar). */
const rate = (value: number) => Math.round(Math.max(1, Math.min(10, value)) * 10) / 10;
function garageScale(field: 'maxSpeed' | 'acceleration') {
  const values = CARS.map(car => car[field]);
  const min = Math.min(...values);
  const span = Math.max(1, Math.max(...values) - min);
  return (value: number) => rate(1 + 9 * (value - min) / span);
}
const speedRating = garageScale('maxSpeed');
const accelerationRating = garageScale('acceleration');
export function carStats(car: CarConfig): { label: string; jp: string; value: number }[] {
  return [
    { label: 'SPEED', jp: '最高速', value: speedRating(car.maxSpeed) },
    { label: 'ACCELERATION', jp: '加速', value: accelerationRating(car.acceleration) },
    { label: 'CONTROL', jp: '旋回', value: rate((car.handling - 0.8) / 0.03) },
    { label: 'DRIFT', jp: 'ドリフト', value: rate((car.driftControl - 0.75) / 0.035) },
  ];
}
/** Overall rating (the big number on the spec board): the mean of the four, out of 100. */
export const carRating = (car: CarConfig) => Math.round(carStats(car).reduce((sum, stat) => sum + stat.value, 0) / 4 * 10);
const decimal = (value: number) => value.toFixed(1);

/**
 * Manufacturers: logo files (Wikimedia Commons, trademarks of their owners; see docs/credits.md) or none, in which
 * case the plate shows the name set in type.
 */
const MAKER_INFO: Record<string, { country: string; jp: string; logo: string[]; text: string }> = {
  Ford: { country: 'DEARBORN · USA', jp: 'フォード', logo: ['ford-maker.webp'], text: 'A mid-engined V8 and a six-speed manual in the GT.' },
  Subaru: { country: 'OTA · JAPAN', jp: 'スバル', logo: ['subaru-maker.webp'], text: 'Flat-four turbo power and the traction of all-wheel drive.' },
  Chrysler: { country: 'DETROIT · USA', jp: 'クライスラー', logo: ['chrysler-maker.webp'], text: 'Fin-tailed Detroit hardtops with big-block V8 torque.' },
  Dodge: { country: 'DETROIT · USA', jp: 'ダッジ', logo: ['dodge-maker.webp'], text: 'Long-bonnet V10 sports cars from Detroit.' },
  Mitsubishi: { country: 'TOKYO · JAPAN', jp: '三菱', logo: ['mitsubishi-maker.webp'], text: 'Turbocharged all-wheel-drive saloons bred for rally stages.' },
  Fiat: { country: 'BETIM · BRASIL', jp: 'フィアット', logo: ['fiat-maker.webp'], text: 'The lightweight Uno Mille carries its roof ladder through the city.' },
  Volkswagen: { country: 'WOLFSBURG · DEUTSCHLAND', jp: 'フォルクスワーゲン', logo: ['volkswagen-maker.webp'], text: 'The air-cooled Fusca puts its boxer engine behind the rear axle.' },
  Pagani: { country: 'SAN CESARIO SUL PANARO · ITALIA', jp: 'パガーニ', logo: [], text: 'A hand-built, mid-engined V12 from the atelier in Modena.' },
  Ferrari: { country: 'MARANELLO · ITALIA', jp: 'フェラーリ', logo: ['ferrari-wordmark.svg'], text: 'Maranello V8s and V12s, from the 1948 Barchetta and the Dino to the Testarossa, F40, and 12Cilindri.' },
  Lamborghini: { country: "SANT'AGATA · ITALIA", jp: 'ランボルギーニ', logo: ['lamborghini-wordmark.svg'], text: 'Sant’Agata V10s and V12s, from the Countach and Diablo to the Revuelto. Fast, heavy cars that reward early turn-in.' },
  McLaren: { country: 'WOKING · UNITED KINGDOM', jp: 'マクラーレン', logo: ['mclaren-speedmark.svg', 'mclaren-wordmark.svg'], text: 'Leves e precisos: a lenda F1 LM, a 570S e a Elva sem para-brisa.' },
  Toyota: { country: 'TOYOTA CITY · JAPAN', jp: 'トヨタ', logo: ['toyota-maker.webp'], text: 'The rear-wheel-drive hachi-roku and the straight-six Supra.' },
  Mazda: { country: 'HIROSHIMA · JAPAN', jp: 'マツダ', logo: ['mazda-maker.webp'], text: 'Os RX-7 de motor rotativo: o FC turbo dos anos 80 e o FD biturbo dos 90. Leves, equilibrados e feitos para a serra.' },
  Nissan: { country: 'YOKOHAMA · JAPAN', jp: '日産', logo: ['nissan-maker.webp'], text: 'Do Fairlady Z de 1970 aos Skyline GT-R R32 e R34, Silvia S13 e S14, 180SX, Sileighty e 300ZX biturbo: a escola japonesa do drift.' },
  Honda: { country: 'TOKYO · JAPAN', jp: 'ホンダ', logo: ['honda-maker.webp'], text: 'The 1990 NSX pairs a high-revving mid-mounted VTEC V6 with an aluminum chassis.' },
  BMW: { country: 'MUNICH / GERMANY', jp: '', logo: ['bmw-maker.webp'], text: 'The M2, M4 and M5 pair turbo power with composed, progressive slides.' },
  Porsche: { country: 'STUTTGART · DEUTSCHLAND', jp: 'ポルシェ', logo: ['porsche-maker.webp'], text: 'The 911 Carrera RS and 1975 911 Turbo (930), with rear engines and an active rear end through corners.' },
  'Miami Cab': { country: 'MIAMI · FLORIDA', jp: 'タクシー', logo: [], text: 'Miami’s night fleet, from heavy V8 sedans and compact imports to a V12 express cab.' },
  Police: { country: 'HIGHWAY PATROL · USA', jp: 'パトカー', logo: [], text: 'Seven patrol cars and interceptors from the 1970s to the 2010s, with fictional liveries and a taste for long drifts.' },
};

const absoluteAsset = (path: string) => new URL(path, document.baseURI).href;

/**
 * The maker plate: logos used as CSS masks, so CSS sets their colour. URLs are made absolute here: a relative url()
 * inside a custom property would resolve against the stylesheet's folder.
 */
function brandMark(brand: string): string {
  const logos = MAKER_INFO[brand]?.logo ?? [];
  if (!logos.length) return `<b class="cab-logo-type">${escape(brand.toUpperCase())}</b>`;
  return logos.map((file, index) => `<i class="cab-logo-mark${index ? ' sub' : ''}" style="--logo:url('${absoluteAsset(`assets/logos/${file}`)}')"></i>`).join('');
}

const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const pad = (value: number, size = 6) => String(Math.max(0, Math.round(value))).padStart(size, '0');
const km = (metres: number) => (metres / 1000).toFixed(1);
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The shutter panels live outside the menu root (which is rebuilt on each screen). */
function shutterElement(): HTMLElement {
  let node = document.getElementById('cab-shutter');
  if (!node) {
    node = document.createElement('div');
    node.id = 'cab-shutter';
    node.className = 'cab-shutter';
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = '<i class="cab-shutter-a"><b></b></i><i class="cab-shutter-b"><b></b></i><i class="cab-shutter-seam"></i><i class="cab-shutter-flare"></i>';
    document.body.append(node);
  }
  return node;
}

export function createArcadeMenu(root: HTMLElement, host: ArcadeMenuHost): ArcadeMenu {
  root.classList.add('cab-root');
  // The license card helmet is ready before the first framed screen (no empty portrait on the license step).
  if (typeof Image !== 'undefined') new Image().src = LICENSE_HELMET_FILE;
  // Clicks must not focus menu buttons: a focused button would also fire on Enter/Space (double confirm).
  root.addEventListener('mousedown', event => event.preventDefault());
  // CONTROLS (R336): a click anywhere while a chip waits for its key cancels the wait (a click on a chip then starts
  // a new one there).
  root.addEventListener('pointerdown', () => { if (ctl.capturing) host.controlSetup.cancelCapture(); }, true);
  const shutter = shutterElement();
  let screen: MenuScreen = 'title';
  let cursor = 0;
  let row = 0;
  /** OPTIONS (R301): the open group (index into OPTION_GROUPS), -1 on the list of groups; the row that opened it. */
  let optionsGroup = -1;
  let optionsGroupRow = 0;
  let timer = 0;
  /** R317: the share of SELECT TIME left as last written to the clock's ring (only rewritten when it changes). */
  let timerLeft = '';
  let ready = false;
  let progress = 0;
  let failed = false;
  let name = (localStorage.getItem(DRIVER_NAME_KEY) ?? '').slice(0, NAME_LENGTH);
  let typedAt = 0;
  let courseIndex = 2;
  let trackIndex = 0;
  const circuitChoices = () => circuitsForMode(circuitGroup(host.gameType.get()));
  let makerIndex = 0;
  let rivalIndex = 0;
  /** Duels (R204): the RIVAL step and the two extra setup rows (DIFFICULTY, DISTANCE) come in. */
  const isBattle = () => isDuelGame(host.gameType.get()) && host.battleAvailable();
  const difficultyWheel = () => screen === 'duel-settings' && host.gameType.get() === 'race';
  const flatWheelScreen = () => screen === 'story' || screen === 'course' || difficultyWheel();
  const arcadeSteps = (): readonly MenuScreen[] => host.story.active() ? ['mode', 'story', 'maker', 'car', 'setup'] : STEPS.filter(step => (step !== 'rival' && step !== 'duel-settings') || isBattle())
    .filter(step => step !== 'maker' || !taxiMode())
    .filter(step => step !== 'course' || host.gameType.get() !== 'laps');
  function nextArcadeStep(): MenuScreen {
    const steps = arcadeSteps();
    return steps[steps.indexOf(screen) + 1];
  }
  let rivalPoseTimer = 0;
  const rivalList = (): RivalProfile[] => selectableRivals(host.rivalWins());
  const startRow = 1;
  const duelNextRow = () => host.gameType.get() === 'laps' ? 1 : 2;
  let drawnMap = -1;
  let built: MenuScreen | null = null;
  let wheelAt = 0;
  /** ARCADE MODE (R303/R304): the steering wheel's spring, a mouse drag on it, what the page shows, the two pedals. */
  const wheel = createWheel();
  let wheelDrag: { x: number; radius: number; steer: number; moved: boolean } | null = null;
  let wheelShown = '';
  /** Which way the wheel last turned (−1 left, 1 right), for the framed backdrop's entrance. */
  let lastTurn = 0;
  let spinShown = '';
  let ledShown = '';
  /** A pedal acts on its press; it must be let go once after the screen opens (no press carried in from before). */
  const pedals = { accel: { down: false, armed: false }, brake: { down: false, armed: false } };
  let sceneTime = 0;
  let keysShown = '';
  let keysStyle: PadStyle = 'keyboard';
  /**
   * CONTROLS (R336): the draft being edited and the copy it started from (or was last saved as), the cursor, the chip
   * waiting for its key or button, the unsaved-changes question (−1 closed, else the choice), the note under the cards
   * and the pad shown (its status is read again twice a second).
   */
  const ctl = {
    draft: null as ControlDraft | null,
    saved: null as ControlDraft | null,
    focus: { zone: 'tabs', index: 0 } as Focus,
    capturing: false,
    leave: -1,
    note: { text: '', tone: '' },
    pad: null as ConnectedPad | null,
    padSeen: '',
    padTime: 0,
  };
  /** Input is locked while a confirm flash or a screen shutter runs. */
  let locked = false;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, run: () => void) => {
    const id = setTimeout(() => { timeouts.delete(id); run(); }, reducedMotion() ? 0 : ms);
    timeouts.add(id);
  };
  const standardMakers = [...new Set(CARS.map(car => car.brand))];
  const standardGarage = standardMakers.flatMap(brand => CARS.filter(car => car.brand === brand).sort(byPower));
  const taxiMakers = [...new Set(TAXIS.map(car => car.brand))];
  const taxiMode = () => host.gameType.get() === 'heart';
  const makers = () => taxiMode() ? taxiMakers : standardMakers;
  const garage = () => taxiMode() ? TAXIS : standardGarage;
  const currentCar = () => carForMode(host.getCar(), taxiMode());
  let maker: string = currentCar().brand;
  const carList = () => taxiMode() ? TAXIS : standardGarage.filter(car => car.brand === maker);
  const garageIndex = () => Math.max(0, carList().findIndex(car => car.id === host.getCar()));
  /** Circuit facts are fixed: computed once (the elevation walk is not free). */
  const FACTS = new WeakMap<CircuitConfig, { drop: number; lanes: number; top: number; deep: number }>();

  // A coin that went in (ENTER on the title, the 1 key anywhere, R346) drops into the title's slot.
  let shownCredits = credits.count;
  credits.onChange(count => {
    if (count > shownCredits) {
      const coin = q('[data-r="coin"]');
      coin?.classList.remove('drop'); void coin?.offsetWidth; coin?.classList.add('drop');
    }
    shownCredits = count;
    for (const node of qa('[data-r="credit"]')) {
      node.textContent = count ? creditLabel(count) : 'INSERT COIN';
      node.classList.toggle('empty', count === 0);
      node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump');
    }
    if (screen === 'title' || screen === 'setup') render();
  });

  /** Key hints for the bottom bar, in the glyphs of the device in use. */
  function keysHtml(): string {
    const style = host.padStyle();
    const glyph = GLYPHS[style];
    const key = (text: string, role = '') => `<kbd class="cab-k" data-pad="${style}"${role ? ` data-g="${role}"` : ''}>${text}</kbd>`;
    const hint = (keys: string, label: string) => `<span class="cab-hint-key">${keys}<em>${label}</em></span>`;
    const items = screen === 'car'
      ? taxiMode() ? [hint(key(glyph.lr), 'TAXI')] : [hint(key(glyph.lr), 'CAR'), hint(key(glyph.ud), 'COLOR')]
      : screen === 'time' ? [hint(key(glyph.lr), 'HORÁRIO')]
      : screen === 'setup' || (screen === 'duel-settings' && !difficultyWheel()) || screen === 'options' ? [hint(key(glyph.ud), 'ITEM'), hint(key(glyph.lr), 'CHANGE')]
      : screen === 'controls' ? [hint(key(glyph.dirs), 'ITEM'), hint(key(glyph.tabs[0]) + key(glyph.tabs[1]), 'APARELHO'), ...(style === 'keyboard' ? [hint(key('DEL'), 'LIMPAR')] : [])]
      : onCockpit() ? [hint(key(glyph.lr), 'VOLANTE')]
      : [hint(key(glyph.dirs), 'SELECIONAR')];
    items.push(hint(key(glyph.confirm, 'confirm'), 'CONFIRM'), hint(key(glyph.back, 'back'), 'BACK'));
    return items.join('');
  }
  function updateKeys(): void {
    const node = q('[data-r="keys"]');
    if (!node) return;
    const html = keysHtml();
    if (html !== keysShown || node.innerHTML === '') { keysShown = html; node.innerHTML = html; }
  }

  const creditHtml = () => `<span class="cab-credit${credits.count ? '' : ' empty'}" data-r="credit">${credits.count ? creditLabel(credits.count) : 'INSERT COIN'}</span>`;

  /** Driver card (top left): portrait, name, club line, class badge with its grade. */
  function playerCard(): string {
    const best = host.bestScore();
    const grade = licenseClass(best);
    return `<aside class="cab-player" data-class="${grade}">
      <span class="cab-player-face">${PORTRAIT}</span>
      <span class="cab-player-id"><small>DRIVER · ドライバー</small><b data-r="playerName">${escape(name || 'GUEST')}</b><em>HI-SCORE ${pad(best)} · MIAMI NIGHT RUNNERS</em></span>
      <span class="cab-player-class" aria-label="Class ${grade}"><b>${grade}</b><i>${classGrade(best)}</i></span>
    </aside>`;
  }

  const inShowroom = () => screen === 'car' || screen === 'rival';

  let printIndex = Math.floor(Math.random() * MENU_PRINTS.length);
  let printSelection = '';
  function renderBackdrop(): void {
    const photo = q<HTMLImageElement>('.cab-action-print');
    if (!photo) { printSelection = ''; return; }
    let choice: string | number = '';
    switch (screen) {
      case 'story': choice = cursor; break;
      case 'course': choice = courseIndex; break;
      case 'duel-settings': choice = host.battleDifficulty.get(); break;
      case 'setup': choice = host.getTransmission(); break;
      case 'options': choice = optionsGroup; break;
    }
    const selection = screen + '/' + choice;
    if (printSelection !== selection) {
      printIndex = (printIndex + 1) % MENU_PRINTS.length;
      printSelection = selection;
    }
    const print = MENU_PRINTS[printIndex];
    if (photo.dataset.shot === print.image) return;
    photo.dataset.shot = print.image;
    photo.onload = () => {
      if (!photo.isConnected || photo.dataset.shot !== print.image) return;
      setText('printTrack', print.track);
      setText('printTitle', print.title);
      setText('printCaption', print.caption);
      if (reducedMotion()) return;
      photo.animate([{ transform: `translateX(${(lastTurn || 1) * 1.8}%) scale(1.04)`, opacity: .72 }, { transform: 'scale(1.04)', opacity: 1 }], { duration: 260, easing: 'ease-out' });
    };
    photo.src = `assets/ui/${print.image}.webp`;
  }

  /**
   * The cabinet frame around every screen but the title. R316: the top-left corner holds the driver's licence card
   * only (no car card and no circuit and course bars under it).
   */
  const frame = (body: string, extraClass = '') => {
    const group = screen === 'options' ? OPTION_GROUPS[optionsGroup] : undefined;
    const taxiSelect = screen === 'car' && taxiMode();
    const heading = group ? { title: group.label, jp: group.jp }
      : difficultyWheel() ? { title: 'DIFICULDADE', jp: '難易度' } : taxiSelect ? { title: 'TAXI SELECT', jp: HEADINGS.car.jp } : HEADINGS[screen];
    const prompt = difficultyWheel() ? { jp: '難易度選択', en: 'ESCOLHA A DIFICULDADE' } : PROMPTS[screen];
    const optionsCrumbs = screen === 'options'
      ? `<ol class="cab-steps cab-crumbs">${[HEADINGS.options.title, ...(group ? [group.label] : [])].map((label, index, all) => `<li class="${index === all.length - 1 ? 'now' : 'done'}"><span>${label}</span></li>`).join('')}</ol>`
      : '';
    const timed = SELECT_TIME[screen] !== undefined;
    const selection = screen === 'mode' || screen === 'arcade';
    const photoBackdrop = !selection && !inShowroom() && screen !== 'time' && screen !== 'track' && screen !== 'maker';
    return `
      ${photoBackdrop ? `<figure class="cab-bg">
        <img class="cab-action-print" alt="" draggable="false">
        <i class="cab-bg-shade" aria-hidden="true"></i><i class="cab-bg-scan" aria-hidden="true"></i>
        <figcaption class="cab-print-caption"><small data-r="printTrack"></small><strong data-r="printTitle"></strong><span data-r="printCaption"></span></figcaption>
      </figure>` : '<div class="cab-bg" aria-hidden="true"><i class="cab-bg-shade"></i><i class="cab-bg-scan"></i></div>'}
      ${inShowroom() ? CAR_LOADING : ''}
      <header class="cab-top">
        <div class="cab-top-title"><b class="cab-top-ask">${prompt.jp}</b><h2>${heading.title}</h2><small>${heading.jp}</small></div>
        ${optionsCrumbs}
        ${timed ? timerHtml() : ''}
      </header>
      ${selection ? '' : `${playerCard()}
      <p class="cab-prompt"><b>${prompt.jp}</b><span data-r="promptText">${prompt.en}</span></p>`}
      <section class="cab-body ${extraClass}">${body}</section>
      <footer class="cab-foot">
        <span class="cab-keys" data-r="keys">${keysHtml()}</span>
        <div class="cab-brand">${creditHtml()}</div>
      </footer>`;
  };

  function stepLoading(): void {
    const spinner = q('[data-r="carLoading"]');
    if (!spinner) return;
    const at = host.carLoading();
    spinner.classList.toggle('on', !!at);
    if (at) { spinner.style.left = `${(at.x * 100).toFixed(2)}%`; spinner.style.top = `${(at.y * 100).toFixed(2)}%`; }
  }

  // ---------- title ----------
  function pressText(): string {
    if (failed) return 'FALHA NO CARREGAMENTO';
    if (!ready) return `LOADING ${Math.round(progress)}%`;
    const key = host.padStyle() === 'keyboard' ? 'ENTER' : GLYPHS[host.padStyle()].confirm;
    return credits.count ? `PRESS ${key} TO START` : `PRESS ${key} TO INSERT A COIN`;
  }

  /**
   * R341: the title as the arcade racers of the 2000s framed theirs: a dark band with a grid on top (HI-SCORE, coin
   * rate), the game's own print in amber under a fine grid and a warm vignette, the big logo with its Japanese line,
   * PRESS START over the road, and a light band at the bottom with the cabinet's own badge in the centre, the series
   * mark at the left and the credit at the right (the legal line under them).
   */
  function buildTitle(): string {
    return `
      <canvas class="cab-scene" data-r="scene" aria-hidden="true"></canvas>
      <div class="cab-title-photo" aria-hidden="true"><img src="${TITLE_PHOTO}" alt="" decoding="async" draggable="false">${titleVideo()}</div>
      <div class="cab-title-shade" aria-hidden="true"></div>
      <div class="cab-title-fx" aria-hidden="true"><i class="cab-title-flare"></i><i class="cab-bg-dust"></i></div>
      <div class="cab-title-top">
        <div class="cab-hiscore"><small>HI-SCORE</small><b>${pad(host.bestScore())}</b></div>
        <span class="cab-coin-rate">${coinRate()}</span>
      </div>
      <div class="cab-title">
        <div class="cab-logo" role="img" aria-label="${GAME_TITLE}">
          <img src="${LOGO_FILE}" alt="" draggable="false">
          <i class="cab-logo-glint" style="--logo:url('${absoluteAsset(LOGO_FILE)}')" aria-hidden="true"></i>
        </div>
        <p class="cab-title-jp" lang="ja">${GAME_TITLE_JP}</p>
      </div>
      <div class="cab-title-start">
        <button class="cab-press${ready ? '' : ' wait'}" data-r="press" data-confirm="1">${pressText()}</button>
        <div class="cab-loadbar" data-r="loadbar" aria-hidden="true"><i style="--p:${progress / 100}"></i></div>
      </div>
      <div class="cab-title-foot">
        <span class="cab-series"><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><b>${TITLE_SERIES.label}</b> ${TITLE_SERIES.number}</span>
        <div class="cab-title-credit">${creditHtml()}<i class="cab-coin" data-r="coin" aria-hidden="true"></i></div>
        ${graphicsHtml()}
        <p class="cab-legal">${LEGAL} © ${new Date().getFullYear()} ${GAME_TITLE} · ORIGINAL ARCADE</p>
      </div>`;
  }

  /**
   * R342: the moving background over the print: muted, looping, no controls, out of the tab order and the screen
   * reader's way (the print is its poster). None when the player asks for reduced motion: the print stays.
   */
  function titleVideo(): string {
    if (reducedMotion()) return '';
    return `<video class="cab-title-video" poster="${TITLE_PHOTO}" autoplay muted loop playsinline disablepictureinpicture disableremoteplayback preload="auto" tabindex="-1"><source src="${TITLE_VIDEO.mp4}" type='video/mp4; codecs="avc1.640032"'><source src="${TITLE_VIDEO.webm}" type='video/webm; codecs="av01.0.08M.08"'></video>`;
  }

  /**
   * R342: start the title's video (muted as a property too, which the browsers' autoplay rule reads). A video that
   * fails to decode goes away: the print under it stays.
   */
  function playTitleVideo(): void {
    const video = q<HTMLVideoElement>('.cab-title-video');
    if (!video) return;
    video.addEventListener('error', () => video.remove(), { once: true });
    video.muted = true;
    video.play()?.catch(() => { /* not allowed or not loaded: the print stays */ });
  }

  /** R341: the title's print is up (it covers the 2D backdrop, which then stops drawing). */
  function titlePhotoShown(): boolean {
    const photo = q<HTMLImageElement>('.cab-title-photo img');
    return !!photo && photo.complete && photo.naturalWidth > 0;
  }

  /**
   * R351: GRAPHICS on the title, in the bottom band's right step (the series mark is on the left one): the three
   * qualities side by side, the chosen one red between the yellow chevrons. ← / → or a click change it; it is the same
   * setting as OPTIONS › DISPLAY › GRAPHICS (rosso-quality, ALTA by default), applied at once. While the game still
   * loads it waits (the scenery is being built).
   */
  function graphicsHtml(): string {
    const current = host.quality.get();
    const options = QUALITIES.map(each => `<button type="button" class="cab-graphics-opt${each === current ? ' on' : ''}" data-gfx="${each}" role="radio" aria-checked="${each === current}">${QUALITY_LABEL[each]}</button>`).join('');
    return `<div class="cab-graphics${ready ? '' : ' wait'}" data-r="graphics" role="radiogroup" aria-label="GRAPHICS">
          <span class="cab-graphics-cap"><b>GRAPHICS</b><i lang="ja">画質</i><kbd class="cab-k">← →</kbd></span>
          <span class="cab-graphics-row"><button type="button" class="cab-graphics-step" data-gfx-step="-1" aria-label="Previous quality">≪</button>${options}<button type="button" class="cab-graphics-step" data-gfx-step="1" aria-label="Next quality">≫</button></span>
        </div>`;
  }

  /** R351: a quality chosen on the title (the cursor sound; the error blip while the game still loads). */
  function chooseGraphics(next: Quality): void {
    if (!ready) { host.playUi('error'); return; }
    if (next === host.quality.get()) return;
    host.quality.set(next);
    host.playUi('change');
    const value = q(`[data-gfx="${next}"]`);
    value?.classList.remove('cab-tick'); void value?.offsetWidth; value?.classList.add('cab-tick');
    render();
  }

  function stepGraphics(step: number): void {
    chooseGraphics(QUALITIES[(QUALITIES.indexOf(host.quality.get()) + step + QUALITIES.length) % QUALITIES.length]);
  }

  /**
   * Title backdrop while the 3D scene loads: an elevated night highway running toward a city skyline, sodium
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
    const horizon = h * 0.5, vx = w * 0.5;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#020309'); sky.addColorStop(0.6, '#081330'); sky.addColorStop(1, '#1b2c58');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon + 1);
    // Skyline with lit windows.
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    ctx.fillStyle = '#05080f';
    for (let x = -10; x < w; ) {
      const bw = 14 + rand() * 46, bh = h * (0.03 + rand() ** 2 * 0.2);
      ctx.fillRect(x, horizon - bh, bw, bh + 1);
      x += bw + rand() * 6;
    }
    ctx.fillStyle = 'rgba(255, 196, 110, .7)';
    for (let i = 0; i < 220; i++) ctx.fillRect(rand() * w, horizon - rand() * h * 0.17, 2, 2);
    // Ground and road in perspective.
    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, '#0a0f1c'); ground.addColorStop(1, '#020306');
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, w, h - horizon);
    const roadAt = (z: number) => { const s = 1 / z; return { y: horizon + (h - horizon) * s * 0.9, half: w * 0.62 * s }; };
    ctx.fillStyle = '#0c0f17';
    ctx.beginPath(); ctx.moveTo(vx - 2, horizon); ctx.lineTo(vx + 2, horizon); ctx.lineTo(vx + w * 0.62 / 0.9 * 1.1, h); ctx.lineTo(vx - w * 0.62 / 0.9 * 1.1, h); ctx.fill();
    const scroll = (t * 2.6) % 1;
    for (let i = 0; i < 26; i++) {
      const z = 0.9 + (i - scroll) * 0.9;
      if (z < 0.95) continue;
      const a = roadAt(z), b = roadAt(z + 0.38);
      for (const lane of [-0.5, 0, 0.5]) {
        ctx.strokeStyle = 'rgba(235, 240, 255, .5)';
        ctx.lineWidth = Math.max(1, 5 / z);
        ctx.beginPath(); ctx.moveTo(vx + a.half * lane, a.y); ctx.lineTo(vx + b.half * lane, b.y); ctx.stroke();
      }
      // Sodium street lights on both sides.
      if (i % 3 === 0) for (const side of [-1, 1]) {
        const x = vx + a.half * 1.15 * side, top = a.y - h * 0.55 / z;
        ctx.strokeStyle = 'rgba(16, 20, 32, .95)'; ctx.lineWidth = Math.max(1, 4 / z);
        ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x, top); ctx.lineTo(x - side * a.half * 0.12, top); ctx.stroke();
        const glow = ctx.createRadialGradient(x - side * a.half * 0.12, top, 0, x - side * a.half * 0.12, top, 40 / z);
        glow.addColorStop(0, 'rgba(255, 200, 120, .95)'); glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = glow; ctx.fillRect(x - side * a.half * 0.12 - 40 / z, top - 40 / z, 80 / z, 80 / z);
      }
    }
    // Light trails along the lanes.
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const lane = -0.75 + (i % 4) * 0.5, phase = (t * (0.35 + (i % 3) * 0.12) + i * 0.37) % 1;
      const z0 = 1 + phase * 9, a = roadAt(z0), b = roadAt(z0 + 2.4);
      const trail = ctx.createLinearGradient(vx + a.half * lane, a.y, vx + b.half * lane, b.y);
      trail.addColorStop(0, i % 2 ? 'rgba(255, 40, 50, .75)' : 'rgba(255, 245, 230, .55)'); trail.addColorStop(1, 'rgba(255, 60, 40, 0)');
      ctx.strokeStyle = trail; ctx.lineWidth = Math.max(1.5, 7 / z0);
      ctx.beginPath(); ctx.moveTo(vx + a.half * lane, a.y); ctx.lineTo(vx + b.half * lane, b.y); ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const y = (i * 97.3 + t * 900 * (0.6 + (i % 5) * 0.2)) % h, len = 80 + (i % 7) * 40;
      const x = (i * 211.7 + t * 1500) % (w + len) - len;
      ctx.fillStyle = 'rgba(200, 220, 255, .06)'; ctx.fillRect(x, y, len, 1.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.95);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,4,.8)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  }

  // ---------- licence, mode ----------
  function buildLicense(): string {
    const keys = GRID.map((key, index) => `<button class="cab-key${key.length > 1 ? ' wide' : ''}" data-i="${index}">${key === ' ' ? '␣' : key}</button>`).join('');
    return frame(`
      <div class="cab-card" data-r="card">
        <div class="cab-card-head"><span>DRIVER'S LICENSE</span><em>運転免許証</em></div>
        <div class="cab-card-body">
          <div class="cab-card-chip" aria-hidden="true"><i></i></div>
          <div class="cab-card-fields">
            <small>NAME</small><strong class="cab-card-name" data-r="cardName"></strong>
            <small>HI-SCORE</small><b>${pad(host.bestScore())}</b>
          </div>
          <div class="cab-card-class"><small>CLASS</small><b>${licenseClass(host.bestScore())}</b></div>
        </div>
        <div class="cab-card-foot"><span>C → B → A → S</span><span>25,000 · 60,000 · 100,000 PTS</span></div>
      </div>
      <div class="cab-entry">
        <div class="cab-entry-cap"><b>NAME ENTRY</b><em>名前入力</em></div>
        <div class="cab-slots" data-r="name"></div>
        <div class="cab-grid">${keys}</div>
        <p class="cab-hint">Type or select letters. <b>END</b> confirms · <b>BACKSPACE</b> deletes · <b>ESC</b> goes back.</p>
      </div>`, 'cab-license');
  }

  function buildSelection(): string {
    const modes = screen === 'mode';
    const available = host.battleAvailable();
    const options = modes
      ? MODES.map(item => ({ ...item, unavailable: item.id === 'story' && !available }))
      : GAMES.map(item => ({ ...item, label: GAME_LABEL[item.id], unavailable: isDuelGame(item.id) && !available }));
    const cards = options.map(({ id, label, text, unavailable }, index) =>
      `<button type="button" class="cab-selection-card${modes ? ' cab-mode' : ''}" ${modes ? 'data-mode' : 'data-game'}="${id}" data-selection-index="${index}" aria-labelledby="selection-name-${id}" aria-describedby="selection-caption-${id}">
        <span id="selection-name-${id}" class="cab-selection-name">${label}</span>
        <span class="cab-selection-photo">
          <img src="assets/ui/modes/${modes ? 'mode' : 'game'}-${id}.webp" fetchpriority="${index === cursor ? 'high' : 'auto'}" width="960" height="540" alt="" draggable="false">
          <span id="selection-caption-${id}" class="cab-selection-caption" lang="pt-BR">${unavailable ? 'Requer o modelo de física completo.' : text}</span>
        </span>
      </button>`).join('');
    return frame(`<div class="cab-selection-deck" role="group" aria-label="${modes ? 'Modules' : 'Arcade games'}">
        ${cards}
        <button type="button" class="cab-chev prev" data-wheel-step="-1" aria-label="${modes ? 'Previous module' : 'Previous game'}"><i></i></button>
        <button type="button" class="cab-chev next" data-wheel-step="1" aria-label="${modes ? 'Next module' : 'Next game'}"><i></i></button>
      </div>${steeringWheelHtml()}${pedalHtml('brake')}${pedalHtml('accel')}`, 'cab-wheel-body');
  }

  function layoutSelection(): void {
    const cards = qa('[data-selection-index]');
    const moveFocus = cards.includes(document.activeElement as HTMLElement);
    for (const [index, card] of cards.entries()) {
      let slot = (index - cursor + cards.length) % cards.length;
      if (slot > cards.length / 2) slot -= cards.length;
      const selected = slot === 0;
      card.dataset.slot = String(slot);
      card.style.setProperty('--slot', String(slot));
      card.classList.toggle('selected', selected);
      card.classList.toggle('parked', Math.abs(slot) > 1);
      card.tabIndex = selected ? 0 : -1;
      card.setAttribute('aria-pressed', String(selected));
      if (Math.abs(slot) > 1) card.setAttribute('aria-hidden', 'true');
      else card.removeAttribute('aria-hidden');
    }
    if (moveFocus) cards[cursor]?.focus({ preventScroll: true });
  }

  /** The screens with the cabinet's steering wheel. */
  function onCockpit(): boolean {
    return screen === 'arcade' || screen === 'mode' || screen === 'maker' || screen === 'setup' || screen === 'course' || screen === 'story' || difficultyWheel();
  }

  /** A move on the wheel screen: the wheel swings that way, the arrow on that side flashes, light runs along the rim. */
  function turnWheel(direction: number): void {
    if (!direction) return;
    lastTurn = Math.sign(direction);
    // R333: no kick on the wheel (it shook between the options): a move only lights the rim's sweep, the arrow and the
    // chevron on its side; the wheel itself turns with the live input alone.
    const node = q('[data-r="wheel"]');
    if (!node) return;
    for (const name of ['go-l', 'go-r']) node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(direction < 0 ? 'go-l' : 'go-r');
    const chevron = q(direction < 0 ? '.cab-chev.prev' : '.cab-chev.next');
    if (chevron) { chevron.classList.remove('go'); void chevron.offsetWidth; chevron.classList.add('go'); }
  }

  /** Pedal key in the glyphs of the device in use (↑ / ↓, RT / LT, R2 / L2). */
  function pedalKey(kind: 'accel' | 'brake'): string {
    const style = host.padStyle();
    if (style === 'keyboard') return kind === 'accel' ? '↑' : '↓';
    return style === 'playstation' ? (kind === 'accel' ? 'R2' : 'L2') : (kind === 'accel' ? 'RT' : 'LT');
  }

  /** A pedal press: it sinks and lights while held and acts once on the way down (accelerator decides, brake goes back). */
  function stepPedal(kind: 'accel' | 'brake', value: number, action: () => void): void {
    const state = pedals[kind];
    const down = value >= 0.6;
    if (value < 0.2) state.armed = true;
    if (down === state.down) return;
    state.down = down;
    q(`[data-r="${kind}Pedal"]`)?.classList.toggle('pressed', down);
    if (down && state.armed && !locked) { state.armed = false; action(); }
  }

  /** Every frame on the cockpit screens (onCockpit): the wheel's spring, its LEDs and glow, and the two pedals. */
  function stepCockpit(dt: number): void {
    const node = q('[data-r="wheel"]');
    if (!node) return;
    const steer = wheelDrag ? wheelDrag.steer : host.steer();
    let angle: number;
    if (reducedMotion()) { wheel.velocity = 0; angle = wheel.angle = Math.max(-1, Math.min(1, steer)) * WHEEL.maxAngle; }
    else angle = stepWheel(wheel, steer, dt);
    const shown = angle.toFixed(1);
    if (shown !== wheelShown) {
      wheelShown = shown;
      node.style.setProperty('--steer', `${shown}deg`);
      // R318 leaned the MODE SELECT's ring of medallions with the wheel (and R312 the game cards): R321/R333 took the
      // lean out, nothing on the wheel screens sways between the options.
    }
    const spin = Math.min(1, Math.abs(wheel.velocity) / 520).toFixed(2);
    if (spin !== spinShown) { spinShown = spin; node.style.setProperty('--spin', spin); }
    const leds = wheelLeds(angle);
    const lit = `${leds.side}:${leds.count}`;
    if (lit !== ledShown) {
      ledShown = lit;
      const half = WHEEL.leds / 2;
      for (const led of qa('.cw-led')) {
        const index = Number(led.dataset.led);
        led.classList.toggle('on', leds.side > 0 ? index >= half && index < half + leds.count : leds.side < 0 ? index < half && index >= half - leds.count : false);
      }
      node.dataset.turn = String(leds.side);
    }
    // On Transmission Select the vertical inputs move between the two rows.
    if (screen !== 'setup') {
      stepPedal('accel', host.throttle(), confirm);
      stepPedal('brake', host.brake(), back);
    }
  }

  // ---------- rival (R204, R211) ----------

  /** RIVAL SELECT: a carousel of the rivals (face, car, level, WIN stamp) and the chosen one's board. */
  function buildRivals(): string {
    const wins = host.rivalWins();
    const cards = rivalList().map((rival, index) => {
      const car = rivalCar(rival);
      return `<li class="cab-cc cab-rival-card${rival.level === 'X' ? ' boss' : ''}" data-i="${index}" data-confirm="1" data-rival="${rival.id}" style="--i:${index};--rival:${rivalAccent(rival)}">
        <span class="cab-cc-art"><span class="cab-rival-face" data-face-slot="${index}"></span><img alt="" loading="lazy" decoding="async" draggable="false" data-thumb="${car.id}"></span>
        <span class="cab-cc-tag">LV ${rival.level}${wins.has(rival.id) ? ' · WIN' : ''}</span>
        <span class="cab-cc-label"><em>${escape(rival.nick)}</em><b class="cab-rival-model">${escape(car.short)}</b></span>
        ${wins.has(rival.id) ? '<i class="cab-rival-stamp">WIN</i>' : ''}
      </li>`;
    }).join('');
    return frame(`<ul class="cab-ring cab-list cab-rival-ring">${cards}</ul>
      <section class="cab-board cab-float-card cab-rival-board">
        <header class="cab-board-head"><b data-r="rivalNick"></b><em data-r="rivalJp"></em></header>
        <div class="cab-rival-main"><span data-r="rivalFace"></span>
          <dl class="cab-facts" data-r="rivalFacts"></dl></div>
        <p class="cab-board-text" data-r="rivalQuote"></p>
      </section>`, 'cab-rival-body');
  }

  // ---------- circuit ----------
  function circuitFacts(circuit: CircuitConfig): { drop: number; lanes: number; top: number; deep: number } {
    const cached = FACTS.get(circuit);
    if (cached) return cached;
    const track = circuit.track();
    let top = -Infinity, bottom = Infinity;
    for (let d = 0; d <= circuit.profile.length; d += 50) { const y = track.elevation(d); top = Math.max(top, y); bottom = Math.min(bottom, y); }
    const facts = { drop: Math.round(top - bottom), lanes: circuit.lanes.length, top: Math.round(top - (circuit.seaLevel ?? 0)), deep: Math.round((circuit.streetLevel ?? 0) - bottom) };
    FACTS.set(circuit, facts);
    return facts;
  }

  function buildTrack(): string {
    const plates = circuitChoices().map((circuit, index) => `<li class="cab-plate cab-track cab-cc" data-i="${index}" data-confirm="1" data-circuit="${circuit.id}">
        <span class="cab-cc-art"><img class="cab-track-shot" data-shot="${circuitShot(circuit.id)}" alt="" draggable="false" decoding="async"></span>
        <span class="cab-cc-label"><b>${escape(circuit.name)}</b></span>
      </li>`).join('');
    return frame(`<ul class="cab-ring cab-list">${plates}</ul>
      <button class="cab-track-arrow prev" type="button" data-track-step="-1" aria-label="Circuito anterior"></button>
      <button class="cab-track-arrow next" type="button" data-track-step="1" aria-label="Próximo circuito"></button>
      <section class="cab-track-board" aria-live="polite">
        <div class="cab-track-info">
          <div class="cab-track-category"><span data-r="trackTag"></span><span data-r="trackIndex"></span></div>
          <h3 data-r="trackName"></h3><p class="cab-track-place" data-r="trackPlace"></p>
          <p class="cab-track-text" data-r="trackText"></p>
          <dl class="cab-facts" data-r="trackFacts"></dl>
          <div class="cab-track-profile" role="img" aria-label="Perfil de elevação"><svg viewBox="0 0 240 30" preserveAspectRatio="none" aria-hidden="true"><path data-r="trackElevation"/></svg></div>
        </div>
        <div class="cab-track-map" role="img" data-r="mapFigure"><canvas width="${MAP_WIDTH}" height="${MAP_HEIGHT}" aria-hidden="true"></canvas>
          <svg viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" aria-hidden="true"></svg></div>
      </section>`, 'cab-track-body');
  }

  function buildTime(): string {
    const circuit = circuitChoices()[trackIndex];
    return frame(`<img class="cab-time-scene" src="${circuitTimeShot(circuit.id, TIMES_OF_DAY[cursor])}" alt="" draggable="false">
      <section class="cab-time-panel" aria-label="Horário da corrida">
      <h3>${escape(circuit.name)}</h3>
      <div class="cab-time-choices">${TIMES_OF_DAY.map((time, index) =>
        `<button type="button" data-i="${index}" data-lighting="${time}"><img src="${circuitTimeShot(circuit.id, time)}" alt="" draggable="false"><span>${TIME_OF_DAY_LABELS[time]}</span></button>`).join('')}</div>
    </section>`);
  }

  // ---------- course ----------
  const wheelControls = () => steeringWheelHtml() + pedalHtml('brake') + pedalHtml('accel');
  function wheelChoices(items: readonly { label: string; note: string }[]) {
    return frame(`<div class="cab-drive-choices">${items.map(({ label, note }, i) =>
      `<button type="button" data-drive-choice="${i}"><b>${escape(label)}</b><small>${escape(note)}</small></button>`).join('')}</div>${wheelControls()}`, 'cab-drive-body cab-wheel-body');
  }

  function trafficChoices() {
    const courses = circuitCourses();
    return isBattle() && CIRCUIT.trafficScale === 0 ? courses.slice(0, 1) : courses;
  }

  function trafficLabel(level: number): string {
    if (CIRCUIT.trafficScale === 0) return level ? `Nível ${level}` : 'Livre';
    return ['Livre', 'Leve', 'Moderado', 'Intenso', 'Extremo'][level];
  }

  function buildCourse(): string {
    const choices = trafficChoices();
    return frame(`<section class="cab-traffic-dial" aria-label="Tráfego">
      <strong data-r="trafficName" aria-live="polite"></strong><small data-r="trafficDetail"></small>
      <div class="cab-drive-choices">${choices.map((course, i) => `<button type="button" data-drive-choice="${i}"><i></i><b>${escape(trafficLabel(course.level))}</b></button>`).join('')}</div>
    </section>${wheelControls()}`, 'cab-drive-body cab-wheel-body');
  }

  function buildStory(): string {
    return frame(`<button class="cab-episode" type="button" data-episode>
      <span class="cab-episode-art"><img data-r="episodePhoto" alt=""><span data-r="episodeFace"></span></span><div><small data-r="chapter"></small><h3 data-r="episodeTitle"></h3>
      <b data-r="episodeRival"></b><p data-r="episodeText"></p><strong data-r="episodeStatus"></strong></div>
    </button>${wheelControls()}`, 'cab-drive-body cab-wheel-body');
  }

  // ---------- maker ----------
  /**
   * Maker select: a looping carousel of tall cards. The chosen maker sits in the middle; the others line up on
   * both sides and the ones that do not fit wait off screen, sliding in as you move. Past the last maker comes the
   * first again (and the other way round).
   */
  function buildMaker(): string {
    const cards = makers().map((brand, index) => {
      const count = garage().filter(car => car.brand === brand).length;
      return `<li class="cab-maker" data-mk="${index}" data-brand="${brand.toLowerCase()}">
        <button type="button" class="cab-maker-sign" aria-label="${escape(brand)}">
          <span class="cab-maker-plate" aria-hidden="true">${brandMark(brand)}</span>
          <span class="cab-maker-caption">${escape(brand.toUpperCase())} · ${escape(MAKER_INFO[brand]?.country ?? '')} · ${count} ${count === 1 ? 'CAR' : 'CARS'}</span>
        </button></li>`;
    }).join('');
    // R324: the makers in the middle of the screen and, under them, the wheel and the pedals of the ARCADE MODE.
    return frame(`<div class="cab-maker-carousel">
        <button type="button" class="cab-arrow prev" data-maker-step="-1" aria-label="Previous manufacturer"></button>
        <ul class="cab-maker-ring">${cards}</ul>
        <button type="button" class="cab-arrow next" data-maker-step="1" aria-label="Next manufacturer"></button>
      </div>
      ${steeringWheelHtml()}${pedalHtml('brake')}${pedalHtml('accel')}`, 'cab-maker-body cab-wheel-body');
  }

  /**
   * Carousel slots: each card's offset from the chosen one (−n/2..n/2, wrapping), for the CSS to place it; a
   * card leaving one end re-enters at the other without flying across the row.
   */
  function layoutRing(selector: string, chosen: number): void {
    const items = qa(selector);
    const count = items.length;
    items.forEach((item, index) => {
      let offset = ((index - chosen) % count + count) % count;
      if (offset > count / 2) offset -= count;
      const previous = item.dataset.slot === undefined ? offset : Number(item.dataset.slot);
      if (Math.abs(offset - previous) > count / 2) {
        item.classList.add('jump');
        requestAnimationFrame(() => requestAnimationFrame(() => item.classList.remove('jump')));
      }
      item.dataset.slot = String(offset);
      item.style.setProperty('--slot', String(offset));
      item.style.setProperty('--dist', String(Math.abs(offset)));
      item.classList.toggle('selected', offset === 0);
      item.classList.toggle('far', Math.abs(offset) > 2);
    });
  }

  function layoutMakers(): void {
    layoutRing('.cab-maker', makerIndex);
  }

  // ---------- car ----------
  /** The chosen manufacturer's showroom and its cars, ordered by power. */
  function buildCar(): string {
    // R313: over each card the model's short name (F40, F1 LM), plain letters with no box.
    const cards = carList().map((car, index) => `<button class="cab-strip-card cab-cc" data-car="${index}" data-brand="${car.brand.toLowerCase()}" aria-label="${escape(carTitle(car))} · ${car.powerPs} PS">
        <span class="cab-strip-name">${escape(car.short)}</span>
        <span class="cab-cc-art"><img alt="" loading="lazy" decoding="async" draggable="false" data-thumb="${car.id}"></span>
        <span class="cab-cc-tag">${escape(host.personality(car.id).year)}</span>
        <span class="cab-cc-label"><em>${escape(car.brand.toUpperCase())}</em><b>${escape(car.name)}</b></span>
      </button>`).join('');
    return frame(`
      ${taxiMode() ? '' : '<button type="button" class="cab-return-maker" data-return-maker>‹ MAKER SELECT</button>'}
      <aside class="cab-spec">
        <div class="cab-spec-top"><span class="cab-spec-plate" data-r="plate"></span><span class="cab-spec-country" data-r="country"></span></div>
        <h3 class="cab-spec-name" data-r="carName"></h3>
        <p class="cab-spec-line" data-r="carLine"></p>
        <ul class="cab-badges" data-r="badges"></ul>
        <div class="cab-spec-rating"><small>RATING<em>総合評価</em></small><b data-r="rating"></b></div>
        <div class="cab-stats" data-r="carSpecs"></div>
        <div class="cab-figs" data-r="figs"></div>
        <p class="cab-spec-text" data-r="carText"></p>
      </aside>
      <div class="cab-garage-paint"><div class="cab-paint" data-r="paint"></div></div>
      <button type="button" class="cab-car-chev prev" data-strip="-1" aria-label="Previous car"></button>
      <button type="button" class="cab-car-chev next" data-strip="1" aria-label="Next car"></button>
      <div class="cab-strip">
        <button class="cab-arrow prev" data-strip="-1" aria-label="Previous car"></button>
        <div class="cab-strip-view"><div class="cab-strip-track" data-r="strip">${cards}</div></div>
        <button class="cab-arrow next" data-strip="1" aria-label="Next car"></button>
      </div>`, 'cab-garage-body');
  }

  /** Wrap within the selected manufacturer. */
  function selectCar(index: number): void {
    const cars = carList();
    const car = cars[((index % cars.length) + cars.length) % cars.length];
    if (car.id === host.getCar()) return;
    host.setCar(car.id);
    host.playUi('cursor');
    render();
  }

  function renderGarage(): void {
    const car = currentCar();
    const info = host.personality(car.id);
    const index = garageIndex();
    // R320: the strip is a loop from edge to edge: every card sits at its offset from the chosen one (wrapping, so the
    // last cars come before the first), the chosen one in the middle; the CSS places it there. A card that wraps round
    // jumps without a transition, and only the ones near enough to be seen are drawn.
    // Its slot fits a whole number of cards in each half of the screen (src/ui/stripLayout.ts), so the edges always cut
    // a card in half.
    const layout = stripLayout(innerWidth, innerHeight);
    q('.cab-strip')?.style.setProperty('--strip-step', layout.step.toFixed(3));
    const cards = qa('.cab-strip-card');
    const count = cards.length;
    cards.forEach((card, i) => {
      let offset = ((i - index) % count + count) % count;
      if (offset > count / 2) offset -= count;
      const previous = card.dataset.slot === undefined ? null : Number(card.dataset.slot);
      if (previous === null || Math.abs(offset - previous) > layout.shown) {
        card.classList.add('jump');
        requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('jump')));
      }
      if (previous !== offset) { card.dataset.slot = String(offset); card.style.setProperty('--slot', String(offset)); }
      card.classList.toggle('selected', offset === 0);
      card.classList.toggle('near', Math.abs(offset) === 1);
      card.classList.toggle('far', Math.abs(offset) > layout.shown);
    });
    for (const image of qa('.cab-strip-card img[data-thumb]') as unknown as HTMLImageElement[]) {
      if (image.getAttribute('src') || image.closest('.far')) continue;
      const source = host.thumbnail(image.dataset.thumb!);
      if (source) image.src = source;
    }
    const nameNode = q('[data-r="carName"]');
    if (nameNode && nameNode.dataset.car !== car.id) {
      nameNode.dataset.car = car.id;
      nameNode.textContent = car.name.toUpperCase();
      nameNode.classList.toggle('long', car.name.length > 11);
      const board = q('.cab-spec');
      board?.classList.remove('swap'); void board?.offsetWidth; board?.classList.add('swap');
      const makerInfo = MAKER_INFO[car.brand];
      setHtml('plate', brandMark(car.brand));
      q('[data-r="plate"]')?.setAttribute('data-brand', car.brand.toLowerCase());
      setText('country', makerInfo ? `${makerInfo.country} · ${makerInfo.jp}` : '');
      setText('carLine', `${car.powerPs} PS · ${info.line.replace(/\b\d[\d,]* PS · ?/i, '')}`);
      setHtml('badges', [info.year, ...car.subtitle.split(' · '), `${car.gears} MARCHAS`].map(badge => `<li>${escape(badge)}</li>`).join(''));
      setText('rating', String(carRating(car)));
      setHtml('carSpecs', carStats(car).map(stat => {
        const lit = Math.round(stat.value);
        return `<div class="cab-stat"><span>${stat.label}<small>${stat.jp}</small></span><b>${decimal(stat.value)}</b><i class="cab-segs">${Array.from({ length: 10 }, (_, i) => `<u class="${i < lit ? 'on' : ''}" style="--s:${i}"></u>`).join('')}</i></div>`;
      }).join(''));
      setHtml('figs', `<span><b>${car.maxSpeed}</b>KM/H</span><span><b>${car.shiftRpm.toLocaleString('en-US')}</b>RPM</span><span><b>${car.length.toFixed(2)}</b>M</span>`);
      setText('carText', info.handling);
    }
    renderPaint(car);
    host.setView({ shot: 'turntable' });
  }

  /**
   * Paint panel (R252): a vertical stack of slanted colour chips, the factory colour on top, "BODY COLOR" written up
   * its side; ↑ / ↓ walk it, a click picks a chip. Past `PAINT_VISIBLE` chips the stack scrolls with the choice, and
   * ▲ / ▼ show (and step) when there are more colours above or below.
   */
  function renderPaint(car: CarConfig): void {
    const node = q('[data-r="paint"]');
    if (!node) return;
    if (car.fixedPaint) {
      if (node.dataset.car !== car.id) {
        node.dataset.car = car.id;
        node.innerHTML = '<span class="cab-paint-cap">FACTORY LIVERY<em>純正仕様</em></span>';
      }
      return;
    }
    const choices = paintChoices(car);
    const saved = host.getPaint(car.id);
    const index = Math.max(0, choices.findIndex(choice => (choice?.color ?? null) === saved));
    if (node.dataset.car !== car.id) {
      node.dataset.car = car.id;
      node.innerHTML = `<div class="cab-paint-stack"><span class="cab-paint-cap">BODY COLOR<em>カラー</em></span><div class="cab-paint-col">`
        + `<button class="cab-paint-more up" data-paint-step="-1" aria-label="Previous color"></button>`
        + `<div class="cab-paint-view"><div class="cab-paint-list" data-r="paintList">${choices.map((choice, i) =>
          `<button class="cab-swatch${choice ? '' : ' factory'}" data-paint="${i}" style="--paint:${choice?.color ?? car.color}" title="${choice ? escape(choice.name) : 'FACTORY PAINT'}"></button>`).join('')}</div></div>`
        + `<button class="cab-paint-more down" data-paint-step="1" aria-label="Next color"></button></div></div><b class="cab-paint-name" data-r="paintName"></b>`;
      node.querySelectorAll<HTMLElement>('[data-paint]').forEach(button => button.addEventListener('click', () => setPaintIndex(car, Number(button.dataset.paint))));
      node.querySelectorAll<HTMLElement>('[data-paint-step]').forEach(button => button.addEventListener('click', () => cyclePaint(Number(button.dataset.paintStep))));
    }
    node.querySelectorAll<HTMLElement>('[data-paint]').forEach(button => button.classList.toggle('selected', Number(button.dataset.paint) === index));
    const top = paintWindow(index, choices.length);
    node.style.setProperty('--paint-shown', String(Math.min(PAINT_VISIBLE, choices.length)));
    q('[data-r="paintList"]')?.style.setProperty('--scroll', String(top));
    node.querySelector('.cab-paint-more.up')?.classList.toggle('on', top > 0);
    node.querySelector('.cab-paint-more.down')?.classList.toggle('on', top + PAINT_VISIBLE < choices.length);
    const choice: Paint | null = choices[index] ?? null;
    setText('paintName', choice ? `${choice.name} · ${choice.jp}` : 'FACTORY PAINT');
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
    if (car.fixedPaint) return;
    const choices = paintChoices(car);
    const saved = host.getPaint(car.id);
    const index = Math.max(0, choices.findIndex(choice => (choice?.color ?? null) === saved));
    setPaintIndex(car, index + step);
  }

  // ---------- transmission select, options ----------
  function buildSetup(): string {
    const car = currentCar();
    const battle = isBattle();
    const rival = battle ? rivalById(host.rival.get()) : null;
    return frame(`
      <div class="cab-summary"><span>${escape(CIRCUIT.name)} · ${host.gameType.get() === 'laps' ? '3 LAPS' : escape(circuitCourses()[courseIndex].name)}${rival ? ` · ${GAME_LABEL[host.gameType.get()]} VS ${escape(rival.nick)}` : host.gameType.get() === 'heart' ? ' · TAXI RUSH' : ''}</span><b>${escape(car.brand.toUpperCase())} ${escape(car.name.toUpperCase())}</b></div>
      <div class="cab-setup-rows">
        <div class="cab-setup-row cab-transmission" data-row="0" style="--i:0">
          <div class="cab-choice"><button data-choice="auto"><b>AT</b><small>AUTOMATIC</small></button><button data-choice="manual"><b>MT</b><small>MANUAL</small></button></div>
        </div>
        <button type="button" class="cab-start" data-row="${startRow}" style="--i:${startRow}"><b data-r="startLabel">START</b><small data-r="startNote">${escape(CIRCUIT.name)}</small></button>
      </div>${steeringWheelHtml()}`, 'cab-setup-body cab-wheel-body');
  }

  function buildDuelSettings(): string {
    if (difficultyWheel()) return wheelChoices(DIFFICULTIES.map(value => DIFFICULTY_TEXT[value]));
    return frame(`<div class="cab-setup-rows">
      <div class="cab-setup-row" data-row="0" style="--i:0">
        <span class="cab-setup-label">DIFFICULTY<small>難易度</small></span>
        <div class="cab-choice cab-choice-3">${DIFFICULTIES.map(value => `<button type="button" data-choice="${value}" data-set="difficulty"><b>${DIFFICULTY_TEXT[value].label}</b><small>${DIFFICULTY_TEXT[value].note}</small></button>`).join('')}</div>
      </div>
      ${host.gameType.get() === 'laps' ? '' : `<div class="cab-setup-row" data-row="1" style="--i:1">
        <span class="cab-setup-label">DISTANCE<small>距離</small></span>
        <div class="cab-choice cab-choice-3">${BATTLE_DISTANCES.map(value => `<button type="button" data-choice="${value}" data-set="distance"><b>${DISTANCE_TEXT[value].label}</b><small>${DISTANCE_TEXT[value].note}</small></button>`).join('')}</div>
      </div>`}
      <button type="button" class="cab-start" data-row="${duelNextRow()}" style="--i:${duelNextRow()}"><b>NEXT</b></button>
    </div>`, 'cab-setup-body cab-setup-duel');
  }

  type OptionRow = { key: OptionKey; options: () => string[]; index: () => number; choose: (index: number) => void };
  /** A SONS channel as an options row (R265), in ten steps like the pause menu. */
  const volumeBars = Array.from({ length: 11 }, (_, level) => '■'.repeat(level) + '□'.repeat(10 - level));
  const volumeRow = (key: OptionKey, group: SoundGroup): OptionRow => ({
    key, options: () => volumeBars, index: () => Math.round(groupLevel(host.volumes.get(), group) * 10),
    choose: index => {
      host.volumes.set(groupVolumes(group, index / 10));
      if (group === 'music' && index > 0 && !host.music.get()) host.music.set(true);
    },
  });
  /** Every setting of OPTIONS, keyed like the shared texts (menuOptions.ts) so the pause shows the same names. */
  const OPTION_ROWS: Record<OptionKey, OptionRow> = {
    styleRank: { key: 'styleRank', options: () => ['HIDDEN', 'VISIBLE'], index: () => host.styleRank.get() ? 1 : 0, choose: index => host.styleRank.set(index === 1) },
    meter: { key: 'meter', options: () => METER_TYPES.map(type => METER_TYPE_LABELS[type]), index: () => Math.max(0, METER_TYPES.indexOf(host.meter.get())), choose: index => host.meter.set(METER_TYPES[index]) },
    carCamera: { key: 'carCamera', options: () => host.camera.labels, index: () => host.camera.get(), choose: index => host.camera.set(index) },
    cinematic: { key: 'cinematic', options: () => ['OFF', 'CINEMATIC'], index: () => host.cinematic.get() ? 1 : 0, choose: index => host.cinematic.set(index === 1) },
    cameraRoll: { key: 'cameraRoll', options: () => host.cameraRoll.labels, index: () => host.cameraRoll.get(), choose: index => host.cameraRoll.set(index) },
    padShiftUp: { key: 'padShiftUp', options: () => host.padGear.labels, index: () => host.padGear.get('shiftUp'), choose: index => host.padGear.set('shiftUp', index) },
    padShiftDown: { key: 'padShiftDown', options: () => host.padGear.labels, index: () => host.padGear.get('shiftDown'), choose: index => host.padGear.set('shiftDown', index) },
    rumble: { key: 'rumble', options: () => host.rumble.labels, index: () => host.rumble.get(), choose: index => host.rumble.set(index) },
    sound: { key: 'sound', options: () => ['OFF', 'ON'], index: () => host.sound.get() ? 1 : 0, choose: index => host.sound.set(index === 1) },
    radio: { key: 'radio', options: () => ['OFF', 'ON'], index: () => host.music.get() ? 1 : 0, choose: index => host.music.set(index === 1) },
    music: volumeRow('music', 'music'),
    cars: volumeRow('cars', 'cars'),
    effects: volumeRow('effects', 'effects'),
    // R335: three qualities, lightest first (LEVE, ALTA, ULTRA).
    quality: { key: 'quality', options: () => QUALITIES.map(each => QUALITY_LABEL[each]), index: () => QUALITIES.indexOf(host.quality.get()), choose: index => host.quality.set(QUALITIES[index] ?? 'high') },
    fullscreen: { key: 'fullscreen', options: () => ['NO', 'YES'], index: () => host.fullscreen.get() ? 1 : 0, choose: index => { if ((index === 1) !== host.fullscreen.get()) host.fullscreen.toggle(); } },
    // R344: the performance overlay (off, FPS, FPS + MS, COMPLETO) and its corner.
    perfOverlay: { key: 'perfOverlay', options: () => [...PERF_LEVELS], index: () => host.perf.level.get(), choose: index => host.perf.level.set(index) },
    perfCorner: { key: 'perfCorner', options: () => [...PERF_CORNERS], index: () => host.perf.corner.get(), choose: index => host.perf.corner.set(index) },
  };
  /** The rows of the open group (empty on the list of groups). */
  const groupRows = (): OptionRow[] => optionsGroup < 0 ? [] : GROUP_OPTIONS[OPTION_GROUPS[optionsGroup].id].map(key => OPTION_ROWS[key]);
  /** How many plates OPTIONS shows before BACK: the groups, or the settings of the open group. */
  const optionCount = () => optionsGroup < 0 ? OPTION_GROUPS.length : groupRows().length;
  function buildOptions(): string {
    const count = optionCount();
    const rows = optionsGroup < 0
      ? OPTION_GROUPS.map((group, index) => `<li class="cab-row cab-page" data-row="${index}" data-group="${group.id}" data-confirm="1" style="--i:${index}">${menuIconHtml(group.icon)}<span>${group.label}<small>${group.jp}</small></span><em><b>▶</b></em></li>`).join('')
      : groupRows().map((option, index) => {
        const text = OPTION_TEXT[option.key];
        return `<li class="cab-row" data-row="${index}" style="--i:${index}">${menuIconHtml(text.icon)}<span>${text.label}<small>${text.jp}</small></span><em><i class="cab-row-arrow">◀</i><b data-opt="${index}"></b><i class="cab-row-arrow">▶</i></em></li>`;
      }).join('');
    const back = PAUSE_TEXT.back;
    return frame(`<ul class="cab-rows">${rows}<li class="cab-row cab-row-back" data-row="${count}" data-back="1" data-confirm="1" style="--i:${count}">${menuIconHtml(back.icon)}<span>${back.label}<small>${back.jp}</small></span></li></ul>`, 'cab-options-body');
  }
  /** Opens a group, or goes back to the list of groups (-1) with the cursor on the group it came from. */
  function openOptionsGroup(next: number): void {
    const up = next < 0;
    transition(() => {
      if (!up) optionsGroupRow = row;
      optionsGroup = next;
      row = up ? optionsGroupRow : 0;
      built = null;
      render();
    }, up);
  }

  // ---------- CONTROLS (R336) ----------
  const draft = (): ControlDraft => ctl.draft ?? (ctl.draft = { device: host.controlSetup.device(), keyboard: host.controlSetup.bindings(), pad: host.controlSetup.padBindings() });
  const dirty = () => !!ctl.saved && !sameDraft(draft(), ctl.saved);
  function buildControls(): string {
    return frame(controlsBodyHtml({ draft: draft(), saved: ctl.saved ?? draft(), focus: ctl.focus, pad: ctl.pad, capturing: ctl.capturing }), 'cab-controls-body');
  }
  /** Opens CONTROLS on the keys in use: the draft is a copy until SALVAR. */
  function openControls(): void {
    ctl.draft = cloneDraft({ device: host.controlSetup.device(), keyboard: host.controlSetup.bindings(), pad: host.controlSetup.padBindings() });
    ctl.saved = cloneDraft(ctl.draft);
    ctl.focus = firstFocus(ctl.draft.device);
    ctl.capturing = false;
    ctl.leave = -1;
    ctl.note = { text: '', tone: '' };
    ctl.pad = host.controlSetup.connectedPad();
    ctl.padSeen = ctl.pad ? `${ctl.pad.kind}:${ctl.pad.id}` : '';
  }
  function ctlNote(text: string, tone: '' | 'ok' | 'warn' = ''): void { ctl.note = { text, tone }; }
  /** The other device on show (tabs, LB / RB, Q / E): the cards are built again. */
  function ctlDevice(device: SetupDevice): void {
    const current = draft();
    if (current.device === device) return;
    host.controlSetup.cancelCapture();
    ctl.draft = { ...current, device };
    if (ctl.focus.zone === 'cards') ctl.focus = firstFocus(device);
    ctlNote(device === ctl.saved?.device ? '' : `${DEVICE_TEXT[device].label} SELECTED · SAVE TO APPLY`);
    host.playUi('change');
    built = null;
    render();
  }
  /** The key or button now in a chip ("↑", "RT"), for the notes. */
  const ctlLabel = (device: SetupDevice, value: string | number) => device === 'keyboard' ? keyLabel(value as string) : padButtonLabel(value as number, padGlyphStyle(ctl.pad));
  /** Waits for the key or button of the chosen chip, then puts it in the draft, trading places with its owner. */
  async function ctlCapture(): Promise<void> {
    const focus = ctl.focus;
    if (focus.zone !== 'cards' || ctl.capturing) return;
    const device = draft().device;
    const action = cardsOf(device)[focus.index]?.action;
    if (!action) return;
    if (device === 'gamepad' && !host.controlSetup.connectedPad()) {
      host.playUi('error');
      ctlNote('CONNECT A CONTROLLER AND PRESS A BUTTON TO MAP IT', 'warn');
      render();
      return;
    }
    ctl.capturing = true;
    host.playUi('confirm');
    ctlNote(device === 'keyboard' ? `PRESS THE NEW KEY FOR ${actionName(device, action)} · ESC TO CANCEL` : `PRESS THE NEW BUTTON FOR ${actionName(device, action)} · ${padButtonLabel(9, padGlyphStyle(ctl.pad))} TO CANCEL`, 'warn');
    render();
    const value = device === 'keyboard' ? await host.controlSetup.captureKey() : await host.controlSetup.capturePad();
    ctl.capturing = false;
    if (screen !== 'controls' || draft().device !== device) { render(); return; }
    if (value === null) { host.playUi('cancel'); ctlNote('TROCA CANCELADA'); render(); return; }
    if (typeof value === 'string' && RESERVED_KEY.test(value)) { host.playUi('error'); ctlNote(`${keyLabel(value)} IS RESERVED BY THE BROWSER · CHOOSE ANOTHER KEY`, 'warn'); render(); return; }
    // R346: 1 (top row or numpad) is the coin slot's, anywhere in the game.
    if (typeof value === 'string' && COIN_KEY.test(value)) { host.playUi('error'); ctlNote(`${keyLabel(value)} INSERTS COINS · CHOOSE ANOTHER KEY`, 'warn'); render(); return; }
    const before = draft();
    const list: (string | number)[] = device === 'keyboard' ? before.keyboard[action as Action] : before.pad[action as PadAction];
    const old = list[focus.slot];
    const owners = (device === 'keyboard' ? Object.entries(before.keyboard) : Object.entries(before.pad)) as [Action | PadAction, (string | number)[]][];
    const owner = owners.find(([each, values]) => each !== action && values.includes(value))?.[0];
    const next = device === 'keyboard'
      ? assignKeySlot(before.keyboard, action as Action, focus.slot, value as string)
      : assignPadSlot(before.pad, action as PadAction, focus.slot, value as number);
    if (!next) {
      host.playUi('error');
      ctlNote(`${ctlLabel(device, value)} IS THE ONLY ${device === 'keyboard' ? 'KEY' : 'BUTTON'} FOR ${actionName(device, owner!)} · SWAP WITH AN OCCUPIED SLOT`, 'warn');
      render();
      return;
    }
    ctl.draft = device === 'keyboard' ? { ...before, keyboard: next as Bindings } : { ...before, pad: next as PadBindings };
    host.playUi('change');
    const label = ctlLabel(device, value);
    ctlNote(owner === undefined ? `${label} EM ${actionName(device, action)}`
      : old !== undefined ? `${label} EM ${actionName(device, action)} · ${ctlLabel(device, old)} FOI PARA ${actionName(device, owner)}`
      : `${label} SAIU DE ${actionName(device, owner)} E FOI PARA ${actionName(device, action)}`, 'ok');
    render();
    flashChip();
  }
  /** DEL or a right click: empties the chosen chip, unless it is the action's only key. */
  function ctlClear(): void {
    const focus = ctl.focus;
    if (focus.zone !== 'cards' || ctl.capturing) return;
    const current = draft();
    const action = cardsOf(current.device)[focus.index]?.action;
    if (!action) return;
    const next = current.device === 'keyboard' ? clearKeySlot(current.keyboard, action as Action, focus.slot) : clearPadSlot(current.pad, action as PadAction, focus.slot);
    if (!next) {
      const empty = !chipLabels(current, action, ctl.pad)[focus.slot];
      host.playUi('error');
      ctlNote(empty ? 'SLOT ALREADY EMPTY' : `${actionName(current.device, action)} NEEDS AT LEAST ONE ${current.device === 'keyboard' ? 'KEY' : 'BUTTON'}`, 'warn');
      render();
      return;
    }
    ctl.draft = current.device === 'keyboard' ? { ...current, keyboard: next as Bindings } : { ...current, pad: next as PadBindings };
    host.playUi('cancel');
    ctlNote(`CLEARED SLOT FOR ${actionName(current.device, action)}`);
    render();
  }
  function ctlSave(): void {
    const current = draft();
    host.controlSetup.save(current.keyboard, current.pad, current.device);
    ctl.saved = cloneDraft(current);
    host.playUi('confirm');
    ctlNote(`SALVO · ${DEVICE_TEXT[current.device].label} EM USO`, 'ok');
  }
  function ctlButton(index: number): void {
    const id = BUTTONS[index];
    if (id === 'save') { ctlSave(); render(); flashSelectedNow('.cab-ctl-button.selected'); return; }
    if (id === 'defaults') {
      ctl.draft = factoryDraft(draft());
      host.playUi('change');
      ctlNote(`${draft().device === 'keyboard' ? 'KEYBOARD' : 'CONTROLLER'} DEFAULTS RESTORED · SAVE TO APPLY`, 'ok');
      render();
      return;
    }
    if (id === 'guide') { host.playUi('confirm'); host.controlSetup.showTechniques(); return; }
    if (id === 'wheel') { host.playUi('confirm'); host.controlSetup.calibrateWheel(); return; }
    ctlLeave();
  }
  /** BACK / ESC: straight back to MODE SELECT, or first the question when something is not saved. */
  function ctlLeave(): void {
    if (ctl.leave >= 0) { ctl.leave = -1; host.playUi('cancel'); render(); return; }
    if (dirty()) { ctl.leave = 0; host.playUi('error'); render(); return; }
    host.playUi('cancel');
    goTo('mode', true);
  }
  function ctlLeaveChoice(index: number): void {
    const choice = LEAVE_CHOICES[index];
    ctl.leave = -1;
    if (choice === 'stay') { host.playUi('cancel'); render(); return; }
    if (choice === 'save') ctlSave(); else host.playUi('cancel');
    goTo('mode', true);
  }
  function ctlConfirm(): void {
    if (ctl.leave >= 0) { ctlLeaveChoice(ctl.leave); return; }
    const focus = ctl.focus;
    if (focus.zone === 'tabs') {
      ctlDevice(SETUP_DEVICES[focus.index]);
      ctl.focus = firstFocus(draft().device);
      render();
    } else if (focus.zone === 'buttons') ctlButton(focus.index);
    else void ctlCapture();
  }
  function ctlMove(edge: 'up' | 'down' | 'left' | 'right'): void {
    if (ctl.capturing) return;
    if (ctl.leave >= 0) {
      if (edge === 'left' || edge === 'right') { ctl.leave = (ctl.leave + (edge === 'left' ? -1 : 1) + LEAVE_CHOICES.length) % LEAVE_CHOICES.length; host.playUi('cursor'); render(); }
      return;
    }
    const before = ctl.focus;
    ctl.focus = moveFocus(before, edge, draft().device);
    // On the tabs ← → show the other device at once.
    if (before.zone === 'tabs' && ctl.focus.zone === 'tabs' && ctl.focus.index !== before.index) { ctlDevice(SETUP_DEVICES[ctl.focus.index]); return; }
    host.playUi('cursor');
    render();
  }
  /** Patches the screen: cursor, tabs, chips, note, SALVAR's unsaved mark, the question, the pad line. */
  function renderControls(): void {
    const current = draft();
    const focus = ctl.focus;
    for (const tab of qa('[data-ctl-tab]')) {
      const index = Number(tab.dataset.ctlTab);
      tab.classList.toggle('on', SETUP_DEVICES[index] === current.device);
      tab.classList.toggle('inuse', SETUP_DEVICES[index] === ctl.saved?.device);
      tab.classList.toggle('selected', focus.zone === 'tabs' && focus.index === index);
      tab.setAttribute('aria-selected', String(SETUP_DEVICES[index] === current.device));
    }
    const cards = cardsOf(current.device);
    for (const node of qa('.cab-ctl-card')) node.classList.toggle('selected', focus.zone === 'cards' && Number(node.dataset.ctlIndex) === focus.index);
    for (const chip of qa('[data-ctl-slot]')) {
      const index = Number(chip.dataset.ctlCard), slot = Number(chip.dataset.ctlSlot);
      const action = cards[index]?.action;
      if (!action) continue;
      const label = chipLabels(current, action, ctl.pad)[slot];
      const text = label || '—';
      const bold = chip.firstElementChild as HTMLElement | null;
      const selected = focus.zone === 'cards' && focus.index === index && focus.slot === slot;
      const shown = selected && ctl.capturing ? (current.device === 'keyboard' ? 'KEY?' : 'BUTTON?') : text;
      if (bold && bold.textContent !== shown) bold.textContent = shown;
      chip.classList.toggle('empty', !label);
      chip.classList.toggle('selected', selected);
      chip.classList.toggle('waiting', selected && ctl.capturing);
      // A key not saved yet shows as changed.
      const saved = ctl.saved ? chipLabels({ ...ctl.saved, device: current.device }, action, ctl.pad)[slot] : label;
      chip.classList.toggle('changed', saved !== label);
    }
    // The fixed controls follow the pad plugged in (START or OPTIONS, A / B or ✕ / ○).
    for (const chip of qa('[data-ctl-fixed]')) {
      const fixed = cards[Number(chip.dataset.ctlFixed)]?.fixed;
      const text = fixed ? fixedLabels(fixed, ctl.pad)[Number(chip.dataset.ctlPart)] ?? '' : '';
      const bold = chip.firstElementChild as HTMLElement | null;
      if (bold && bold.textContent !== text) bold.textContent = text;
    }
    for (const button of qa('[data-ctl-button]')) {
      const index = Number(button.dataset.ctlButton);
      button.classList.toggle('selected', focus.zone === 'buttons' && focus.index === index);
      if (BUTTONS[index] === 'save') button.classList.toggle('dirty', dirty());
    }
    const note = q('[data-r="ctlNote"]');
    const noteText = ctl.note.text || (dirty() ? 'UNSAVED CHANGES · SELECT SAVE TO APPLY' : current.device === 'keyboard' ? 'SELECT A SLOT AND PRESS THE NEW KEY' : 'SELECT A SLOT AND PRESS THE NEW BUTTON');
    if (note) {
      if (note.textContent !== noteText) note.textContent = noteText;
      note.dataset.tone = ctl.note.text ? ctl.note.tone : dirty() ? 'warn' : '';
    }
    const modal = q<HTMLElement>('[data-r="ctlModal"]');
    if (modal) {
      modal.hidden = ctl.leave < 0;
      for (const button of qa('[data-ctl-leave]')) button.classList.toggle('selected', Number(button.dataset.ctlLeave) === ctl.leave);
    }
    q('.cab-ctl')?.classList.toggle('capturing', ctl.capturing);
    renderPadLine();
  }
  function renderPadLine(): void {
    const status = padStatus(ctl.pad);
    setText('ctlPadText', status.text);
    const line = q('[data-r="ctlPad"]');
    line?.classList.toggle('on', status.on);
    line?.setAttribute('title', padName(ctl.pad));
  }
  /** The chip that just took a key blinks once. */
  function flashChip(): void {
    const chip = q('.cab-ctl-chip.selected');
    chip?.classList.remove('cab-tick'); void chip?.offsetWidth; chip?.classList.add('cab-tick');
  }
  function flashSelectedNow(selector: string): void {
    const node = q(selector);
    node?.classList.remove('cab-decide'); void node?.offsetWidth; node?.classList.add('cab-decide');
  }
  /** Mouse: a chip takes the next key or button (a right click empties it), tabs switch device, buttons act. */
  function bindControls(): void {
    for (const tab of qa('[data-ctl-tab]')) {
      const index = Number(tab.dataset.ctlTab);
      tab.addEventListener('mouseenter', () => { if (!locked && !ctl.capturing && ctl.leave < 0) { ctl.focus = { zone: 'tabs', index }; render(); } });
      tab.addEventListener('click', () => { if (locked || ctl.leave >= 0) return; ctl.focus = { zone: 'tabs', index }; ctlDevice(SETUP_DEVICES[index]); render(); });
    }
    for (const chip of qa('[data-ctl-slot]')) {
      const focus: Focus = { zone: 'cards', index: Number(chip.dataset.ctlCard), slot: Number(chip.dataset.ctlSlot) };
      chip.addEventListener('mouseenter', () => { if (!locked && !ctl.capturing && ctl.leave < 0) { ctl.focus = focus; render(); } });
      chip.addEventListener('click', () => { if (locked || ctl.leave >= 0) return; ctl.focus = focus; void ctlCapture(); });
      chip.addEventListener('contextmenu', event => { event.preventDefault(); if (locked || ctl.leave >= 0 || ctl.capturing) return; ctl.focus = focus; ctlClear(); });
    }
    for (const button of qa('[data-ctl-button]')) {
      const index = Number(button.dataset.ctlButton);
      button.addEventListener('mouseenter', () => { if (!locked && !ctl.capturing && ctl.leave < 0) { ctl.focus = { zone: 'buttons', index }; render(); } });
      button.addEventListener('click', () => { if (locked || ctl.leave >= 0) return; ctl.focus = { zone: 'buttons', index }; ctlButton(index); });
    }
    for (const button of qa('[data-ctl-leave]')) {
      const index = Number(button.dataset.ctlLeave);
      button.addEventListener('mouseenter', () => { if (ctl.leave >= 0) { ctl.leave = index; render(); } });
      button.addEventListener('click', event => { event.stopPropagation(); if (ctl.leave >= 0) ctlLeaveChoice(index); });
    }
  }

  const BUILDERS: Record<MenuScreen, () => string> = { title: buildTitle, license: buildLicense, mode: buildSelection, arcade: buildSelection, track: buildTrack, time: buildTime, course: buildCourse, story: buildStory, maker: buildMaker, car: buildCar, rival: buildRivals, 'duel-settings': buildDuelSettings, setup: buildSetup, options: buildOptions, controls: buildControls };

  const q = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector);
  const qa = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  const setText = (key: string, value: string) => { const node = q(`[data-r="${key}"]`); if (node && node.textContent !== value) node.textContent = value; };
  const setHtml = (key: string, value: string) => { const node = q(`[data-r="${key}"]`); if (node && node.innerHTML !== value) node.innerHTML = value; };

  /** Whole-route strip on the course board: the stages in alternating tones, checkpoints, start and goal. */
  function build(): void {
    root.dataset.screen = screen;
    root.classList.toggle('cab-flat-wheel', flatWheelScreen());
    root.innerHTML = BUILDERS[screen]();
    built = screen;
    drawnMap = -1;
    if (screen === 'mode') {
      for (const { id } of GAMES) {
        const photo = new Image();
        photo.fetchPriority = 'low';
        photo.src = `assets/ui/modes/game-${id}.webp`;
      }
    }
    if (screen === 'track') for (const button of qa('[data-track-step]')) {
      button.addEventListener('click', () => move(button.dataset.trackStep === '-1' ? 'left' : 'right'));
    }
    for (const button of qa('[data-drive-choice]')) button.addEventListener('click', () => {
      if (locked) return;
      const index = Number(button.dataset.driveChoice);
      const current = screen === 'course' ? courseIndex : DIFFICULTIES.indexOf(host.battleDifficulty.get());
      if (current === index) { confirm(); return; }
      turnWheel(index - current);
      if (screen === 'course') courseIndex = index;
      else host.battleDifficulty.set(DIFFICULTIES[index]);
      host.playUi('change');
      render();
    });
    q('[data-episode]')?.addEventListener('click', confirm);
    if (screen === 'controls') bindControls();
    if (screen === 'title') playTitleVideo();
    if (screen === 'car') {
      q('[data-return-maker]')?.addEventListener('click', back);
      q('.cab-strip')?.addEventListener('wheel', event => {
        event.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 140) return;
        wheelAt = now;
        move(event.deltaY + event.deltaX > 0 ? 'right' : 'left');
      }, { passive: false });
      for (const card of qa('.cab-strip-card')) card.addEventListener('click', () => {
        const index = Number(card.dataset.car);
        if (index === garageIndex()) confirm(); else selectCar(index);
      });
      for (const button of qa('[data-strip]')) button.addEventListener('click', () => move(Number(button.dataset.strip) < 0 ? 'left' : 'right'));
    }
    if (screen === 'maker') {
      // Click a side card to bring it to the middle, click the middle one to confirm; arrows and the wheel slide.
      for (const card of qa('.cab-maker')) card.addEventListener('click', () => {
        const index = Number(card.dataset.mk);
        if (index === makerIndex) confirm();
        else { turnWheel(Math.sign(Number(card.dataset.slot ?? index - makerIndex)) || 1); selectMaker(index); host.playUi('cursor'); render(); }
      });
      for (const button of qa('[data-maker-step]')) button.addEventListener('click', () => move(Number(button.dataset.makerStep) < 0 ? 'left' : 'right'));
      q('.cab-maker-carousel')?.addEventListener('wheel', event => {
        event.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 140) return;
        wheelAt = now;
        move(event.deltaY + event.deltaX > 0 ? 'right' : 'left');
      }, { passive: false });
    }
    if (onCockpit()) {
      // The wheel: drag it to turn (let go past a third of the lock and the selection moves that way), click a side of it
      // or an arrow to move once; a pedal click decides or goes back; over the card the mouse wheel moves and a click
      // decides.
      const turn = q('.cab-wheel-turn');
      turn?.addEventListener('pointerdown', event => {
        if (locked) return;
        const box = turn.getBoundingClientRect();
        wheelDrag = { x: event.clientX, radius: box.width / 2.2, steer: 0, moved: false };
        turn.setPointerCapture(event.pointerId);
      });
      turn?.addEventListener('pointermove', event => {
        if (!wheelDrag) return;
        const dx = event.clientX - wheelDrag.x;
        if (Math.abs(dx) > 6) wheelDrag.moved = true;
        wheelDrag.steer = Math.max(-1, Math.min(1, dx / wheelDrag.radius));
      });
      const release = (event: PointerEvent) => {
        if (!wheelDrag) return;
        const drag = wheelDrag;
        wheelDrag = null;
        if (locked) return;
        const box = turn!.getBoundingClientRect();
        const direction = drag.moved ? (Math.abs(drag.steer) > 0.33 ? Math.sign(drag.steer) : 0) : (event.clientX < box.left + box.width / 2 ? -1 : 1);
        if (direction) move(direction < 0 ? 'left' : 'right');
      };
      turn?.addEventListener('pointerup', release);
      turn?.addEventListener('pointercancel', () => { wheelDrag = null; });
      for (const arrow of qa('[data-wheel-step]')) arrow.addEventListener('click', () => move(Number(arrow.dataset.wheelStep) < 0 ? 'left' : 'right'));
      for (const pedal of qa('[data-pedal]')) pedal.addEventListener('click', () => {
        if (locked) return;
        pedal.classList.add('pressed');
        later(160, () => pedal.classList.remove('pressed'));
        if (pedal.dataset.pedal === 'accel') confirm(); else back();
      });
      // Scrolling over the cards turns the wheel.
      const stage = q('.cab-selection-deck') ?? q('.cab-drive-choices') ?? q('.cab-episode');
      stage?.addEventListener('wheel', event => {
        event.preventDefault();
        const now = performance.now();
        if (now - wheelAt < 140) return;
        wheelAt = now;
        move(event.deltaY + event.deltaX > 0 ? 'right' : 'left');
      }, { passive: false });
      // A click on the front card decides; on a card behind, the row turns to it.
      for (const card of qa('[data-selection-index]')) card.addEventListener('click', () => {
        if (locked) return;
        const slot = Number(card.dataset.slot ?? 0);
        if (slot === 0) confirm(); else move(slot < 0 ? 'left' : 'right');
      });
    }
    if (screen === 'setup' || screen === 'duel-settings') {
      // Pick the transmission or a duel setting directly.
      for (const button of qa('[data-choice]')) button.addEventListener('click', event => {
        event.stopPropagation();
        if (locked) return;
        const choice = button.dataset.choice!;
        const set = button.dataset.set;
        row = Number((button.closest<HTMLElement>('[data-row]'))?.dataset.row ?? 0);
        if (!set && host.getTransmission() !== choice) { host.setTransmission(choice as Transmission); turnWheel(choice === 'auto' ? -1 : 1); host.playUi('change'); }
        if (set === 'difficulty' && host.battleDifficulty.get() !== choice) { host.battleDifficulty.set(choice as Difficulty); host.playUi('change'); }
        if (set === 'distance' && host.battleDistance.get() !== choice) { host.battleDistance.set(choice as BattleDistance); host.playUi('change'); }
        render();
      });
    }
    for (const node of qa('[data-i], [data-row]')) {
      const card = node.classList.contains('cab-cc');
      if (screen === 'time') {
        // Opening this screen under a parked mouse must keep Night selected.
        node.addEventListener('pointermove', () => {
          if (!locked && cursor !== Number(node.dataset.i)) hover(node);
        });
      } else if (!card) node.addEventListener('mouseenter', () => { if (!locked) hover(node); });
      node.addEventListener('click', () => {
        if (locked) return;
        // A side card comes to the middle first; the middle one confirms.
        if (card && !node.classList.contains('selected')) { hover(node); return; }
        hover(node);
        confirm();
      });
    }
    q('[data-r="press"]')?.addEventListener('click', () => { if (!locked) confirm(); });
    // R351: the title's GRAPHICS: a quality clicked, or the chevrons.
    for (const option of qa('[data-gfx]')) option.addEventListener('click', event => { event.stopPropagation(); if (!locked) chooseGraphics(option.dataset.gfx as Quality); });
    for (const step of qa('[data-gfx-step]')) step.addEventListener('click', event => { event.stopPropagation(); if (!locked) stepGraphics(Number(step.dataset.gfxStep)); });
  }

  function selectMaker(index: number): void {
    makerIndex = (index + makers().length) % makers().length;
    maker = makers()[makerIndex];
  }

  /** Maker confirmed: its first car is the one that drives up into the car select (R182). */
  function pickMakerCar(): void {
    const first = carList()[0];
    if (first && host.getCar() !== first.id) host.setCar(first.id);
  }

  function hover(node: HTMLElement): void {
    if (node.dataset.row !== undefined) {
      const next = Number(node.dataset.row);
      if (next !== row) { row = next; host.playUi('cursor'); }
    } else if (node.dataset.i !== undefined) {
      const index = Number(node.dataset.i);
      if (screen === 'course' && index !== courseIndex) { courseIndex = index; host.playUi('cursor'); }
      else if (screen === 'track' && index !== trackIndex) { trackIndex = index; host.playUi('cursor'); }
      else if (screen === 'mode' && index !== cursor) { host.playUi('cursor'); turnWheel(Math.sign(Number(node.dataset.slot ?? index - cursor)) || 1); }
      else if (screen === 'rival' && index !== rivalIndex) { rivalIndex = index; host.playUi('cursor'); }
      cursor = index;
    }
    render();
  }

  /** Re-triggers the short flash of a selector that has just moved onto a new item. */
  function flashSelected(selector: string): void {
    const node = q(selector);
    if (!node || node.dataset.flashed === '1') return;
    qa('[data-flashed="1"]').forEach(other => { other.dataset.flashed = ''; other.classList.remove('cab-arrive'); });
    node.dataset.flashed = '1';
    node.classList.remove('cab-arrive'); void node.offsetWidth; node.classList.add('cab-arrive');
  }

  function render(): void {
    if (built !== screen) build();
    if (screen === 'title') {
      const press = q('[data-r="press"]');
      if (press) {
        const text = pressText();
        if (press.textContent !== text) press.textContent = text;
        press.classList.toggle('wait', !ready);
        press.classList.toggle('coined', ready && credits.count > 0);
      }
      q<HTMLElement>('[data-r="loadbar"] i')?.style.setProperty('--p', String(ready ? 1 : progress / 100));
      q('[data-r="loadbar"]')?.classList.toggle('done', ready);
      // R351: GRAPHICS follows the saved quality (also when OPTIONS changed it).
      q('[data-r="graphics"]')?.classList.toggle('wait', !ready);
      const quality = host.quality.get();
      for (const option of qa('[data-gfx]')) {
        const on = option.dataset.gfx === quality;
        option.classList.toggle('on', on);
        option.setAttribute('aria-checked', String(on));
      }
    } else if (screen === 'license') {
      const slots = (name + ' '.repeat(NAME_LENGTH)).slice(0, NAME_LENGTH).split('').map((char, index) =>
        `<i class="${index === name.length ? 'caret' : index < name.length ? 'set' : ''}">${char === ' ' ? '&nbsp;' : escape(char)}</i>`).join('');
      const node = q('[data-r="name"]');
      if (node && node.innerHTML !== slots) node.innerHTML = slots;
      setText('cardName', name || '········');
      setText('playerName', name || '········');
      qa('.cab-key').forEach((key, index) => key.classList.toggle('selected', index === cursor));
      flashSelected('.cab-key.selected');
    } else if (screen === 'mode' || screen === 'arcade') {
      setText('accelKey', pedalKey('accel'));
      setText('brakeKey', pedalKey('brake'));
      layoutSelection();
    } else if (screen === 'rival') {
      layoutRing('.cab-rival-card', rivalIndex);
      flashSelected('.cab-rival-card.selected');
      const list = rivalList();
      const rival = list[rivalIndex] ?? list[0];
      const car = rivalCar(rival);
      const won = host.rivalWins().has(rival.id);
      setText('rivalNick', rival.nick);
      setText('rivalJp', `${rival.nickJp} · LV ${rival.level}${rival.level === 'X' ? (rival.id === BOSS.id ? ' · BOSS' : ' · SECRET') : ''}`);
      const face = q('[data-r="rivalFace"]');
      if (face && face.dataset.face !== rival.id) {
        // The rival on the board looks up with a smirk, then strikes its pose (R213).
        face.dataset.face = rival.id;
        const box = faceBox(rival.id, rival.name, { size: 'lg', side: 'rival', expression: 'smirk' });
        face.replaceChildren(box);
        window.clearTimeout(rivalPoseTimer);
        rivalPoseTimer = window.setTimeout(() => setFaceExpression(box, 'signature'), 900);
      }
      const board = q<HTMLElement>('.cab-rival-board');
      board?.style.setProperty('--rival', rivalAccent(rival));
      board?.classList.toggle('won', won);
      setHtml('rivalFacts', `<div><dt>DRIVER</dt><dd>${escape(rival.name)}</dd></div><div><dt>CAR</dt><dd>${escape(carTitle(car).toUpperCase())}</dd></div>
        <div><dt>DIFFICULTY</dt><dd class="cab-rival-diff"><span class="cab-rival-meter" style="--v:${(rival.rating / 100).toFixed(2)}"><i></i></span><b>${rival.rating}</b></dd></div>
        <div><dt>SP</dt><dd>${rivalSp(rival)}</dd></div>
        <div><dt>ESTILO</dt><dd>${STYLE_LABEL[rival.style].label} <i class="cab-rival-style-jp">${STYLE_LABEL[rival.style].jp}</i></dd></div>
        <div><dt>STATUS</dt><dd>${won ? 'WIN ✓' : 'INVICTO'}</dd></div>`);
      setText('rivalQuote', `“${rival.quote}”`);
      // R327: no band with the count and the rival's name any more.
      for (const slot of qa('.cab-rival-card:not(.far) [data-face-slot]:empty')) {
        const driver = list[Number(slot.dataset.faceSlot)];
        slot.append(faceBox(driver.id, driver.nick, { size: 'sm', side: 'rival', label: false }));
      }
      for (const image of qa('img[data-thumb]') as unknown as HTMLImageElement[]) {
        if (image.getAttribute('src') || image.closest('.far')) continue;
        const source = host.thumbnail(image.dataset.thumb!);
        if (source) image.src = source;
      }
      // The selected rival parks in the bay with their own paint and sign colour.
      host.setView({ shot: 'rival', rival: { id: car.id, paint: rivalPaint(rival), accent: rivalAccent(rival) } });
    } else if (screen === 'track') {
      layoutRing('.cab-track', trackIndex);
      for (const image of qa('.cab-track:not(.far) img[data-shot]:not([src])') as unknown as HTMLImageElement[]) image.src = image.dataset.shot!;
      flashSelected('.cab-track.selected');
      const circuit = circuitChoices()[trackIndex];
      const facts = circuitFacts(circuit);
      setText('trackTag', circuit.tag);
      setText('trackIndex', `${String(trackIndex + 1).padStart(2, '0')} / ${String(circuitChoices().length).padStart(2, '0')}`);
      setText('trackName', circuit.name);
      setText('trackPlace', `${circuit.jp} · ${circuit.place}`);
      setText('trackText', circuit.text);
      setHtml('trackFacts', `<div><dt>${circuit.lapLength ? 'LAP LENGTH' : 'DISTANCE'}</dt><dd>${km(circuit.lapLength ?? circuit.profile.length)} KM</dd></div><div><dt>${circuit.lapLength ? 'LAPS' : 'SECTORS'}</dt><dd>${circuit.stages.length}</dd></div>
        <div><dt>ROAD</dt><dd>${facts.lanes} LANES · ${(circuit.profile.roadHalfWidth * 2).toFixed(0)} M</dd></div>
        ${circuit.streetLevel !== undefined ? `<div><dt>DEPTH</dt><dd>UP TO ${facts.deep} M BELOW STREET LEVEL</dd></div>`
          : circuit.seaLevel === undefined ? `<div><dt>ELEVATION CHANGE</dt><dd>${facts.drop} M${circuit.profile.gradeShare && !circuit.track().lapLength ? ' · DOWNHILL' : ''}</dd></div>`
          : `<div><dt>ELEVATION</dt><dd>UP TO ${facts.top} M ABOVE SEA LEVEL</dd></div>`}
        ${circuit.lapLength ? '<div><dt>GRID</dt><dd>1 VS 1</dd></div>' : circuit.trafficScale === 0 ? '<div><dt>TRAFFIC</dt><dd>ZERO · DRIFT ONLY</dd></div>' : ''}`);
      if (drawnMap !== trackIndex) {
        const map = q('[data-r="mapFigure"]')!;
        map.setAttribute('aria-label', `Mapa de ${circuit.name} com o sentido da corrida`);
        drawCircuitMap(circuit, map.querySelector('canvas')!, map.querySelector('svg')!, q<SVGPathElement>('[data-r="trackElevation"]')!);
        drawnMap = trackIndex;
      }
    } else if (screen === 'time') {
      const choice = TIMES_OF_DAY[cursor];
      const path = circuitTimeShot(circuitChoices()[trackIndex].id, choice);
      const scene = q<HTMLImageElement>('.cab-time-scene');
      if (scene && scene.getAttribute('src') !== path) scene.src = path;
      for (const button of qa('[data-lighting]')) button.setAttribute('aria-pressed', String(button.dataset.lighting === choice));
    } else if (screen === 'course' || difficultyWheel()) {
      const index = screen === 'course' ? courseIndex : DIFFICULTIES.indexOf(host.battleDifficulty.get());
      qa('[data-drive-choice]').forEach((btn, i) => {
        btn.setAttribute('aria-pressed', String(index === i));
        btn.classList.toggle('lit', i <= index);
      });
      if (screen === 'course') {
        const course = trafficChoices()[index];
        setText('trafficName', trafficLabel(course.level));
        setText('trafficDetail', CIRCUIT.trafficScale === 0 ? isBattle() ? 'SEM TRÁFEGO' : `VIA LIVRE · ${course.time.start} s` : course.name);
        q('.cab-traffic-dial')?.style.setProperty('--density', ['#6ceac8', '#9fec84', '#ffee7a', '#ffb659', '#ff6376'][course.level]);
      }
    } else if (screen === 'story') {
      const episode = EPISODES[cursor];
      const photo = q<HTMLImageElement>('[data-r="episodePhoto"]')!;
      const path = circuitShot(episode.circuit);
      if (photo.getAttribute('src') !== path) photo.src = path;
      setText('chapter', `CAP. ${Math.floor(cursor / 3) + 1} · ${episode.chapter.toUpperCase()}`);
      setText('episodeTitle', episode.title);
      const circuit = circuitsForMode(circuitGroup('race')).find(track => track.id === episode.circuit);
      const rival = rivalById(episode.rival);
      const portrait = q<HTMLElement>('[data-r="episodeFace"]')!;
      if (portrait.dataset.id !== rival.id) {
        portrait.dataset.id = rival.id;
        portrait.replaceChildren(faceBox(rival.id, rival.nick, { label: false, expression: 'signature' }));
      }
      setText('episodeRival', rival.nick + ' · ' + (circuit?.name ?? ''));
      setText('episodeText', episode.message);
      setText('episodeStatus', `${cursor + 1} / ${EPISODES.length} · ${cursor < host.story.cleared() ? 'REJOGAR' : cursor === host.story.cleared() ? 'CORRER' : 'BLOQUEADO'}`);
    } else if (screen === 'maker') {
      // R325: no band with the count and the maker's text any more; the pedals show their keys.
      setText('accelKey', pedalKey('accel'));
      setText('brakeKey', pedalKey('brake'));
      layoutMakers();
    } else if (screen === 'car') {
      renderGarage();
      flashSelected('.cab-strip-card.selected');
    } else if (screen === 'setup' || screen === 'duel-settings') {
      qa('[data-row]').forEach(item => item.classList.toggle('selected', Number(item.dataset.row) === row));
      const trans = host.getTransmission();
      qa('[data-choice]').forEach(button => {
        const choice = button.dataset.choice;
        const set = button.dataset.set;
        const selected = set === 'difficulty' ? choice === host.battleDifficulty.get()
          : set === 'distance' ? choice === host.battleDistance.get() : choice === trans;
        button.classList.toggle('on', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
      setText('startLabel', credits.count ? 'START' : 'INSERT COIN');
      setText('startNote', credits.count ? `${CIRCUIT.name} · ${creditLabel(credits.count)}` : coinRate());
      if (screen === 'setup') q('.cab-start')?.classList.toggle('coin', credits.count === 0);
      flashSelected('.cab-setup-body .selected');
    } else if (screen === 'controls') {
      renderControls();
    } else if (screen === 'options') {
      qa('.cab-row').forEach(item => item.classList.toggle('selected', Number(item.dataset.row) === row));
      const rows = groupRows();
      qa('[data-opt]').forEach(node => { const option = rows[Number(node.dataset.opt)]; const value = option ? option.options()[option.index()] ?? '' : ''; if (node.textContent !== value) node.textContent = value; });
      flashSelected('.cab-row.selected');
    }
    if (onCockpit()) { setText('accelKey', pedalKey('accel')); setText('brakeKey', pedalKey('brake')); }
    renderBackdrop();
    updateKeys();
    renderTimer();
  }

  /**
   * R317: the SELECT TIME clock of the highway racing cabinets (original drawing): over the black glass and the chrome
   * ring, a red arc that empties with the time left and a light that runs round the ring once a second; the digits, and
   * behind them the previous number that each second leaves as an afterimage.
   */
  function timerHtml(): string {
    timerLeft = '';
    return `<div class="cab-timer" data-r="timer" role="timer" aria-label="Selection time" style="--left:1">
          <i class="cab-timer-arc" aria-hidden="true"></i><i class="cab-timer-spark" aria-hidden="true"></i>
          <span class="cab-timer-num"><b class="cab-timer-ghost" data-r="timeGhost" aria-hidden="true"></b><b data-r="time">${Math.ceil(timer)}</b></span>
        </div>`;
  }

  /**
   * The clock each frame: the arc, and on each new second the count animation (the new number punches in, the old one
   * flies off as an afterimage, the light restarts its lap). The last ten seconds hurry (bigger punch, the ring flashes),
   * the last five are red, the last three shake.
   */
  function renderTimer(): void {
    const total = SELECT_TIME[screen];
    if (total === undefined) return;
    const clock = q('[data-r="timer"]');
    if (!clock) return;
    const left = Math.max(0, Math.min(1, timer / total)).toFixed(3);
    if (left !== timerLeft) { timerLeft = left; clock.style.setProperty('--left', left); }
    const time = q('[data-r="time"]');
    const shown = String(Math.max(0, Math.ceil(timer)));
    if (time && time.textContent !== shown) {
      const ghost = q('[data-r="timeGhost"]');
      if (ghost) ghost.textContent = time.textContent;
      time.textContent = shown;
      clock.classList.remove('tick'); void clock.offsetWidth; clock.classList.add('tick');
    }
    clock.classList.toggle('hurry', timer <= 10);
    clock.classList.toggle('low', timer <= 5);
    clock.classList.toggle('last', timer <= 3);
  }

  /** Runs the screen change behind the shutter: the panels close, the new screen is built, they open again. */
  function transition(apply: () => void, back = false): void {
    locked = true;
    host.playUi('wipe');
    shutter.className = `cab-shutter${back ? ' back' : ''} closing`;
    later(MENU_FX.close, () => {
      apply();
      locked = false;
      shutter.className = `cab-shutter${back ? ' back' : ''} opening`;
      later(MENU_FX.open, () => { shutter.className = 'cab-shutter'; });
    });
  }

  /** The decide flash on the chosen item, then `after` (usually a screen change). */
  function decide(selector: string, after: () => void): void {
    locked = true;
    const node = q(selector);
    node?.classList.remove('cab-decide'); void node?.offsetWidth; node?.classList.add('cab-decide');
    later(MENU_FX.decide, () => { locked = false; after(); });
  }

  function enter(next: MenuScreen, back = false): void {
    if (inShowroom() && next !== 'car' && next !== 'rival') host.setView({ shot: 'title' });
    screen = next;
    built = null;
    cursor = 0;
    row = 0;
    optionsGroup = -1;
    if (next === 'car') { maker = currentCar().brand; makerIndex = makers().indexOf(currentCar().brand); }
    if (next === 'maker') { makerIndex = Math.max(0, makers().indexOf(currentCar().brand)); maker = makers()[makerIndex]; }
    if (next === 'license') cursor = GRID.indexOf('END');
    if (next === 'time') cursor = TIMES_OF_DAY.indexOf(back ? host.lighting.get() : DEFAULT_TIME_OF_DAY);
    if (next === 'track' && !back) {
      const choices = circuitChoices();
      const current = choices.findIndex(circuit => circuit.id === host.getCircuit());
      trackIndex = Math.max(0, current);
    }
    if (next === 'course' && !back) courseIndex = Math.max(0, trafficChoices().findIndex(course => course.id === host.getCourse()));
    if (next === 'arcade') cursor = Math.max(0, GAMES.findIndex(game => game.id === host.gameType.get()));
    if (next === 'mode' || next === 'title' || next === 'arcade' || next === 'story') host.story.leave();
    if (next === 'story') cursor = Math.min(host.story.cleared(), EPISODES.length - 1);
    if (onCockpit()) {
      // The wheel comes up still, on its centre (R333: no shake as it appears); the pedals wait to be let go.
      Object.assign(wheel, createWheel());
      wheelDrag = null;
      wheelShown = spinShown = ledShown = '';
      pedals.accel = { down: false, armed: false };
      pedals.brake = { down: false, armed: false };
    }
    if (next === 'rival') rivalIndex = Math.max(0, rivalList().findIndex(rival => rival.id === host.rival.get()));
    if (next === 'controls') openControls();
    else { host.controlSetup.cancelCapture(); ctl.draft = ctl.saved = null; }
    timer = SELECT_TIME[next] ?? 0;
    render();
  }

  function goTo(next: MenuScreen, back = false): void {
    transition(() => enter(next, back), back);
  }

  function saveName(): void {
    name = name.trimEnd().slice(0, NAME_LENGTH);
    localStorage.setItem(DRIVER_NAME_KEY, name || 'GUEST');
    if (!name) name = 'GUEST';
  }

  function typeChar(char: string): void {
    if (char === 'DEL') { name = name.slice(0, -1); host.playUi('cancel'); }
    else if (char === 'END') { saveName(); host.playUi('confirm'); decide('.cab-key.selected', () => goTo('mode')); return; }
    else if (name.length < NAME_LENGTH) { name += char; host.playUi('cursor'); }
    else host.playUi('error');
    render();
  }

  /** A coin into the cabinet: the coin falling and the new-credits ring (R346), one credit (R352), the coin dropping into the slot. */
  function insertCoin(): void {
    credits.insert();
    host.playUi('credit');
    render();
  }

  function startRace(): void {
    host.start(circuitCourses()[courseIndex].id);
  }

  function confirm(): void {
    if (locked) return;
    switch (screen) {
      case 'title':
        if (!ready) { host.playUi('error'); return; }
        if (!credits.count) { insertCoin(); return; }
        // PRESS START: the coin-drop sound on this press too, as the cabinet's start (R177).
        host.playUi('coin');
        decide('.cab-press', () => goTo(localStorage.getItem(DRIVER_NAME_KEY) ? 'mode' : 'license'));
        return;
      case 'license': typeChar(GRID[cursor]); return;
      case 'mode': {
        const mode = MODES[cursor].id;
        host.playUi('confirm');
        if (mode === 'story') {
          if (!host.battleAvailable()) { host.playUi('error'); return; }
          goTo('story'); return;
        }
        if (mode === 'credits') { host.showCredits(); return; }
        decide('.cab-selection-card.selected', () => goTo(mode === 'arcade' ? 'arcade' : mode === 'license' ? 'license' : mode === 'controls' ? 'controls' : 'options'));
        return;
      }
      case 'arcade': {
        const game = GAMES[cursor];
        if (isDuelGame(game.id) && !host.battleAvailable()) { host.playUi('error'); return; }
        host.playUi('confirm');
        host.gameType.set(game.id);
        decide('.cab-selection-card.selected', () => goTo(nextArcadeStep()));
        return;
      }
      case 'rival': {
        const rival = rivalList()[rivalIndex];
        if (!rival) return;
        host.playUi('confirm');
        host.rival.set(rival.id);
        decide('.cab-rival-card.selected', () => goTo(nextArcadeStep()));
        return;
      }
      case 'track':
        host.playUi('confirm');
        decide('.cab-track.selected', () => goTo('time'));
        return;
      case 'time':
        host.playUi('confirm');
        decide('[data-lighting][aria-pressed="true"]', confirmTime);
        return;
      case 'course': host.playUi('confirm'); goTo(nextArcadeStep()); return;
      case 'story':
        if (cursor > host.story.cleared() || !host.battleAvailable()) { host.playUi('error'); return; }
        host.story.select(cursor);
        courseIndex = Math.max(0, circuitCourses().findIndex(c => c.id === EPISODES[cursor].traffic));
        host.playUi('confirm');
        goTo('maker');
        return;
      case 'maker': host.playUi('confirm'); decide('.cab-maker.selected', () => { pickMakerCar(); goTo('car'); }); return;
      case 'car': host.playUi('confirm'); host.playRev(host.getCar()); decide('.cab-strip-card.selected', () => goTo(nextArcadeStep())); return;
      case 'duel-settings':
        if (difficultyWheel()) { host.playUi('confirm'); goTo('setup'); return; }
        if (row === duelNextRow()) { host.playUi('confirm'); decide('.cab-start', () => goTo('setup')); return; }
        host.playUi('confirm'); row += 1; render(); return;
      case 'setup':
        if (row === startRow) {
          if (!credits.count) { insertCoin(); return; }
          decide('.cab-start', startRace);
          return;
        }
        host.playUi('confirm'); row += 1; render(); return;
      case 'controls': ctlConfirm(); return;
      case 'options':
        // BACK: up one level (group → groups → MODE SELECT). A group opens with ENTER; a setting changes.
        if (row === optionCount()) { host.playUi('cancel'); if (optionsGroup >= 0) openOptionsGroup(-1); else goTo('mode', true); return; }
        if (optionsGroup < 0) { host.playUi('confirm'); decide('.cab-row.selected', () => openOptionsGroup(row)); return; }
        change(1); return;
    }
  }

  function back(): void {
    if (locked) return;
    if (screen === 'license' && !localStorage.getItem(DRIVER_NAME_KEY)) { host.playUi('cancel'); goTo('title', true); return; }
    // ESC inside an OPTIONS group goes back to the list of groups, not to MODE SELECT (R301).
    if (screen === 'options' && optionsGroup >= 0) { host.playUi('cancel'); openOptionsGroup(-1); return; }
    // CONTROLS (R336): asks first when something is not saved.
    if (screen === 'controls') { if (!ctl.capturing) ctlLeave(); return; }
    const steps = arcadeSteps();
    const target = screen === 'mode' ? 'title' : screen === 'license' || screen === 'options' || screen === 'story' ? 'mode'
      : steps[steps.indexOf(screen) - 1];
    if (!target) return;
    host.playUi('cancel');
    goTo(target, true);
  }

  function change(direction: number): void {
    if (screen === 'setup') {
      if (row !== 0) return;
      const transmission = direction < 0 ? 'auto' : 'manual';
      if (host.getTransmission() === transmission) return;
      host.setTransmission(transmission);
      turnWheel(direction);
      host.playUi('change');
    } else if (screen === 'duel-settings') {
      if (row === 0) host.battleDifficulty.set(DIFFICULTIES[(DIFFICULTIES.indexOf(host.battleDifficulty.get()) + direction + DIFFICULTIES.length) % DIFFICULTIES.length]);
      else if (row === 1 && host.gameType.get() !== 'laps') host.battleDistance.set(BATTLE_DISTANCES[(BATTLE_DISTANCES.indexOf(host.battleDistance.get()) + direction + BATTLE_DISTANCES.length) % BATTLE_DISTANCES.length]);
      else return;
      host.playUi('change');
    } else if (screen === 'options' && row < groupRows().length) {
      const option = groupRows()[row];
      const count = option.options().length;
      option.choose((option.index() + direction + count) % count);
      host.playUi('change');
      const value = q(`[data-opt="${row}"]`);
      value?.classList.remove('cab-tick'); void value?.offsetWidth; value?.classList.add('cab-tick');
    }
    render();
  }

  function confirmTime(): void {
    host.lighting.set(TIMES_OF_DAY[cursor]);
    transition(() => {
      host.setCircuit(circuitChoices()[trackIndex].id);
      if (host.gameType.get() === 'laps') courseIndex = circuitCourses().findIndex(course => course.id === 'free');
      enter(nextArcadeStep());
    });
  }

  function move(edge: 'up' | 'down' | 'left' | 'right'): void {
    if (locked) return;
    const vertical = edge === 'up' || edge === 'down';
    const step = edge === 'up' || edge === 'left' ? -1 : 1;
    if (screen === 'title') {
      // R351: ← / → change GRAPHICS; ↑ / ↓ do nothing here.
      if (!vertical) stepGraphics(step);
      return;
    }
    if (screen === 'license') {
      const columns = GRID_COLUMNS;
      cursor = vertical ? (cursor + step * columns + GRID.length) % GRID.length : (cursor + step + GRID.length) % GRID.length;
    } else if (screen === 'mode' || screen === 'arcade') {
      if (vertical) return;
      const count = screen === 'mode' ? MODES.length : GAMES.length;
      cursor = (cursor + step + count) % count;
      turnWheel(step);
    } else if (screen === 'rival') {
      const count = rivalList().length;
      rivalIndex = (rivalIndex + step + count) % count;
    } else if (screen === 'track') {
      const count = circuitChoices().length;
      trackIndex = (trackIndex + step + count) % count;
    } else if (screen === 'time') {
      cursor = (cursor + step + TIMES_OF_DAY.length) % TIMES_OF_DAY.length;
    } else if (screen === 'story') {
      if (vertical) return;
      cursor = (cursor + step + EPISODES.length) % EPISODES.length;
      turnWheel(step);
    } else if (difficultyWheel()) {
      if (vertical) return;
      turnWheel(step);
      change(step); return;
    } else if (screen === 'course') {
      if (vertical) return;
      turnWheel(step);
      const count = trafficChoices().length;
      courseIndex = (courseIndex + step + count) % count;
    } else if (screen === 'maker') {
      // R324: the wheel turns left and right; ↑ / ↓ are the pedals.
      if (vertical) return;
      selectMaker(makerIndex + step);
      turnWheel(step);
    } else if (screen === 'controls') {
      ctlMove(edge);
      return;
    } else if (screen === 'car') {
      // ← / → walk the strip; ↑ / ↓ change the paint of the car on show.
      if (vertical) cyclePaint(step);
      else selectCar(garageIndex() + step);
      return;
    } else if (screen === 'setup' || screen === 'duel-settings' || screen === 'options') {
      const rows = screen === 'setup' ? startRow + 1 : screen === 'duel-settings' ? duelNextRow() + 1 : optionCount() + 1;
      if (vertical) row = (row + step + rows) % rows;
      else { change(step); return; }
    } else return;
    host.playUi('cursor');
    render();
  }

  /** SELECT TIME ran out: the cabinet takes the current choice. */
  function timeUp(): void {
    host.playUi('confirm');
    switch (screen) {
      case 'license': saveName(); goTo('mode'); return;
      case 'mode': goTo('arcade'); return;
      case 'arcade': {
        const game = GAMES[cursor];
        host.gameType.set(isDuelGame(game.id) && !host.battleAvailable() ? 'challenge' : game.id);
        goTo(nextArcadeStep());
        return;
      }
      case 'rival': { const rival = rivalList()[rivalIndex]; if (rival) host.rival.set(rival.id); goTo(nextArcadeStep()); return; }
      case 'duel-settings': goTo('setup'); return;
      case 'track': goTo('time'); return;
      case 'time': confirmTime(); return;
      case 'course': goTo(nextArcadeStep()); return;
      case 'maker': pickMakerCar(); goTo('car'); return;
      case 'car': host.playRev(host.getCar()); goTo(nextArcadeStep()); return;
      case 'setup':
        // No credit left: back to the attract screen, like a machine left alone.
        if (!credits.count) { goTo('title', true); return; }
        locked = false;
        startRace();
        return;
    }
  }

  // Typing the name directly on the keyboard (letters would otherwise also move the cursor).
  // R320: the car strip's slot follows the screen's shape.
  window.addEventListener('resize', () => { if (screen === 'car' && built === 'car') renderGarage(); });
  window.addEventListener('keydown', event => {
    // CONTROLS (R336): DEL empties the chosen chip.
    if (screen === 'controls' && event.code === 'Delete' && !event.repeat && !locked && !root.classList.contains('hidden') && !ctl.capturing && ctl.leave < 0) { ctlClear(); return; }
    if (screen !== 'license' || root.classList.contains('hidden') || event.repeat || locked) return;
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
    coversScene: () => !inShowroom() && built === screen && !root.classList.contains('hidden'),
    open(next = 'title') {
      if (next === 'time') trackIndex = Math.max(0, circuitChoices().findIndex(circuit => circuit.id === host.getCircuit()));
      root.classList.remove('hidden');
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      locked = false;
      enter(next);
      // Coming back from a race: the shutter opens on the menu.
      shutter.className = 'cab-shutter opening';
      later(MENU_FX.open, () => { shutter.className = 'cab-shutter'; });
    },
    hide() {
      if (inShowroom()) host.setView({ shot: 'title' });
      host.controlSetup.cancelCapture();
      root.classList.add('hidden');
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      locked = false;
      shutter.className = 'cab-shutter';
    },
    handle(edge) {
      const typed = performance.now() - typedAt < 120;
      if (typed || locked || (screen === 'controls' && ctl.capturing)) return;
      if (edge === 'confirm' || edge === 'start') confirm();
      else if (edge === 'back') back();
      else if (edge === 'prevTab' || edge === 'nextTab') {
        const step = edge === 'prevTab' ? -1 : 1;
        if (screen === 'car') selectCar(garageIndex() + step);
        else if (screen === 'controls') { if (!ctl.capturing && ctl.leave < 0) ctlDevice(SETUP_DEVICES[(SETUP_DEVICES.indexOf(draft().device) + step + SETUP_DEVICES.length) % SETUP_DEVICES.length]); }
        else if (screen === 'maker') { selectMaker(makerIndex + step); turnWheel(step); host.playUi('cursor'); render(); }
      }
      else move(edge);
    },
    update(dt) {
      if (root.classList.contains('hidden')) return;
      // The 2D highway runs while the models load, until the title's print has loaded over it (R341).
      if (screen === 'title' && !titlePhotoShown()) drawScene(Math.min(dt, 0.05));
      if (host.padStyle() !== keysStyle) { keysStyle = host.padStyle(); updateKeys(); if (screen === 'car') renderGarage(); if (screen === 'title' || onCockpit()) render(); }
      if (onCockpit()) stepCockpit(dt);
      if (inShowroom()) stepLoading();
      if (screen === 'controls') {
        // The pad line follows a pad plugged in or out (and the chips its glyphs).
        ctl.padTime -= dt;
        if (ctl.padTime <= 0) {
          ctl.padTime = 0.5;
          const pad = host.controlSetup.connectedPad();
          const seen = pad ? `${pad.kind}:${pad.id}` : '';
          if (seen !== ctl.padSeen) { ctl.padSeen = seen; ctl.pad = pad; render(); }
        }
      }

      const total = SELECT_TIME[screen];
      // The clock stands still while a help dialog is open or the screen is changing.
      if (total !== undefined && !locked && !document.querySelector('dialog[open]')) {
        const before = Math.ceil(timer);
        timer -= dt;
        renderTimer();
        // R317: a beep each second of the last ten, higher in the last three.
        if (Math.ceil(timer) !== before && timer > 0 && timer <= 10) host.playUi(timer <= 3 ? 'count-last' : 'count');
        if (timer <= 0) { q('[data-r="timer"]')?.classList.add('out'); timer = total; locked = true; timeUp(); }
      }
    },
    setLoading(value, isReady, isFailed = false) {
      progress = value;
      ready = isReady;
      failed = isFailed;
      root.classList.toggle('cab-ready', isReady);
      if (screen === 'title') render();
    },
    // Settings changed from the pause menu during a race must not touch the hidden menu (or the garage camera).
    refresh() { if (!root.classList.contains('hidden')) render(); },
  };
}
