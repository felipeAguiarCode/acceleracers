import { EPISODE_BY_ID, validateStoryContent, type StoryEpisode } from './battle/story';
import { markStoryStarted, prepareStoryRun, settleStoryRun, storyCarColor, storyPosition, type Campaign, type StoryRun } from './battle/storyProgress';
import { createStoryStore, storyId } from './battle/storySave';
import { content } from './content/catalog';
import { CARS, LAUNCH, STAGES, TOTAL_DISTANCE, applyLaunch, carForMode, carTitle, createGame, getResultRank, revInPlace, shiftGear, type GameState, type GameEvent, type Transmission, type GameInput } from './game';
import { paintColor } from './paints';
import { createRaceRenderer, type RivalView, type ViewMode } from './renderer';
import { ROSSO_TRACK, getRoadSample } from './track';
import { CIRCUIT, circuitCourse, circuitGroup, circuitForMode, circuitTime, selectCircuit, tunnelRushAt } from './circuits';
import { HEART_CONNECTOR_END, commitHeartFork } from './heartRoads';
import { LANES, configureTraffic, createTraffic, oncomingLanesOf, resetTraffic } from './traffic';
import { createLegacySimulation, createSimulation, requestedModel, type Simulation } from './simulation';
import { COMMON, getHandling } from './physics/handling';
import { CAMERA_PRESETS, CORNER_ROLL, CRASH_CAM, DEFAULT_CAMERA } from './render/camera';
import { RUMBLE, createRumble } from './rumble';
import { instability, isLeaning, leanAmount, twoWheelImpact } from './twoWheel';
import { createRaceAudio, type MusicTrackInfo, type RivalSound, type Volumes } from './audio';
import { createEurobeatRadio, type MusicManifestTrack } from './audio/music';
import { DEFAULT_VOLUMES, VOLUMES_VERSION, migrateVolumes } from './audio/mixer';
import { PAD, PAD_BINDABLE, assignPadButton, createInput, keyLabel, loadBindings, loadInputDevice, loadPadBindings, padButtonLabel, padButtonPair, saveBindings, saveInputDevice, savePadBindings, type Action, type GearAction, type TouchControl } from './input';
import { browserGamepads, isWheelDevice, loadRacingWheel } from './racingWheel';
import { showWheelSetup } from './ui/wheelSetup';
import { createPauseMenu, type MenuEdge, type PauseInfo } from './ui/pauseMenu';
import { DRIVER_NAME_KEY, GAME_LABEL, circuitTimeShot, createArcadeMenu, isDuelGame, isPointRaceGame, licenseClass, type ArcadeMenu, type GameType, type MenuScreen } from './ui/arcadeMenu';
import { CALL_AT, PICKUP_SECONDS, SMS_AT } from './taxiTrip';
import { createTaxiRush, taxiFrame, type TaxiEvent } from './taxiRush';
import { taxiRatingText } from './ui/taxiStars';
import { ROAD_OBSTACLES } from './obstacles';
import { BATTLE_DISTANCES, DISTANCE_METERS, ROLLING_START, createBattleSession, gridLanes, placeOnGrid, type BattleDistance, type BattleSession, type BattleStepResult } from './battle/session';
import { drawPack, PACK_INTRO_SECONDS } from './battle/packRace';
import { rollingIntroAt } from './render/rollingIntroCamera';
import { ARRIVAL, VERSUS_ROLL, arrivalPose, launchSpread, rivalLaunchPedal, rivalLaunchShare, versusRoll, type ArrivalShot } from './battle/arrival';
import { createRivalCard, rollingIntroSoundsAt } from './ui/rivalCard';
import { createTalk, createTalkMemory, introSeconds, passStyle, phoneTimeline, rollingIntro, sayIntro, sayLine, sayMessage, stepTalk, talkFace, typeSeconds, type PhoneKind, type TalkEvent, type TalkState } from './battle/talk';
import { RIVALS, isRival, migrateRivalId, rivalAccent, rivalById, rivalCar, rivalPaint, type RivalProfile } from './battle/rivals';
import { createMood, stepMood, type LaunchGrade as MoodLaunch, type MoodEvent, type MoodState, type MoodView } from './battle/mood';
import { faceExpressions, preloadFaces } from './battle/faces';
import { duelCar, duelRivalCar } from './battle/match';
import { settleOutcome, spShare, type BattleReason } from './battle/rules';
import type { MistakeKind } from './ai/mistakes';
import { createBattleHud, type BattleHudDriver } from './ui/battleHud';
import { VERSUS, createVersusScreen } from './ui/versusScreen';
import { createBattleResult, reasonText } from './ui/battleResult';
import { createContinueScreen } from './ui/continueScreen';
import { type CourseConfig, type TrafficConfig } from './courses';
import { createResultScreen } from './ui/resultScreen';
import { START_LIGHTS, createStartLights, lightPhase } from './ui/startLights';
import { createLoadingScreen, type LoadingControls } from './ui/loadingScreen';
import { createPadToast } from './ui/padToast';
import { createMobileWarning } from './ui/mobileWarning';
import { createCrashOverlay } from './ui/crashCam';
import { warmOverlays } from './ui/warmOverlays';
import { type MeterType } from './ui/meters';
import { credits } from './ui/credits';
import { createCoinSlot } from './ui/coinSlot';
import { PERF_KEYS, createPerfOverlay } from './ui/perfOverlay';
import { createSpeedLines } from './render/speedLines';
import { createDraftMeter } from './ui/draftMeter';
import { clampStep, createFrameGovernor, holdGovernor, loadSteps, stepGovernor, type RenderLoad } from './render/frameGovernor';
import { QUALITY_LABEL, ULTRA, baseQuality, nextQuality, parseQuality, type Quality } from './render/quality';
import { parseRaceWeather, type RaceWeather } from './procedural/raceWeather';
import { DEFAULT_HANDICAP, parseHandicap, setHandicapSlider } from './battle/handicap';
import { setCanvasDetail } from './world/common';
import { TRAFFIC_POOL } from './physics/trafficPool';
import { createHudPreferences } from './ui/hudPreferences';
import { createCurveWarnings } from './curveWarnings';
import { DEFAULT_TIME_OF_DAY, parseTimeOfDay, type LightingChoice, type TimeOfDay } from './render/atmosphere';
import { createHud } from './ui/hud';
import { STYLE_RANKS, createSkillChain, stepSkills, type SkillEvent } from './skills';
import { createCoverShot } from './ui/coverShot';
import { createOnomatopoeia, type SfxKind } from './ui/onomatopoeia';
import { DRIFT_CALL_WORDS, createDriftCaller, createDriftCallView, placeDuelCall } from './ui/driftCall';
import { BATTLE_CALLS, createBattleCaller, type BattleCallKind } from './battle/calls';

const getElement = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI: ${id}`);
  return element as T;
};
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const formatNumber = (value: number) => Math.floor(value).toLocaleString('en-US');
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
  'ford-gt': { year: '2005', line: 'GT · SUPERCHARGED V8', handling: 'Brake before turning in. The rear tyres take the supercharged torque as you open the steering.' },
  'subaru-impreza-gdb': { year: '2006', line: 'GDB · WRX STI', handling: 'The turbo boxer and four driven wheels pull hard out of a long bend.' },
  'nissan-silvia-s15': { year: '1999', line: 'S15 · SPEC-R CUSTOM', handling: 'The rear settles into long slides under boost. Close ratios keep the turbo spinning.' },
  'honda-s2000': { year: '1999', line: 'AP1 · S2000', handling: 'Keep the F20C above the cam change. The short wheelbase rewards a measured throttle on corner exit.' },
  'honda-integra-sj': { year: '1996', line: 'EK3 · INTEGRA SJ VXi', handling: 'Lift into a bend to settle the nose, then let the front wheels pull the light sedan out.' },
  'toyota-trueno-zenki': { year: '1983', line: 'ZENKI · 4A-GE', handling: 'A short wheelbase and light nose make it quick to rotate.' },
  'chrysler-saratoga': { year: '1960', line: 'SARATOGA · GOLDEN LION', handling: 'The long chassis takes a set before the rear wheels break loose.' },
  'dodge-viper-gts': { year: '1996', line: 'SR II · VIPER GTS', handling: 'The long V10 pulls from low revs. Feed the throttle in as the rear tyres load up.' },
  'mitsubishi-lancer-evo-vii': { year: '2001', line: 'CT9A · 4G63 TURBO AWD', handling: 'All-wheel drive pulls the nose towards the exit once the turbo comes on.' },
  'mazda-rx7-veilside': { year: '1997', line: 'FD3S · VEILSIDE FORTUNE', handling: 'The rotary likes revs. A short wheelbase lets the rear change direction quickly.' },
  'fiat-uno': { year: '2001', line: 'FIRE 1.0 · ROOF LADDER', handling: 'Progressive turn-in and a steady exit.' },
  'volkswagen-fusca': { year: '1971', line: 'BOXER 1.3 · AIR COOLED', handling: 'Quick to rotate. Catch the slide early.' },
  'pagani-zonda': { year: '1999', line: 'AMG V12 6.0 · MID ENGINE', handling: 'Progressive turn-in and a steady exit.' },
  'toyota-86-gt': { year: '2012', line: 'FA20 BOXER 2.0 · ZN6', handling: 'Progressive turn-in and a steady exit.' },
  'toyota-2000gt': { year: '1967', line: '3M TWIN CAM 2.0 · MF10', handling: 'Quick to rotate. Catch the slide early.' },
  'toyota-celica-supra': { year: '1984', line: '5M-GE 2.8 · MA61L', handling: 'Progressive turn-in and a steady exit.' },
  'toyota-mr2': { year: '1996', line: '3S-GTE 2.0 · MID ENGINE', handling: 'Quick to rotate. Catch the slide early.' },
  'toyota-chaser': { year: '1996', line: '1JZ-GTE 2.5 · JZX100', handling: 'Progressive turn-in and a steady exit.' },
  'toyota-mark-ii': { year: '1996', line: '1JZ-GTE 2.5 · JZX100', handling: 'Progressive turn-in and a steady exit.' },
  'toyota-soarer': { year: '1991', line: '1JZ-GTE 2.5 · JZZ30', handling: 'Stable in long bends. Settle the weight before turn-in.' },
  f40: { year: '1987', line: 'ANALOG TURBO PURIST', handling: 'A lively rear end rewards precise throttle control.' },
  'ferrari-testarossa': { year: '1984', line: 'FLAT-TWELVE AND SIDE STRAKES', handling: 'Wide and stable in long, sweeping drifts.' },
  'ferrari-512tr': { year: '1991', line: 'THE 1990S TESTAROSSA', handling: 'Firmer than the Testarossa, with wide, controlled drifts.' },
  'ferrari-dino': { year: '1972', line: 'ENZO’S V6 TRIBUTE TO DINO', handling: 'Small and light, with quick turn-in and agile drifts.' },
  'ferrari-dino-gts': { year: '1972', line: 'GTS TARGA SPIDER', handling: 'The open-top Dino feels light and agile in short drifts.' },
  'lamborghini-countach-qv': { year: '1988', line: 'THE WING FROM THE 1980S POSTERS', handling: 'Wide and heavy at the rear. Turn in early and let the V12 pull.' },
  'lamborghini-diablo': { year: '1995', line: '5.7L V12 · REAR-WHEEL DRIVE', handling: 'Heavy and fast. Set up early and hold a long drift.' },
  'ferrari-288gto': { year: '1984', line: 'GROUP B · THE F40’S PREDECESSOR', handling: 'Light, with turbo power that can unsettle the rear. Ease into the throttle.' },
  '458': { year: '2009', line: 'ITALIAN PRECISION AT HIGH REVS', handling: 'Quick responses make it easy to learn the line.' },
  aventador: { year: '2018', line: 'V12 · ASPHALT · ADRENALINE', handling: 'Fast and heavy. Brake early and set the drift before the corner.' },
  'ferrari-f430': { year: '2005', line: 'NATURALLY ASPIRATED V8', handling: 'A lively, predictable rear end makes for good drift practice.' },
  'ferrari-488': { year: '2019', line: 'PISTA SPIDER · 720 PS', handling: 'Strong turbo power on corner exit, with a balanced chassis.' },
  'ferrari-812': { year: '2017', line: 'FRONT V12 · LIVELY REAR', handling: 'Lots of rear-wheel power for long, wide drifts.' },
  'ferrari-sf90': { year: '2023', line: 'HYBRID · 1,030 PS · ALL-WHEEL DRIVE', handling: 'Hard acceleration and strong grip take effort to break loose.' },
  'ferrari-12cilindri': { year: '2025', line: 'NATURALLY ASPIRATED V12 · 9,500 RPM', handling: 'A fast grand tourer that stays stable in long corners.' },
  'ferrari-roma': { year: '2020', line: 'V8 GRAND TOURER', handling: 'Soft and stable when you miss the line.' },
  'lamborghini-countach': { year: '1989', line: 'POSTER-CAR SCISSOR DOORS', handling: 'Heavy and wide at the rear. Turn in early and use the V12 to hold the drift.' },
  'lamborghini-huracan': { year: '2019', line: 'NATURALLY ASPIRATED V10 · 8,500 RPM', handling: 'Agile, direct, and quick to rotate into a drift.' },
  'lamborghini-revuelto': { year: '2024', line: 'V12 HYBRID · 1,015 PS', handling: 'A fast, heavy hypercar that rewards early corner entry.' },
  'lamborghini-temerario': { year: '2025', line: 'HYBRID V8 · 10,000 RPM', handling: 'Lively at high revs and quick to respond to steering.' },
  'mclaren-f1lm': { year: '1995', line: 'LE MANS LEGEND · MID-MOUNTED V12', handling: 'Light and sharp, with the highest top speed on the grid.' },
  'mclaren-570s': { year: '2016', line: 'SPORTS SERIES · LIGHT AND PRECISE', handling: 'Balanced and predictable for a first run.' },
  'mclaren-elva': { year: '2021', line: 'OPEN ROADSTER · 815 PS', handling: 'Light and fast in direction changes.' },
  'toyota-ae86': { year: '1986', line: 'HACHI-ROKU · DOWNHILL LEGEND', handling: 'Light and forgiving on tight mountain roads.' },
  'ferrari-166mm': { year: '1948', line: 'THE MILLE MIGLIA BARCHETTA', handling: 'An ultralight open car. Carry speed through corners to make the most of its power.' },
  'mazda-rx7-fc': { year: '1985', line: '1980S FC · TURBO ROTARY', handling: 'Balanced and light, with clean drifts through medium-speed corners.' },
  'mazda-rx7-fd': { year: '1992', line: 'TWIN-TURBO TWO-ROTOR', handling: 'Sharp turn-in and steady drift angles.' },
  'mazda-rx7-street': { year: '1999', line: 'LOWERED STREET FD · WIDE WHEELS', handling: 'More grip than the stock FD. Set the line and use the throttle to rotate.' },
  'mazda-mx5-na': { year: '1989', line: 'POPPING HEADLIGHTS · LIGHT ROADSTER', handling: 'Light and forgiving. Carry speed through corners.' },
  'nissan-fairlady-240z': { year: '1970', line: 'THE ORIGINAL STRAIGHT-SIX Z', handling: 'A light classic with smooth, progressive oversteer.' },
  'nissan-skyline-r32': { year: '1989', line: 'GODZILLA · THE FIRST MODERN GT-R', handling: 'The all-wheel-drive grip takes a deliberate entry to break loose.' },
  'nissan-silvia-s14': { year: '1995', line: 'SR20 TURBO · THE 1990S SILVIA', handling: 'Steady and predictable in a long drift.' },
  'nissan-180sx': { year: '1989', line: 'POP-UP HEADLIGHTS · DRIFT ICON', handling: 'Light at the rear and easy to link through corners.' },
  'nissan-sileighty': { year: '1998', line: 'SILVIA FRONT · 180SX BODY', handling: 'Agile and loose, with quick drift transitions.' },
  'nissan-300zx': { year: '1989', line: 'TWIN-TURBO V6 · THE 1990S Z', handling: 'Heavy and fast, with wide drifts in open corners.' },
  'nissan-350z': { year: '2003', line: 'Z33 · VQ35 V6', handling: 'Progressive rear-wheel drive with strong mid-range power.' },
  'nissan-370z': { year: '2009', line: 'Z34 · VQ37 VVEL', handling: 'Short wheelbase and quick transitions between corners.' },
  'honda-nsx': { year: '1990', line: 'MID-MOUNTED VTEC · ALUMINUM CHASSIS', handling: 'Precise and balanced. Takes practice to get sideways.' },
  'porsche-930': { year: '1975', line: '1970S TURBO · WHALE TAIL', handling: 'Rear-engine balance and sudden boost call for careful mid-corner throttle.' },
  'honda-s800': { year: '1967', line: 'HIGH-REVVING DOHC · ROADSTER', handling: 'Light and nimble, with a short wheelbase and close control of the rear.' },
  'nissan-240sx': { year: '1992', line: 'KA24DE · NORTH AMERICAN FASTBACK', handling: 'A naturally aspirated S13 with smooth transitions between grip and drift.' },
  'dodge-viper-acr': { year: '1999', line: 'AMERICAN CLUB RACER · 8.0 V10', handling: 'Firm suspension and strong acceleration. A little patience keeps the rear planted on corner exit.' },
  'ruf-ctr': { year: '1987', line: 'YELLOWBIRD · TWIN TURBO FLAT SIX', handling: 'A light rear-engine car with strong boost and quick rotation when braking into a corner.' },
  'ruf-btr': { year: '1986', line: 'WIDEBODY · SINGLE TURBO', handling: 'A long pull from the single turbo rewards a settled exit before you get back on the throttle.' },
  'ruf-scr': { year: '1978', line: 'SCR · AIR-COOLED 3.2', handling: 'A light rear-engine car with sharp turn-in and an even pull out of corners.' },
  'toyota-supra': { year: '1994', line: 'TWIN-TURBO STRAIGHT-SIX', handling: 'Stable and powerful in long, open corners.' },
  'nissan-skyline-r34': { year: '1999', line: 'GODZILLA · ATTESA ALL-WHEEL DRIVE', handling: 'Strong grip takes a deliberate input to get sideways.' },
  'nissan-skyline-r33': { year: '1995', line: 'RB26DETT · ATTESA ALL-WHEEL DRIVE', handling: 'A long wheelbase keeps the slide steady.' },
  'honda-civic-ek9': { year: '1997', line: 'HIGH-REV B16B VTEC', handling: 'Light on entry with quick changes of direction.' },
  'honda-nsx-na2': { year: '1997', line: '3.2 VTEC · 6-SPEED', handling: 'Progressive mid-engine balance and closer gear ratios.' },
  'ferrari-250gto': { year: '1964', line: 'COLOMBO V12 · GT RACING', handling: 'A light chassis that responds quickly to weight transfer.' },
  'ferrari-enzo': { year: '2002', line: 'V12 · CARBON MONOCOQUE', handling: 'Sharp turn-in and short shifts from the F1 gearbox.' },
  'nissan-silvia-s13': { year: '1992', line: 'S13 COUPE · DRIFT SCHOOL', handling: 'A lively, predictable rear end suits drifting.' },
  'porsche-911': { year: '1973', line: 'FLAT-SIX · RACE LIVERY', handling: 'The rear-engine layout rotates quickly. Correct early once it slides.' },
  'miami-cab': { year: '2001', line: 'LATE-NIGHT CAB · PASSENGER IN A HURRY', handling: 'Heavy and soft, with long, easy slides.' },
  'taxi-v12-express': { year: '1995', line: 'V12 EXPRESS SERVICE', handling: 'A light, sharp hypercar conversion for the fastest fares.' },
  'ferrari-laferrari': { year: '2013', line: 'HY-KERS V12 · 7-SPEED DCT', handling: 'Fast shifts and strong pull out of corners. Feed in the power as the wheel straightens.' },
  'ferrari-f50': { year: '1995', line: 'NATURALLY ASPIRATED V12', handling: 'Quick turn-in and a direct response from the V12.' },
  'mclaren-artura': { year: '2023', line: 'HYBRID TWIN-TURBO V6', handling: 'Strong response on exit, with a stable drift entry.' },
  'mclaren-gt': { year: '2020', line: 'TWIN-TURBO V8 GRAND TOURER', handling: 'A long, stable chassis with broad power through fast corners.' },
  'bmw-m2': { year: '2023', line: 'TWIN-TURBO STRAIGHT-SIX COUPE', handling: 'A compact wheelbase helps it change direction quickly.' },
  'bmw-m3-e46': { year: '2003', line: 'S54 3.2 · SIX-SPEED', handling: 'Progressive rear axle and strong response near the redline.' },
  'bmw-m3-e92': { year: '2008', line: 'S65 V8 · E92 TRACK', handling: 'Stable at speed and responsive near the V8 redline.' },
  'mercedes-sls-amg': { year: '2012', line: 'SLS AMG ROADSTER · M159 V8', handling: 'Long wheelbase with strong drive out of corners.' },
  'mitsubishi-lancer-evo-ix': { year: '2005', line: 'CT9A · MIVEC TURBO', handling: 'All-wheel drive holds a tight line on corner exits.' },
  'mitsubishi-lancer-evo-x': { year: '2008', line: 'CZ4A · TIME ATTACK', handling: 'All-wheel traction and a direct turn-in through quick bends.' },
  'dodge-challenger-rt': { year: '1970', line: '426 HEMI · FOUR-SPEED', handling: 'Long gears and a heavy chassis. Set the car early before a fast bend.' },
  'pagani-zonda-revolucion': { year: '2013', line: 'CARBON CHASSIS · AMG V12', handling: 'Lightweight with enough grip to carry speed through a long bend.' },
  'koenigsegg-agera-rs': { year: '2015', line: 'TWIN-TURBO V8 · SEVEN-SPEED', handling: 'Strong pull in the upper gears and quick changes of direction.' },
  'bmw-m4': { year: '2021', line: 'TWIN-TURBO STRAIGHT-SIX COUPE', handling: 'Responsive at turn-in with a stable, wide drift.' },
  'bmw-m5': { year: '2018', line: 'TWIN-TURBO V8 SPORTS SEDAN', handling: 'More weight and strong traction coming out of a bend.' },
  'taxi-pearl': { year: '1990', line: 'GOLDEN PEARL · EXECUTIVE SERVICE', handling: 'The NSX chassis feels balanced through a precise drift.' },
  'taxi-fairlady': { year: '1970', line: 'NISSAN FAIRLADY Z · CLASSIC CAB', handling: 'A light straight-six coupe with progressive oversteer.' },
  'taxi-redline': { year: '1986', line: 'YELLOW REDLINE 86 · COMPACT SERVICE', handling: 'A light AE86 conversion that changes direction quickly.' },
  'taxi-f40': { year: '1987', line: 'FERRARI F40 · EXPRESS SERVICE', handling: 'Twin-turbo power and a lively rear end reward precise throttle control.' },
  'taxi-f50': { year: '1995', line: 'FERRARI F50 · V12 EXPRESS SERVICE', handling: 'Quick turn-in and a direct response from the V12.' },
  'taxi-bmw-m5': { year: '2018', line: 'BMW M5 · EXECUTIVE SERVICE', handling: 'A stable sedan with strong traction on corner exit.' },
  'police-fairheaven': { year: '1980', line: 'MIAMI PATROL · SIREN AND V8', handling: 'A long, soft sedan for wide, slow transitions.' },
  'police-negotiator': { year: '1980', line: 'HIGHWAY PATROL · STEEL CHASSIS', handling: 'Heavy and stable. It slips easily and straightens slowly.' },
  'police-phoenix': { year: '1971', line: '455 CUBIC INCHES · PURSUIT MUSCLE', handling: 'Big torque brings the loosest rear end of the patrol cars.' },
  'police-crownvic': { year: '1998', line: 'CLASSIC BODY-ON-FRAME PATROL CAR', handling: 'Heavy and predictable through long drifts.' },
  'police-thunderbolt': { year: '1996', line: '1990S PURSUIT V8', handling: 'Balanced for a patrol car and easy to learn.' },
  'police-urban10': { year: '2010', line: 'MODERN PURSUIT · LED LIGHT BAR', handling: 'More grip than the older cars. Takes a firm input to rotate.' },
  'police-saba': { year: '1995', line: 'V12 HIGHWAY INTERCEPTOR', handling: 'The fastest patrol car, with direct, firm responses.' },
};

// The circuit must be selected before the world, the traffic and the physics are built.
const circuitKey = (group: ReturnType<typeof circuitGroup>) => group === 'race' ? 'rosso-point-to-point-circuit'
  : group === 'laps' ? 'rosso-lap-circuit' : group ? 'rosso-heart-circuit' : 'rosso-circuit';
function savedCircuit(heart: ReturnType<typeof circuitGroup>): string {
  return circuitForMode(getSaved(circuitKey(heart), getSaved('rosso-circuit', 'coast')), heart).id;
}
const initialCircuitGroup = circuitGroup(getSaved('rosso-game-type', 'challenge'));
selectCircuit(savedCircuit(initialCircuitGroup), initialCircuitGroup);

const audio = createRaceAudio(loadVolumes());

/** Saved per-bus volumes (SONS in the pause menu and the options), falling back to the default mix (R266). */
function loadVolumes(): Volumes {
  try {
    return migrateVolumes(JSON.parse(localStorage.getItem('rosso-volumes') ?? '{}') as Partial<Volumes> & { v?: number });
  } catch { return { ...DEFAULT_VOLUMES }; }
}
let selectedCar = getSaved('rosso-game-type', 'challenge') === 'heart'
  ? carForMode(getSaved('rosso-taxi-car', 'miami-cab'), true).id : CARS[0].id;
let transmission: Transmission = getSaved('rosso-transmission', 'manual') === 'auto' ? 'auto' : 'manual';
let state = createGame(selectedCar, transmission);
const traffic = createTraffic();
const FIXED_STEP = 1 / 120;
/** Vehicle model: Rapier physics by default, `?model=legacy` for the original road-space model. */
let simulation: Simulation = createLegacySimulation();
let physicsReady = false;
const DEBUG = new URLSearchParams(location.search).has('debug');
/** `?debug&fxTier=5`: preview the smoke and fire at a high multiplier on any drift. */
const FX_TIER = DEBUG ? Number(new URLSearchParams(location.search).get('fxTier') ?? 0) : 0;
/** Player values captured before each fixed step; rendering interpolates toward the current state. */
const previousPose = { distance: 0, lateral: 0, slip: 0, yawOffset: 0, steering: 0, speed: 0 };
const renderState: GameState = { ...state };
let interpolationAlpha = 1;
let mode: ViewMode = 'garage';
let pausedMode: ViewMode = 'race';
/** Start lights (R180): seconds into the sequence and the lamp last shown (−1 none yet). */
let startTime = 0;
let shownLight = -1;
/** ?debug only: a fixed pedal at the start lights (launch checks), or null for the player's throttle. */
let debugPedal: number | null = null;
/**
 * Saved by preset id; the Wangan chase is the default (R178). Players who still had the earlier default saved are
 * moved to it once (`rosso-camera-default` records which default the saved choice was made under).
 */
if (getSaved('rosso-camera-default', '') !== DEFAULT_CAMERA) {
  setSaved('rosso-camera-id', DEFAULT_CAMERA);
  setSaved('rosso-camera-default', DEFAULT_CAMERA);
}
let cameraMode = Math.max(0, CAMERA_PRESETS.findIndex(preset => preset.id === getSaved('rosso-camera-id', DEFAULT_CAMERA)));
let assetReady = false;
let previewSeed: number | undefined;
let loadingFailed = false;
let quality: Quality = parseQuality(getSaved('rosso-quality', 'high'));
// R335: the first circuit is drawn with the saved quality's texture detail (no second build when ULTRA is applied).
setCanvasDetail(quality === 'ultra' ? ULTRA.canvasDetail : 1);
let soundPreferred = getSaved('rosso-sound', 'true') !== 'false';
let cinematicEnabled = getSaved('rosso-cinematic', 'true') !== 'false';
/** Camera roll in corners (0 off, 1 light, 2 strong) and controller vibration (0 off .. 3 strong). */
const clampLevel = (value: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value))) : fallback;
let cameraRollLevel = clampLevel(Number(getSaved('rosso-camera-roll', '1')), CORNER_ROLL.levels.length - 1, 1);
let rumbleLevel = clampLevel(Number(getSaved('rosso-rumble', '2')), RUMBLE.levels.length - 1, 2);
const rumble = createRumble();
rumble.setLevel(rumbleLevel);
function setCameraRoll(level: number): void {
  cameraRollLevel = clampLevel(level, CORNER_ROLL.levels.length - 1, 1);
  renderer.setCornerRoll(cameraRollLevel);
  setSaved('rosso-camera-roll', String(cameraRollLevel));
}
function setRumbleLevel(level: number): void {
  rumbleLevel = clampLevel(level, RUMBLE.levels.length - 1, 2);
  rumble.setLevel(rumbleLevel);
  setSaved('rosso-rumble', String(rumbleLevel));
  // A short buzz so the player feels the new level.
  rumble.pulse('shift', 1.4);
  rumble.update(1 / 60, { active: true, speedKmh: 0, drifting: false, slip: 0, scraping: false, offRoad: false });
}

// Assigned once the DOM handlers exist (see createPauseMenu / createArcadeMenu below).
let pauseMenu: ReturnType<typeof createPauseMenu>;
let menu: ArcadeMenu | undefined;
/** Traffic setting of the last race: retry keeps it, the course select starts on it. */
let lastCourse: CourseConfig = circuitCourse(getSaved('rosso-course', 'normal'));
let loadProgress = 0;
let bestScore = Number(getSaved('rosso-best', '0')) || 0;
let lastTimestamp = 0;
/** The speed vignette's opacity on screen (written only when it changes). */
let shownVignette = '';
/**
 * R293: at least 30 FPS. The governor lowers the render load when frames run long and climbs back when there is
 * room, never above the chosen quality; the step it settles on is kept per quality for the next race.
 */
const loadKey = (level: Quality) => `rosso-load-${level}`;
let governor = createFrameGovernor(clampStep(Number(getSaved(loadKey('high'), '0'))));
/** A load of the governor: the renderer's part, and the HUD's frosted glass (off: body.hud-lite). */
function applyLoad(load: RenderLoad): void {
  renderer.setLoad(load);
  document.body.classList.toggle('hud-lite', !load.hudBlur);
}
/** Stops the loading screen's invisible overlay warm-up (R293) if it is still running. */
let stopWarmOverlays: () => void = () => undefined;
/** The race scene the governor last judged (a new one starts with a hold). */
let judgedScene = '';
let accumulator = 0;
let hudAccumulator = 0;
let mapAccumulator = 0;
let notificationExpires = 0;
let bannerExpires = 0;
let collisionExpires = 0;
let frameCount = 0;
/** OutRun 2 style controls: keyboard (arrows + X/Z and WASD), both gamepad layouts and touch. */
const controls = createInput({ bindings: loadBindings(), padBindings: loadPadBindings(), racingWheel: loadRacingWheel() });
/** R336: the device chosen on CONTROLS (TECLADO / JOYSTICK) gives the button glyphs until another one is used. */
let inputDevice = loadInputDevice();
controls.preferDevice(inputDevice);
const touchButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-input]'));
/** Race HUD (gauges, stage line, skill chain, style rank) and the skill chain it shows. */
const hudPreferences = createHudPreferences(getSaved, setSaved);
const hud = createHud(getElement('hud'));
hud.setDriftBox(hudPreferences.get('drift'));
const curveWarnings = createCurveWarnings(tone => audio.playCurveWarning(tone));
/** Drift calls (R202): GO!, KEEP IT!… now and then in a long drift. */
const driftCaller = createDriftCaller();
const driftCallView = createDriftCallView(getElement('hud'));
// The duel's calls (R216): the same text system as the drift calls, a second word slot higher up.
const battleCaller = createBattleCaller((Date.now() & 0xffff) + 7);
const battleCallView = createDriftCallView(getElement('hud'), 'duel');
/** The side the next shared duel call shows on (R256): they take turns, left and right. */
let sharedCallSide = 1;
/** Tests only: hold the player's slipstream charge at this value (null: the physics decides). */
let debugDraft: number | null = null;
/** The rival's phone is up (it sets data-phone on the HUD): the duel calls keep off its side (R256). */
const rivalPhoneOpen = () => getElement('hud').dataset.phone !== undefined;
/** The stylish rank on the HUD (R183): hidden unless the player turned it on in the pause menu. */
// Off by default (R183/R194); a new key, so a value saved while testing the old builds does not turn it on.
let styleRankVisible = getSaved('rosso-hud-style-rank', '0') === '1';
hud.setStyleVisible(styleRankVisible);
const startLights = createStartLights(getElement('hud'));

// ---------- OUTRUN / POINT-TO-POINT (R204–R211) ----------
const parseGameType = (value: string): GameType => (value === 'sp' || value === 'race' || value === 'race4' || value === 'heart' || value === 'laps' ? value : 'challenge');
let storyEpisode: StoryEpisode | null = null;
let storyRadioIndex = 0;
const storyStore = createStoryStore(localStorage, () => driverName());
const storyIssues = validateStoryContent();
interface StoryRaceContext {
  campaign: Campaign;
  run: StoryRun;
  metres: number;
  started: boolean;
  resolved?: { outcome: 'win' | 'loss'; date: string };
}
let storyRun: StoryRaceContext | null = null;
let arcadeBeforeStory: { game: GameType; rival: string; distance: BattleDistance; track: string;
  course: CourseConfig; car: string; transmission: Transmission } | null = null;

let gameType: GameType = parseGameType(getSaved('rosso-game-type', 'challenge'));
let rivalChoice = rivalById(getSaved('rosso-rival', RIVALS[0].id)).id;
let battleBoost = getSaved('rosso-battle-boost', 'true') !== 'false';
const handicap = parseHandicap(getSaved('rosso-handicap', ''));
const boostShadow = DEBUG && new URLSearchParams(location.search).has('boostShadow');
const savedDistance = getSaved('rosso-battle-distance', 'medium');
let outrunDistance: BattleDistance = (BATTLE_DISTANCES as readonly string[]).includes(savedDistance) ? savedDistance as BattleDistance : 'medium';
const defaultBattleDistance = (game: GameType): BattleDistance => isPointRaceGame(game) ? 'full' : outrunDistance;
let battleDistance = defaultBattleDistance(gameType);
/** Rivals beaten (the WIN stamps; all of them bring out the masked drivers, both of those their leader). Stamps of the
 * first roster (R211) carry over to who took each place (R213). */
const rivalWins = new Set<string>((() => {
  try { const list: unknown = JSON.parse(getSaved('rosso-battle-wins', '[]')); return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string' && isRival(id)).map(migrateRivalId) : []; } catch { return []; }
})());
const saveWins = () => setSaved('rosso-battle-wins', JSON.stringify([...rivalWins]));
const DISTANCE_LABEL: Record<BattleDistance, string> = { short: `${DISTANCE_METERS.short / 1000} KM`, medium: `${DISTANCE_METERS.medium / 1000} KM`, full: 'FULL COURSE' };
/** The duel running (null in the TIME ATTACK), the rival's last pedals, its pose before the last fixed step. */
let session: BattleSession | null = null;
let taxiRush: ReturnType<typeof createTaxiRush> | null = null;
let heartForkNotice = -1;
let heartChosenAt = -Infinity;

function heartBranchFor(stage: number): { name: string; hard: boolean } | undefined {
  const road = CIRCUIT.heartRoad;
  const area = road?.area(stage);
  const fork = stage > 0 ? road?.forks[stage - 1] : undefined;
  return area && { name: area.name, hard: !!fork && road?.choice(fork) === 'hard' };
}
let rivalInput: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
/** Debug (R342): the player's inputs from a script (`__rossoDebug.drive`), in place of the keyboard and pad. */
let debugDrive: GameInput | null = null;
/** R342: skip the 3D under the title's print (false: draw it anyway, for the A/B of `__rossoDebug.titleCover`). */
let titleCover = true;
/** The 3D scene was not drawn this frame (under the title's cover): the performance overlay says so (R344). */
let sceneCovered = false;
const rivalPrevious = { distance: 0, lateral: 0, slip: 0, yawOffset: 0, steering: 0, speed: 0 };
let rivalRenderState: GameState | null = null;
const extraRivalPrevious: GameState[] = [];
const extraRivalRender: GameState[] = [];
let packIntroIndex = -1;
let battleFinished = false;
let leadCalloutAt = 0;
/** The rival's face in the duel (R213): its mood, the events of the fixed steps since the last frame, the last view. */
let rivalMood: MoodState | null = null;
const moodEvents: MoodEvent[] = [];
/** The rival's words (R228–R233): its talk engine, this frame's events, the lines said so far (kept across races). */
let rivalTalk: TalkState | null = null;
const talkEvents: TalkEvent[] = [];
const talkMemory = createTalkMemory();
/** The pre-race line (R228): the phone rings this long after the license card comes in, once the card has
 * landed (R239); the scene waits for the message to be read. */
const ARRIVAL_TALK_AT = 0.8;
let arrivalLines: string[] = [];
let rollingTalkEnd = 0;
let rollingIntroIndex = -1;
let rollingFraming = rollingIntroAt(0);
/** The rival was showing off last step (its phone texts as a show starts, R240). */
let rivalShowing = false;
let arrivalEnd: number = ARRIVAL.length;
let moodView: MoodView | null = null;
let greenAt = 0;
const MOOD_LAUNCH: Record<string, MoodLaunch> = { perfect: 'perfect', good: 'good', bog: 'slow', spin: 'wheelspin' };
/**
 * The rival's arrival at the start line (R212): seconds into the scene, the cues already played, the rival as
 * drawn and heard meanwhile (its real state waits on the grid), its pedals; then the revs it holds for the green
 * (a share of its redline, by its level; the debug hook can fix it).
 */
let arrivalTime = 0;
const arrivalCues = new Set<string>();
let arrivalState: GameState | null = null;
let arrivalInput: GameInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
/** The VS screen's roll-in (R220): both cars as shown while they come up to the line together. */
let versusPlayer: GameState | null = null;
let versusRival: GameState | null = null;
let versusBrake = 0;
let versusImpact = false;
/** The last anime sting played (R226). */
let moodSting = -1;
let arrivalShot: ArrivalShot = 'approach';
let rivalShare = 0.655;
let debugRivalShare: number | null = null;
const battleHud = createBattleHud(getElement('hud'), { type: () => audio.playBattle('talk'), phone: cue => audio.playBattle(cue === 'ring' ? 'phone' : 'message') });
const rivalCard = createRivalCard(document.body, cue => audio.playBattle(cue === 'ring' ? 'phone' : 'message'));
const versus = createVersusScreen(getElement('versus-overlay'));
const crashOverlay = createCrashOverlay(document.body);
// R187: "NOW LOADING" with the controls before every race; R185: the controller notice at the bottom.
const loading = createLoadingScreen();
const padToast = createPadToast();
// R279: not made for phones — on a screen that size, a notice says so (with a button to go on anyway).
const mobileWarning = createMobileWarning();
/** The loading screen is up: the start lights wait for it. */
let raceLoading = false;
/** A song that started under the NOW LOADING screen, announced when the screen leaves (R289). */
let unannouncedTrack: MusicTrackInfo | null = null;
let loadingTip = 0;
let skillChain = createSkillChain();
/** Manga sound effects beside the car during drifts (subtle, not on every drift). */
// Words burst from above the rear tyre on the side the tail swings out to (renderer is created below).
const sfx = createOnomatopoeia(getElement('sfx-layer'), side => renderer?.rearTyreOnScreen(side) ?? null);
/** Goal photo on a drift magazine cover, shown between the goal and the result screen. */
const cover = createCoverShot(getElement('cover-overlay'), Math.random, audio.playCoverStar);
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
const IMPACT_SLOW = { scale: 0.8, ms: 110, severity: 1.25 } as const;
let impactSlowUntil = 0;
/**
 * A severe impact triggers a slow-motion shot with the CRASH title, then returns to the chase camera.
 * The shot and cooldown count real seconds while racing and hold during pause.
 */
let crashLeft = 0;
let crashCooldown = 0;
let crashSeed = 0;
let crashOther: number | null = null;
let crashSide = 0;
function startCrash(event: GameEvent): void {
  if (event.kind === 'car') return;
  const severity = event.severity ?? 1;
  const threshold = event.kind === 'wall' && !event.obstacle ? .85 : .74;
  if (!event.kind || severity < threshold || (event.speed ?? 0) < CRASH_CAM.minSpeed || crashLeft > 0 || crashCooldown > 0 || mode !== 'race') return;
  crashLeft = CRASH_CAM.seconds;
  crashCooldown = CRASH_CAM.seconds + CRASH_CAM.cooldown;
  crashSeed = Math.random();
  crashOther = event.other ?? null;
  crashSide = event.kind === 'wall' && !event.obstacle ? -Math.sign(event.contact?.right || state.lateral) : 0;
  renderer.setCrash({ seed: crashSeed, other: crashOther, side: crashSide, rival: false, progress: 0, contact: event.contact });
  crashOverlay.show(event.speed ?? 0);
  audio.setSlowMotion(1);
  document.body.classList.add('crash-shot');
}
function endCrash(): void {
  crashCooldown = crashLeft > 0 ? CRASH_CAM.cooldown : crashCooldown;
  crashLeft = 0;
  renderer.setCrash(null);
  crashOverlay.hide();
  audio.setSlowMotion(0);
  document.body.classList.remove('crash-shot');
}
/** A side flash on rail impact, with a brief time dip for the hardest hits. */
function impactBeat(severity: number, side: number): void {
  const flash = getElement('impact-flash');
  flash.style.setProperty('--side', side > 0 ? '78%' : '22%');
  flash.style.setProperty('--power', Math.min(0.65, 0.12 + severity * 0.36).toFixed(2));
  flash.classList.remove('on');
  void flash.offsetWidth;
  flash.classList.add('on');
  if (severity >= IMPACT_SLOW.severity) impactSlowUntil = performance.now() + IMPACT_SLOW.ms;
}
try {
  renderer = createRaceRenderer(getElement('viewport'), (loaded, total) => {
    loadProgress = Math.min(99, loaded / Math.max(1, total) * 100);
    if (!assetReady) menu?.setLoading(loadProgress, false);
  }, { initialCar: selectedCar, onThumbnail: () => menu?.refresh(), meter: DEBUG && new URLSearchParams(location.search).has('meter') });
} catch (error) {
  console.error(error);
  getElement('reload-button').addEventListener('click', () => location.reload());
  showError('WebGL 2 could not start. Turn on hardware acceleration in your browser settings and reload.');
  throw error;
}

/** Subtle white arcade speed streaks over the 3D view (Auto Modellista style). */
const speedLines = createSpeedLines(getElement('viewport'));
renderer.setOverlay(speedLines.overlay);
/** The DRAFTING counter and the slipstream's vignette (R292). */
const draftMeter = createDraftMeter(getElement('hud'), getElement('viewport'));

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
  getElement('sound-button').setAttribute('aria-label', enabled ? 'Mute' : 'Unmute');
  getElement('sound-button').setAttribute('title', enabled ? 'Som ativado' : 'Som desativado');
  setSaved('rosso-sound', String(enabled));
}


function setTransmission(next: Transmission): void {
  transmission = next;
  setSaved('rosso-transmission', next);
}

function setQuality(next: Quality): void {
  quality = next;
  // Each quality has its own governor step (the light mode usually needs none).
  const enabled = governor.enabled;
  governor = createFrameGovernor(clampStep(next === 'ultra' ? 0 : Number(getSaved(loadKey(next), '0'))));
  governor.enabled = enabled;
  applyLoad(loadSteps(next)[governor.step]);
  renderer.setQuality(next);
  speedLines.setQuality(baseQuality(next));
  setText('quality-label', QUALITY_LABEL[next]);
  pauseMenu?.refresh();
  const spoken = { ultra: 'ultra', high: 'high', low: 'low' }[next];
  getElement('quality-button').setAttribute('aria-label', `Graphics quality ${spoken}`);
  getElement('quality-button').title = `Graphics: ${spoken} · click to cycle (LOW → HIGH → ULTRA)`;
  setSaved('rosso-quality', next);
}

function setCircuit(id: string): void {
  if (mode !== 'garage') return;
  const heart = circuitGroup(gameType);
  const next = circuitForMode(id, heart);
  if (CIRCUIT === next) return;
  const courseId = CIRCUIT.lapLength ? getSaved('rosso-course', 'normal') : lastCourse.id;
  const circuit = selectCircuit(next.id, heart);
  renderer.setTimeOfDay(circuit.defaultTime);
  if (!storyEpisode) setSaved(circuitKey(heart), circuit.id);
  // The same course slot as this circuit runs it (the highway has its own runs).
  lastCourse = circuitCourse(courseId);
  state = createGame(selectedCar, transmission);

}

function saveStoryOutcome(active: StoryRaceContext): Campaign {
  const resolved = active.resolved;
  if (!resolved) throw new Error('A corrida ainda está em curso.');
  const saved = storyStore.update(campaign => {
    if (campaign.id !== active.campaign.id) throw new Error('Perfil substituído');
    const settlement = settleStoryRun(campaign, active.run.id, resolved.outcome, active.metres, resolved.date);
    if (!settlement) throw new Error('Sessão indisponível');
    return settlement.next;
  });
  active.started = false;
  return saved;
}

function leaveStoryRace(): boolean {
  const snapshot = arcadeBeforeStory;
  if (!snapshot) return true;
  if (storyRun?.started) {
    const active = storyRun;
    try {
      if (active.resolved) saveStoryOutcome(active);
      else storyStore.update(campaign => {
        if (campaign.id !== active.campaign.id || campaign.active?.id !== active.run.id) return campaign;
        return settleStoryRun(campaign, active.run.id, 'abandoned', 0, new Date().toISOString())?.next ?? campaign;
      });
    } catch {
      if (active.resolved) {
        showNotification('STORY', 'O resultado continua pendente. Confirme novamente para tentar salvar.');
        return false;
      }
      showNotification('STORY', 'O abandono será recuperado ao abrir a campanha.');
    }
  }
  storyRun = null;
  storyEpisode = null;
  arcadeBeforeStory = null;
  gameType = snapshot.game;
  rivalChoice = snapshot.rival;
  battleDistance = snapshot.distance;
  selectedCar = snapshot.car;
  transmission = snapshot.transmission;
  lastCourse = snapshot.course;
  const circuit = selectCircuit(snapshot.track, circuitGroup(gameType));
  renderer.setTimeOfDay(circuit.defaultTime);
  return true;
}

function launchStory(id: string, gearbox: Transmission): string {
  if (raceLoading || mode !== 'garage' || !assetReady || !physicsReady || loadingFailed || simulation.model === 'legacy') {
    return 'Aguarde o jogo carregar. A campanha requer a física completa.';
  }
  if (storyIssues.length) return storyIssues[0];
  const episode = EPISODE_BY_ID.get(id);
  const { campaign, error } = storyStore.read();
  if (!campaign || !episode) return error || 'Episódio indisponível.';
  const run = prepareStoryRun(campaign, episode, storyId());
  if (!run) return 'O episódio ainda está bloqueado.';
  arcadeBeforeStory = { game: gameType, rival: rivalChoice, distance: battleDistance,
    track: CIRCUIT.id, course: lastCourse, car: selectedCar, transmission };
  storyEpisode = episode;
  storyRun = { campaign, run, metres: 0, started: false };
  gameType = 'race';
  battleDistance = 'full';
  rivalChoice = campaign.bindings.find(binding => binding.episodeId === id)?.rival ?? episode.rival;
  selectedCar = campaign.car;
  transmission = gearbox;
  setCircuit(episode.circuit);
  audio.cutMenuMusic();
  void startRace(circuitCourse(episode.traffic));
  return '';
}

async function setCar(id: string): Promise<void> {
  if (!CARS.some(candidate => candidate.id === id)) return;
  const car = carForMode(id, gameType === 'heart');
  selectedCar = car.id;
  if (gameType === 'heart') setSaved('rosso-taxi-car', car.id);
  if (mode === 'garage') {
    state = createGame(car.id, transmission);
    return;
  }
  try { await renderer.setCar(car.id); }
  catch (error) {
    console.error('Vehicle loading error', error);
    showError('The car model failed to load. Reload the page to try again.');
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
    startLights.hide();
    setHidden('race-banner', true);
    getElement('notification').classList.remove('visible');
    getElement('speed-vignette').style.opacity = '0';
    shownVignette = '0';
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
  // A wrong-way run is a one-way road driven backwards: no double yellow line.
  renderer.setTwoWay(course.traffic.oncomingLanes.length > 0 && !course.traffic.wrongWay);
}

/** Tips under the controls on the loading screen (R187), by circuit kind. */
const LOADING_TIPS = {
  road: [
    'Tap the brake while holding the throttle on corner entry to start a drift.',
    'Downshift and quickly shift back up to start a shift-lock drift.',
    'A close pass earns points and builds the style chain.',
    'Shift when the tachometer lights up for a perfect-shift boost.',
    'Hold the revs in the green zone for a strong launch.',
  ],
  straight: [
    'On the straight, shift when the tachometer lights up to build speed.',
    'Against oncoming traffic, change lanes early and aim for the gaps.',
    'Close passes earn points and extend the style timer.',
    'Hold the revs in the green zone for a strong launch.',
  ],
};

function pointToPointLength(start: number): number {
  return TOTAL_DISTANCE - start;
}

let nextControlScan = 0;
function loadingControls(): LoadingControls {
  const profile = controls.racingWheel;
  const pads = browserGamepads().filter((pad): pad is Gamepad => !!pad && pad.connected !== false);
  const pad = controls.connectedPad();
  const preferPad = pad && controls.device === 'gamepad' && !controls.wheelName;
  const wheel = preferPad ? undefined : pads.find(input => input.id === profile?.axes.steering.device) ?? pads.find(input => isWheelDevice(input.id, null));
  return {
    device: wheel || pad ? 'gamepad' : controls.device === 'touch' || matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard',
    padStyle: pad?.kind === 'playstation' ? 'playstation' : 'xbox',
    name: (wheel ?? pad)?.id.split(' (')[0],
    wheel: !!wheel,
    profile: wheel && profile?.axes.steering.device === wheel.id ? profile : undefined,
    attached: wheel ? pads.map(input => input.id) : undefined,
    bindings: controls.bindings,
    padBindings: controls.padBindings,
  };
}

function showLoading(course: CourseConfig, duel?: string, heart = false): void {
  const tips = CIRCUIT.straight ? LOADING_TIPS.straight : LOADING_TIPS.road;
  const car = CARS.find(candidate => candidate.id === selectedCar) ?? CARS[0];
  raceLoading = true;
  unannouncedTrack = null;
  loading.show({
    ...loadingControls(),
    circuit: CIRCUIT.name,
    circuitJp: CIRCUIT.jp,
    photo: circuitTimeShot(CIRCUIT.id, lightingSetting.get()),
    vehiclePhoto: `assets/ui/modes/${storyRun ? 'mode-story' : `game-${gameType}`}.webp`,
    course: CIRCUIT.lapLength && duel ? `${duel} · 3 LAPS` : duel ? `${course.name} · ${duel}` : heart ? `${course.name} · TAXI RUSH` : course.name,
    car: `${car.brand.toUpperCase()} ${car.name.toUpperCase()} · ${transmission === 'manual' ? 'MT' : 'AT'}`,
    tip: duel && isPointRaceGame(gameType) ? 'Você já entra em velocidade. Procure espaço para ultrapassar.'
      : duel ? 'Hold your revs in the PERFECT zone until green. Your rival is aiming for a perfect launch too.'
      : heart ? 'Watch the phone for passenger requests. Earn up to five stars at each checkpoint.'
      : tips[loadingTip++ % tips.length],
  }, () => {
    // R299: the warm-up overlays sit under the loading screen; they go before it fades, never seen through it.
    stopWarmOverlays();
    audio.playUi('confirm');
  });
}

async function startRace(requested = lastCourse, paidStart = false): Promise<void> {
  if (storyRun && mode !== 'garage') { returnToGarage('story'); return; }
  if (raceLoading || !assetReady || !physicsReady || loadingFailed || (mode !== 'garage' && mode !== 'paused' && mode !== 'result')) return;
  const allowedCar = carForMode(selectedCar, gameType === 'heart');
  if (allowedCar.id !== selectedCar) void setCar(allowedCar.id);
  if (paidStart) {
    audio.cutMenuMusic();
    audio.playRev(selectedCar);
  }
  CIRCUIT.heartRoad?.reset();
  heartChosenAt = -Infinity;
  heartForkNotice = -1;
  const course = circuitCourse(gameType === 'laps' ? 'free' : requested.id);
  lastCourse = course;
  if (!storyEpisode && gameType !== 'laps') setSaved('rosso-course', course.id);
  resetInputs();
  endCrash();
  crashCooldown = 0;
  infoDialog.close();
  setHidden('pause-overlay', true);
  results.hide();
  continueScreen.hide();
  clearBattle();
  closeCover();
  sfx.clear();
  // A duel needs the Rapier world (two driven bodies); the legacy model only runs the TIME ATTACK.
  const battleRun = isDuelGame(gameType) && simulation.model !== 'legacy';
  const heartRun = gameType === 'heart';
  const originalRival = rivalById(rivalChoice);
  const profile = storyEpisode?.car ? { ...originalRival, carId: storyEpisode.car, paint: null } : originalRival;
  const packProfiles = battleRun && gameType === 'race4' ? drawPack(profile) : null;
  showLoading(course, battleRun ? GAME_LABEL[gameType] : undefined, heartRun);
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const facesReady = battleRun ? Promise.all((packProfiles ?? [profile]).map(entry => preloadFaces(entry.id))) : heartRun ? hud.prepareHeartPhone() : Promise.resolve();
  try {
    simulation.setTrack(ROSSO_TRACK);
    await Promise.all([
      renderer.setCircuit(),
      renderer.setCar(selectedCar, true, storyRun ? storyCarColor(storyRun.campaign) : undefined),
    ]);
  } catch (error) {
    raceLoading = false;
    loading.hide();
    console.error('Race scenery unavailable', error);
    if (storyRun) {
      returnToGarage('story');
      showNotification('STORY', 'A corrida não carregou. Tente novamente.');
      return;
    }
    showError('The race scenery failed to load. Reload the page to try again.');
    return;
  }
  renderer.resetTaxiWildlife();
  loading.stepDone('circuit');
  const raceTraffic = trafficFor(course);
  const noTraffic = raceTraffic.count === 0;
  const run = { straight: !!CIRCUIT.straight, wrongWay: !!course.traffic.wrongWay };
  state = createGame(selectedCar, transmission, previewSeed, 0, circuitTime(CIRCUIT, course.time), noTraffic, {
    ...run, rules: battleRun ? 'battle' : heartRun ? 'heart' : 'challenge',
  });
  if (battleRun) state.car = duelCar(state.car);
  const grid = content.tracks[CIRCUIT.id]?.grid;
  if (grid) {
    state.distance = state.courseStart = isPointRaceGame(gameType) ? 0 : grid.distance;
    state.lateral = grid.solo;
  }
  taxiRush = heartRun ? createTaxiRush({
    stages: STAGES, curvature: distance => ROSSO_TRACK.curvature(distance), straight: run.straight,
    lanes: LANES, edgeLineOffset: CIRCUIT.profile.edgeLineOffset, obstacles: ROAD_OBSTACLES,
    traffic: raceTraffic, maxSpeed: state.car.maxSpeed, branch: heartBranchFor, forks: CIRCUIT.heartRoad?.forks,
    stageLead: stage => stage > 0 ? HEART_CONNECTOR_END : 0,
    seed: previewSeed ?? Math.floor(Math.random() * 330),
  }) : null;
  let rival: GameState | null = null;
  const makeRival = (entry: RivalProfile, index: number) => {
    const car = duelRivalCar(rivalCar(entry), state.car);
    return createGame(entry.carId, entry.transmission, (state.rngState ^ 0x5bd1e995 ^ index * 8191) >>> 0, 0, circuitTime(CIRCUIT, course.time), noTraffic, { ...run, rules: 'ai', car });
  };
  const extras = packProfiles?.slice(1).map((entry, i) => ({ profile: entry, state: makeRival(entry, i + 1), handling: getHandling(entry.carId) })) ?? [];
  if (battleRun) {
    rival = makeRival(profile, 0);
    // R212: both cars stopped side by side at the start line, in two neighbouring lanes of our way.
    placeOnGrid(state, rival, grid ?? gridLanes(LANES, oncomingLanesOf(trafficFor(course)).map(index => LANES[index]).filter(lane => lane !== undefined)));
    rival.rpm = LAUNCH.idle;
    for (const [i, entry] of extras.entries()) {
      entry.state.distance = state.distance - 10 * (i + 1);
      entry.state.lateral = rival.lateral;
    }
  }
  applyCourseTraffic(course, state.rngState, state.distance);
  const duel = battleRun ? simulation.duel() : null;
  if (duel && rival) {
    duel.reset([state, rival, ...extras.map(entry => entry.state)], traffic);
    session = createBattleSession(duel, state, rival, traffic, ROSSO_TRACK, getHandling(profile.carId), {
      rule: gameType === 'laps' ? 'laps' : isPointRaceGame(gameType) ? 'race' : 'sp', distance: battleDistance,
      rival: profile, boost: boostShadow ? 'shadow' : battleBoost ? 'battle' : 'off', handicap,
      oncoming: oncomingLanesOf(trafficFor(course)).map(index => LANES[index]).filter(lane => lane !== undefined), seed: state.rngState,
      pack: packProfiles ? { others: extras, lanes: LANES } : undefined,
    });
    battleFinished = false;
    captureRivalPose();
    // The rival's faces (R213): its mood engine, the expressions its sheet has, all of them decoded while loading.
    const mood = packProfiles ? null : createMood(profile.temper, (state.rngState ^ 0x2545f491) >>> 0);
    rivalMood = mood;
    moodSting = -1;
    moodEvents.length = 0;
    moodView = null;
    rivalTalk = packProfiles ? null : createTalk(profile.id, (state.rngState ^ 0x6d2b79f5) >>> 0, storyRun ? createTalkMemory() : talkMemory, driverName());
    talkEvents.length = 0;
    rivalShowing = false;
    if (mood) void faceExpressions(profile.id).then(list => { if (list.length) mood.available = new Set(list); });
  } else simulation.reset(state, traffic);
  capturePreviousPose();
  interpolationAlpha = 1;
  renderer.resetView();
  mode = 'countdown';
  pausedMode = 'race';
  // The start lights come on once the loading screen leaves (in a duel after the VS screen and the rival's
  // arrival); the car waits at the line at idle.
  startTime = 0;
  shownLight = -1;
  state.rpm = LAUNCH.idle;
  startLights.hide();
  accumulator = 0;
  hudAccumulator = 1;
  mapAccumulator = 1;
  setRacingUI(true);
  menu?.hide();
  skillChain = createSkillChain();
  draftMeter.reset();
  curveWarnings.reset();
  hud.reset();
  hud.setCar(state);
  if (session) battleHud.show(session.setup.rule, playerDriver(), rivalDriver(session.setup.rival), state.courseStart, packProfiles?.map(rivalDriver));
  // R293: the overlays a race can open with, drawn once now (invisibly): their first time costs a long frame.
  stopWarmOverlays();
  const taxiRoad = heartRun ? CIRCUIT.heartRoad : undefined;
  const firstFork = taxiRoad?.upcoming();
  stopWarmOverlays = warmOverlays(state.car, session && !session.pack ? rivalSpeaker() : null, firstFork ? taxiRoad?.options(firstFork) : undefined);
  driftCaller.reset();
  driftCallView.clear();
  battleCaller.reset();
  battleCallView.clear();
  audio.newRace();
  audio.start().then(() => { setSound(soundPreferred); audio.playUi('start'); }).catch(() => setSound(false));
  try {
    const modelsReady = (session ? Promise.all([
      renderer.setRival(profile.carId, rivalPaint(profile)),
      renderer.setPackRivals(extras.map(({ profile: entry }) => ({ id: entry.carId, paint: rivalPaint(entry) }))),
    ]) : Promise.resolve())
      .then(() => loading.stepDone('car'));
    const soundReady = Promise.all([
      audio.prepareCar(selectedCar),
      taxiRush ? audio.prepareTaxiCall(taxiRush.trip.call.id) : Promise.resolve(),
      session ? audio.prepareRival(profile.carId) : Promise.resolve(),
    ]).then(() => loading.stepDone('sound'));
    const prepared = await Promise.allSettled([
      modelsReady.then(() => renderer.prepareRace(!noTraffic, state.distance)).then(() => loading.stepDone('shaders')),
      soundReady,
      facesReady,
    ]);
    for (const result of prepared) if (result.status === 'rejected') console.warn('Race preload could not finish a step', result.reason);
  } finally { loading.markReady(); }
  updateHud();
}

function setPaused(paused: boolean): void {
  // The loading screen is not paused: it waits for the player by itself.
  if (paused && raceLoading) return;
  if (paused && (mode === 'race' || mode === 'countdown')) {
    pausedMode = mode;
    session?.clearBoost();
    startLights.boostChoice(null);
    if (taxiRush && mode === 'countdown') audio.stopTaxiCall();
    mode = 'paused';
    resetInputs();
    pauseMenu.open();
    setHidden('pause-overlay', false);
    audio.playUi('change');
  } else if (!paused && mode === 'paused') {
    mode = pausedMode;
    if (taxiRush && mode === 'countdown' && startTime < 0 && PICKUP_SECONDS + startTime >= CALL_AT) audio.playTaxiCall(PICKUP_SECONDS + startTime - CALL_AT);
    resetInputs();
    accumulator = 0;
    setHidden('pause-overlay', true);
    audio.start().catch(() => {});
  }
}

function returnToGarage(screen: MenuScreen = 'mode'): void {
  if (!leaveStoryRace()) return;
  clearBattle();
  audio.stopTaxiCall();
  taxiRush = null;
  renderer.resetTaxiWildlife();
  CIRCUIT.heartRoad?.reset();
  heartChosenAt = -Infinity;
  endCrash();
  crashCooldown = 0;
  mode = 'garage';
  raceLoading = false;
  stopWarmOverlays();
  loading.hide();
  results.hide();
  continueScreen.hide();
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
  endCrash();
  mode = 'result';
  resetInputs();
  setHidden('race-banner', true);
  // The result screen takes over: the race HUD goes away, the scene stays behind the panel.
  setHidden('hud', true);
  setHidden('touch-controls', true);
  const finished = state.status === 'finished';
  const course = lastCourse;
  taxiRush?.trip.settle(state);
  const taxi = taxiRush?.result();
  const destination = finished && taxi ? CIRCUIT.heartRoad?.area(STAGES.length - 1) : undefined;
  const score = taxi ? Math.round((taxi.average ?? 0) * 10) : Math.round(state.score);
  const route = CIRCUIT.heartRoad?.forks.map(fork => CIRCUIT.heartRoad?.choice(fork) ?? 'easy').join('-');
  const taxiRecordKey = `rosso-taxi-best-${CIRCUIT.id}-${course.id}${route ? `-${route}` : ''}`;
  const previousLicenseBest = bestScore;
  const previousBest = taxi ? Number(getSaved(taxiRecordKey, '0')) || 0 : bestScore;
  const isRecord = taxi ? finished && taxi.average !== null && score > previousBest : state.score > previousBest;
  if (taxi) {
    if (isRecord) setSaved(taxiRecordKey, String(score));
  } else {
    bestScore = Math.max(bestScore, score);
    setSaved('rosso-best', String(bestScore));
  }
  sfx.clear();
  const resultData: Parameters<typeof results.show>[0] = {
    finished,
    rank: getResultRank(state),
    score,
    taxi,
    tripScore: taxi ? state.score : undefined,
    best: previousBest,
    record: isRecord,
    course: destination ? `FINISH ${String.fromCharCode(65 + destination.column)} · ${destination.name}` : course.name,
    courseJp: course.jp,
    car: carTitle(state.car).toUpperCase(),
    driver: getSaved(DRIVER_NAME_KEY, 'GUEST') || 'GUEST',
    elapsed: state.elapsed,
    distance: Math.max(0, Math.min(TOTAL_DISTANCE, state.distance) - state.courseStart),
    courseLength: TOTAL_DISTANCE - state.courseStart,
    drift: state.totalDriftDistance,
    bestDrift: state.bestDrift,
    driftPoints: state.driftPoints,
    drifts: state.driftsBanked,
    missions: state.challengesCompleted,
    nearMisses: state.nearMisses,
    collisions: state.collisions,
    maxMultiplier: state.maxMultiplier,
    styleRank: skillChain.bestRank,
    classBefore: licenseClass(previousLicenseBest),
    classAfter: licenseClass(bestScore),
  };
  if (!finished) {
    // TIME UP (R337): the arcade CONTINUE? count over the frozen race instead of the result sheet.
    const km = (metres: number) => (Math.max(0, metres) / 1000).toFixed(1);
    continueScreen.show({
      kind: 'timeup',
      title: 'TIME UP',
      sub: `${CIRCUIT.name.toUpperCase()} · ${km(resultData.distance)} / ${km(resultData.courseLength)} KM`,
      score: taxi ? `AVERAGE RATING ${taxiRatingText(taxi.average)} / 5`
        : `SCORE ${resultData.score.toLocaleString('en-US')} · BEST ${bestScore.toLocaleString('en-US')}`,
    });
    return;
  }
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
        taxiRating: taxi?.average,
        driver: resultData.driver,
        brand: state.car.brand,
        car: state.car.name,
        circuit: CIRCUIT.name.toUpperCase(),
        drift: resultData.drift,
        bestDrift: resultData.bestDrift,
        maxMultiplier: resultData.maxMultiplier,
        style,
        record: resultData.record,
        confirmKey: confirmGlyph(),
      }, () => {
        renderer.setCover(null);
        if (mode === 'result') results.show(resultData);
      });
    });
  }, 900);
}

const driverName = () => getSaved(DRIVER_NAME_KEY, 'GUEST') || 'GUEST';
const playerDriver = (): BattleHudDriver => ({ id: 'player', name: driverName(), nick: driverName(), color: '#ff8a1e' });
const rivalDriver = (profile: RivalProfile): BattleHudDriver => ({ id: profile.id, name: profile.name, nick: profile.nick, nickJp: profile.nickJp, color: rivalAccent(profile), car: carTitle(rivalCar(profile)).toUpperCase() });
function pedalGlyph(action: 'throttle' | 'brake'): string {
  if (controls.wheelName) return action === 'throttle' ? 'GAS' : 'BRAKE';
  if (controls.padStyle !== 'keyboard') return padButtonLabel(controls.padBindings[action][0], controls.padStyle);
  const bindings = controls.bindings[action];
  return keyLabel(bindings.find(key => key !== 'ArrowUp' && key !== 'ArrowDown') ?? bindings[0]);
}

const confirmGlyph = () => pedalGlyph('throttle');
/** Leave any duel: the rival's car, engine, HUD, VS screen and result go away. */
function clearBattle(): void {
  session = null;
  rollingTalkEnd = 0;
  arrivalLines = [];
  battleCaller.reset();
  battleCallView.clear();
  rivalMood = null;
  moodSting = -1;
  moodView = null;
  moodEvents.length = 0;
  rivalTalk = null;
  talkEvents.length = 0;
  rivalRenderState = null;
  extraRivalPrevious.length = 0;
  extraRivalRender.length = 0;
  battleFinished = false;
  arrivalState = null;
  rivalCard.hide();
  versus.hide();
  battleResult?.hide();
  battleHud.hide();
  void renderer.setRival(null, null);
  void renderer.setPackRivals([]);
  void audio.prepareRival(null);
}

function captureRivalPose(): void {
  if (!session) return;
  const rival = session.rival;
  rivalPrevious.distance = rival.distance;
  rivalPrevious.lateral = rival.lateral;
  rivalPrevious.slip = rival.slip;
  rivalPrevious.yawOffset = rival.yawOffset;
  rivalPrevious.steering = rival.steering;
  rivalPrevious.speed = rival.speed;
  session.pack?.rivals.slice(1).forEach(({ state: extra }, i) => {
    extraRivalPrevious[i] = Object.assign(extraRivalPrevious[i] ?? { ...extra }, extra);
  });
}

function getExtraRivalViews(alpha: number): (RivalView | null)[] | undefined {
  return session?.pack?.rivals.slice(1).map(({ state: extra, input: pedals, retired }, i) => {
    if (retired) return null;
    const previous = extraRivalPrevious[i] ?? extra;
    const view = extraRivalRender[i] = Object.assign(extraRivalRender[i] ?? { ...extra }, extra);
    for (const key of ['distance', 'lateral', 'slip', 'yawOffset', 'steering', 'speed'] as const) {
      view[key] = previous[key] + (extra[key] - previous[key]) * alpha;
    }
    return { state: view, brake: pedals.brake, throttle: pedals.throttle };
  });
}

/** The rival between the last two fixed steps, as the player is (getRenderState). */
function getRivalRenderState(alpha: number): GameState {
  const rival = session!.rival;
  rivalRenderState = Object.assign(rivalRenderState ?? { ...rival }, rival);
  const blend = (from: number, to: number) => from + (to - from) * alpha;
  rivalRenderState.distance = blend(rivalPrevious.distance, rival.distance);
  rivalRenderState.lateral = blend(rivalPrevious.lateral, rival.lateral);
  rivalRenderState.slip = blend(rivalPrevious.slip, rival.slip);
  rivalRenderState.yawOffset = blend(rivalPrevious.yawOffset, rival.yawOffset);
  rivalRenderState.steering = blend(rivalPrevious.steering, rival.steering);
  rivalRenderState.speed = blend(rivalPrevious.speed, rival.speed);
  return rivalRenderState;
}

/**
 * VS screen (R210, R214): after the rival's arrival, the two cars side by side at the line seen from just behind,
 * the band with the circuit and the run, the big VS and the two plates; then the start lights.
 */
function startVersus(): void {
  if (!session) return;
  const profile = session.setup.rival;
  const car = rivalCar(profile);
  mode = 'versus';
  setHidden('hud', true);
  setHidden('touch-controls', true);
  // The two letters enter on the first cue. Their meeting triggers the impact.
  audio.playBattle('vs-draw');
  versusImpact = false;
  versusPlayer = null;
  versusRival = null;
  capturePreviousPose();
  captureRivalPose();
  interpolationAlpha = 1;
  const power = (config: { maxSpeed: number; acceleration: number }) => `${Math.round(config.maxSpeed)} KM/H`;
  const rule = session.setup.rule;
  versus.show({
    player: { id: 'player', name: driverName(), nick: driverName(), level: licenseClass(bestScore), car: carTitle(state.car).toUpperCase(), power: power(state.car), color: '#ff8a1e' },
    rival: { id: profile.id, name: profile.name, nick: profile.nick, nickJp: profile.nickJp, car: carTitle(car).toUpperCase(), power: power(session.rival.car), color: rivalAccent(profile) },
    circuit: CIRCUIT.name, circuitJp: CIRCUIT.jp, course: rule === 'laps' ? 'CLUB CIRCUIT' : lastCourse.name, courseJp: rule === 'laps' ? '周回' : lastCourse.jp,
    rule: GAME_LABEL[rule], timeJp: { night: '夜', day: '昼', cycle: '昼から夜' }[lightingSetting.get()], ruleJp: rule === 'laps' ? 'レース' : rule === 'race' ? 'ポイント・トゥ・ポイント' : 'アウトラン',
    distance: session.setup.rule === 'laps' ? '3 LAPS' : DISTANCE_LABEL[session.setup.distance], confirmKey: confirmGlyph(),
    // Lateral is positive to the driver's right: a rival with a smaller one waits on the left of the frame.
    rivalSide: session.rival.lateral < state.lateral ? 'left' : 'right',
  }, beginStartLights);
}

/** A rolling car's revs (the VS roll-in): engine braking in the gear for its speed. */
function rollingRpm(config: GameState['car'], speedKmh: number): number {
  return Math.max(LAUNCH.idle, config.redline * (0.17 + 0.2 * Math.min(1.4, speedKmh / 85)));
}

/**
 * The VS screen (R220): both cars roll in together from behind the camera, braking side by side to their slots;
 * then the player revs freely and the rival blips its throttle twice, as at its arrival.
 */
function updateVersus(dt: number): void {
  versus.update(dt);
  if (!session || mode !== 'versus') return;
  const t = versus.time;
  if (!versusImpact && t >= VERSUS.impactAt) { versusImpact = true; audio.playBattle('versus'); }
  const rival = session.rival;
  const mine = versusRoll(t, VERSUS_ROLL.back);
  const theirs = versusRoll(t, VERSUS_ROLL.rivalBack);
  if (!mine.stopped) {
    const shown = Object.assign(versusPlayer ?? { ...state }, state);
    versusPlayer = shown;
    shown.distance = state.distance - mine.behind;
    shown.speed = mine.speed;
    shown.gear = gearAt(state.car, mine.speed);
    shown.rpm = rollingRpm(state.car, mine.speed);
    shown.drifting = false;
    shown.slip = 0;
    versusBrake = mine.brake;
  } else {
    versusPlayer = null;
    versusBrake = 0;
    revInPlace(state, debugPedal ?? input.throttle, dt);
  }
  if (!theirs.stopped) {
    const shown = Object.assign(versusRival ?? { ...rival }, rival);
    versusRival = shown;
    shown.distance = rival.distance - theirs.behind;
    shown.speed = theirs.speed;
    shown.gear = gearAt(rival.car, theirs.speed);
    shown.rpm = rollingRpm(rival.car, theirs.speed);
    shown.drifting = false;
    shown.slip = 0;
    rivalInput = { throttle: 0, brake: theirs.brake, steer: 0, handbrake: false };
    return;
  }
  versusRival = null;
  const pedal = (t > 2.75 && t < 3.07) || (t > 3.6 && t < 3.85) ? 0.85 : 0;
  revInPlace(rival, pedal, dt);
  rivalInput = { throttle: pedal, brake: 0, steer: 0, handbrake: false };
}

/**
 * The rival's arrival (R212): the player's car waits at the start line; the rival comes up from behind flat out,
 * slides to a stop in the next lane, flashes its headlights and blips its engine while its license card shows.
 * Skippable after a moment; then the start lights.
 */
function startArrival(): void {
  if (!session) return;
  mode = 'arrival';
  arrivalTime = 0;
  arrivalCues.clear();
  arrivalShot = 'approach';
  // Its pre-race line (R228): the scene lasts until the phone has rung and every message has been read (R239, R243).
  arrivalLines = rivalTalk ? sayIntro(rivalTalk) : [];
  arrivalEnd = Math.max(ARRIVAL.length, ARRIVAL.cardAt + ARRIVAL_TALK_AT + introSeconds(arrivalLines));
  rivalCard.skippable(false, confirmGlyph());
  setHidden('hud', true);
  setHidden('touch-controls', true);
  capturePreviousPose();
  captureRivalPose();
  interpolationAlpha = 1;
  updateArrival(0);
}

/** A cue of the arrival, once. */
const arrivalCue = (name: string, at: number): boolean => {
  if (arrivalTime < at || arrivalCues.has(name)) return false;
  arrivalCues.add(name);
  return true;
};

/** The gear a car would be in at `speedKmh` (the arriving rival's engine sound). */
function gearAt(config: GameState['car'], speedKmh: number): number {
  let gear = 1;
  while (gear < config.gears && config.shiftSpeeds[gear - 1] !== undefined && speedKmh > config.shiftSpeeds[gear - 1] * 0.92) gear++;
  return gear;
}

function updateArrival(dt: number): void {
  if (!session) return;
  arrivalTime += dt;
  const rival = session.rival;
  const side: 1 | -1 = rival.lateral >= state.lateral ? 1 : -1;
  const pose = arrivalPose(arrivalTime, state.distance, rival.lateral, side);
  const shown = Object.assign(arrivalState ?? { ...rival }, rival);
  arrivalState = shown;
  shown.distance = pose.distance;
  shown.lateral = pose.lateral;
  shown.speed = pose.speed;
  shown.yawOffset = pose.yawOffset;
  shown.slip = pose.slip;
  shown.drifting = pose.drifting;
  shown.steering = pose.steering;
  shown.multiplier = 1;
  shown.gear = pose.stopped ? 1 : gearAt(rival.car, pose.speed);
  shown.rpm = Math.max(LAUNCH.idle, pose.revs * rival.car.redline);
  arrivalInput = { throttle: pose.throttle, brake: pose.brake, steer: 0, handbrake: false };
  arrivalShot = pose.shot;
  if (arrivalCue('screech', ARRIVAL.cruise)) { audio.playBattle('screech'); rumble.pulse('landing', 0.5); }
  if (arrivalCue('card', ARRIVAL.cardAt)) { rivalCard.show(rivalCardData()); audio.playBattle('card'); }
  if (arrivalCue('flash', ARRIVAL.flashAt)) { renderer.flashRival(); audio.playBattle('flash'); }
  if (arrivalCue('skip', ARRIVAL.skipAfter)) rivalCard.skippable(true, confirmGlyph());
  if (arrivalCue('talk', ARRIVAL.cardAt + ARRIVAL_TALK_AT) && arrivalLines.length) rivalCard.say(rivalSpeaker(), arrivalLines);
  rivalCard.update(dt);
  // The player's engine already answers the pedal at the line.
  revInPlace(state, debugPedal ?? input.throttle, dt);
  if (arrivalTime >= arrivalEnd) endArrival();
}

/** Who speaks in the story boxes and on the phone. */
function rivalSpeaker() {
  const profile = session!.setup.rival;
  return { id: profile.id, nick: profile.nick, nickJp: profile.nickJp, color: rivalAccent(profile) };
}

function rivalCardData() {
  const profile = session!.setup.rival;
  return {
    id: profile.id, name: profile.name, nick: profile.nick, nickJp: profile.nickJp,
    car: carTitle(rivalCar(profile)).toUpperCase(), power: `${Math.round(session!.rival.car.maxSpeed)} KM/H`, color: rivalAccent(profile),
    circuit: CIRCUIT.name.toUpperCase(), quote: profile.quote, beaten: rivalWins.has(profile.id), confirmKey: confirmGlyph(),
  };
}

/** The arrival is over (or skipped): the VS screen (R214). */
function endArrival(): void {
  if (!session || mode !== 'arrival') return;
  rivalCard.hide();
  arrivalState = null;
  session.rival.rpm = LAUNCH.idle;
  startVersus();
}

/** The rival texts during the tracking shot. The last bubble stays up to be read before the countdown. */
function beginRollingStart(): void {
  storyRadioIndex = 0;
  if (session?.pack) {
    arrivalLines = [];
    rollingTalkEnd = PACK_INTRO_SECONDS;
    packIntroIndex++;
    startTime = 0;
    setHidden('hud', true);
    setHidden('touch-controls', true);
    return;
  }
  if (storyEpisode && storyRun) {
    const { run, campaign } = storyRun;
    const intro = !run.first ? 'Já conhecemos esta chegada. Vamos descobrir o que muda hoje.'
      : run.retry ? 'Podemos voltar ao mesmo ponto. A última corrida terminou, esta ainda está na nossa mão.'
      : storyEpisode.message;
    arrivalLines = [intro];
    if (storyEpisode.card && run.first) arrivalLines.unshift(`Seu convite foi confirmado. A posição #${storyEpisode.card} está em disputa.`);
    else if (run.first && storyEpisode.kind !== 'main' && storyPosition(campaign)) {
      arrivalLines.push(`O número #${storyPosition(campaign)} fica no quadro enquanto a gente corre.`);
    }
  } else arrivalLines = rivalTalk ? rollingIntro(rivalTalk) : [];
  rollingTalkEnd = Math.max(4.4, introSeconds(arrivalLines));
  rollingIntroIndex++;
  rollingFraming = rollingIntroAt(rollingIntroIndex);
  startTime = 0;
  rivalInput = { throttle: .28, brake: 0, steer: 0, handbrake: false };
  setHidden('hud', true);
  setHidden('touch-controls', true);
  if (session) rivalCard.rolling(rivalSpeaker(), arrivalLines, carTitle(session.rival.car), rollingIntroSoundsAt(rollingIntroIndex), rollingTalkEnd - ROLLING_START.pass);
}

function updateStartBoost(duel: BattleSession, dt: number): void {
  if (duel.setup.boost !== 'battle') return;
  duel.holdBrakeForNoBoost(debugDrive ?? input, dt);
  startLights.boostChoice(duel.boost === 'battle' ? 'available' : 'off');
}

function updateRollingStart(duel: BattleSession, dt: number): void {
  const green = rollingTalkEnd + ROLLING_START.countdown;
  startTime = Math.min(green, startTime + dt);
  const left = green - startTime;
  duel.rollToLine(left, rollingTalkEnd);
  if (startTime < rollingTalkEnd) {
    rivalCard.update(dt);
    return;
  }
  const digit = Math.ceil(left);
  if (digit <= 3 && digit !== shownLight) {
    if (shownLight === -1) {
      renderer.resetView();
      capturePreviousPose();
      captureRivalPose();
      rivalCard.hide();
      setHidden('hud', false);
      setHidden('touch-controls', false);
    }
    shownLight = digit;
    startLights.rollingCue(digit ? String(digit) : 'GO!');
    audio.playEvent({ type: 'shift', message: digit ? String(digit) : 'VAI!', value: digit ? 2 : 5 });
  }
  if (left > 0) {
    updateStartBoost(duel, dt);
    return;
  }
  startLights.boostChoice(null);
  if (storyRun) {
    const story = storyRun;
    try {
      const campaign = storyStore.update(saved => saved.id === story.campaign.id && saved.updated === story.campaign.updated
        ? markStoryStarted(saved, story.run) : saved);
      if (campaign.active?.id !== story.run.id) throw new Error('Sessão desatualizada');
      story.started = true;
    } catch {
      returnToGarage('story');
      showNotification('STORY', 'A largada foi cancelada porque o save não pôde ser gravado.');
      return;
    }
  }
  duel.go();
  greenAt = leadCalloutAt = performance.now();
  battleCaller.hold(START_LIGHTS.goTime);
  capturePreviousPose();
  captureRivalPose();
  accumulator = 0;
  interpolationAlpha = 0;
  mode = 'race';
}

/** The VS screen is over (or skipped): the HUD and the start lights; the rival picks the revs it will hold. */
function beginStartLights(): void {
  if (!session || mode !== 'versus') return;
  versus.hide();
  versusPlayer = null;
  versusRival = null;
  versusBrake = 0;
  mode = 'countdown';
  setHidden('hud', false);
  setHidden('touch-controls', false);
  startTime = 0;
  shownLight = -1;
  state.rpm = Math.max(state.rpm, LAUNCH.idle);
  session.rival.rpm = LAUNCH.idle;
  rivalShare = debugRivalShare ?? rivalLaunchShare(launchSpread(session.setup.rival), Math.random(), Math.random());
  rivalInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  startLights.show(state.car);
  hud.sweep();
  capturePreviousPose();
  captureRivalPose();
  interpolationAlpha = 1;
}

function processDuelReactions(result: BattleStepResult, session: BattleSession): void {
  // What the rival's face reacts to (R213): crashes and contacts of both cars, passes, SP, the stretch, the outcome.
  for (const [car, events] of [[0, result.player], [1, result.rival]] as const) {
    for (const event of events) {
      // Back on the road (R235): its face reacts to its own respawn and to the player's.
      if (event.type === 'respawn' && session.phase.phase === 'duel') moodEvents.push({ type: 'respawn', car });
      if (event.type !== 'collision' || !event.kind) continue;
      // Car-to-car contact reaches the face from the duel's contacts below (every touch, R221).
      if (event.kind !== 'car') moodEvents.push({ type: 'crash', car, kind: event.kind, severity: event.severity ?? 0.5, blame: event.blame });
      // The player's own crash in the duel: the rival may come on screen to mock it (R229); its own: it may text
      // about it (R240).
      if (car === 0 && event.kind !== 'car' && session.phase.phase === 'duel') {
        talkEvents.push({ type: 'player-crash', severity: event.severity ?? 0.5, guardRail: event.kind === 'wall' && !event.obstacle });
      }
      if (car === 1 && event.kind !== 'car' && session.phase.phase === 'duel') talkEvents.push({ type: 'rival-crash', severity: event.severity ?? 0.5 });
      // The calls (R216): the two cars touching (once, from the player's side), the rival hitting something hard.
      if (session.phase.phase === 'duel') {
        if (event.kind === 'car' && car === 0) battleCaller.push('contact');
        else if (event.kind !== 'car' && car === 1 && (event.severity ?? 0) >= 0.45) battleCaller.push('rival-crash');
      }
    }
  }
  // Every touch between the two cars, with the rival's share of the fault (R221).
  for (const contact of result.contacts) {
    const blame = contact.a === 1 ? contact.blame[0] : contact.b === 1 ? contact.blame[1] : null;
    if (blame !== null) {
      moodEvents.push({ type: 'contact', blame, severity: contact.severity });
      if (session.phase.phase === 'duel') talkEvents.push({ type: 'contact', blame, severity: contact.severity });
    }
  }
  for (const event of result.battle) {
    if (event.type === 'lead-change' && performance.now() - greenAt > 2000) {
      moodEvents.push({ type: 'pass', car: event.leader });
      // How the one going by did it (R259): its own phone lines for a pass on speed, in a drift, on two wheels.
      const by = event.leader === 1 ? session.rival : state;
      const style = passStyle({ twoWheel: isLeaning(by.twoWheel), drifting: by.drifting });
      talkEvents.push({ type: event.leader === 1 ? 'pass' : 'passed', style });
      if (event.leader === 1 && !session.battle?.outcome) {
        battleHud.rivalPass(style, by.lateral < state.lateral ? 'left' : 'right');
      }
    } else if (event.type === 'sp-low') moodEvents.push({ type: 'sp-low', car: event.car });
    else if (event.type === 'final-stretch') { moodEvents.push({ type: 'final-stretch' }); talkEvents.push({ type: 'final' }); }
    else if (event.type === 'outcome') { moodEvents.push({ type: 'outcome', winner: event.winner }); talkEvents.push({ type: 'outcome' }); }
  }
}

/** Phase and duel events of one fixed step: HUD calls and sounds; the end of the duel. */
function processBattleStep(result: BattleStepResult): void {
  if (!session) return;
  if (!session.pack) processDuelReactions(result, session);
  for (const event of result.phase) if (event.type === 'result-ready') finishBattle();
  const now = performance.now();
  for (const event of result.battle) {
    if (event.type === 'sp-hit') { if (session.setup.rule === 'sp') battleHud.spHit(event.car, Math.max(1, Math.round(event.amount))); }
    else if (event.type === 'lead-change') {
      if (now - leadCalloutAt > 4000) {
        leadCalloutAt = now;
        battleCaller.push(event.leader === 0 ? 'lead-player' : 'lead-rival');
        audio.playBattle(event.leader === 0 ? 'lead' : 'overtaken');
      }
    } else if (event.type === 'sp-low') {
      battleCaller.push(event.car === 0 ? 'sp-low-player' : 'sp-low-rival');
      if (event.car === 0) audio.playBattle('sp-low');
    } else if (event.type === 'final-stretch') battleCaller.push('final-stretch');
    else if (event.type === 'outcome') battleCaller.push(event.winner === 0 ? 'win' : 'lose');
  }
}

/** The duel is decided and the hold is over (R211): the splash, the cover for a win, the duel sheet. */
function finishBattle(): void {
  if (!session || battleFinished || !session.battle?.outcome) return;
  const battle = session.battle;
  // SP ZERO goes to the car that still has SP (R257): read off the final bars, whatever set the outcome.
  const outcome = (battle.outcome = settleOutcome(battle));
  battleFinished = true;
  endCrash();
  mode = 'result';
  resetInputs();
  battleHud.hide();
  setHidden('race-banner', true);
  setHidden('hud', true);
  setHidden('touch-controls', true);
  sfx.clear();
  const profile = session.setup.rival;
  const win = outcome.winner === 0;
  const packPlace = session.pack?.race?.place ?? undefined;
  let unlock: string | undefined;
  if (win && !storyRun) {
    rivalWins.add(profile.id);
    saveWins();
  }
  // Its say on the sheet (R232): its loser's line when the player won, else mocking or "let's race again".
  let said: string | undefined;
  let storySaved = true;
  if (storyRun && storyEpisode) {
    const active = storyRun;
    const episode = storyEpisode;
    active.resolved = { outcome: win ? 'win' : 'loss', date: new Date().toISOString() };
    try {
      const saved = saveStoryOutcome(active);
      const reward = saved.receipts[active.run.id];
      said = win ? active.run.first ? episode.winLine : `Voltamos a ${episode.title}. Desta vez vou guardar também este tempo.`
        : episode.lossLine;
      unlock = [reward.card === 1 ? 'STORY CLEAR · ENDLESS MIDNIGHT' : reward.card ? `BLACK CARD #${reward.card}` : '',
        `+${reward.dp} DP · +${reward.rep} REP · ${(reward.metres / 1000).toFixed(2)} km`,
        `Sequência ${saved.stats.streak} · recorde ${saved.stats.bestStreak}`,
        reward.titles.join(' / '), reward.paint.length ? `${reward.paint.length} pinturas liberadas` : ''].filter(Boolean).join(' · ');
    } catch {
      storySaved = false;
      unlock = 'O resultado está pendente. Confirme para tentar gravá-lo novamente.';
    }
  } else said = rivalTalk ? sayLine(rivalTalk, win ? 'lost' : 'won') : undefined;
  if (!win && !storyRun && packPlace === undefined) {
    // A lost duel (R337): the arcade CONTINUE? count, the rival mocking under it; CONTINUE runs the same duel again.
    continueScreen.show({
      kind: 'duel',
      title: 'YOU LOSE',
      sub: `${reasonText(outcome.reason, false)} · VS ${profile.nick}`,
      rival: { id: profile.id, nick: profile.nick, color: rivalAccent(profile), line: said, face: talkFace(profile.temper, 'won') },
    });
    return;
  }
  if (win && storySaved) audio.playBattle('win');
  battleResult.show({
    story: !!storyRun, win: win && storySaved, reason: outcome.reason, rule: session.setup.rule, packPlace,
    player: { id: 'player', name: driverName(), nick: driverName(), color: '#ff8a1e' },
    rival: { id: profile.id, name: profile.name, nick: profile.nick, color: rivalAccent(profile), nickJp: profile.nickJp },
    rivalLine: said, rivalFace: talkFace(profile.temper, win ? 'lost' : 'won'),
    sp: [spShare(battle, 0), spShare(battle, 1)], maxLead: [battle.maxLead[0], battle.maxLead[1]], contacts: battle.contacts,
    hits: [battle.hits[0], battle.hits[1]], bestDrift: state.bestDrift, driftPoints: state.driftPoints, drifts: state.driftsBanked, elapsed: battle.elapsed,
    distance: session.setup.rule === 'laps' ? '3 LAPS' : DISTANCE_LABEL[session.setup.distance], unlock,
  }, win && !storyRun ? () => battleCover(profile) : undefined);
}

/** A win's magazine cover: the frozen frame from a photographer's angle, a headline about the rival beaten. */
function battleCover(profile: RivalProfile): Promise<void> {
  return new Promise(resolve => {
    coverPending = true;
    renderer.setCover(Math.random());
    window.clearTimeout(coverTimer);
    coverTimer = window.setTimeout(() => {
      if (!coverPending || mode !== 'result') { resolve(); return; }
      void renderer.capturePhoto().then(photo => {
        coverPending = false;
        if (!photo || mode !== 'result') { renderer.setCover(null); resolve(); return; }
        audio.playUi('shutter');
        const share = session?.battle ? spShare(session.battle, 0) : 1;
        const style = skillChain.bestRank >= 0 ? STYLE_RANKS[Math.min(STYLE_RANKS.length - 1, skillChain.bestRank)].letter : '';
        cover.show({
          photo, rank: share > 0.75 ? 'S' : share > 0.5 ? 'A' : share > 0.25 ? 'B' : 'C', score: Math.round(state.score), driver: driverName(),
          brand: state.car.brand, car: state.car.name, circuit: CIRCUIT.name.toUpperCase(), drift: state.totalDriftDistance, bestDrift: state.bestDrift,
          maxMultiplier: state.maxMultiplier, style, record: false, confirmKey: confirmGlyph(),
          headline: { jp: [`${profile.nickJp}撃破`, `${profile.nick} GOES DOWN`], us: [`${profile.nick} DOWN`, `${driverName()} beats ${profile.name} on ${CIRCUIT.name}`] },
        }, () => { renderer.setCover(null); resolve(); });
      });
    }, 900);
  });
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
    // Controller vibration: a pulse per action (crash by severity, shift tick, drift entry, near miss).
    if (event.type === 'collision') rumble.pulse('crash', event.severity ?? 1);
    else if (event.type === 'shift') rumble.pulse(event.message === 'TROCA PERFEITA' ? 'perfect-shift' : 'shift');
    else if (event.type === 'drift-start' || event.type === 'drift-transfer') rumble.pulse('drift', 0.8);
    else if (event.type === 'near-miss') rumble.pulse('near-miss');
    if (event.type === 'drift-start' || event.type === 'drift-transfer') {
      speedLines.pulse(0.25);
      // The word goes on the side the tail swings out to.
      sfx.trigger(event.type === 'drift-start' ? 'entry' : 'transfer', state.driftDirection ? -state.driftDirection : undefined);
    }
    else if (event.type === 'shift' && event.message === 'TROCA PERFEITA') { speedLines.pulse(0.35); sfx.trigger('shift', state.driftDirection ? -state.driftDirection : undefined); }
    else if (event.type === 'near-miss') sfx.trigger('nearmiss', state.driftDirection ? -state.driftDirection : undefined);
    else if (event.type === 'air-scrape') speedLines.rush((event.contact?.right ?? 1) * (controls.rearView ? -1 : 1), event.severity ?? 0.5);
    if (event.type === 'collision') {
      if (event.kind === 'car') continue;
      startCrash(event);
      collisionExpires = performance.now() + 190;
      const side = Math.sign(event.contact?.right ?? state.lateral) || 1;
      if (event.kind === 'wall') impactBeat(event.severity ?? 1, side);
      if ((event.severity ?? 1) >= 0.6) sfx.trigger('crash', event.kind === 'wall' ? side : undefined);
      getElement('collision-flash').style.opacity = event.kind === 'traffic' ? '.65' : '.22';
      if (!skillChain.active) hud.note(event.kind === 'traffic' ? 'TRAFFIC COLLISION' : event.obstacle ? 'TRAIN CAR HIT' : CIRCUIT.wallNote ?? 'GUARDRAIL HIT', 'bad');
    } else if (event.type === 'challenge-complete') {
      hud.flashChallenge();
      hud.note('MISSION COMPLETE · +4 s', 'good');
    } else if (event.type === 'checkpoint') {
      // Small, beside the road under the style rank.
      hud.checkpoint(state.checkpointBonus, (heartBranchFor(state.stageIndex)?.name ?? STAGES[state.stageIndex].name).toUpperCase());
    } else if (event.type === 'two-wheel-start') {
      // Two-wheel driving: the maneuver name in the feed (no points), a light rumble of the weight transfer.
      hud.maneuver(event.message ?? 'TWO-WHEEL DRIVING');
      rumble.pulse('shift', 0.6);
    } else if (event.type === 'two-wheel-land') {
      rumble.pulse('landing', event.severity ?? 0.6);
    } else if (event.type === 'two-wheel-fail') {
      rumble.pulse('two-wheel-fail');
    } else if (event.type === 'respawn') {
      hud.note('BACK ON THE ROAD');
    } else if (event.type === 'finish' || event.type === 'timeout') {
      finishRace();
    }
  }
}

/** Skill chain events: banked credit goes to the score; HUD feed, hype lines, rank and audio cues. */
function processSkillEvents(events: SkillEvent[]): void {
  const driftBox = hudPreferences.get('drift');
  for (const event of events) {
    if (event.type === 'chain-banked') state.score += event.credit;
    if (event.type === 'draft-start') audio.playDraft('in');
    else if (event.type === 'draft-bank') { draftMeter.bank(event.points); audio.playDraft('bank', event.points); speedLines.pulse(0.18); }
    else if (event.type === 'draft-lost') draftMeter.lose();
    if (!driftBox) continue;
    hud.onSkillEvent(event);
    // The draft meter has its own cue.
    if (event.type === 'skill') { if (event.id !== 'slipstream') audio.playSkill(Math.min(4, Math.floor(skillChain.multiplier / 2))); }
    else if (event.type === 'hype') speedLines.pulse(0.15 + event.level * 0.08);
    else if (event.type === 'rank' && event.rank > event.previous) {
      audio.playStyleRank(event.rank);
      speedLines.pulse(0.2 + event.rank * 0.05);
      if (event.rank >= 2) sfx.trigger('combo', state.driftDirection ? -state.driftDirection : undefined);
    }
    else if (event.type === 'chain-banked') audio.playChainBanked(event.total);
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
  const pedalMenu = mode === 'garage' || mode === 'paused' || mode === 'versus' || mode === 'arrival' || mode === 'result';
  const edges = controls.poll(pedalMenu, mode === 'garage' && menu?.pedalsTakeArrows === true);
  if (loading.active && performance.now() >= nextControlScan) {
    nextControlScan = performance.now() + 250;
    loading.setControls(loadingControls());
  }
  if (raceLoading) return;
  if (mode === 'garage') {
    // The arcade menu owns navigation. Enter sends both start and confirm: count it once.
    if (infoDialog.open) {
      if (!infoDialog.dataset.wheelSetup && (edges.includes('back') || edges.includes('confirm'))) infoDialog.close();
      return;
    }
    // Title screen: any key or button (Enter, START, A, a letter, a trigger…) drops the coin / starts, once (R177);
    // ← / → (the arrows, A / D, the D-pad, the stick) change GRAPHICS instead (R351).
    if (menu?.screen === 'title') {
      const side = edges.find(edge => edge === 'left' || edge === 'right');
      if (side) menu.handle(side);
      else if (edges.includes('anyButton')) menu.handle('start');
      return;
    }
    const confirmed = edges.includes('confirm');
    for (const edge of edges) {
      if (edge === 'start') { if (!confirmed) menu?.handle('start'); }
      else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm' || edge === 'back' || edge === 'prevTab' || edge === 'nextTab') menu?.handle(edge);
      if (mode !== 'garage') break;
    }
    return;
  }
  if (mode === 'versus') {
    if (edges.includes('confirm') || edges.includes('start')) versus.confirm();
    return;
  }
  if (mode === 'arrival') {
    if ((edges.includes('confirm') || edges.includes('start')) && arrivalTime >= ARRIVAL.skipAfter) { audio.playUi('confirm'); endArrival(); }
    return;
  }
  if (storyRun && mode === 'countdown' && startTime < rollingTalkEnd && (edges.includes('confirm') || edges.includes('start'))) {
    startTime = rollingTalkEnd;
    return;
  }
  if (mode === 'result') {
    if (coverPending) return;
    if (continueScreen.open) {
      // CONTINUE? (R337): ENTER/A/✕ continues (or drops a coin in), ESC/B hurries the count.
      const confirmed = edges.includes('confirm');
      for (const edge of edges) {
        if (edge === 'confirm' || (edge === 'start' && !confirmed)) continueScreen.handle('confirm');
        else if (edge === 'back') continueScreen.handle('back');
        if (mode !== 'result' || !continueScreen.open) break;
      }
      return;
    }
    if (cover.open) {
      if (edges.some(edge => edge === 'confirm' || edge === 'start' || edge === 'back')) { audio.playUi('confirm'); cover.handle('confirm'); }
      return;
    }
    if (battleResult.open) {
      const confirmed = edges.includes('confirm');
      for (const edge of edges) {
        if (edge === 'start') { if (!confirmed) battleResult.handle('start'); }
        else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm' || edge === 'back') battleResult.handle(edge);
        if (mode !== 'result') break;
      }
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
      else if (edge === 'up' || edge === 'down' || edge === 'left' || edge === 'right' || edge === 'confirm' || edge === 'prevTab' || edge === 'nextTab') pauseMenu.handle(edge as MenuEdge);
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
/** The debug panel can be switched off (`__rossoDebug.panel(false)`): the benchmark measures what players get. */
let debugPanelOn = true;
function updateDebug(): void {
  if (!debugPanel) return;
  // Only over a race (an empty panel would sit as a black box over the menus).
  const hidePanel = !debugPanelOn || (mode !== 'race' && mode !== 'countdown');
  if (debugPanel.hidden !== hidePanel) debugPanel.hidden = hidePanel;
  if (debugPanel.hidden) return;
  const info = simulation.debug();
  const deg = (value: number) => `${(value * 180 / Math.PI).toFixed(1)}°`;
  // R295: the traffic pool and its bubble (logical cars, bodies bound, free, grown; zones; time per step).
  const pool = simulation.trafficPool(traffic.cars.length, !!session);
  debugPanel.textContent = [
    `model ${simulation.model}  car ${state.car.id}  ${state.transmission}`,
    `phase ${info?.phase ?? state.driftPhase}  drifting ${state.drifting}  kind ${state.driftEntryKind || '-'}`,
    `β ${deg(state.slip)}  βt ${info ? deg(info.targetBeta) : '-'}  λ ${info ? info.lambda.toFixed(2) : '-'}`,
    `r ${info ? info.yawRate.toFixed(2) : '-'} rad/s  θc ${info ? deg(info.courseOffset) : '-'}  yawOff ${deg(state.yawOffset)}`,
    `v ${state.speed.toFixed(0)} km/h  lat ${state.lateral.toFixed(2)}  gear ${state.gear}  steer ${state.steering.toFixed(2)}`,
    `respawns ${info?.respawns ?? 0}  ghost ${info ? info.ghost.toFixed(1) : '-'}  scrape ${state.scraping}`,
    pool
      ? `traffic ${pool.logical} logical  ${pool.active} bodies (peak ${pool.peakActive})  ${pool.available}/${pool.capacity} free  grown ${pool.expansions}  reused ${pool.recycled}`
      : `traffic ${traffic.cars.length} logical  one body each (pool off)`,
    pool ? `zones A${pool.zones.active} P${pool.zones.preparation} R${pool.zones.retention} I${pool.zones.inactive}  update ${pool.updateMs.toFixed(3)} ms  bubble ${pool.managementMs.toFixed(3)} ms  world ${pool.bodies} bodies ${pool.colliders} colliders` : '',
    pool && TRAFFIC_POOL.debugVisualization ? trafficStrip(pool.zoneOf) : '',
  ].filter(Boolean).join('\n');
}

/**
 * R295 (`?debug`): the traffic bubble as a strip of the road, 300 m behind to 900 m ahead of the player in 40 m
 * cells: ▲ the player, then per cell the most relevant zone of its cars (A active, P preparation, R retention, ·
 * logical only), blank with no car.
 */
function trafficStrip(zones: readonly string[]): string {
  const cell = 40;
  const cells = Array.from({ length: 30 }, () => ' ');
  const rank: Record<string, number> = { ' ': 0, '·': 1, R: 2, P: 3, A: 4 };
  const mark: Record<string, string> = { active: 'A', preparation: 'P', retention: 'R', inactive: '·' };
  for (const car of traffic.cars) {
    const index = Math.floor((car.distance - state.distance + 300) / cell);
    if (index < 0 || index >= cells.length) continue;
    const symbol = mark[zones[car.index]] ?? '·';
    if (rank[symbol] > rank[cells[index]]) cells[index] = symbol;
  }
  cells[300 / cell] = cells[300 / cell] === ' ' ? '▲' : cells[300 / cell];
  return `bubble −300 m [${cells.join('')}] +900 m`;
}

function updateHud(dt = 0): void {
  const driftBox = hudPreferences.get('drift');
  hud.setDriftBox(driftBox);
  const road = taxiRush ? CIRCUIT.heartRoad : undefined;
  const upcoming = road?.upcoming();
  const options = upcoming && mode === 'race' && state.distance >= upcoming.chooseAt - 280 ? road?.options(upcoming) : undefined;
  const chosenFork = road?.forks[state.stageIndex - 1];
  const choice = chosenFork && road?.choice(chosenFork);
  const nextArea = mode === 'race' && chosenFork && choice && state.elapsed - heartChosenAt < 1.45
    ? road.area(chosenFork.stage) : undefined;
  const warning = mode === 'race' && crashLeft <= 0 && !session?.battle?.outcome && hudPreferences.get('corner') ? curveWarnings.step({
    track: ROSSO_TRACK, length: TOTAL_DISTANCE, finish: session?.battle?.finish ?? TOTAL_DISTANCE,
    roadHalfWidth: CIRCUIT.profile.roadHalfWidth, distance: state.distance, speed: state.speed,
    obstacles: ROAD_OBSTACLES, forkAt: upcoming?.chooseAt,
  }) : null;
  hud.update(state, skillChain, dt, {
    countdown: mode === 'countdown', warning, heart: taxiRush?.view(state.distance, state.elapsed, !raceLoading && startTime < SMS_AT - PICKUP_SECONDS),
    heartBranch: road && !nextArea ? heartBranchFor(state.stageIndex)?.name : undefined,
    fork: upcoming && options ? { easy: options.easy.name, hard: options.hard.name, distance: Math.max(0, upcoming.chooseAt - state.distance) } : undefined,
    heartPreview: nextArea ? { next: nextArea, side: choice === 'hard' ? 'right' : 'left' } : options,
  });
  if (driftBox && mode === 'race' && crashLeft <= 0) {
    const call = driftCaller.step(dt, state.drifting, state.driftTime);
    if (call) driftCallView.show(call, state.driftDirection || 1);
  }
  if (session && mode === 'race') {
    // The duel's calls (R216): its continuous moments, then one word at a time (held through a crash shot).
    battleCaller.watch({ gap: session.rival.distance - state.distance, active: session.phase.phase === 'duel' && !session.battle?.outcome }, dt);
    if (crashLeft <= 0) {
      const call = battleCaller.step(dt);
      // On the sides, like the drift calls (R256): the shared ones (side by side, contact…) alternate sides; only the
      // outcome (YOU WIN / YOU LOSE) stays in the middle, before the result splash.
      if (call) {
        const spot = placeDuelCall(call.side || (call.strong ? 0 : (sharedCallSide = -sharedCallSide)), { phone: rivalPhoneOpen(), driftSide: driftCallView.current() });
        battleCallView.show(call, spot.side, spot.stacked);
      }
    }
  }
  // Written only when it changes (R293: a new value every frame restarted its transition every frame).
  const vignette = clamp((state.speed - 110) / 320, 0, .48).toFixed(2);
  if (vignette !== shownVignette) { shownVignette = vignette; getElement('speed-vignette').style.opacity = vignette; }
}

function playTaxiEvent(event: TaxiEvent): void {
  if (event === 'announce') audio.playBattle('message');
  else if (event === 'start') audio.playUi('confirm');
  else if (event === 'complete') audio.playSkill(2);
  else if (event === 'rating') audio.playUi('confirm');
  else audio.playUi('error');
}

/** The OPTIONS gear choices: the usual five, plus any button a gear holds from CONTROLS (R336). */
const gearChoices = (): number[] => [...new Set([...PAD_BINDABLE, ...(['shiftUp', 'shiftDown'] as GearAction[]).flatMap(action => controls.padBindings[action])])];
/** The player's gamepad buttons for an action, both families ("X / □"), or a dash when none. */
const padKeys = (action: keyof typeof controls.padBindings) => controls.padBindings[action].map(padButtonPair).join(' · ') || '—';
/** The player's keys for an action ("↑ / X / W"). */
const keyKeys = (...actions: Action[]) => actions.map(action => controls.bindings[action].map(keyLabel).join(' / ')).join(' · ');

/**
 * The drift guide that HOW TO PLAY used to open (R336: the main menu has CONTROLS in its place; the guide opens from
 * its TÉCNICAS button). The keys and buttons shown are the player's own.
 */
function showTechniques(): void {
  const car = CARS.find(candidate => candidate.id === selectedCar) ?? CARS[0];
  getElement('dialog-content').innerHTML = `
    <div class="eyebrow">HOW TO PLAY · 操作方法</div><h2>SET UP THE DRIFT<br>BEFORE THE CORNER.</h2>
    <p>Use the throttle, brake, steering, and gears to drift. Finish the drift without crashing to bank your combo.</p>
    <div class="control-grid"><div><kbd>${keyKeys('throttle')}</kbd> Throttle</div><div><kbd>${keyKeys('brake')}</kbd> Brake</div><div><kbd>${keyKeys('steerLeft', 'steerRight')}</kbd> Steer</div><div><kbd>${keyKeys('shiftDown', 'shiftUp')}</kbd> Shift down / up</div><div><kbd>${keyKeys('camera')}</kbd> Camera</div><div><kbd>H</kbd> Headlights</div><div><kbd>${keyKeys('pause')}</kbd> Pause</div><div><kbd>${keyKeys('driftTap')}</kbd> Drift shortcut</div></div>
    <h3>STARTING LIGHTS</h3><p>Build revs as the lights count down. Hit the PERFECT zone at green for a launch boost. Low revs bog the engine and the limiter makes the tires spin.</p>
    <h3>01 · TAP THE BRAKE</h3><p>Above 75 km/h, turn in and tap the brake while holding the throttle. Release the brake quickly to let the car rotate.</p>
    <h3>02 · QUICK SHIFT ${keyLabel(controls.bindings.shiftDown[0] ?? 'KeyQ')} → ${keyLabel(controls.bindings.shiftUp[0] ?? 'KeyE')}</h3><p>In manual, steer into the turn, downshift, then shift back up within half a second. During a drift, a quick shift while steering the other way links the next drift and keeps the combo.</p>
    <h3>03 · HOLD AND EXIT CLEANLY</h3><p>At full throttle, more steering widens the drift angle. Center the steering or countersteer to straighten the car and bank your points.</p>
    <h3>04 · MISSIONS AND CHECKPOINTS</h3><p>In Time Attack, stage missions award points and bonus time. Checkpoints add time, and crashes cost both time and your combo.</p>
    <h3>GEARBOX · ${car.name.toUpperCase()}</h3><p>Shift near <strong>${formatNumber(car.shiftRpm)} RPM</strong> for a perfect-shift boost.</p>
    <table><thead><tr><th>SHIFT</th><th>SPEED</th><th>TARGET RPM</th></tr></thead><tbody>${car.shiftSpeeds.map((speed, index) => `<tr><td>${index + 1} → ${index + 2}</td><td>${speed} km/h</td><td>${formatNumber(car.shiftRpm)} RPM</td></tr>`).join('')}</tbody></table>
    <h3>CONTROLLER LAYOUT</h3><div class="control-grid"><div><kbd>${padKeys('throttle')}</kbd> Throttle</div><div><kbd>${padKeys('brake')}</kbd> Brake (tap to drift)</div><div><kbd>Analog stick / D-pad</kbd> Steer</div><div><kbd>${padKeys('shiftUp')}</kbd> Shift up</div><div><kbd>${padKeys('shiftDown')}</kbd> Shift down</div><div><kbd>${padKeys('camera')}</kbd> Camera</div><div><kbd>${padButtonPair(PAD.START)}</kbd> Pause</div></div>
    <p class="note">Quick-shift on XInput or DualSense with ${padKeys('shiftDown')} → ${padKeys('shiftUp')} within half a second. Remap inputs in CONTROLS. In menus, the accelerator confirms, the brake goes back, and LB / RB changes manufacturer during car selection.</p>`;
  infoDialog.showModal();
}

async function showCredits(): Promise<void> {
  getElement('dialog-content').innerHTML = '<h2>MIDNIGHT MIAMI DRIFT</h2><p>Loading model credits…</p>';
  infoDialog.showModal();
  try {
    const response = await fetch('./assets/vehicle-credits.json');
    if (!response.ok) throw new Error('credits');
    const data = await response.json() as { vehicles: { title: string; artist: string; sourceUrl: string; license: string; licenseUrl: string }[] };
    const list = document.createElement('ul');list.className = 'credits-list';
    const credit = (title: string, url: string) => {
      if (!/^https?:\/\//i.test(url)) return document.createTextNode(title);
      const link = document.createElement('a');
      Object.assign(link, { textContent: title, href: url, target: '_blank', rel: 'noopener noreferrer' });
      return link;
    };
    for (const vehicle of data.vehicles) {
      const li = document.createElement('li');
      const source = credit(vehicle.title, vehicle.sourceUrl);
      const license = credit(vehicle.license, vehicle.licenseUrl);
      li.append(source, document.createTextNode(` · ${vehicle.artist} · `), license);list.append(li);
    }
    getElement('dialog-content').innerHTML = `<div class="eyebrow">CRÉDITOS & RECURSOS</div><h2>MIDNIGHT MIAMI DRIFT</h2><p>Carros criados pelo Rosso Coast e modelos da comunidade, otimizados para o navegador. A garagem usa modelos detalhados para pilotagem e versões leves para miniaturas. A frota de trânsito tem modelos próprios, incluindo um madeireiro montado com toras do Nature Kit de Kenney (CC0 1.0).</p><h3>CARROS · MODELOS 3D</h3><div id="vehicle-credits-list"></div><p class="note">Modificações: simplificação de malha, recompressão Draco, escala, orientação, pintura e materiais; nos japoneses, nos clássicos dos anos 80, no 911, no táxi e nas viaturas, as rodas foram separadas para girar; o AE86 perdeu o letreiro de loja da porta e as placas originais, o RX-7 FD de rua perdeu as letras do fabricante de pneus, a Dino 246 GTS é a Dino 246 convertida em spider targa (sem o teto, vidros abaixados), o 911 ganhou uma pintura de corrida própria na textura e o táxi, um emblema próprio “MIAMI CAB” no lugar do nome de uma empresa real. Os modelos de trânsito usam menos polígonos e texturas.</p><h3>CENÁRIOS</h3><p>Kenney (Nature Kit, City Kit Suburban e Commercial, Tower Defense Kit), Quaternius e KayKit City Builder Bits (Kay Lousberg), sob <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>. Sob <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>, via <a href="https://poly.pizza" target="_blank" rel="noopener">Poly Pizza</a>: “Telephone pole” por Poly by Google, “Japanese Stone Lamp” por Flopsi, “Torii Gate” por Hattie Stroud, “Low poly vending machine” por Anastasiia Ku, “Lifeguard Tower” por Daniel Doran, “Cattail” por Poly by Google, “red lantern” por Sophie Kim, “Pagoda” por Poly by Google, “cypress tree” por Andrea Zvinakis, “Queen Palm Tree” por Poly by Google, “Japanese Train Station” por Andrew-John Hickman e “Concrete Barrier” por J-Toastie. As árvores da descida Hanafubuki são de Quaternius (CC0): “Twisted Tree” e “Tree” recoloridas em flor de cerejeira, “Willow” como cerejeira-chorona (com fios de flor pendentes desenhados para o jogo), “Maple Trees” como bordo japonês vermelho e “Pine” como cedro da serra. Kurotake Downhill usa os mapas de cor <a href="https://polyhaven.com/a/mossy_rock" target="_blank" rel="noopener">Mossy Rock</a> e <a href="https://polyhaven.com/a/forest_leaves_02" target="_blank" rel="noopener">Forest Leaves 02</a>, de Rob Tuytel para Poly Haven (CC0). A estrada, o relevo das serras, as pétalas, os prédios de Miami e o mar são gerados pelo jogo. Na Ghost Line, os vagões vêm de modelos do Sketchfab sob <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>: “Subway Car (R62A)” por Subin, “Railroad Car” por Alana G e “Graffiti Railway Tank” por Yaroslav Dubovikov (simplificados; o interior do metrô removido, o vagão de carga esticado e as marcas do tanque borradas). Os tijolos, a brita e a madeira dos dormentes do leito da ferrovia são texturas do <a href="https://ambientcg.com" target="_blank" rel="noopener">ambientCG</a> (CC0). O elevado, a estação e os prédios são desenhados pelo jogo. No céu, a Lua e o brilho da Via Láctea vêm das texturas do <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a> (INOVE, baseadas em dados da NASA), sob <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, adaptadas; estrelas, nuvens, névoa e relâmpagos são desenhados pelo jogo.</p><h3>SOM</h3><p>Motores, pneus, batidas, vento e sons de interface: gravações <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a> de criadores da Freesound, OpenGameArt e Kenney. Loop de pneu “Car tire squeal skid loop”, por audible-edge (Tom Haigh), edição de loop de qubodup, sob <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>. As 30 faixas originais da rádio eurobeat e a música dos menus (RISING DREAM AGAIN) são compostas e sintetizadas pelo próprio projeto, sem samples, sem letras e sem músicas de terceiros. Lista completa em <a href="./assets/CREDITS.txt" target="_blank" rel="noopener">CREDITS.txt</a>.</p><h3>TECNOLOGIA & TIPOGRAFIA</h3><p><a href="https://threejs.org" target="_blank" rel="noopener">Three.js</a> · MIT. <a href="https://rapier.rs" target="_blank" rel="noopener">Rapier</a> · Apache 2.0. Barlow, Barlow Condensed, Saira, Dela Gothic One, M PLUS 1p, Yuji Syuku, Shippori Mincho B1 e DSEG7 · SIL Open Font License. Logotipo, capacete do cartão da licença, telas, efeitos e interface são produzidos para este jogo.</p><h3>LOGOTIPOS</h3><p>Emblemas das fabricantes nas telas de montadora e de carro: arquivos do <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a> em domínio público, marcas registradas de seus titulares. Pagani, Miami Cab e Police usam letreiros do jogo. A pintura de corrida do 911 (branco, verde e vermelho) é original, sem logotipo de patrocinador; “Miami Cab” é uma frota fictícia. As viaturas têm pinturas genéricas, sem órgão policial real; Fairheaven, Negotiator, Phoenix, Thunderbolt, Urban e Saba são marcas fictícias do autor dos modelos.</p><p class="note">Projeto independente inspirado em corridas arcade. All trademarks and copyrights associated with the manufacturers, cars, models, trade names, brands and visual images depicted in this game are the property of their respective owners. Não há vínculo oficial com as fabricantes nem com outros jogos.</p>`;
    getElement('vehicle-credits-list').append(list);
    getElement('dialog-content').insertAdjacentHTML('beforeend',
      '<h3>MAKER SELECT</h3><p>Mapa-múndi preparado com dados de domínio público do <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth</a>. As marcas pertencem às respectivas fabricantes. As fontes das versões monocromáticas estão nos <a href="./assets/VEHICLE_CREDITS.txt">créditos dos veículos</a>.</p>');
    getElement('dialog-content').insertAdjacentHTML('beforeend',
      '<h3>C1 INNER · TÓQUIO</h3><p>Traçado e mapa urbano © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Os dados adaptados da <a href="./assets/maps/c1-alignment.json" download>rodovia</a> e da <a href="./assets/maps/c1-tokyo.json" download>cidade</a> estão disponíveis sob a ODbL 1.0. Os trajetos <a href="./assets/maps/wangan-alignments.json" download>Wangan, Yokohane e Hanshin</a> também usam dados do OpenStreetMap sob a ODbL 1.0. Sete edifícios do <a href="https://kenney.nl/assets/city-kit-commercial" target="_blank" rel="noopener">City Kit Commercial de Kenney</a> foram adaptados sob CC0.</p>');
  } catch { getElement('dialog-content').innerHTML = '<h2>CREDITS</h2><p>Car models use CC BY 4.0 and CC BY 3.0. Kenney and Quaternius scenery uses CC0, Poly Pizza uses CC BY 3.0, and Three.js uses MIT. See the full credits in <a href="./assets/VEHICLE_CREDITS.txt">VEHICLE_CREDITS.txt</a>.</p>'; }
}

getElement('pause-button').addEventListener('click', () => setPaused(true));
getElement('home-link').addEventListener('click', event => { event.preventDefault(); if (mode === 'garage') return; if (mode === 'paused' || mode === 'result') returnToGarage(); else setPaused(true); });
getElement('touch-up').addEventListener('click', () => requestShift(1));
getElement('touch-down').addEventListener('click', () => requestShift(-1));
getElement('close-dialog').addEventListener('click', () => infoDialog.close());
infoDialog.addEventListener('click', event => { if (event.target === infoDialog) { const bounds = infoDialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) infoDialog.close(); } });
getElement('reload-button').addEventListener('click', () => location.reload());
getElement('quality-button').addEventListener('click', () => setQuality(nextQuality(quality)));
getElement('sound-button').addEventListener('click', () => { audio.start().then(() => setSound(!soundPreferred)).catch(() => showNotification('AUDIO UNAVAILABLE', 'The browser blocked audio output.')); });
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
  if (event.code === 'KeyR' && !pauseMenu.busy && mode === 'paused') void startRace();
  if (event.code === 'KeyR' && mode === 'result') { if (continueScreen.open) continueScreen.handle('confirm'); else continueRace(); }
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
// R185: a notice slides up at the bottom with the controller drawn in lines, on connect and on disconnect.
window.addEventListener('gamepadconnected', event => padToast.show(true, event.gamepad.id, controls.padBindings, controls.racingWheel));
window.addEventListener('gamepaddisconnected', event => padToast.show(false, event.gamepad.id, controls.padBindings, controls.racingWheel));

/**
 * One display frame: the game's frame (animate) and, for the performance overlay (R344), how long its JS took. Scheduled
 * first: an exception in one frame must not freeze the game loop for good.
 */
function frame(timestamp: number): void {
  requestAnimationFrame(frame);
  const start = performance.now();
  try { animate(timestamp); } finally { perfOverlay.frame(timestamp, performance.now() - start); }
}

function animate(timestamp: number): void {
  const interval = timestamp - (lastTimestamp || timestamp);
  const dt = Math.min(interval / 1000, .055);
  lastTimestamp = timestamp;
  // The governor judges the frames of the race scenes only (not the menus, the loading screen or the pause), each
  // scene after a short hold: its first frames carry the set-up (the loading screen leaving, the VS screen).
  // R335: ULTRA has nothing to take away (every step is the full load), so the governor stays on step 0 there.
  const judged = quality !== 'ultra' && !raceLoading && (mode === 'race' || mode === 'countdown' || mode === 'arrival' || mode === 'versus');
  // (The start lights and the race are one scene: GO does not start a new hold.)
  const scene = judged ? (mode === 'countdown' ? 'race' : mode) : '';
  if (scene !== judgedScene) {
    if (scene) holdGovernor(governor);
    judgedScene = scene;
  }
  if (judged) {
    // Heavy moments (R293): a drift (smoke and fire build up for seconds) or the rival alongside in a duel.
    governor.heavy = mode === 'race' && (state.drifting || (!!session && Math.abs(session.rival.distance - state.distance) < 40));
    const change = stepGovernor(governor, interval);
    if (change) {
      applyLoad(loadSteps(quality)[change.to]);
      setSaved(loadKey(quality), String(change.to));
    }
  }
  frameCount++;
  updateInput(dt);
  if (mode === 'countdown' && raceLoading && !loading.active) {
    raceLoading = false;
    if (unannouncedTrack) { hud.nowPlaying(unannouncedTrack.title, unannouncedTrack.jp); unannouncedTrack = null; }
    if (session?.setup.rule === 'race') {
      beginRollingStart();
    } else if (session) startArrival();
    else if (taxiRush) {
      startTime = -PICKUP_SECONDS;
      audio.playBattle('phone');
    } else {
      // The loading screen just left: the start lights come on from red.
      startTime = 0;
      shownLight = -1;
      startLights.show(state.car);
      // The meter wakes up: both needles sweep to full scale and back (R200).
      hud.sweep();
    }
  }
  if (mode === 'versus') updateVersus(dt);
  if (mode === 'arrival') updateArrival(dt);
  if (mode === 'countdown' && !raceLoading && session?.setup.rule === 'race') {
    updateRollingStart(session, dt);
  } else if (mode === 'countdown' && !raceLoading && startTime < 0) {
    const before = PICKUP_SECONDS + startTime;
    startTime = Math.min(0, startTime + dt);
    const elapsed = PICKUP_SECONDS + startTime;
    if (before < CALL_AT && elapsed >= CALL_AT) audio.playTaxiCall();
    if (before < SMS_AT && elapsed >= SMS_AT) audio.playBattle('message');
    if (startTime === 0) { startLights.show(state.car); hud.sweep(); }
  } else if (mode === 'countdown' && !raceLoading) {
    // Start lights (R180): red, yellow, green. The accelerator already works: the engine revs freely at the line
    // (the tachometer, the engine sound, the launch meter, the body shake and the camera zoom follow the revs).
    // In a duel (R212) the rival revs next to the player and holds the revs it picked for the green.
    startTime += dt;
    const phase = lightPhase(startTime);
    revInPlace(state, debugPedal ?? input.throttle, dt);
    if (session) {
      if (phase < 3) updateStartBoost(session, dt);
      const pedal = rivalLaunchPedal(startTime, START_LIGHTS.yellow, rivalShare, session.rival.car.redline);
      revInPlace(session.rival, pedal, dt);
      rivalInput = { throttle: pedal, brake: 0, steer: 0, handbrake: false };
    }
    startLights.update(phase, state.rpm);
    if (phase !== shownLight) {
      shownLight = phase;
      if (phase > 0) audio.playEvent({ type: 'shift', message: phase === 3 ? 'VAI!' : String(3 - phase), value: phase === 3 ? 5 : 2 });
      if (phase === 1 || phase === 2) rumble.pulse('shift', 0.5);
    }
    if (phase === 3) {
      // The green: the revs right now decide the start (ProStreet launch), then the race is on.
      const grade = applyLaunch(state);
      startLights.result(grade);
      if (grade === 'perfect') { speedLines.pulse(0.45); rumble.pulse('perfect-shift', 1.2); }
      else if (grade === 'good') rumble.pulse('shift', 1);
      else if (grade === 'spin') rumble.pulse('landing', 0.9);
      if (session) {
        // The rival's own launch, from the revs it held; then the duel is on from the line.
        const rivalGrade = applyLaunch(session.rival);
        session.go();
        greenAt = performance.now();
        if (MOOD_LAUNCH[grade]) moodEvents.push({ type: 'launch', car: 0, grade: MOOD_LAUNCH[grade] });
        if (MOOD_LAUNCH[rivalGrade]) moodEvents.push({ type: 'launch', car: 1, grade: MOOD_LAUNCH[rivalGrade] });
        // The GO! has the screen first (R227): the calls wait until it has gone.
        battleCaller.hold(START_LIGHTS.goTime);
        if (rivalGrade === 'perfect') { battleCaller.push('rival-launch-perfect'); talkEvents.push({ type: 'rival-launch' }); }
        else if (rivalGrade === 'bog' || rivalGrade === 'spin') battleCaller.push('rival-launch-bad');
        // The lead changes a few times off the line: its callout waits, so the launch calls read.
        leadCalloutAt = performance.now();
        captureRivalPose();
      }
      mode = 'race';accumulator = 0;capturePreviousPose();interpolationAlpha = 0;
    }
  }
  if (mode === 'race') {
    // Impact time: after a hard rail hit the whole race runs slower for a moment (simulation and effects); a crash
    // shot (R199) runs much slower for its whole length, the wheel held straight while the camera is off the car.
    if (crashCooldown > 0) crashCooldown = Math.max(0, crashCooldown - dt);
    if (crashLeft > 0) {
      crashLeft = Math.max(0, crashLeft - dt);
      if (crashLeft === 0) endCrash();
      else renderer.setCrash({ seed: crashSeed, other: crashOther, side: crashSide, rival: false, progress: 1 - crashLeft / CRASH_CAM.seconds });
    }
    const slow = crashLeft > 0 ? CRASH_CAM.timeScale : performance.now() < impactSlowUntil ? IMPACT_SLOW.scale : 1;
    const own = debugDrive ?? input;
    const driving = crashLeft > 0 ? { ...own, steer: 0 } : own;
    accumulator = Math.min(accumulator + dt * slow, .1);
    const running = () => (session ? !battleFinished : state.status === 'running');
    while (accumulator >= FIXED_STEP && running()) {
      capturePreviousPose();
      if (session) {
        // The duel: the rival's driving, the rubber band, both cars in one physics world, the rules and the phases.
        captureRivalPose();
        const result = session.step(driving, FIXED_STEP);
        if (storyRun?.started && session.phase.phase === 'duel' && !session.battle?.outcome && crashLeft === 0) {
          storyRun.metres += Math.max(0, state.speed) * FIXED_STEP / 3.6;
        }
        rivalInput = result.rivalInput;
        processEvents(result.player);
        processSkillEvents(stepSkills(skillChain, state, traffic, result.player, FIXED_STEP));
        if (result.rival.length) {
          if (result.rival.some(event => event.type === 'respawn')) captureRivalPose();
          renderer.handleRivalEvents(result.rival);
          // The rival's crashes nearby are heard (contacts already sound through the player's own event).
          if (Math.abs(session.rival.distance - state.distance) < 60) for (const event of result.rival) if (event.type === 'collision' && event.kind !== 'car') audio.playEvent(event);
        }
        processBattleStep(result);
      } else {
        const heartBefore = taxiRush && taxiFrame(state);
        const stepEvents = simulation.step(state, traffic, driving, FIXED_STEP);
        if (heartBefore) {
          const road = CIRCUIT.heartRoad;
          const upcoming = road?.upcoming();
          if (upcoming && state.distance >= upcoming.chooseAt - 280 && heartForkNotice !== upcoming.stage) {
            heartForkNotice = upcoming.stage;
            audio.playUi('change');
          }
          const choice = road && commitHeartFork(road, state);
          if (choice) {
            capturePreviousPose();
            heartChosenAt = state.elapsed;
            audio.playUi('confirm');
          }
          taxiRush?.step(heartBefore, state, FIXED_STEP, stepEvents, playTaxiEvent);
        }
        processEvents(stepEvents);
        processSkillEvents(stepSkills(skillChain, state, traffic, stepEvents, FIXED_STEP));
      }
      accumulator -= FIXED_STEP;
    }
    // Guard rail grind: a word on the rail side when a scrape starts.
    if (state.scraping && !wasScraping) sfx.trigger('scrape', state.scrapeSide ?? (Math.sign(state.lateral) || 1));
    wasScraping = state.scraping;
    // Render between the last two fixed steps so motion is continuous at any display refresh rate.
    interpolationAlpha = running() ? accumulator / FIXED_STEP : 1;
  }
  if (debugDraft !== null) state.draft = debugDraft;
  const view = mode === 'race' || mode === 'paused' ? getRenderState(interpolationAlpha) : getRenderState(1);
  const pickup = !!taxiRush && startTime < 0 && !raceLoading && (mode === 'countdown' || mode === 'paused');
  if (pickup) {
    const remaining = Math.max(0, 1 - (PICKUP_SECONDS + startTime) / 4.1);
    view.distance = state.distance - 35 * remaining * remaining;
    view.speed = 2 * 35 / 4.1 * 3.6 * remaining;
    view.lateral = state.lateral + 1.4 * remaining;
    view.rpm = LAUNCH.idle + 1550 * remaining;
  }
  const effectsDt = mode !== 'race' ? dt : crashLeft > 0 ? dt * CRASH_CAM.timeScale : performance.now() < impactSlowUntil ? dt * IMPACT_SLOW.scale : dt;
  // The rival as drawn and heard: its arrival pose in the arrival scene (R212), else its own state.
  // In the VS screen's roll-in (R220), both cars as they come up to the line.
  const arriving = mode === 'arrival' && arrivalState ? arrivalState : mode === 'versus' && versusRival ? versusRival : null;
  const rolling = mode === 'versus' && versusPlayer ? versusPlayer : null;
  const rivalPedals = mode === 'arrival' && arrivalState ? arrivalInput : rivalInput;
  const rivalView: RivalView | null = session && !session.pack?.rivals[0].retired ? {
    state: arriving ?? getRivalRenderState(mode === 'race' || mode === 'paused' ? interpolationAlpha : 1),
    brake: rivalPedals.brake, throttle: session.pack?.rivals[0].input.throttle ?? rivalPedals.throttle,
  } : null;
  // The speed lines are drawn inside the game's frame (R293): their triangles are built before it.
  speedLines.render(mode === 'paused' ? 0 : dt, { speedKmh: view.speed, drifting: state.drifting, twoWheel: leanAmount(state.twoWheel), draft: state.draft, tunnel: tunnelRushAt(state.distance), active: mode === 'race' && crashLeft === 0 });
  // The cabinet screens cover the viewport with stills or recorded footage.
  const covered = loading.active || (titleCover && mode === 'garage' && !!menu?.coversScene());
  sceneCovered = covered;
  if (!covered) renderer.render(rolling ?? view, traffic, mode, mode === 'paused' || mode === 'result' ? 0 : effectsDt, timestamp / 1000, cameraMode, interpolationAlpha, {
    rearView: controls.rearView,
    outrun: gameType === 'sp',
    rival: rivalView, arrival: mode === 'arrival' && arrivalState ? { shot: arrivalShot } : null,
    packRivals: getExtraRivalViews(mode === 'race' || mode === 'paused' ? interpolationAlpha : 1),
    packShot: !raceLoading && session?.pack && (mode === 'countdown' || (mode === 'paused' && pausedMode === 'countdown')) && startTime < rollingTalkEnd
      ? { variant: packIntroIndex % 3, progress: startTime / rollingTalkEnd } : undefined,
    rollingShot: !raceLoading && !session?.pack && session?.setup.rule === 'race' && (mode === 'countdown' || (mode === 'paused' && pausedMode === 'countdown')) && startTime < rollingTalkEnd
      ? { ...rollingFraming, time: startTime, passIn: rollingTalkEnd - ROLLING_START.pass - startTime } : undefined,
    pickupLine: pickup ? state.distance : undefined, taxiCones: taxiRush?.cones,
    wildlifeCue: audio.playWildlifeSplash,
    line: mode === 'versus' ? state.distance : undefined, playerBrake: mode === 'versus' ? versusBrake : undefined,
  });
  if (mode === 'garage' && !raceLoading && !covered) renderer.warmGarage();
  if (session && rivalMood && (mode === 'countdown' || mode === 'race' || mode === 'result')) {
    // The rival's face (R213): its mood from the duel, the reactions to this frame's events.
    const battle = session.battle;
    const rival = session.rival;
    const phase = session.phase.phase;
    moodView = stepMood(rivalMood, {
      phase: phase === 'grid' ? 'grid' : phase === 'duel' ? 'duel' : 'result',
      rule: session.setup.rule, gap: rival.distance - state.distance, speed: (state.speed + rival.speed) / 2,
      progress: battle ? Math.max(0, Math.min(1, 1 - battle.remain / battle.length)) : 0,
      sp: battle && session.setup.rule === 'sp' ? [spShare(battle, 0), spShare(battle, 1)] : null,
      rival: {
        drifting: rival.drifting, multiplier: rival.multiplier, twoWheel: rival.twoWheel.phase === 'active' || rival.twoWheel.phase === 'unstable', draft: rival.draft,
        mistake: !!session.driver.mistake, hazard: session.driver.hazard, showOff: session.driver.show.on,
      },
      player: { drifting: state.drifting, multiplier: state.multiplier, twoWheel: state.twoWheel.phase === 'active', draft: state.draft },
      // Door to door (R221): the two bodies overlapping along the road and side to side.
      rubbing: phase === 'duel' && Math.abs(rival.distance - state.distance) < 4.8 && Math.abs(rival.lateral - state.lateral) < 2.15,
    }, moodEvents, mode === 'result' ? dt : effectsDt);
    moodEvents.length = 0;
    // A show starts (R236): it may text about it (R240).
    const showing = phase === 'duel' && session.driver.show.on;
    if (showing && !rivalShowing) talkEvents.push({ type: 'show' });
    rivalShowing = showing;
    // Its anime sting for some faces (R226).
    if (moodView.stingId !== moodSting) {
      const first = moodSting < 0;
      moodSting = moodView.stingId;
      if (!first && moodView.sting) audio.playAnime(moodView.sting);
    }
  }
  if (session && rivalTalk && mode === 'race') {
    // The rival's words in the duel (R229–R231): the crash cut-in and the phone; held while the crash shot plays.
    const phase = session.phase.phase;
    const cues = stepTalk(rivalTalk, {
      phase: phase === 'duel' ? 'duel' : phase === 'result' ? 'result' : 'grid',
      gap: session.rival.distance - state.distance, tier: moodView?.tier ?? 'calm', hold: crashLeft > 0,
      left: session.battle?.remain, tauntsOnly: !!storyRun,
    }, storyRun ? talkEvents.filter(event => event.type === 'player-crash' && event.guardRail) : talkEvents, crashLeft > 0 ? 0 : dt);
    talkEvents.length = 0;
    for (const cue of cues) {
      if (cue.type === 'taunt') { battleHud.taunt(cue.line, talkFace(session.setup.rival.temper, 'crash'), cue.seconds); audio.playBattle('taunt'); }
      else battleHud.phone(cue.messages);
    }
    const battle = session.battle;
    if (storyEpisode && battle && phase === 'duel' && !battle.outcome && storyRadioIndex === 0 && crashLeft === 0) {
      const progress = (state.distance - battle.start) / battle.length;
      if (progress >= .68) {
        storyRadioIndex++;
        const line = storyEpisode.card ? `Ainda dá tempo de buscar o Card #${storyEpisode.card}. Olha a próxima saída.`
          : 'A chegada está logo depois deste trecho. Escolhe a sua linha.';
        const duration = typeSeconds(line) + 2.4;
        battleHud.taunt(line, 'talk', duration);
      }
    }
  }
  if (session && mode !== 'result') battleHud.talk(mode === 'race' && crashLeft === 0 ? dt : 0);
  if (session && mode !== 'result') {
    const approachLeft = session.setup.rule === 'race' && !session.battle ? pointToPointLength(state.courseStart) + state.courseStart - state.distance : undefined;
    const pack = session.pack;
    const markers = pack ? renderer.packMarkers() : [];
    battleHud.update({ battle: session.battle, phase: session.phase, gap: session.rival.distance - state.distance, approachLeft, marker: renderer.rivalMarker(),
      pack: pack ? { race: pack.race, rivals: pack.rivals.map(({ state: car }, i) => ({ distance: car.distance, gap: car.distance - state.distance, marker: markers[i] ?? null })) } : undefined }, dt);
    if (moodView) battleHud.mood(moodView);
  }
  sfx.update();
  draftMeter.update({ run: skillChain.draft, charge: state.draft ?? 0, active: mode === 'race' && crashLeft === 0, blur: quality !== 'low' }, mode === 'paused' ? 0 : dt);
  const heard = arriving ?? session?.rival ?? null;
  const gap = heard ? heard.distance - state.distance : 0;
  const rivalSound: RivalSound | null = heard ? {
    state: heard, throttle: rivalPedals.throttle, distance: gap, across: heard.lateral - state.lateral,
    closing: Math.sign(gap) * (state.speed - heard.speed) / 3.6,
  } : null;
  audio.update(rolling ?? (pickup ? view : state), mode === 'race' || mode === 'countdown' || mode === 'arrival' || mode === 'versus', dt, input, traffic.cars, rivalSound);
  audio.updateMenuMusic(mode === 'garage' && !raceLoading);
  rumble.update(dt, {
    active: mode === 'race', speedKmh: state.speed, drifting: state.drifting, slip: state.slip, scraping: state.scraping, offRoad: state.offRoad,
    twoWheel: leanAmount(state.twoWheel), twoWheelScrape: state.twoWheel.scrape * Math.min(1, state.speed / 200), twoWheelUnstable: state.twoWheel.side ? instability(state.twoWheel) : 0,
  });
  if (mode === 'garage') {
    menu?.update(dt);
    if (debugPanel && !debugPanel.hidden) updateDebug();
  }
  else {
    if (mode === 'result') { cover.update(dt); results.update(dt); continueScreen.update(dt); }
    hudAccumulator += dt;mapAccumulator += dt;
    updateHud(mode === 'paused' ? 0 : dt);
    if (hudAccumulator > .06) { updateDebug(); hudAccumulator = 0; }
    if (mapAccumulator > .16 && hudPreferences.get('map')) {
      hud.drawMap(state, session ? { distance: session.rival.distance, lateral: session.rival.lateral, color: rivalAccent(session.setup.rival) } : null);
      mapAccumulator = 0;
    }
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
  setSaved('rosso-volumes', JSON.stringify({ ...audio.volumes, v: VOLUMES_VERSION }));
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

/** STYLISH RANK NA TELA: in the pause and in the main menu options (off by default). */
/** MEDIDOR: the car's own meter or the racing meter for every car (R200), saved. */
let meterType: MeterType = getSaved('rosso-meter', 'car') === 'race' ? 'race' : 'car';
hud.setMeterType(meterType);
const meterSetting = { get: () => meterType, set: (value: MeterType) => { meterType = value; hud.setMeterType(value); setSaved('rosso-meter', value); } };
const styleRankSetting = {
  get: () => styleRankVisible,
  set: (value: boolean) => { styleRankVisible = value; hud.setStyleVisible(value); setSaved('rosso-hud-style-rank', value ? '1' : '0'); },
};
/**
 * R344: OPTIONS › DEVELOPER: the performance overlay (src/ui/perfOverlay.ts), off by default, saved with its corner.
 * Its full level reads the renderer (draw calls, triangles, GPU objects, drawing buffer) and the quality's governor;
 * on the title the 3D is not drawn (R342), and it says so.
 */
const perfOverlay = createPerfOverlay({
  readings: () => ({ ...renderer.perfReadings(), quality: QUALITY_LABEL[quality], step: governor.step, steps: loadSteps(quality).length, drawn: !sceneCovered }),
}, { level: Number(getSaved(PERF_KEYS.level, '0')), corner: Number(getSaved(PERF_KEYS.corner, '0')) });
const perfSetting = {
  level: { get: () => perfOverlay.level, set: (value: number) => { perfOverlay.setLevel(value); setSaved(PERF_KEYS.level, String(perfOverlay.level)); } },
  corner: { get: () => perfOverlay.corner, set: (value: number) => { perfOverlay.setCorner(value); setSaved(PERF_KEYS.corner, String(perfOverlay.corner)); } },
};
/** The drift camera, in the pause's and the main menu's CAMERA group (R301). */
const cinematicSetting = { get: () => cinematicEnabled, set: (value: boolean) => { cinematicEnabled = value; renderer.setCinematic(value); setSaved('rosso-cinematic', String(value)); } };
const battleBoostSetting = { get: () => battleBoost, set: (value: boolean) => { battleBoost = value; setSaved('rosso-battle-boost', String(value)); } };
/** R331: the race on the pause screen: circuit, course and game, and the data so far. */
function pauseInfo(): PauseInfo {
  const car = CARS.find(candidate => candidate.id === selectedCar) ?? CARS[0];
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}'${String(Math.floor(seconds % 60)).padStart(2, '0')}"${String(Math.floor((seconds % 1) * 100)).padStart(2, '0')}`;
  const km = (metres: number) => (metres / 1000).toFixed(1);
  const done = Math.max(0, Math.min(TOTAL_DISTANCE, state.distance) - state.courseStart);
  const length = Math.max(1, TOTAL_DISTANCE - state.courseStart);
  const rows: PauseInfo['rows'] = [
    { label: 'CAR', value: carTitle(car).toUpperCase() },
    { label: 'RACE TIME', value: clock(state.elapsed) },
    { label: 'COURSE', value: `${km(done)} / ${km(length)} KM` },
  ];
  if (session) {
    const gap = session.rival.distance - state.distance;
    rows.push({ label: 'RIVAL', value: rivalById(rivalChoice).nick });
    rows.push({ label: 'GAP', value: `${gap > 0 ? '−' : '+'}${Math.round(Math.abs(gap))} M` });
  } else {
    rows.push({ label: 'TIME LEFT', value: clock(Math.max(0, state.timeLeft)) });
    rows.push(taxiRush ? { label: 'AVG RATING', value: taxiRatingText(taxiRush.view(state.distance, state.elapsed).average) }
      : { label: 'POINTS', value: Math.round(state.score).toLocaleString('en-US') });
  }
  rows.push({ label: 'BEST DRIFT', value: Math.round(state.bestDrift).toLocaleString('en-US') });
  const game = session ? `${GAME_LABEL[gameType]} VS ${rivalById(rivalChoice).nick}` : GAME_LABEL[taxiRush ? 'heart' : 'challenge'];
  return { title: CIRCUIT.name.toUpperCase(), jp: CIRCUIT.jp, subtitle: `${lastCourse.name.toUpperCase()} · ${game}`, rows };
}
const studioPreview = location.pathname.startsWith('/preview/');
const savedLighting = getSaved('rosso-track-lighting', studioPreview ? 'circuit' : DEFAULT_TIME_OF_DAY);
let lightingChoice: LightingChoice = studioPreview && savedLighting === 'circuit' ? 'circuit' : parseTimeOfDay(savedLighting);
renderer.setLightingOverride(lightingChoice);
const lightingSetting = {
  get: (): TimeOfDay => lightingChoice === 'circuit' ? content.environment[CIRCUIT.id]?.time ?? CIRCUIT.defaultTime : lightingChoice,
  set(value: TimeOfDay) {
    lightingChoice = value;
    renderer.setLightingOverride(value);
    setSaved('rosso-track-lighting', value);
  },
};
let raceWeather = parseRaceWeather(getSaved('rosso-race-weather', '') || null, getSaved('rosso-road-surface', 'dry'));
renderer.setWeather(raceWeather);
const weatherSetting = {
  get: () => raceWeather,
  set(value: RaceWeather) {
    raceWeather = value;
    renderer.setWeather(value);
    setSaved('rosso-race-weather', value);
  },
};
pauseMenu = createPauseMenu(getElement('pause-overlay'), {
  confirmKey: confirmGlyph,
  backKey: () => pedalGlyph('brake'),
  hud: {
    get: hudPreferences.get,
    set(part, visible) {
      hudPreferences.set(part, visible);
      const driftBox = hudPreferences.get('drift');
      hud.setDriftBox(driftBox);
      if (!driftBox) { driftCaller.reset(); driftCallView.clear(); }
    },
  },
  lighting: lightingSetting,
  resume: () => setPaused(false),
  info: pauseInfo,
  restart: () => void startRace(),
  garage: returnToGarage,
  camera: { labels: CAMERA_PRESETS.map(preset => preset.label), get: () => cameraMode, set: setCameraMode },
  cinematic: cinematicSetting,
  battleBoost: battleBoostSetting,
  debugBoost: {
    get: () => session ? session.boost === 'battle' : battleBoost,
    set: value => {
      battleBoostSetting.set(value);
      session?.setBoostPolicy(value ? 'battle' : 'off');
    },
  },
  handicap: {
    tuning: handicap,
    set: (field, value) => {
      setHandicapSlider(handicap, field, value);
      setSaved('rosso-handicap', JSON.stringify(handicap));
    },
    reset: () => {
      Object.assign(handicap, DEFAULT_HANDICAP);
      setSaved('rosso-handicap', JSON.stringify(handicap));
    },
  },
  cameraRoll: { labels: [...CORNER_ROLL.labels], get: () => cameraRollLevel, set: setCameraRoll },
  rumble: { labels: [...RUMBLE.labels], get: () => rumbleLevel, set: setRumbleLevel },
  styleRank: styleRankSetting,
  meter: meterSetting,
  sound: { get: () => soundPreferred, set: value => { audio.start().then(() => setSound(value)).catch(() => setSound(false)); setSound(value); } },
  music: { get: () => audio.musicEnabled, set: setMusic },
  volumes: { get: () => audio.volumes, set: setVolumes },
  quality: { get: () => quality, set: setQuality },
  weather: weatherSetting,
  fullscreen: { get: () => !!document.fullscreenElement, toggle: toggleFullscreen },
  perf: perfSetting,
  controls,
  saveBindings,
  savePadBindings,
  playUi: cue => audio.playUi(cue),
});
document.addEventListener('fullscreenchange', () => { pauseMenu.refresh(); menu?.refresh(); });

/**
 * Another race from the result screen (CONTINUE or R): it spends a credit; with the coin box empty, the first press
 * drops a coin in (one credit since R352) and the next one starts.
 */
function continueRace(): void {
  if (storyRun) { returnToGarage('story'); return; }
  if (credits.spend()) { void startRace(lastCourse, true); return; }
  credits.insert();
  audio.playUi('credit');
}

const results = createResultScreen(getElement('result-overlay'), {
  retry: continueRace,
  courseSelect: () => returnToGarage('course'),
  // With no credit left the machine goes back to its attract (title) screen.
  menu: () => returnToGarage(credits.count ? 'mode' : 'title'),
  playUi: cue => audio.playUi(cue),
});

const battleResult = createBattleResult(getElement('battle-result'), {
  // REVANCHE: the same rival and setup (a credit, like CONTINUE); OUTRO RIVAL: back to the RIVAL SELECT.
  rematch: continueRace,
  otherRival: () => returnToGarage(storyEpisode ? 'story' : 'rival'),
  menu: () => returnToGarage(storyRun ? 'story' : credits.count ? 'mode' : 'title'),
  playUi: cue => audio.playUi(cue),
  talkBlip: () => audio.playBattle('talk'),
});

// R337: the arcade CONTINUE? after a lost duel or a TIME UP (9 → 0, then GAME OVER and MODE SELECT).
const continueScreen = createContinueScreen(getElement('continue-screen'), {
  credits: () => credits.count,
  continueRace,
  insertCoin: () => { credits.insert(); audio.playUi('credit'); },
  gameOver: () => returnToGarage('mode'),
  count: count => audio.continueCount(count),
  sound: cue => audio.playContinue(cue),
  confirmKey: confirmGlyph,
  backKey: () => pedalGlyph('brake'),
});

/**
 * R346: the coin key (1, top row or numpad) anywhere: title, menus, race, pause, result, CONTINUE?, GAME OVER. It
 * types on the license and is the remap's while CONTROLS or the pause waits for a key. Listening in the capture
 * phase (after the audio unlock), the slot takes the key from every other listener.
 */
const garageRoot = getElement('garage');
const coinSlot = createCoinSlot({
  credits,
  accepts: () => !controls.capturing && !(mode === 'garage' && menu?.screen === 'license' && !garageRoot.classList.contains('hidden')),
  sound: cue => { audio.start().then(() => audio.playUi(cue)).catch(() => {}); },
  counterShown: () => (mode === 'garage' && !garageRoot.classList.contains('hidden')) || results.open || continueScreen.open,
});
window.addEventListener('keydown', event => { coinSlot.handleKey(event); }, true);
credits.onChange(() => continueScreen.refreshCredits());

menu = createArcadeMenu(garageRoot, {
  lighting: lightingSetting,
  weather: weatherSetting,
  getCar: () => selectedCar,
  setCar: id => void setCar(id),
  getTransmission: () => transmission,
  setTransmission,
  styleRank: styleRankSetting,
  meter: meterSetting,
  camera: { labels: CAMERA_PRESETS.map(preset => preset.label), get: () => cameraMode, set: setCameraMode },
  cinematic: cinematicSetting,
  battleBoost: battleBoostSetting,
  cameraRoll: { labels: [...CORNER_ROLL.labels], get: () => cameraRollLevel, set: setCameraRoll },
  rumble: { labels: [...RUMBLE.labels], get: () => rumbleLevel, set: setRumbleLevel },
  // R336: a gear mapped on CONTROLS to a button outside the usual five (a trigger, A, BACK…) shows as itself.
  padGear: {
    get labels() { return gearChoices().map(padButtonPair); },
    get: action => Math.max(0, gearChoices().indexOf(controls.padBindings[action][0] ?? -1)),
    set: (action, index) => {
      const choices = gearChoices();
      const button = choices[((index % choices.length) + choices.length) % choices.length];
      controls.setPadBindings(assignPadButton(controls.padBindings, action, button));
      savePadBindings(controls.padBindings);
    },
  },
  controlSetup: {
    bindings: () => controls.bindings,
    padBindings: () => controls.padBindings,
    device: () => inputDevice,
    connectedPad: () => controls.connectedPad(),
    captureKey: () => controls.captureKey(),
    capturePad: () => controls.capturePad(),
    cancelCapture: () => controls.cancelCapture(),
    save: (bindings, padBindings, device) => {
      controls.setBindings(bindings);
      saveBindings(controls.bindings);
      controls.setPadBindings(padBindings);
      savePadBindings(controls.padBindings);
      inputDevice = device;
      saveInputDevice(device);
      controls.preferDevice(device);
    },
    showTechniques,
    calibrateWheel: () => { controls.reset(); showWheelSetup(infoDialog, profile => controls.setRacingWheel(profile)); },
  },
  quality: { get: () => quality, set: setQuality },
  sound: { get: () => soundPreferred, set: value => { audio.start().then(() => setSound(value)).catch(() => setSound(false)); setSound(value); } },
  music: { get: () => audio.musicEnabled, set: setMusic },
  volumes: { get: () => audio.volumes, set: setVolumes },
  fullscreen: { get: () => !!document.fullscreenElement, toggle: () => void toggleFullscreen() },
  perf: perfSetting,
  bestScore: () => bestScore,
  personality: id => PERSONALITIES[id] ?? PERSONALITIES.f40,
  getCourse: () => lastCourse.id,
  getCircuit: () => CIRCUIT.id,
  setCircuit,
  getPaint,
  setPaint,
  start: id => { credits.spend(); void startRace(circuitCourse(id), true); },
  showCredits: () => void showCredits(),
  setView: view => renderer.setGarageView(view, selectedCar),
  carLoading: () => renderer.carLoading(),
  // The coin is usually the very first key press: wait for the audio device to open before it drops.
  playUi: cue => {
    if (cue === 'coin' || cue === 'credit') { audio.start().then(() => audio.playUi(cue)).catch(() => {}); return; }
    audio.playUi(cue);
    // R168: in the main menus, a light, short engine blip when the selection moves and when something is chosen.
    if (cue === 'cursor' || cue === 'change') audio.playUi('rev-move');
    else if (cue === 'confirm') audio.playUi('rev');
  },
  playRev: id => audio.playRev(id),
  thumbnail: (id, paint) => paint === undefined
    ? `assets/ui/vehicles/${encodeURIComponent(content.cars[id]?.base ?? id)}.webp`
    : renderer.thumbnail(id, paint),
  padStyle: () => controls.padStyle,
  confirmKey: confirmGlyph,
  backKey: () => pedalGlyph('brake'),
  gameType: {
    get: () => gameType,
    set: value => {
      gameType = value;
      battleDistance = defaultBattleDistance(value);
      setSaved('rosso-game-type', value);
      if (value === 'heart' && carForMode(selectedCar, true).id !== selectedCar) {
        void setCar(carForMode(getSaved('rosso-taxi-car', 'miami-cab'), true).id);
      }
      if (circuitForMode(CIRCUIT.id, circuitGroup(value)) !== CIRCUIT) setCircuit(savedCircuit(circuitGroup(value)));
    },
  },
  story: {
    open: () => storyStore.interrupt(),
    read: storyStore.read,
    create: storyStore.create,
    recover: storyStore.recover,
    update: storyStore.update,
    launch: launchStory,
    issues: storyIssues,
  },
  battleAvailable: () => physicsReady && simulation.model !== 'legacy',
  rival: { get: () => rivalChoice, set: id => { rivalChoice = rivalById(id).id; setSaved('rosso-rival', rivalChoice); } },
  battleDistance: {
    get: () => battleDistance,
    set: value => {
      battleDistance = isPointRaceGame(gameType) ? 'full' : value;
      if (gameType === 'sp') { outrunDistance = value; setSaved('rosso-battle-distance', value); }
    },
  },
  rivalWins: () => rivalWins,
  // The cabinet's wheel and pedals on the ARCADE MODE screen follow the live driving input (R303, R304).
  steer: () => input.steer,
  throttle: () => input.throttle,
  brake: () => input.brake,
});

setTransmission(transmission);
// The circuit supplies the base time when the player selects its default lighting.
renderer.setTimeOfDay(CIRCUIT.defaultTime);
setQuality(quality);
setSound(soundPreferred);
// Music on by default (the eurobeat radio); the choice in the options is remembered.
audio.setMusicEnabled(getSaved('rosso-music', 'true') === 'true');
// A song that starts under the NOW LOADING screen is announced when the screen leaves (R289), so its name is seen.
audio.onMusicTrack(track => {
  if (mode !== 'race' && mode !== 'countdown') return;
  if (raceLoading) unannouncedTrack = track;
  else hud.nowPlaying(track.title, track.jp);
});
renderer.setCinematic(cinematicEnabled);
renderer.setCornerRoll(cameraRollLevel);
audio.setCameraMode(CAMERA_PRESETS[cameraMode].id);
menu.open('title');
menu.setLoading(loadProgress, false);
// R177: warm the HTTP cache for the title's coin drop, so the very first key press can play the recording.
for (const url of ['assets/audio/audio-index.json', 'assets/audio/ui/coin-drop.mp3']) void fetch(url).catch(() => {});
const physicsLoad = createSimulation(requestedModel(location.search)).then(created => { simulation = created; }).catch(error => {
  console.error('Physics unavailable, using the legacy model', error);
  simulation = createLegacySimulation();
}).finally(() => { physicsReady = true; });
physicsLoad.then(() => {
  assetReady = true;
  menu?.setLoading(100, true);
}).catch(error => {
  loadingFailed = true;
  console.error('Asset load failed', error);
  menu?.setLoading(loadProgress, false, true);
  showError('A 3D model failed to load. Check your connection and reload the page.');
});
requestAnimationFrame(frame);

// Read-only diagnostics, also useful when investigating browser compatibility.
Object.defineProperty(window, '__rossoCoast', { value: {
  audio: () => audio.debug(),
  getState: () => ({ mode, mobileWarning: mobileWarning.visible, loading: raceLoading, loadingMode: loading.mode, loadingProgress: loading.progress, startTime, startLight: shownLight, launch: state.launchGrade, launchBoost: state.launchBoost, launchSpin: state.launchSpin, model: simulation.model, phase: state.driftPhase, collisions: state.collisions, car: state.car.id, speed: state.speed, distance: state.distance, gear: state.gear, rpm: state.rpm, drift: state.drifting, driftTime: state.driftTime, driftKind: state.driftEntryKind, lateral: state.lateral, slip: state.slip, steering: state.steering, cameraMode, score: state.score, draft: state.draft ?? 0, twoWheel: state.twoWheel.phase, assetsReady: assetReady, frames: frameCount, renderer: renderer.getStats(),
    // R293: the frame-rate governor (step of loadSteps(quality), on/off, how many changes so far).
    load: { step: governor.step, enabled: governor.enabled, changes: governor.changes, quality },
    // R295: the traffic pool (only with ?debug: counters, zones, timings and the world's bodies; null when off).
    trafficPool: DEBUG ? simulation.trafficPool(traffic.cars.length, !!session) : undefined,
    gameType, heart: taxiRush?.view(state.distance, state.elapsed) ?? null,
    taxiCones: taxiRush?.cones.map(({ distance, lateral, height, tilt }) => ({ distance, lateral, height, tilt })),
    heartRoute: CIRCUIT.heartRoad?.forks.map(fork => ({ ...fork, choice: CIRCUIT.heartRoad?.choice(fork) ?? null })) ?? null,
    heartArea: CIRCUIT.heartRoad?.area(state.stageIndex) ?? null,
    wildlife: renderer.wildlifeStats(),
    battle: session ? { phase: session.phase.phase, rule: session.setup.rule, rival: session.setup.rival.id, gap: session.rival.distance - state.distance, sp: session.battle ? [...session.battle.sp] : null, outcome: session.battle?.outcome ?? null, draft: state.draft } : null }),
}, writable: false });

// `?debug`: end the current race on demand (result screen checks without driving the whole coast).
if (DEBUG) Object.defineProperty(window, '__rossoDebug', { value: {
  /**
   * R293: the frame-rate governor. `step` forces a step of LOAD_STEPS (null keeps it); `enabled` false freezes the
   * load (the benchmark's raw cost), true lets it adapt again. Returns its state.
   */
  load(step: number | null = null, enabled?: boolean, custom?: Partial<RenderLoad>) {
    if (enabled !== undefined) governor.enabled = enabled;
    if (step !== null) {
      governor.step = clampStep(step);
      governor.since = 0;
      governor.frames.length = 0;
      applyLoad(loadSteps(quality)[governor.step]);
    }
    // A load of its own on top of the step (tuning the steps): frozen until load() is called again.
    if (custom) { governor.enabled = false; applyLoad({ ...loadSteps(quality)[governor.step], ...custom }); }
    return { step: governor.step, enabled: governor.enabled, changes: governor.changes, load: renderer.getStats().buffer.load, blockedUntil: [...governor.blockedUntil], time: governor.time };
  },
  /**
   * R293: start a TIME ATTACK race on this circuit and course now, from wherever the game is (the benchmark goes round
   * every circuit without the menus); resolves once it is loading.
   */
  studioSetup(seed: number, gear: Transmission, camera: number, quality: Quality) {
    previewSeed = seed >>> 0;
    setTransmission(gear); setCameraMode(camera); setQuality(quality);
  },
  async race(options: { circuit?: string; course?: string; car?: string; game?: GameType | 'taxi' } = {}) {
    if (!leaveStoryRace()) return;
    gameType = options.game === 'taxi' ? 'heart' : options.game ?? 'challenge';
    battleDistance = defaultBattleDistance(gameType);
    if (options.car || gameType === 'heart') await setCar(carForMode(options.car ?? getSaved('rosso-taxi-car', 'miami-cab'), gameType === 'heart').id);
    if (mode !== 'garage') returnToGarage();
    menu?.hide();
    setCircuit(options.circuit ?? savedCircuit(circuitGroup(gameType)));
    return startRace(circuitCourse((options.course ?? lastCourse.id) as typeof lastCourse.id));
  },
  /** The controller notice as a connect / disconnect would show it (R185). */
  padToast(connected = true, id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)') { padToast.show(connected, id, controls.padBindings); },
  /** Tests only: leave the loading screen once loaded (players cannot skip it, R196). */
  skipLoading() { return loading.forceLeave(); },
  /** Start solo road inspections as soon as the race has finished loading. */
  auditStart() {
    if (mode === 'countdown' && !raceLoading && !session) startTime = START_LIGHTS.green;
  },
  seedTaxiWildlife(seed: number) {
    let value = seed >>> 0;
    renderer.resetTaxiWildlife(() => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 0x100000000;
    });
    return renderer.wildlifeStats();
  },
  /** R202: show a drift call now (screenshots), the louder kind with `strong`; R353: a king's line with `'king'`. */
  driftCall(strong: boolean | 'king' = false, side = 1, index?: number) {
    const king = strong === 'king';
    const pool = king ? DRIFT_CALL_WORDS.king : strong ? DRIFT_CALL_WORDS.strong : DRIFT_CALL_WORDS.normal;
    const word = pool[index ?? Math.floor(Math.random() * pool.length)];
    driftCallView.show({ ...word, strong: !!strong, ...(king ? { king: true, tone: 'king' as const } : {}) }, side);
    return word.text;
  },
  /** R353: the drift call pools (the drift-calls scenario walks every line). */
  driftCallWords() { return DRIFT_CALL_WORDS; },
  /**
   * OUTRUN (R204–R211): start a duel now (from the menus, the pause or a result), as the menus would set it up;
   * resolves once loaded (the loading screen, the rival's arrival and the VS screen still run: skipLoading(),
   * battleSkipArrival(), battleSkipVersus()).
   */
  async battle(options: { rival?: string; rule?: 'sp' | 'race' | 'race4'; distance?: BattleDistance; car?: string; course?: string } = {}) {
    if (!leaveStoryRace()) return;
    gameType = options.rule ?? 'sp';
    if (options.car) await setCar(options.car);
    if (options.rival) rivalChoice = rivalById(options.rival).id;
    battleDistance = isPointRaceGame(gameType) ? 'full' : options.distance ?? defaultBattleDistance(gameType);
    if (circuitForMode(CIRCUIT.id, circuitGroup(gameType)) !== CIRCUIT) {
      if (mode !== 'garage') returnToGarage();
      setCircuit(savedCircuit(circuitGroup(gameType)));
    }
    if (mode === 'race' || mode === 'countdown') setPaused(true);
    if (mode === 'garage') menu?.hide();
    return startRace(options.course ? circuitCourse(options.course) : lastCourse);
  },
  /** Leave the VS screen now for the start lights (players can skip it after 1.5 s). */
  battleSkipVersus() { if (mode === 'versus') beginStartLights(); },
  /** Skip the rival's arrival (R212) to the VS screen (R214). */
  battleSkipArrival() { if (mode === 'arrival') endArrival(); },
  /** Fix the revs (share of its redline) the rival holds for the green (null: by its level, at random). */
  battleRivalLaunch(share: number | null) { debugRivalShare = share; },
  /** CONTINUE? (R337): phase, number, time, credits and the call on screen. */
  continueState() { return continueScreen.debug(); },
  /** The duel's state: phase, SP, gap, the rival's driving, the rubber band. */
  battleState() {
    if (!session) return null;
    const rival = session.rival;
    return {
      phase: session.phase.phase, gap: rival.distance - state.distance,
      arrival: mode === 'arrival' ? { time: arrivalTime, shot: arrivalShot, distance: arrivalState?.distance ?? null, lateral: arrivalState?.lateral ?? null, speed: arrivalState?.speed ?? null } : null,
      grid: { player: state.lateral, rival: rival.lateral, line: state.distance - rival.distance }, rivalShare, rivalLaunch: rival.launchGrade, rivalRpm: rival.rpm,
      battle: session.battle && { rule: session.battle.rule, sp: [...session.battle.sp], spMax: [...session.battle.spMax], remain: session.battle.remain, leader: session.battle.leader, outcome: session.battle.outcome, hits: [...session.battle.hits], contacts: session.battle.contacts },
      rival: { car: rival.car.id, top: rival.car.maxSpeed, distance: rival.distance, lateral: rival.lateral, speed: rival.speed, gear: rival.gear, drifting: rival.drifting, slip: rival.slip, yawOffset: rival.yawOffset, multiplier: rival.multiplier, twoWheel: rival.twoWheel.phase, draft: rival.draft, perf: { ...rival.perf } },
      player: { draft: state.draft, perf: { ...state.perf }, speed: state.speed, top: state.car.maxSpeed },
      band: { policy: session.boost, ...session.band, impactBoost: session.impactBoost, railScrapeBoost: session.railScrapeBoost, twoWheelBoost: session.twoWheelBoost }, input: { ...rivalInput },
      // R236/R237: the show-off (its lead to start, its act, what plays now) and the driver's counts.
      ai: { show: { ...session.driver.show }, showLead: session.driver.showLead, showAct: session.driver.showAct, debug: { ...session.driver.debug }, stats: { ...session.driver.stats }, hazard: session.driver.hazard },
      mood: moodView && rivalMood ? { ...moodView, time: rivalMood.time, anger: rivalMood.anger } : null,
      talk: rivalTalk ? {
        intro: arrivalLines, arrivalEnd: session.setup.rule === 'race' ? rollingTalkEnd : arrivalEnd, card: rivalCard.line, time: rivalTalk.time, crashes: rivalTalk.crashes, phones: rivalTalk.phones,
        nextChat: rivalTalk.nextChat, phoneEnd: rivalTalk.phoneEnd, last: rivalTalk.last, showing: battleHud.talking, result: battleResult.line,
      } : null,
      versus: mode === 'versus' ? { time: versus.time, line: state.distance, player: versusPlayer?.distance ?? null, rival: versusRival?.distance ?? null, playerSpeed: versusPlayer?.speed ?? 0, rivalSpeed: versusRival?.speed ?? 0 } : null,
    };
  },
  /** R221/R224/R226: feed the rival's face an event now (a contact, a crash, a pass…). */
  battleMood(event: MoodEvent) { moodEvents.push(event); },
  /** R228–R231: make the rival talk now: 'crash' (the cut-in), a phone kind, or feed its talk engine an event. */
  rivalTalk(kind: 'crash' | PhoneKind | TalkEvent) {
    if (!session || !rivalTalk) return null;
    if (typeof kind === 'object') { talkEvents.push(kind); return kind; }
    if (kind === 'crash') {
      const line = sayLine(rivalTalk, 'crash');
      battleHud.taunt(line, talkFace(session.setup.rival.temper, 'crash'), typeSeconds(line) + 2.3);
      audio.playBattle('taunt');
      return line;
    }
    const messages = sayMessage(rivalTalk, kind);
    battleHud.phone(messages);
    return messages;
  },
  /** R240–R243: show these bubbles on the duel phone now, or as the intro messages over the license card. */
  rivalPhone(messages: string[]) {
    battleHud.phone(messages);
    // The talk engine waits for these bubbles as for its own.
    if (rivalTalk) rivalTalk.phoneEnd = rivalTalk.time + phoneTimeline(messages).seconds;
    return messages;
  },
  rivalIntro(lines: string[]) {
    if (mode !== 'arrival') return null;
    arrivalLines = lines;
    arrivalEnd = Math.max(arrivalEnd, arrivalTime + introSeconds(lines) + 0.5);
    rivalCard.say(rivalSpeaker(), lines);
    return arrivalEnd;
  },
  /** Put the rival `gap` metres ahead of the player (negative: behind), at the player's speed. */
  setGap(gap: number) { if (session) { session.setGap(gap); captureRivalPose(); } },
  packState() {
    const pack = session?.pack;
    return pack ? {
      variant: packIntroIndex % 3, opening: mode === 'countdown' && !raceLoading && startTime < rollingTalkEnd,
      rivals: pack.rivals.map(({ profile, state: car, retired }) => ({ id: profile.id, distance: car.distance, speed: car.speed, retired })),
      race: pack.race, outcome: session?.battle?.outcome, contacts: session?.battle?.contacts,
    } : null;
  },
  packPlaceRival(slot: number, distance: number, speed = 0, lateral?: number) {
    const entry = session?.pack?.rivals[slot];
    if (!entry || entry.retired || mode !== 'race') return;
    entry.state.distance = distance;
    entry.state.speed = speed;
    entry.state.yawOffset = 0;
    if (lateral !== undefined) entry.state.lateral = lateral;
    simulation.duel()?.place(slot + 1, entry.state);
    captureRivalPose();
  },
  /**
   * R342: drive the cars from a script (the title video): the player's inputs replace the keyboard and pad, the rival's
   * its AI (a duel only); null gives each back. The rules, the drift director and the physics run as in play.
   */
  drive(player?: GameInput | null, rival?: GameInput | null) {
    if (player !== undefined) debugDrive = player;
    if (rival !== undefined) session?.driveRival(rival);
  },
  /** R342: skip the 3D scene under the title's print and video (true, as in play) or draw it anyway (the A/B); now. */
  /** R344: the performance overlay: sets its level / corner when given (not saved) and returns what it shows. */
  perf(level?: number, corner?: number) { if (level !== undefined) perfOverlay.setLevel(level); if (corner !== undefined) perfOverlay.setCorner(corner); return perfOverlay.debug(); },
  /** R346: one coin in, as the 1 key does: 'in', or 'full' with the box at its limit; the credits after it. */
  /** Start from the menus as START does, including the credit and menu music. */
  menuStart() { if (mode !== 'garage' || !credits.spend()) return false; void startRace(lastCourse, true); return true; },
  /** R347: back to the menus (as QUIT does), on this screen. */
  menus(screen: MenuScreen = 'mode') { returnToGarage(screen); return mode; },
  /** R349: the race's drift totals (the result's DRIFT POINTS counts only the confirmed drifts). */
  driftTotals() { return { driftPoints: state.driftPoints, drifts: state.driftsBanked, totalDriftScore: Math.round(state.totalDriftScore), combo: Math.round(state.comboScore), score: Math.round(state.score) }; },
  coin() { const result = coinSlot.insert(); return { result, credits: credits.count, notice: coinSlot.notice?.textContent ?? null }; },
  titleCover(on?: boolean) { if (on !== undefined) titleCover = on; return { on: titleCover, covered: titleCover && mode === 'garage' && !!menu?.coversScene() }; },
  /** R254: hold the player's slipstream charge (0..1) for the checks of its look and sound; null lets it go. */
  draft(value: number | null = null) { debugDraft = value === null ? null : Math.min(1, Math.max(0, value)); return state.draft; },
  /** Set a car's SP (0 player, 1 rival). */
  sp(car: 0 | 1, value: number) { if (session?.battle) session.battle.sp[car] = Math.max(0, value); },
  /** Flash the headlights (the challenge). */
  /** R216: queue a duel call (lead-player, sp-low-rival, final-stretch…), or list them. */
  battleCall(kind?: BattleCallKind) { if (kind && kind in BATTLE_CALLS) battleCaller.push(kind); return Object.keys(BATTLE_CALLS); },
  /** Make the rival make this mistake now. */
  forceMistake(kind: MistakeKind) { session?.forceMistake(kind); },
  /** Decide the duel now (result screen checks). */
  battleEnd(winner: 0 | 1 = 0, reason: BattleReason = 'distance') { if (session?.battle && !session.battle.outcome) session.battle.outcome = { winner, reason }; },
  /** The rivals beaten (WIN stamps); a list replaces them. */
  battleWins(list?: string[]) { if (list) { rivalWins.clear(); for (const id of list) rivalWins.add(id); saveWins(); menu?.refresh(); } return [...rivalWins]; },
  /** R200: pick the car (as the car select does) before starting a race. */
  selectCar(id: string) { return setCar(id); },
  /** R200: restart the race (as PAUSA → RECOMEÇAR does), optionally with another car. */
  async restart(id?: string) {
    if (id) await setCar(id);
    if (mode === 'race' || mode === 'countdown') setPaused(true);
    return startRace();
  },
  /** R200: the meter on screen, for checks (style, scales, needle readings). */
  meter() {
    const tach = document.querySelector<HTMLElement>('.rh-tach');
    const revs = document.querySelector<HTMLElement>('.rh-revs');
    // The needles turn as a CSS rotation of their own layer (R293).
    const angle = (root: Element | null) => /rotate\((-?[\d.]+)deg/.exec(root?.querySelector<SVGSVGElement>('.rh-needle')?.style.transform ?? '')?.[1];
    return { car: state.car.id, type: meterType, style: tach?.dataset.meter, face: tach?.dataset.face, speedAngle: Number(angle(tach)), rpmAngle: Number(angle(revs)), rpm: state.rpm, speed: state.speed };
  },
  /** R199: force a crash shot as if a traffic car was hit at `speed` km/h (the nearest car ahead, if any). */
  crash(speed = 240) {
    if (mode !== 'race') return false;
    const ahead = traffic.cars.filter(car => car.distance > state.distance - 5).sort((a, b) => a.distance - b.distance)[0];
    crashCooldown = 0;
    startCrash({ type: 'collision', kind: 'traffic', severity: 1.2, speed, other: ahead?.index });
    return crashLeft > 0;
  },
  crashState() { return { left: crashLeft, cooldown: crashCooldown, other: crashOther }; },
  /**
   * R199 tests: put the car 14 m behind the next car going our way, in its lane, at `speedKmh` (a real rear-end);
   * R338: `offset` (m, right-positive) moves it off the car's centre line for an off-centre hit or a side swipe.
   */
  rearEnd(speedKmh = 240, offset = 0) {
    if (mode !== 'race') return null;
    const target = traffic.cars.filter(car => car.direction > 0 && !car.wreck && car.distance > state.distance + 30).sort((a, b) => a.distance - b.distance)[0];
    if (!target) return null;
    state.distance = target.distance - 14;
    state.lateral = target.lateral + offset;
    state.speed = speedKmh;
    state.gear = state.car.gears;
    state.yawOffset = 0;
    simulation.reset(state, traffic);
    return { index: target.index, distance: target.distance, lateral: target.lateral, speed: target.speed };
  },
  /**
   * R338: the hit traffic cars now: index, mode (nudge / wreck), gap to the player (m), lateral, speeds (m/s along and
   * across), height (m), yaw / roll / pitch (degrees), seconds since the hit, chain depth, bounces, scrape and skid.
   */
  wrecks() {
    const degrees = (angle: number) => Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) * 180 / Math.PI);
    return traffic.cars.filter(car => car.wreck).map(car => {
      const wreck = car.wreck!;
      return {
        index: car.index, mode: wreck.mode, d: +(car.distance - state.distance).toFixed(1), lat: +car.lateral.toFixed(2),
        vs: +wreck.vs.toFixed(1), vl: +wreck.vl.toFixed(1), height: +wreck.height.toFixed(2), yaw: degrees(wreck.yaw), roll: degrees(wreck.roll), pitch: degrees(wreck.pitch),
        time: +wreck.time.toFixed(2), depth: wreck.depth, bounces: wreck.bounces, scrape: +wreck.scrape.toFixed(2), skid: +wreck.skid.toFixed(2), rest: +wreck.rest.toFixed(2),
      };
    });
  },
  /** R338: the cars braking behind a wreck (index, speed, cruise) and those changing lanes (index, lateral, lane centre). */
  dodging() {
    return {
      braking: traffic.cars.filter(car => car.cruise !== undefined).map(car => ({ index: car.index, speed: Math.round(car.speed), cruise: Math.round(car.cruise!) })),
      changing: traffic.cars.filter(car => car.swerving).map(car => ({ index: car.index, lat: +car.lateral.toFixed(2), lane: LANES[car.lane] })),
    };
  },
  /** Traffic around the player: course, car count, oncoming cars and the nearest cars ahead (distance, lane, way). */
  traffic() {
    const zones = simulation.trafficPool(traffic.cars.length, !!session)?.zoneOf;
    const ahead = traffic.cars.map(car => ({ d: Math.round(car.distance - state.distance), lat: car.lateral, dir: car.direction, zone: zones?.[car.index] }))
      .filter(car => car.d > -40 && car.d < 600).sort((a, b) => a.d - b.d);
    return { course: lastCourse.id, count: traffic.cars.length, oncoming: traffic.cars.filter(car => car.direction < 0).length, ahead };
  },
  /** Two-wheel driving state: phase, side, lean, balance, apparent scrape and the collider half-width (m). */
  twoWheel() {
    const lean = state.twoWheel;
    return { phase: lean.phase, side: lean.side, lean: +lean.lean.toFixed(2), balance: +lean.balance.toFixed(2), scrape: +lean.scrape.toFixed(2), width: simulation.debug()?.width };
  },
  /** Knock the two-wheel lean as a hit of this severity would (balance only; no crash penalty). */
  twoWheelKnock(severity = 0.7) { processEvents(twoWheelImpact(state.twoWheel, severity).map(type => ({ type, value: state.twoWheel.side }))); },
  /** A guard rail hit now (effects only: sparks, debris, flash, light, shake, slow motion; no time penalty). */
  railHit(severity = 1) {
    if (mode === 'race') processEvents([{ type: 'collision', kind: 'wall', severity, contact: { right: Math.sign(state.lateral) || 1, forward: 0 } }]);
  },
  /** Hold the pedal at this share at the start lights (null: the player's throttle again); launch checks. */
  launchPedal(pedal: number | null = null) { debugPedal = pedal; },
  /** The nitro (perfect shift boost) for this long now (s): tail light trail checks. */
  nitro(seconds = 0.65) { if (mode === 'race') state.shiftBoost = Math.max(state.shiftBoost, seconds); },
  /** What the camera sees at a point of the view (-1..1 each way, 0,0 the centre): scenery checks. */
  pick(x = 0, y = 0) { return renderer.debugPick(x, y); },
  /** R293: objects drawn for the first time since the last call (a late shader compile each; the first call arms it). */
  firstUse() { return renderer.debugFirstUse(); },
  /** Hold the camera around the player's car (m ahead, up, to its left); null lets go (tests). */
  view(view: { ahead: number; up: number; left: number; lookAhead?: number; lookLeft?: number; lookUp?: number; dir?: [number, number, number]; road?: boolean; rail?: { lateral: number; lookLateral: number } } | null = null) { renderer.debugView(view); },
  /** R293: show or hide the debug panel over the race (the benchmark hides it: players never have it). */
  panel(on = true) { debugPanelOn = on; updateDebug(); return on; },
  /**
   * R295: switch the traffic pool on or off (off: one body per logical car, as before; to compare), and the
   * debug panel's strip of zones. Returns the settings now.
   */
  /** R295: every logical traffic car: index, gap to the player (m along the course), lateral, way. */
  trafficCars: () => traffic.cars.map(car => ({ index: car.index, id: car.carId, length: car.length, d: +(car.distance - state.distance).toFixed(1), lat: car.lateral, dir: car.direction })),
  trafficPool(on?: boolean, strip?: boolean) {
    if (on !== undefined) TRAFFIC_POOL.enabled = on;
    if (strip !== undefined) TRAFFIC_POOL.debugVisualization = strip;
    return { ...TRAFFIC_POOL, report: simulation.trafficPool(traffic.cars.length, !!session) };
  },
  /** R293 profiling: the three.js renderer, scene and camera (experiments in the page; never for the game itself). */
  studioPlacement(x:number, y:number, z:number, hint:number, lamp:boolean) {
    const track = lamp ? ROSSO_TRACK : (CIRCUIT.heartRoad?.base ?? ROSSO_TRACK);
    const projected = track.project(x,z,hint);
    return {distance:projected.distance,lateral:-projected.lateral,height:y-track.elevation(projected.distance)};
  },
  three() { return renderer.debugThree(); },
  carPortrait(id: string) { return renderer.captureCarPortrait(id); },
  /** R294 (`?debug&meter`): geometries left on the GPU that nothing uses any more, grouped by kind. */
  leaks() { return renderer.debugLeaks(); },
  /**
   * R294: the radio's real output, rendered by the browser's audio engine offline (an OfflineAudioContext at
   * 48 kHz, the radio driven every 50 ms, each piece decoded before the render goes on), against the ideal: the same
   * decoded pieces added with the crossfade's exact gains. Over the first `seconds` of the playlist (a song end,
   * its loop or the next song included when long enough). Returns the signal-to-noise ratio of the render against
   * the ideal, overall and within 0.2 s of each piece boundary, the largest error, and the pieces and bytes held.
   */
  async radioRender(seconds = 40, manifestUrl = 'assets/audio/music/eurobeat.json') {
    const rate = 48000;
    const context = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const radio = createEurobeatRadio(context as unknown as AudioContext, context.destination, manifestUrl);
    const manifest = await (await fetch(manifestUrl)).json() as { tracks: MusicManifestTrack[] };
    const settle = async () => {
      for (let i = 0; i < 400 && radio.debug().pending.length; i++) await new Promise(resolve => setTimeout(resolve, 10));
    };
    let peakPieces = 0;
    let peakBytes = 0;
    radio.update(true);
    await new Promise(resolve => setTimeout(resolve, 50));
    await settle();
    radio.update(true);
    const start = 0.05;
    for (let t = 0.05; t < seconds - 0.05; t += 0.05) {
      const at = Math.round(t * rate) / rate;
      void context.suspend(at).then(async () => {
        radio.update(true);
        await settle();
        radio.update(true);
        const state = radio.debug();
        peakPieces = Math.max(peakPieces, state.pieces);
        peakBytes = Math.max(peakBytes, state.bytes);
        await context.resume();
      });
    }
    const rendered = await context.startRendering();
    radio.dispose();
    // The ideal: song 0 from `start`, its pieces decoded again and added with the linear crossfades.
    const track = manifest.tracks[0];
    const chunks = track.chunks;
    const songRate = track.sampleRate ?? 44100;
    const ideal = [new Float32Array(rendered.length), new Float32Array(rendered.length)];
    const decoder = new OfflineAudioContext(2, 1, rate);
    const boundaries: number[] = [];
    if (chunks && chunks.count > 1) {
      const step = chunks.step / songRate;
      const pad = chunks.pad / songRate;
      const fade = chunks.fade;
      const end = Math.min(seconds - start, (track.samples ?? 0) / songRate);
      for (let piece = 0; piece * step < end; piece++) {
        const file = chunks.pattern.replace('{n}', String(piece).padStart(2, '0'));
        const buffer = await decoder.decodeAudioData(await (await fetch(`assets/audio/music/${file}`)).arrayBuffer());
        const pieceStart = Math.max(0, piece * step - pad);
        if (piece > 0) boundaries.push(start + piece * step);
        for (let channel = 0; channel < 2; channel++) {
          const data = buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1));
          for (let i = 0; i < data.length; i++) {
            const time = pieceStart + i / rate;
            if (time >= end) break;
            let gain = 1;
            if (piece > 0) gain = Math.min(gain, Math.max(0, Math.min(1, (time - (piece * step - fade / 2)) / fade)));
            if (piece < chunks.count - 1) gain = Math.min(gain, Math.max(0, Math.min(1, ((piece + 1) * step + fade / 2 - time) / fade)));
            const index = Math.round((start + time) * rate);
            if (gain > 0 && index < ideal[channel].length) ideal[channel][index] += gain * data[i];
          }
        }
      }
    }
    // Compare from 2 s (the radio's volume ramps up with a 0.12 s time constant) to the end of song 0.
    const level = 0.72;
    const from = 2 * rate;
    const to = Math.min(rendered.length, Math.round((start + (track.samples ?? 0) / songRate) * rate) - rate / 10);
    const near = (index: number) => boundaries.some(boundary => Math.abs(index / rate - boundary) < 0.2);
    let signal = 0; let noise = 0; let signalNear = 0; let noiseNear = 0; let worst = 0; let worstNear = 0;
    for (let channel = 0; channel < 2; channel++) {
      const out = rendered.getChannelData(channel);
      for (let i = from; i < to; i++) {
        const reference = ideal[channel][i];
        const error = out[i] / level - reference;
        signal += reference * reference; noise += error * error;
        if (near(i)) { signalNear += reference * reference; noiseNear += error * error; worstNear = Math.max(worstNear, Math.abs(error)); }
        else worst = Math.max(worst, Math.abs(error));
      }
    }
    const db = (s: number, n: number) => +(10 * Math.log10(s / Math.max(n, 1e-30))).toFixed(1);
    return {
      seconds, compared: +((to - from) / rate).toFixed(1), boundaries: boundaries.filter(boundary => boundary * rate < to).length,
      snr: db(signal, noise), snrAtBoundaries: db(signalNear, noiseNear), worstError: +worst.toExponential(2), worstErrorAtBoundaries: +worstNear.toExponential(2),
      peakPieces, peakMB: +(peakBytes / 1048576).toFixed(1),
    };
  },
  /** The sky dome's current values (R283): circuit look, moon, flash. */
  sky() { return renderer.debugSky(); },
  mountainDepth(enabled: boolean) { renderer.debugMountainDepth(enabled); },
  /** Set the race lighting for in-game stills without reloading the circuit. */
  lighting(time: LightingChoice) { renderer.setLightingOverride(time); },
  weather(value: RaceWeather) { weatherSetting.set(value); },
  /** The circuit on now: id, race length (m) and the course cards' preview shares (R310: the circuit card prints). */
  circuit() { return { id: CIRCUIT.id, total: TOTAL_DISTANCE, previewShare: [...CIRCUIT.previewShare],
    stageStarts: CIRCUIT.stages.map(stage => stage.start), portals: CIRCUIT.tunnels.flatMap(tunnel => [tunnel.start, tunnel.end]),
    dividers: ROAD_OBSTACLES.filter(obstacle => obstacle.kind === 'divider').flatMap(obstacle => [obstacle.start, obstacle.end]) }; },
  roadAudit(from: number, to: number, step = 20) {
    if (mode !== 'race' || ![from, to, step].every(Number.isFinite) || step < 2 || from < 0 ||
        to <= from || to > TOTAL_DISTANCE || to - from > 700) throw new RangeError('Use race mode and an on-course window up to 700 m');
    return renderer.debugRoadAudit(from, to, step, state.distance, state.elapsed);
  },
  /** Show the checkpoint card now (HUD layout checks). */
  checkpoint(bonus = 30) { hud.checkpoint(bonus, STAGES[state.stageIndex].name.toUpperCase()); },
  /** Show a manga sound effect now (skips the chance and the cooldown). */
  sfx(kind: SfxKind = 'entry', side = 1) { sfx.trigger(kind, side, true); },
  /** Move the car to `distance` on the course at `speedKmh` (tunnel, scenery and effect checks), `lateral` m off the centre if given. */
  teleport(distance: number, speedKmh = 200, gear?: number, lateral?: number) {
    if (mode !== 'race') return;
    session?.clearBoost();
    state.distance = distance;
    state.speed = speedKmh;
    if (lateral !== undefined) state.lateral = lateral;
    if (taxiRush) CIRCUIT.heartRoad?.advance(distance, state.lateral);
    if (gear) state.gear = Math.max(1, Math.min(state.car.gears, Math.round(gear)));
    state.yawOffset = 0;
    // In a duel the player's car lives in the duel's world (its rival stays where it was: setGap moves it).
    const duel = session ? simulation.duel() : null;
    if (duel) duel.place(0, state);
    else simulation.reset(state, traffic);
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
