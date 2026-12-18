import type { Stage } from './stages';
import { createFlatSample, type FlatSample, type Track } from './track';

export type HeartRoadId = 'lunar-coast' | 'night-observatory' | 'cassino-laguna';
export type HeartBranch = 'easy' | 'hard';
import { content } from './content/catalog';

export type NightEvent = 'clear' | 'meteors' | 'eclipse-in' | 'eclipse-out' | 'fog' | 'birds';
export interface HeartWeather { event: NightEvent; intensity: number; eclipse: number; stage: number; offset: number }
export interface HeartFork {
  stage: number;
  start: number;
  end: number;
  chooseAt: number;
}

export type HeartFigure = 'lighthouse' | 'cliffs' | 'salt' | 'towers' | 'pine' | 'peaks' | 'domes' | 'bridge' | 'casino';
export interface HeartArea { name: string; figure: HeartFigure; stage: number; column: number }
export interface HeartConnection { from: HeartArea; to: HeartArea; fork: HeartFork; branch: HeartBranch; track: Track }
export interface HeartSurface { track: Track; stage: number; column: number; parent?: number; apron?: boolean; branch?: HeartBranch }

export interface HeartRoad {
  id: HeartRoadId;
  track: Track;
  base: Track;
  forks: readonly HeartFork[];
  areas: readonly (readonly HeartArea[])[];
  connections: readonly HeartConnection[];
  surfacesAt(distance: number): readonly HeartSurface[];
  visible(surface: HeartSurface, distance: number): boolean;
  area(stage: number): HeartArea | undefined;
  options(fork: HeartFork): { easy: HeartArea; hard: HeartArea };
  upcoming(): HeartFork | undefined;
  choice(fork: HeartFork): HeartBranch | undefined;
  reset(random?: () => number): void;
  weather(distance: number): HeartWeather;
  advance(distance: number, lateral: number): { fork: HeartFork; branch: HeartBranch; area: HeartArea } | undefined;
}

export function commitHeartFork(road: HeartRoad, pose: { distance: number; lateral: number; yawOffset: number }) {
  const fork = road.upcoming();
  if (!fork || pose.distance < fork.chooseAt) return;
  const from = road.track.sampleInto(pose.distance, createFlatSample());
  const x = from.x - Math.cos(from.heading) * pose.lateral;
  const z = from.z + Math.sin(from.heading) * pose.lateral;
  const choice = road.advance(pose.distance, pose.lateral);
  const to = road.track.project(x, z, pose.distance);
  // The vehicle stays in place while its telemetry starts using the driven branch's coordinates.
  pose.distance = to.distance;
  pose.lateral = to.lateral;
  pose.yawOffset += to.heading - from.heading;
  return choice;
}

export const HEART_STAGE_METRES = 2700;
export const HEART_LENGTH = 5 * HEART_STAGE_METRES;
export const LUNAR_SEA_LEVEL = -3;
export const HEART_CONNECTOR_END = 900;
const SPLIT_AT = 300;
export const HEART_APRON_WIDEN = 8.2;
export const HEART_MEDIAN_START = 50;
const SURFACE_SEAMS = [0, SPLIT_AT, HEART_CONNECTOR_END, HEART_STAGE_METRES];
const START_SEAMS = [0, HEART_STAGE_METRES];

/** Check the rendered lanes and shoulders, including branches the player has not chosen. */
export function heartRoadIsClear(road: HeartRoad, x: number, z: number, radius: number, shoulder: number): boolean {
  const reach = radius + shoulder + HEART_APRON_WIDEN;
  const first = Math.max(0, Math.floor((z - reach) / HEART_STAGE_METRES));
  const last = Math.max(0, Math.min(road.forks.length, Math.floor((z + reach) / HEART_STAGE_METRES)));
  const sample = createFlatSample();
  for (let stage = first; stage <= last; stage++) {
    const origin = stage * HEART_STAGE_METRES;
    const seams = stage === 0 ? START_SEAMS : SURFACE_SEAMS;
    for (let zone = 0; zone < seams.length - 1; zone++) {
      const start = stage === 0 ? road.track.start : origin + seams[zone];
      const end = stage === road.forks.length && zone === seams.length - 2 ? road.track.end : origin + seams[zone + 1];
      if (z + reach < start || z - reach > end) continue;
      for (const surface of road.surfacesAt(start)) {
        const projected = surface.track.project(x, z, z);
        const distance = Math.max(start, Math.min(end, projected.distance));
        const width = shoulder + (surface.apron ? heartApronWidth(distance - origin) : 0);
        if (distance === projected.distance) {
          if (Math.abs(projected.lateral) <= width + radius) return false;
        } else {
          surface.track.sampleInto(distance, sample);
          const dx = x - sample.x, dz = z - sample.z;
          const beyondEdge = Math.max(0, Math.abs(dx * Math.cos(sample.heading) - dz * Math.sin(sample.heading)) - width);
          const along = dx * Math.sin(sample.heading) + dz * Math.cos(sample.heading);
          if (Math.hypot(beyondEdge, along) <= radius) return false;
        }
      }
    }
  }
  return true;
}
const AREA_SPACING = 96;
const AREA_NAMES: Record<HeartRoadId, readonly (readonly (readonly [string, HeartFigure])[])[]> = {
  'lunar-coast': [
    [['Silverwater Bay', 'lighthouse']],
    [['Lantern Causeway', 'lighthouse'], ['Canal Breakwater', 'cliffs']],
    [['Mirror Salt Flats', 'salt'], ['Saltport', 'towers'], ['Cobalt Cliffs', 'cliffs']],
    [['Basalt Mile', 'cliffs'], ['Dusk Towers', 'towers'], ['Tidal Gorge', 'cliffs'], ['Blackstone Bank', 'salt']],
    [['Glasswater Point', 'salt'], ['Mist Beach', 'cliffs'], ['Crimson Cape', 'cliffs'], ['Scarlet Beacon', 'lighthouse'], ['Atlantic Edge', 'towers']],
  ],
  'night-observatory': [
    [['Evergreen Basin', 'pine']],
    [['Pinecrest Terrace', 'pine'], ['Needleback Ridge', 'peaks']],
    [['Cedar Lake', 'pine'], ['North Array', 'domes'], ['Violet Pass', 'peaks']],
    [['Dome Parkway', 'domes'], ['Silent Span', 'bridge'], ['Telescope Bluff', 'domes'], ['Windcrest', 'peaks']],
    [['Starlit Lake', 'pine'], ['Polaris Lookout', 'peaks'], ['Meteor Plateau', 'bridge'], ['Moonrise Summit', 'peaks'], ['Horizon Dome', 'domes']],
  ],
  'cassino-laguna': [
    [['Laguna Casino', 'casino']],
    [['Roulette Causeway', 'casino'], ['Royal Flush Marina', 'casino']],
    [['Golden Chip Pier', 'casino'], ['Neon Lagoon', 'casino'], ['Ace of Spades Skyway', 'casino']],
    [['Jackpot Boardwalk', 'casino'], ['Pearl Bridge', 'casino'], ['Emerald Tables', 'casino'], ['High Roller Span', 'casino']],
    [['Diamond Promenade', 'casino'], ['Lucky Seven Bay', 'casino'], ['Midnight Baccarat', 'casino'], ['Jubilee Quay', 'casino'], ['Grand Laguna', 'casino']],
  ],
} as const;
const EVENTS = ['birds', 'eclipse-in', 'eclipse-out', 'fog', 'meteors'] as const;
const BLOCK_NAMES = {
  'lunar-coast': ['Silverwater Bay', 'Canal Junction', 'Salt Flats Junction', 'Basalt Junction', 'Last Junction'],
  'night-observatory': ['Evergreen Basin', 'Ridge Junction', 'Array Junction', 'Bridge Junction', 'Last Junction'],
  'cassino-laguna': ['Laguna Casino', 'Roulette Causeway', 'Neon Lagoon', 'Pearl Bridge', 'Grand Laguna'],
} as const;

export function heartStages(id: HeartRoadId): Stage[] {
  return BLOCK_NAMES[id].map((name, index) => ({
    id: `${id}-${index + 1}`, name, jp: ['夜の入口', '分岐路', '星明かり', '夜の峠', '夜明け前'][index],
    start: index * HEART_STAGE_METRES, end: (index + 1) * HEART_STAGE_METRES, length: HEART_STAGE_METRES,
  }));
}

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = unit(x); return t * t * (3 - 2 * t); };
const ease = (x: number) => { const t = unit(x); return t * t * t * (10 + t * (6 * t - 15)); };
export function heartApronWidth(local: number): number {
  return HEART_APRON_WIDEN * ease((local - 65) / (SPLIT_AT - 65));
}
export function heartForkGround(distance: number): number {
  return ease((distance - HEART_STAGE_METRES) / 300);
}

function shuffleWeather(random: () => number): NightEvent[] {
  const order: NightEvent[] = [...EVENTS];
  for (let i = order.length - 1; i > 0; i--) {
    const other = Math.min(i, Math.floor(random() * (i + 1)));
    [order[i], order[other]] = [order[other], order[i]];
  }
  return order;
}

/** Road distance uses the common northbound axis. */
function makeTrack(
  xAt: (distance: number) => number,
  elevation: (distance: number) => number,
): Track {
  const tangent = (s: number) => (xAt(s + 0.5) - xAt(s - 0.5));
  const heading = (s: number) => Math.atan(tangent(s));
  const curvatureAt = (s: number, span: number) => (heading(s - 1) - heading(s + 1)) / span;
  const gradeAt = (s: number, span: number) => (elevation(s + 1) - elevation(s - 1)) / span;
  const curvature = (s: number) => curvatureAt(s, 2 * Math.hypot(1, tangent(s)));
  const grade = (s: number) => gradeAt(s, 2 * Math.hypot(1, tangent(s)));
  return {
    start: -300, end: HEART_LENGTH + 800, step: 2, heading, elevation, curvature, grade,
    sampleInto(s: number, out: FlatSample) {
      const slope = tangent(s);
      const span = 2 * Math.hypot(1, slope);
      out.x = xAt(s); out.y = elevation(s); out.z = s;
      out.heading = Math.atan(slope); out.curvature = curvatureAt(s, span); out.grade = gradeAt(s, span);
      return out;
    },
    project(x, z, hint) {
      let s = Math.max(z - 45, Math.min(z + 45, hint));
      for (let i = 0; i < 4; i++) {
        const slope = tangent(s);
        const centre = xAt(s);
        const second = xAt(s + 1) + xAt(s - 1) - 2 * centre;
        const error = centre - x;
        const correction = ((s - z) + slope * error) / Math.max(0.4, 1 + slope * slope + second * error);
        if (Math.abs(correction) < 0.0001) break;
        s -= correction;
        s = Math.max(z - 45, Math.min(z + 45, s));
      }
      const slope = tangent(s);
      const span = Math.hypot(1, slope);
      return { distance: s, lateral: (xAt(s) - x + (z - s) * slope) / span, heading: Math.atan(slope), curvature: curvatureAt(s, span * 2) };
    },
  };
}

export function stageWeather(event: NightEvent, next: NightEvent | undefined, stage: number, offset: number, length: number): HeartWeather {
  const intensity = event === 'eclipse-out' ? smooth((920 - offset) / 850)
    : event === 'eclipse-in' ? smooth(offset / 590) * (next === 'eclipse-out' ? 1 : smooth((length - offset) / 300))
    : smooth((offset + 35) / 180) * smooth((930 - offset) / 240);
  const eclipse = event === 'eclipse-in' || event === 'eclipse-out' ? intensity
    : next === 'eclipse-out' ? smooth((offset - (length - 420)) / 420) : 0;
  return { event, intensity, eclipse, stage, offset };
}

export function createHeartRoad(id: HeartRoadId, authoredId: string = id, bends = content.tracks[authoredId]?.bends): HeartRoad {
  const coast = id === 'lunar-coast';
  const casino = id === 'cassino-laguna';
  const areas: HeartArea[][] = AREA_NAMES[id].map((names, stage) => names.map(([name, figure], column) => ({ name, figure, stage, column })));
  const forks = areas.slice(1).map((_, index): HeartFork => {
    const stage = index + 1;
    const start = stage * HEART_STAGE_METRES;
    return { stage, start, end: start + HEART_CONNECTOR_END, chooseAt: start + SPLIT_AT };
  });
  const selected: HeartBranch[] = [];
  const columns = [0];
  let revision = 0;
  let weather = shuffleWeather(Math.random);
  const stageAt = (s: number) => Math.max(0, Math.min(areas.length - 1, Math.floor(s / HEART_STAGE_METRES)));
  const columnAt = (stage: number) => columns[Math.min(stage, columns.length - 1)];
  const centre = (stage: number, column: number) => (stage - 2 * column) * AREA_SPACING;
  const courseX = (s: number) => ease((s - 130) / 480) * (casino
    ? 57 * Math.sin(s / 173) + 47 * Math.sin(s / 349) - 14 * Math.sin(s / 105)
    : coast
    ? 62 * Math.sin(s / 193) + 44 * Math.sin(s / 460)
    : 53 * Math.sin(s / 159) - 53 * Math.sin(s / 362));
  const baseX = (s: number) => {
    const local = s - stageAt(s) * HEART_STAGE_METRES;
    if (stageAt(s) === 0 || local > 690) return courseX(s);
    const weight = ease((local - 45) / 130) * ease((690 - local) / 135);
    return courseX(s) * (1 - weight) + courseX(s - local + SPLIT_AT) * weight;
  };
  const height = (s: number) => casino
    ? 5 + 8 * ease((s - 230) / 560) + 7 * ease((s - 3100) / 1300) + 5 * ease(s / 900) * Math.sin(s / 710)
    : (coast ? 10 : 66) + ease(s / 700) * (coast
    ? 8 * Math.sin(s / 490) + 11 * ease((s - 7100) / 660)
    : 20 * Math.sin(s / 630) + 5 * Math.sin(s / 190));
  const areaCurve = (s: number, stage: number, column: number) => {
    if (stage === 0) return 0;
    const local = s - stage * HEART_STAGE_METRES;
    const weight = ease((local - HEART_CONNECTOR_END) / 300) * ease((HEART_STAGE_METRES - local) / 240);
    return weight * (bends?.[stage]?.[column] ?? 1) * (12 + 17 * column / stage) * Math.sin(local / (99 - 25 * column / stage) + column * 1.4);
  };
  const offset = (s: number, stage: number, column: number, parent: number) => {
    if (!stage) return 0;
    const local = s - stage * HEART_STAGE_METRES;
    const from = centre(stage - 1, parent);
    const side = column > parent ? -1 : 1;
    if (local < SPLIT_AT) return from + side * heartApronWidth(local);
    const nose = 4.2 * ease((local - SPLIT_AT) / HEART_MEDIAN_START);
    const blend = ease((local - SPLIT_AT - HEART_MEDIAN_START) / (HEART_CONNECTOR_END - SPLIT_AT - HEART_MEDIAN_START));
    const bend = side < 0 ? 12 * Math.sin(Math.PI * blend * 2) * Math.sin(Math.PI * blend) ** 2 : 0;
    return from + side * (HEART_APRON_WIDEN + nose + (AREA_SPACING - HEART_APRON_WIDEN - 4.2) * blend) + bend + areaCurve(s, stage, column);
  };
  const connections = forks.flatMap(fork => areas[fork.stage - 1].flatMap(from => (['easy', 'hard'] as const).map(branch => {
    const to = areas[fork.stage][from.column + (branch === 'hard' ? 1 : 0)];
    return { fork, from, to, branch, track: makeTrack(s => baseX(s) + offset(s, fork.stage, to.column, from.column), height) };
  })));
  const areaSurfaces = areas.map(block => block.map(area => ({
    stage: area.stage, column: area.column,
    track: makeTrack(s => baseX(s) + centre(area.stage, area.column) + areaCurve(s, area.stage, area.column), height),
  })));
  const approachSurfaces = forks.map(fork => areas[fork.stage - 1].map(from => {
    const column = from.column;
    return { stage: fork.stage, column, parent: column, apron: true, track: makeTrack(s => baseX(s) + centre(from.stage, column), height) };
  }));
  const connectors = forks.map(fork => connections.filter(link => link.fork === fork).map(link => ({
    track: link.track, stage: fork.stage, column: link.to.column, parent: link.from.column, branch: link.branch,
  })));
  function activeSurface(s: number): HeartSurface {
    const stage = stageAt(s);
    if (!stage) return areaSurfaces[0][0];
    const local = s - stage * HEART_STAGE_METRES;
    const parent = columnAt(stage - 1);
    const choice = selected[stage - 1];
    if (local < SPLIT_AT || !choice) return approachSurfaces[stage - 1][parent];
    if (local >= HEART_CONNECTOR_END) return areaSurfaces[stage][columnAt(stage)];
    return connectors[stage - 1][parent * 2 + (choice === 'hard' ? 1 : 0)];
  }
  const track: Track = {
    start: -300, end: HEART_LENGTH + 800, step: 2,
    heading: s => activeSurface(s).track.heading(s),
    elevation: height,
    curvature: s => activeSurface(s).track.curvature(s),
    grade: s => activeSurface(s).track.grade(s),
    sampleInto: (s, out) => activeSurface(s).track.sampleInto(s, out),
    project: (x, z, hint) => activeSurface(z).track.project(x, z, hint),
    get revision() { return revision; },
    roadWiden(s) {
      const surface = activeSurface(s);
      return surface.apron ? heartApronWidth(s - surface.stage * HEART_STAGE_METRES) : 0;
    },
    railEnabled(s, side) {
      const stage = stageAt(s);
      const local = s - stage * HEART_STAGE_METRES;
      if (stage === 0 || local < SPLIT_AT) return true;
      const branch = selected[stage - 1];
      return branch !== undefined && (local >= SPLIT_AT + HEART_MEDIAN_START || side === (branch === 'hard' ? 1 : -1));
    },
  };
  return {
    id, track, base: makeTrack(s => baseX(s) * (1 - ease((s - HEART_STAGE_METRES) / SPLIT_AT)), height), forks, areas, connections,
    surfacesAt(distance) {
      const stage = stageAt(distance);
      const local = distance - stage * HEART_STAGE_METRES;
      if (!stage || local >= HEART_CONNECTOR_END) return areaSurfaces[stage];
      return local < SPLIT_AT ? approachSurfaces[stage - 1] : connectors[stage - 1];
    },
    visible(surface, distance) {
      if (surface.stage === 0) return true;
      const { stage, column, parent } = surface;
      const chosen = columnAt(stage);
      const current = stageAt(distance);
      if (parent !== undefined && parent !== columnAt(stage - 1)) return false;
      if (chosen === column) return true;
      return column === columnAt(stage - 1) + 1 - (chosen - columnAt(stage - 1))
        && current <= stage && distance < forks[stage - 1].end + 260;
    },
    area: stage => areas[stage]?.[columns[stage]],
    options(fork) {
      const column = columnAt(fork.stage - 1);
      return { easy: areas[fork.stage][column], hard: areas[fork.stage][column + 1] };
    },
    upcoming: () => forks[selected.length],
    choice: fork => selected[fork.stage - 1],
    reset(random = Math.random) {
      if (selected.length) revision++;
      selected.length = 0;
      columns.length = 1;
      weather = shuffleWeather(random);
    },
    weather(distance) {
      const stage = stageAt(distance);
      const offset = distance - stage * HEART_STAGE_METRES;
      const event = content.environment[authoredId]?.weather?.[stage] ?? weather[stage];
      const next = content.environment[authoredId]?.weather?.[stage + 1] ?? weather[stage + 1];
      return stageWeather(event, next, stage, offset, HEART_STAGE_METRES);
    },
    advance(distance, lateral) {
      let result: { fork: HeartFork; branch: HeartBranch; area: HeartArea } | undefined;
      while (selected.length < forks.length && distance >= forks[selected.length].chooseAt) {
        const fork = forks[selected.length];
        const branch = lateral > 0 ? 'hard' : 'easy';
        selected.push(branch);
        const column = columnAt(fork.stage - 1) + (branch === 'hard' ? 1 : 0);
        columns.push(column);
        revision++;
        result = { fork, branch, area: areas[fork.stage][column] };
      }
      return result;
    },
  };
}
