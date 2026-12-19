/**
 * Duel HUD (R205), laid over the race HUD in the OUTRUN and the POINT-TO-POINT (styles: src/styles/battle.css).
 *
 * - Top band, as in the highway duels of the genre: the player's name and orange SP bar on the left, the
 *   rival's green bar and name on the right (no small faces on the bars since R219: the rival's face lives in its
 *   box), and between them a seven-segment counter with the gap in
 *   metres (▲ ahead, ▼ behind). The POINT-TO-POINT has no bars on top (R300, see below).
 * - The rival's box (R213) at the right, under the SP bar: a big face that keeps changing expression (crossfade and
 *   a little pop on each change), the background colour of its mood (calm, ahead, dominant, close fight, behind,
 *   on the brink; pulsing when it is losing), RIVAL, the nickname, the name and the car. src/battle/mood.ts decides
 *   the faces. It sits wholly under the SP bar (R225). Faces change with the arcade cut (R222); the portrait moves
 *   with the reaction (shake, scare, jolt, swagger, hops, shiver, rage…; R224) and a manga mark pops on it with the
 *   anime stings (vein, sweat drop, exclamation, sparkle, notes, gloom lines; R226). Since R234 an effect layer
 *   over the portrait plays each reaction's effect (impact ring, glass crack, glitch, lightning, sparkles,
 *   afterimages, speed lines, screentone, wind, gloom) and an ambience behind and over it follows the mood: a gold
 *   aura when dominant, purple with rising sparkles while it taunts or shows off (R236), flames when furious, a
 *   heartbeat on the brink, faint speed lines in a close fight.
 * - REMAIN DISTANCE at the bottom left, in seven segments, over the gearbox and the map (OUTRUN).
 * - POINT-TO-POINT (R300), in the spirit of the highway arcade machines with an own drawing: the player's position
 *   in the duel at the top left (1/2 or 2/2 in big slanted numerals, following the lead with the rules' 0.5 m
 *   tolerance), both cars on a course line divided by checkpoints, the player's distance to the goal and TOTAL TIME under them; at the top
 *   right, over the rival's box, the ADVANTAGE in metres (▲ ahead, ▼ behind). No SP bars, no tug of war, and no
 *   REMAIN DISTANCE at the bottom (the distance shows once).
 * - The top (R250): two thin bars, the player's from the left up to "SP" in the middle and the rival's from there to
 *   the right, each emptying toward its outer end; the names under them and the gap counter over the "SP".
 * - The rival on screen (R248): a big R over a gold V-chevron above its car, or an arrow at the edge with the distance.
 * - Calls: who leads, SP low, FINAL STRETCH, the rival's start, and "SP −8" jumping off a bar. (The slipstream shows
 *   as the DRAFTING counter, src/ui/draftMeter.ts, in every mode since R292.)
 * - The rival's words (R229, R230; src/ui/rivalTalk.ts): the crash cut-in at the left (its big face and a mocking
 *   line) and its phone under its box (ringing, typing, the bubbles).
 * The race HUD hides its TIME, missions, checkpoints, stage line and score while this is on (`data-game`).
 */
import { raceLap, RACE_LAPS } from '../tracks/closedCircuit';
import { STAGES, TOTAL_DISTANCE } from '../stages';
import { BATTLE, spShare, type BattleRule, type BattleState } from '../battle/rules';
import { faceBox, setFaceExpression } from '../battle/faces';
import { MOOD_STYLE, type AnimeSting, type BoxVfx, type MoodView } from '../battle/mood';
import type { PhaseState } from '../battle/phase';
import type { PassStyle } from '../battle/talk';
import { createRivalPhone, createTauntCutIn, type PhoneSound, type TalkSpeaker } from './rivalTalk';
import { routeCheckpoints } from './routeProgress';
import { PACK_COLORS, type PackRace } from '../battle/packRace';

/** The rival box's nick: 21px in battle.css, and the smallest a long one may shrink to (R340). */
const NICK_BASE_PX = 21;
const NICK_MIN_PX = 14;
const MARKER_STAGGER = [0, -1, 1, -2, 2];
const PASS_WORDS: Record<PassStyle, readonly string[]> = {
  speed: ['ビュン', 'ズバッ', 'ゴォッ', 'シュン'],
  drift: ['ギャッ', 'ギュルッ', 'ザザッ'],
  two: ['ヒュッ', 'スッ', 'バシュッ'],
};

export interface BattleHudDriver { id: string; name: string; nick?: string; color?: string; car?: string; nickJp?: string }

export interface RivalMarker {
  /** Screen position (0..1 of the viewport) of the point over the rival's roof. */
  x: number;
  y: number;
  /** In front of the camera and inside the frame. */
  onScreen: boolean;
  /** Metres to the rival (along the road; negative behind). */
  distance: number;
}

export interface BattleHudView {
  battle: BattleState | null;
  phase: PhaseState;
  /** Rival distance − player distance (m). */
  gap: number;
  /** Metres to the actual finish while both cars drive up to the start line. */
  approachLeft?: number;
  marker: RivalMarker | null;
  pack?: { race: PackRace | null; rivals: readonly { distance: number; gap: number; marker: RivalMarker | null }[] };
}

export interface BattleHud {
  show(rule: BattleRule, player: BattleHudDriver, rival: BattleHudDriver, courseStart: number, pack?: readonly BattleHudDriver[]): void;
  hide(): void;
  update(view: BattleHudView, dt: number): void;
  rivalPass(style: PassStyle, side: 'left' | 'right'): void;
  spHit(car: 0 | 1, amount: number): void;
  /** The rival's face and mood this frame (R213). */
  mood(view: MoodView): void;
  /** The crash cut-in (R229): its big face with `expression` and the line, for `seconds`. */
  taunt(line: string, expression: string, seconds: number): void;
  /** A phone message (R230): one or more bubbles. */
  phone(messages: readonly string[]): void;
  /** Run the cut-in and the phone on the game's clock (0 while paused or in the crash shot). */
  talk(dt: number): void;
  /** What is up now (debug and tests). */
  readonly talking: { taunt: string | null; phone: string[] | null };
}

export interface BattleHudSounds {
  type(): void;
  phone(cue: PhoneSound): void;
}

const pad = (value: number, size: number) => String(Math.max(0, Math.round(value))).padStart(size, '!');
/** Kilometres in the seven-segment face: 12.3, or !3.4 (the "!" is a blank digit), --.- before the duel. */
const kmText = (km: number | null) => km === null ? '--.-' : km >= 10 ? km.toFixed(1) : `!${km.toFixed(1)}`;
/** Total time as the arcade boards write it: 0'31"35 (minutes, seconds, hundredths). */
export const raceTime = (seconds: number) => {
  const hundredths = Math.max(0, Math.floor(seconds * 100 + 1e-6)); // 31.35 s is 3134.99… hundredths in binary
  return `${Math.floor(hundredths / 6000)}'${String(Math.floor(hundredths / 100) % 60).padStart(2, '0')}"${String(hundredths % 100).padStart(2, '0')}`;
};

/** Distance along the scored course, including starts away from the track's origin. */
export function courseMarker(battle: BattleState | null, car: 0 | 1): string {
  if (!battle || battle.length <= 0) return '0%';
  const fraction = (battle.previous[car] - battle.start) / battle.length;
  return (100 * Math.max(0, Math.min(1, fraction))).toFixed(1) + '%';
}

/** Manga marks (R226), original line drawings (viewBox 40 × 40). */
const MANGA_MARK: Record<AnimeSting, string> = {
  // Anger: the cross-shaped vein.
  anger: '<svg viewBox="0 0 40 40"><g fill="none" stroke-linecap="round" stroke-width="5"><path d="M8 15q7 1 8-7M24 8q1 7 8 8M32 24q-7 1-8 8M16 32q-1-7-8-8"/></g></svg>',
  // Sweat: a big drop sliding down.
  sweat: '<svg viewBox="0 0 40 40"><path d="M20 4C14 15 10 21 10 27a10 10 0 0 0 20 0c0-6-4-12-10-23z"/><path class="hi" d="M15 26q0-4 3-8" fill="none" stroke-width="2.5" stroke-linecap="round"/></svg>',
  // Panic: two drops and the wobble lines.
  panic: '<svg viewBox="0 0 40 40"><path d="M12 6c-4 7-6 11-6 14a6 6 0 0 0 12 0c0-3-2-7-6-14zM29 14c-3 5-4 8-4 10a4.5 4.5 0 0 0 9 0c0-2-1-5-5-10z"/><path class="ln" d="M4 34q4-3 8 0t8 0 8 0 8 0" fill="none" stroke-width="2.5" stroke-linecap="round"/></svg>',
  // Surprise: the exclamation with the burst lines.
  surprise: '<svg viewBox="0 0 40 40"><path d="M17 5h7l-1.5 20h-4z"/><circle cx="20.5" cy="31.5" r="3.5"/><g class="ln" fill="none" stroke-width="2.5" stroke-linecap="round"><path d="M7 9l4 4M34 9l-4 4M5 22h5M36 22h-5"/></g></svg>',
  // Shock: the jagged double exclamation.
  shock: '<svg viewBox="0 0 40 40"><path d="M7 4h7l-1.5 21h-4zM24 4h7l-1.5 21h-4z"/><circle cx="10.5" cy="32" r="3.5"/><circle cx="27.5" cy="32" r="3.5"/></svg>',
  // Sparkle: a four-point twinkle and a small one.
  sparkle: '<svg viewBox="0 0 40 40"><path d="M16 2l3 11 11 3-11 3-3 11-3-11-11-3 11-3z"/><path d="M32 22l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5z"/></svg>',
  // Laugh: two notes bouncing.
  laugh: '<svg viewBox="0 0 40 40"><path d="M14 6v18.5A5 5 0 1 0 17 29V12l10-3v12.5A5 5 0 1 0 30 26V4z"/></svg>',
  // Despair: the gloom lines over the head.
  despair: '<svg viewBox="0 0 40 40"><g class="ln" fill="none" stroke-width="2.5" stroke-linecap="round"><path d="M6 4v18M12 4v26M18 4v14M24 4v24M30 4v16M36 4v22"/></g></svg>',
};

/** The four-point star of the effects (R234). */
const STAR = '<svg viewBox="0 0 40 40"><path d="M20 0l4.2 15.8L40 20l-15.8 4.2L20 40l-4.2-15.8L0 20l15.8-4.2z"/></svg>';
const CRACK = 'M62 38L48 18 52 3M62 38 86 25 99 30M62 38 81 60 97 63M62 38 58 66 44 84 47 99M62 38 34 46 14 40 1 47M48 18 35 13M81 60 78 79M34 46 27 63M58 66 70 82';

/** The effects' art (original, R234): drawn over the portrait, removed after `VFX_TIME` ms. */
const VFX_ART: Record<BoxVfx, string> = {
  impact: '<b></b>',
  crack: `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ck-s" d="${CRACK}"/><path class="ck-l" d="${CRACK}"/><circle cx="62" cy="38" r="3.5"/></svg>`,
  glitch: '<b></b><b></b>',
  bolt: '<svg class="bolt-l" viewBox="0 0 30 100"><path d="M19 0 7 42h9L4 100l23-62h-10L25 0z"/></svg><svg class="bolt-r" viewBox="0 0 30 100"><path d="M19 0 7 42h9L4 100l23-62h-10L25 0z"/></svg>',
  sparkle: [[-14, -12, 0, 1], [96, -16, 0.08, 0.8], [108, 58, 0.16, 1.1], [-20, 78, 0.22, 0.75], [52, 104, 0.12, 0.9]]
    .map(([x, y, d, s]) => `<b style="--x:${x}%;--y:${y}%;--d:${d}s;--s:${s}">${STAR}</b>`).join(''),
  ghost: '',
  speedlines: '',
  halftone: '',
  wind: '<b></b><b></b><b></b><b></b>',
  gloom: '',
};
const VFX_TIME: Record<BoxVfx, number> = { impact: 650, crack: 1500, glitch: 900, bolt: 750, sparkle: 1300, ghost: 750, speedlines: 1100, halftone: 950, wind: 1000, gloom: 1700 };

function rivalMarkerArt(suffix = ''): string {
  return `<svg viewBox="0 -12 64 86" aria-hidden="true" style="--marker-letter-fill:url(#bhm-r${suffix});--marker-arrow-fill:url(#bhm-v${suffix})">
    <defs><linearGradient id="bhm-r${suffix}" x2="0" y2="1"><stop stop-color="var(--marker-letter-light, #fff0ff)"/><stop offset=".42" stop-color="var(--marker-letter, #ff65ad)"/><stop offset=".56" stop-color="var(--marker-letter-mid, #e42275)"/><stop offset="1" stop-color="var(--marker-letter-dark, #8c124f)"/></linearGradient>
    <linearGradient id="bhm-v${suffix}" x2="0" y2="1"><stop stop-color="#fff6b1"/><stop offset=".5" stop-color="#ffcf36"/><stop offset="1" stop-color="#de7900"/></linearGradient></defs>
    <g class="bhm-float"><text class="bhm-r" x="32" y="21">R</text>
      <path class="bhm-v" d="M3 35h13l16 17 16-17h13L32 69z"/><path class="bhm-d" d="M32 33l9 9-9 9-9-9z"/>
      <path class="bhm-glint" d="m19 -10 2.4 6.4L30 -1l-8.6 2.2L19 8l-2.2-6.8L8 -1l8.8-2.6z"/>
    </g></svg>`;
}

function rivalMarkerScale(distance: number): number {
  return Math.max(.82, Math.min(1, 85 / Math.max(1, Math.abs(distance))));
}

export function createBattleHud(hud: HTMLElement, sounds?: BattleHudSounds): BattleHud {
  const root = document.createElement('div');
  root.className = 'bh hidden';
  root.innerHTML = `
    <div class="bh-top">
      <div class="bh-bar bh-bar-player"><i data-k="playerFill"></i></div>
      <div class="bh-mid">
        <div class="bh-counter"><small data-k="counterLabel">DISTANCE</small><div class="bh-seg"><span class="bh-ghost">888</span><span data-k="counter">!!0</span></div><em data-k="arrow"></em></div>
        <b class="bh-sp">SP</b>
      </div>
      <div class="bh-bar bh-bar-rival"><i data-k="rivalFill"></i></div>
      <b class="bh-name bh-name-player" data-k="playerName"></b>
      <b class="bh-name bh-name-rival" data-k="rivalName"></b>
    </div>
    <div class="bh-rbox" data-k="rbox">
      <div class="bh-rbox-info"><small><em data-k="rboxJp"></em>RIVAL</small><b data-k="rboxNick"></b><span data-k="rboxName"></span><span class="bh-rbox-car" data-k="rboxCar"></span><i class="bh-rbox-mood" data-k="rboxMood"></i></div>
      <div class="bh-rbox-face" data-k="rboxFace"><div class="bh-rbox-fx" data-k="rboxFx"></div><div class="bh-rbox-mark" data-k="rboxMark"></div></div>
    </div>
    <div class="bh-remain"><small>REMAIN DISTANCE</small><div class="bh-seg"><span class="bh-ghost">88.8</span><span data-k="remain">!0.0</span></div><em>km</em></div>
    <div class="bh-pos" data-k="pos">
      <div class="bh-pos-rank" data-k="posRank"><b data-k="posValue">-</b><span>/2</span></div>
      <div class="bh-route" data-k="duelRoute" role="group" aria-label="Posições no trajeto">
        <span class="bh-route-fill" aria-hidden="true"></span>
        <span class="bh-route-checkpoints" data-k="duelCheckpoints" aria-hidden="true"></span>
        <span class="bh-route-pin bh-route-rival" data-k="routeRival" aria-label="Rival"><b>R</b></span>
        <span data-k="packPins" class="bh-pack-pins"></span>
        <span class="bh-route-pin bh-route-player" data-k="routePlayer" aria-label="Jogador 1"><b>P1</b></span>
      </div>
      <div class="bh-pos-km"><i data-k="posBar"></i><div class="bh-seg"><span class="bh-ghost">88.8</span><span data-k="posKm">!0.0</span></div><em data-k="posUnit">km</em></div>
      <div class="bh-pos-time"><small>TOTAL TIME</small><b data-k="posTime">0'00"00</b></div>
    </div>
    <div class="bh-adv" data-k="adv"><small>ADVANTAGE</small><b data-k="advArrow"></b><div class="bh-seg"><span class="bh-ghost">888</span><span data-k="advValue">!!0</span></div><em>m</em></div>
    <div class="bh-marker" data-k="marker">${rivalMarkerArt()}</div>
    <div class="bh-edge" data-k="edge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 16H3z"/></svg><small data-k="edgeDistance"></small></div>
    <div class="bh-pack-cards" data-k="packCards"></div><div data-k="packMarkers" aria-hidden="true"></div>
    <div class="bh-pass-sound" data-k="passSound" aria-hidden="true"></div>
    <div class="bh-pops" data-k="pops"></div>`;
  hud.append(root);
  // The mood's ambience behind the portrait and the effect layer over it (R234).
  const ambience = document.createElement('div');
  ambience.className = 'bh-rbox-amb';
  const vfxLayer = document.createElement('div');
  vfxLayer.className = 'bh-rbox-vfx';
  let vfxTimer = 0;
  const cutIn = createTauntCutIn(root, () => sounds?.type());
  const phone = createRivalPhone(root, hud, cue => sounds?.phone(cue));
  let speaker: TalkSpeaker = { id: '', nick: '', nickJp: '', color: '#3ddc6a' };
  const el = Object.fromEntries(Array.from(root.querySelectorAll<HTMLElement>('[data-k]')).map(node => [node.dataset.k!, node])) as Record<string, HTMLElement>;
  let rule: BattleRule = 'sp';
  let rivalPassCount = 0;
  let packSlots: { gap: HTMLElement; marker: HTMLElement; pin: HTMLElement }[] = [];
  let rivalFace: HTMLElement | null = null;
  let moodChanges = -1;
  let moodTier = '';
  let moodFx = -1;
  let moodSting = -1;
  let moodVfx = -1;
  const text = (key: string, value: string) => { if (el[key].textContent !== value) el[key].textContent = value; };
  /**
   * The rival box's nick whole on one line (R340): a long one (LADY KNUCKLES, TROUBLE & DOUBLE, NAMELESS LEADER) shrinks
   * to the box instead of ending in "…". Measured again when the fonts arrive (Saira loads after the first layout) and
   * whenever the box gets a size.
   */
  const fitNick = () => {
    const nick = el.rboxNick;
    nick.style.fontSize = '';
    const room = nick.clientWidth;
    if (!(room > 0)) return;
    // The text's own width, to the subpixel (scrollWidth rounds, and a 164.4 px nick in a 164 px box still ends in
    // "…"), in layout pixels (the HUD may be scaled). Step by step: the letter spacing does not shrink with the font.
    const range = document.createRange();
    range.selectNodeContents(nick);
    const scale = nick.getBoundingClientRect().width / nick.offsetWidth || 1;
    const need = () => range.getBoundingClientRect().width / scale;
    let size = NICK_BASE_PX;
    for (let i = 0; i < 16 && need() > room - 1 && size > NICK_MIN_PX; i++) {
      size = Math.max(NICK_MIN_PX, Math.floor(size * Math.min(0.98, (room - 1) / need()) * 10) / 10);
      nick.style.fontSize = `${size}px`;
    }
  };
  // The HUD is still hidden while the duel loads: measure again whenever the nick gets a size (shown, resized).
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fitNick).observe(el.rboxNick);
  /** A custom property written only when it changes (R293). */
  const setVar = (node: HTMLElement, name: string, value: string) => { if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value); };
  function showPack(drivers: readonly BattleHudDriver[]): void {
    el.packCards.replaceChildren();
    el.packPins.replaceChildren();
    el.packMarkers.replaceChildren();
    root.toggleAttribute('data-pack', drivers.length > 0);
    el.posRank.querySelector('span')!.textContent = drivers.length ? '/4' : '/2';
    packSlots = drivers.map((driver, i) => {
      const badge = `R${i + 1}`;
      const card = document.createElement('div');
      card.className = 'bh-pack-card';
      const nick = document.createElement('strong');
      nick.textContent = driver.nick ?? driver.name;
      const gap = document.createElement('small');
      const marker = document.createElement('div');
      marker.className = 'bh-marker bh-pack-marker';
      marker.innerHTML = rivalMarkerArt(`-pack-${i}`);
      const pin = document.createElement('span');
      pin.className = 'bh-route-pin bh-route-rival';
      const label = document.createElement('b');
      label.textContent = badge;
      const number = document.createElement('b');
      number.textContent = badge;
      pin.append(label);
      card.append(faceBox(driver.id, driver.name, { size: 'sm', side: 'rival', label: false }), number, nick, gap);
      for (const node of [card, marker, pin]) node.style.setProperty('--pack-color', PACK_COLORS[i]);
      pin.style.setProperty('--stagger', `${i * 14}px`);
      el.packCards.append(card);
      el.packMarkers.append(marker);
      el.packPins.append(pin);
      return { gap, marker, pin };
    });
  }

  function updatePack(view: NonNullable<BattleHudView['pack']>, battle: BattleState | null): void {
    const rank = view.race ? String(view.race.place ?? view.race.order.indexOf(0) + 1) : '-';
    text('posValue', rank);
    if (el.posRank.dataset.pos !== rank) el.posRank.dataset.pos = rank;
    if (battle) text('posKm', kmText(Math.max(0, battle.finish - battle.previous[0]) / 1000));
    const labels: { x: number; y: number }[] = [];
    const height = Math.max(66, Math.min(94, innerHeight * .1));
    const spacing = height + 4;
    const inset = Math.ceil(height * .39) + 4;
    const clampY = (y: number) => Math.max(height, Math.min(innerHeight - 22, y));
    for (const [i, { gap, marker, pin }] of packSlots.entries()) {
      const rival = view.rivals[i];
      const finished = view.race?.finishedAt[i + 1] != null;
      const value = finished ? 'CHEGOU' : `${rival.gap > .5 ? '+' : rival.gap < -.5 ? '−' : ''}${Math.round(Math.abs(rival.gap))} m`;
      if (gap.textContent !== value) gap.textContent = value;
      const progress = battle && battle.length > 0 ? Math.max(0, Math.min(100, (rival.distance - battle.start) / battle.length * 100)) : 0;
      setVar(pin, '--at', `${progress.toFixed(1)}%`);
      const point = rival.marker;
      marker.classList.toggle('on', !!point);
      marker.toggleAttribute('data-offscreen', !!point && !point.onScreen);
      if (point) {
        const x = point.onScreen ? Math.max(inset, Math.min(innerWidth - inset, point.x * innerWidth)) : point.x < .5 ? inset : innerWidth - inset;
        const targetY = (point.onScreen ? point.y : Math.max(.28, Math.min(.76, point.y))) * innerHeight;
        let y = clampY(targetY);
        for (const step of MARKER_STAGGER) {
          const candidate = clampY(targetY + step * spacing);
          if (labels.every(label => Math.abs(x - label.x) >= height * .78 || Math.abs(candidate - label.y) >= spacing)) {
            y = candidate;
            break;
          }
        }
        labels.push({ x, y });
        marker.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%) scale(${rivalMarkerScale(point.distance).toFixed(3)})`;
      }
    }
  }
  /** A reaction's effect over the portrait (R234); afterimages copy the face as it is. */
  const showVfx = (kind: BoxVfx) => {
    const node = document.createElement('i');
    node.className = `vfx vfx-${kind}`;
    node.innerHTML = VFX_ART[kind];
    const portrait = rivalFace?.querySelector<HTMLElement>('.face-portrait');
    if (kind === 'ghost' && portrait) {
      for (const side of ['a', 'b']) {
        const copy = portrait.cloneNode(true) as HTMLElement;
        copy.className = `face-portrait vfx-ghost-${side}`;
        node.append(copy);
      }
    }
    vfxLayer.replaceChildren(node);
    window.clearTimeout(vfxTimer);
    vfxTimer = window.setTimeout(() => node.remove(), VFX_TIME[kind]);
  };
  let markTimer = 0;
  /** A manga mark on the portrait's corner for a moment: the vein, the sweat drop, the exclamation… (R226). */
  const showMark = (sting: AnimeSting) => {
    const mark = document.createElement('i');
    mark.className = `bh-mark mark-${sting}`;
    mark.innerHTML = MANGA_MARK[sting];
    el.rboxMark.replaceChildren(mark);
    window.clearTimeout(markTimer);
    markTimer = window.setTimeout(() => mark.remove(), 1400);
  };
  const restart = (node: HTMLElement, cls: string) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  /** POINT-TO-POINT (R300): position, the player's distance to the goal, total time and the advantage. */
  const pointToPoint = (view: BattleHudView) => {
    const battle = view.battle;
    const duel = view.phase.phase === 'duel' || view.phase.phase === 'result';
    // The rules' leader already changes only past 0.5 m, so the position does not flicker side by side.
    const position = battle && duel ? (battle.leader === 0 ? '1' : '2')
      : view.approachLeft !== undefined ? (view.gap > .5 ? '2' : '1') : '-';
    if (!view.pack) {
      text('posValue', position);
      if (el.posRank.dataset.pos !== position) el.posRank.dataset.pos = position;
    }
    const left = battle ? Math.max(0, battle.remain + Math.max(0, battle.gap)) : view.approachLeft ?? null;
    if (rule === 'laps') {
      const lap = battle ? raceLap(battle.previous[0] - battle.start, battle.length / RACE_LAPS) : 1;
      text('posKm', `${lap}/${RACE_LAPS}`);
      text('posUnit', lap === RACE_LAPS ? 'FINAL LAP' : 'LAP');
      setVar(el.posBar, '--left', battle && battle.length > 0 ? Math.min(1, (left ?? 0) / battle.length).toFixed(3) : '1');
    } else {
      setVar(el.duelRoute, '--player-at', courseMarker(battle, 0));
      setVar(el.routeRival, '--at', courseMarker(battle, 1));
      text('posKm', kmText(left === null ? null : left / 1000));
      text('posUnit', 'km');
    }
    text('posTime', raceTime(battle?.elapsed ?? 0));
    text('advValue', pad(Math.min(rule === 'laps' ? 9999 : 999, Math.abs(view.gap)), 3));
    const lead = duel || view.approachLeft !== undefined ? (view.gap < -0.5 ? '1' : view.gap > 0.5 ? '0' : '') : '';
    text('advArrow', lead === '1' ? '▲' : lead === '0' ? '▼' : '');
    if (el.adv.dataset.lead !== lead) el.adv.dataset.lead = lead;
  };

  const hudApi: BattleHud = {
    show(nextRule, player, rival, courseStart, pack) {
      rule = nextRule;
      hud.dataset.game = 'battle';
      root.classList.remove('hidden');
      root.dataset.rule = nextRule;
      showPack(pack ?? []);
      el.duelCheckpoints.innerHTML = nextRule === 'race' ? routeCheckpoints(STAGES, courseStart, TOTAL_DISTANCE) : '';
      setVar(el.duelRoute, '--player-at', '0%');
      setVar(el.routeRival, '--at', '0%');
      const big = faceBox(rival.id, rival.name, { size: 'xl', side: 'rival', label: false, expression: 'smirk' });
      vfxLayer.replaceChildren();
      el.rboxFx.replaceChildren(ambience, big, vfxLayer);
      el.rboxFx.className = 'bh-rbox-fx';
      el.rboxMark.replaceChildren();
      delete el.rbox.dataset.flaunt;
      rivalFace = big;
      text('rboxNick', rival.nick ?? rival.name);
      text('rboxName', rival.name);
      // R300: the car may take two lines, but never split at a hyphen (RX-7, GT-R): a word joiner holds it together.
      text('rboxCar', (rival.car ?? '').replace(/-/g, '-\u2060'));
      text('rboxJp', rival.nickJp ?? '');
      fitNick();
      void document.fonts?.ready.then(fitNick);
      moodChanges = -1;
      moodTier = '';
      moodFx = -1;
      moodSting = -1;
      moodVfx = -1;
      text('playerName', player.name);
      text('rivalName', rival.nick ?? rival.name);
      root.style.setProperty('--rival-color', rival.color ?? '#3ddc6a');
      speaker = { id: rival.id, nick: rival.nick ?? rival.name, nickJp: rival.nickJp ?? '', color: rival.color ?? '#3ddc6a' };
      cutIn.hide();
      phone.hide();
      text('counterLabel', nextRule === 'sp' ? 'DISTANCE' : 'GAP');
      el.pops.replaceChildren();
      el.passSound.replaceChildren();
      rivalPassCount = 0;
    },
    hide() {
      delete hud.dataset.game;
      root.classList.add('hidden');
      cutIn.hide();
      phone.hide();
      el.passSound.replaceChildren();
    },
    rivalPass(style, side) {
      const index = rivalPassCount++;
      if (index % 2 !== 0) return;
      const words = PASS_WORDS[style];
      const word = document.createElement('b');
      word.textContent = words[Math.floor(index / 2) % words.length];
      word.dataset.side = side;
      word.addEventListener('animationend', () => word.remove(), { once: true });
      el.passSound.replaceChildren(word);
    },
    taunt(line, expression, seconds) { if (!packSlots.length) cutIn.show(speaker, line, expression, seconds); },
    phone(messages) { if (!packSlots.length) phone.show(messages, speaker.color); },
    talk(dt) { cutIn.update(dt); phone.update(dt); },
    get talking() { return { taunt: cutIn.showing ? cutIn.line : null, phone: phone.showing ? phone.landed : null }; },
    update(view, _dt) {
      const now = performance.now();
      const battle = view.battle;
      const sp0 = battle ? spShare(battle, 0) : 1;
      const sp1 = battle ? spShare(battle, 1) : 1;
      // Written only when they move (R293: a new value every frame restarted their transition each frame).
      setVar(el.playerFill, '--fill', sp0.toFixed(3));
      setVar(el.rivalFill, '--fill', sp1.toFixed(3));
      el.playerFill.parentElement!.classList.toggle('low', rule === 'sp' && sp0 <= BATTLE.low);
      el.rivalFill.parentElement!.classList.toggle('low', rule === 'sp' && sp1 <= BATTLE.low);
      // Counter: the gap in metres, with who leads once the duel is on.
      text('counter', pad(Math.min(rule === 'laps' ? 9999 : 999, Math.abs(view.gap)), 3));
      text('arrow', view.phase.phase === 'duel' || view.phase.phase === 'result' ? (view.gap < -0.5 ? '▲' : view.gap > 0.5 ? '▼' : '') : '');
      const remain = battle ? battle.remain / 1000 : null;
      text('remain', kmText(remain));
      if (rule !== 'sp') pointToPoint(view);
      root.classList.toggle('final', !!battle?.finalStretch);
      if (view.pack) { updatePack(view.pack, battle); return; }
      // Keep the same R during an overtake and when the rival leaves the camera's field of view.
      const marker = view.marker;
      const distance = marker?.distance ?? view.gap;
      const behind = distance < 0;
      let x = marker && Number.isFinite(marker.x) ? Math.max(0, Math.min(1, marker.x)) : .5;
      // Reserve the centre of the chase view for the player's car when the rival is behind it.
      if (!marker?.onScreen && behind) x = .24 + .12 * x;
      const y = marker?.onScreen ? marker.y : behind ? .79 : .25;
      const anchor = `translate(clamp(42px, ${(x * 100).toFixed(2)}vw, calc(100vw - 42px)), clamp(var(--rival-mark-height), ${(y * 100).toFixed(2)}vh, calc(100vh - 44px)))`;
      const scale = rivalMarkerScale(distance);
      el.marker.classList.add('on');
      el.marker.style.transform = `${anchor} translate(-50%, -100%) scale(${scale.toFixed(3)})`;
      el.edge.classList.toggle('on', !marker?.onScreen);
      if (!marker?.onScreen) {
        el.edge.style.transform = `${anchor} translateX(-50%)`;
        el.edge.dataset.behind = behind ? '1' : '0';
        text('edgeDistance', `${Math.round(Math.abs(distance))} m`);
      }
    },
    spHit(car, amount) {
      const pop = document.createElement('b');
      pop.className = `bh-pop bh-pop-${car === 0 ? 'player' : 'rival'}`;
      pop.textContent = `SP −${amount}`;
      el.pops.append(pop);
      window.setTimeout(() => pop.remove(), 1300);
      const bar = (car === 0 ? el.playerFill : el.rivalFill).parentElement!;
      restart(bar, 'hit');
    },
    mood(view) {
      if (view.tier !== moodTier) {
        moodTier = view.tier;
        const style = MOOD_STYLE[view.tier];
        el.rbox.dataset.tier = view.tier;
        el.rbox.style.setProperty('--mood-from', style.from);
        el.rbox.style.setProperty('--mood-to', style.to);
        el.rbox.classList.toggle('pulse', style.pulse);
        text('rboxMood', `${style.jp} ${style.label}`);
      }
      if (view.changes !== moodChanges) {
        const first = moodChanges < 0;
        moodChanges = view.changes;
        if (rivalFace) setFaceExpression(rivalFace, view.expression, first ? false : 'cut');
      }
      // The portrait's move (R224): restarted on every new one, even the same move again.
      if (view.fxId !== moodFx) {
        const first = moodFx < 0;
        moodFx = view.fxId;
        if (!first && view.fx !== 'none') {
          el.rboxFx.className = 'bh-rbox-fx';
          void el.rboxFx.offsetWidth;
          el.rboxFx.classList.add(`fx-${view.fx}`);
        }
      }
      // The manga mark of the sting (R226).
      if (view.stingId !== moodSting) {
        const first = moodSting < 0;
        moodSting = view.stingId;
        if (!first && view.sting) showMark(view.sting);
      }
      // The reaction's effect (R234) and the show-off aura (R236).
      if (view.vfxId !== moodVfx) {
        const first = moodVfx < 0;
        moodVfx = view.vfxId;
        if (!first && view.vfx) showVfx(view.vfx);
      }
      if (view.flaunt !== (el.rbox.dataset.flaunt === '1')) {
        if (view.flaunt) el.rbox.dataset.flaunt = '1';
        else delete el.rbox.dataset.flaunt;
      }
    },
  };
  return hudApi;
}
