/**
 * One OUTRUN / POINT-TO-POINT run (R204–R209, R212): both cars side by side at the start line, then from the
 * green the rival's driving, the rubber band, the shared physics world and the rules, stepped together at the
 * fixed rate. DOM-free: main.ts feeds it the player's input and draws what it returns; the tests and the debug
 * hooks drive it the same way.
 */
import { TOTAL_DISTANCE, getRpm, type GameEvent, type GameInput, type GameState } from '../game';
import type { Track } from '../track';
import type { TrafficState } from '../traffic';
import type { CarContact, DuelModel, DuelStep } from '../physics/vehicle';
import type { HandlingConfig } from '../physics/handling';
import { widthScale } from '../twoWheel';
import { aiStep, createDriver, forceMistake, resetDriver, type AiDriver, type AiMode } from '../ai/driver';
import type { MistakeKind } from '../ai/mistakes';
import { createPhase, enterPhase, stepPhase, type PhaseEvent, type PhaseState } from './phase';
import { battleLength, createBattle, stepBattle, type BattleEvent, type BattleRule, type BattleState } from './rules';
import { createRubberBand, resetRubberBand, stepRubberBand, type BoostCompetitor, type BoostPolicy, type Difficulty, type RubberBand } from './rubberBand';
import { PLAYER_SP, rivalSp, type RivalProfile } from './rivals';

export type BattleDistance = 'short' | 'medium' | 'full';
export const BATTLE_DISTANCES: readonly BattleDistance[] = ['short', 'medium', 'full'];
/** Metres of each distance setting (the full course is clamped to what is left of the road). */
// R249: longer duels, closer to the minute-or-three of a Tokyo Xtreme Racer SP battle (they were 3 and 6 km).
export const DISTANCE_METERS: Record<BattleDistance, number> = { short: 5000, medium: 9000, full: Infinity };

export const ROLLING_START = { speed: 180, countdown: 3, rivalLead: 8, approach: 3.3, pass: 2 };
const RIVAL_RUN_IN = 15;

const smooth = (t: number) => t * t * (3 - 2 * t);
const smoothRate = (t: number) => 6 * t * (1 - t);

/** Both cars cruise throughout the shot. Only the rival gains speed to draw level and then pass. */
function rollingPose(left: number, talk: number) {
  if (left <= ROLLING_START.countdown) return { gap: ROLLING_START.rivalLead, closing: 0, entryOffset: 0 };
  const arrival = Math.min(1, Math.max(0, (talk + ROLLING_START.countdown - left) / ROLLING_START.approach));
  const pass = Math.min(1, Math.max(0, 1 - (left - ROLLING_START.countdown) / ROLLING_START.pass));
  const entryOffset = 1 - smooth(arrival);
  return {
    gap: -RIVAL_RUN_IN * entryOffset + ROLLING_START.rivalLead * smooth(pass),
    closing: (RIVAL_RUN_IN * smoothRate(arrival) / ROLLING_START.approach
      + ROLLING_START.rivalLead * smoothRate(pass) / ROLLING_START.pass) * 3.6,
    entryOffset,
  };
}

export interface BattleSetupOptions {
  rule: BattleRule;
  distance: BattleDistance;
  difficulty: Difficulty;
  rival: RivalProfile;
  /** Base grip of the rival's car (performance matching), 1 on HARD. */
  rivalGrip: number;
  /** Optional handling setup captured at the start of a Story race. */
  playerGrip?: number;
  boost?: BoostPolicy;
  handicap?: readonly [player: number, rival: number];
  /** Laterals of the lanes oncoming traffic drives in. */
  oncoming: readonly number[];
  seed: number;
}

export interface BattleStepResult {
  player: GameEvent[];
  rival: GameEvent[];
  battle: BattleEvent[];
  phase: PhaseEvent[];
  contacts: CarContact[];
  /** The rival's pedals and wheel this step (its lamps and its engine follow them). */
  rivalInput: GameInput;
}

export interface BattleSession {
  readonly player: GameState;
  readonly rival: GameState;
  readonly phase: PhaseState;
  readonly band: RubberBand;
  readonly driver: AiDriver;
  readonly setup: BattleSetupOptions;
  /** Null until the green. */
  battle: BattleState | null;
  /** Move the two cars along their lanes before the Point-to-Point clock starts. */
  rollToLine(secondsLeft: number, conversationSeconds?: number): void;
  /** The green: the duel starts from where the cars stand (the start line). */
  go(): void;
  /** One fixed step; on the grid nothing moves. */
  step(input: GameInput, dt: number): BattleStepResult;
  clearBoost(): void;
  /** Debug: put the rival `gap` metres ahead of the player (negative: behind) at the player's speed. */
  setGap(gap: number): void;
  /** Debug (R342): drive the rival with these inputs instead of its AI (null gives it back). */
  driveRival(input: GameInput | null): void;
  forceMistake(kind: MistakeKind): void;
}

/**
 * The two grid slots at the start line (R212), as laterals: two neighbouring lanes, the pair with the most lanes
 * that run our way (oncoming lanes only when the road has no two of ours), nearest the middle. The player takes a
 * lane of our way (the right one when both are, so the rival shows on the left of the chase view, clear of the
 * gauges), the rival the other. A one-lane road: side by side across it.
 */
export function gridLanes(lanes: readonly number[], oncoming: readonly number[]): { player: number; rival: number } {
  const sorted = [...lanes].sort((a, b) => a - b);
  if (sorted.length < 2) return { player: (sorted[0] ?? 0) + 1.4, rival: (sorted[0] ?? 0) - 1.4 };
  const ours = (lane: number) => !oncoming.some(other => Math.abs(other - lane) < 0.01);
  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < sorted.length - 1; i++) {
    const count = Number(ours(sorted[i])) + Number(ours(sorted[i + 1]));
    const score = count * 100 - Math.abs(sorted[i] + sorted[i + 1]);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  const [left, right] = [sorted[best], sorted[best + 1]];
  return ours(right) || !ours(left) ? { player: right, rival: left } : { player: left, rival: right };
}

/** Both cars stopped side by side at the start line (the player's distance), first gear, engines at idle. */
export function placeOnGrid(player: GameState, rival: GameState, slots: { player: number; rival: number }): void {
  for (const [car, lateral] of [[player, slots.player], [rival, slots.rival]] as const) {
    car.distance = player.distance;
    car.lateral = lateral;
    car.speed = 0;
    car.gear = 1;
    car.yawOffset = 0;
    car.slip = 0;
  }
}

export function createBattleSession(duel: DuelModel, player: GameState, rival: GameState, traffic: TrafficState, track: Track, handling: HandlingConfig, setup: BattleSetupOptions): BattleSession {
  if (setup.rule === 'race') setup = { ...setup, distance: 'full' };
  const phase = createPhase();
  const band = createRubberBand();
  const boost = setup.boost ?? 'off';
  const playerPerf = { top: 1, accel: 1, grip: setup.playerGrip ?? 1 };
  const rivalPerf = { top: 1, accel: 1, grip: setup.rivalGrip };
  player.perf = playerPerf;
  rival.perf = rivalPerf;
  const competitor = (car: GameState, index: 0 | 1): BoostCompetitor => ({
    distance: car.distance, speedMps: car.speed / 3.6 * Math.cos(car.slip - car.yawOffset),
    unsafe: car.offRoad || car.scraping, recovering: car.collisionCooldown > 0 || duel.debug(index).ghost > 0,
    handicap: setup.handicap?.[index],
  });
  const accelerating = (input: GameInput) => input.throttle > 0.05 && input.brake < 0.05 && !input.handbrake;
  const driver = createDriver(setup.rival, setup.seed);
  resetDriver(driver, rival.lateral);
  let battle: BattleState | null = null;
  const startLine = player.courseStart;
  const peakClosing = Math.max(RIVAL_RUN_IN / ROLLING_START.approach, ROLLING_START.rivalLead / ROLLING_START.pass) * smoothRate(0.5) * 3.6;
  const cruise = Math.min(ROLLING_START.speed, player.car.maxSpeed, rival.car.maxSpeed - peakClosing);
  const metresPerSecond = cruise / 3.6;
  const playerLane = player.lateral, rivalLane = rival.lateral;
  const laneSide = Math.sign(playerLane - rivalLane) || 1;
  const held: GameInput = { throttle: 0, brake: 1, steer: 0, handbrake: false };

  /** Debug (R342): inputs that replace the AI's (title video capture). */
  let rivalOverride: GameInput | null = null;
  const session: BattleSession = {
    player, rival, phase, band, driver, setup,
    get battle() { return battle; },
    set battle(value) { battle = value; },
    rollToLine(secondsLeft, conversationSeconds = 0) {
      if (setup.rule !== 'race' || phase.phase !== 'grid') return;
      const pose = rollingPose(secondsLeft, conversationSeconds);
      const runUp = (conversationSeconds + ROLLING_START.countdown) * metresPerSecond;
      let distance = startLine - Math.max(0, secondsLeft) * metresPerSecond;
      if (secondsLeft > ROLLING_START.countdown && startLine - runUp - RIVAL_RUN_IN < track.start) {
        // Film the opening stretch when the approach is too short. On loops this also keeps the
        // finish gantry out of the reverse angle. The countdown cuts to the actual grid approach.
        distance += runUp + 100;
      }
      player.distance = distance;
      rival.distance = distance + pose.gap;
      player.lateral = playerLane - laneSide * pose.entryOffset * 0.55;
      rival.lateral = rivalLane + laneSide * pose.entryOffset * 0.35;
      player.yawOffset = laneSide * pose.entryOffset * 0.18;
      rival.yawOffset = laneSide * pose.entryOffset * 0.29;
      for (const car of [player, rival]) {
        car.slip = car.yawOffset;
        car.drifting = Math.abs(car.slip) > 0.07;
        car.steering = -car.yawOffset * 1.6;
        const speed = cruise + (car === rival ? pose.closing : 0);
        if (car.speed === speed) continue;
        car.speed = speed;
        car.gear = 1;
        while (car.gear < car.car.gears && car.speed > car.car.shiftSpeeds[car.gear - 1]) car.gear++;
        car.rpm = getRpm(car);
      }
    },
    go() {
      if (phase.phase !== 'grid') return;
      if (setup.rule === 'race') {
        session.rollToLine(0);
        duel.place(0, player);
        duel.place(1, rival);
      }
      const start = setup.rule === 'race' ? startLine : player.distance;
      const length = setup.rule === 'sp' ? battleLength(DISTANCE_METERS[setup.distance], start, TOTAL_DISTANCE) : TOTAL_DISTANCE - start;
      battle = createBattle({ rule: setup.rule, length, start, spMax: [PLAYER_SP, rivalSp(setup.rival)] });
      if (setup.rule === 'race') {
        // The rival already held this position in the countdown. Its first physics step isn't a pass.
        battle.previous = [player.distance, rival.distance];
        battle.gap = rival.distance - player.distance;
        battle.leader = 1;
        battle.remain = battle.finish - rival.distance;
      }
      resetDriver(driver, rival.lateral);
      enterPhase(phase, 'duel');
    },
    step(input, dt) {
      // On the grid the cars wait at the line (the start lights rev their engines in place, in main.ts).
      if (phase.phase === 'grid') return { player: [], rival: [], battle: [], phase: [], contacts: [], rivalInput: held };
      // The rival races in the duel and cruises home after the outcome.
      const mode: AiMode = phase.phase === 'duel' ? 'duel' : 'cruise';
      const duelMeters = battle ? rival.distance - battle.start : 0;
      const remain = battle ? battle.start + battle.length - rival.distance : Infinity;
      const ai = aiStep(driver, {
        self: rival, other: player, otherWidth: widthScale(player.twoWheel), traffic: traffic.cars, track, handling, mode, cruiseKmh: 90,
        duelMeters, oncoming: setup.oncoming, remain,
      }, dt);
      const rivalDriving = rivalOverride ?? ai.input;
      if (boost !== 'off' && battle && !battle.outcome && phase.phase === 'duel') {
        stepRubberBand(band, {
          player: competitor(player, 0), rival: competitor(rival, 1), finish: battle.finish, lapLength: track.lapLength,
          difficulty: setup.difficulty, policy: boost, active: true,
        }, dt);
        playerPerf.accel = boost === 'battle' && accelerating(input) ? band.player.accel : 1;
        rivalPerf.accel = boost === 'battle' && accelerating(rivalDriving) ? band.rival.accel : 1;
      }
      const step: DuelStep = duel.step([player, rival], traffic, [input, rivalDriving], dt);
      const [playerEvents, rivalEvents] = step.events;

      const battleEvents: BattleEvent[] = [];
      if (battle && phase.phase === 'duel') {
        battleEvents.push(...stepBattle(battle, [
          { distance: player.distance, scraping: player.scraping },
          { distance: rival.distance, scraping: rival.scraping },
        ], [playerEvents, rivalEvents], dt));
        if (battle.outcome) session.clearBoost();
      }
      const phaseEvents = stepPhase(phase, { outcome: !!battle?.outcome }, dt);
      return { player: playerEvents, rival: rivalEvents, battle: battleEvents, phase: phaseEvents, contacts: step.contacts, rivalInput: rivalDriving };
    },
    clearBoost() {
      const elapsed = band.elapsed;
      resetRubberBand(band, boost === 'off' ? 'off' : 'inactive');
      band.elapsed = elapsed;
      playerPerf.accel = rivalPerf.accel = 1;
    },
    setGap(gap) {
      session.clearBoost();
      rival.distance = player.distance + gap;
      rival.speed = player.speed;
      rival.yawOffset = 0;
      duel.place(1, rival);
    },
    driveRival(input) { rivalOverride = input; },
    forceMistake(kind) { forceMistake(driver, kind); },
  };
  session.clearBoost();
  return session;
}

