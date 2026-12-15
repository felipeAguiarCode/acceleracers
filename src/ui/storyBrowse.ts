import { rivalById, rivalCar, type RivalProfile } from '../battle/rivals';
import { CHAPTERS, ENDLESS, EPISODE_BY_ID, SIDE_ARCS, type StoryEpisode } from '../battle/story';
import { episodeStatus, frontier, requiredRep, type Campaign } from '../battle/storyProgress';
import { CIRCUITS } from '../circuits';
import { CARS, carTitle } from '../game';
import { drawCircuitMap, MAP_HEIGHT, MAP_WIDTH } from './circuitMap';
import { faceBox } from '../battle/faces';

export type StoryLibrary = 'map' | 'side' | 'endless';
type Direction = 'left' | 'right' | 'up' | 'down';
type Lane = 'episodes' | 'challenges';
type EpisodeGroup = { id: string; title: string; subtitle: string; challenges: readonly StoryEpisode[] };
type Selection = { group: number; challenge: number; lane: Lane };

export const storyLibrary = (page: string): page is StoryLibrary => page === 'map' || page === 'side' || page === 'endless';

const libraries: Record<StoryLibrary, readonly EpisodeGroup[]> = {
  map: CHAPTERS.map(chapter => ({
    id: chapter.id, title: chapter.title, subtitle: `Black Card #${chapter.position}`, challenges: chapter.episodes,
  })),
  side: SIDE_ARCS.map(arc => ({
    id: arc.id, title: arc.title, subtitle: `Após o capítulo ${arc.afterChapter}`, challenges: arc.episodes,
  })),
  endless: [
    { id: 'endless-10', title: 'Reencontros na estrada', subtitle: 'Black Cards #10–#6', challenges: ENDLESS.slice(0, 5) },
    { id: 'endless-05', title: 'De volta ao topo', subtitle: 'Black Cards #5–#1', challenges: ENDLESS.slice(5) },
  ],
};
const stateText = { available: 'Disponível', cleared: 'Concluído', locked: 'Bloqueado', racing: 'Em curso' } as const;
const safe = (value: string | number) => String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const pad = (value: number) => String(value).padStart(2, '0');
const shot = (episode: StoryEpisode) => `assets/ui/circuits/${episode.circuit}.webp`;
const wrap = (value: number, length: number) => (value + length) % length;
const episodeRival = (campaign: Campaign, episode: StoryEpisode) =>
  rivalById(campaign.bindings.find(binding => binding.episodeId === episode.id)?.rival ?? episode.rival);
const rivalSlot = (rival: RivalProfile | null) => rival
  ? `<span class="story-rival-slot" aria-hidden="true" data-story-rival="${safe(rival.id)}"></span>`
  : '<span class="story-rival-slot" aria-hidden="true" data-unknown><span class="story-rival-unknown">?</span></span>';

function mountPortraits(area: HTMLElement) {
  for (const slot of area.querySelectorAll<HTMLElement>('[data-story-rival]')) {
    const rival = rivalById(slot.dataset.storyRival);
    slot.append(faceBox(rival.id, rival.nick, { expression: 'signature', label: false }));
  }
}

export function createStoryBrowser(ui: {
  brief(episode: StoryEpisode): void;
  exit(): void;
  cursor(): void;
  confirm(): void;
}) {
  const selections = new Map<StoryLibrary, Selection>();
  const maps = new Map<string, HTMLCanvasElement>();
  let root: HTMLElement | null = null;
  let campaign: Campaign | null = null;
  let library: StoryLibrary = 'map';

  const groups = () => libraries[library];
  const current = () => selections.get(library)!;
  const challenges = () => groups()[current().group].challenges;
  function suggested(group: EpisodeGroup) {
    return Math.max(0, group.challenges.findIndex(episode => episodeStatus(campaign!, episode) === 'available'));
  }

  function drawPreview() {
    const preview = root?.querySelector<HTMLElement>('[data-story-challenge-preview]');
    if (!preview || !campaign) return;
    const episode = challenges()[current().challenge];
    const state = episodeStatus(campaign, episode);
    const rival = state === 'locked' ? null : episodeRival(campaign, episode);
    const car = rival ? CARS.find(candidate => candidate.id === episode.car) ?? rivalCar(rival) : null;
    const circuit = CIRCUITS.find(candidate => candidate.id === episode.circuit);
    const missing = episode.requires.filter(id => !campaign!.cleared.includes(id))
      .map(id => EPISODE_BY_ID.get(id)?.title ?? id);
    const rep = requiredRep(episode);
    const lockedReason = [
      ...(missing.length ? [`Conclua ${missing.join(', ')}.`] : []),
      ...(campaign.rep < rep ? [`Requer ${rep} REP.`] : []),
    ].join(' ');
    const distance = circuit ? `${(circuit.profile.length / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km` : '';
    preview.innerHTML = `<div class="story-challenge-map" aria-label="Traçado da pista"></div>
      <div class="story-challenge-intel">
        ${rivalSlot(rival)}
        <div><small data-state="${state}">${episode.card ? `Black Card #${episode.card} · ` : ''}${stateText[state]}</small>
          <h4>${safe(episode.title)}</h4><p>${rival && car ? `${safe(rival.nick)} · ${safe(carTitle(car))}` : 'Rival oculto'}</p>
          <p>${safe(circuit?.name ?? episode.circuit)}${distance ? ` · ${distance}` : ''}</p></div>
      </div>
      ${lockedReason ? `<p class="story-challenge-locked">${safe(lockedReason)}</p>` : ''}
      <button class="story-challenge-brief" type="button" data-story-brief>${state === 'locked' ? 'Ver requisitos' : 'Briefing da corrida'}</button>`;
    mountPortraits(preview);
    if (!circuit) return;
    let canvas = maps.get(circuit.id);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = MAP_WIDTH;
      canvas.height = MAP_HEIGHT;
      canvas.setAttribute('aria-hidden', 'true');
      drawCircuitMap(circuit, canvas);
      maps.set(circuit.id, canvas);
    }
    preview.querySelector('.story-challenge-map')?.append(canvas);
  }

  function drawChallenges() {
    const grid = root?.querySelector<HTMLElement>('.story-challenge-grid');
    if (!grid || !campaign) return;
    grid.toggleAttribute('data-short', challenges().length <= 3);
    grid.innerHTML = challenges().map((episode, index) => {
      const state = episodeStatus(campaign!, episode);
      const rival = state === 'locked' ? null : episodeRival(campaign!, episode);
      const number = pad(episode.kind === 'main' ? episode.order : index + 1);
      const label = `${number} · ${episode.title} · ${rival?.nick ?? 'Rival oculto'} · ${stateText[state]}`;
      return `<button type="button" class="story-challenge-tile" data-story-challenge="${index}" data-story-id="${safe(episode.id)}" data-state="${state}" aria-label="${safe(label)}">
        <span class="story-challenge-number">${number}</span>${rivalSlot(rival)}
        <span class="story-challenge-caption">${rival ? `<b>${safe(rival.nick)}</b>` : ''}<em>${stateText[state]}</em></span></button>`;
    }).join('');
    mountPortraits(grid);
    grid.scrollTop = 0;
  }

  function paint(follow = false, focus = false) {
    if (!root) return;
    const selection = current();
    const group = groups()[selection.group];
    root.dataset.storyLane = selection.lane;
    const heading = root.querySelector('[data-story-challenge-heading]');
    if (heading) heading.textContent = group.title;
    const subtitle = root.querySelector('[data-story-challenge-subtitle]');
    if (subtitle) subtitle.textContent = group.subtitle;
    for (const lane of ['episodes', 'challenges'] as const) {
      const buttons = root.querySelectorAll<HTMLButtonElement>(lane === 'episodes' ? '[data-story-group]' : '[data-story-challenge]');
      const chosen = lane === 'episodes' ? selection.group : selection.challenge;
      for (const [index, button] of buttons.entries()) {
        const selected = index === chosen;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        // Each lane has a Tab stop. Directional input keeps its own distinct focus.
        button.tabIndex = selected ? 0 : -1;
        if (selected && follow && (lane === 'episodes' || lane === selection.lane)) {
          button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          if (focus && lane === selection.lane) button.focus({ preventScroll: true });
        }
      }
    }
  }

  function changeGroup(index: number, lane = current().lane) {
    const selection = current();
    const focus = !!document.activeElement?.closest('.story-browser');
    const changed = selection.group !== index;
    selection.group = index;
    selection.lane = lane;
    if (changed) {
      selection.challenge = suggested(groups()[index]);
      drawChallenges();
      drawPreview();
      ui.cursor();
    }
    paint(true, focus);
  }

  function confirm() {
    if (current().lane === 'episodes') {
      changeGroup(current().group, 'challenges');
      ui.confirm();
    } else ui.brief(challenges()[current().challenge]);
  }

  function back() {
    if (current().lane === 'episodes') return false;
    changeGroup(current().group, 'episodes');
    return true;
  }

  return {
    open(section: StoryLibrary, save: Campaign, episode?: StoryEpisode) {
      library = section;
      campaign = save;
      const target = episode ?? (section === 'map' ? frontier(save) : undefined);
      if (!episode && selections.has(section)) return;
      const index = Math.max(0, groups().findIndex(group => group.challenges.some(entry => entry.id === target?.id)));
      const group = groups()[index];
      const challenge = target ? group.challenges.findIndex(entry => entry.id === target.id) : -1;
      selections.set(section, { group: index, challenge: challenge < 0 ? suggested(group) : challenge, lane: episode ? 'challenges' : 'episodes' });
    },
    reset() { selections.clear(); },
    mount(target: HTMLElement, section: StoryLibrary, save: Campaign) {
      campaign = save;
      root = target;
      library = section;
      if (!selections.has(section)) this.open(section, save);
      target.innerHTML = `<section class="story-episode-rack" aria-label="Episódios">
        <div class="story-browser-cap"><h3>Episódios</h3>
          <div class="story-chapter-controls"><button type="button" data-story-episode-step="-1" aria-label="Episódio anterior">‹</button>
            <button type="button" data-story-episode-step="1" aria-label="Próximo episódio">›</button></div>
        </div>
        <div class="story-episode-track">${groups().map((group, index) => {
          const done = group.challenges.filter(episode => save.cleared.includes(episode.id)).length;
          const state = done === group.challenges.length ? 'cleared' : episodeStatus(save, group.challenges[0]);
          return `<button type="button" class="story-episode-tile" data-story-group="${index}" data-story-id="${group.id}" data-state="${state}">
            <span class="story-episode-orb"><img src="${safe(shot(group.challenges.at(-1)!))}" alt="" draggable="false">
              <span class="story-episode-title">${safe(group.title)}</span>
            </span>
            <span class="story-episode-number">${pad(index + 1)}</span>
            <small class="story-episode-status">${state === 'locked' ? 'Bloqueado' : `${done}/${group.challenges.length} desafios`}</small>
          </button>`;
        }).join('')}</div>
      </section>
      <section class="story-challenge-rack" aria-label="Rivais do episódio">
        <div class="story-browser-cap"><h3>Rivais <span data-story-challenge-heading></span></h3><small data-story-challenge-subtitle></small></div>
        <div class="story-challenge-body"><div class="story-challenge-grid"></div><aside class="story-challenge-preview" data-story-challenge-preview></aside></div>
      </section>
      <button class="story-browser-back" type="button" data-story-browser-back>‹ Voltar</button>`;
      drawChallenges();
      drawPreview();
      paint(true);
      target.onclick = event => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button');
        if (!button) return;
        const { storyGroup, storyChallenge, storyEpisodeStep } = button.dataset;
        if (storyGroup !== undefined) changeGroup(Number(storyGroup), 'episodes');
        else if (storyEpisodeStep) changeGroup(wrap(current().group + Number(storyEpisodeStep), groups().length));
        else if (storyChallenge !== undefined) {
          current().lane = 'challenges';
          current().challenge = Number(storyChallenge);
          confirm();
        } else if (button.hasAttribute('data-story-brief')) {
          current().lane = 'challenges';
          confirm();
        } else if (button.hasAttribute('data-story-browser-back') && !back()) ui.exit();
      };
      target.addEventListener('focusin', event => {
        const button = event.target as HTMLButtonElement;
        if (button.dataset.storyGroup === undefined && button.dataset.storyChallenge === undefined) return;
        const lane = button.dataset.storyGroup === undefined ? 'challenges' : 'episodes';
        if (current().lane !== lane) { current().lane = lane; paint(); }
      });
    },
    hide() { root = null; },
    confirm,
    back,
    stepGroup(step: number) { changeGroup(wrap(current().group + step, groups().length)); },
    move(direction: Direction) {
      if (!root) return;
      const selection = current();
      const step = direction === 'left' || direction === 'up' ? -1 : 1;
      if (selection.lane === 'episodes') {
        if (direction === 'down') { changeGroup(selection.group, 'challenges'); ui.cursor(); }
        else if (direction !== 'up') changeGroup(wrap(selection.group + step, groups().length));
        return;
      }
      const grid = root.querySelector('.story-challenge-grid')!;
      const columns = Number(getComputedStyle(grid).getPropertyValue('--story-challenge-cols')) || 3;
      const vertical = direction === 'up' || direction === 'down';
      if (direction === 'up' && selection.challenge < columns) { changeGroup(selection.group, 'episodes'); ui.cursor(); return; }
      const count = challenges().length;
      if (direction === 'down' && (Math.floor(selection.challenge / columns) + 1) * columns >= count) return;
      const next = vertical ? Math.min(count - 1, selection.challenge + columns * step) : wrap(selection.challenge + step, count);
      if (next === selection.challenge) return;
      selection.challenge = next;
      ui.cursor();
      drawPreview();
      paint(true, !!document.activeElement?.closest('.story-browser'));
    },
  };
}
