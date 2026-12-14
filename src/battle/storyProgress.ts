import { CARS, type CarConfig } from '../game';
import { paintChoices } from '../paints';
import { BLACK_CARDS, EPISODE_BY_ID, EPISODES, SIDE_ARCS, STARTER_IDS, STORY_CONTENT_VERSION, type StoryEpisode } from './story';
import type { TuneAllocation } from './match';
import type { RivalStyle } from './rivals';

export const BASIC_PARTS = {
  power: ['Admissão esportiva', 'Escapamento esportivo', 'Filtro de alto fluxo', 'Mapa de potência', 'Coletor de admissão', 'Dutos de alto fluxo', 'Preparação de cabeçote', 'Coletor de escapamento', 'Balanceamento do motor', 'Mapa final'],
  handling: ['Pastilhas esportivas', 'Kit de suspensão', 'Pneus de aderência', 'Travessa de chassi', 'Barra estabilizadora', 'Suspensão ajustável', 'Diferencial esportivo', 'Reforço estrutural', 'Conjunto de freios', 'Reforço leve'],
} as const;

const PHASES = [
  { limit: 20, win: 100, loss: 50 },
  { limit: 30, win: 50, loss: 25 },
  { limit: 32, win: 10, loss: 0 },
  { limit: 34, win: 5, loss: 0 },
] as const;
export const MILESTONES = [
  [100, 'Street Runner'], [500, 'Night Rider'], [1000, 'Highway Veteran'], [2500, 'Midnight Specialist'],
  [5000, 'Highway Legend'], [10000, 'Road Master'], [25000, 'Midnight King'], [50000, 'Immortal Machine'], [100000, 'Eternal Legend'],
] as const;

export interface Tuning {
  bp: number;
  bh: number;
  ap: number;
  extraPower: number;
  tp: number;
  pending: number;
}
export type StoryOutcome = 'win' | 'loss' | 'abandoned';
export interface StoryRun {
  id: string;
  episode: string;
  limit: number;
  winTP: number;
  lossTP: number;
  first: boolean;
  retry: boolean;
}
interface StoryStats {
  wins: number;
  losses: number;
  abandoned: number;
  streak: number;
  bestStreak: number;
  mainWins: number;
  mainLosses: number;
  mainAbandons: number;
  mainUnbeaten: boolean;
}
interface Encounter {
  starts: number;
  wins: number;
  losses: number;
  last: StoryOutcome | null;
}
export interface StoryReceipt {
  run: string;
  episode: string;
  outcome: StoryOutcome;
  first: boolean;
  tp: number;
  dp: number;
  rep: number;
  metres: number;
  card?: number;
  titles: string[];
  paint: string[];
}
export interface Campaign {
  version: 1;
  contentVersion: number;
  id: string;
  name: string;
  car: string;
  created: string;
  updated: string;
  clearedAt: string | null;
  legacyClears: number;
  bindings: { position: number; rival: string; episodeId: string }[];
  cards: { position: number; rival: string; episode: string; date: string }[];
  cleared: string[];
  seen: string[];
  rep: number;
  rankXP: number;
  metres: number;
  recordDistance: number;
  tuning: Tuning;
  dp: number;
  paintUnlocked: string[];
  paint: string | null;
  titles: string[];
  title: string;
  stats: StoryStats;
  encounters: Record<string, Encounter>;
  rivals: Record<string, Encounter & { episode: string }>;
  receipts: Record<string, StoryReceipt>;
  active: StoryRun | null;
  last: string | null;
}

export function newCampaign(name: string, car: string, id: string, date: string, legacyClears = 0): Campaign {
  if (!STARTER_IDS.some(candidate => candidate === car)) throw new Error('Carro inicial indisponível.');
  return {
    version: 1, contentVersion: STORY_CONTENT_VERSION, id, name, car, created: date, updated: date, clearedAt: null, legacyClears,
    bindings: BLACK_CARDS.map(binding => ({ ...binding })), cards: [], cleared: [], seen: [], rep: 0, rankXP: 0, metres: 0, recordDistance: 0,
    tuning: { bp: 0, bh: 0, ap: 0, extraPower: 0, tp: 0, pending: 0 },
    dp: 0, paintUnlocked: [], paint: null, titles: ['Rookie'], title: 'Rookie',
    stats: { wins: 0, losses: 0, abandoned: 0, streak: 0, bestStreak: 0, mainWins: 0, mainLosses: 0, mainAbandons: 0, mainUnbeaten: true },
    encounters: {}, rivals: {}, receipts: {}, active: null, last: null,
  };
}

export const tuningStep = ({ bp, bh, ap }: Tuning) => bp + bh + ap;
export const profileOf = (delta: number) => delta >= 7 ? 'DG' : delta >= 3 ? 'D' : delta >= -2 ? 'B' : delta >= -6 ? 'G' : 'HG';
export const frontier = (campaign: Campaign) => EPISODES.find(episode => !campaign.cleared.includes(episode.id));
export const storyPosition = (campaign: Campaign) => campaign.cards.at(-1)?.position ?? null;
export const requiredRep = (episode: StoryEpisode) => episode.card === undefined ? 0 : episode.order * 10 - 10;

export function storyBoard(campaign: Campaign): readonly { position: number; rival: string }[] {
  const board: { position: number; rival: string }[] = [...campaign.bindings].sort((a, b) => a.position - b.position)
    .map(({ position, rival }) => ({ position, rival }));
  let previous: number | null = null;
  for (const card of campaign.cards) {
    if (previous !== null) board[previous - 1].rival = board[card.position - 1].rival;
    board[card.position - 1].rival = 'player';
    previous = card.position;
  }
  return board;
}

export function episodeStatus(campaign: Campaign, episode: StoryEpisode): 'available' | 'cleared' | 'locked' | 'racing' {
  if (campaign.active?.episode === episode.id) return 'racing';
  if (campaign.cleared.includes(episode.id)) return 'cleared';
  return episode.requires.every(id => campaign.cleared.includes(id)) && campaign.rep >= requiredRep(episode) ? 'available' : 'locked';
}
export function invitation(campaign: Campaign, episode: StoryEpisode): 'hidden' | 'rumored' | 'eligible' | 'invited' | 'challenged' | 'defeated' {
  if (!episode.card) return 'hidden';
  const status = episodeStatus(campaign, episode);
  if (status === 'cleared') return 'defeated';
  if (status === 'racing') return 'challenged';
  if (status === 'available') return campaign.seen.includes(`invite:${episode.id}`) ? 'invited' : 'eligible';
  return (frontier(campaign)?.order ?? 101) > episode.order - 10 ? 'rumored' : 'hidden';
}

const phaseFor = (order: number) => Math.min(3, Math.floor((order - 1) / 20));
export function prepareStoryRun(campaign: Campaign, episode: StoryEpisode, id: string): StoryRun | null {
  const status = episodeStatus(campaign, episode);
  if (campaign.active || campaign.receipts[id] || (status !== 'available' && status !== 'cleared')) return null;
  const first = status !== 'cleared';
  const main = episode.kind === 'main';
  if (main && campaign.tuning.pending > 0) return null;
  const current = phaseFor(first && main ? episode.order : frontier(campaign)?.order ?? 101);
  const earned = tuningStep(campaign.tuning) + campaign.tuning.pending;
  const phase = PHASES.find((item, i) => i <= current && earned < item.limit) ?? PHASES[current];
  return { id, episode: episode.id, limit: phase.limit, winTP: phase.win, lossTP: main && first ? phase.loss : 0,
    first, retry: first && main && campaign.encounters[episode.id]?.last === 'loss' };
}

const titleForStep = (titles: string[], value: string, condition: boolean) => {
  if (condition && !titles.includes(value)) titles.push(value);
};
function tuningTitles(campaign: Campaign): void {
  titleForStep(campaign.titles, 'Power Maniac', campaign.tuning.bp === 10);
  titleForStep(campaign.titles, 'Handling Specialist', campaign.tuning.bh === 10);
  titleForStep(campaign.titles, 'Full Tuned Machine', tuningStep(campaign.tuning) === 34);
}
export function applyUpgrade(campaign: Campaign, track: keyof typeof BASIC_PARTS): Campaign {
  const { tuning } = campaign;
  if (!tuning.pending || tuningStep(tuning) >= 34) return campaign;
  const next = structuredClone(campaign);
  if (tuning.bp + tuning.bh < 20) {
    const field = track === 'power' ? 'bp' : 'bh';
    if (tuning[field] >= 10) return campaign;
    next.tuning[field]++;
  } else {
    next.tuning.ap++;
    if (track === 'power') next.tuning.extraPower++;
  }
  next.tuning.pending--;
  tuningTitles(next);
  return next;
}
export function redistribute(campaign: Campaign, power: number): Campaign {
  const { tuning } = campaign;
  if (!Number.isInteger(power) || power < 0 || power > tuning.ap || power === tuning.extraPower) return campaign;
  return { ...campaign, tuning: { ...tuning, extraPower: power } };
}

const increment = (count: number) => Math.sqrt(1 + 3 * count / 24) - 1;
const tunePerformance = ({ power, handling }: TuneAllocation) => ({
  grip: 1 + 0.12 * increment(handling), accel: 1 + 0.24 * increment(power), top: 1 + 0.12 * increment(power),
});
const tunedPower = (car: CarConfig, points: number) => Math.round(car.powerPs * (1 + 0.48 * increment(points)));

export function storySetup(car: CarConfig, tuning: Tuning) {
  const power = tuning.bp + tuning.extraPower;
  const handling = tuning.bh + tuning.ap - tuning.extraPower;
  return { power, handling, hp: tunedPower(car, power), potential: tunedPower(car, tuning.bp + tuning.ap), profile: profileOf(power - handling),
    ...tunePerformance({ power, handling }) };
}

export function storyRaceCar(car: CarConfig, tune: TuneAllocation): CarConfig {
  const { accel, top } = tunePerformance(tune);
  return { ...car, shiftSpeeds: [...car.shiftSpeeds], powerPs: tune.power ? tunedPower(car, tune.power) : car.powerPs,
    acceleration: car.acceleration * accel, maxSpeed: car.maxSpeed * top };
}

/** The opponent enters at the tuning expected for this encounter, irrespective of the player's save. */
export function storyRivalTune(episode: StoryEpisode, style: RivalStyle) {
  const arc = episode.kind === 'side' ? SIDE_ARCS.find(entry => entry.episodes.some(item => item.id === episode.id)) : undefined;
  const prior = episode.kind === 'endless' ? 100 : arc ? arc.afterChapter * 10 : episode.order - 1;
  const total = Math.floor(prior <= 20 ? prior : prior <= 40 ? 20 + (prior - 20) / 2
    : prior <= 60 ? 30 + (prior - 40) / 10 : 32 + (prior - 60) / 20);
  const share = { launch: 0.66, slip: 0.62, wild: 0.58, block: 0.5, clean: 0.47, grip: 0.38, drift: 0.42 }[style];
  const baseLimit = total <= 20 ? 10 : total - 10;
  const power = Math.max(Math.min(10, Math.max(0, total - 10)), Math.min(baseLimit, Math.round(total * share)));
  const handling = total - power;
  return { power, handling, ...tunePerformance({ power, handling }) };
}

export function driverRank(xp: number): string {
  const step = Math.floor(xp / 50);
  if (step < 1) return 'N';
  if (step > 45) return 'SSS';
  return ['C', 'B', 'A', 'S', 'SS'][Math.floor((step - 1) / 9)] + (9 - (step - 1) % 9);
}
export function storyPaints(campaign: Campaign) {
  const car = CARS.find(item => item.id === campaign.car);
  return car ? paintChoices(car).filter(item => item !== null) : [];
}
export function storyCarColor(campaign: Campaign): string | null {
  return storyPaints(campaign).find(item => item.id === campaign.paint)?.color ?? null;
}
export function storyAura(campaign: Campaign): number {
  return MILESTONES.slice(4).filter(([km]) => campaign.metres >= km * 1000).length;
}

export function markStoryStarted(campaign: Campaign, run: StoryRun): Campaign {
  if (campaign.active || campaign.receipts[run.id]) return campaign;
  const episode = EPISODE_BY_ID.get(run.episode);
  if (!episode || !prepareStoryRun(campaign, episode, run.id)) return campaign;
  const next = structuredClone(campaign);
  const encounter = next.encounters[episode.id] ??= { starts: 0, wins: 0, losses: 0, last: null };
  encounter.starts++;
  const rival = next.rivals[episode.rival] ??= { starts: 0, wins: 0, losses: 0, last: null, episode: episode.id };
  rival.starts++;
  rival.episode = episode.id;
  for (const id of [episode.id, `chapter:${episode.chapter}`, ...(episode.card ? [`invite:${episode.id}`] : [])]) {
    if (!next.seen.includes(id)) next.seen.push(id);
  }
  next.active = { ...run };
  return next;
}

export function settleStoryRun(campaign: Campaign, id: string, outcome: StoryOutcome, distance: number, date: string): { next: Campaign; receipt: StoryReceipt } | null {
  if (campaign.receipts[id]) return { next: campaign, receipt: campaign.receipts[id] };
  if (campaign.active?.id !== id) return null;
  const run = campaign.active;
  const episode = EPISODE_BY_ID.get(run.episode);
  if (!episode) return null;
  const next = structuredClone(campaign);
  next.active = null;
  next.last = id;
  next.updated = date;

  const main = episode.kind === 'main';
  const win = outcome === 'win';
  const first = win && run.first;
  const metres = outcome === 'abandoned' || !Number.isFinite(distance) ? 0 : Math.max(0, Math.round(distance));
  const stats = next.stats;
  const encounter = next.encounters[episode.id];
  const rival = next.rivals[episode.rival];
  encounter.last = rival.last = outcome;
  if (win) {
    stats.wins++;
    encounter.wins++;
    rival.wins++;
    if (main) stats.mainWins++;
    stats.bestStreak = Math.max(stats.bestStreak, ++stats.streak);
  } else {
    stats.streak = 0;
    if (main && run.first && !next.clearedAt) stats.mainUnbeaten = false;
    if (outcome === 'loss') {
      stats.losses++;
      encounter.losses++;
      rival.losses++;
      if (main) stats.mainLosses++;
    } else {
      stats.abandoned++;
      if (main) stats.mainAbandons++;
    }
  }
  next.metres += metres;
  next.recordDistance = Math.max(next.recordDistance, metres);

  const award = win ? run.winTP : outcome === 'loss' ? run.lossTP : 0;
  const room = Math.max(0, run.limit - tuningStep(next.tuning) - next.tuning.pending);
  const tp = Math.max(0, Math.min(award, room * 100 - next.tuning.tp));
  const total = next.tuning.tp + tp;
  next.tuning.pending += Math.floor(total / 100);
  next.tuning.tp = total % 100;

  const tier = episode.difficulty;
  const grossDP = win ? !run.first ? 50 : run.retry || tier === 'hard' ? 150 : tier === 'easy' ? 50 : 100
    : outcome === 'loss' && run.first && tier !== 'easy' ? 50 : 0;
  const paints = storyPaints(next).slice(next.paintUnlocked.length);
  const dp = Math.max(0, Math.min(grossDP, paints.length * 100 - next.dp));
  const dressTotal = next.dp + dp;
  const paint = paints.slice(0, Math.floor(dressTotal / 100)).map(item => item.id);
  next.dp = dressTotal % 100;
  next.paintUnlocked.push(...paint);

  let card: number | undefined;
  if (first) {
    next.cleared.push(episode.id);
    if (main) {
      next.rep += 10;
      next.rankXP += 10;
      const binding = next.bindings.find(item => item.episodeId === episode.id);
      if (binding) {
        card = binding.position;
        next.cards.push({ position: card, rival: binding.rival, episode: episode.id, date });
        next.rankXP += 20;
        if (card === 1) next.clearedAt = date;
      }
    } else if (episode.kind === 'side') {
      next.rep += 3;
      next.rankXP += 5;
      const arc = SIDE_ARCS.find(item => item.episodes.at(-1)?.id === episode.id);
      if (arc) {
        next.rep += 5;
        next.rankXP += 10;
        titleForStep(next.titles, arc.reward, true);
      }
    }
  }
  const mainClears = next.cleared.filter(key => EPISODE_BY_ID.get(key)?.kind === 'main').length;
  const sideClears = next.cleared.filter(key => EPISODE_BY_ID.get(key)?.kind === 'side').length;
  for (const [count, title] of [[5, 'Beginner Racer'], [15, 'Midnight Racer'], [30, 'The Fastest Gene'], [60, 'A Car Like No Other'],
    [70, 'Tune Supremacist'], [100, 'Midnight Expressway Legend']] as const) titleForStep(next.titles, title, mainClears >= count);
  for (const [position, title] of [[10, 'Listed'], [5, 'Elite Five'], [3, 'Midnight Elite'], [1, 'Most Wanted']] as const) {
    titleForStep(next.titles, title, next.cards.some(item => item.position === position));
  }
  for (const [km, title] of MILESTONES) titleForStep(next.titles, title, next.metres >= km * 1000);
  titleForStep(next.titles, 'Complete Legacy', sideClears === 36);
  titleForStep(next.titles, 'Undefeated Highway Dominator', !!next.clearedAt && next.stats.mainUnbeaten);
  titleForStep(next.titles, 'Clean Run', next.stats.bestStreak >= 10);
  titleForStep(next.titles, 'Century Streak', next.stats.bestStreak >= 100);

  const receipt = { run: id, episode: episode.id, outcome, first, tp, dp, metres, card,
    rep: next.rep - campaign.rep, titles: next.titles.filter(title => !campaign.titles.includes(title)), paint };
  next.receipts[id] = receipt;
  return { next, receipt };
}
