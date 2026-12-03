/**
 * Race HUD: Wangan-style cabinet gauges with the Miami arcade palette, plus the drift skill chain.
 *
 * Layout (kept off the car, which sits low in the middle of the frame):
 * - top-left: stage line (stage, route progress with checkpoints, distance), challenge, corner sign;
 * - top-centre: TIME, and under it the skill chain (Forza Horizon-style): chain points and multiplier counting
 *   up, the bank timer, the drift balance bar (angle in the sweet zone), the skill feed ("GEAR DRIFT +200",
 *   "NEAR MISS +250"): one line that replaces itself. Now and then a short hype line ("YOU ARE VERY COOL!")
 *   takes that line over for a moment, then the techniques come back. Small race notes (line broken, back on
 *   track) show discreetly in the same line;
 * - top-right: SCORE, under it the style rank (D DRIFTER → SSS) with its colour and effects per rank;
 * - bottom-left: route map; bottom-right: analogue tachometer with the digital speed and the gear.
 */
import { STAGES, TOTAL_DISTANCE, type GameState } from '../game';
import { getRoadSample } from '../track';
import { COMMON, getHandling } from '../physics/handling';
import { STYLE_RANKS, chainTimeLeft, chainTotal, styleProgress, type SkillChain, type SkillEvent } from '../skills';

export interface RaceHud {
  /** Builds the gauges for this car (tachometer scale and red zone). */
  setCar(state: GameState): void;
  reset(): void;
  update(state: GameState, chain: SkillChain, dt: number, options: { countdown: boolean }): void;
  onSkillEvent(event: SkillEvent): void;
  /** Discreet race note in the feed (tone: info / good / bad). */
  note(text: string, tone?: 'info' | 'good' | 'bad'): void;
  /** Challenge completed flash. */
  flashChallenge(): void;
  /** Checkpoint card with the bonus time and the new stage, shown for a moment in place of the corner sign. */
  checkpoint(bonusSeconds: number, stage: string, seconds?: number): void;
  drawMap(state: GameState): void;
}

interface FeedLine { label: string; points: string; tone: string }

const formatPoints = (value: number) => Math.round(value).toLocaleString('pt-BR');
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
    <div class="rh-route-cap"><span data-k="distance">0,00 KM</span><span data-k="checkpoint">CHECKPOINT 3,5 KM</span></div>
  </div>
  <div class="rh-challenge" data-k="challenge">
    <div class="rh-challenge-top"><span>MISSÃO · 課題</span><b data-k="challengeCount">00</b></div>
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
  <div class="rh-time" data-k="timePanel"><small>TIME</small><div><span data-k="time">85</span><em data-k="timeDec">.00</em></div></div>
  <div class="rh-chain" data-k="chain">
    <div class="rh-chain-top"><strong data-k="chainPoints">0</strong><span class="rh-mult" data-k="chainMult">×1</span></div>
    <div class="rh-chain-timer"><span data-k="chainTimer"></span></div>
    <div class="rh-balance" data-k="balance"><i class="rh-zone"></i><b data-k="balanceMarker"></b><span>ÂNGULO <em data-k="angle">0°</em></span></div>
  </div>
  <ol class="rh-feed" data-k="feed" aria-live="polite"></ol>
  <div class="rh-banked" data-k="banked"><small data-k="bankedLabel">SKILL CHAIN</small><strong data-k="bankedPoints"></strong></div>
  <div class="rh-score"><small>SCORE</small><strong data-k="score">000000</strong></div>
  <div class="rh-style" data-k="style">
    <div class="rh-style-letter" data-k="styleLetter">D</div>
    <div class="rh-style-name" data-k="styleName">DRIFTER</div>
    <div class="rh-style-meter"><span data-k="styleMeter"></span></div>
  </div>
  <div class="rh-map"><canvas id="minimap" width="240" height="240" aria-label="Mapa do trecho"></canvas></div>
  <div class="rh-tach" data-k="tach">
    <svg viewBox="0 0 280 280" data-k="tachSvg" aria-hidden="true"></svg>
    <div class="rh-tach-readout">
      <strong data-k="speed">0</strong><small>km/h</small>
      <div class="rh-gear"><b data-k="gear">1</b><span data-k="trans">MT</span></div>
    </div>
    <div class="rh-shift" data-k="shift"></div>
  </div>`;

/** Tachometer geometry: 0 rpm at 225°, max at −45° (clockwise sweep of 270°). */
const TACH = { cx: 140, cy: 140, radius: 118, start: 225, sweep: 270 };

export function createHud(root: HTMLElement): RaceHud {
  root.className = 'rh hidden';
  root.setAttribute('aria-label', 'Painel da corrida');
  root.innerHTML = MARKUP;
  const el = Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-k]')).map(node => [node.dataset.k!, node])) as Record<string, HTMLElement>;
  const map = root.querySelector<HTMLCanvasElement>('#minimap')!;
  const mapContext = map.getContext('2d')!;
  const text = (key: string, value: string) => { if (el[key].textContent !== value) el[key].textContent = value; };
  const challengeSegments = Array.from({ length: 12 }, () => el.challengeSeg.appendChild(document.createElement('i')));

  let maxRpm = 9000;
  let needle: SVGLineElement | null = null;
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
  /** Feed line queue: each line stays at least `hold` seconds before the next one replaces it. */
  const feedQueue: FeedLine[] = [];
  let feedHold = 0;
  let feedLife = 0;
  let feedCurrent: HTMLLIElement | null = null;

  function polar(rpm: number, radius: number): [number, number] {
    const angle = (TACH.start - (rpm / maxRpm) * TACH.sweep) * Math.PI / 180;
    return [TACH.cx + Math.cos(angle) * radius, TACH.cy - Math.sin(angle) * radius];
  }

  function arc(fromRpm: number, toRpm: number, radius: number): string {
    const [x0, y0] = polar(fromRpm, radius);
    const [x1, y1] = polar(toRpm, radius);
    const large = (toRpm - fromRpm) / maxRpm * TACH.sweep > 180 ? 1 : 0;
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${radius} ${radius} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }

  function buildTach(redline: number): void {
    maxRpm = Math.ceil((redline + 800) / 1000) * 1000;
    redFrom = redline - 400;
    const parts: string[] = [
      `<circle cx="140" cy="140" r="134" fill="rgba(255,255,255,.07)" stroke="rgba(255,255,255,.4)" stroke-width="2"/>`,
      `<path d="${arc(0, maxRpm, TACH.radius)}" fill="none" stroke="rgba(255,255,255,.13)" stroke-width="6"/>`,
      `<path d="${arc(redFrom, maxRpm, TACH.radius)}" fill="none" stroke="#ff3b3b" stroke-opacity=".8" stroke-width="6"/>`,
      `<path data-rpm-arc d="" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="butt"/>`,
    ];
    for (let rpm = 0; rpm <= maxRpm; rpm += 500) {
      const major = rpm % 1000 === 0;
      const red = rpm >= redFrom;
      const [x0, y0] = polar(rpm, TACH.radius - 8);
      const [x1, y1] = polar(rpm, TACH.radius - (major ? 20 : 14));
      parts.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${red ? '#ff3b3b' : '#ffffff'}" stroke-opacity="${major ? 0.9 : 0.45}" stroke-width="${major ? 3 : 1.5}"/>`);
      if (major) {
        const [tx, ty] = polar(rpm, TACH.radius - 36);
        parts.push(`<text x="${tx.toFixed(1)}" y="${(ty + 6).toFixed(1)}" text-anchor="middle" class="rh-tach-num${red ? ' red' : ''}">${rpm / 1000}</text>`);
      }
    }
    parts.push(`<text x="140" y="214" text-anchor="middle" class="rh-tach-unit">RPM ×1000</text>`);
    parts.push(`<line data-needle x1="140" y1="140" x2="140" y2="30" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>`);
    parts.push(`<circle cx="140" cy="140" r="7" fill="#0c0e12" stroke="rgba(255,255,255,.7)" stroke-width="2"/>`);
    (el.tachSvg as unknown as SVGSVGElement).innerHTML = parts.join('');
    needle = el.tachSvg.querySelector<SVGLineElement>('[data-needle]');
  }

  function restart(node: HTMLElement, className: string): void {
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
  }

  function enqueueFeed(line: FeedLine): void {
    feedQueue.push(line);
    // Never fall behind the action: drop the oldest plain skills when lines pile up (hype lines always show).
    while (feedQueue.length > 3) {
      const skip = feedQueue.findIndex(item => !item.tone.startsWith('hype'));
      if (skip < 0) break;
      feedQueue.splice(skip, 1);
    }
  }

  function showFeed(line: FeedLine): void {
    const item = document.createElement('li');
    item.className = `rh-feed-item ${line.tone}`;
    const name = document.createElement('b');
    name.textContent = line.label;
    item.append(name);
    if (line.points) {
      const value = document.createElement('em');
      value.textContent = line.points;
      item.append(value);
    }
    if (feedCurrent) {
      const previous = feedCurrent;
      previous.classList.add('replaced');
      window.setTimeout(() => previous.remove(), 160);
    }
    el.feed.prepend(item);
    feedCurrent = item;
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
      window.setTimeout(() => done.remove(), 360);
      feedCurrent = null;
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
      buildTach(state.car.redline);
      text('trans', state.transmission === 'manual' ? 'MT' : 'AT');
    },
    reset() {
      shownChain = 0; shownScore = 0; shownMult = 1; chainVisible = false; rankShown = -2; bankedTimer = 0;
      feedQueue.length = 0; feedCurrent = null; feedHold = 0; feedLife = 0;
      el.feed.replaceChildren();
      el.chain.classList.remove('on');
      el.style.classList.remove('on', 'up', 'down');
      el.banked.classList.remove('show', 'lost');
      // The circuit may have changed since the last race: stage count and checkpoint ticks.
      text('stageCount', `/${STAGES.length}`);
      el.route.querySelectorAll('i').forEach(tick => tick.remove());
      el.route.querySelector('[data-k="routeFill"]')?.insertAdjacentHTML('afterend', stageMarkers());
    },
    update(state, chain, dt, options) {
      const step = Math.min(Math.max(dt, 0), 0.1);
      // Stage line.
      const stage = STAGES[state.stageIndex];
      text('stageNo', String(state.stageIndex + 1));
      text('stageName', stage.name.toUpperCase());
      text('stageJp', stage?.jp ?? '');
      text('distance', `${(state.distance / 1000).toFixed(2).replace('.', ',')} / ${(TOTAL_DISTANCE / 1000).toFixed(1).replace('.', ',')} KM`);
      const remaining = Math.max(0, stage.end - state.distance);
      text('checkpoint', `${state.stageIndex === STAGES.length - 1 ? 'GOAL' : 'CHECKPOINT'} ${(remaining / 1000).toFixed(1).replace('.', ',')} KM`);
      const progress = clamp(state.distance / TOTAL_DISTANCE, 0, 1) * 100;
      el.routeFill.style.width = `${progress}%`;
      el.routeCar.style.left = `${progress}%`;
      // Time.
      text('time', String(Math.max(0, Math.floor(state.timeLeft))).padStart(2, '0'));
      text('timeDec', `.${Math.floor((state.timeLeft % 1) * 100).toString().padStart(2, '0')}`);
      el.timePanel.classList.toggle('urgent', state.timeLeft < 10);
      // Score (counts up).
      shownScore += (state.score - shownScore) * (1 - Math.exp(-8 * step));
      if (Math.abs(state.score - shownScore) < 1) shownScore = state.score;
      text('score', String(Math.round(shownScore)).padStart(6, '0'));
      // Challenge.
      const challenge = state.challenge;
      const done = Math.min(challenge.target, challenge.progress);
      text('challengeTitle', challenge.title);
      text('challengeText', challenge.description);
      text('challengeCount', String(state.challengesCompleted).padStart(2, '0'));
      const decimals = challenge.unit === 's' ? 1 : 0;
      text('challengeValue', `${done.toFixed(decimals).replace('.', ',')} / ${challenge.target.toLocaleString('pt-BR', { maximumFractionDigits: decimals })} ${challenge.unit}`);
      const lit = Math.round(done / challenge.target * challengeSegments.length);
      challengeSegments.forEach((segment, index) => segment.classList.toggle('lit', index < lit));
      el.challenge.classList.toggle('complete', challenge.complete);
      // Corner sign.
      updateCorner(state, options.countdown);
      // Tachometer.
      shownRpm += (state.rpm - shownRpm) * (1 - Math.exp(-18 * step));
      const angle = (shownRpm / maxRpm) * TACH.sweep - TACH.sweep / 2;
      needle?.setAttribute('transform', `rotate(${angle.toFixed(1)} 140 140)`);
      el.tachSvg.querySelector('[data-rpm-arc]')?.setAttribute('d', shownRpm > 50 ? arc(0, Math.min(shownRpm, maxRpm), TACH.radius) : '');
      text('speed', String(Math.floor(state.speed)));
      text('gear', String(state.gear));
      const nextShift = state.car.shiftSpeeds[state.gear - 1];
      const shiftNow = state.transmission === 'manual' && !!nextShift && state.rpm >= state.car.shiftRpm * 0.96;
      el.tach.classList.toggle('shift-now', shiftNow);
      el.tach.classList.toggle('redzone', state.rpm >= redFrom);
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
        el.chainTimer.style.transform = `scaleX(${chainTimeLeft(chain, state).toFixed(3)})`;
        const degrees = Math.abs(state.slip * 180 / Math.PI);
        text('angle', `${Math.floor(degrees)}°`);
        el.balanceMarker.style.left = `${clamp(degrees / 60 * 100, 0, 100)}%`;
        el.balance.classList.toggle('sweet', state.drifting && degrees >= 20 && degrees <= 45);
        el.balance.classList.toggle('danger', state.drifting && (degrees > 50 || Math.abs(state.lateral) > 6.6));
        el.chain.dataset.tier = String(Math.min(4, Math.floor(chain.multiplier / 2)));
      } else shownChain = 0;

      // Style meter.
      if (chain.rank !== rankShown) showRank(chain.rank, rankShown);
      el.styleMeter.style.transform = `scaleX(${clamp(styleProgress(chain), 0, 1).toFixed(3)})`;

      stepFeed(step);
      if (bankedTimer > 0) { bankedTimer -= step; if (bankedTimer <= 0) el.banked.classList.remove('show', 'lost'); }
    },
    onSkillEvent(event) {
      if (event.type === 'skill') enqueueFeed({ label: event.name, points: `+${formatPoints(event.points)}`, tone: event.category });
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
    flashChallenge() { restart(el.challenge, 'flash'); },
    checkpoint(bonusSeconds, stage, seconds = 2.8) {
      text('checkBonus', `+${bonusSeconds} s`);
      text('checkStage', stage);
      checkUntil = performance.now() + seconds * 1000;
      restart(el.check, 'pop');
    },
    drawMap(state) { drawMinimap(mapContext, map, state); },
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

function drawMinimap(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, state: GameState): void {
  const width = canvas.width, height = canvas.height;
  const cx = width / 2, cy = height * 0.6, scale = 0.2;
  ctx.clearRect(0, 0, width, height);
  const current = getRoadSample(state.distance);
  const forward = current.forward;
  const right = current.right;
  const project = (distance: number) => {
    const next = getRoadSample(distance).position.sub(current.position);
    return { x: cx + next.dot(right) * scale, y: cy - next.dot(forward) * scale };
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
  // Road casing, then the route: driven part grey, the way ahead white.
  stroke([...behind, ...ahead], 13, 'rgba(255,255,255,.1)');
  stroke(behind, 5, 'rgba(255,255,255,.3)');
  stroke(ahead, 5, 'rgba(255,255,255,.88)');
  // Checkpoints and the finish ahead.
  for (const stage of STAGES) {
    const offset = stage.end - state.distance;
    if (offset < 0 || offset > 760) continue;
    const point = project(stage.end);
    ctx.beginPath(); ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#0c0e12'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = MAP_ACCENT; ctx.stroke();
    ctx.beginPath(); ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // Player arrow.
  // Player: a plain white arrow with a thin dark edge (Forza Horizon style, no glow).
  ctx.save(); ctx.translate(cx + state.lateral * 0.5, cy); ctx.rotate(state.yawOffset);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8); ctx.lineTo(0, 3.5); ctx.lineTo(-7.5, 8); ctx.closePath();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,14,.85)'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore();
  // Soft round edge.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(width / 2, height / 2, width * 0.36, width / 2, height / 2, width * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
