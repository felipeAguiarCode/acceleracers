import { CARS, STAGES, TOTAL_DISTANCE, carTitle, createGame, getResultRank, shiftGear, type GameState, type GameEvent, type Transmission, type GameInput } from './game';
import { paintColor } from './paints';
import { createRaceRenderer, type ViewMode } from './renderer';
import { ROSSO_TRACK, getRoadSample } from './track';
import { CIRCUIT, circuitTime, selectCircuit } from './circuits';
import { configureTraffic, createTraffic, resetTraffic } from './traffic';
import { createLegacySimulation, createSimulation, requestedModel, type Simulation } from './simulation';
import { COMMON, getHandling } from './physics/handling';
import { CAMERA_PRESETS, DEFAULT_CAMERA } from './render/camera';
import { createRaceAudio, type Volumes } from './audio';
import { DEFAULT_VOLUMES } from './audio/mixer';
import { createInput, loadBindings, saveBindings, type TouchControl } from './input';
import { createPauseMenu, type MenuEdge } from './ui/pauseMenu';
import { DRIVER_NAME_KEY, createArcadeMenu, licenseClass, type ArcadeMenu, type MenuScreen } from './ui/arcadeMenu';
import { getCourse, type CourseConfig, type TrafficConfig } from './courses';
import { createResultScreen } from './ui/resultScreen';
import { createSpeedLines } from './render/speedLines';
import { createHud } from './ui/hud';
import { STYLE_RANKS, createSkillChain, stepSkills, type SkillEvent } from './skills';
import { createCoverShot } from './ui/coverShot';
import { createOnomatopoeia, type SfxKind } from './ui/onomatopoeia';

const getElement = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI: ${id}`);
  return element as T;
};
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const formatNumber = (value: number) => Math.floor(value).toLocaleString('pt-BR');
const setText = (id: string, value: string) => {
  const element = getElement(id);
  if (element.textContent !== value) element.textContent = value;
};
const setHidden = (id: string, hidden: boolean) => getElement(id).classList.toggle('hidden', hidden);
const getSaved = (key: string, fallback: string): string => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
const setSaved = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* Private browsing can reject storage. */ }
};
const PERSONALITIES: Record<string, { year: string; line: string; handling: string }> = {
  f40: { year: '1987', line: 'PURISTA. TURBO. ANALÓGICA.', handling: 'Traseira solta. Exige precisão no acelerador.' },
  'ferrari-testarossa': { year: '1984', line: 'BOXER DE DOZE. AS GUELRAS LATERAIS.', handling: 'Larga e estável. Drift longo e redondo nas curvas abertas.' },
  'ferrari-512tr': { year: '1991', line: 'A TESTAROSSA DOS ANOS 90. MAIS PODER.', handling: 'Mais firme que a Testarossa. Drift largo e controlado.' },
  'ferrari-dino': { year: '1972', line: 'V6 DE ENZO PARA O FILHO DINO.', handling: 'Pequena e leve: vira rápido. Drifts curtos e ágeis.' },
  'ferrari-dino-gts': { year: '1972', line: 'GTS: GRAN TURISMO SPIDER. O TETO TARGA FICA NA GARAGEM.', handling: 'A Dino a céu aberto: leve e ágil. Drifts curtos, com o vento na cabine.' },
  'lamborghini-countach-qv': { year: '1988', line: 'A ASA TRASEIRA DOS PÔSTERES DOS ANOS 80.', handling: 'Largo atrás e pesado. Entre cedo e deixe o V12 empurrar.' },
  'lamborghini-diablo': { year: '1998', line: 'SV AMARELO. 530 CV SEM AJUDAS.', handling: 'Pesado e rápido. Antecipe a entrada e segure o drift longo.' },
  'ferrari-288gto': { year: '1984', line: 'GRUPO B. O PAI DA F40.', handling: 'Leve e turbo: a traseira escapa de repente. Dose o acelerador.' },
  '458': { year: '2009', line: 'PRECISÃO ITALIANA. GIRO ALTO.', handling: 'Respostas rápidas. Ideal para aprender a linha.' },
  aventador: { year: '2018', line: 'V12. ASFALTO. ADRENALINA.', handling: 'Muito veloz e pesada. Antecipe a frenagem e o drift.' },
  'ferrari-f430': { year: '2005', line: 'V8 ASPIRADO. O SOM DOS ANOS 2000.', handling: 'Traseira viva e previsível. Ótima para treinar o drift.' },
  'ferrari-488': { year: '2019', line: 'PISTA SPIDER. 720 CV A CÉU ABERTO.', handling: 'Turbo cheio na saída de curva. Equilibrada e rápida.' },
  'ferrari-812': { year: '2017', line: 'V12 DIANTEIRO. TRASEIRA SOLTA.', handling: 'Muita potência atrás. Drifts longos e largos.' },
  'ferrari-sf90': { year: '2023', line: 'HÍBRIDA. 1030 CV. TRAÇÃO INTEGRAL.', handling: 'Aceleração brutal e muita aderência. Difícil de soltar.' },
  'ferrari-12cilindri': { year: '2025', line: 'V12 ASPIRADO A 9.500 RPM.', handling: 'Gran turismo veloz. Drift estável nas curvas longas.' },
  'ferrari-roma': { year: '2020', line: 'GRAN TURISMO. ELEGÂNCIA V8.', handling: 'Macia e estável. Perdoa erros na linha.' },
  'lamborghini-countach': { year: '1989', line: 'PÔSTER DE QUARTO. PORTAS TESOURA.', handling: 'Pesado e largo atrás. Entre cedo e segure o drift no V12.' },
  'lamborghini-huracan': { year: '2019', line: 'V10 ASPIRADO. GRITO A 8.500 RPM.', handling: 'Ágil e direta. O drift entra fácil.' },
  'lamborghini-revuelto': { year: '2024', line: 'V12 HÍBRIDO. 1015 CV.', handling: 'Hipercarro pesado e veloz. Antecipe as curvas.' },
  'lamborghini-temerario': { year: '2025', line: 'V8 HÍBRIDO A 10.000 RPM.', handling: 'Nervosa no giro alto. Responde rápido ao volante.' },
  'mclaren-f1lm': { year: '1995', line: 'LENDA DE LE MANS. V12 CENTRAL.', handling: 'Leve e arisca. A maior velocidade final do grid.' },
  'mclaren-570s': { year: '2016', line: 'SPORTS SERIES. LEVE E PRECISA.', handling: 'Equilibrada e honesta. Boa para começar.' },
  'mclaren-elva': { year: '2021', line: 'ROADSTER SEM PARA-BRISA. 815 CV.', handling: 'Leve e rápida nas trocas de direção.' },
  'toyota-ae86': { year: '1986', line: 'HACHI-ROKU. A LENDA DAS DESCIDAS.', handling: 'Leve e dócil. Contorne as curvas da serra de lado.' },
  'ferrari-166mm': { year: '1948', line: 'BARCHETTA: A SPIDER QUE VENCEU A MILLE MIGLIA.', handling: 'Levíssima e sem teto: vira na hora. Pouca potência, carregue velocidade.' },
  'mazda-rx7-fc': { year: '1985', line: 'ROTATIVO TURBO. O FC DOS ANOS 80.', handling: 'Equilibrado e leve. Drift limpo nas curvas médias.' },
  'mazda-rx7-fd': { year: '1992', line: 'BIRROTOR BITURBO. LINHAS PERFEITAS.', handling: 'Afiado e leve na frente. Entra fácil e segura o ângulo.' },
  'nissan-fairlady-240z': { year: '1970', line: 'O Z ORIGINAL. SEIS EM LINHA.', handling: 'Leve e antigo: a traseira escapa macia. Drift suave.' },
  'nissan-skyline-r32': { year: '1989', line: 'GODZILLA. O PRIMEIRO GT-R MODERNO.', handling: 'Tração integral: segura muito. Force a entrada para soltar.' },
  'nissan-silvia-s14': { year: '1995', line: 'SR20 TURBO. A SILVIA DOS ANOS 90.', handling: 'Previsível e firme. Drift longo e controlado.' },
  'nissan-180sx': { year: '1989', line: 'FARÓIS ESCAMOTEÁVEIS. ÍCONE DO DRIFT.', handling: 'Leve atrás e dócil. Ótimo para encadear curvas.' },
  'nissan-sileighty': { year: '1998', line: 'FRENTE DE SILVIA, CORPO DE 180SX.', handling: 'Ágil e solto. Transições rápidas de um lado ao outro.' },
  'nissan-300zx': { year: '1989', line: 'V6 BITURBO. O Z DOS ANOS 90.', handling: 'Pesado e veloz. Drift largo nas curvas abertas.' },
  'honda-nsx': { year: '1990', line: 'MOTOR CENTRAL VTEC. CHASSI DE ALUMÍNIO.', handling: 'Precisa e equilibrada. Exige técnica para soltar.' },
  'porsche-930': { year: '1975', line: 'TURBO DOS ANOS 70. ASA DE BALEIA.', handling: 'Motor atrás e turbo de repente: dose o acelerador no meio da curva.' },
  'toyota-supra': { year: '1994', line: 'SEIS EM LINHA BITURBO. TORQUE DE SOBRA.', handling: 'Estável e potente. Drifts longos nas curvas abertas.' },
  'nissan-skyline-r34': { year: '1999', line: 'GODZILLA. TRAÇÃO INTEGRAL ATTESA.', handling: 'Muita aderência. Precisa de força para sair de lado.' },
  'nissan-silvia-s13': { year: '1992', line: 'CUPÊ S13. A ESCOLA DO DRIFT.', handling: 'Traseira solta e previsível. Feito para drift.' },
  'porsche-911': { year: '1973', line: 'BOXER DE SEIS. PINTURA DE CORRIDA.', handling: 'Motor atrás: a traseira pendula. Entra de lado com um toque, corrija cedo.' },
  'miami-cab': { year: '2001', line: 'TÁXI DA MADRUGADA. PASSAGEIRO COM PRESSA.', handling: 'Pesado e macio: escorrega muito e segura drifts longos.' },
  'police-fairheaven': { year: '1980', line: 'PATRULHA DE MIAMI. SIRENE E V8.', handling: 'Sedã longo e macio: drifts largos e preguiçosos.' },
  'police-negotiator': { year: '1980', line: 'PATRULHA RODOVIÁRIA. CHASSI DE AÇO.', handling: 'Pesado e estável. Escorrega fácil, volta devagar.' },
  'police-phoenix': { year: '1971', line: 'MUSCLE CAR DE PERSEGUIÇÃO. 455 POLEGADAS.', handling: 'Torque bruto: a traseira sai com um toque. O mais solto das viaturas.' },
  'police-crownvic': { year: '1998', line: 'A VIATURA CLÁSSICA. CHASSI SOBRE LONGARINAS.', handling: 'Pesado e previsível. Segura drifts longos.' },
  'police-thunderbolt': { year: '1996', line: 'INTERCEPTOR DOS ANOS 90. V8 DE PERSEGUIÇÃO.', handling: 'Equilibrado para uma viatura. Bom para aprender.' },
  'police-urban10': { year: '2010', line: 'PERSEGUIÇÃO MODERNA. GIROFLEX DE LED.', handling: 'Mais aderência que as antigas. Precisa de força para sair de lado.' },
  'police-saba': { year: '1995', line: 'INTERCEPTOR V12 DE AUTOESTRADA.', handling: 'O mais rápido das viaturas. Firme e direto.' },
};

// The circuit must be selected before the world, the traffic and the physics are built.
selectCircuit(getSaved('rosso-circuit', 'coast'));

const audio = createRaceAudio(loadVolumes());

/** Saved per-bus volumes (Options / pause menu), falling back to the default mix. */
function loadVolumes(): Volumes {
  try {
    const parsed = JSON.parse(localStorage.getItem('rosso-volumes') ?? '{}') as Partial<Volumes>;
    const result = { ...DEFAULT_VOLUMES };
    for (const key of Object.keys(result) as (keyof Volumes)[]) {
      const value = parsed[key];
      if (typeof value === 'number' && Number.isFinite(value)) result[key] = Math.min(1, Math.max(0, value));
    }
    return result;
  } catch { return { ...DEFAULT_VOLUMES }; }
}
let selectedCar = CARS[0].id;
let transmission: Transmission = getSaved('rosso-transmission', 'manual') === 'auto' ? 'auto' : 'manual';
let state = createGame(selectedCar, transmission);
const traffic = createTraffic();
const FIXED_STEP = 1 / 120;
/** Vehicle model: Rapier physics by default, `?model=legacy` for the original road-space model. */
let simulation: Simulation = createLegacySimulation();
let physicsReady = false;
const DEBUG = new URLSearchParams(location.search).has('debug');
/** `?debug&fxTier=5`: preview the drift multiplier wheel effects (sparks ×3, fire ×5) on any drift. */
const FX_TIER = DEBUG ? Number(new URLSearchParams(location.search).get('fxTier') ?? 0) : 0;
/** Player values captured before each fixed step; rendering interpolates toward the current state. */
const previousPose = { distance: 0, lateral: 0, slip: 0, yawOffset: 0, steering: 0, speed: 0 };
const renderState: GameState = { ...state };
let interpolationAlpha = 1;
let mode: ViewMode = 'garage';
let pausedMode: ViewMode = 'race';
let countdown = 3.5;
let countdownDisplay = '';
/** Saved by preset id; the high chase camera is the default. */
let cameraMode = Math.max(0, CAMERA_PRESETS.findIndex(preset => preset.id === getSaved('rosso-camera-id', DEFAULT_CAMERA)));
let assetReady = false;
let loadingFailed = false;
let quality: 'high' | 'low' = getSaved('rosso-quality', 'high') === 'low' ? 'low' : 'high';
let soundPreferred = getSaved('rosso-sound', 'true') !== 'false';
let cinematicEnabled = getSaved('rosso-cinematic', 'true') !== 'false';
let headlightsOn = getSaved('rosso-headlights', 'true') !== 'false';

function setHeadlights(on: boolean): void {
  headlightsOn = on;
  renderer.setHeadlights(on);
  setSaved('rosso-headlights', String(on));
  pauseMenu?.refresh();
}
// Assigned once the DOM handlers exist (see createPauseMenu / createArcadeMenu below).
let pauseMenu: ReturnType<typeof createPauseMenu>;
let menu: ArcadeMenu | undefined;
/** Course (difficulty) of the last race: retry keeps it, the course select starts on it. */
let lastCourse: CourseConfig = getCourse(getSaved('rosso-course', 'normal'));
let loadProgress = 0;
/** Car select thumbnails rendered from the 3D models (renderer.thumbnails). */
let carThumbnails: Record<string, string> = {};
let bestScore = Number(getSaved('rosso-best', '0')) || 0;
let lastTimestamp = 0;
let accumulator = 0;
let hudAccumulator = 0;
let mapAccumulator = 0;
let notificationExpires = 0;
let bannerExpires = 0;
let collisionExpires = 0;
let frameCount = 0;
/** OutRun 2 style controls: keyboard (arrows + X/Z and WASD), both gamepad layouts and touch. */
const controls = createInput({ bindings: loadBindings() });
const touchButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-input]'));
/** Race HUD (gauges, stage line, skill chain, style rank) and the skill chain it shows. */
const hud = createHud(getElement('hud'));
let skillChain = createSkillChain();
/** Manga sound effects beside the car during drifts (subtle, not on every drift). */
// Words burst from above the rear tyre on the side the tail swings out to (renderer is created below).
const sfx = createOnomatopoeia(getElement('sfx-layer'), side => renderer?.rearTyreOnScreen(side) ?? null);
/** Goal photo on a drift magazine cover, shown between the goal and the result screen. */
const cover = createCoverShot(getElement('cover-overlay'));
/** True from the goal until the cover photo is taken: input is swallowed meanwhile. */
let coverPending = false;
let coverTimer = 0;
let input: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const infoDialog = getElement<HTMLDialogElement>('info-dialog');

function showError(message: string): void {
  setText('error-message', message);
  setHidden('error-overlay', false);
}

let renderer: ReturnType<typeof createRaceRenderer>;
let wasScraping = false;
/** Hard rail hits: a short slow-motion beat (time scale and length in ms, above this severity). */
const IMPACT_SLOW = { scale: 0.35, ms: 260, severity: 0.8 } as const;
let impactSlowUntil = 0;
/** Burnout-style beat on a rail hit: the hot flash on the hit side, and slow motion when it is hard. */
function impactBeat(severity: number, side: number): void {
  const flash = getElement('impact-flash');
  flash.style.setProperty('--side', side > 0 ? '78%' : '22%');
  flash.style.setProperty('--power', Math.min(1, 0.45 + severity * 0.4).toFixed(2));
  flash.classList.remove('on');
  void flash.offsetWidth;
  flash.classList.add('on');
  if (severity >= IMPACT_SLOW.severity) impactSlowUntil = performance.now() + IMPACT_SLOW.ms;
}
try {
  renderer = createRaceRenderer(getElement('viewport'), (loaded, total) => {
    loadProgress = Math.min(99, loaded / Math.max(1, total) * 100);
    if (!assetReady) menu?.setLoading(loadProgress, false);
  });
} catch (error) {
  console.error(error);
  getElement('reload-button').addEventListener('click', () => location.reload());
  showError('O navegador não conseguiu iniciar o WebGL 2. Ative a aceleração de hardware nas configurações do navegador e recarregue a pista.');
  throw error;
}

/** Subtle white arcade speed streaks over the 3D view (Auto Modellista style). */
const speedLines = createSpeedLines(getElement('viewport'));

/** Paint chosen per car in the car select (← / →), kept across sessions; absent means the factory colour. */
const PAINT_KEY = 'rosso-car-colors';
const carPaints: Record<string, string> = (() => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PAINT_KEY) ?? '{}');
    return saved && typeof saved === 'object' ? saved as Record<string, string> : {};
  } catch { return {}; }
})();
for (const car of CARS) {
  const color = paintColor(car, carPaints[car.id]);
  if (color !== car.color) renderer.setPaint(car.id, color);
  else delete carPaints[car.id];
}
function getPaint(carId: string): string | null {
  const car = CARS.find(candidate => candidate.id === carId);
  if (!car) return null;
  const color = paintColor(car, carPaints[carId]);
  return color === car.color ? null : color;
}
function setPaint(carId: string, color: string | null): void {
  const car = CARS.find(candidate => candidate.id === carId);
  if (!car) return;
  const next = color ? paintColor(car, color) : car.color;
  if (next === car.color) delete carPaints[carId]; else carPaints[carId] = next;
  renderer.setPaint(carId, next === car.color ? null : next);
  try { localStorage.setItem(PAINT_KEY, JSON.stringify(carPaints)); } catch { /* storage full or blocked */ }
}

function setSound(enabled: boolean): void {
  soundPreferred = enabled;
  audio.setEnabled(enabled);
  document.body.classList.toggle('sound-enabled', enabled);
  getElement('sound-button').setAttribute('aria-label', enabled ? 'Desativar som' : 'Ativar som');
  getElement('sound-button').setAttribute('title', enabled ? 'Som ativado' : 'Som desativado');
  setSaved('rosso-sound', String(enabled));
}


function setTransmission(next: Transmission): void {
  transmission = next;
  setSaved('rosso-transmission', next);
}

function setQuality(next: 'high' | 'low'): void {
  quality = next;
  renderer.setQuality(next);
  speedLines.setQuality(next);
  setText('quality-label', next === 'high' ? 'ALTA' : 'LEVE');
  pauseMenu?.refresh();
  getElement('quality-button').setAttribute('aria-label', `Qualidade gráfica ${next === 'high' ? 'alta' : 'leve'}`);
  getElement('quality-button').title = `Gráficos: ${next === 'high' ? 'alta qualidade' : 'modo leve'} · clique para alternar`;
  setSaved('rosso-quality', next);
}

/** Scenery rebuild of the last circuit change (a race waits for it). */
let circuitReady: Promise<void> = Promise.resolve();

/** Switch circuit from the menu: geometry, physics rails, scenery and its usual time of day. */
function setCircuit(id: string): void {
  if (CIRCUIT.id === id || mode !== 'garage') return;
  const circuit = selectCircuit(id);
  setSaved('rosso-circuit', circuit.id);
  simulation.setTrack(ROSSO_TRACK);
  state = createGame(selectedCar, transmission);
  circuitReady = renderer.setCircuit().catch(error => {
    console.error('Scenery loading error', error);
    showError('Não foi possível carregar o cenário desse circuito. Recarregue a página para tentar novamente.');
  });
}

async function setCar(id: string): Promise<void> {
  const car = CARS.find(candidate => candidate.id === id);
  if (!car) return;
  selectedCar = car.id;
  if (mode === 'garage') state = createGame(id, transmission);
  try { await renderer.setCar(id); }
  catch (error) {
    console.error('Vehicle loading error', error);
    showError('Não foi possível carregar o modelo 3D desse carro. Recarregue a página para tentar novamente.');
  }
}

function resetInputs(): void {
  controls.reset();
  touchButtons.forEach(button => button.classList.remove('pressed'));
  input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
}

function showNotification(title: string, detail = '', duration = 2.4): void {
  setText('notification-title', title);
  setText('notification-detail', detail);
  notificationExpires = performance.now() + duration * 1000;
  getElement('notification').classList.add('visible');
}

function showBanner(overline: string, main: string, caption: string, seconds = 2.5): void {
  setText('banner-overline', overline);
  setText('banner-main', main);
  setText('banner-caption', caption);
  getElement('race-banner').classList.toggle('long', main.length > 5);
  setHidden('race-banner', false);
  bannerExpires = performance.now() + seconds * 1000;
}

function setRacingUI(active: boolean): void {
  document.body.classList.toggle('racing', active);
  setHidden('garage', active);
  setHidden('hud', !active);
  setHidden('touch-controls', !active);
  if (!active) {
    setHidden('race-banner', true);
    getElement('notification').classList.remove('visible');
    getElement('speed-vignette').style.opacity = '0';
  }
}

/** Course select preview: the traffic loops around the previewed spot (no rules, no collisions). */
let previewDistance = 0;
function previewTraffic(dt: number): void {
  const step = Math.min(dt, 0.05);
  for (const car of traffic.cars) {
    car.previousDistance = car.distance;
    car.distance += car.direction * car.speed / 3.6 * step;
    if (car.distance < previewDistance - 60) car.distance += 1000;
    else if (car.distance > previewDistance + 940) car.distance -= 1000;
    car.previousDistance = car.distance;
  }
}

/** The course's traffic on the selected circuit (none on the downhill pass: pure drift). */
const scaledTraffic = new Map<string, TrafficConfig>();
function trafficFor(course: CourseConfig): TrafficConfig {
  if (CIRCUIT.trafficScale === 1) return course.traffic;
  const key = `${CIRCUIT.id}:${course.id}`;
  let config = scaledTraffic.get(key);
  if (!config) {
    const count = Math.round(course.traffic.count * CIRCUIT.trafficScale);
    config = { ...course.traffic, count, spacing: course.traffic.spacing / Math.max(0.1, CIRCUIT.trafficScale) };
    scaledTraffic.set(key, config);
  }
  return config;
}

/** Traffic for a course: rebuilds the car list when the course changes, then places it from `distance`. */
function applyCourseTraffic(course: CourseConfig, seed: number | undefined, distance: number): void {
  const config = trafficFor(course);
  if (traffic.config !== config) configureTraffic(traffic, config);
  resetTraffic(traffic, seed, distance);
  renderer.setTwoWay(course.traffic.oncomingLanes.length > 0);
}

async function startRace(course = lastCourse): Promise<void> {
  if (!assetReady || !physicsReady || loadingFailed || (mode !== 'garage' && mode !== 'paused' && mode !== 'result')) return;
  lastCourse = course;
  setSaved('rosso-course', course.id);
  resetInputs();
  infoDialog.close();
  setHidden('pause-overlay', true);
  results.hide();
  closeCover();
  sfx.clear();
  simulation.setTrack(ROSSO_TRACK);
  await circuitReady;
  state = createGame(selectedCar, transmission, undefined, 0, circuitTime(CIRCUIT, course.time), trafficFor(course).count === 0);
  applyCourseTraffic(course, state.rngState, state.distance);
  simulation.reset(state, traffic);
  capturePreviousPose();
  interpolationAlpha = 1;
  renderer.resetView();
  mode = 'countdown';
  pausedMode = 'race';
  countdown = 3.5;
  countdownDisplay = '';
  accumulator = 0;
  hudAccumulator = 1;
  mapAccumulator = 1;
  setRacingUI(true);
  menu?.hide();
  skillChain = createSkillChain();
  hud.reset();
  hud.setCar(state);
  audio.start().then(() => { setSound(soundPreferred); audio.playUi('start'); }).catch(() => setSound(false));
  await renderer.setCar(selectedCar);
  updateHud();
}

function setPaused(paused: boolean): void {
  if (paused && (mode === 'race' || mode === 'countdown')) {
    pausedMode = mode;
    mode = 'paused';
    resetInputs();
    pauseMenu.open();
    setHidden('pause-overlay', false);
    audio.playUi('change');
  } else if (!paused && mode === 'paused') {
    mode = pausedMode;
    resetInputs();
    accumulator = 0;
    setHidden('pause-overlay', true);
    audio.start().catch(() => {});
  }
}

function returnToGarage(screen: MenuScreen = 'mode'): void {
  mode = 'garage';
  results.hide();
  closeCover();
  sfx.clear();
  resetInputs();
  setHidden('pause-overlay', true);
  setRacingUI(false);
  state = createGame(selectedCar, transmission, undefined, 0, lastCourse.time);
  applyCourseTraffic(lastCourse, undefined, 0);
  capturePreviousPose();
  interpolationAlpha = 1;
  renderer.resetView();
  menu?.open(screen);
}

function finishRace(): void {
  if (mode === 'result') return;
  mode = 'result';
  resetInputs();
  setHidden('race-banner', true);
  // The result screen takes over: the race HUD goes away, the scene stays behind the panel.
  setHidden('hud', true);
  setHidden('touch-controls', true);
  const finished = state.status === 'finished';
  const previousBest = bestScore;
  const isRecord = state.score > bestScore;
  bestScore = Math.max(bestScore, Math.round(state.score));
  setSaved('rosso-best', String(bestScore));
  const course = lastCourse;
  sfx.clear();
  const resultData: Parameters<typeof results.show>[0] = {
    finished,
    rank: getResultRank(state),
    score: Math.round(state.score),
    best: previousBest,
    record: isRecord,
    course: course.name,
    courseJp: course.jp,
    car: carTitle(state.car).toUpperCase(),
    driver: getSaved(DRIVER_NAME_KEY, 'GUEST') || 'GUEST',
    elapsed: state.elapsed,
    distance: Math.max(0, Math.min(TOTAL_DISTANCE, state.distance) - state.courseStart),
    courseLength: TOTAL_DISTANCE - state.courseStart,
    drift: state.totalDriftDistance,
    bestDrift: state.bestDrift,
    missions: state.challengesCompleted,
    nearMisses: state.nearMisses,
    collisions: state.collisions,
    maxMultiplier: state.maxMultiplier,
    styleRank: skillChain.bestRank,
    classBefore: licenseClass(previousBest),
    classAfter: licenseClass(bestScore),
  };
  if (!finished) { results.show(resultData); return; }
  // GOAL: the car frozen as the player left it, a random photographer's angle, the photo a moment later,
  // then the result screen.
  coverPending = true;
  renderer.setCover(Math.random());
  window.clearTimeout(coverTimer);
  coverTimer = window.setTimeout(() => {
    if (!coverPending || mode !== 'result') return;
    void renderer.capturePhoto().then(photo => {
      if (!coverPending || mode !== 'result') return;
      coverPending = false;
      if (!photo) { renderer.setCover(null); results.show(resultData); return; }
      audio.playUi('shutter');
      const style = skillChain.bestRank >= 0 ? STYLE_RANKS[Math.min(STYLE_RANKS.length - 1, skillChain.bestRank)].letter : '';
      cover.show({
        photo,
        rank: resultData.rank,
        score: resultData.score,
        driver: resultData.driver,
        brand: state.car.brand,
        car: state.car.name,
        circuit: CIRCUIT.name.toUpperCase(),
        drift: resultData.drift,
        bestDrift: resultData.bestDrift,
        maxMultiplier: resultData.maxMultiplier,
        style,
        record: resultData.record,
        confirmKey: controls.padStyle === 'xbox' ? 'A' : controls.padStyle === 'playstation' ? '✕' : 'ENTER',
      }, () => {
        renderer.setCover(null);
        if (mode === 'result') results.show(resultData);
      });
    });
  }, 900);
}

/** Drop a cover in progress or on screen (retry, back to the menus). */
function closeCover(): void {
  coverPending = false;
  window.clearTimeout(coverTimer);
  cover.hide();
  renderer.setCover(null);
}

function capturePreviousPose(): void {
  previousPose.distance = state.distance;
  previousPose.lateral = state.lateral;
  previousPose.slip = state.slip;
  previousPose.yawOffset = state.yawOffset;
  previousPose.steering = state.steering;
  previousPose.speed = state.speed;
}

/** Copy the simulation state and blend the continuously moving values between the last two fixed steps. */
function getRenderState(alpha: number): GameState {
  Object.assign(renderState, state);
  const blend = (from: number, to: number) => from + (to - from) * alpha;
  renderState.distance = blend(previousPose.distance, state.distance);
  renderState.lateral = blend(previousPose.lateral, state.lateral);
  renderState.slip = blend(previousPose.slip, state.slip);
  renderState.yawOffset = blend(previousPose.yawOffset, state.yawOffset);
  renderState.steering = blend(previousPose.steering, state.steering);
  renderState.speed = blend(previousPose.speed, state.speed);
  if (FX_TIER && renderState.drifting) renderState.multiplier = Math.max(renderState.multiplier, FX_TIER);
  return renderState;
}

function processEvents(events: GameEvent[]): void {
  if (events.length) renderer.handleEvents(events);
  for (const event of events) {
    audio.playEvent(event);
    if (event.type === 'drift-start' || event.type === 'drift-transfer') {
      speedLines.pulse(0.25);
      // The word goes on the side the tail swings out to.
      sfx.trigger(event.type === 'drift-start' ? 'entry' : 'transfer', state.driftDirection ? -state.driftDirection : undefined);
    }
    else if (event.type === 'shift' && event.message === 'TROCA PERFEITA') { speedLines.pulse(0.35); sfx.trigger('shift', state.driftDirection ? -state.driftDirection : undefined); }
    else if (event.type === 'near-miss') sfx.trigger('nearmiss', state.driftDirection ? -state.driftDirection : undefined);
    if (event.type === 'collision') {
      collisionExpires = performance.now() + 190;
      if (event.kind === 'wall') impactBeat(event.severity ?? 1, Math.sign(state.lateral) || 1);
      if ((event.severity ?? 1) >= 0.6) sfx.trigger('crash', event.kind === 'wall' ? Math.sign(state.lateral) || 1 : undefined);
      getElement('collision-flash').style.opacity = '.65';
      if (!skillChain.active) hud.note(event.kind === 'traffic' ? 'BATIDA NO TRÂNSITO' : 'NO GUARD-RAIL', 'bad');
    } else if (event.type === 'challenge-complete') {
      hud.flashChallenge();
      hud.note('MISSÃO CUMPRIDA · +4 s', 'good');
    } else if (event.type === 'checkpoint') {
      // Small, beside the road (under the style rank, where the corner sign is), never over the racing line.
      hud.checkpoint(state.checkpointBonus, STAGES[state.stageIndex].name.toUpperCase());
    } else if (event.type === 'respawn') {
      hud.note('DE VOLTA À PISTA');
    } else if (event.type === 'finish' || event.type === 'timeout') {
      finishRace();
    }
  }
}

/** Skill chain events: banked credit goes to the score; HUD feed, hype lines, rank and audio cues. */
function processSkillEvents(events: SkillEvent[]): void {
  for (const event of events) {
    hud.onSkillEvent(event);
    if (event.type === 'skill') audio.playSkill(Math.min(4, Math.floor(skillChain.multiplier / 2)));
    else if (event.type === 'hype') speedLines.pulse(0.15 + event.level * 0.08);
    else if (event.type === 'rank' && event.rank > event.previous) {
      audio.playStyleRank(event.rank);
      speedLines.pulse(0.2 + event.rank * 0.05);
      if (event.rank >= 2) sfx.trigger('combo', state.driftDirection ? -state.driftDirection : undefined);
    }
    else if (event.type === 'chain-banked') { state.score += event.credit; audio.playChainBanked(event.total); }
    else if (event.type === 'chain-lost') audio.playChainLost();
  }
}

function requestShift(direction: 1 | -1): void {
  if (mode !== 'race' || transmission !== 'manual') return;
  const event = shiftGear(state, direction);
  if (event) processEvents([event]);
}

function updateInput(dt: number): void {
  input = controls.sample(dt, { speedKmh: state.speed, drifting: state.drifting });
  renderer.setDriverInput(input.throttle, input.brake);
  renderer.setStyleRank(mode === 'race' ? skillChain.rank : -1);
  const edges = controls.poll();
  if (mode === 'garage') {
    // The arcade menu owns navigation. Enter sends both start and confirm: count it once.
    if (infoDialog.open) { if (edges.includes('back') || edges.includes('confirm')) infoDialog.close(); return; }
    const confirmed = edges.includes('confirm');
    for (const edge of edges) {
      if (edge === 'start') { if (!confirmed) menu?.handle('start'); }
      else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm' || edge === 'back' || edge === 'prevTab' || edge === 'nextTab') menu?.handle(edge);
      if (mode !== 'garage') break;
    }
    return;
  }
  if (mode === 'result') {
    if (coverPending) return;
    if (cover.open) {
      if (edges.some(edge => edge === 'confirm' || edge === 'start' || edge === 'back')) { audio.playUi('confirm'); cover.handle('confirm'); }
      return;
    }
    const confirmed = edges.includes('confirm');
    for (const edge of edges) {
      if (edge === 'start') { if (!confirmed) results.handle('start'); }
      else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm' || edge === 'back') results.handle(edge);
      if (mode !== 'result') break;
    }
    return;
  }
  if (mode === 'paused') {
    // The pause menu owns navigation; Escape/B/Start (pause or back) count once per poll.
    if (pauseMenu.busy) return;
    let backed = false;
    for (const edge of edges) {
      if (edge === 'pause' || edge === 'back') { if (!backed) pauseMenu.handle('back'); backed = true; }
      else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm') pauseMenu.handle(edge as MenuEdge);
      if (mode !== 'paused') break;
    }
    return;
  }
  for (const edge of edges) {
    if (infoDialog.open) continue;
    if (edge === 'shiftUp') requestShift(1);
    else if (edge === 'shiftDown') requestShift(-1);
    else if (edge === 'camera' && mode === 'race') setCameraMode(cameraMode + 1);
    else if (edge === 'pause' && (mode === 'race' || mode === 'countdown')) { setPaused(true); break; }
  }
}

const debugPanel = DEBUG ? Object.assign(document.createElement('pre'), { className: 'debug-panel' }) : null;
if (debugPanel) {
  debugPanel.style.cssText = 'position:fixed;left:12px;bottom:84px;z-index:50;margin:0;padding:8px 10px;background:rgba(0,0,0,.72);color:#7fffd4;font:12px/1.35 monospace;pointer-events:none;white-space:pre';
  debugPanel.hidden = true;
  document.body.append(debugPanel);
}

/** `?debug`: drift director telemetry for tuning src/physics/handling.ts in the browser. */
function updateDebug(): void {
  if (!debugPanel) return;
  // Only over a race (an empty panel would sit as a black box over the menus).
  debugPanel.hidden = mode !== 'race' && mode !== 'countdown';
  if (debugPanel.hidden) return;
  const info = simulation.debug();
  const deg = (value: number) => `${(value * 180 / Math.PI).toFixed(1)}°`;
  debugPanel.textContent = [
    `model ${simulation.model}  car ${state.car.id}  ${state.transmission}`,
    `phase ${info?.phase ?? state.driftPhase}  drifting ${state.drifting}  kind ${state.driftEntryKind || '-'}`,
    `β ${deg(state.slip)}  βt ${info ? deg(info.targetBeta) : '-'}  λ ${info ? info.lambda.toFixed(2) : '-'}`,
    `r ${info ? info.yawRate.toFixed(2) : '-'} rad/s  θc ${info ? deg(info.courseOffset) : '-'}  yawOff ${deg(state.yawOffset)}`,
    `v ${state.speed.toFixed(0)} km/h  lat ${state.lateral.toFixed(2)}  gear ${state.gear}  steer ${state.steering.toFixed(2)}`,
    `respawns ${info?.respawns ?? 0}  ghost ${info ? info.ghost.toFixed(1) : '-'}  scrape ${state.scraping}`,
  ].join('\n');
}

function updateHud(dt = 0): void {
  hud.update(state, skillChain, dt, { countdown: mode === 'countdown' });
  getElement('speed-vignette').style.opacity = String(clamp((state.speed - 110) / 320, 0, .48));
}

function showControls(): void {
  const car = CARS.find(candidate => candidate.id === selectedCar) ?? CARS[0];
  getElement('dialog-content').innerHTML = `
    <div class="eyebrow">COMO JOGAR · 操作方法</div><h2>O DRIFT COMEÇA<br>ANTES DA CURVA.</h2>
    <p>Acelerador, freio, volante e câmbio, sem freio de mão. O drift sai da técnica, e os pontos do combo só entram na pontuação quando você encerra o drift sem bater.</p>
    <div class="control-grid"><div><kbd>↑ / X / W</kbd> Acelerar</div><div><kbd>↓ / Z / S</kbd> Frear</div><div><kbd>← → / A D</kbd> Volante</div><div><kbd>Q / E</kbd> Reduzir / subir marcha</div><div><kbd>C</kbd> Câmera</div><div><kbd>H</kbd> Faróis</div><div><kbd>ESC</kbd> Pausar</div><div><kbd>ESPAÇO</kbd> Toque de drift (atalho)</div></div>
    <h3>01 · TOQUE NO FREIO</h3><p>Acima de 75 km/h, esterce para a curva e dê um toque curto no freio sem soltar o acelerador. Segurar o freio vira frenagem, não drift.</p>
    <h3>02 · TROCA RÁPIDA Q → E</h3><p>No câmbio manual, esterçando, reduza e suba de novo em menos de meio segundo. O carro entra de lado com mais força, sem perder velocidade. Durante um drift, a troca rápida para o outro lado transfere o drift e mantém o combo.</p>
    <h3>03 · SEGURE E SAIA LIMPO</h3><p>Acelerador no fundo: mais volante abre o ângulo, menos volante fecha. Volante ao centro ou contraesterço endireita o carro e confirma os pontos.</p>
    <h3>04 · MISSÕES E CHECKPOINTS</h3><p>Cada trecho tem uma missão (ângulo, tempo de lado, pontos, ultrapassagens, troca perfeita…). Missão concluída rende pontos e +4 s; checkpoint rende +63 s. Bater perde o combo e tempo.</p>
    <h3>CÂMBIO · ${car.name.toUpperCase()}</h3><p>Troque perto de <strong>${formatNumber(car.shiftRpm)} RPM</strong> para uma troca perfeita (impulso extra).</p>
    <table><thead><tr><th>TROCA</th><th>VELOCIDADE</th><th>GIRO IDEAL</th></tr></thead><tbody>${car.shiftSpeeds.map((speed, index) => `<tr><td>${index + 1}ª → ${index + 2}ª</td><td>${speed} km/h</td><td>${formatNumber(car.shiftRpm)} RPM</td></tr>`).join('')}</tbody></table>
    <h3>CONTROLE · LAYOUT OUTRUN 2</h3><div class="control-grid"><div><kbd>RT / R2</kbd> Acelerar</div><div><kbd>LT / L2</kbd> Frear (toque = drift)</div><div><kbd>Analógico / D-pad</kbd> Volante</div><div><kbd>X / ▢</kbd> Subir marcha</div><div><kbd>B / ○</kbd> Reduzir marcha</div><div><kbd>Y / △</kbd> Câmera</div><div><kbd>START / OPTIONS</kbd> Pausar</div><div><kbd>LB RB / L1 R1</kbd> Marchas (também)</div></div>
    <p class="note">Controles XInput (Xbox) e DualSense (PS5) com o layout do OutRun 2 do Xbox. Troca rápida no controle: B → X (ou LB → RB) em menos de meio segundo. Nos menus, A / ✕ confirma e B / ○ volta; LB / RB trocam a montadora na escolha do carro. As faixas de troca são calibradas para este jogo arcade e não servem como instrução para dirigir os carros reais.</p>`;
  infoDialog.showModal();
}

async function showCredits(): Promise<void> {
  getElement('dialog-content').innerHTML = '<h2>MIDNIGHT MIAMI DRIFT</h2><p>Carregando os créditos dos modelos…</p>';
  infoDialog.showModal();
  try {
    const response = await fetch('./assets/vehicle-credits.json');
    if (!response.ok) throw new Error('credits');
    const data = await response.json() as { vehicles: { title: string; artist: string; sourceUrl: string; license: string; licenseUrl: string }[] };
    const list = document.createElement('ul');list.className = 'credits-list';
    for (const vehicle of data.vehicles) {
      const li = document.createElement('li');
      const source = document.createElement('a');source.href = vehicle.sourceUrl;source.target = '_blank';source.rel = 'noopener noreferrer';source.textContent = vehicle.title;
      const license = document.createElement('a');license.href = vehicle.licenseUrl;license.target = '_blank';license.rel = 'noopener noreferrer';license.textContent = vehicle.license;
      li.append(source, document.createTextNode(` · ${vehicle.artist} · `), license);list.append(li);
    }
    getElement('dialog-content').innerHTML = `<div class="eyebrow">CRÉDITOS & RECURSOS</div><h2>MIDNIGHT MIAMI DRIFT</h2><p>Modelos gratuitos da comunidade, integrados e otimizados para o navegador. Cada carro tem um modelo detalhado para pilotagem e uma versão leve para o trânsito e as miniaturas.</p><h3>CARROS · MODELOS 3D</h3><div id="vehicle-credits-list"></div><p class="note">Modificações: simplificação de malha, recompressão Draco, escala, orientação, pintura e materiais; nos japoneses, nos clássicos dos anos 80, no 911, no táxi e nas viaturas, as rodas foram separadas para girar; o AE86 perdeu o letreiro de loja da porta e as placas originais, a Dino 246 GTS é a Dino 246 convertida em spider targa (sem o teto, vidros abaixados), o 911 ganhou uma pintura de corrida própria na textura e o táxi, um emblema próprio “MIAMI CAB” no lugar do nome de uma empresa real. Os modelos de trânsito usam menos polígonos e texturas.</p><h3>CENÁRIOS</h3><p>Kenney (Nature Kit, City Kit Suburban e Commercial, Tower Defense Kit) e Quaternius, sob <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>. Sob <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>, via <a href="https://poly.pizza" target="_blank" rel="noopener">Poly Pizza</a>: “Telephone pole” por Poly by Google, “Japanese Stone Lamp” por Flopsi, “Torii Gate” por Hattie Stroud, “Low poly vending machine” por Anastasiia Ku e “Lifeguard Tower” por Daniel Doran. A estrada, o relevo da serra, os prédios de Miami, o mar e o céu são gerados pelo jogo.</p><h3>SOM</h3><p>Motores, pneus, batidas, vento e sons de interface: gravações <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a> de criadores da Freesound, OpenGameArt e Kenney. Loop de pneu “Car tire squeal skid loop”, por audible-edge (Tom Haigh), edição de loop de qubodup, sob <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. A trilha Coast FM é sintetizada no navegador. Lista completa em <a href="./assets/CREDITS.txt" target="_blank" rel="noopener">CREDITS.txt</a>.</p><h3>TECNOLOGIA & TIPOGRAFIA</h3><p><a href="https://threejs.org" target="_blank" rel="noopener">Three.js</a> · MIT. <a href="https://rapier.rs" target="_blank" rel="noopener">Rapier</a> · Apache 2.0. Barlow, Barlow Condensed, Saira, Dela Gothic One, Yuji Syuku, Shippori Mincho B1 e DSEG7 · SIL Open Font License. Logotipo, telas, efeitos e interface são produzidos para este jogo.</p><h3>LOGOTIPOS</h3><p>Logotipos Ferrari, Lamborghini e McLaren das telas de montadora e de carro: arquivos do <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a> em domínio público, marcas registradas de seus titulares. Toyota, Mazda, Nissan, Honda, Porsche e Police aparecem só com o nome, em letreiro próprio do jogo. A pintura de corrida do 911 (branco, verde e vermelho) é original, sem logotipo de patrocinador; “Miami Cab” é uma frota fictícia. As viaturas têm pinturas genéricas, sem órgão policial real; Fairheaven, Negotiator, Phoenix, Thunderbolt, Urban e Saba são marcas fictícias do autor dos modelos.</p><p class="note">Projeto independente inspirado em corridas arcade. All trademarks and copyrights associated with the manufacturers, cars, models, trade names, brands and visual images depicted in this game are the property of their respective owners. Não há vínculo oficial com as fabricantes nem com outros jogos.</p>`;
    getElement('vehicle-credits-list').append(list);
  } catch { getElement('dialog-content').innerHTML = '<h2>CRÉDITOS</h2><p>Os modelos de carro usam licenças CC BY 4.0 e CC BY 3.0. Cenários Kenney e Quaternius CC0 e Poly Pizza CC BY 3.0, Three.js MIT. Os créditos completos estão no arquivo <a href="./assets/VEHICLE_CREDITS.txt">VEHICLE_CREDITS.txt</a>.</p>'; }
}

getElement('pause-button').addEventListener('click', () => setPaused(true));
getElement('home-link').addEventListener('click', event => { event.preventDefault(); if (mode === 'garage') return; if (mode === 'paused' || mode === 'result') returnToGarage(); else setPaused(true); });
getElement('touch-up').addEventListener('click', () => requestShift(1));
getElement('touch-down').addEventListener('click', () => requestShift(-1));
getElement('close-dialog').addEventListener('click', () => infoDialog.close());
infoDialog.addEventListener('click', event => { if (event.target === infoDialog) { const bounds = infoDialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) infoDialog.close(); } });
getElement('reload-button').addEventListener('click', () => location.reload());
getElement('quality-button').addEventListener('click', () => setQuality(quality === 'high' ? 'low' : 'high'));
getElement('sound-button').addEventListener('click', () => { audio.start().then(() => setSound(!soundPreferred)).catch(() => showNotification('ÁUDIO INDISPONÍVEL', 'O navegador não liberou a saída de som.')); });
getElement('fullscreen-button').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { showNotification('TELA CHEIA', 'Use F11 no navegador para ampliar a pista.'); }
});

for (const button of touchButtons) {
  const control = button.dataset.input as TouchControl;
  const release = (event: PointerEvent) => { event.preventDefault(); controls.setTouch(control, false); button.classList.remove('pressed'); };
  button.addEventListener('pointerdown', event => { event.preventDefault(); button.setPointerCapture(event.pointerId); controls.setTouch(control, true); button.classList.add('pressed'); });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', () => { controls.setTouch(control, false); button.classList.remove('pressed'); });
}

window.addEventListener('keydown', event => {
  if (infoDialog.open) return;
  if (mode !== 'garage' && mode !== 'result' && controls.isGameKey(event.code)) event.preventDefault();
  if ((event.code === 'Enter' || event.code === 'NumpadEnter' || (event.code === 'Space' && mode === 'garage')) && (mode === 'garage' || mode === 'result')) event.preventDefault();
  controls.handleKeyDown(event);
  if (event.repeat) return;
  if (event.code === 'KeyR' && !pauseMenu.busy && (mode === 'paused' || mode === 'result')) void startRace();
  if (event.code === 'KeyH' && !event.repeat && (mode === 'race' || mode === 'countdown')) {
    setHeadlights(!headlightsOn);
    hud.note(headlightsOn ? 'FARÓIS LIGADOS' : 'FARÓIS DESLIGADOS');
  }
});
window.addEventListener('keyup', event => controls.handleKeyUp(event));
// Start the AudioContext on the first gesture (not at race start): output devices take a moment to open,
// and the garage gets its menu sounds.
const unlockAudio = () => {
  window.removeEventListener('pointerdown', unlockAudio, true);
  window.removeEventListener('keydown', unlockAudio, true);
  audio.start().then(() => setSound(soundPreferred)).catch(() => {});
};
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);
window.addEventListener('blur', () => { resetInputs();setPaused(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInputs();setPaused(true); } });
window.addEventListener('resize', () => { renderer.resize(); speedLines.resize(); });
window.addEventListener('contextmenu', event => { if (mode === 'race') event.preventDefault(); });
window.addEventListener('gamepadconnected', event => {
  const sony = /054c|dualsense|dualshock|playstation|wireless controller/i.test(event.gamepad.id);
  showNotification('CONTROLE CONECTADO', sony
    ? 'R2 acelera · L2 freia · ▢ sobe e ○ reduz marcha · △ câmera · OPTIONS pausa'
    : 'RT acelera · LT freia · X sobe e B reduz marcha · Y câmera · START pausa');
});

function animate(timestamp: number): void {
  // Schedule first: an exception in one frame must not freeze the game loop for good.
  requestAnimationFrame(animate);
  const dt = Math.min((timestamp - (lastTimestamp || timestamp)) / 1000, .055);
  lastTimestamp = timestamp;
  frameCount++;
  updateInput(dt);
  if (mode === 'countdown') {
    countdown -= dt;
    const display = countdown > .5 ? String(Math.ceil(countdown - .5)) : 'VAI!';
    if (display !== countdownDisplay) {
      countdownDisplay = display;
      showBanner(display === 'VAI!' ? 'É SUA VEZ' : 'PREPARE-SE', display, display === 'VAI!' ? 'ACELERE · ENCONTRE SUA LINHA' : state.car.name.toUpperCase(), 1.1);
      audio.playEvent({ type: 'shift', message: display, value: display === 'VAI!' ? 5 : 2 });
    }
    if (countdown <= 0) { mode = 'race';accumulator = 0;capturePreviousPose();interpolationAlpha = 0; }
  }
  if (mode === 'race') {
    // Impact time: after a hard rail hit the whole race runs slower for a moment (simulation and effects).
    const slow = performance.now() < impactSlowUntil ? IMPACT_SLOW.scale : 1;
    accumulator = Math.min(accumulator + dt * slow, .1);
    while (accumulator >= FIXED_STEP && state.status === 'running') {
      capturePreviousPose();
      const stepEvents = simulation.step(state, traffic, input, FIXED_STEP);
      processEvents(stepEvents);
      processSkillEvents(stepSkills(skillChain, state, traffic, stepEvents, FIXED_STEP));
      accumulator -= FIXED_STEP;
    }
    // Guard rail grind: a word on the rail side when a scrape starts.
    if (state.scraping && !wasScraping) sfx.trigger('scrape', Math.sign(state.lateral) || 1);
    wasScraping = state.scraping;
    // Render between the last two fixed steps so motion is continuous at any display refresh rate.
    interpolationAlpha = state.status === 'running' ? accumulator / FIXED_STEP : 1;
  }
  const view = mode === 'race' || mode === 'paused' ? getRenderState(interpolationAlpha) : getRenderState(1);
  const effectsDt = mode === 'race' && performance.now() < impactSlowUntil ? dt * IMPACT_SLOW.scale : dt;
  renderer.render(view, traffic, mode, mode === 'paused' || mode === 'result' ? 0 : effectsDt, timestamp / 1000, cameraMode, interpolationAlpha);
  sfx.update();
  speedLines.render(mode === 'paused' ? 0 : dt, { speedKmh: view.speed, drifting: state.drifting, active: mode === 'race' });
  audio.update(state, mode === 'race' || mode === 'countdown', dt, input, traffic.cars);
  if (mode === 'garage') {
    menu?.update(dt);
    if (menu?.screen === 'course') previewTraffic(dt);
    if (debugPanel && !debugPanel.hidden) updateDebug();
  }
  else {
    if (mode === 'result') { cover.update(dt); results.update(dt); }
    hudAccumulator += dt;mapAccumulator += dt;
    updateHud(mode === 'paused' ? 0 : dt);
    if (hudAccumulator > .06) { updateDebug(); hudAccumulator = 0; }
    if (mapAccumulator > .16) { hud.drawMap(state); mapAccumulator = 0; }
  }
  if (notificationExpires && timestamp > notificationExpires) { getElement('notification').classList.remove('visible');notificationExpires = 0; }
  if (bannerExpires && timestamp > bannerExpires && mode !== 'countdown') { setHidden('race-banner', true);bannerExpires = 0; }
  if (collisionExpires && timestamp > collisionExpires) { getElement('collision-flash').style.opacity = '0';collisionExpires = 0; }
}

function setCameraMode(index: number): void {
  cameraMode = ((index % CAMERA_PRESETS.length) + CAMERA_PRESETS.length) % CAMERA_PRESETS.length;
  setSaved('rosso-camera-id', CAMERA_PRESETS[cameraMode].id);
  audio.setCameraMode(CAMERA_PRESETS[cameraMode].id);
}

function setVolumes(next: Partial<Volumes>): void {
  audio.setVolumes(next);
  setSaved('rosso-volumes', JSON.stringify(audio.volumes));
}

function setMusic(enabled: boolean): void {
  audio.setMusicEnabled(enabled);
  setSaved('rosso-music', String(enabled));
  if (enabled) { setSound(true); audio.start().catch(() => setSound(false)); }
}

async function toggleFullscreen(): Promise<void> {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { showNotification('TELA CHEIA', 'Use F11 no navegador para ampliar a pista.'); }
}

pauseMenu = createPauseMenu(getElement('pause-overlay'), {
  resume: () => setPaused(false),
  restart: () => void startRace(),
  garage: returnToGarage,
  camera: { labels: CAMERA_PRESETS.map(preset => preset.label), get: () => cameraMode, set: setCameraMode },
  cinematic: { get: () => cinematicEnabled, set: value => { cinematicEnabled = value; renderer.setCinematic(value); setSaved('rosso-cinematic', String(value)); } },
  headlights: { get: () => headlightsOn, set: setHeadlights },
  sound: { get: () => soundPreferred, set: value => { audio.start().then(() => setSound(value)).catch(() => setSound(false)); setSound(value); } },
  music: { get: () => audio.musicEnabled, set: setMusic },
  volumes: { get: () => audio.volumes, set: setVolumes },
  quality: { get: () => quality, set: setQuality },
  fullscreen: { get: () => !!document.fullscreenElement, toggle: toggleFullscreen },
  controls,
  saveBindings,
  playUi: cue => audio.playUi(cue),
});
document.addEventListener('fullscreenchange', () => { pauseMenu.refresh(); menu?.refresh(); });

const results = createResultScreen(getElement('result-overlay'), {
  retry: () => void startRace(),
  courseSelect: () => returnToGarage('course'),
  menu: () => returnToGarage('mode'),
  playUi: cue => audio.playUi(cue),
});

menu = createArcadeMenu(getElement('garage'), {
  getCar: () => selectedCar,
  setCar: id => void setCar(id),
  getTransmission: () => transmission,
  setTransmission,
  headlights: { get: () => headlightsOn, set: setHeadlights },
  camera: { labels: CAMERA_PRESETS.map(preset => preset.label), get: () => cameraMode, set: setCameraMode },
  quality: { get: () => quality, set: setQuality },
  sound: { get: () => soundPreferred, set: value => { audio.start().then(() => setSound(value)).catch(() => setSound(false)); setSound(value); } },
  music: { get: () => audio.musicEnabled, set: setMusic },
  fullscreen: { get: () => !!document.fullscreenElement, toggle: () => void toggleFullscreen() },
  bestScore: () => bestScore,
  personality: id => PERSONALITIES[id] ?? PERSONALITIES.f40,
  getCourse: () => lastCourse.id,
  getCircuit: () => CIRCUIT.id,
  setCircuit,
  getPaint,
  setPaint,
  previewCourse: (id, distance) => {
    // Course select backdrop: the chosen course's traffic (density, oncoming cars) rolling past the camera.
    if (mode !== 'garage') return;
    applyCourseTraffic(getCourse(id), undefined, distance - 200);
    previewDistance = distance;
  },
  start: id => void startRace(getCourse(id)),
  showControls,
  showCredits: () => void showCredits(),
  setView: view => renderer.setGarageView(view),
  playUi: cue => audio.playUi(cue),
  playRev: id => audio.playRev(id),
  thumbnail: id => carThumbnails[id] ?? null,
  padStyle: () => controls.padStyle,
});
void renderer.thumbnails.then(thumbnails => { carThumbnails = thumbnails; menu?.refresh(); });

setTransmission(transmission);
// Every stage runs at night (moonlight, street lamps, headlights).
renderer.setTimeOfDay('night');
setHeadlights(headlightsOn);
setQuality(quality);
setSound(soundPreferred);
audio.setMusicEnabled(getSaved('rosso-music', 'false') === 'true');
renderer.setCinematic(cinematicEnabled);
audio.setCameraMode(CAMERA_PRESETS[cameraMode].id);
void setCar(selectedCar);
menu.open('title');
menu.setLoading(loadProgress, false);
const physicsLoad = createSimulation(requestedModel(location.search)).then(created => { simulation = created; }).catch(error => {
  console.error('Physics unavailable, using the legacy model', error);
  simulation = createLegacySimulation();
}).finally(() => { physicsReady = true; });
Promise.all([renderer.ready, physicsLoad]).then(() => {
  assetReady = true;
  menu?.setLoading(100, true);
}).catch(error => {
  loadingFailed = true;
  console.error('Asset load failed', error);
  menu?.setLoading(loadProgress, false, true);
  showError('Algum modelo 3D não carregou. Verifique sua conexão e recarregue a página para preparar os carros.');
});
requestAnimationFrame(animate);

// Read-only diagnostics, also useful when investigating browser compatibility.
Object.defineProperty(window, '__rossoCoast', { value: {
  audio: () => audio.debug(),
  getState: () => ({ mode, model: simulation.model, phase: state.driftPhase, collisions: state.collisions, car: state.car.id, speed: state.speed, distance: state.distance, gear: state.gear, rpm: state.rpm, drift: state.drifting, driftKind: state.driftEntryKind, lateral: state.lateral, slip: state.slip, steering: state.steering, cameraMode, score: state.score, assetsReady: assetReady, frames: frameCount, renderer: renderer.getStats() }),
}, writable: false });

// `?debug`: end the current race on demand (result screen checks without driving the whole coast).
if (DEBUG) Object.defineProperty(window, '__rossoDebug', { value: {
  /** Traffic around the player: course, car count, oncoming cars and the nearest cars ahead (distance, lane, way). */
  traffic() {
    const ahead = traffic.cars.map(car => ({ d: Math.round(car.distance - state.distance), lat: car.lateral, dir: car.direction }))
      .filter(car => car.d > -40 && car.d < 600).sort((a, b) => a.d - b.d);
    return { course: lastCourse.id, count: traffic.cars.length, oncoming: traffic.cars.filter(car => car.direction < 0).length, ahead };
  },
  /** A guard rail hit now (effects only: sparks, debris, flash, light, shake, slow motion; no time penalty). */
  railHit(severity = 1) { if (mode === 'race') processEvents([{ type: 'collision', kind: 'wall', severity }]); },
  /** Show the checkpoint card now (HUD layout checks). */
  checkpoint(bonus = 30) { hud.checkpoint(bonus, STAGES[state.stageIndex].name.toUpperCase()); },
  /** Show a manga sound effect now (skips the chance and the cooldown). */
  sfx(kind: SfxKind = 'entry', side = 1) { sfx.trigger(kind, side, true); },
  /** Move the car to `distance` on the course at `speedKmh` (tunnel, scenery and effect checks). */
  teleport(distance: number, speedKmh = 200) {
    if (mode !== 'race') return;
    state.distance = distance;
    state.speed = speedKmh;
    state.yawOffset = 0;
    simulation.reset(state, traffic);
  },
  /**
   * End the race now; `styleRank` (0..6, D..SSS) previews the best stylish rank on the result screen. `inPlace`
   * keeps the car where it is (goal photo checks) instead of moving it to the finish line.
   */
  finish(finished = true, styleRank?: number, inPlace = false) {
    if (mode !== 'race' && mode !== 'countdown') return;
    if (styleRank !== undefined) skillChain.bestRank = Math.max(skillChain.bestRank, styleRank);
    state.status = finished ? 'finished' : 'failed';
    if (finished && !inPlace) state.distance = TOTAL_DISTANCE;
    finishRace();
  },
}, writable: false });
