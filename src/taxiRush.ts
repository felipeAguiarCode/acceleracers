import { createTaxiCones, stepTaxiCones } from './taxiCones';
import type { HeartFork } from './heartRoads';
import { createTrip, type TripView } from './taxiTrip';
import type { TrafficConfig } from './courses';
import type { GameEvent, GameState } from './game';
import { obstacleBetween, type RoadObstacle } from './obstacles';
import type { Stage } from './stages';

const TIERS = ['NORMAL', 'SR', 'SR2', 'SR3'] as const;
type Tier = typeof TIERS[number];
type RequestKind = 'drift' | 'angle' | 'score' | 'clean-score' | 'angle-score' | 'duration' | 'drift-count' | 'pass' | 'clean' | 'line' | 'pace' | 'near' | 'transfer';

interface Request {
  kind: RequestKind;
  title: string;
  instruction: string;
  announce: number;
  start: number;
  end: number;
  target: number;
  lane: number;
  laneHalfWidth: number;
  pace: number;
  angle: number;
}

interface StageResult { name: string; tier: Tier; stars: number | null; requests: number[]; damage: number }
export interface TaxiResult { trip: TripView; average: number | null; stages: readonly StageResult[] }
export interface TaxiView {
  trip: TripView;
  call?: string;
  phase: 'waiting' | 'ready' | 'active' | 'result';
  title: string;
  instruction: string;
  detail: string;
  progress: number;
  average: number | null;
  stageRating: { stage: number; stars: number } | null;
  tier: Tier;
  penalty: boolean;
}

export type TaxiEvent = 'announce' | 'start' | 'complete' | 'penalty' | 'rating';
type TaxiFrame = Pick<GameState, 'lateral' | 'distance' | 'carsPassed' | 'nearMisses' | 'driftTransfers' | 'comboScore'>;
type TaxiTelemetry = TaxiFrame & Pick<GameState, 'speed' | 'lateral' | 'yawOffset' | 'slip' | 'drifting' | 'scraping' | 'collisionCooldown' | 'elapsed' | 'status' | 'driftPoints' | 'taxiRailContact' | 'taxiTrafficContact' | 'car'>;

interface Route {
  stages: readonly Stage[];
  curvature(distance: number): number;
  straight: boolean;
  lanes: readonly number[];
  edgeLineOffset: number;
  obstacles: readonly RoadObstacle[];
  traffic: TrafficConfig;
  maxSpeed: number;
  seed?: number;
  forks?: readonly HeartFork[];
  branch?(stage: number): { name: string; hard: boolean } | undefined;
  stageLead?(stage: number): number;
}

export function taxiFrame({ lateral, distance, carsPassed, nearMisses, driftTransfers, comboScore }: TaxiFrame): TaxiFrame {
  return { lateral, distance, carsPassed, nearMisses, driftTransfers, comboScore };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const REQUEST_KINDS: RequestKind[] = ['drift', 'duration', 'drift-count', 'transfer', 'near', 'line', 'pass', 'clean', 'pace', 'angle', 'score'];
const SCORE_REQUESTS: readonly RequestKind[] = ['score', 'clean-score', 'angle-score'];
const TAXI_SCORE_SCALE = 6;
const ANGLE_TOLERANCE = 5;
const number = (value: number) => value.toLocaleString('en-US');

function chooseTier(index: number, stages: readonly StageResult[], impacts: number): Tier {
  if (index < 2) return 'NORMAL';
  const previous = stages[index - 1].requests;
  const all = (requests: readonly number[], quality: number) => requests.length > 0 && requests.every(stars => stars >= quality * 5 - 1e-9);
  if (index >= 4 && impacts === 0 && stages.slice(0, index).every(stage => all(stage.requests, 0.85))) return 'SR3';
  if (index === 3 && all(previous, 0.85)) return 'SR2';
  if (index >= 4 && mean(previous) >= 4.25) return 'SR2';
  return all(previous, index >= 4 ? 0.75 : 0.6) ? 'SR' : 'NORMAL';
}

function planStage(route: Route, index: number, tier: Tier, used: Set<RequestKind>): Request[] {
  const stage = route.stages[index];
  const count = index < 2 ? 2 : 3;
  const level = TIERS.indexOf(tier);
  const hard = route.branch?.(index)?.hard ?? false;
  const lead = route.stageLead?.(index) ?? 0;
  const spacing = (stage.length - lead) / count;
  const traffic = route.traffic.count > 0;
  const forwardLanes = route.lanes.filter((_, lane) => !traffic || !route.traffic.oncomingShare || !route.traffic.oncomingLanes.includes(lane));
  const candidates = forwardLanes.length ? forwardLanes : route.lanes;
  const requests: Request[] = [];
  for (let slot = 0; slot < count; slot++) {
    const base = stage.start + lead + spacing * slot;
    const announce = base + spacing * 0.09;
    const start = base + Math.min(spacing * 0.36, spacing * 0.09 + 200);
    const end = base + spacing * 0.78;
    const length = end - start;
    const bends = Array.from({ length: 12 }, (_, i) => route.curvature(start + length * (i + 0.5) / 12));
    const canTransfer = bends.some(value => value < -0.0008) && bends.some(value => value > 0.0008);
    const clearLanes = candidates.filter(lane => !obstacleBetween(start, end, lane, 1, 0, route.obstacles));
    const opening: RequestKind[] = index === 0 ? (slot === 0 ? ['pass', 'pace'] : ['angle', 'line'])
      : index === 1 && slot === 0 ? ['score', 'clean']
      : index === 2 && slot === 0 ? ['clean-score']
      : index === 3 && slot === 0 ? ['angle-score']
      : index === 4 && slot === 0 ? ['duration'] : [];
    const offset = ((route.seed ?? 0) + index * 3 + slot + level) % REQUEST_KINDS.length;
    const rotation = [...REQUEST_KINDS.slice(offset), ...REQUEST_KINDS.slice(0, offset)];
    const eligible = (kind: RequestKind) => kind !== requests.at(-1)?.kind &&
      (kind !== 'pass' || (traffic && !route.traffic.wrongWay)) &&
      (kind !== 'near' || traffic) && (kind !== 'line' || clearLanes.length > 0) &&
      (kind !== 'transfer' || canTransfer) &&
      (!route.straight || !['drift', 'angle', 'duration', 'drift-count', 'transfer', ...SCORE_REQUESTS].includes(kind));
    const pool = [...opening, ...rotation.filter(kind => !used.has(kind)), ...rotation];
    const kind = pool.find(eligible) ?? 'clean';
    used.add(kind);
    const lane = clearLanes[(index + slot + level) % clearLanes.length] ?? candidates[0];
    const laneHalfWidth = route.lanes.length > 1 ? Math.abs(route.lanes[1] - route.lanes[0]) / 2 : route.edgeLineOffset;
    const pace = Math.round(route.maxSpeed * (route.straight ? 0.64 : 0.47) / 5) * 5 + level * 5;
    const angle = [30, 35, 40][((route.seed ?? 0) + index + slot + level) % 3];
    const angleMetres = Math.max(5, Math.round(length * (hard ? 0.3 : 0.26) / 5) * 5);
    const score = 40_000 + level * 10_000 + (hard ? 10_000 : 0) + (kind === 'score' ? 0 : index * 5_000);
    const durations = length < 300 ? [2, 2.5, 3, 3.5] : [3, 4, 5, 6, 7, 8];
    const seconds = durations[((route.seed ?? 0) + index + slot * 2 + level) % durations.length];
    const cleanDrifts = length >= 380 ? 2 : 1;
    const passes = clamp(Math.round(length / Math.max(120, route.traffic.spacing * 3.4)), 1, Math.max(1, Math.min(4, route.traffic.count)));
    const near = length >= 600 ? 2 : 1;
    const laneNumber = route.lanes.indexOf(lane) + 1;
    const goals: Record<RequestKind, { title: string; instruction: string; target: number }> = {
      drift: { title: 'HOLD THE DRIFT', instruction: 'Cover distance sideways while staying on the pavement.', target: length * 0.55 },
      angle: { title: `DRIFT AT ${angle}°`, instruction: `Drift ${angleMetres} m between ${angle - ANGLE_TOLERANCE}° and ${angle + ANGLE_TOLERANCE}°. Only distance in that range counts.`, target: angleMetres },
      score: { title: `BANK ${number(score)} DRIFT PTS`, instruction: `Start and bank drifts inside this zone. Taxi request points ×${TAXI_SCORE_SCALE}.`, target: score },
      'clean-score': { title: `BANK ${number(score)} WITHOUT A HIT`, instruction: `Bank drift points without a single collision in this zone. Taxi request points ×${TAXI_SCORE_SCALE}.`, target: score },
      'angle-score': { title: `BANK ${number(score)} PTS AT ${angle}°`, instruction: `Only points earned between ${angle - ANGLE_TOLERANCE}° and ${angle + ANGLE_TOLERANCE}° count. Bank inside the zone. Taxi request points ×${TAXI_SCORE_SCALE}.`, target: score },
      duration: { title: `DRIFT FOR ${seconds.toFixed(1)} S`, instruction: 'Hold one uninterrupted drift inside this zone.', target: seconds },
      'drift-count': { title: `BANK ${cleanDrifts} CLEAN ${cleanDrifts === 1 ? 'DRIFT' : 'DRIFTS'}`, instruction: 'Start and finish each drift cleanly inside this zone.', target: cleanDrifts },
      pass: { title: 'PASS THE TRAFFIC', instruction: `Pass ${passes} ${passes === 1 ? 'car' : 'cars'} without contact.`, target: passes },
      clean: { title: 'SMOOTH RIDE', instruction: 'Stay on the pavement and avoid contact through this section.', target: length },
      line: { title: `HOLD LANE ${laneNumber}`, instruction: `Keep your rear wheels in lane ${laneNumber} of ${route.lanes.length}, counting from the left.`, target: length * 0.75 },
      pace: { title: 'KEEP UP THE PACE', instruction: `Drive this section at ${pace} km/h or faster.`, target: length * 0.85 },
      near: { title: 'CLOSE CALL', instruction: `Skim past ${near === 1 ? 'one car' : 'two cars'} without contact.`, target: near },
      transfer: { title: 'SWITCH THE DRIFT', instruction: 'Link a drift in the opposite direction.', target: 1 },
    };
    requests.push({ kind, ...goals[kind], announce, start, end, lane, laneHalfWidth, pace, angle });
  }
  return requests;
}

export function createTaxiRush(route: Route) {
  const stages: StageResult[] = route.stages.map(stage => ({ name: stage.name, tier: 'NORMAL', stars: null, requests: [], damage: 0 }));
  const cones = createTaxiCones(route.forks ?? []);
  const trip = createTrip(route.seed ?? 0, route.traffic.count > 0);
  const used = new Set<RequestKind>();
  let stage = 0;
  let index = 0;
  let requests: Request[] | null = planStage(route, stage, 'NORMAL', used);
  let impacts = 0;
  let furthest = route.stages[0].start;
  let points = 0;
  let debt = 0;
  let streak = 0;
  let eligibleDrift = false;
  let anglePoints = 0;
  let cleanFailed = false;
  let penaltyUntil = 0;
  let last: { title: string; stars: number; until: number } | null = null;
  let lastRating: { stage: number; stars: number; until: number } | null = null;
  let totalStars = 0;
  let ratedStages = 0;
  const average = () => ratedStages ? totalStars / ratedStages : null;
  const quality = () => clamp(points - debt, 0, 1);

  function evaluate(request: Request, before: TaxiFrame, after: TaxiTelemetry, from: number, to: number, dt: number, events: readonly GameEvent[]): void {
    const distance = Math.max(0, to - from);
    const inside = after.distance >= request.start && after.distance < request.end && after.distance >= furthest;
    const safe = Math.abs(after.lateral) <= route.edgeLineOffset && !after.scraping && after.collisionCooldown <= 0;
    const drifting = safe && after.drifting && after.speed >= 75;
    let gain = 0;
    switch (request.kind) {
      case 'drift': gain = drifting ? distance : 0; break;
      case 'angle': {
        const angle = Math.abs(after.slip) * 180 / Math.PI;
        gain = drifting && Math.abs(angle - request.angle) <= ANGLE_TOLERANCE ? distance : 0;
        break;
      }
      case 'duration':
        streak = drifting && distance > 0 ? streak + dt * distance / (after.distance - before.distance) : 0;
        points = Math.max(points, Math.min(1, streak / request.target));
        break;
      case 'score':
      case 'clean-score':
      case 'angle-score':
      case 'drift-count': {
        if (cleanFailed) break;
        if (inside && safe && events.some(event => event.type === 'drift-start')) {
          eligibleDrift = true;
          anglePoints = 0;
        }
        if (request.kind === 'angle-score' && eligibleDrift && inside && drifting &&
            Math.abs(Math.abs(after.slip) * 180 / Math.PI - request.angle) <= ANGLE_TOLERANCE) {
          anglePoints += Math.max(0, after.comboScore - before.comboScore);
        }
        if (!after.drifting || !safe) {
          const banked = events.find(event => event.type === 'drift-bank');
          if (inside && safe && eligibleDrift && banked) {
            const bank = banked.value ?? 0;
            gain = request.kind === 'drift-count' ? 1 :
              (request.kind === 'angle-score' ? Math.min(bank, anglePoints) : bank) * TAXI_SCORE_SCALE;
          }
          eligibleDrift = false;
          anglePoints = 0;
        }
        break;
      }
      case 'clean': gain = safe ? distance : 0; break;
      case 'pace': gain = safe && after.speed >= request.pace ? distance : 0; break;
      case 'line': {
        const rear = after.lateral - Math.sin(after.yawOffset) * 1.2;
        const halfAxle = Math.abs(Math.cos(after.yawOffset)) * 0.8;
        gain = safe && Math.abs(rear - request.lane) + halfAxle <= request.laneHalfWidth ? distance : 0;
        break;
      }
      case 'pass': gain = inside && safe ? after.carsPassed - before.carsPassed : 0; break;
      case 'near': gain = inside && safe ? after.nearMisses - before.nearMisses : 0; break;
      case 'transfer': gain = inside && drifting ? after.driftTransfers - before.driftTransfers : 0; break;
    }
    points = Math.min(1 + debt, points + Math.max(0, gain) / request.target);
  }

  return {
    cones, trip,
    step(before: TaxiFrame, after: TaxiTelemetry, dt: number, events: readonly GameEvent[], notify: (event: TaxiEvent) => void): void {
      stepTaxiCones(cones, before, after, dt);
      trip.update(after, events);
      const impact = events.reduce((peak, event) => event.type === 'collision' ? Math.max(peak, event.severity ?? 1) : peak, 0);
      const from = Math.max(furthest, before.distance);
      const to = after.distance;
      let impactPending = impact > 0;
      const penalize = (inRequest: boolean) => {
        impactPending = false;
        impacts++;
        const loss = impact < 0.55 ? 0.04 : impact < 1 ? 0.12 : 0.27;
        if (inRequest) debt += loss;
        else stages[stage].damage += loss * 1.5;
        penaltyUntil = after.elapsed + 1.1;
        notify('penalty');
      };
      if (after.status === 'failed') return;
      while (stage < stages.length) {
        if (!requests) {
          if (to < route.stages[stage].start + (route.stageLead?.(stage) ?? 0)) break;
          requests = planStage(route, stage, stages[stage].tier, used);
        }
        const request = requests[index];
        if (request) {
          if (from < request.announce && to >= request.announce) notify('announce');
          if (from < request.start && to >= request.start) notify('start');
          if (to >= request.start) evaluate(request, before, after, Math.max(from, request.start), Math.min(to, request.end), dt, events);
          if (impactPending && to >= request.start && to < request.end) {
            if (request.kind === 'clean-score') {
              cleanFailed = true;
              points = 0;
            }
            penalize(true);
          }
          if (to < request.end) break;
          const stars = quality() * 5;
          stages[stage].requests.push(stars);
          last = { title: request.title, stars, until: after.elapsed + 2.8 };
          index++;
          points = debt = streak = 0;
          eligibleDrift = false;
          anglePoints = 0;
          cleanFailed = false;
          notify('complete');
        } else {
          if (to < route.stages[stage].end) break;
          if (impactPending && stage === stages.length - 1) penalize(false);
          const stars = clamp(mean(stages[stage].requests) - stages[stage].damage, 1, 5);
          stages[stage].stars = stars;
          totalStars += stars;
          ratedStages++;
          lastRating = { stage: stage + 1, stars, until: after.elapsed + 4.5 };
          notify('rating');
          stage++;
          if (stage === stages.length) break;
          stages[stage].tier = chooseTier(stage, stages, impacts);
          requests = null;
          index = 0;
        }
      }
      if (impactPending && stage < stages.length) penalize(false);
      furthest = Math.max(from, to);
    },
    view(distance: number, elapsed: number, calling = false): TaxiView {
      const request = stage < stages.length ? requests?.[index] : undefined;
      const tier = stages[Math.min(stage, stages.length - 1)].tier;
      const stageRating = lastRating && elapsed < lastRating.until ? lastRating : null;
      const base = { average: average(), stageRating, tier, penalty: elapsed < penaltyUntil, trip: trip.view(), call: calling ? trip.call.line : undefined };
      if (request && furthest >= request.start) {
        const score = cleanFailed ? ' · COLLISION: REQUEST FAILED' : SCORE_REQUESTS.includes(request.kind)
          ? ` · ${number(Math.round(Math.min(1, points) * request.target))} / ${number(request.target)} PTS` : '';
        return { ...base, phase: 'active', title: request.title, instruction: request.instruction, progress: quality(),
          detail: `${Math.ceil(Math.max(0, request.end - distance))} m LEFT${score}` };
      }
      if (request && furthest >= request.announce) return {
        ...base, phase: 'ready', title: request.title, instruction: request.instruction, progress: 0,
        detail: `STARTS IN ${Math.ceil(Math.max(0, request.start - distance))} m`,
      };
      if (last && elapsed < last.until) return {
        ...base, phase: 'result', title: last.title, instruction: `${last.stars.toFixed(1)} / 5.0 STARS`,
        progress: last.stars / 5, detail: 'REQUEST RATING',
      };
      const detail = request ? `NEXT REQUEST IN ${Math.ceil(Math.max(0, request.announce - distance))} m` : 'DRIVE ON TO THE NEXT CHECKPOINT';
      return { ...base, phase: 'waiting', title: 'READY FOR THE NEXT REQUEST', instruction: '', detail, progress: 0 };
    },
    result(): TaxiResult {
      return { trip: trip.view(), average: average(), stages: stages.map((entry, index) => ({
        ...entry, requests: [...entry.requests], name: route.branch?.(index)?.name ?? entry.name,
      })) };
    },
  };
}
