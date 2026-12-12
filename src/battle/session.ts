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
import { createRubberBand, stepRubberBand, type Difficulty, type RubberBand } from './rubberBand';
import { PLAYER_SP, rivalSp, type RivalProfile } from './rivals';

export type BattleDistance = 'short' | 'medium' | 'full';
export const BATTLE_DISTANCES: readonly BattleDistance[] = ['short', 'medium', 'full'];
/** Metres of each distance setting (the full course is clamped to what is left of the road). */
// R249: longer duels, closer to the minute-or-three of a Tokyo Xtreme Racer SP battle (they were 3 and 6 km).
export const DISTANCE_METERS: Record<BattleDistance, number> = { short: 5000, medium: 9000, full: Infinity };

export const ROLLING_START = { speed: 120, countdown: 3, rivalLead: 8 };

export interface BattleSetupOptions {
  rule: BattleRule;
  distance: BattleDistance;
  difficulty: Difficulty;
  rival: RivalProfile;
  /** Base grip of the rival's car (performance matching), 1 on HARD. */
  rivalGrip: number;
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
  const phase = createPhase();
  const band = createRubberBand();
  const driver = createDriver(setup.rival, setup.seed);
  resetDriver(driver, rival.lateral);
  let battle: BattleState | null = null;
  const startLine = player.courseStart;
  const held: GameInput = { throttle: 0, brake: 1, steer: 0, handbrake: false };

  /** Debug (R342): inputs that replace the AI's (title video capture). */
  let rivalOverride: GameInput | null = null;
  const session: BattleSession = {
    player, rival, phase, band, driver, setup,
    get battle() { return battle; },
    set battle(value) { battle = value; },
    rollToLine(secondsLeft, conversationSeconds = 0) {
      if (setup.rule !== 'race' || phase.phase !== 'grid') return;
      const metresPerSecond = ROLLING_START.speed / 3.6;
      const talkLeft = Math.max(0, secondsLeft - ROLLING_START.countdown);
      const runwaySeconds = Math.max(0, (startLine - track.start) / metresPerSecond - ROLLING_START.countdown);
      let travelSeconds = Math.max(0, secondsLeft);
      let speed = ROLLING_START.speed;
      if (talkLeft > 0 && conversationSeconds > runwaySeconds) {
        // Long threads use the same road. Cruise more slowly, then reach 120 before the first digit.
        const ramp = Math.min(1, runwaySeconds);
        const cruise = (runwaySeconds - ramp / 2) / (conversationSeconds - ramp / 2);
        const rampLeft = Math.min(talkLeft, ramp);
        const extraSpeed = ramp > 0 ? (1 - cruise) * (1 - rampLeft / ramp) : 0;
        speed *= cruise + extraSpeed;
        travelSeconds = ROLLING_START.countdown + talkLeft * cruise + rampLeft * ((1 - cruise) + extraSpeed) / 2;
      }
      const distance = Math.max(track.start, startLine - travelSeconds * metresPerSecond);
      player.distance = distance;
      rival.distance = distance + ROLLING_START.rivalLead;
      for (const car of [player, rival]) {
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
      const length = setup.rule === 'laps' ? TOTAL_DISTANCE - start : battleLength(DISTANCE_METERS[setup.distance], start, TOTAL_DISTANCE);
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
        pace: band.u, duelMeters, oncoming: setup.oncoming, remain,
      }, dt);

      // Rubber band (performance only, in the duel) and the matched base grip.
      const progress = battle ? Math.max(0, Math.max(player.distance, rival.distance) - battle.start) / battle.length : 0;
      const hurt = rival.collisionCooldown > 0 || duel.debug(1).ghost > 0;
      const perf = stepRubberBand(band, {
        playerDistance: player.distance, rivalDistance: rival.distance, playerSpeed: player.speed, rivalSpeed: rival.speed,
        progress, difficulty: setup.difficulty, level: setup.rival.level, rivalHurt: hurt, active: phase.phase === 'duel' && !!battle && !battle.outcome,
      }, dt);
      rival.perf = { top: perf.rival.top, accel: perf.rival.accel, grip: setup.rivalGrip * perf.rival.grip };
      player.perf = perf.player;

      const rivalDriving = rivalOverride ?? ai.input;
      const step: DuelStep = duel.step([player, rival], traffic, [input, rivalDriving], dt);
      const [playerEvents, rivalEvents] = step.events;

      const battleEvents: BattleEvent[] = [];
      if (battle && phase.phase === 'duel') {
        battleEvents.push(...stepBattle(battle, [
          { distance: player.distance, scraping: player.scraping },
          { distance: rival.distance, scraping: rival.scraping },
        ], [playerEvents, rivalEvents], dt));
      }
      const phaseEvents = stepPhase(phase, { outcome: !!battle?.outcome }, dt);
      return { player: playerEvents, rival: rivalEvents, battle: battleEvents, phase: phaseEvents, contacts: step.contacts, rivalInput: rivalDriving };
    },
    setGap(gap) {
      rival.distance = player.distance + gap;
      rival.speed = player.speed;
      rival.yawOffset = 0;
      duel.place(1, rival);
    },
    driveRival(input) { rivalOverride = input; },
    forceMistake(kind) { forceMistake(driver, kind); },
  };
  return session;
}

