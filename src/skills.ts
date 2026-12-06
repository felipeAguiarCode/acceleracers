/**
 * Skill chain (Forza Horizon-style) + style rank (character-action-style D → SSS), on top of the race rules.
 *
 * - Skills: drift types and tiers, drift feats, traffic passes (near miss, by a thread, threading two cars,
 *   slalom, slipstream, carving through traffic) and speed feats. Each skill adds points and grows the chain
 *   multiplier; now and then a short hype line cheers the player on. The chain stays alive while drifting or while skills keep coming
 *   (CHAIN_TIMEOUT); a crash loses it.
 * - Banking: the rules already credit drift points (drift-bank); the chain credits its skill points and the
 *   multiplier bonus: credit = (skillPoints + driftPoints) × multiplier − driftPoints.
 * - Style meter: grows with skills and sustained drifting (repeating the same skill is worth less), drains
 *   faster at higher ranks, drops on crashes.
 * Pure and deterministic: no DOM, no randomness (hype lines rotate by a counter). Names are original.
 */
import type { GameEvent, GameState } from './game';
import type { TrafficState } from './traffic';
import { ROSSO_TRACK } from './track';
import { createDraftRun, stepDraftRun, type DraftRun } from './draftRun';

export type SkillCategory = 'drift' | 'traffic' | 'speed';

export const SKILLS = {
  brakeDrift: { name: 'BRAKE DRIFT', points: 150, category: 'drift' },
  gearDrift: { name: 'GEAR DRIFT', points: 200, category: 'drift' },
  shiftFlick: { name: 'SHIFT FLICK', points: 350, category: 'drift' },
  tapDrift: { name: 'TAP DRIFT', points: 120, category: 'drift' },
  switchback: { name: 'SWITCHBACK', points: 400, category: 'drift' },
  drift: { name: 'DRIFT', points: 100, category: 'drift' },
  greatDrift: { name: 'GREAT DRIFT', points: 300, category: 'drift' },
  awesomeDrift: { name: 'AWESOME DRIFT', points: 600, category: 'drift' },
  ultimateDrift: { name: 'ULTIMATE DRIFT', points: 1000, category: 'drift' },
  legendaryDrift: { name: 'LEGENDARY DRIFT', points: 2000, category: 'drift' },
  deepAngle: { name: 'DEEP ANGLE', points: 300, category: 'drift' },
  highSpeedDrift: { name: 'HIGH SPEED DRIFT', points: 400, category: 'drift' },
  longDrift: { name: 'LONG DRIFT', points: 500, category: 'drift' },
  marathonDrift: { name: 'MARATHON DRIFT', points: 1200, category: 'drift' },
  railKiss: { name: 'RAIL KISS', points: 600, category: 'drift' },
  save: { name: 'CLOSE SAVE', points: 500, category: 'drift' },
  angleKing: { name: 'ANGLE KING', points: 700, category: 'drift' },
  straightDrift: { name: 'STRAIGHT-LINE DRIFT', points: 450, category: 'drift' },
  hairpin: { name: 'HAIRPIN HERO', points: 650, category: 'drift' },
  sweeper: { name: 'SWEEPER', points: 400, category: 'drift' },
  downhill: { name: 'DOWNHILL DRIFT', points: 350, category: 'drift' },
  apexKiss: { name: 'APEX KISS', points: 550, category: 'drift' },
  bulletEntry: { name: 'BULLET ENTRY', points: 500, category: 'drift' },
  feint: { name: 'FEINT', points: 450, category: 'drift' },
  manji: { name: 'MANJI SWING', points: 800, category: 'drift' },
  cleanExit: { name: 'CLEAN EXIT', points: 250, category: 'drift' },
  nearMiss: { name: 'NEAR MISS', points: 250, category: 'traffic' },
  byAThread: { name: 'BY A THREAD', points: 500, category: 'traffic' },
  slipBy: { name: 'SIDEWAYS SLIP-BY', points: 700, category: 'traffic' },
  threadNeedle: { name: 'THREAD THE NEEDLE', points: 1000, category: 'traffic' },
  slalom: { name: 'TRAFFIC SLALOM', points: 800, category: 'traffic' },
  carver: { name: 'TRAFFIC CARVER', points: 500, category: 'traffic' },
  /** R292: paid by the DRAFTING counter (src/draftRun.ts), its points the run's; 300 is only the default. */
  slipstream: { name: 'DRAFTING', points: 300, category: 'traffic' },
  headOn: { name: 'HEAD-ON DODGE', points: 600, category: 'traffic' },
  wrongWay: { name: 'WRONG WAY', points: 350, category: 'traffic' },
  topSpeed: { name: 'TOP SPEED', points: 600, category: 'speed' },
  checkpointRush: { name: 'CHECKPOINT RUSH', points: 1000, category: 'speed' },
} as const satisfies Record<string, { name: string; points: number; category: SkillCategory }>;
export type SkillId = keyof typeof SKILLS;

/**
 * Hype lines: short, positive English phrases that take over the skill line now and then during a chain
 * (style rank up, chain milestones, big drifts, or simply every few seconds of a living chain).
 * Pools by intensity: D–C, B–A, S–SSS.
 */
export const HYPE_LINES = [
  ['NICE ONE!', 'SMOOTH!', 'LOOKING GOOD!', 'CLEAN LINES!', 'KEEP IT UP!', 'YOU GOT THIS!', "THAT'S THE SPIRIT!",
    'SWEET!', 'GOOD FEEL!', 'TIDY!', 'NICE AND EASY!', 'FINDING THE RHYTHM!', 'WARMING UP!', 'SMOKE IT!', "THAT'S HOW!",
    'SOLID!', 'EASY DOES IT!', 'STAY SIDEWAYS!', 'GOOD LINE!', 'LOOSEN UP!'],
  ['YOU ARE VERY COOL!', 'WHAT A MOVE!', 'SMOOTH AS SILK!', 'NERVES OF STEEL!', "NOW WE'RE TALKING!", 'PURE CLASS!', 'STYLE FOR DAYS!',
    'SIDEWAYS AND SMILING!', 'TYRES ARE CRYING!', 'MIDNIGHT MAGIC!', 'ICE COLD!', 'SLICK!', 'THE CROWD GOES WILD!', 'SMOKE AND MIRRORS!',
    'COUNTER-STEER CHAMP!', "THAT'S A PHOTO!", 'SHOWTIME!', 'HANDS OF A SURGEON!', 'MIAMI NIGHTS!', 'BIG ANGLE ENERGY!'],
  ['MAN, THIS IS INSANE!', 'I FEEL THE NEED... FOR SPEED!', 'UNSTOPPABLE!', 'YOU ARE A LEGEND!', 'BOW DOWN TO THE KING!', 'ON FIRE!', 'ABSOLUTELY UNREAL!', 'NOBODY DRIFTS LIKE YOU!',
    'GODLIKE!', 'OUT OF THIS WORLD!', 'TOUGE LEGEND!', 'SIDEWAYS SUPREME!', 'THE NIGHT IS YOURS!', 'PURE ADRENALINE!', "CAN'T BE STOPPED!",
    'MAXIMUM ATTACK!', 'HALL OF FAME!', 'THE ROAD BOWS TO YOU!', 'RIVALS IN THE MIRROR!', 'PERFECTION!',
    // R354: the player's own line; also given for sure on the first epic drift of a race (HYPE.kingAt).
    'YOU ARE THE DRIFT KING!'],
] as const;

/** R354: the player's line, a hype line of the skill chain box (R353 had it among the side drift calls). */
export const HYPE_KING = 'YOU ARE THE DRIFT KING!';

export const HYPE = {
  /** Minimum seconds between two hype lines. */
  gap: 7,
  /** A living chain gets a line at least this often. */
  every: 12,
  /** Skill-count milestones (every N skills). */
  skillsMilestone: 8,
  /**
   * R354: the first drift of a race that lasts this long (the top drift multiplier, ×5 from 10 s in src/game.ts)
   * gets YOU ARE THE DRIFT KING! right away, without waiting for the gap after the last line.
   */
  kingAt: 10,
} as const;

export const STYLE_RANKS = [
  { letter: 'D', name: 'DRIFTER', color: '#8fb3c9' },
  { letter: 'C', name: 'CRAZY', color: '#29e7ff' },
  { letter: 'B', name: 'BLAZING', color: '#9dff3c' },
  { letter: 'A', name: 'ADRENALINE', color: '#ffe14d' },
  { letter: 'S', name: 'SIDEWAYS!', color: '#ff8a1f' },
  { letter: 'SS', name: 'SUPER SIDEWAYS!!', color: '#ff2d95' },
  { letter: 'SSS', name: 'SUPREME SIDEWAYS STYLE!!!', color: '#ffd23f' },
] as const;

export const CHAIN = {
  timeout: 3.2,
  multiplierStep: 0.5,
  /** Skills per multiplier step. */
  skillsPerStep: 2,
  maxMultiplier: 10,
  driftTiers: [
    { at: 400, id: 'drift' }, { at: 1200, id: 'greatDrift' }, { at: 3000, id: 'awesomeDrift' },
    { at: 6000, id: 'ultimateDrift' }, { at: 10000, id: 'legendaryDrift' },
  ] as { at: number; id: SkillId }[],
  /** Traffic pass gaps (m of clearance between bodies). */
  nearMissGap: 1.68,
  threadGap: 0.55,
  needleWindow: 0.45,
  slalomWindow: 6,
  carverEvery: 6,
  /** Two-way courses: seconds in the oncoming lanes (above wrongWaySpeed) per WRONG WAY. */
  wrongWayTime: 3,
  wrongWaySpeed: 150,
  topSpeed: 300,
  topSpeedTime: 1.5,
} as const;

/** Drift feat thresholds (angles in rad, curvature in 1/m, speed in km/h, times in s). */
export const DRIFT_FEATS = {
  kingAngle: 0.87,
  straightCurvature: 0.0006,
  hairpinCurvature: 1 / 320,
  sweeperCurvature: 1 / 900,
  downhillGrade: 0.025,
  apexCurvature: 0.0012,
  apexLateral: 6.2,
  bulletSpeed: 230,
  feintWindow: 1.6,
  manjiWindow: 4,
  cleanExitPoints: 600,
} as const;

export const STYLE = {
  perRank: 100,
  max: 700,
  grace: 1.5,
  crashLoss: 220,
} as const;

export type SkillEvent =
  | { type: 'skill'; id: SkillId; name: string; points: number; category: SkillCategory; count: number }
  | { type: 'hype'; text: string; level: number }
  | { type: 'rank'; rank: number; previous: number }
  | { type: 'chain-banked'; total: number; credit: number; skills: number }
  | { type: 'chain-lost'; total: number }
  /** The DRAFTING counter (R292): a run starts, banks its points (also paid as the DRAFTING skill) or is lost. */
  | { type: 'draft-start' }
  | { type: 'draft-bank'; points: number; time: number }
  | { type: 'draft-lost' };

export interface RecentSkill { id: SkillId; name: string; points: number; category: SkillCategory; age: number }

export interface SkillChain {
  active: boolean;
  skills: number;
  skillPoints: number;
  /** Drift points the rules already credited while this chain was alive. */
  driftPoints: number;
  multiplier: number;
  /** Seconds since the last skill (drifting holds it at 0). */
  idle: number;
  chainTime: number;
  driftTier: number;
  recent: RecentSkill[];
  counts: Partial<Record<SkillId, number>>;
  /** Hype lines: cooldown, time since the last one, how many shown (rotation); `crowned`: R354, the race's first
   *  epic drift already got YOU ARE THE DRIFT KING!. */
  hype: { cooldown: number; since: number; count: number; last: string; crowned: boolean };
  categories: Set<SkillCategory>;
  history: SkillId[];
  style: number;
  rank: number;
  /** Highest style rank reached this race (−1 = none), for the result screen. */
  bestRank: number;
  styleIdle: number;
  bestChain: number;
  /** Per-drift trackers. */
  drift: DriftTrack;
  traffic: { passed: boolean[]; closePasses: { time: number; side: number }[]; passStreak: number; wrongWay: number };
  /** The DRAFTING counter's run (R292). */
  draft: DraftRun;
  speed: { top: number; topCooldown: number };
}

/** Per-drift trackers: seconds spent in each feat's condition, entry time, transfers and rail contact. */
export interface DriftTrack {
  active: boolean; deep: number; fast: number; rail: number; maxBeta: number; awarded: Set<SkillId>;
  king: number; straight: number; tight: number; sweep: number; downhill: number; apex: number;
  start: number; transfers: number[]; scraped: boolean;
}
function newDrift(active: boolean, start = 0): DriftTrack {
  return { active, deep: 0, fast: 0, rail: 0, maxBeta: 0, awarded: new Set(), king: 0, straight: 0, tight: 0, sweep: 0, downhill: 0, apex: 0, start, transfers: [], scraped: false };
}

export function createSkillChain(): SkillChain {
  return {
    active: false, skills: 0, skillPoints: 0, driftPoints: 0, multiplier: 1, idle: 0, chainTime: 0, driftTier: 0,
    recent: [], counts: {}, hype: { cooldown: 0, since: 0, count: 0, last: '', crowned: false }, categories: new Set(), history: [], style: 0, rank: -1, bestRank: -1, styleIdle: 0, bestChain: 0,
    drift: newDrift(false),
    traffic: { passed: [], closePasses: [], passStreak: 0, wrongWay: 0 },
    draft: createDraftRun(),
    speed: { top: 0, topCooldown: 0 },
  };
}

/** Live chain total, including the current (not yet banked) drift points. */
export function chainTotal(chain: SkillChain, state: GameState): number {
  if (!chain.active) return 0;
  return Math.round((chain.skillPoints + chain.driftPoints + (state.drifting ? state.comboScore : 0)) * chain.multiplier);
}

/** Fraction of the bank timer left (1 = just extended, 0 = banking). */
export function chainTimeLeft(chain: SkillChain, state: GameState): number {
  if (!chain.active) return 0;
  return state.drifting ? 1 : Math.max(0, 1 - chain.idle / CHAIN.timeout);
}

export function styleRankOf(value: number): number {
  return value <= 4 ? -1 : Math.min(STYLE_RANKS.length - 1, Math.floor(value / STYLE.perRank));
}

/** 0..1 progress inside the current style rank. */
export function styleProgress(chain: SkillChain): number {
  if (chain.rank < 0) return chain.style / STYLE.perRank;
  if (chain.rank >= STYLE_RANKS.length - 1) return Math.min(1, (chain.style - chain.rank * STYLE.perRank) / STYLE.perRank);
  return (chain.style - chain.rank * STYLE.perRank) / STYLE.perRank;
}

function resetChain(chain: SkillChain): void {
  chain.active = false;
  chain.skills = 0;
  chain.skillPoints = 0;
  chain.driftPoints = 0;
  chain.multiplier = 1;
  chain.idle = 0;
  chain.chainTime = 0;
  chain.counts = {};
  chain.hype.since = 0;
  chain.categories = new Set();
  chain.history = [];
}

function addStyle(chain: SkillChain, amount: number, out: SkillEvent[]): void {
  chain.style = Math.max(0, Math.min(STYLE.max, chain.style + amount));
  const rank = styleRankOf(chain.style);
  const previous = chain.rank;
  if (rank !== chain.rank) {
    out.push({ type: 'rank', rank, previous: chain.rank });
    chain.rank = rank;
    chain.bestRank = Math.max(chain.bestRank, rank);
    if (rank >= 1 && rank > previous) hype(chain, out, true);
  }
}

/** Show a hype line if the cooldown allows (`force` skips the periodic wait, not the cooldown). */
function hype(chain: SkillChain, out: SkillEvent[], force = false): void {
  if (chain.hype.cooldown > 0 || (!force && chain.hype.since < HYPE.every)) return;
  const level = chain.rank >= 4 ? 2 : chain.rank >= 2 ? 1 : 0;
  const pool = HYPE_LINES[level];
  let text: string = pool[(chain.hype.count * 5 + chain.skills) % pool.length];
  if (text === chain.hype.last) text = pool[(pool.indexOf(text as never) + 1) % pool.length];
  chain.hype.count += 1;
  chain.hype.last = text;
  chain.hype.cooldown = HYPE.gap;
  chain.hype.since = 0;
  out.push({ type: 'hype', text, level });
}

/**
 * R354: the first drift of a race that reaches the top multiplier gets the player's line in the skill chain box,
 * for sure and right away (only a line already on its way stays ahead of it, in the HUD's queue).
 */
function crown(chain: SkillChain, out: SkillEvent[]): void {
  chain.hype.crowned = true;
  chain.hype.count += 1;
  chain.hype.last = HYPE_KING;
  chain.hype.cooldown = HYPE.gap;
  chain.hype.since = 0;
  out.push({ type: 'hype', text: HYPE_KING, level: 2 });
}

function award(chain: SkillChain, id: SkillId, out: SkillEvent[], points: number = SKILLS[id].points): void {
  const skill = { ...SKILLS[id], points };
  chain.active = true;
  chain.skills += 1;
  chain.skillPoints += skill.points;
  chain.idle = 0;
  chain.styleIdle = 0;
  chain.multiplier = Math.min(CHAIN.maxMultiplier, 1 + Math.floor(chain.skills / CHAIN.skillsPerStep) * CHAIN.multiplierStep);
  chain.counts[id] = (chain.counts[id] ?? 0) + 1;
  chain.categories.add(skill.category);
  // Variety is style: the same skill among the last five is worth less to the meter.
  const repeats = chain.history.slice(-5).filter(previous => previous === id).length;
  chain.history.push(id);
  if (chain.history.length > 12) chain.history.shift();
  chain.recent.unshift({ id, name: skill.name, points: skill.points, category: skill.category, age: 0 });
  if (chain.recent.length > 4) chain.recent.pop();
  out.push({ type: 'skill', id, name: skill.name, points: skill.points, category: skill.category, count: chain.skills });
  addStyle(chain, Math.min(70, 14 + skill.points / 40) * 0.55 ** repeats, out);
  checkMilestones(chain, out);
}

function checkMilestones(chain: SkillChain, out: SkillEvent[]): void {
  if (chain.skills > 0 && chain.skills % HYPE.skillsMilestone === 0) hype(chain, out, true);
}

const ENTRY_SKILLS: Record<string, SkillId> = { brake: 'brakeDrift', downshift: 'gearDrift', flick: 'shiftFlick', button: 'tapDrift' };

/**
 * Advance one fixed step: `events` are the rules' events from this step (drift-start, drift-bank, collision…).
 * Returns skill events for the HUD and audio; `chain-banked.credit` must be added to the score by the caller.
 */
export function stepSkills(chain: SkillChain, state: GameState, traffic: TrafficState | null, events: GameEvent[], dt: number): SkillEvent[] {
  const out: SkillEvent[] = [];
  for (const item of chain.recent) item.age += dt;
  chain.hype.cooldown = Math.max(0, chain.hype.cooldown - dt);
  if (state.status !== 'running') {
    if (chain.active) bank(chain, state, out);
    return out;
  }

  // Rules events.
  for (const event of events) {
    if (event.type === 'collision') {
      if (chain.active) out.push({ type: 'chain-lost', total: chainTotal(chain, state) });
      resetChain(chain);
      chain.drift.active = false;
      chain.traffic.passStreak = 0;
      chain.styleIdle = 0;
      addStyle(chain, -STYLE.crashLoss, out);
    } else if (event.type === 'drift-start') {
      chain.drift = newDrift(true, state.elapsed);
      chain.driftTier = 0;
      const entry = ENTRY_SKILLS[state.driftEntryKind];
      if (entry) award(chain, entry, out);
      if (state.speed >= DRIFT_FEATS.bulletSpeed) { chain.drift.awarded.add('bulletEntry'); award(chain, 'bulletEntry', out); }
    } else if (event.type === 'drift-transfer') {
      award(chain, 'switchback', out);
      const drift = chain.drift;
      drift.awarded.delete('save');
      // Flicked the other way right after the entry: a feint. Three swings in a row: manji.
      if (!drift.awarded.has('feint') && !drift.transfers.length && state.elapsed - drift.start <= DRIFT_FEATS.feintWindow) { drift.awarded.add('feint'); award(chain, 'feint', out); }
      drift.transfers = [...drift.transfers.filter(time => state.elapsed - time <= DRIFT_FEATS.manjiWindow), state.elapsed];
      if (drift.transfers.length >= 3 && !drift.awarded.has('manji')) { drift.awarded.add('manji'); award(chain, 'manji', out); }
    } else if (event.type === 'drift-bank') {
      if (chain.active) chain.driftPoints += event.value ?? 0;
      if ((event.value ?? 0) >= DRIFT_FEATS.cleanExitPoints && !chain.drift.scraped) award(chain, 'cleanExit', out);
      chain.drift.active = false;
      if (chain.active && (event.value ?? 0) >= 3000) hype(chain, out, true);
    } else if (event.type === 'checkpoint') {
      award(chain, 'checkpointRush', out);
    }
  }

  // Drift feats.
  if (state.drifting) {
    const drift = chain.drift;
    const beta = Math.abs(state.slip);
    drift.maxBeta = Math.max(drift.maxBeta, beta);
    const once = (id: SkillId, condition: boolean) => { if (condition && !drift.awarded.has(id)) { drift.awarded.add(id); award(chain, id, out); } };
    // R354: before the feats of this step, so a milestone's or a rank's line (which come with the MARATHON DRIFT at
    // 10 s) does not go ahead of it in the HUD's queue: its gap holds them back.
    if (!chain.hype.crowned && chain.active && state.driftTime >= HYPE.kingAt) crown(chain, out);
    while (chain.driftTier < CHAIN.driftTiers.length && state.comboScore >= CHAIN.driftTiers[chain.driftTier].at) {
      award(chain, CHAIN.driftTiers[chain.driftTier].id, out);
      chain.driftTier += 1;
    }
    if (beta >= 0.7) drift.deep += dt;
    if (state.speed >= 200) drift.fast += dt;
    if (Math.abs(state.lateral) >= 7.7 && !state.scraping) drift.rail += dt;
    once('deepAngle', drift.deep >= 1);
    once('highSpeedDrift', drift.fast >= 1.2);
    once('longDrift', state.driftTime >= 5);
    once('marathonDrift', state.driftTime >= 10);
    once('railKiss', drift.rail >= 0.35);
    once('save', drift.maxBeta >= 0.91 && beta <= 0.6);
    // Where the drift happens: straights, hairpins, long sweepers, downhill, on the inside edge.
    const curvature = ROSSO_TRACK.curvature(state.distance);
    const grade = (ROSSO_TRACK.elevation(state.distance + 3) - ROSSO_TRACK.elevation(state.distance - 3)) / 6;
    const bend = Math.abs(curvature);
    if (state.scraping) drift.scraped = true;
    drift.king = beta >= DRIFT_FEATS.kingAngle ? drift.king + dt : 0;
    drift.straight = bend < DRIFT_FEATS.straightCurvature ? drift.straight + dt : 0;
    drift.tight = bend >= DRIFT_FEATS.hairpinCurvature ? drift.tight + dt : 0;
    drift.sweep = bend >= DRIFT_FEATS.sweeperCurvature ? drift.sweep + dt : 0;
    drift.downhill = grade <= -DRIFT_FEATS.downhillGrade ? drift.downhill + dt : 0;
    const inside = bend >= DRIFT_FEATS.apexCurvature && Math.sign(state.lateral) === Math.sign(curvature) && Math.abs(state.lateral) >= DRIFT_FEATS.apexLateral;
    drift.apex = inside ? drift.apex + dt : 0;
    once('angleKing', drift.king >= 0.6);
    once('straightDrift', drift.straight >= 1.5);
    once('hairpin', drift.tight >= 1.2);
    once('sweeper', drift.sweep >= 3);
    once('downhill', drift.downhill >= 2);
    once('apexKiss', drift.apex >= 0.4);
    chain.idle = 0;
    // Sustained drifting feeds the style meter.
    const angle = Math.min(1, beta / 0.7);
    const pace = Math.min(1, state.speed / 220);
    addStyle(chain, (6 + 22 * angle * pace) * dt, out);
    chain.styleIdle = 0;
  }

  // Traffic: passes, threading, slalom, carving.
  if (traffic) stepTrafficSkills(chain, state, traffic, dt, out);

  // DRAFTING (R292): the real slipstream charge (R208), behind traffic or the duel rival, counted while it lasts
  // and paid when the car pulls out. A crash stops it.
  for (const event of stepDraftRun(chain.draft, state.draft ?? 0, state.speed, dt, state.collisionCooldown > 0)) {
    if (event.type === 'draft-bank') award(chain, 'slipstream', out, event.points);
    out.push(event);
  }

  // Speed.
  chain.speed.topCooldown = Math.max(0, chain.speed.topCooldown - dt);
  chain.speed.top = state.speed >= CHAIN.topSpeed ? chain.speed.top + dt : 0;
  if (chain.speed.top >= CHAIN.topSpeedTime && chain.speed.topCooldown <= 0) {
    award(chain, 'topSpeed', out);
    chain.speed.top = 0;
    chain.speed.topCooldown = 8;
  }

  // Chain timer and style decay.
  if (chain.active) {
    chain.chainTime += dt;
    chain.hype.since += dt;
    hype(chain, out);
    if (!state.drifting) {
      chain.idle += dt;
      if (chain.idle >= CHAIN.timeout) bank(chain, state, out);
    }
  }
  if (!state.drifting) {
    chain.styleIdle += dt;
    if (chain.styleIdle > STYLE.grace && chain.style > 0) addStyle(chain, -(8 + 4 * Math.max(0, chain.rank)) * dt, out);
  }
  return out;
}

function bank(chain: SkillChain, state: GameState, out: SkillEvent[]): void {
  const total = Math.round((chain.skillPoints + chain.driftPoints) * chain.multiplier);
  const credit = Math.max(0, total - Math.round(chain.driftPoints));
  chain.bestChain = Math.max(chain.bestChain, total);
  out.push({ type: 'chain-banked', total, credit, skills: chain.skills });
  resetChain(chain);
  void state;
}

function stepTrafficSkills(chain: SkillChain, state: GameState, traffic: TrafficState, dt: number, out: SkillEvent[]): void {
  const t = chain.traffic;
  const now = state.elapsed;
  const driftWidth = Math.sin(Math.abs(state.slip)) * 1.05;
  const eligible = state.speed >= 85 && state.collisionCooldown <= 0;
  t.closePasses = t.closePasses.filter(pass => now - pass.time <= CHAIN.slalomWindow);
  traffic.cars.forEach((car, index) => {
    const wasPassed = t.passed[index] ?? car.passed;
    t.passed[index] = car.passed;
    const lateralGap = Math.abs(car.lateral - state.lateral);
    const oncoming = car.direction < 0;
    if (!car.passed || wasPassed || car.respawned) return;
    // Passed this step.
    if (!eligible) return;
    // Overtakes build the carver streak; oncoming cars are dodged, not overtaken.
    if (!oncoming) {
      t.passStreak += 1;
      if (t.passStreak % CHAIN.carverEvery === 0) award(chain, 'carver', out);
    }
    const gap = lateralGap - (1.82 + driftWidth);
    if (gap < 0 || gap >= CHAIN.nearMissGap) return;
    const side = Math.sign(car.lateral - state.lateral) || 1;
    const needle = t.closePasses.some(pass => now - pass.time <= CHAIN.needleWindow && pass.side === -side);
    if (needle) award(chain, 'threadNeedle', out);
    else if (oncoming) award(chain, 'headOn', out);
    else if (state.drifting) award(chain, 'slipBy', out);
    else if (gap < CHAIN.threadGap) award(chain, 'byAThread', out);
    else award(chain, 'nearMiss', out);
    t.closePasses.push({ time: now, side });
    // Slalom: the last three close passes alternate sides.
    const last = t.closePasses.slice(-3);
    if (last.length === 3 && last[0].side !== last[1].side && last[1].side !== last[2].side) {
      award(chain, 'slalom', out);
      t.closePasses = [];
    }
  });
  if (traffic.cars.length < t.passed.length) t.passed.length = traffic.cars.length;
  // Two-way roads: driving in the oncoming lanes at speed pays (and is the fastest way to crash). On a wrong-way
  // course the whole road is the oncoming side.
  const twoWay = (traffic.config?.oncomingLanes.length ?? 0) > 0;
  const againstFlow = !!traffic.config?.wrongWay || (twoWay && state.lateral < -0.6);
  if (againstFlow && eligible && state.speed >= CHAIN.wrongWaySpeed) {
    t.wrongWay += dt;
    if (t.wrongWay >= CHAIN.wrongWayTime) { award(chain, 'wrongWay', out); t.wrongWay = 0; }
  } else t.wrongWay = Math.max(0, t.wrongWay - dt);
}
