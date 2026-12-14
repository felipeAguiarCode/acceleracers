import { rivalById, rivalCar } from '../battle/rivals';
import { CHAPTERS, EPISODE_BY_ID, EPISODES, STARTER_IDS, type StoryEpisode } from '../battle/story';
import { applyUpgrade, BASIC_PARTS, driverRank, episodeStatus, frontier, invitation, redistribute, requiredRep, storyAura,
  storyBoard, storyCarColor, storyPaints, storyPosition, storySetup, tuningStep, type Campaign } from '../battle/storyProgress';
import type { createStoryStore } from '../battle/storySave';
import { CARS, carTitle, type CarConfig, type Transmission } from '../game';
import { CIRCUITS } from '../circuits';
import type { GarageView } from '../renderer';
import { faceBox } from '../battle/faces';
import { menuIconHtml, type MenuIcon } from './menuOptions';
import { MENU_PRINTS } from './menuPrints';
import { createStoryBrowser, storyLibrary, type StoryLibrary } from './storyBrowse';

type Store = ReturnType<typeof createStoryStore>;
export interface StoryHubHost {
  open(): void;
  read: Store['read'];
  create: Store['create'];
  update: Store['update'];
  recover: Store['recover'];
  launch(id: string, gearbox: Transmission): string;
  issues: readonly string[];
}
type Page = StoryLibrary | 'welcome' | 'starter' | 'hub' | 'board' | 'garage' | 'parts'
  | 'setup' | 'paint' | 'card' | 'titles' | 'options' | 'reset' | 'brief' | 'result';
type Spotlight = { title: string; image: string; caption: string; track?: string; badge?: string; tone?: string; rival?: string; car?: string };
type Action = {
  label: string; run: () => void; detail: string; disabled: boolean; id?: string; chip?: string;
  icon?: MenuIcon; tag?: string; tone?: string; picture?: string; spotlight?: Spotlight;
};
const safe = (value: string | number) => String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const km = (metres: number) => (metres / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const carOf = (id: string) => CARS.find(car => car.id === id)!;
const status = { available: 'DISPONÍVEL', cleared: 'CONCLUÍDO · REJOGAR', locked: 'BLOQUEADO', racing: 'EM CURSO' } as const;
const invites = { hidden: 'OCULTO', rumored: 'RUMOR', eligible: 'CONVITE DISPONÍVEL', invited: 'CONVIDADO', challenged: 'EM DISPUTA', defeated: 'VENCIDO' } as const;
const introShot = 'assets/ui/modes/mode-story.webp';
const nightShot = 'assets/ui/modes/game-race.webp';
const circuitName = (id: string) => CIRCUITS.find(track => track.id === id)?.name ?? id;
const courseShot = (id: string) => `assets/ui/circuits/${id}.webp`;
const featureShot = (id: string) => {
  const name = circuitName(id).toLowerCase();
  const print = MENU_PRINTS.find(item => item.track.toLowerCase() === name);
  return print ? `assets/ui/${print.image}.webp` : courseShot(id);
};
const metric = (label: string, value: string | number) => `<div class="story-metric"><small>${safe(label)}</small><strong>${safe(value)}</strong></div>`;
const metrics = (...items: [string, string | number][]) => `<div class="story-metrics">${items.map(([label, value]) => metric(label, value)).join('')}</div>`;
const panel = (title: string, body: string) => `<section class="story-panel"><h3 class="story-panel-cap">${safe(title)}</h3><div class="story-panel-content">${body}</div></section>`;
const progress = (label: string, value: number, max: number, tone = '') => `<div class="story-progress" data-tone="${tone}">
  <span>${safe(label)} <b>${value}/${max}</b></span><progress value="${value}" max="${max}"></progress></div>`;
const hero = (shot: Spotlight) => `<figure class="story-feature" data-tone="${shot.tone ?? ''}">
  <img class="story-feature-scene" src="${safe(shot.image)}" alt="" draggable="false">
  ${shot.car ? `<img class="story-feature-car" src="${safe(shot.car)}" alt="" draggable="false">` : ''}
  <figcaption><div ${shot.rival ? `data-story-portrait="${safe(shot.rival)}"` : ''}></div>
    <div>${shot.track ? `<small>${safe(shot.track)}</small>` : ''}<h3>${safe(shot.title)}</h3>
    ${shot.caption ? `<p>${safe(shot.caption)}</p>` : ''}</div></figcaption>
  ${shot.badge ? `<b class="story-feature-badge">${safe(shot.badge)}</b>` : ''}</figure>`;

export function createStoryHub(host: StoryHubHost, ui: {
  close(): void;
  view(view: GarageView): void;
  thumb(id: string): string | null;
  transmission(): Transmission;
  keys(): string;
  sound(kind: 'cursor' | 'confirm' | 'error' | 'cancel'): void;
}) {
  let root: HTMLElement | null = null;
  let page: Page = 'welcome';
  let cursor = 0;
  let actions: Action[] = [];
  let parents: Page[] = [];
  let error = '';
  let episode: StoryEpisode | undefined;
  let gearbox: Transmission = 'manual';
  let paint: string | null = null;
  let starter: string | null = null;
  let draftPower = 0;
  let preview = '';
  let lastShown: string | null = null;
  let launched = false;
  let detailHtml = '';
  const browser = createStoryBrowser({
    brief: chooseEpisode, exit: back, cursor: () => ui.sound('cursor'), confirm: () => ui.sound('confirm'),
  });

  function show(next: Page, push = true) {
    if (push && page !== next) parents.push(page);
    page = next;
    cursor = 0;
    error = '';
    render();
  }
  function back() {
    if (launched) return;
    ui.sound('cancel');
    if (storyLibrary(page) && browser.back()) return;
    const parent = parents.pop();
    if (parent) show(parent, false);
    else if (page === 'hub' || page === 'result') show('welcome', false);
    else ui.close();
  }
  function act(label: string, run: () => void, detail = '', disabled = false, options: Partial<Action> = {}) {
    actions.push({ label, detail, run, disabled, ...options });
  }
  function choose(index: number) {
    if (launched || !actions[index]) return;
    const action = actions[index];
    if (action.disabled) { ui.sound('error'); return; }
    cursor = index;
    try { error = ''; ui.sound('confirm'); action.run(); }
    catch (cause) { ui.sound('error'); error = cause instanceof Error ? cause.message : 'Não foi possível salvar.'; render(); }
  }
  function chooseEpisode(candidate: StoryEpisode) {
    const { campaign } = host.read();
    if (campaign && invitation(campaign, candidate) === 'eligible') {
      host.update(current => ({ ...current, seen: [...current.seen, `invite:${candidate.id}`] }));
    }
    episode = candidate;
    gearbox = ui.transmission();
    show('brief');
  }
  function browse(section: StoryLibrary, campaign: Campaign, target?: StoryEpisode) {
    browser.open(section, campaign, target);
    show(section);
  }
  function setPreview(car: CarConfig | null, color: string | null) {
    const key = car ? `${car.id}/${color ?? car.color}` : '';
    if (key !== preview) {
      preview = key;
      ui.view(car ? { shot: 'rival', rival: { id: car.id, paint: color ?? car.color, accent: '#e55d6b', headlights: false } } : { shot: 'title' });
    }
  }
  function photo(car: CarConfig) {
    const url = ui.thumb(car.id);
    return url ? `<img class="story-car-thumb" src="${safe(url)}" alt="" draggable="false">` : '';
  }
  function drawDetail(reset = false) {
    const detail = root?.querySelector<HTMLElement>('.story-detail');
    if (!detail) return;
    const shot = actions[cursor]?.spotlight;
    detail.innerHTML = (shot ? hero(shot) : '') + detailHtml;
    if (reset) detail.scrollTop = 0;
    detail.querySelectorAll<HTMLElement>('[data-story-portrait]').forEach(slot => {
      const rival = rivalById(slot.dataset.storyPortrait);
      slot.append(faceBox(rival.id, rival.nick, { size: 'lg', side: 'rival', expression: 'signature', label: false }));
    });
  }
  function tracks(campaign: Campaign, power = campaign.tuning.extraPower) {
    const car = carOf(campaign.car);
    const tuning = { ...campaign.tuning, extraPower: power };
    const setup = storySetup(car, tuning);
    const segments = (stock: number, adjustable: number) => Array.from({ length: 24 }, (_, i) =>
      `<i class="${i < stock ? 'base' : i < stock + adjustable ? 'extra' : ''}"></i>`).join('');
    return panel('Car Setting', `<div class="story-setup">
      ${metrics(['Potência', `${setup.hp} cv`], ['Potencial', `${setup.potential} cv`], ['Perfil', setup.profile], ['Estágio', `${tuningStep(tuning)}/34`])}
      <label>Power <b>${setup.power}</b><span aria-hidden="true">${segments(tuning.bp, power)}</span></label>
      <label>Handling <b>${setup.handling}</b><span aria-hidden="true">${segments(tuning.bh, tuning.ap - power)}</span></label>
      <p>Aceleração +${Math.round((setup.accel - 1) * 100)}% · Velocidade +${Math.round((setup.top - 1) * 100)}% · Aderência +${Math.round((setup.grip - 1) * 100)}%</p>
      ${progress('Tuning Points', tuning.tp, 100)}
      ${tuning.pending ? `<p>${tuning.pending} créditos pendentes</p>` : ''}
    </div>`);
  }
  function render() {
    if (!root) return;
    actions = [];
    const { campaign, legacyClears, error: loadError, raw } = host.read();
    let title = '';
    let detail = '';
    let visual = '';
    let backdrop = nightShot;
    let previewCar: CarConfig | null = null;
    let color: string | null = null;
    if (page !== 'welcome' && page !== 'starter' && page !== 'reset' && !campaign) page = 'welcome';
    const save = campaign!;
    const position = campaign ? storyPosition(campaign) : null;
    const car = campaign ? carOf(campaign.car) : null;
    switch (page) {
      case 'welcome':
        title = 'Black List';
        backdrop = introShot;
        detail = campaign ? `${carTitle(car!)} · ${position ? '#' + position : 'Fora da lista'} · ${campaign.rep} REP`
          : 'Conquiste um lugar entre os dez pilotos mais procurados.';
        if (campaign) {
          act('Continuar campanha', () => show('hub'), `${campaign.name} · ${km(campaign.metres)} km`, false, { id: 'continue', icon: 'resume' });
          act('Opções da campanha', () => show('options'), '', false, { id: 'options', icon: 'options' });
          visual = hero({ image: introShot, track: 'Campanha salva', title: campaign.name, caption: carTitle(car!), badge: `RANK ${driverRank(campaign.rankXP)}` })
            + metrics(['Black Cards', `${campaign.cards.length}/10`], ['Notoriedade', `${campaign.rep} REP`], ['Odômetro', `${km(campaign.metres)} km`]);
        } else if (!loadError) {
          act('Nova campanha', () => { starter = null; show('starter'); }, 'Escolha seu primeiro carro.', !!host.issues.length, { id: 'new', icon: 'resume' });
          if (legacyClears) detail += ` · Histórico anterior: ${legacyClears}/9 episódios`;
          visual = hero({ image: introShot, title: 'A primeira noite', caption: 'Seu primeiro duelo começa na C1 Inner.', track: 'C1 INNER' })
            + metrics(['Capítulos', 10], ['Episódios principais', 100], ['Black Cards', 10]);
        } else {
          act('Recuperar backup', () => { host.recover(); show('hub'); }, '', false, { icon: 'restart' });
          if (raw !== null) act('Reiniciar campanha', () => show('reset'), '', false, { icon: 'defaults' });
          visual = hero({ image: introShot, title: 'Save da campanha', caption: 'Recupere o backup ou confirme uma nova campanha.' });
        }
        act('Seleção de modos', ui.close, '', false, { icon: 'quit' });
        break;
      case 'starter': {
        title = 'Seu primeiro carro';
        const index = Math.min(cursor, STARTER_IDS.length - 1);
        previewCar = carOf(starter ?? STARTER_IDS[index]);
        detail = `${carTitle(previewCar)} · ${previewCar.powerPs} cv · ${previewCar.maxSpeed} km/h · ${previewCar.gears} marchas`;
        visual = panel(carTitle(previewCar), metrics(['Potência', `${previewCar.powerPs} cv`], ['Velocidade', `${previewCar.maxSpeed} km/h`], ['Câmbio', `${previewCar.gears} marchas`]));
        if (starter) {
          act('Confirmar carro', () => { host.create(starter!); browser.reset(); starter = null; parents = ['welcome']; show('hub', false); }, 'Este carro acompanha a campanha.', false, { id: 'create', icon: 'resume' });
          act('Escolher outro', () => { starter = null; cursor = 0; render(); }, '', false, { icon: 'cars' });
        } else for (const id of STARTER_IDS) {
          const item = carOf(id);
          act(carTitle(item), () => { starter = id; cursor = 0; render(); }, `${item.powerPs} cv · ${item.maxSpeed} km/h`, false, { id, picture: ui.thumb(id) ?? undefined });
        }
        break;
      }
      case 'hub': {
        title = save.clearedAt ? 'Campeão da Black List' : 'Campanha';
        const next = frontier(save);
        detail = `${save.name} · ${carTitle(car!)}`;
        if (save.tuning.pending) act('Aplicar upgrades', () => show('garage'), `${save.tuning.pending} pendentes`, false, { id: 'upgrades', icon: 'game' });
        if (next) act('Próximo desafio', () => browse('map', save, next), next.title, false, { id: 'next', icon: 'resume' });
        if (save.clearedAt) act('Endless Midnight', () => browse('endless', save), 'Reencontros com os Black Cards', false, { id: 'endless', icon: 'restart' });
        act('Episódios da campanha', () => browse('map', save), '100 desafios em 10 capítulos', false, { id: 'chapters', icon: 'quality' });
        act('Histórias complementares', () => browse('side', save), '12 arcos opcionais', false, { id: 'side', icon: 'radio' });
        act('Black List e convites', () => show('board'), `${save.cards.length}/10 Black Cards`, false, { id: 'black-list', icon: 'styleRank' });
        act('Oficina', () => show('garage'), `Estágio ${tuningStep(save.tuning)}/34`, false, { id: 'garage', icon: 'game' });
        act('Tuning Card', () => show('card'), `${km(save.metres)} km`, false, { id: 'card', icon: 'meter' });
        act('Opções da campanha', () => show('options'), '', false, { id: 'options', icon: 'options' });
        visual = next ? hero({ image: next.id === EPISODES[0].id ? introShot : featureShot(next.circuit), title: next.title, track: circuitName(next.circuit), caption: next.briefing,
          badge: `EP ${String(next.order).padStart(2, '0')}`, rival: next.rival }) : hero({
          image: nightShot, title: 'Endless Midnight', track: 'Story Clear', caption: 'Reencontre os antigos titulares da Black List.', badge: '#1',
        });
        visual += metrics(['Posição', position ? `#${position}` : 'Fora da lista'], ['Notoriedade', `${save.rep} REP`], ['Black Cards', `${save.cards.length}/10`])
          + progress('Campanha principal', save.cleared.filter(id => EPISODE_BY_ID.get(id)?.kind === 'main').length, EPISODES.length);
        break;
      }
      case 'map': title = 'Campanha principal'; break;
      case 'side': title = 'Histórias complementares'; break;
      case 'endless': title = 'Endless Midnight'; break;
      case 'board':
        title = 'Black List';
        detail = `${position ? '#' + position : 'Fora da lista'} · ${save.rep} REP · ${save.cards.length}/10 selos`;
        visual = panel('Classificação atual', `<ol class="story-board">${storyBoard(save).map(({ position: rank, rival }) => {
          const player = rival === 'player';
          const model = player ? car! : rivalCar(rivalById(rival));
          const image = ui.thumb(model.id);
          return `<li ${player ? 'data-player' : ''}><strong>#${rank}</strong><span>${safe(player ? save.name : rivalById(rival).nick)}</span>
            ${image ? `<img src="${safe(image)}" alt="" loading="lazy">` : ''}</li>`;
        }).join('')}</ol>`);
        for (const binding of save.bindings) {
          const race = EPISODE_BY_ID.get(binding.episodeId);
          const rival = rivalById(binding.rival);
          if (race) {
            const state = invitation(save, race);
            const tone = state === 'defeated' ? 'cleared' : state === 'invited' || state === 'eligible' ? 'available' : 'locked';
            act(rival.nick, () => chooseEpisode(race), invites[state], false, {
              id: race.id, tag: '#' + binding.position, tone, picture: ui.thumb(rival.carId) ?? undefined,
              spotlight: { title: rival.nick, track: circuitName(race.circuit), caption: `${rival.name} · ${requiredRep(race)} REP`,
                image: courseShot(race.circuit), car: ui.thumb(rival.carId) ?? undefined, badge: `CARD #${binding.position}`, rival: rival.id, tone },
            });
          }
        }
        break;
      case 'brief': {
        if (!episode) { show('hub', false); return; }
        const race = episode;
        const rival = rivalById(save.bindings.find(binding => binding.episodeId === race.id)?.rival ?? race.rival);
        const circuit = CIRCUITS.find(item => item.id === race.circuit);
        const phase = episodeStatus(save, race);
        const locked = phase === 'locked' || phase === 'racing';
        title = race.title;
        detail = `${race.chapter} · ${status[phase]} · ${circuit?.name ?? race.circuit}`;
        backdrop = race.id === EPISODES[0].id ? introShot : featureShot(race.circuit);
        const missing = race.requires.filter(id => !save.cleared.includes(id)).map(id => EPISODE_BY_ID.get(id)?.title ?? id);
        visual = `<div class="story-rival">${hero({ title: rival.nick, track: circuitName(race.circuit), image: backdrop,
          caption: `${rival.name} · ${carTitle(race.car ? carOf(race.car) : rivalCar(rival))}`, rival: rival.id, badge: race.card ? `CARD #${race.card}` : status[phase], tone: phase })}</div>
          ${panel('Briefing', `<p>${safe(race.briefing)}</p><blockquote>${safe(phase === 'cleared' ? 'Uma nova corrida no mesmo trecho. Vamos nos encontrar na largada.' : race.message)}</blockquote>
          ${missing.length ? `<p>Conclua ${safe(missing.join(', '))}.</p>` : ''}
          ${save.rep < requiredRep(race) ? `<p>Requer ${requiredRep(race)} REP. Você tem ${save.rep}.</p>` : ''}`)}${tracks(save)}`;
        act(phase === 'cleared' ? 'Rejogar' : 'Largar', () => {
          error = host.launch(race.id, gearbox);
          if (error) ui.sound('error'); else launched = true;
          render();
        }, save.tuning.pending && race.kind === 'main' ? 'Aplique os upgrades pendentes primeiro.' : '',
        locked || (race.kind === 'main' && save.tuning.pending > 0), { id: 'race-start', icon: 'resume' });
        act(`Câmbio ${gearbox === 'manual' ? 'manual' : 'automático'}`, () => { gearbox = gearbox === 'manual' ? 'auto' : 'manual'; render(); }, '', false, { icon: 'game' });
        if (save.tuning.pending) act('Aplicar upgrades', () => show('garage'), '', false, { icon: 'quality' });
        if (save.tuning.ap) act('Car Setting', () => { draftPower = save.tuning.extraPower; show('setup'); }, '', false, { icon: 'meter' });
        break;
      }
      case 'garage': {
        title = 'Oficina';
        detail = carTitle(car!);
        previewCar = car;
        color = storyCarColor(save);
        visual = tracks(save);
        for (const branch of ['power', 'handling'] as const) {
          const lvl = branch === 'power' ? save.tuning.bp : save.tuning.bh;
          const basic = save.tuning.bp + save.tuning.bh < 20;
          act(branch === 'power' ? 'Instalar Power' : 'Instalar Handling', () => { host.update(current => applyUpgrade(current, branch)); render(); },
            basic ? BASIC_PARTS[branch][lvl] ?? 'Trilha completa' : `Ponto redistribuível ${save.tuning.ap + 1}/14`, !save.tuning.pending || (basic && lvl === 10),
            { id: branch, icon: branch === 'power' ? 'power' : 'game' });
        }
        act('Car Setting', () => { draftPower = save.tuning.extraPower; show('setup'); }, 'Redistribua pontos adicionais.', false, { id: 'setup', icon: 'meter' });
        act('Peças instaladas', () => show('parts'), '', false, { id: 'parts', icon: 'quality' });
        act('Dress-up', () => { paint = save.paint; show('paint'); }, `${save.dp}/100 DP`, false, { id: 'paint', icon: 'cars' });
        break;
      }
      case 'parts':
        title = 'Peças da oficina';
        detail = 'Os pontos básicos ficam instalados no carro da campanha.';
        visual = `<div class="story-parts">${(['power', 'handling'] as const).map(branch => panel(branch, `<ol>${BASIC_PARTS[branch].map((name, i) => {
          const installed = i < (branch === 'power' ? save.tuning.bp : save.tuning.bh);
          return `<li data-installed="${installed}"><b>${branch === 'power' ? 'P' : 'H'}${i + 1}</b><span>${safe(name)}<small>${installed ? 'Instalada' : 'Bloqueada'}</small></span></li>`;
        }).join('')}</ol>`)).join('')}</div>`;
        break;
      case 'setup':
        title = 'Car Setting';
        detail = `${save.tuning.ap} pontos redistribuíveis. Os pontos básicos permanecem instalados.`;
        previewCar = car;
        color = storyCarColor(save);
        visual = tracks(save, draftPower);
        act('Mais Power', () => { draftPower++; render(); }, '', draftPower >= save.tuning.ap, { icon: 'power' });
        act('Mais Handling', () => { draftPower--; render(); }, '', draftPower <= 0, { icon: 'game' });
        act('Confirmar ajuste', () => { host.update(current => redistribute(current, draftPower)); back(); }, '', false, { id: 'save-setup', icon: 'resume' });
        act('Cancelar ajuste', back, '', false, { icon: 'back' });
        break;
      case 'paint': {
        title = 'Dress-up';
        previewCar = car;
        const palette = storyPaints(save);
        const finish = palette.find(item => item.id === paint);
        color = finish?.color ?? null;
        detail = palette.length === save.paintUnlocked.length
          ? `Coleção completa · ${save.paintUnlocked.length}/${palette.length} pinturas`
          : `${save.dp}/100 DP · ${save.paintUnlocked.length}/${palette.length} pinturas`;
        visual = panel(finish?.name ?? 'Pintura de fábrica', progress('Dress-up Points', save.dp, 100)
          + metrics(['Coleção', `${save.paintUnlocked.length}/${palette.length}`], ['Veículo', car!.short]));
        act('Pintura de fábrica', () => { paint = null; render(); }, '', false, { chip: car!.color });
        for (const item of palette.filter(item => save.paintUnlocked.includes(item.id))) {
          act(item.name, () => { paint = item.id; render(); }, paint === item.id ? 'Em prévia' : '', false, { chip: item.color });
        }
        act('Confirmar pintura', () => { host.update(current => ({ ...current, paint })); back(); }, '', false, { id: 'save-paint', icon: 'resume' });
        break;
      }
      case 'card': {
        title = 'Tuning Card';
        const wins = save.stats.wins;
        const completed = wins + save.stats.losses;
        detail = `${save.name} · ${save.title} · ${carTitle(car!)}`;
        visual = `<section class="story-tuning-card" data-aura="${storyAura(save)}" style="--story-paint:${safe(storyCarColor(save) ?? car!.color)}">
          <div class="story-card-head"><span><small>${safe(save.title)}</small><b>${safe(save.name)}</b></span>
            <strong><small>RANK</small>${driverRank(save.rankXP)}</strong></div>
          <div class="story-card-car">${photo(car!)}<b>${safe(carTitle(car!))}</b></div>
          ${metrics(['Black List', position ? '#' + position : 'Fora da lista'], ['Cards', `${save.cards.length}/10`],
            ['Notoriedade', `${save.rep} REP`], ['Odômetro', `${km(save.metres)} km`])}</section>
          ${panel('Histórico do piloto', `${metrics(['Corridas', completed], ['Vitórias', wins], ['Derrotas', save.stats.losses], ['Abandonos', save.stats.abandoned])}
          <p>${completed ? Math.round(wins * 100 / completed) : 0}% de vitórias · ${save.rankXP} XP · ${save.paintUnlocked.length} pinturas</p>
          <p>Sequência ${save.stats.streak} · Recorde ${save.stats.bestStreak} · Maior sessão ${km(save.recordDistance)} km</p>
          <p>${save.clearedAt ? `Story Clear · ${new Date(save.clearedAt).toLocaleDateString('pt-BR')}` : safe(frontier(save)?.chapter ?? '')}
          · ${save.stats.mainUnbeaten ? 'Campanha principal invicta' : 'Campanha principal com derrotas ou abandonos'}</p>
          ${progress('Campanha principal', save.cleared.filter(id => EPISODE_BY_ID.get(id)?.kind === 'main').length, 100)}
          ${progress('Histórias complementares', save.cleared.filter(id => EPISODE_BY_ID.get(id)?.kind === 'side').length, 36)}`)}
          ${tracks(save)}`;
        act('Equipar título', () => show('titles'), '', false, { id: 'titles', icon: 'styleRank' });
        break;
      }
      case 'titles':
        title = 'Títulos';
        detail = save.title;
        visual = hero({ title: save.title, image: introShot, track: save.name, caption: carTitle(car!), badge: 'EQUIPADO' })
          + metrics(['Títulos na coleção', save.titles.length], ['Rank', driverRank(save.rankXP)]);
        for (const item of save.titles) act(item, () => { host.update(current => ({ ...current, title: item })); back(); }, item === save.title ? 'Equipado' : '',
          false, { icon: 'styleRank', tone: item === save.title ? 'cleared' : 'available' });
        break;
      case 'options':
        title = 'Opções da campanha';
        detail = `${save.name} · ${carTitle(car!)}`;
        visual = hero({ title: save.name, image: introShot, track: 'Campanha salva', caption: `${km(save.metres)} km · ${save.rep} REP` });
        act('Reiniciar campanha', () => show('reset'), 'Exige confirmação.', false, { id: 'reset', icon: 'restart' });
        act('Seleção de modos', ui.close, '', false, { icon: 'quit' });
        break;
      case 'reset':
        title = 'Reiniciar campanha?';
        detail = 'Sua campanha atual ficará arquivada como backup.';
        visual = panel('Campanha atual', `<p>${safe(campaign ? `${campaign.name} · ${carTitle(car!)}` : 'Save da campanha')}</p>
          <p>A nova campanha começa depois que você escolher outro carro nesta tela.</p>${campaign ? metrics(['Black Cards', `${save.cards.length}/10`], ['Odômetro', `${km(save.metres)} km`]) : ''}`);
        for (const id of STARTER_IDS) act(`Reiniciar com ${carTitle(carOf(id))}`, () => {
          host.create(id, true); browser.reset(); parents = ['welcome']; show('hub', false);
        }, '', false, { picture: ui.thumb(id) ?? undefined });
        act('Cancelar', back, '', false, { icon: 'back' });
        break;
      case 'result': {
        const result = save.last ? save.receipts[save.last] : undefined;
        title = result?.card === 1 ? 'Story Clear' : result?.card ? `Black Card #${result.card}` : 'Última corrida';
        const previous = result && EPISODE_BY_ID.get(result.episode);
        if (result) {
          const outcome = result.outcome === 'win' ? 'Vitória' : result.outcome === 'loss' ? 'Derrota' : 'Abandono';
          detail = `${previous?.title ?? ''} · ${outcome}`;
          if (previous) backdrop = featureShot(previous.circuit);
          visual = hero({ image: backdrop, title: result.card ? `Black Card #${result.card}` : outcome,
            track: previous ? circuitName(previous.circuit) : '', caption: previous?.title ?? '', badge: result.card === 1 ? 'STORY CLEAR' : undefined,
            tone: result.outcome === 'win' ? 'cleared' : 'locked' }) + panel('Resultado da corrida', `
            ${metrics(['TP', `+${result.tp}`], ['DP', `+${result.dp}`], ['REP', `+${result.rep}`], ['Distância', `${km(result.metres)} km`])}
            <p>Sequência ${save.stats.streak} · melhor ${save.stats.bestStreak}</p>
            ${result.titles.length ? `<p>${safe(result.titles.join(' · '))}</p>` : ''}
            ${result.paint.length ? `<p>${result.paint.length} pinturas desbloqueadas</p>` : ''}`);
        }
        const chapter = CHAPTERS.find(item => item.position === result?.card);
        if (chapter) visual += panel(chapter.title, `<p>${safe(chapter.outro)}</p>`);
        if (save.tuning.pending) act('Aplicar upgrades', () => show('garage'), `${save.tuning.pending} pendentes`, false, { id: 'upgrades', icon: 'game' });
        if (previous && result?.outcome !== 'win') {
          const section = previous.kind === 'main' ? 'map' : previous.kind;
          act('Tentar novamente', () => browse(section, save, previous), previous.title, false, { id: 'retry', icon: 'restart' });
        }
        const next = frontier(save);
        if (next && result?.outcome === 'win') act('Próximo desafio', () => browse('map', save, next), next.title, false, { id: 'next', icon: 'resume' });
        act('Voltar à campanha', () => { parents = ['welcome']; show('hub', false); }, '', false, { id: 'hub', icon: 'back' });
        break;
      }
    }
    const library = storyLibrary(page) ? page : null;
    if (!library && page !== 'welcome' && !actions.some(item => item.run === back)) act('Voltar', back, '', false, { icon: 'back' });
    cursor = Math.max(0, Math.min(cursor, actions.length - 1));
    setPreview(previewCar, color);
    const list = root.querySelector('.story-actions');
    const samePage = root.querySelector('.story-shell')?.getAttribute('data-story-page') === page;
    const scroll = samePage ? list?.scrollTop ?? 0 : 0;
    const detailScroll = samePage ? root.querySelector('.story-detail')?.scrollTop ?? 0 : 0;
    const notices = error || loadError || host.issues[0] || '';
    detailHtml = visual;
    root.innerHTML = `<main class="story-shell" data-story-page="${page}" ${previewCar ? 'data-preview' : ''}>
      ${previewCar ? '' : `<div class="story-backdrop" aria-hidden="true"><img src="${safe(backdrop)}" alt=""></div>`}
      <header><div class="story-chrome"><p>STORY MODE</p>${campaign ? `<div class="story-driver"><b>${safe(campaign.name)}</b><strong>${driverRank(campaign.rankXP)}</strong></div>` : ''}</div>
        <h2>${safe(title)}</h2><span>${safe(detail)}</span></header>
      ${library ? '<div class="story-browser"></div>' : `<div class="story-layout"><nav class="story-actions" aria-label="Ações da campanha">${actions.map((item, i) =>
        `<button type="button" class="story-action${cursor === i ? ' selected' : ''}" data-story-action="${i}" ${item.id ? `data-story-id="${safe(item.id)}"` : ''}
          ${item.tone ? `data-tone="${item.tone}"` : ''} aria-disabled="${item.disabled}" tabindex="${cursor === i ? 0 : -1}" ${cursor === i ? 'aria-current="true"' : ''}>
          ${item.picture ? `<img class="story-action-picture" src="${safe(item.picture)}" alt="" draggable="false" loading="lazy">` : ''}
          ${item.chip ? `<i class="story-action-chip" style="--story-chip:${safe(item.chip)}"></i>`
            : item.tag ? `<i class="story-action-tag">${safe(item.tag)}</i>` : item.icon ? menuIconHtml(item.icon) : ''}
          <span><b>${safe(item.label)}</b>${item.detail ? `<small>${safe(item.detail)}</small>` : ''}</span>
          <i class="story-action-arrow" aria-hidden="true"></i></button>`).join('')}</nav>
        <article class="story-detail" aria-label="Detalhes"></article></div>`}
      <footer>${notices ? `<strong role="alert">${safe(notices)}</strong>` : ''}<span class="cab-keys" data-r="keys">${ui.keys()}</span></footer>
    </main>`;
    if (library) {
      browser.mount(root.querySelector<HTMLElement>('.story-browser')!, library, save);
      return;
    }
    browser.hide();
    const currentList = root.querySelector('.story-actions');
    if (currentList) currentList.scrollTop = scroll;
    drawDetail();
    const currentDetail = root.querySelector('.story-detail');
    if (currentDetail) currentDetail.scrollTop = detailScroll;
    root.querySelectorAll<HTMLButtonElement>('[data-story-action]').forEach(button => button.onclick = () => choose(Number(button.dataset.storyAction)));
  }
  return {
    get previewing() { return preview !== ''; },
    get browsing() { return storyLibrary(page); },
    open() {
      root = null;
      setPreview(null, null);
      parents = [];
      cursor = 0;
      error = '';
      try { host.open(); } catch (cause) { error = cause instanceof Error ? cause.message : 'Não foi possível recuperar a sessão.'; }
      const last = host.read().campaign?.last ?? null;
      page = launched && last !== lastShown && last ? 'result' : 'welcome';
      lastShown = last;
      launched = false;
    },
    hide() { setPreview(null, null); browser.hide(); root = null; },
    mount(target: HTMLElement | null) { root = target; render(); },
    back,
    confirm() { if (storyLibrary(page)) browser.confirm(); else choose(cursor); },
    scrollDetail(step: number) {
      if (storyLibrary(page)) { browser.stepGroup(step); return; }
      const detail = root?.querySelector<HTMLElement>('.story-detail');
      if (detail) detail.scrollBy(0, step * detail.clientHeight * .75);
    },
    move(direction: 'up' | 'down' | 'left' | 'right') {
      if (storyLibrary(page)) { browser.move(direction); return; }
      if (actions.length < 2 || launched) return;
      const step = direction === 'up' || direction === 'left' ? -1 : 1;
      cursor = (cursor + step + actions.length) % actions.length;
      ui.sound('cursor');
      if (page === 'starter' && !starter) render();
      else {
        if (actions.some(action => action.spotlight)) drawDetail(true);
        root?.querySelectorAll<HTMLButtonElement>('[data-story-action]').forEach((button, i) => {
          button.tabIndex = i === cursor ? 0 : -1;
          button.classList.toggle('selected', i === cursor);
          if (i === cursor) {
            button.setAttribute('aria-current', 'true');
            if (document.activeElement?.closest('.story-actions')) button.focus({ preventScroll: true });
            button.scrollIntoView({ block: 'nearest' });
          } else button.removeAttribute('aria-current');
        });
      }
    },
  };
}
