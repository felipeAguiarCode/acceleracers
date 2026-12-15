import { CARS } from '../game';
import { paintChoices } from '../paints';
import { BLACK_CARDS, EPISODE_BY_ID, EPISODES, SIDE_ARCS, STARTER_IDS, STORY_CONTENT_VERSION, type StoryEpisode } from './story';

const MILESTONES = [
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

export function prepareStoryRun(campaign: Campaign, episode: StoryEpisode, id: string): StoryRun | null {
  const status = episodeStatus(campaign, episode);
  if (campaign.active || campaign.receipts[id] || (status !== 'available' && status !== 'cleared')) return null;
  const first = status !== 'cleared';
  const main = episode.kind === 'main';
  // Keep the old receipt fields readable while new races use fixed vehicle profiles.
  return { id, episode: episode.id, limit: 34, winTP: 0, lossTP: 0,
    first, retry: first && main && campaign.encounters[episode.id]?.last === 'loss' };
}

const titleForStep = (titles: string[], value: string, condition: boolean) => {
  if (condition && !titles.includes(value)) titles.push(value);
};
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

  const tp = 0;
  const grossDP = win ? !run.first ? 50 : run.retry ? 150 : episode.dressPoints
    : outcome === 'loss' && run.first && episode.dressPoints > 50 ? 50 : 0;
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
      const binding = next.bindings.find(item => item.episodeId === episode.id);
      if (binding) {
        card = binding.position;
        next.cards.push({ position: card, rival: binding.rival, episode: episode.id, date });
        if (card === 1) next.clearedAt = date;
      }
    } else if (episode.kind === 'side') {
      next.rep += 3;
      const arc = SIDE_ARCS.find(item => item.episodes.at(-1)?.id === episode.id);
      if (arc) {
        next.rep += 5;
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
