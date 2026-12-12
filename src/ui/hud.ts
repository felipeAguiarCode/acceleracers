/**
 * Race HUD: Wangan-style cabinet gauges with the Miami arcade palette, plus the drift skill chain.
 *
 * Layout (kept off the car, which sits low in the middle of the frame):
 * - top-left: stage line (stage, route progress with checkpoints, km run and km left), challenge, corner sign;
 * - top-centre: TIME, and under it the skill chain (Forza Horizon-style): chain points and multiplier counting
 *   up, the bank timer, the drift balance bar (angle in the sweet zone), the skill feed ("GEAR DRIFT +200",
 *   "NEAR MISS +250"): one line that replaces itself. Now and then a short hype line ("YOU ARE VERY COOL!")
 *   takes that line over for a moment, then the techniques come back. Small race notes (line broken, back on
 *   track) show discreetly in the same line;
 * - top-right: SCORE, under it the style rank (D DRIFTER → SSS) with its colour and effects per rank (R183:
 *   hidden by default to keep the screen clean, back from the pause menu; the rank is still counted);
 * - bottom-left: an H-pattern gearbox with the car's own number of gears (the knob slides through the gate on
 *   every shift, AT/MT under it) and, beside it, a square minimalist route map; bottom-right: the analogue
 *   speedometer (needle in km/h) with the digital speed and the gear, and at its upper-left corner a smaller,
 *   discreet tachometer with the red zone and the shift light, as on the highway cabinets (R186). Both are the
 *   car's own meter (R200, src/ui/meters.ts): its dashboard's style, its speed scale and tach scale, needles on
 *   springs that flutter on the limiter and sweep at the start; or the one racing meter for every car.
 */
import type { TaxiView } from '../taxiRush';
import { taxiRatingText } from './taxiStars';
import { createHeartPhone, type HeartForkView } from './heartPhone';
import { createHeartRoutePreview, type HeartRoutePreview } from './heartRoutePreview';
import { STAGES, TOTAL_DISTANCE, type GameState } from '../game';
import { getRoadSample, ROSSO_TRACK, createFlatSample, type Track } from '../track';
import { COMMON, getHandling } from '../physics/handling';
import { STYLE_RANKS, chainTimeLeft, chainTotal, styleProgress, type SkillChain, type SkillEvent } from '../skills';
import { carMeter, limiterRpm, stepNeedle, sweepShare, type CarMeter, type MeterStyle, type MeterType, type Needle } from './meters';

export interface RaceHud {
  /** Builds the gauges for this car: its own meter (style, speedometer scale, tachometer scale and red zone). */
  setCar(state: GameState): void;
  /** The car's standard meter or the racing meter for every car (R200); rebuilds the gauges. */
  setMeterType(type: MeterType): void;
  /** The opening sweep: both needles to full scale and back, as a real cluster does at the start (R200). */
  sweep(): void;
  /** Shows or hides the stylish rank (D → SSS) on the HUD; it is still counted either way. */
  setStyleVisible(visible: boolean): void;
  reset(): void;
  prepareHeartPhone(): Promise<void>;
  update(state: GameState, chain: SkillChain, dt: number, options: { countdown: boolean; heart?: TaxiView; heartBranch?: string; fork?: HeartForkView; heartPreview?: HeartRoutePreview }): void;
  onSkillEvent(event: SkillEvent): void;
  /** A maneuver name in the skill feed's style, without points (two-wheel driving). */
  maneuver(name: string): void;
  /** Discreet race note in the feed (tone: info / good / bad). */
  note(text: string, tone?: 'info' | 'good' | 'bad'): void;
  /** Challenge completed flash. */
  flashChallenge(): void;
  /** Checkpoint card with the bonus time and the new stage, shown for a moment in place of the corner sign. */
  checkpoint(bonusSeconds: number, stage: string, seconds?: number): void;
  /** "Now playing" tag for a few seconds when a song starts (title and its katakana reading). */
  nowPlaying(title: string, reading: string, seconds?: number): void;
  /** `rival`: the OUTRUN rival's dot (its distance, lateral and colour). */
  drawMap(state: GameState, rival?: MapRival | null): void;
}

/** The duel rival on the minimap. */
export interface MapRival { distance: number; lateral: number; color: string }

/** One line of the skill feed; `value` and `count` let a repeated skill stack on its line ("DRIFT ×3"). */
export interface FeedLine { label: string; points: string; tone: string; value?: number; count?: number }

/** Feed animation timings (ms), Forza Horizon-style: wipe in with a punch, leave upward, points roll up. */
export const SKILL_FX = { exit: 260, roll: 320, out: 380, maxQueued: 3 };

/** The same scoring skill again (same name and tone) stacks on its line instead of taking a new one. */
export function sameSkill(a: FeedLine | null | undefined, b: FeedLine): boolean {
  return !!a && a.value !== undefined && b.value !== undefined && a.label === b.label && a.tone === b.tone;
}

/**
 * Queues a feed line: a repeat of the last queued skill folds into it (points add up, count goes up), and when the
 * queue piles up the oldest plain skills are dropped so the feed never falls behind (hype lines always show).
 */
export function queueFeedLine(queue: FeedLine[], line: FeedLine): void {
  const last = queue[queue.length - 1];
  if (sameSkill(last, line)) {
    last.value = (last.value ?? 0) + (line.value ?? 0);
    last.count = (last.count ?? 1) + (line.count ?? 1);
    return;
  }
  queue.push({ ...line, count: line.count ?? 1 });
  while (queue.length > SKILL_FX.maxQueued) {
    const skip = queue.findIndex(item => !item.tone.startsWith('hype'));
    if (skip < 0) break;
    queue.splice(skip, 1);
  }
}

/**
 * H-pattern gate for `gears` forward gears: odd gears on top, even ones below, one column per pair, the neutral
 * rail across the middle (viewBox 120 × 96). Positions are the centres of the gear circles.
 */
export function gearGate(gears: number): { columns: number; neutralY: number; radius: number; positions: { gear: number; x: number; y: number }[] } {
  const count = Math.max(1, Math.min(8, Math.round(gears)));
  const columns = Math.ceil(count / 2);
  // The box never grows: 6 to 8 gears (four columns) use tighter margins and smaller circles in the same width.
  const dense = columns >= 4;
  const left = dense ? 12 : 16, right = dense ? 108 : 104;
  const x = (column: number) => columns === 1 ? 60 : left + (right - left) * column / (columns - 1);
  const positions = Array.from({ length: count }, (_, index) => ({ gear: index + 1, x: x(Math.floor(index / 2)), y: index % 2 === 0 ? 15 : 81 }));
  return { columns, neutralY: 48, radius: dense ? 9.5 : 11, positions };
}

const formatPoints = (value: number) => Math.round(value).toLocaleString('en-US');
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Checkpoint ticks on the route bar (the stages of the selected circuit). */
const stageMarkers = () => STAGES.slice(1).map(stage => `<i style="left:${(stage.start / TOTAL_DISTANCE * 100).toFixed(3)}%"></i>`).join('');

const MARKUP = `
  <div class="rh-stage">
    <div class="rh-stage-head">
      <b class="rh-stage-no">STAGE <span data-k="stageNo">1</span><em data-k="stageCount">/${STAGES.length}</em></b>
      <div class="rh-stage-text"><strong data-k="stageName">RIVIERA AZZURRA</strong><small data-k="stageJp">リヴィエラ</small></div>
    </div>
    <div class="rh-route" data-k="route"><span data-k="routeFill"></span>${stageMarkers()}<b data-k="routeCar"></b></div>
    <div class="rh-route-cap"><span data-k="distance">0.00 KM</span><span data-k="remaining">0.00 KM</span></div>
  </div>
  <div class="rh-challenge" data-k="challenge">
    <div class="rh-challenge-top"><span>MISSION · 課題</span><b data-k="challengeCount">00</b></div>
    <strong data-k="challengeTitle"></strong>
    <p data-k="challengeText"></p>
    <div class="rh-seg" data-k="challengeSeg"></div>
    <small data-k="challengeValue"></small>
  </div>
  <div class="rh-corner" data-k="corner">
    <div><span data-k="cornerDistance"></span><strong data-k="cornerText"></strong><small data-k="cornerSpeed"></small></div>
    <div class="rh-note"><svg data-k="cornerIcon" viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="square"><path d="M13 42V24q0-11 12-11h14m-8-8 9 8-9 8"/></svg><b data-k="cornerGrade"></b></div>
  </div>
  <div class="rh-check" data-k="check" aria-live="polite"><span>CHECKPOINT</span><strong data-k="checkBonus"></strong><small data-k="checkStage"></small></div>
  <div class="rh-np" data-k="np" aria-live="polite"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i><span><small>NOW PLAYING</small><strong data-k="npTitle"></strong><em data-k="npReading"></em></span></div>
  <div class="rh-time" data-k="timePanel"><small>TIME</small><div><span data-k="time">85</span><em data-k="timeDec">.00</em></div></div>
  <div class="rh-chain" data-k="chain">
    <div class="rh-chain-top"><strong data-k="chainPoints">0</strong><span class="rh-mult" data-k="chainMult">×1</span></div>
    <div class="rh-chain-timer"><span data-k="chainTimer"></span></div>
    <div class="rh-balance" data-k="balance"><i class="rh-zone"></i><div class="rh-balance-run" data-k="balanceRun"><b data-k="balanceMarker"></b></div><span>ANGLE <em data-k="angle">0°</em></span></div>
  </div>
  <ol class="rh-feed" data-k="feed" aria-live="polite"></ol>
  <div class="rh-banked" data-k="banked"><small data-k="bankedLabel">SKILL CHAIN</small><strong data-k="bankedPoints"></strong></div>
  <div class="rh-score"><small data-k="scoreLabel">SCORE</small><strong data-k="score">000000</strong></div>
  <div class="rh-style" data-k="style">
    <div class="rh-style-letter" data-k="styleLetter">D</div>
    <div class="rh-style-name" data-k="styleName">DRIFTER</div>
    <div class="rh-style-meter"><span data-k="styleMeter"></span></div>
  </div>
  <div class="rh-dash">
    <div class="rh-gearbox" data-k="gearbox"><svg viewBox="0 0 120 96" data-k="gearSvg" aria-hidden="true"></svg><span class="rh-gearbox-mode" data-k="gearMode">MT</span></div>
    <div class="rh-map"><canvas id="minimap" width="240" height="240" aria-label="Mapa do trecho"></canvas></div>
  </div>
  <div class="rh-revs" data-k="revs"><svg viewBox="0 0 140 140" data-k="revsSvg" aria-hidden="true"></svg><svg class="rh-live" viewBox="0 0 140 140" data-k="revsLive" aria-hidden="true"></svg><svg class="rh-needle" viewBox="0 0 140 140" data-k="revsNeedle" aria-hidden="true"></svg></div>
  <div class="rh-tach" data-k="tach">
    <svg viewBox="0 0 280 280" data-k="tachSvg" aria-hidden="true"></svg>
    <svg class="rh-live" viewBox="0 0 280 280" data-k="tachLive" aria-hidden="true"></svg>
    <svg class="rh-needle" viewBox="0 0 280 280" data-k="tachNeedle" aria-hidden="true"></svg>
    <div class="rh-tach-readout">
      <strong data-k="speed">0</strong><small>km/h</small>
      <div class="rh-gear"><b data-k="gear">1</b><span data-k="trans">MT</span></div>
    </div>
    <div class="rh-shift" data-k="shift"></div>
  </div>`;

/** Dial geometry: zero at 225°, full scale at −45° (clockwise sweep of 270°). */
interface Dial { cx: number; cy: number; radius: number; start: number; sweep: number }
/** The big dial (now the speedometer) and the small tachometer at its corner. */
const TACH: Dial = { cx: 140, cy: 140, radius: 118, start: 225, sweep: 270 };
const REVS: Dial = { cx: 70, cy: 70, radius: 58, start: 225, sweep: 270 };

/** Speedometer scale for a car (before R200; the HUD now uses `meterSpeedScale` in src/ui/meters.ts). */
export function speedScale(maxSpeed: number): { max: number; label: number; tick: number } {
  const max = Math.max(200, Math.ceil((maxSpeed + 15) / 20) * 20);
  return max <= 240 ? { max, label: 20, tick: 10 } : { max: Math.ceil(max / 40) * 40, label: 40, tick: 10 };
}

function dialPoint(dial: Dial, value: number, max: number, radius: number): [number, number] {
  const angle = (dial.start - (value / max) * dial.sweep) * Math.PI / 180;
  return [dial.cx + Math.cos(angle) * radius, dial.cy - Math.sin(angle) * radius];
}

function dialArc(dial: Dial, from: number, to: number, max: number, radius: number): string {
  const [x0, y0] = dialPoint(dial, from, max, radius);
  const [x1, y1] = dialPoint(dial, to, max, radius);
  const large = (to - from) / max * dial.sweep > 180 ? 1 : 0;
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${radius} ${radius} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

/** Kilometres with two decimals and a decimal comma. */
const kmText = (metres: number) => (Math.max(0, metres) / 1000).toFixed(2);

export function createHud(root: HTMLElement): RaceHud {
  root.className = 'rh hidden';
  root.setAttribute('aria-label', 'Painel da corrida');
  root.innerHTML = MARKUP;
  const el = Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-k]')).map(node => [node.dataset.k!, node])) as Record<string, HTMLElement>;
  const heartPhone = createHeartPhone(root);
  const heartRoutePreview = createHeartRoutePreview(root);
  const map = root.querySelector<HTMLCanvasElement>('#minimap')!;
  // This small map updates six times a second. A CPU-backed canvas keeps its path rasterization off the race's GPU queue.
  const mapContext = map.getContext('2d', { willReadFrequently: true })!;
  const mapMask = createMapMask(map.width, map.height);
  const text = (key: string, value: string) => { if (el[key].textContent !== value) el[key].textContent = value; };
  /** An inline style written only when it changes (R293: the same value again still restyles the element). */
  const setStyle = (node: HTMLElement, property: 'transform' | 'width' | 'left', value: string) => { if (node.style[property] !== value) node.style[property] = value; };
  let shownProgress = '';
  const challengeSegments = Array.from({ length: 12 }, () => el.challengeSeg.appendChild(document.createElement('i')));

  let maxRpm = 9000;
  let maxSpeed = 360;
  let speedStop = 360 * 1.025;
  // R293: each dial is three layers. The printed face (static, rasterised once), the live parts that change their
  // drawing (lit arc, shift lamp) and the needle with its hub, which the compositor turns with a CSS rotation around
  // the dial's centre: moving it repaints nothing (redrawing the dials every frame cost the duel ~5 FPS).
  const needle = el.tachNeedle as unknown as SVGSVGElement;
  const revNeedle = el.revsNeedle as unknown as SVGSVGElement;
  let speedTurn = '';
  let rpmTurn = '';
  let speedArc: SVGPathElement | null = null;
  let rpmArc: SVGPathElement | null = null;
  /** The car's meter (R200): style and scales; the needles on their springs; the opening sweep's clock. */
  let meterType: MeterType = 'car';
  let meter: CarMeter | null = null;
  let meterCar: GameState['car'] | null = null;
  const speedNeedle: Needle = { value: 0, velocity: 0 };
  const rpmNeedle: Needle = { value: 0, velocity: 0 };
  let sweepTime = -1;
  let clock = 0;
  let shownSpeed = 0;
  /** Gearbox: the knob and the gear it shows. */
  let knob: SVGGElement | null = null;
  let knobLabel: SVGTextElement | null = null;
  let shownGear = 0;
  let gate = gearGate(5);
  let redFrom = 8000;
  let shownChain = 0;
  let shownScore = 0;
  let shownMult = 1;
  let shownRpm = 0;
  let chainVisible = false;
  let rankShown = -2;
  let bankedTimer = 0;
  /** Last pace note shown (a new one pops in). */
  let cornerKey = '';
  let checkUntil = 0;
  let nowPlayingUntil = 0;
  /** Feed line queue: each line stays at least `hold` seconds before the next one replaces it. */
  const feedQueue: FeedLine[] = [];
  let feedHold = 0;
  let feedLife = 0;
  let feedCurrent: HTMLLIElement | null = null;
  /** The line on screen, its points shown so far and the roll-up in flight. */
  let feedLine: FeedLine | null = null;
  let feedShown = 0;
  let feedRoll = 0;

  /**
   * A needle pointing straight up from the hub (rotated by the update): a tapered blade with a counterweight
   * tail, or a thin line; `length` from the hub, `width` at the root.
   */
  function needleMarkup(cx: number, cy: number, length: number, width: number, color: string, shape: MeterStyle['needleShape']): string {
    const tail = length * 0.2;
    if (shape === 'line') {
      return `<g data-needle><line x1="${cx}" y1="${cy + tail}" x2="${cx}" y2="${cy - length}" stroke="${color}" stroke-width="${(width * 0.55).toFixed(1)}" stroke-linecap="round"/></g>`;
    }
    const w = width / 2;
    return `<g data-needle><path d="M${cx - w} ${cy}L${cx - w * 0.22} ${cy - length}L${cx + w * 0.22} ${cy - length}L${cx + w} ${cy}L${cx + w * 0.8} ${cy + tail}L${cx - w * 0.8} ${cy + tail}Z" fill="${color}"/></g>`;
  }

  /** Face and bezel of a dial in a meter style. */
  function faceMarkup(cx: number, cy: number, radius: number, face: string, alpha: number, style: MeterStyle): string {
    const bezel = style.bezel === 'chrome'
      ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="url(#rh-chrome-${cx})" stroke-width="${(radius * 0.045).toFixed(1)}"/>`
      : style.bezel === 'black' ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#050505" stroke-opacity=".85" stroke-width="${(radius * 0.04).toFixed(1)}"/>` : '';
    return `<defs><linearGradient id="rh-chrome-${cx}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#8d939a"/><stop offset=".55" stop-color="#d9dde2"/><stop offset="1" stop-color="#5d6268"/></linearGradient></defs>`
      + `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${face}" fill-opacity="${alpha}"/>${bezel}`;
  }

  /** The colours and type of the current meter on both dials, for the stylesheet (readout, glow, numerals). */
  function applyMeterVars(style: MeterStyle): void {
    const light = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) > 150; };
    for (const node of [el.tach, el.revs]) {
      const tach = node === el.revs;
      const ink = tach ? style.tachInk ?? style.ink : style.ink;
      const face = tach ? style.tachFace ?? style.face : style.face;
      node.style.setProperty('--m-ink', ink);
      node.style.setProperty('--m-minor', style.minor);
      node.style.setProperty('--m-red', style.red);
      node.style.setProperty('--m-arc', style.arc ?? 'transparent');
      node.style.setProperty('--m-glow', style.glow);
      node.style.setProperty('--m-readout', style.readout);
      node.dataset.font = style.font;
      node.dataset.face = light(face) ? 'light' : 'dark';
      node.dataset.meter = style.id;
    }
  }

  /** The big dial: speedometer in km/h, full scale just past this car's top speed, in the car's meter style. */
  function buildSpeedo(current: CarMeter): void {
    const { style, speed: scale } = current;
    maxSpeed = scale.max;
    speedStop = scale.stop;
    const parts: string[] = [
      faceMarkup(140, 140, 134, style.face, style.faceAlpha, style),
      `<path d="${dialArc(TACH, 0, maxSpeed, maxSpeed, TACH.radius)}" fill="none" stroke="${style.minor}" stroke-opacity=".25" stroke-width="6"/>`,
    ];
    parts.push('<g class="rh-dial-ink">');
    for (let speed = 0; speed <= maxSpeed; speed += scale.tick) {
      // Numbered from the end of the dial down (the last mark always carries its number).
      const major = speed >= scale.labelFrom && (speed - scale.labelFrom) % scale.label === 0;
      const medium = !major && speed % 20 === 0;
      const [x0, y0] = dialPoint(TACH, speed, maxSpeed, TACH.radius - 8);
      const [x1, y1] = dialPoint(TACH, speed, maxSpeed, TACH.radius - (major ? 20 : medium ? 16 : 13));
      parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${major ? style.ink : style.minor}" stroke-opacity="${major ? 0.95 : medium ? 0.75 : 0.55}" stroke-width="${major ? 3 : 1.5}"/>`);
      if (major) {
        const [tx, ty] = dialPoint(TACH, speed, maxSpeed, TACH.radius - 37);
        parts.push(`<text x="${tx.toFixed(1)}" y="${(ty + 5.5).toFixed(1)}" text-anchor="middle" class="rh-tach-num speed">${speed}</text>`);
      }
    }
    // The stop pin just past the last mark: at top speed the needle rests on it (R201).
    const [pinX, pinY] = dialPoint(TACH, scale.stop, maxSpeed, TACH.radius - 12);
    parts.push(`<circle class="rh-speed-pin" cx="${pinX.toFixed(1)}" cy="${pinY.toFixed(1)}" r="2.6" fill="${style.minor}" stroke="${style.bezel === 'chrome' ? '#d9dde2' : '#050505'}" stroke-width=".8"/>`);
    parts.push('</g>');
    (el.tachSvg as unknown as SVGSVGElement).innerHTML = parts.join('');
    // The lit arc lies outside the tick marks (radius 115–121 against 110 and in), so on its own layer above the face
    // it looks the same as drawn under the ink.
    el.tachLive.innerHTML = style.arc ? `<path data-speed-arc d="" fill="none" stroke="${style.arc}" stroke-width="6" stroke-linecap="butt"/>` : '';
    speedArc = el.tachLive.querySelector<SVGPathElement>('[data-speed-arc]');
    needle.innerHTML = needleMarkup(140, 140, 112, 7, style.needle, style.needleShape)
      + `<circle cx="140" cy="140" r="8" fill="#0c0e12" stroke="${style.bezel === 'chrome' ? '#c9ced4' : style.minor}" stroke-width="2"/>`;
    speedTurn = '';
  }

  /** The small tachometer at the speedometer's corner: the car's scale, amber band, red zone and shift lamp. */
  function buildTach(current: CarMeter): void {
    const { style } = current;
    maxRpm = current.tach.max;
    redFrom = current.tach.redFrom;
    const { cx, cy, radius } = REVS;
    const ink = style.tachInk ?? style.ink;
    const parts: string[] = [
      // A more opaque face on the small dial, so the scene behind it never reads as a second needle.
      faceMarkup(cx, cy, radius + 8, style.tachFace ?? style.face, style.tachFace ? 0.95 : Math.min(0.95, style.faceAlpha + 0.12), style),
      `<path d="${dialArc(REVS, 0, maxRpm, maxRpm, radius)}" fill="none" stroke="${style.minor}" stroke-opacity=".25" stroke-width="3.5"/>`,
    ];
    if (style.warn) parts.push(`<path d="${dialArc(REVS, current.tach.warnFrom, redFrom, maxRpm, radius)}" fill="none" stroke="${style.warn}" stroke-opacity=".9" stroke-width="3.5"/>`);
    parts.push(`<path d="${dialArc(REVS, redFrom, maxRpm, maxRpm, radius)}" fill="none" stroke="${style.red}" stroke-opacity=".95" stroke-width="3.5"/>`);
    parts.push('<g class="rh-dial-ink">');
    for (let rpm = 0; rpm <= maxRpm; rpm += 500) {
      const major = rpm % 1000 === 0;
      const red = rpm >= redFrom;
      const [x0, y0] = dialPoint(REVS, rpm, maxRpm, radius - 4);
      const [x1, y1] = dialPoint(REVS, rpm, maxRpm, radius - (major ? 11 : 8));
      parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${red ? style.red : major ? ink : style.minor}" stroke-opacity="${major ? 0.95 : 0.6}" stroke-width="${major ? 2 : 1}"/>`);
      if (major) {
        const [tx, ty] = dialPoint(REVS, rpm, maxRpm, radius - 21);
        parts.push(`<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" class="rh-revs-num${red ? ' red' : ''}">${rpm / 1000}</text>`);
      }
    }
    // Under the hub, between the ends of the scale (clear of the 0 and the last number).
    parts.push(`<text x="${cx}" y="${cy + 47}" text-anchor="middle" class="rh-revs-unit">×1000 r/min</text>`);
    parts.push('</g>');
    (el.revsSvg as unknown as SVGSVGElement).innerHTML = parts.join('');
    // Live layer: the lit arc (outside the ticks) and the shift lamp, which pulses while it is lit.
    el.revsLive.innerHTML = (style.arc ? `<path data-rpm-arc d="" fill="none" stroke="${style.arc}" stroke-width="3.5" stroke-linecap="butt"/>` : '')
      + `<circle data-shift-lamp cx="${cx}" cy="${cy - 24}" r="4"/>`;
    rpmArc = el.revsLive.querySelector<SVGPathElement>('[data-rpm-arc]');
    revNeedle.innerHTML = needleMarkup(cx, cy, radius - 6, 4, style.tachNeedle ?? style.needle, style.needleShape)
      + `<circle cx="${cx}" cy="${cy}" r="4.5" fill="#0c0e12" stroke="${style.bezel === 'chrome' ? '#c9ced4' : style.minor}" stroke-width="1.5"/>`;
    rpmTurn = '';
  }

  /** Builds both dials for the car with the chosen meter type. */
  function buildMeter(car: GameState['car']): void {
    meterCar = car;
    meter = carMeter(car, meterType);
    applyMeterVars(meter.style);
    buildSpeedo(meter);
    buildTach(meter);
  }

  /** Draws the H-pattern for this car: rails, numbered gear circles and the red knob. */
  function buildGearbox(gears: number): void {
    gate = gearGate(gears);
    const { positions, neutralY, radius } = gate;
    el.gearbox.classList.toggle('dense', radius < 11);
    const parts: string[] = [];
    const xs = [...new Set(positions.map(position => position.x))];
    // The gate: the neutral rail and one slot per column (up to the odd gear, down to the even one).
    parts.push(`<path class="rh-gate" d="M${xs[0]} ${neutralY}H${xs[xs.length - 1]}${xs.map(x => {
      const top = positions.find(p => p.x === x && p.y < neutralY);
      const bottom = positions.find(p => p.x === x && p.y > neutralY);
      return `M${x} ${top ? top.y : neutralY}V${bottom ? bottom.y : neutralY}`;
    }).join('')}"/>`);
    for (const { gear, x, y } of positions) {
      parts.push(`<circle class="rh-gate-dot" cx="${x}" cy="${y}" r="${radius}"/><text class="rh-gate-num" x="${x}" y="${y + radius * 0.41}" text-anchor="middle">${gear}</text>`);
    }
    parts.push(`<g class="rh-knob" data-knob><circle r="${radius + 1.5}"/><text y="${(radius * 0.45).toFixed(1)}" text-anchor="middle" data-knob-label>1</text></g>`);
    (el.gearSvg as unknown as SVGSVGElement).innerHTML = parts.join('');
    knob = el.gearSvg.querySelector<SVGGElement>('[data-knob]');
    knobLabel = el.gearSvg.querySelector<SVGTextElement>('[data-knob-label]');
    shownGear = 0;
  }

  const gearPoint = (gear: number) => gate.positions[Math.max(0, Math.min(gate.positions.length - 1, gear - 1))];

  /**
   * Moves the knob to `gear`. On a shift it slides through the gate like a real lever (out of the slot to the
   * neutral rail, across, into the new slot) and clunks home with a small overshoot.
   */
  function showGear(gear: number, animate: boolean): void {
    if (!knob || gear === shownGear) return;
    const to = gearPoint(gear);
    const from = shownGear ? gearPoint(shownGear) : to;
    shownGear = gear;
    if (knobLabel) knobLabel.textContent = String(gear);
    const end = `translate(${to.x}px, ${to.y}px)`;
    knob.style.transform = end;
    if (!animate || from === to || typeof knob.animate !== 'function') return;
    const neutral = gate.neutralY;
    const overshoot = to.y + (to.y < neutral ? -2.2 : 2.2);
    knob.animate([
      { transform: `translate(${from.x}px, ${from.y}px)` },
      { transform: `translate(${from.x}px, ${neutral}px)`, offset: 0.32 },
      { transform: `translate(${to.x}px, ${neutral}px)`, offset: 0.62 },
      { transform: `translate(${to.x}px, ${overshoot}px)`, offset: 0.88 },
      { transform: end },
    ], { duration: 230, easing: 'cubic-bezier(.3,.7,.3,1)' });
    restart(el.gearbox, 'clunk');
  }

  function restart(node: HTMLElement, className: string): void {
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
  }

  function enqueueFeed(line: FeedLine): void {
    // The same skill while its line is still up: stack it there right away ("DRIFT ×2"), points rolling on.
    if (!feedQueue.length && feedCurrent && !feedCurrent.classList.contains('out') && sameSkill(feedLine, line)) {
      stackFeed(line);
      return;
    }
    queueFeedLine(feedQueue, line);
  }

  /** Points roll up from what is shown to the line's total (ease-out), like the chain counter. */
  function rollFeed(node: HTMLElement, from: number, to: number): void {
    cancelAnimationFrame(feedRoll);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / SKILL_FX.roll);
      feedShown = from + (to - from) * (1 - (1 - t) ** 3);
      node.textContent = `+${formatPoints(feedShown)}`;
      if (t < 1) feedRoll = requestAnimationFrame(tick);
    };
    feedRoll = requestAnimationFrame(tick);
  }

  function stackFeed(line: FeedLine): void {
    if (!feedCurrent || !feedLine) return;
    feedLine.value = (feedLine.value ?? 0) + (line.value ?? 0);
    feedLine.count = (feedLine.count ?? 1) + (line.count ?? 1);
    let times = feedCurrent.querySelector<HTMLElement>('.rh-times');
    if (!times) {
      times = document.createElement('i');
      times.className = 'rh-times';
      feedCurrent.querySelector('b')!.after(times);
    }
    times.textContent = `×${feedLine.count}`;
    restart(times, 'pop');
    restart(feedCurrent, 'stack');
    const points = feedCurrent.querySelector<HTMLElement>('em');
    if (points) rollFeed(points, feedShown, feedLine.value);
    restart(el.chainPoints, 'punch');
    feedHold = 0.38;
    feedLife = 2.2;
  }

  function showFeed(line: FeedLine): void {
    const item = document.createElement('li');
    item.className = `rh-feed-item ${line.tone}`;
    const name = document.createElement('b');
    name.textContent = line.label;
    name.dataset.text = line.label;
    item.append(name);
    if ((line.count ?? 1) > 1) {
      const times = document.createElement('i');
      times.className = 'rh-times';
      times.textContent = `×${line.count}`;
      item.append(times);
    }
    cancelAnimationFrame(feedRoll);
    if (line.points) {
      const value = document.createElement('em');
      item.append(value);
      if (line.value !== undefined) { feedShown = 0; value.textContent = '+0'; rollFeed(value, 0, line.value); }
      else value.textContent = line.points;
    }
    if (feedCurrent) {
      // The old line leaves upward, fading, while the new one wipes in under it.
      const previous = feedCurrent;
      previous.classList.remove('stack');
      previous.classList.add('replaced');
      window.setTimeout(() => previous.remove(), SKILL_FX.exit);
    }
    el.feed.prepend(item);
    feedCurrent = item;
    feedLine = { ...line };
    // Each scoring skill punches the chain total.
    if (line.value !== undefined) restart(el.chainPoints, 'punch');
    // Hype lines stay a while before the techniques take the line back.
    feedHold = line.tone.startsWith('hype') ? 1.9 : line.tone === 'note' || line.tone === 'bad' ? 0.7 : 0.38;
    feedLife = line.tone.startsWith('hype') ? 2.4 : 2.2;
  }

  function stepFeed(step: number): void {
    feedHold -= step;
    feedLife -= step;
    if (feedQueue.length && feedHold <= 0) showFeed(feedQueue.shift()!);
    else if (feedCurrent && feedLife <= 0) {
      const done = feedCurrent;
      done.classList.add('out');
      window.setTimeout(() => done.remove(), SKILL_FX.out);
      feedCurrent = null;
      feedLine = null;
    }
  }

  function showRank(rank: number, previous: number): void {
    const style = el.style;
    if (rank < 0) { style.classList.remove('on'); rankShown = rank; return; }
    const info = STYLE_RANKS[rank];
    style.classList.add('on');
    for (let i = 0; i < STYLE_RANKS.length; i++) style.classList.toggle(`r${i}`, i === rank);
    style.style.setProperty('--rank-color', info.color);
    text('styleLetter', info.letter);
    text('styleName', info.name);
    el.styleLetter.dataset.letter = info.letter;
    restart(style, rank > previous ? 'up' : 'down');
    rankShown = rank;
  }

  return {
    setCar(state) {
      buildMeter(state.car);
      text('trans', state.transmission === 'manual' ? 'MT' : 'AT');
      buildGearbox(state.car.gears);
      text('gearMode', state.transmission === 'manual' ? 'MT' : 'AT');
      showGear(state.gear, false);
    },
    setMeterType(type) {
      if (type === meterType) return;
      meterType = type;
      if (meterCar) buildMeter(meterCar);
    },
    sweep() {
      sweepTime = 0;
      for (const node of [el.tach, el.revs]) { node.classList.remove('waking'); void node.offsetWidth; node.classList.add('waking'); }
    },
    setStyleVisible(visible) {
      // Hidden by default (R183/R194): the class hides it in the stylesheet and the element itself is `hidden`,
      // so it stays off screen even with a stale stylesheet.
      root.classList.toggle('no-style', !visible);
      el.style.hidden = !visible;
    },
    prepareHeartPhone: () => heartPhone.prepare(),
    reset() {
      heartPhone.update();
      heartRoutePreview();
      shownChain = 0; shownScore = 0; shownMult = 1; chainVisible = false; rankShown = -2; bankedTimer = 0; shownSpeed = 0;
      speedNeedle.value = speedNeedle.velocity = rpmNeedle.value = rpmNeedle.velocity = 0; sweepTime = -1;
      feedQueue.length = 0; feedCurrent = null; feedLine = null; feedHold = 0; feedLife = 0;
      cancelAnimationFrame(feedRoll);
      el.feed.replaceChildren();
      el.chain.classList.remove('on');
      el.style.classList.remove('on', 'up', 'down');
      el.banked.classList.remove('show', 'lost');
      el.np.classList.remove('on');
      nowPlayingUntil = 0;
      // The circuit may have changed since the last race: stage count and checkpoint ticks.
      text('stageCount', `/${STAGES.length}`);
      el.route.querySelectorAll('i').forEach(tick => tick.remove());
      el.route.querySelector('[data-k="routeFill"]')?.insertAdjacentHTML('afterend', stageMarkers());
    },
    update(state, chain, dt, options) {
      const step = Math.min(Math.max(dt, 0), 0.1);
      const heart = options.heart;
      const fork = options.fork;
      // Stage line.
      const stage = STAGES[state.stageIndex];
      text('stageNo', String(state.stageIndex + 1));
      text('stageName', (options.heartBranch ?? stage.name).toUpperCase());
      text('stageJp', stage?.jp ?? '');
      // Only the distance: km run on the left, km left to the goal on the right (R191).
      const run = clamp(state.distance, 0, TOTAL_DISTANCE);
      const elapsed = Math.floor(state.elapsed);
      text('distance', heart ? `TIME ${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}` : `${kmText(run)} KM DRIVEN`);
      text('remaining', fork ? `FORK IN ${Math.ceil(fork.distance)} M` : `${kmText(TOTAL_DISTANCE - run)} KM LEFT`);
      // Written only when it moves a tenth of a percent (R293: a new width every frame redrew the panel each frame).
      const progress = `${(clamp(state.distance / TOTAL_DISTANCE, 0, 1) * 100).toFixed(1)}%`;
      if (progress !== shownProgress) {
        shownProgress = progress;
        el.routeFill.style.width = progress;
        el.routeCar.style.left = progress;
      }
      // Time.
      text('time', String(Math.max(0, Math.floor(state.timeLeft))).padStart(2, '0'));
      text('timeDec', `.${Math.floor((state.timeLeft % 1) * 100).toString().padStart(2, '0')}`);
      el.timePanel.classList.toggle('urgent', state.timeLeft < 10);
      // Score (counts up).
      const score = state.score;
      shownScore += (score - shownScore) * (1 - Math.exp(-8 * step));
      if (Math.abs(score - shownScore) < 1) shownScore = score;
      text('scoreLabel', heart ? '★ AVG RATING' : 'SCORE');
      text('score', heart ? taxiRatingText(heart.average) : String(Math.round(shownScore)).padStart(6, '0'));
      // Challenge.
      const challenge = state.challenge;
      const done = Math.min(challenge.target, challenge.progress);
      el.challenge.hidden = !!heart;
      heartPhone.update(heart, fork);
      heartRoutePreview(options.heartPreview);
      if (!heart) {
        text('challengeTitle', challenge.title);
        text('challengeText', challenge.description);
        text('challengeCount', String(state.challengesCompleted).padStart(2, '0'));
        const decimals = challenge.unit === 's' ? 1 : 0;
        text('challengeValue', `${done.toFixed(decimals)} / ${challenge.target.toLocaleString('en-US', { maximumFractionDigits: decimals })} ${challenge.unit}`);
        const lit = Math.round(done / challenge.target * challengeSegments.length);
        challengeSegments.forEach((segment, index) => segment.classList.toggle('lit', index < lit));
        el.challenge.classList.toggle('complete', challenge.complete);
      }
      // Corner sign.
      updateCorner(state, options.countdown);
      // Speedometer (the big dial) and the small tachometer at its corner (R200): mechanical needles on springs.
      // On the limiter the tach flutters with the fuel cut; at the start both sweep to full scale and back.
      clock += step;
      let speedTarget = state.speed;
      let rpmTarget = state.rpm >= state.car.redline - 1 ? limiterRpm(state.car.redline, clock) : state.rpm;
      if (sweepTime >= 0) {
        sweepTime += step;
        const share = sweepShare(sweepTime);
        if (share === null) sweepTime = -1;
        else { speedTarget = share * maxSpeed; rpmTarget = share * maxRpm; }
      }
      const style = meter?.style;
      if (style) {
        stepNeedle(speedNeedle, speedTarget, step, style.speed, maxSpeed, speedStop);
        stepNeedle(rpmNeedle, rpmTarget, step, style.tach, maxRpm);
      } else { speedNeedle.value = speedTarget; rpmNeedle.value = rpmTarget; }
      shownSpeed = speedNeedle.value;
      shownRpm = rpmNeedle.value;
      const speedAngle = (shownSpeed / maxSpeed) * TACH.sweep - TACH.sweep / 2;
      const nextSpeedTurn = `rotate(${speedAngle.toFixed(1)}deg)`;
      if (nextSpeedTurn !== speedTurn) { needle.style.transform = nextSpeedTurn; speedTurn = nextSpeedTurn; }
      speedArc?.setAttribute('d', shownSpeed > 0.5 ? dialArc(TACH, 0, Math.min(shownSpeed, maxSpeed), maxSpeed, TACH.radius) : '');
      const angle = (shownRpm / maxRpm) * REVS.sweep - REVS.sweep / 2;
      const nextRpmTurn = `rotate(${angle.toFixed(1)}deg)`;
      if (nextRpmTurn !== rpmTurn) { revNeedle.style.transform = nextRpmTurn; rpmTurn = nextRpmTurn; }
      rpmArc?.setAttribute('d', shownRpm > 50 ? dialArc(REVS, 0, Math.min(shownRpm, maxRpm), maxRpm, REVS.radius) : '');
      text('speed', String(Math.floor(state.speed)));
      text('gear', String(state.gear));
      showGear(state.gear, true);
      const nextShift = state.car.shiftSpeeds[state.gear - 1];
      const shiftNow = state.transmission === 'manual' && !!nextShift && state.rpm >= state.car.shiftRpm * 0.96;
      el.tach.classList.toggle('shift-now', shiftNow);
      el.tach.classList.toggle('redzone', state.rpm >= redFrom);
      el.revs.classList.toggle('shift-now', shiftNow);
      el.revs.classList.toggle('redzone', state.rpm >= redFrom);
      const perfect = state.shiftFeedbackTime > 0 && state.shiftFeedback === 'TROCA PERFEITA';
      text('shift', perfect ? 'PERFECT SHIFT!' : shiftNow ? 'SHIFT UP!' : '');
      el.shift.classList.toggle('perfect', perfect);

      // Skill chain.
      const total = chainTotal(chain, state);
      const visible = chain.active || state.drifting;
      if (visible !== chainVisible) { el.chain.classList.toggle('on', visible); chainVisible = visible; }
      if (visible) {
        shownChain += (total - shownChain) * (1 - Math.exp(-10 * step));
        if (Math.abs(total - shownChain) < 1) shownChain = total;
        text('chainPoints', formatPoints(shownChain));
        if (chain.multiplier !== shownMult) { shownMult = chain.multiplier; restart(el.chainMult, 'bump'); }
        text('chainMult', `×${chain.multiplier % 1 ? chain.multiplier.toFixed(1) : chain.multiplier}`);
        setStyle(el.chainTimer, 'transform', `scaleX(${chainTimeLeft(chain, state).toFixed(3)})`);
        const degrees = Math.abs(state.slip * 180 / Math.PI);
        text('angle', `${Math.floor(degrees)}°`);
        // The marker rides a full-width layer moved by the compositor (R293: `left` laid the panel out every frame).
        setStyle(el.balanceRun, 'transform', `translateX(${clamp(degrees / 60 * 100, 0, 100).toFixed(1)}%)`);
        el.balance.classList.toggle('sweet', state.drifting && degrees >= 20 && degrees <= 45);
        el.balance.classList.toggle('danger', state.drifting && (degrees > 50 || Math.abs(state.lateral) > 6.6));
        const tier = String(Math.min(4, Math.floor(chain.multiplier / 2)));
        if (el.chain.dataset.tier !== tier) el.chain.dataset.tier = tier;
      } else shownChain = 0;

      // Style meter.
      if (chain.rank !== rankShown) showRank(chain.rank, rankShown);
      setStyle(el.styleMeter, 'transform', `scaleX(${clamp(styleProgress(chain), 0, 1).toFixed(3)})`);

      stepFeed(step);
      if (bankedTimer > 0) { bankedTimer -= step; if (bankedTimer <= 0) el.banked.classList.remove('show', 'lost'); }
    },
    onSkillEvent(event) {
      if (event.type === 'skill') enqueueFeed({ label: event.name, points: `+${formatPoints(event.points)}`, tone: event.category, value: event.points });
      else if (event.type === 'hype') enqueueFeed({ label: event.text, points: '', tone: `hype hype-${event.level}` });
      else if (event.type === 'chain-banked') {
        text('bankedLabel', `SKILL CHAIN · ${event.skills} ${event.skills === 1 ? 'SKILL' : 'SKILLS'}`);
        text('bankedPoints', `+${formatPoints(event.total)}`);
        el.banked.classList.remove('lost');
        restart(el.banked, 'show');
        bankedTimer = 1.8;
      } else if (event.type === 'chain-lost') {
        text('bankedLabel', 'CHAIN PERDIDA · LINHA QUEBRADA');
        text('bankedPoints', formatPoints(event.total));
        el.banked.classList.add('lost');
        restart(el.banked, 'show');
        bankedTimer = 1.5;
      }
    },
    note(message, tone = 'info') { enqueueFeed({ label: message, points: '', tone: tone === 'bad' ? 'bad' : 'note' }); },
    maneuver(name) { enqueueFeed({ label: name, points: '', tone: 'move' }); },
    flashChallenge() { restart(el.challenge, 'flash'); },
    checkpoint(bonusSeconds, stage, seconds = 2.8) {
      text('checkBonus', `+${bonusSeconds} s`);
      text('checkStage', stage);
      checkUntil = performance.now() + seconds * 1000;
      restart(el.check, 'pop');
    },
    nowPlaying(title, reading, seconds = 5) {
      text('npTitle', title);
      text('npReading', reading);
      nowPlayingUntil = performance.now() + seconds * 1000;
      el.np.classList.add('on');
    },
    drawMap(state, rival) { drawMinimap(mapContext, mapMask, state, rival ?? null); },
  };

  /** Rally-style call: grade 3 (tight) … 6 (flat out) from the corner radius. */
  function updateCorner(state: GameState, countdown: boolean): void {
    let distance = 70;
    let curve = 0;
    for (let ahead = 70; ahead <= 250; ahead += 15) {
      const next = getRoadSample(Math.min(TOTAL_DISTANCE, state.distance + ahead)).curvature;
      if (Math.abs(next) > Math.abs(curve)) { curve = next; distance = ahead; }
    }
    const straight = Math.abs(curve) < 0.0007;
    const right = curve > 0;
    el.cornerIcon.style.transform = straight ? 'rotate(-90deg)' : right ? '' : 'scaleX(-1)';
    const checking = performance.now() < checkUntil;
    if (nowPlayingUntil && performance.now() > nowPlayingUntil) { nowPlayingUntil = 0; el.np.classList.remove('on'); }
    el.check.classList.toggle('on', checking);
    el.corner.classList.toggle('hide', countdown || checking);
    el.corner.classList.toggle('straight', straight);
    const radius = 1 / Math.max(Math.abs(curve), 1e-5);
    const grade = radius < 300 ? 3 : radius < 420 ? 4 : radius < 650 ? 5 : 6;
    text('cornerDistance', straight ? 'PISTA LIVRE' : `${distance} M`);
    text('cornerText', straight ? 'RETA' : `${right ? 'DIREITA' : 'ESQUERDA'} ${grade}`);
    text('cornerGrade', straight ? '' : String(grade));
    // A new call pops in like a rally pace note.
    const key = countdown ? '' : straight ? 'S' : `${right ? 'R' : 'L'}${grade}`;
    if (key && key !== cornerKey) restart(el.corner, 'pop');
    cornerKey = key;
    const handling = getHandling(state.car.id);
    const gripSpeed = Math.sqrt(COMMON.understeerAssist * handling.gripAccel / Math.max(Math.abs(curve), 1e-4)) * 3.6;
    const drift = state.speed > gripSpeed + 8;
    el.corner.classList.toggle('drift', !straight && drift);
    text('cornerSpeed', straight ? 'ACELERE TUDO' : drift ? 'DRIFT!' : `${Math.round(Math.min(gripSpeed, 330) / 10) * 10} KM/H`);
  }
}

/** The HUD's light accent (hud.css --accent): player arrow and checkpoint rings on the radar. */
const MAP_ACCENT = '#4fdcff';

// The club circuit fits on one stationary map. Both dots refer to the same physical lap.
const lapMaps = new WeakMap<Track, { points: { x: number; z: number }[]; midX: number; midZ: number; span: number }>();
function drawLapMap(ctx: CanvasRenderingContext2D, width: number, height: number, lap: number, state: GameState, rival: MapRival | null) {
  let map = lapMaps.get(ROSSO_TRACK);
  if (!map) {
    const points = [], sample = createFlatSample();
    for (let s = 0; s < lap; s += 4) {
      ROSSO_TRACK.sampleInto(s, sample);
      points.push({ x: sample.x, z: sample.z });
    }
    const xs = points.map(p => p.x), zs = points.map(p => p.z);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    map = { points, midX: (x0 + x1) / 2, midZ: (z0 + z1) / 2, span: Math.max(x1 - x0, z1 - z0) };
    lapMaps.set(ROSSO_TRACK, map);
  }
  const scale = (Math.min(width, height) - 28) / map.span;
  const screenX = (z: number) => width / 2 - (z - map.midZ) * scale;
  const screenY = (x: number) => height / 2 + (x - map.midX) * scale;
  ctx.beginPath();
  for (const [i, p] of map.points.entries()) {
    if (!i) ctx.moveTo(screenX(p.z), screenY(p.x));
    else ctx.lineTo(screenX(p.z), screenY(p.x));
  }
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#15161a'; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = '#f8e8d4'; ctx.lineWidth = 2.8; ctx.stroke();
  const line = map.points[0];
  ctx.fillStyle = '#ffb246'; ctx.fillRect(screenX(line.z) - 2, screenY(line.x) - 6, 4, 12);
  for (const car of [rival, { distance: state.distance, color: '#ffffff' }]) {
    if (!car) continue;
    const pos = getRoadSample(car.distance).position;
    ctx.beginPath(); ctx.arc(screenX(pos.z), screenY(pos.x), 5.2, 0, Math.PI * 2);
    ctx.fillStyle = car.color; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = '#1c1a18'; ctx.stroke();
  }
}

function drawMinimap(ctx: CanvasRenderingContext2D, mask: HTMLCanvasElement, state: GameState, rival: MapRival | null = null): void {
  const { width, height } = ctx.canvas;
  const cx = width / 2, cy = height * 0.6, scale = 0.2;
  ctx.clearRect(0, 0, width, height);
  if (ROSSO_TRACK.lapLength) return drawLapMap(ctx, width, height, ROSSO_TRACK.lapLength, state, rival);
  const current = getRoadSample(state.distance);
  const forward = current.forward;
  const right = current.right;
  const sample = createFlatSample();
  const project = (distance: number) => {
    ROSSO_TRACK.sampleInto(distance, sample);
    const x = sample.x - current.position.x, y = sample.y - current.position.y, z = sample.z - current.position.z;
    return { x: cx + (x * right.x + z * right.z) * scale, y: cy - (x * forward.x + y * forward.y + z * forward.z) * scale };
  };
  const behind: { x: number; y: number }[] = [];
  const ahead: { x: number; y: number }[] = [];
  for (let offset = -220; offset <= 0; offset += 12) behind.push(project(Math.max(0, state.distance + offset)));
  for (let offset = 0; offset <= 760; offset += 12) ahead.push(project(Math.min(TOTAL_DISTANCE, state.distance + offset)));
  const stroke = (points: { x: number; y: number }[], lineWidth: number, color: string) => {
    ctx.beginPath();
    points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  ctx.lineJoin = ctx.lineCap = 'round';
  // Minimalist: a thin light line for the route, the driven part dimmer.
  stroke(behind, 3, 'rgba(255,255,255,.32)');
  stroke(ahead, 3.2, 'rgba(255,255,255,.92)');
  // Checkpoints and the finish ahead.
  for (const stage of STAGES) {
    const offset = stage.end - state.distance;
    if (offset < 0 || offset > 760) continue;
    const point = project(stage.end);
    ctx.beginPath(); ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#0c0e12'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = MAP_ACCENT; ctx.stroke();
    ctx.beginPath(); ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // The duel rival: a dot in its colour on the route (held at the edge of the map when it is out of range).
  if (rival) {
    const offset = clamp(rival.distance - state.distance, -220, 760);
    const point = project(clamp(state.distance + offset, 0, TOTAL_DISTANCE));
    const x = clamp(point.x + rival.lateral * 0.5, 8, width - 8), y = clamp(point.y, 8, height - 8);
    ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = rival.color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(8,10,14,.9)'; ctx.stroke();
  }
  // Player arrow.
  // Player: a plain white arrow with a thin dark edge (Forza Horizon style, no glow).
  ctx.save(); ctx.translate(cx + state.lateral * 0.5, cy); ctx.rotate(state.yawOffset);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8); ctx.lineTo(0, 3.5); ctx.lineTo(-7.5, 8); ctx.closePath();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,14,.85)'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
}

/** The map's edge fade is the same on every draw. Bake both gradients when creating the HUD. */
function createMapMask(width: number, height: number): HTMLCanvasElement {
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = height;
  const ctx = mask.getContext('2d', { willReadFrequently: true })!;
  const edge = width * 0.1;
  const fadeX = ctx.createLinearGradient(0, 0, width, 0);
  fadeX.addColorStop(0, 'rgba(0,0,0,0)'); fadeX.addColorStop(edge / width, 'rgba(0,0,0,1)');
  fadeX.addColorStop(1 - edge / width, 'rgba(0,0,0,1)'); fadeX.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fadeX;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'destination-in';
  const fadeY = ctx.createLinearGradient(0, 0, 0, height);
  fadeY.addColorStop(0, 'rgba(0,0,0,0)'); fadeY.addColorStop(edge / height, 'rgba(0,0,0,1)');
  fadeY.addColorStop(1 - edge / height, 'rgba(0,0,0,1)'); fadeY.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fadeY;
  ctx.fillRect(0, 0, width, height);
  return mask;
}
