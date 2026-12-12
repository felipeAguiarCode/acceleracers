/**
 * The rival's face in the duel (R213): which expression its box shows and the colour behind it, step by step.
 *
 * - A mood from the state of the duel: who leads and by how much (in seconds of road), the SP of both, how much
 *   road is left. Calm, confident, dominant (gold), close fight (orange), losing (red), on the brink (crimson,
 *   pulsing); the near end sharpens it. At the end, the winner's and the loser's faces.
 * - Reactions to what happens, each with a priority and a duration (some in two beats, a shock then a mood):
 *   the start (good or bad, its own or the player's), passes given and taken, crashes and contacts (and whose
 *   fault), SP lost or running low, its drifts (and showing off in long ones), two wheels, the slipstream (taking
 *   it or suffering it), chasing, tailgating, being tailgated, side by side, far ahead, far behind, its own
 *   mistakes, the final stretch and the outcome.
 * - Between reactions the face keeps changing inside the mood every two or three seconds, weighted by the rival's
 *   temper (cocky, short fuse, nervous, cool, playful) and by the extras its sheet has (ramen, coffee, shades…).
 * - Contact changes its mood too (R221): every touch, from a rub to a hard hit. Hit by the player it gets angry, and
 *   angrier with each hit (FURIOUS, cooling down with time); hitting the player it taunts (TAUNTING); after its own
 *   crash it is shaken (SHAKEN) for a moment.
 * - Each reaction also moves the portrait (R224): a shake when it is hit, a scare (grows and settles) when it
 *   crashes, a jolt when it is passed, a swagger when it passes, hops when it laughs, a shiver when it is in
 *   trouble, a slump when it loses… (`fx`, restarted on every `fxId`).
 * - Some faces play a short anime-style sting (R226), with a manga mark on the portrait: surprise, shock, anger,
 *   sweat, panic, sparkle, laugh, despair (`sting`, on every `stingId`), spaced out so it never turns into noise.
 * - More situations of their own (R235): its crash told apart (a scrape, the rail, the traffic, a big one that
 *   leaves it dizzy), its respawn and the player's, a close call (its reflex fired), the player's big drift or two
 *   wheels in sight, the player reeling it in, passes traded back (re-pass, being re-passed), the slingshot out of
 *   the slipstream, a photo finish, a huge lead held (a snack, the shades), and showing off (R236): it sneers as it
 *   starts and is caught at it when the player closes in; TAUNTING while the show lasts.
 * - The box's effects (R234): besides the moves, an effect layer over the portrait for each reaction (`vfx`, on
 *   every `vfxId`): impact ring, glass crack, glitch, lightning, sparkles, afterimages, speed lines, screentone,
 *   wind, gloom; the HUD adds the mood's ambience (aura, flames, heartbeat) from the tier and `flaunt`.
 * Pure and seeded (no Math.random): the HUD draws it, the tests replay it.
 */
import { pickExpression, type Expression } from './faces';
import type { Temper } from './rivals';

export type MoodTier = 'calm' | 'confident' | 'dominant' | 'pressure' | 'danger' | 'desperate' | 'furious' | 'taunting' | 'shaken' | 'win' | 'lose';

/** How the portrait moves with a reaction (R224). */
export type FaceFx = 'none' | 'shake' | 'shake-hard' | 'scare' | 'jolt' | 'swagger' | 'punch' | 'bounce' | 'shiver' | 'rage' | 'focus' | 'triumph' | 'slump'
  | 'dizzy' | 'recoil' | 'tilt' | 'flinch' | 'surge' | 'nod';

/** The effect over the portrait with a reaction (R234). */
export type BoxVfx = 'impact' | 'crack' | 'glitch' | 'bolt' | 'sparkle' | 'ghost' | 'speedlines' | 'halftone' | 'wind' | 'gloom';
export const BOX_VFX: readonly BoxVfx[] = ['impact', 'crack', 'glitch', 'bolt', 'sparkle', 'ghost', 'speedlines', 'halftone', 'wind', 'gloom'];

/** Anime-style stings some faces play (R226), each with its manga mark on the portrait. */
export type AnimeSting = 'surprise' | 'shock' | 'anger' | 'sweat' | 'panic' | 'sparkle' | 'laugh' | 'despair';

/** The box's background for each mood: two gradient stops and a short label (Japanese + latin). */
export const MOOD_STYLE: Record<MoodTier, { from: string; to: string; label: string; jp: string; pulse: boolean }> = {
  calm: { from: '#1d5fd6', to: '#0a1f52', label: 'CALM', jp: '平常', pulse: false },
  confident: { from: '#13a37a', to: '#06372f', label: 'AHEAD', jp: '優勢', pulse: false },
  dominant: { from: '#f2b51d', to: '#7a4300', label: 'DOMINANT', jp: '余裕', pulse: false },
  pressure: { from: '#ff7a1a', to: '#6e1d00', label: 'CLOSE FIGHT', jp: '接戦', pulse: false },
  danger: { from: '#e3263a', to: '#4d0710', label: 'BEHIND', jp: '劣勢', pulse: true },
  desperate: { from: '#b0124f', to: '#2a0218', label: 'ON THE BRINK', jp: '崖っぷち', pulse: true },
  furious: { from: '#ff4a14', to: '#5c0a00', label: 'FURIOUS', jp: '激怒', pulse: true },
  taunting: { from: '#b03cff', to: '#2c0657', label: 'TAUNTING', jp: '挑発', pulse: false },
  shaken: { from: '#3fa6b8', to: '#0a2a33', label: 'SHAKEN', jp: '動揺', pulse: false },
  win: { from: '#ffd84a', to: '#a35a00', label: 'RIVAL WINS', jp: '勝利', pulse: false },
  lose: { from: '#5b6478', to: '#151a26', label: 'DEFEATED', jp: '敗北', pulse: false },
};

export interface MoodCar {
  drifting: boolean;
  /** Drift multiplier (the long, showy drifts run it up). */
  multiplier: number;
  twoWheel: boolean;
  /** Slipstream charge 0..1. */
  draft: number;
}

export interface MoodInput {
  phase: 'grid' | 'duel' | 'result';
  rule: import('./rules').BattleRule;
  /** Rival distance − player distance (m): positive, the rival leads. */
  gap: number;
  /** Mean speed of the two (km/h): turns the gap into seconds. */
  speed: number;
  /** Share of the duel done (0..1). */
  progress: number;
  /** SP shares (0..1) of the player and the rival, null in the POINT-TO-POINT. */
  sp: readonly [number, number] | null;
  /** `hazard`: its reflex fired (something nearly hit it); `showOff`: it is showing off far ahead (R236). */
  rival: MoodCar & { mistake: boolean; hazard?: boolean; showOff?: boolean };
  player: MoodCar;
  /** The two cars rubbing against each other right now (R221). */
  rubbing?: boolean;
}

export type LaunchGrade = 'perfect' | 'good' | 'slow' | 'wheelspin';

export type MoodEvent =
  | { type: 'launch'; car: 0 | 1; grade: LaunchGrade }
  /** `car` took the lead. */
  | { type: 'pass'; car: 0 | 1 }
  /** `car` hit something; for car-to-car contact `blame` is that car's share. */
  | { type: 'crash'; car: 0 | 1; kind: 'wall' | 'traffic' | 'car'; severity: number; blame?: number }
  /** The two cars touched (R221): `blame` is the rival's share of the fault, `severity` 0.25..1.6. */
  | { type: 'contact'; blame: number; severity: number }
  | { type: 'sp-low'; car: 0 | 1 }
  /** `car` was put back on the road (R235). */
  | { type: 'respawn'; car: 0 | 1 }
  | { type: 'final-stretch' }
  | { type: 'outcome'; winner: 0 | 1 };

type Choice = readonly [Expression, number];

interface Reaction {
  cue: string;
  expression: Expression;
  until: number;
  priority: number;
  then: { choices: readonly Choice[]; seconds: number } | null;
}

export interface MoodState {
  temper: Temper;
  /** Expressions the rival's sheet has (extras such as ramen or shades only show when present). */
  available: ReadonlySet<string> | null;
  rng: number;
  time: number;
  expression: Expression;
  tier: MoodTier;
  /** A tier waiting to stick (hysteresis) and since when. */
  pending: MoodTier;
  pendingSince: number;
  reaction: Reaction | null;
  idleAt: number;
  /** Bumps on every change of face: the HUD pops the box. */
  changes: number;
  /** The last reaction's name (debug, tests). */
  cue: string;
  cues: Map<string, number>;
  outcome: 0 | 1 | null;
  /** Trackers for the continuous triggers. */
  lastGap: number;
  closing: number;
  chaseTime: number;
  sideTime: number;
  driftTime: number;
  showedOff: boolean;
  wasDrifting: boolean;
  wasTwoWheel: boolean;
  rivalDrafting: boolean;
  playerDrafting: boolean;
  far: 'ahead' | 'behind' | null;
  wasMistake: boolean;
  /** Anger from being hit by the player (0..3), cooling down with time (R221). */
  anger: number;
  lastHitAt: number;
  rubTime: number;
  /** A mood that contact or a crash forces for a while (R221). */
  override: { tier: MoodTier; until: number } | null;
  /** The portrait's move (R224) and the anime sting (R226), each bumped on every new one. */
  fx: FaceFx;
  fxId: number;
  sting: AnimeSting | null;
  stingId: number;
  stingAt: number;
  stingLast: Map<AnimeSting, number>;
  /** The effect over the portrait (R234), bumped on every new one, and when the last one started. */
  vfx: BoxVfx | null;
  vfxId: number;
  vfxAt: number;
  /** R235 trackers: the last pass each way, the player's drift seen, its two wheels, being reeled in, the reflex,
   * the photo finish, the long lead, the show. */
  passAt: number;
  passedAt: number;
  playerDriftTime: number;
  playerDriftSeen: boolean;
  wasPlayerTwoWheel: boolean;
  reelTime: number;
  wasHazard: boolean;
  photo: boolean;
  cruiseTime: number;
  cruised: boolean;
  wasShowOff: boolean;
}

export interface MoodView {
  expression: Expression;
  tier: MoodTier;
  changes: number;
  cue: string;
  fx: FaceFx;
  fxId: number;
  sting: AnimeSting | null;
  stingId: number;
  vfx: BoxVfx | null;
  vfxId: number;
  /** It is showing off (R236): the box's purple aura. */
  flaunt: boolean;
}

export const MOOD = {
  /** Seconds between face changes inside a mood (scaled by the temper's cool and a random spread). */
  idle: 2.4,
  /** Seconds a new mood must hold before the box takes it. */
  hold: 0.6,
  /** Gap (seconds of road) that counts as a clear lead or deficit. */
  leadSeconds: 2.5,
  /** Metres: close fight, side by side, far. */
  close: 25,
  side: 3.5,
  far: 150,
  /** Anger (R221): what a hit adds, how fast it cools (per second), from when the rival stays FURIOUS. */
  anger: { hit: 0.6, again: 6, cool: 0.18, furious: 1.4, max: 3 },
  /** Seconds the forced moods hold: taunting after it rams the player, shaken after its own crash. */
  taunt: 3.2,
  shaken: 2.6,
  /** Rubbing: seconds of contact before it reacts. */
  rub: 0.35,
  /** Stings (R226): seconds between any two, and before the same one plays again. */
  stingGap: 1.4,
  stingRepeat: 3.5,
  /** Effects (R234): seconds between two (a strong reaction's always shows). */
  vfxGap: 0.6,
  /** Crashes (R235): under `scrape` severity a scrape, from `big` a big one. */
  crash: { scrape: 0.45, big: 1.1 },
  /** Seconds in which a pass answered by a pass counts as traded back. */
  repass: 8,
  /** Metres: the player's show counts this close; the long lead (and how long it holds, s) for the snack. */
  sight: 160,
  cruise: { gap: 300, seconds: 6 },
  /** Being reeled in: ahead by `from`..`to` m, the player closing faster than `speed` m/s for `seconds`. */
  reel: { from: 25, to: 220, speed: 7, seconds: 1 },
  /** The photo finish: this far into the duel, this close (m). */
  photo: { progress: 0.93, gap: 20 },
} as const;

/** The portrait's move for each reaction (R224); second beats end in '+'. */
export const CUE_FX: Readonly<Record<string, FaceFx>> = {
  'launch-perfect': 'punch', 'launch-good': 'focus', 'launch-slow': 'jolt', 'launch-wheelspin': 'shake',
  'player-launch-perfect': 'jolt', 'player-launch-bad': 'bounce',
  pass: 'swagger', passed: 'jolt', rammed: 'swagger', 'got-hit': 'shake', 'got-hit-again': 'shake-hard', bump: 'shake', rubbing: 'rage',
  crash: 'recoil', 'crash+': 'shiver', 'player-crash': 'bounce', mistake: 'scare',
  'sp-low': 'shiver', 'player-sp-low': 'bounce', 'final-ahead': 'focus', 'final-behind': 'shiver',
  won: 'triumph', lost: 'scare', 'lost+': 'slump',
  chase: 'focus', tailgate: 'focus', pressured: 'shiver', side: 'focus', 'far-ahead': 'bounce', 'far-behind': 'shiver',
  drift: 'focus', 'show-off': 'swagger', 'two-wheel': 'bounce', slip: 'focus', slipped: 'shiver',
  // R235
  'crash-traffic': 'scare', 'crash-big': 'shake-hard', 'crash-big+': 'dizzy', scrape: 'flinch', respawn: 'dizzy', 'player-respawn': 'bounce',
  'close-call': 'flinch', 'player-drift': 'nod', 'player-two-wheel': 'jolt', 'reeled-in': 'shiver', repassed: 'shake-hard', repass: 'surge',
  slingshot: 'surge', 'photo-finish': 'focus', cruising: 'tilt', flaunt: 'tilt', caught: 'jolt', 'player-crash-big': 'bounce',
};

/** The effect over the portrait for each reaction (R234). */
export const CUE_VFX: Readonly<Record<string, BoxVfx>> = {
  'launch-perfect': 'ghost', 'launch-wheelspin': 'halftone', 'player-launch-perfect': 'bolt', 'player-launch-bad': 'sparkle',
  pass: 'sparkle', passed: 'bolt', repass: 'ghost', repassed: 'bolt', slingshot: 'ghost',
  rammed: 'sparkle', 'got-hit': 'impact', 'got-hit-again': 'crack', bump: 'impact', rubbing: 'speedlines',
  crash: 'impact', 'crash-traffic': 'impact', 'crash-big': 'crack', 'crash-big+': 'glitch', scrape: 'halftone', respawn: 'glitch',
  'player-respawn': 'sparkle', 'player-crash': 'halftone', 'player-crash-big': 'sparkle', mistake: 'halftone', 'close-call': 'halftone',
  'sp-low': 'gloom', 'player-sp-low': 'sparkle', 'final-ahead': 'speedlines', 'final-behind': 'speedlines', 'photo-finish': 'speedlines',
  won: 'sparkle', lost: 'bolt', 'lost+': 'gloom',
  chase: 'speedlines', side: 'speedlines', pressured: 'halftone', 'reeled-in': 'speedlines', 'far-ahead': 'sparkle', 'far-behind': 'gloom', cruising: 'sparkle',
  drift: 'wind', 'show-off': 'sparkle', 'two-wheel': 'wind', slip: 'wind', slipped: 'wind', 'player-drift': 'halftone', 'player-two-wheel': 'halftone',
  flaunt: 'sparkle', caught: 'halftone',
};

/** The faces that play a sting (R226); the rest stay silent. */
export const EXPRESSION_STING: Readonly<Partial<Record<Expression, AnimeSting>>> = {
  surprised: 'surprise', shocked: 'surprise', panic: 'panic', worried: 'sweat', angry: 'anger', shout: 'anger',
  smug: 'sparkle', signature: 'sparkle', shades: 'sparkle', laugh: 'laugh', defeated: 'despair',
};

/** Reactions whose sting is stronger than their face's: the crash and the defeat land with a shock. */
const CUE_STING: Readonly<Record<string, AnimeSting>> = {
  crash: 'shock', 'crash-big': 'shock', 'crash-traffic': 'surprise', lost: 'shock', 'got-hit-again': 'anger', repassed: 'shock', respawn: 'sweat',
};

function random(m: MoodState): number {
  let x = m.rng | 0 || 0x9e3779b9;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  m.rng = x >>> 0;
  return m.rng / 4294967296;
}

const EXTRAS: readonly Expression[] = ['eat', 'drink', 'smoke', 'shades'];

/** The face the rival's sheet really shows for an expression (its closest one). */
function resolve(m: MoodState, expression: Expression): Expression {
  return m.available ? (pickExpression([...m.available], expression) as Expression | null) ?? expression : expression;
}

/** A weighted pick among faces the sheet has (extras only when it has them), not repeating `avoid`. */
function pick(m: MoodState, choices: readonly Choice[], avoid?: Expression): Expression {
  const mapped = choices
    .filter(([expression, weight]) => weight > 0 && (!EXTRAS.includes(expression) || !m.available || m.available.has(expression)))
    .map(([expression, weight]) => [resolve(m, expression), weight] as const);
  const list = mapped.filter(([expression]) => expression !== avoid);
  const usable = list.length ? list : mapped;
  let total = 0;
  for (const [, weight] of usable) total += weight;
  let roll = random(m) * total;
  for (const [expression, weight] of usable) {
    roll -= weight;
    if (roll <= 0) return expression;
  }
  return usable[usable.length - 1]?.[0] ?? 'neutral';
}

/** The faces of each mood, weighted by the temper. */
function pool(tier: MoodTier, t: Temper, phase: MoodInput['phase']): readonly Choice[] {
  if (phase === 'grid') return [['focus', 2 + t.cool], ['smirk', 1 + 2 * t.cocky], ['neutral', 1.5], ['smug', t.cocky], ['grin', t.playful], ['thinking', 0.5 * t.cool], ['shades', 1]];
  switch (tier) {
    case 'calm': return [['neutral', 2.5], ['focus', 1 + t.cool], ['smirk', 0.4 + t.cocky], ['thinking', 0.6 * t.cool], ['content', 0.6 * t.playful], ['eat', 0.6], ['drink', 0.6], ['smoke', 0.5], ['shades', 0.5]];
    case 'confident': return [['smirk', 3], ['grin', 1 + 2 * t.playful], ['smug', 0.4 + 1.5 * t.cocky], ['content', 1], ['signature', 0.5 * t.cocky], ['focus', 0.6 * t.cool], ['shades', 0.6]];
    case 'dominant': return [['laugh', 0.5 + 2 * t.playful], ['smug', 0.5 + 2 * t.cocky], ['signature', 0.5 + 1.5 * t.cocky], ['scoff', 1.5 * t.cocky], ['grin', 1], ['eat', 1], ['drink', 1], ['shades', 1.2], ['smoke', 0.8]];
    case 'pressure': return [['focus', 2 + t.cool], ['strain', 2], ['worried', 1.5 * t.nerves], ['angry', 1.2 * t.fuse], ['grin', 0.6 * t.playful], ['surprised', 0.3]];
    case 'danger': return [['worried', 0.5 + 2 * t.nerves], ['strain', 2], ['angry', 0.5 + 1.5 * t.fuse], ['panic', 1.5 * t.nerves], ['focus', t.cool], ['shout', 0.8 * t.fuse]];
    case 'desperate': return [['panic', 0.5 + 2 * t.nerves], ['angry', 0.5 + 2 * t.fuse], ['defeated', 1], ['strain', 1.5], ['shout', t.fuse], ['worried', 1]];
    case 'furious': return [['angry', 3], ['shout', 1 + 1.5 * t.fuse], ['strain', 1.5], ['scoff', 0.5 * t.cocky]];
    case 'taunting': return [['smug', 2 + t.cocky], ['scoff', 1 + t.cocky], ['laugh', 0.5 + t.playful], ['smirk', 1.5], ['signature', 0.5 * t.cocky], ['shades', 0.8]];
    case 'shaken': return [['worried', 1.5 + t.nerves], ['surprised', 1], ['panic', t.nerves], ['strain', 1], ['sulk', 0.5]];
    case 'win': return [['laugh', 2], ['signature', 2], ['smug', 1.5 * t.cocky], ['grin', 1], ['content', 1], ['thumbs', 1]];
    case 'lose': return [['defeated', 3], ['angry', 1.5 * t.fuse], ['sulk', 1.5], ['shout', 0.8 * t.fuse], ['unamused', 1]];
  }
}

export function createMood(temper: Temper, seed: number, available?: readonly string[]): MoodState {
  return {
    temper, available: available?.length ? new Set(available) : null, rng: (seed >>> 0) || 1, time: 0,
    expression: 'neutral', tier: 'calm', pending: 'calm', pendingSince: 0, reaction: null, idleAt: 0.4, changes: 0, cue: '',
    cues: new Map(), outcome: null, lastGap: NaN, closing: 0, chaseTime: 0, sideTime: 0, driftTime: 0, showedOff: false,
    wasDrifting: false, wasTwoWheel: false, rivalDrafting: false, playerDrafting: false, far: null, wasMistake: false,
    anger: 0, lastHitAt: -Infinity, rubTime: 0, override: null,
    fx: 'none', fxId: 0, sting: null, stingId: 0, stingAt: -Infinity, stingLast: new Map(),
    vfx: null, vfxId: 0, vfxAt: -Infinity, passAt: -Infinity, passedAt: -Infinity, playerDriftTime: 0, playerDriftSeen: false,
    wasPlayerTwoWheel: false, reelTime: 0, wasHazard: false, photo: false, cruiseTime: 0, cruised: false, wasShowOff: false,
  };
}

function setFace(m: MoodState, expression: Expression): void {
  if (expression === m.expression) return;
  m.expression = expression;
  m.changes++;
}

/** The portrait's move: a new one restarts it even when it is the same move. */
function setFx(m: MoodState, fx: FaceFx): void {
  if (fx === 'none') return;
  m.fx = fx;
  m.fxId++;
}

/** An anime sting, unless one just played or the same one played a moment ago (the outcome's always plays). */
function playSting(m: MoodState, sting: AnimeSting | undefined, force = false): void {
  if (!sting) return;
  if (!force && (m.time - m.stingAt < MOOD.stingGap || m.time - (m.stingLast.get(sting) ?? -Infinity) < MOOD.stingRepeat)) return;
  m.sting = sting;
  m.stingId++;
  m.stingAt = m.time;
  m.stingLast.set(sting, m.time);
}

/** The effect over the portrait (R234), spaced out; a strong reaction's (an event: launch, crash, contact, SP low) always shows. */
function setVfx(m: MoodState, vfx: BoxVfx | undefined, strong: boolean): void {
  if (!vfx || (!strong && m.time - m.vfxAt < MOOD.vfxGap)) return;
  m.vfx = vfx;
  m.vfxId++;
  m.vfxAt = m.time;
}

/** A reaction's beat on screen: the face, its move, its effect and (for some faces) the sting. */
function beat(m: MoodState, cue: string, expression: Expression, strong = false): void {
  const changed = expression !== m.expression;
  setFace(m, expression);
  setVfx(m, CUE_VFX[cue], strong);
  const angry = expression === 'angry' || expression === 'shout';
  setFx(m, CUE_FX[cue] ?? (cue.endsWith('+') && angry ? 'rage' : 'none'));
  if (changed || CUE_STING[cue]) playSting(m, CUE_STING[cue] ?? EXPRESSION_STING[expression], cue === 'won' || cue === 'lost' || cue === 'lost+');
}

/** Force a mood for a while (contact, its crash), unless a longer forced one is on. */
function force(m: MoodState, tier: MoodTier, seconds: number): void {
  if (m.outcome !== null) return;
  if (m.override && m.override.tier === tier && m.override.until > m.time + seconds) return;
  m.override = { tier, until: m.time + seconds };
}

/**
 * Start a reaction unless a stronger one is still on. `cooldown`: seconds before the same cue can fire again.
 * `then`: a second beat after the first.
 */
function react(m: MoodState, cue: string, priority: number, choices: readonly Choice[], seconds: number, cooldown = 0, then: Reaction['then'] = null): boolean {
  if (cooldown > 0 && m.time < (m.cues.get(cue) ?? -Infinity)) return false;
  if (m.reaction && m.reaction.priority > priority && m.time < m.reaction.until) return false;
  m.cues.set(cue, m.time + cooldown);
  const expression = pick(m, choices, m.expression);
  m.reaction = { cue, expression, until: m.time + seconds, priority, then };
  m.cue = cue;
  beat(m, cue, expression, priority >= 6);
  return true;
}

/**
 * The two cars touched (R221). Hit by the player: anger (more for a short fuse, more when it happens again soon),
 * a shake, FURIOUS once the anger builds up. Its own fault: a smug face and TAUNTING. Both: a bump that still
 * nettles it.
 */
function contact(m: MoodState, blame: number, severity: number): void {
  const t = m.temper;
  const hard = severity >= 0.7;
  const fuse = 0.6 + 0.8 * t.fuse;
  if (blame <= 0.4) {
    const again = m.time - m.lastHitAt < MOOD.anger.again;
    m.lastHitAt = m.time;
    m.anger = Math.min(MOOD.anger.max, m.anger + MOOD.anger.hit * (0.8 + 0.5 * Math.min(1, severity)) * fuse * (again ? 1.35 : 1));
    if (again || hard) {
      react(m, 'got-hit-again', 8, [['shout', 1 + t.fuse], ['angry', 1.5], ['strain', 0.4]], 1.8);
    } else {
      react(m, 'got-hit', 8, [['angry', 1 + t.fuse], ['surprised', 1.2 - t.fuse], ['shocked', 0.6], ['shout', 0.4 + t.fuse]], 1, 0,
        { choices: [['angry', 1 + t.fuse], ['strain', 1], ['shout', t.fuse], ['scoff', 0.5 * t.cocky]], seconds: 1.4 });
    }
    force(m, m.anger >= 0.5 ? 'furious' : 'pressure', 2.5 + 2 * m.anger);
  } else if (blame >= 0.6) {
    react(m, 'rammed', 8, [['smug', 0.5 + t.cocky], ['scoff', t.cocky], ['smirk', 1], ['laugh', 0.5 * t.playful], ['surprised', 0.4 * t.nerves]], 1.8);
    force(m, 'taunting', MOOD.taunt * (0.7 + 0.6 * t.cocky));
    m.anger = Math.max(0, m.anger - 0.3);
  } else {
    m.anger = Math.min(MOOD.anger.max, m.anger + 0.3 * fuse);
    react(m, 'bump', 7, [['surprised', 1], ['strain', 1], ['angry', 0.5 + t.fuse], ['smirk', 0.5 * t.cocky]], 1.4);
    force(m, m.anger >= 1 ? 'furious' : 'pressure', 2 + m.anger);
  }
}

/** The mood the duel's state calls for. */
export function moodTier(input: MoodInput, outcome: 0 | 1 | null): MoodTier {
  if (outcome !== null) return outcome === 1 ? 'win' : 'lose';
  if (input.phase === 'grid') return 'calm';
  const metres = Math.max(15, input.speed / 3.6);
  const lead = Math.max(-1, Math.min(1, input.gap / metres / MOOD.leadSeconds));
  let score = lead;
  let spLow = false;
  if (input.rule === 'sp' && input.sp) {
    const [player, rival] = input.sp;
    score = 0.55 * lead + 0.45 * Math.max(-1, Math.min(1, (rival - player) * 1.5));
    spLow = rival < 0.25;
  }
  const late = input.progress > 0.75;
  if (spLow && score < 0.25) return 'desperate';
  if (score < -0.25) return score < -0.6 || late ? 'desperate' : 'danger';
  if (score > 0.25) return score > 0.65 || (late && score > 0.35) ? 'dominant' : 'confident';
  return Math.abs(input.gap) < MOOD.close || late ? 'pressure' : 'calm';
}

function handleEvent(m: MoodState, event: MoodEvent, input: MoodInput): void {
  const t = m.temper;
  switch (event.type) {
    case 'launch':
      if (event.car === 1) {
        if (event.grade === 'perfect') react(m, 'launch-perfect', 6, [['laugh', 1 + t.playful], ['signature', 1 + t.cocky], ['smug', 1 + t.cocky], ['grin', 1]], 2.4);
        else if (event.grade === 'good') react(m, 'launch-good', 6, [['smirk', 2], ['grin', 1 + t.playful], ['focus', t.cool]], 2);
        else if (event.grade === 'slow') react(m, 'launch-slow', 6, [['worried', 1 + t.nerves], ['surprised', 1], ['strain', 1], ['angry', t.fuse]], 2.2);
        else react(m, 'launch-wheelspin', 6, [['panic', 1 + t.nerves], ['surprised', 1], ['angry', 1 + t.fuse], ['shout', t.fuse]], 2.2);
      } else if (event.grade === 'perfect') react(m, 'player-launch-perfect', 5, [['surprised', 1.5], ['strain', 1], ['angry', t.fuse], ['shocked', 1]], 1.8);
      else if (event.grade === 'slow' || event.grade === 'wheelspin') react(m, 'player-launch-bad', 5, [['laugh', 1 + t.playful], ['smirk', 1], ['scoff', t.cocky], ['smug', t.cocky]], 2);
      break;
    case 'pass':
      // Passes traded back (R235): taking the lead right back, or losing it right after taking it; the slingshot
      // out of the player's slipstream.
      if (event.car === 1) {
        const repass = m.time - m.passedAt < MOOD.repass;
        m.passAt = m.time;
        if (repass) react(m, 'repass', 7, [['laugh', 0.5 + t.playful], ['smug', 0.5 + t.cocky], ['signature', 1], ['grin', 1]], 2.4);
        else if (input.rival.draft > 0.3) react(m, 'slingshot', 7, [['grin', 1], ['signature', 0.5 + t.cocky], ['smirk', 1], ['laugh', 0.5 * t.playful]], 2.4);
        else react(m, 'pass', 7, [['laugh', 0.5 + t.playful], ['signature', 0.5 + t.cocky], ['smug', 0.5 + t.cocky], ['grin', 1], ['scoff', t.cocky]], 2.4);
      } else {
        const repassed = m.time - m.passAt < MOOD.repass;
        m.passedAt = m.time;
        if (repassed) react(m, 'repassed', 7, [['shocked', 1.5], ['shout', 0.5 + t.fuse]], 1, 0, { choices: [['angry', 0.5 + 1.5 * t.fuse], ['shout', t.fuse], ['strain', 1], ['worried', t.nerves]], seconds: 1.6 });
        else react(m, 'passed', 7, [['surprised', 1.5], ['shocked', 1]], 1, 0, { choices: [['angry', 0.5 + 1.5 * t.fuse], ['shout', t.fuse], ['worried', t.nerves], ['strain', 1]], seconds: 1.6 });
      }
      break;
    case 'contact':
      contact(m, event.blame, event.severity);
      break;
    case 'crash':
      if (event.car === 1) {
        if (event.kind === 'car') contact(m, event.blame ?? 0.5, event.severity);
        else if (event.severity < MOOD.crash.scrape) {
          // A scrape (R235): annoyed more than scared.
          react(m, 'scrape', 5, [['strain', 1], ['unamused', 0.6], ['angry', 0.4 + t.fuse], ['surprised', 0.5 + 0.5 * t.nerves], ['smirk', 0.3 * t.cool]], 1.1, 1.5);
        } else if (event.severity >= MOOD.crash.big) {
          // A big one: the shock, then dizzy and sore.
          react(m, 'crash-big', 8, [['shocked', 1.5], ['panic', 1 + t.nerves]], 1, 0,
            { choices: [['worried', 0.5 + t.nerves], ['sulk', 0.8], ['angry', 0.5 + t.fuse], ['defeated', 0.4]], seconds: 1.8 });
          force(m, 'shaken', MOOD.shaken * (1.1 + 0.5 * t.nerves));
        } else if (event.kind === 'traffic') {
          // Into the traffic: surprised, then cross with the car that got in the way.
          react(m, 'crash-traffic', 8, [['surprised', 1], ['shocked', 1], ['angry', 0.5 + t.fuse]], 1.1, 0,
            { choices: [['shout', 0.4 + t.fuse], ['angry', 0.5 + t.fuse], ['worried', t.nerves], ['unamused', 0.6]], seconds: 1.6 });
          force(m, 'shaken', MOOD.shaken * (0.8 + 0.5 * t.nerves));
        } else {
          react(m, 'crash', 8, [['panic', 1 + t.nerves], ['surprised', 1], ['shocked', 1]], 1.1, 0,
            { choices: [['angry', 0.5 + t.fuse], ['worried', t.nerves], ['sulk', 0.5], ['strain', 1]], seconds: 1.6 });
          force(m, 'shaken', MOOD.shaken * (0.8 + 0.5 * t.nerves));
        }
      } else if (event.kind !== 'car') {
        const big = event.severity >= MOOD.crash.big;
        if (react(m, big ? 'player-crash-big' : 'player-crash', 6, [['laugh', (big ? 1.5 : 0.5) + t.playful], ['scoff', t.cocky], ['smug', t.cocky], ['grin', 1], ['surprised', big ? 0.8 : 0.4]], 2, 1.5) && t.cocky >= 0.6) force(m, 'taunting', 2);
      }
      break;
    case 'respawn':
      // Back on the road (R235): its own (sulking, still dizzy) or the player's (a laugh).
      if (event.car === 1) {
        react(m, 'respawn', 7, [['sulk', 1], ['unamused', 1], ['angry', 0.5 + t.fuse], ['worried', 0.5 * t.nerves]], 2, 3);
        force(m, 'shaken', 2);
      } else react(m, 'player-respawn', 5, [['laugh', 0.5 + t.playful], ['scoff', t.cocky], ['smug', t.cocky], ['grin', 1]], 2, 3);
      break;
    case 'sp-low':
      if (event.car === 1) react(m, 'sp-low', 6, [['panic', 1 + t.nerves], ['worried', 1], ['shout', t.fuse], ['strain', 1]], 2.2);
      else react(m, 'player-sp-low', 6, [['smug', 0.5 + t.cocky], ['laugh', t.playful], ['smirk', 1]], 2.2);
      break;
    case 'final-stretch':
      if (input.gap >= 0) react(m, 'final-ahead', 5, [['focus', 1 + t.cool], ['grin', t.playful], ['smug', t.cocky]], 2);
      else react(m, 'final-behind', 5, [['strain', 1.5], ['panic', t.nerves], ['angry', t.fuse], ['shout', t.fuse]], 2);
      break;
    case 'outcome':
      m.outcome = event.winner;
      m.tier = m.pending = event.winner === 1 ? 'win' : 'lose';
      m.pendingSince = m.time;
      if (event.winner === 1) react(m, 'won', 10, [['laugh', 1.5], ['signature', 1.5], ['smug', t.cocky]], 3);
      else react(m, 'lost', 10, [['surprised', 1], ['shocked', 1]], 0.9, 0, { choices: [['defeated', 2], ['angry', t.fuse], ['sulk', 1], ['shout', t.fuse]], seconds: 2.5 });
      break;
  }
}

/** What the duel does continuously: chases, close calls, drifts, two wheels, slipstream, mistakes, far leads. */
function watch(m: MoodState, input: MoodInput, dt: number): void {
  const t = m.temper;
  const gap = input.gap;
  if (Number.isFinite(m.lastGap) && dt > 0) {
    // Closing speed of the car behind (m/s, positive: the gap shrinks), smoothed.
    const shrink = (Math.abs(m.lastGap) - Math.abs(gap)) / dt;
    m.closing += (shrink - m.closing) * (1 - Math.exp(-3 * dt));
  }
  m.lastGap = gap;
  if (input.phase !== 'duel' || m.outcome !== null) { m.rubTime = 0; m.wasShowOff = false; return; }
  // Rubbing door to door (R221): it reacts after a moment and the anger creeps up while it lasts.
  m.rubTime = input.rubbing ? m.rubTime + dt : 0;
  if (m.rubTime > MOOD.rub) {
    m.anger = Math.min(MOOD.anger.max, m.anger + 0.25 * (0.6 + 0.8 * t.fuse) * dt);
    if (react(m, 'rubbing', 6, [['angry', 1 + t.fuse], ['strain', 1.5], ['shout', 0.5 * t.fuse], ['smirk', 0.6 * t.cocky], ['grin', 0.4 * t.playful]], 1.6, 2.2)) {
      force(m, m.anger >= 1 ? 'furious' : 'pressure', 2.2);
    }
  }
  // Chasing: behind and reeling the player in.
  m.chaseTime = gap < -8 && gap > -140 && m.closing > 3 ? m.chaseTime + dt : 0;
  if (m.chaseTime > 0.8) react(m, 'chase', 2, [['strain', 1.5], ['focus', 1 + t.cool], ['angry', t.fuse], ['smirk', 0.5 * t.cocky]], 1.8, 5);
  // Right on the player's bumper / the player on its bumper.
  if (gap < -2 && gap >= -9) react(m, 'tailgate', 2, [['smirk', 0.5 + t.cocky], ['focus', 1], ['strain', 1], ['grin', t.playful]], 1.6, 6);
  if (gap > 2 && gap <= 12) react(m, 'pressured', 2, [['worried', 0.4 + t.nerves], ['focus', 1 + t.cool], ['strain', 1], ['smirk', 0.5 * t.cocky], ['angry', 0.5 * t.fuse]], 1.6, 6);
  // Side by side.
  m.sideTime = Math.abs(gap) < MOOD.side ? m.sideTime + dt : 0;
  if (m.sideTime > 0.6) react(m, 'side', 3, [['strain', 1.5], ['angry', 0.5 + t.fuse], ['focus', 1], ['grin', t.playful], ['shout', 0.5 * t.fuse]], 1.8, 5);
  // Far ahead (showing off) or far behind; kept pending while a stronger reaction (the pass that opened the gap,
  // say) is still on, so it plays right after.
  const far = gap > MOOD.far ? 'ahead' : gap < -MOOD.far ? 'behind' : null;
  let shown = true;
  if (far && far !== m.far) {
    shown = far === 'ahead'
      ? react(m, 'far-ahead', 3, [['scoff', 0.5 + t.cocky], ['smug', 0.5 + t.cocky], ['laugh', t.playful], ['eat', 1.5], ['drink', 1.5], ['smoke', 1], ['shades', 1.5]], 2.6, 10)
      : react(m, 'far-behind', 3, [['worried', 0.5 + t.nerves], ['angry', 0.5 + t.fuse], ['defeated', 0.6], ['shout', t.fuse]], 2.2, 10);
  }
  if (shown) m.far = far;
  // Its drifts: a focused entry, then showing off when it keeps it going or runs the multiplier up.
  const drifting = input.rival.drifting;
  if (drifting && !m.wasDrifting) { m.driftTime = 0; m.showedOff = false; react(m, 'drift', 2, [['focus', 1 + t.cool], ['smirk', 1], ['grin', t.playful], ['strain', 0.5]], 1.4, 2.5); }
  if (drifting) {
    m.driftTime += dt;
    if (!m.showedOff && (m.driftTime > 1.8 || input.rival.multiplier >= 3)) {
      m.showedOff = true;
      react(m, 'show-off', 4, [['grin', 1], ['laugh', 0.5 + t.playful], ['signature', 0.5 + t.cocky], ['smug', t.cocky], ['thumbs', 0.5]], 2.2, 4);
    }
  }
  m.wasDrifting = drifting;
  // Two wheels: pure show.
  if (input.rival.twoWheel && !m.wasTwoWheel) react(m, 'two-wheel', 4, [['signature', 1 + t.cocky], ['laugh', t.playful], ['grin', 1], ['smug', t.cocky]], 2, 4);
  m.wasTwoWheel = input.rival.twoWheel;
  // Slipstream: taking the player's, or the player taking its.
  const rivalDraft = input.rival.draft > 0.6;
  if (rivalDraft && !m.rivalDrafting) react(m, 'slip', 2, [['smirk', 1 + t.cocky], ['focus', 1 + t.cool], ['grin', 0.5 * t.playful]], 1.6, 6);
  m.rivalDrafting = rivalDraft;
  const playerDraft = input.player.draft > 0.6 && gap > 0;
  if (playerDraft && !m.playerDrafting) react(m, 'slipped', 2, [['worried', 0.5 + t.nerves], ['strain', 1], ['angry', 0.5 * t.fuse], ['focus', t.cool]], 1.6, 6);
  m.playerDrafting = playerDraft;
  // Its own mistakes (late braking, running wide…).
  if (input.rival.mistake && !m.wasMistake) react(m, 'mistake', 7, [['surprised', 1], ['panic', 0.5 + t.nerves], ['shocked', 1]], 1.2, 2,
    { choices: [['worried', 0.5 + t.nerves], ['angry', 0.5 + t.fuse], ['strain', 1]], seconds: 1.3 });
  m.wasMistake = input.rival.mistake;
  // R235. A close call: its reflex fired, something nearly hit it.
  const hazard = !!input.rival.hazard;
  if (hazard && !m.wasHazard) react(m, 'close-call', 5, [['surprised', 1.2], ['worried', 0.5 + t.nerves], ['strain', 1], ['shocked', 0.5 * t.nerves], ['smirk', 0.5 * t.cool]], 1.3, 4);
  m.wasHazard = hazard;
  // The player's show in sight: a long or high-multiplier drift (the cool nod, the cocky scoff, the playful grin),
  // two wheels.
  if (input.player.drifting && Math.abs(gap) < MOOD.sight) {
    m.playerDriftTime += dt;
    if (!m.playerDriftSeen && (m.playerDriftTime > 2.2 || input.player.multiplier >= 4)) {
      m.playerDriftSeen = true;
      react(m, 'player-drift', 2, [['thinking', 0.4 + t.cool], ['focus', 0.6 * t.cool], ['surprised', 0.4 + t.playful], ['grin', t.playful], ['unamused', t.cocky], ['scoff', 0.7 * t.cocky]], 1.8, 10);
    }
  } else if (!input.player.drifting) { m.playerDriftTime = 0; m.playerDriftSeen = false; }
  const playerLean = input.player.twoWheel && Math.abs(gap) < MOOD.sight;
  if (playerLean && !m.wasPlayerTwoWheel) react(m, 'player-two-wheel', 3, [['surprised', 1.2], ['laugh', t.playful], ['scoff', t.cocky], ['thinking', 0.5 * t.cool]], 1.8, 8);
  m.wasPlayerTwoWheel = playerLean;
  // Reeled in: ahead, and the player closing fast.
  m.reelTime = gap > MOOD.reel.from && gap < MOOD.reel.to && m.closing > MOOD.reel.speed ? m.reelTime + dt : 0;
  if (m.reelTime > MOOD.reel.seconds) react(m, 'reeled-in', 3, [['worried', 0.5 + t.nerves], ['strain', 1], ['surprised', 0.8], ['angry', 0.5 * t.fuse], ['smirk', 0.4 * t.cool]], 1.8, 9);
  // A photo finish: the end, and the two of them close.
  if (!m.photo && input.progress > MOOD.photo.progress && Math.abs(gap) < MOOD.photo.gap) {
    m.photo = react(m, 'photo-finish', 5, [['strain', 1.5], ['shout', 0.5 + t.fuse], ['focus', 1 + t.cool], ['panic', 0.5 * t.nerves]], 2.2);
  }
  // A huge lead held a while: a snack, a sip, the shades.
  m.cruiseTime = gap > MOOD.cruise.gap ? m.cruiseTime + dt : 0;
  if (m.cruiseTime > MOOD.cruise.seconds && !m.cruised) m.cruised = react(m, 'cruising', 3, [['eat', 1.5], ['drink', 1.5], ['smoke', 1], ['shades', 1.5], ['content', 1], ['thinking', 0.5]], 2.8);
  if (gap < MOOD.cruise.gap * 0.66) m.cruised = false;
  // Showing off (R236): it sneers as the show starts and is caught at it when the player closes in; it taunts
  // while the show lasts.
  const show = !!input.rival.showOff;
  if (show && !m.wasShowOff) react(m, 'flaunt', 4, [['smug', 1 + t.cocky], ['signature', 1 + t.cocky], ['laugh', t.playful], ['scoff', t.cocky], ['shades', 1]], 2.2, 3);
  else if (!show && m.wasShowOff && gap < 120) react(m, 'caught', 4, [['surprised', 1.2], ['worried', 0.5 + t.nerves], ['strain', 1], ['scoff', 0.4 * t.cool]], 1.4, 3);
  m.wasShowOff = show;
  if (show) force(m, 'taunting', 0.8);
}

export function stepMood(m: MoodState, input: MoodInput, events: readonly MoodEvent[], dt: number): MoodView {
  m.time += dt;
  // A reaction ends first: its second beat (which keeps the first one's priority, so a lesser trigger cannot cut
  // a shock short of its mood), or back to the mood shortly after.
  const reaction = m.reaction;
  if (reaction && m.time >= reaction.until) {
    if (reaction.then) {
      const expression = pick(m, reaction.then.choices, m.expression);
      m.reaction = { cue: `${reaction.cue}+`, expression, until: m.time + reaction.then.seconds, priority: reaction.priority, then: null };
      m.cue = m.reaction.cue;
      beat(m, m.reaction.cue, expression, true);
    } else {
      m.reaction = null;
      m.idleAt = m.time + 0.5 + random(m) * 0.6;
    }
  }
  m.anger = Math.max(0, m.anger - MOOD.anger.cool * dt);
  for (const event of events) handleEvent(m, event, input);
  watch(m, input, dt);
  // The mood: a forced one at once (contact, its crash; or still fuming), else the duel's once it has held for a
  // moment (or at once for the outcome).
  if (m.override && (m.time >= m.override.until || m.outcome !== null)) m.override = null;
  const forced = m.outcome !== null || input.phase !== 'duel' ? null
    : m.override ? m.override.tier : m.anger >= MOOD.anger.furious ? 'furious' : null;
  let changedTier = false;
  if (forced) {
    if (m.tier !== forced) { m.tier = forced; changedTier = true; }
    m.pending = forced;
    m.pendingSince = m.time;
  } else {
    const tier = moodTier(input, m.outcome);
    if (tier !== m.pending) { m.pending = tier; m.pendingSince = m.time; }
    if (m.pending !== m.tier && m.time - m.pendingSince >= MOOD.hold) { m.tier = m.pending; changedTier = true; }
  }
  const t = m.temper;
  if (!m.reaction && (changedTier || m.time >= m.idleAt)) {
    setFace(m, pick(m, pool(m.tier, t, input.phase), m.expression));
    // Fuming or in trouble, the portrait keeps moving between reactions too.
    if (m.tier === 'furious') setFx(m, 'rage');
    else if (m.tier === 'desperate') setFx(m, 'shiver');
    // Cool drivers hold a face longer; every change is a little random so it never ticks like a clock.
    m.idleAt = m.time + MOOD.idle * (0.7 + 0.6 * t.cool) * (0.6 + 0.8 * random(m));
  }
  return {
    expression: m.expression, tier: m.tier, changes: m.changes, cue: m.cue, fx: m.fx, fxId: m.fxId, sting: m.sting, stingId: m.stingId,
    vfx: m.vfx, vfxId: m.vfxId, flaunt: m.wasShowOff && m.outcome === null,
  };
}
