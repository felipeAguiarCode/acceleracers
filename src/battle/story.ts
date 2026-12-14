import { CIRCUITS } from '../circuits';
import type { CourseConfig } from '../courses';
import { CARS } from '../game';
import { ALL_RIVALS } from './rivals';
import type { Difficulty } from './rubberBand';
import { CARD_RIVALS, CHAPTER_DIALOGUE, CHAPTER_NAMES, MAIN_DIALOGUE, MAIN_SCRIPT, SIDE_REACTIONS, SIDE_SCRIPT } from './storyScript';

export const STARTER_IDS = ['f40', 'bmw-m2', 'toyota-ae86'] as const;
export const STORY_CONTENT_VERSION = 1;
export type StoryKind = 'main' | 'side' | 'endless';
type Position = number;

export interface StoryEpisode {
  id: string;
  kind: StoryKind;
  order: number;
  chapter: string;
  title: string;
  circuit: string;
  rival: string;
  car?: string;
  difficulty: Difficulty;
  traffic: CourseConfig['id'];
  requires: readonly string[];
  message: string;
  briefing: string;
  winLine: string;
  lossLine: string;
  card?: Position;
}

const mainId = (number: number) => `ep-${String(number).padStart(3, '0')}`;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => mainId(from + i));
const roads = ['c1-inner', 'kasumi-expressway', 'yokohane-down', 'shiosai', 'hanshin-run', 'wangan-west', 'aonami-crossway', 'sakura', 'kurotake', 'underground'];
const mainRoadOrder = [0, 1, 3, 2, 0, 4, 5, 1, 6, 0] as const;

export const EPISODES: readonly StoryEpisode[] = MAIN_SCRIPT.map(([title, rival, message, car], index) => {
  const order = index + 1;
  const chapter = Math.floor(index / 10);
  const slot = index % 10;
  const first = chapter * 10 + 1;
  const requires = chapter > 1 ? [mainId(index)]
    : slot < 4 ? (chapter ? [mainId(first - 1)] : [])
    : slot === 4 ? range(first, first + 3)
    : slot < 9 ? [mainId(first + 4)] : range(first, first + 8);
  const card = slot === 9 ? 10 - chapter : undefined;
  const [briefing, winLine, lossLine] = MAIN_DIALOGUE[index];
  return {
    id: mainId(order), order, kind: 'main', chapter: CHAPTER_NAMES[chapter], title, rival, car, requires, message, briefing, winLine, lossLine, card,
    circuit: roads[chapter < 2 ? mainRoadOrder[slot] : (mainRoadOrder[slot] + chapter) % roads.length],
    difficulty: chapter < 3 ? 'easy' : chapter < 8 ? 'normal' : card ? 'hard' : 'normal',
    traffic: chapter < 2 ? 'easy' : slot === 4 ? 'hard' : 'normal',
  };
});

export const SIDE_ARCS = SIDE_SCRIPT.map(([title, afterChapter, reward, scenes], arc) => {
  const id = `side-${arc + 1}`;
  const episodes: StoryEpisode[] = scenes.map(([rival, message, car], slot) => ({
    id: `${id}-${slot + 1}`, order: arc * 3 + slot + 1, kind: 'side', chapter: title,
    title: SIDE_REACTIONS[arc * 3 + slot][0], rival, car, message,
    winLine: SIDE_REACTIONS[arc * 3 + slot][1], lossLine: SIDE_REACTIONS[arc * 3 + slot][2],
    briefing: slot === 0 ? `${title}. Um antigo rival marcou um encontro fora da disputa pelo quadro.`
      : slot === 1 ? `${title}. Volte à estrada para a segunda parte do desafio.` : `${title}. Resolva a disputa desta noite na linha de chegada.`,
    requires: [slot === 0 ? mainId(afterChapter * 10) : `${id}-${slot}`],
    circuit: roads[(arc + slot + 1) % roads.length], difficulty: arc < 3 ? 'easy' : 'normal', traffic: 'easy',
  }));
  return { id, title, afterChapter, reward, episodes };
});

const epilogue = [
  'Passaram a noite falando do seu primeiro desafio. Quis voltar à saída para ouvir o resto.',
  'Antes eu tinha um número para defender. Agora posso escolher o motivo de cada corrida.',
  'O quadro conta onde eu terminei. Esta corrida conta por que continuei.',
  'Você ainda pega aquela curva do mesmo jeito. Vim ver se consigo chegar junto.',
  'Ainda tem gente que encontra meu nome naquele card. A pista me conhece por outras histórias.',
  'As luzes acendem no mesmo horário. Hoje, para variar, seu nome já está no rádio antes do meu.',
  'Deixei o enquadramento daquela chegada guardado. Vamos dar outra foto para a oficina.',
  'Quando o rádio fala de você, eu lembro de um trecho que nunca chegamos a disputar juntos.',
  'A baía não precisa mais esperar pelo desafio do segundo. Ela pode ouvir os dois ao mesmo tempo.',
  'O primeiro continua no quadro. Hoje eu só quero descobrir como você ainda arruma tempo para voltar.',
];
export const ENDLESS: readonly StoryEpisode[] = CARD_RIVALS.map((rival, i) => ({
  id: `endless-${i + 1}`, order: i + 1, kind: 'endless', chapter: 'Endless Midnight',
  title: `Depois do Card #${10 - i}`, requires: [mainId(100)], rival, message: epilogue[i],
  briefing: 'Reencontre um antigo titular em uma corrida de legado. O resultado fica no seu Tuning Card.',
  winLine: 'Quis medir como você corre depois da última conquista. Tive uma boa resposta na linha.',
  lossLine: 'Hoje a chegada ficou comigo. O legado que você construiu continua no quadro.',
  circuit: roads[(i + 3) % roads.length], difficulty: i > 5 ? 'hard' : 'normal', traffic: 'normal',
}));
export const STORY_EPISODES = [...EPISODES, ...SIDE_ARCS.flatMap(arc => arc.episodes), ...ENDLESS];
export const EPISODE_BY_ID: ReadonlyMap<string, StoryEpisode> = new Map(STORY_EPISODES.map(episode => [episode.id, episode]));
export const CHAPTERS = CHAPTER_NAMES.map((title, i) => ({
  id: `chapter-${i + 1}`, title, episodes: EPISODES.slice(i * 10, i * 10 + 10), position: 10 - i, rep: 90 + i * 100,
  intro: CHAPTER_DIALOGUE[i][0], outro: CHAPTER_DIALOGUE[i][1],
}));
export const BLACK_CARDS = CARD_RIVALS.map((rival, i) => ({ position: 10 - i, rival, episodeId: mainId((i + 1) * 10) }));

export function validateStoryContent(episodes = STORY_EPISODES): string[] {
  const issues: string[] = [];
  const known = new Set<string>();
  for (const episode of episodes) {
    if (known.has(episode.id)) issues.push(`ID duplicado: ${episode.id}`);
    for (const dependency of episode.requires) if (!known.has(dependency)) issues.push(`${episode.id}: requisito ausente ou circular (${dependency})`);
    if (!CIRCUITS.some(track => track.id === episode.circuit && !track.heartRoad && !track.lapLength)) issues.push(`${episode.id}: pista indisponível`);
    const rival = ALL_RIVALS.find(candidate => candidate.id === episode.rival);
    if (!rival || !CARS.some(car => car.id === (episode.car ?? rival.carId) && !car.taxiBase)) issues.push(`${episode.id}: rival ou carro indisponível`);
    if (![episode.message, episode.briefing, episode.winLine, episode.lossLine].every(line => line.trim())) issues.push(`${episode.id}: diálogo ausente`);
    known.add(episode.id);
  }
  const cards = episodes.filter(episode => episode.kind === 'main' && episode.card !== undefined);
  if (episodes.filter(episode => episode.kind === 'main').length !== 100 || cards.length !== 10 ||
      new Set(cards.map(episode => episode.rival)).size !== 10 ||
      cards.some((episode, index) => episode.card !== 10 - index || episode.order !== (index + 1) * 10)) issues.push('Campanha principal ou Black Cards incompletos');
  if (!STARTER_IDS.every(id => CARS.some(car => car.id === id))) issues.push('Um carro inicial está indisponível');
  return issues;
}
