/**
 * Course select: every course runs the whole selected circuit; the courses are difficulty levels that change the
 * traffic (none at all on the free run, how many cars, which way they drive, how fast) and the clock.
 * DOM-free and dependency-free, so the rules, the traffic and the tests can share it.
 */

export interface TrafficConfig {
  /** Cars on the road (recycled ahead of the player). */
  count: number;
  /** Lanes (indices into traffic LANES, left → right) driven by oncoming traffic. Empty: one-way road. */
  oncomingLanes: readonly number[];
  /** Share of the cars that drive against the player (0 on a one-way road). */
  oncomingShare: number;
  /** km/h range of cars going the player's way. */
  speed: readonly [number, number];
  /** km/h range of oncoming cars. */
  oncomingSpeed: readonly [number, number];
  /** Average gap between cars when a race starts (m). */
  spacing: number;
  /**
   * Wrong way (contramão): the player drives against the flow of a one-way road. Every car comes the other way,
   * in every lane, at `oncomingSpeed` (then `oncomingLanes` and `oncomingShare` are not used).
   */
  wrongWay?: boolean;
}

export interface CourseTime {
  /** Seconds on the clock at the start line. */
  start: number;
  /** Seconds added at each checkpoint. */
  bonus: number;
}

export interface CourseConfig {
  id: 'free' | 'easy' | 'normal' | 'hard' | 'expert';
  name: string;
  jp: string;
  tag: string;
  /** 1 (easiest) to 4; 0 for the free run (no traffic). */
  level: 0 | 1 | 2 | 3 | 4;
  text: string;
  /** Short traffic labels for the course card. */
  flowLabel: string;
  densityLabel: string;
  traffic: TrafficConfig;
  time: CourseTime;
}

export const COURSE_LEVELS = 4;

/** A circuit's own take on a course (same slot and level, its own name, traffic or clock). */
export interface CourseVariant {
  name?: string;
  jp?: string;
  tag?: string;
  text?: string;
  flowLabel?: string;
  densityLabel?: string;
  traffic?: Partial<TrafficConfig>;
  time?: Partial<CourseTime>;
}

/** `course` with a circuit's variant applied (the course itself when there is none). */
export function variantCourse(course: CourseConfig, variant?: CourseVariant): CourseConfig {
  if (!variant) return course;
  const { traffic, time, ...labels } = variant;
  return { ...course, ...labels, traffic: { ...course.traffic, ...traffic }, time: { ...course.time, ...time } };
}

/** Whether the course has cars coming the other way (two-way road or wrong way). */
export function hasOncoming(traffic: TrafficConfig): boolean {
  return traffic.count > 0 && (!!traffic.wrongWay || (traffic.oncomingLanes.length > 0 && traffic.oncomingShare > 0));
}

export const COURSES: readonly CourseConfig[] = [
  {
    id: 'free', name: 'STRADA LIBERA', jp: 'フリーラン', tag: 'FREE RUN · 練習', level: 0,
    text: 'Pista vazia: nenhum carro no caminho e tempo de sobra. Para treinar o traçado e encadear drifts sem medo.',
    flowLabel: 'SEM TRÂNSITO', densityLabel: 'ZERO',
    traffic: { count: 0, oncomingLanes: [], oncomingShare: 0, speed: [70, 105], oncomingSpeed: [0, 0], spacing: 85 },
    time: { start: 120, bonus: 90 },
  },
  {
    id: 'easy', name: 'DOMENICA', jp: 'ドメニカ', tag: 'BEGINNER · 初級', level: 1,
    text: 'Domingo de manhã: mão única e pouco trânsito. Os cinco trechos com tempo de sobra para aprender o traçado e o drift.',
    flowLabel: 'MÃO ÚNICA', densityLabel: 'LEVE',
    traffic: { count: 12, oncomingLanes: [], oncomingShare: 0, speed: [70, 105], oncomingSpeed: [0, 0], spacing: 85 },
    time: { start: 100, bonus: 75 },
  },
  {
    id: 'normal', name: 'ORA DI PUNTA', jp: 'ラッシュアワー', tag: 'INTERMEDIATE · 中級', level: 2,
    text: 'Hora do rush: mão única, mas as quatro faixas cheias. Costure entre os carros e encha o placar de near misses.',
    flowLabel: 'MÃO ÚNICA', densityLabel: 'PESADO',
    traffic: { count: 26, oncomingLanes: [], oncomingShare: 0, speed: [74, 123], oncomingSpeed: [0, 0], spacing: 44 },
    time: { start: 98, bonus: 72 },
  },
  {
    id: 'hard', name: 'DOPPIO SENSO', jp: '対面通行', tag: 'ADVANCED · 上級', level: 3,
    text: 'Mão dupla: as duas faixas da esquerda vêm de frente. Ultrapassar pela contramão rende pontos, e o risco é seu.',
    flowLabel: 'MÃO DUPLA', densityLabel: 'MÉDIO',
    traffic: { count: 28, oncomingLanes: [0, 1], oncomingShare: 0.45, speed: [76, 118], oncomingSpeed: [80, 120], spacing: 42 },
    time: { start: 98, bonus: 72 },
  },
  {
    id: 'expert', name: 'CONTROMANO', jp: 'コントロマーノ', tag: 'EXPERT · 超級', level: 4,
    text: 'Trânsito pesado nos dois sentidos, com os carros de frente ainda mais rápidos. Cinco trechos sem respiro.',
    flowLabel: 'MÃO DUPLA', densityLabel: 'INTENSO',
    traffic: { count: 36, oncomingLanes: [0, 1], oncomingShare: 0.5, speed: [80, 125], oncomingSpeed: [95, 140], spacing: 34 },
    time: { start: 96, bonus: 70 },
  },
];

/** Upper bound of `TrafficConfig.count` over every course (the renderer sizes its instances with it). */
export const MAX_TRAFFIC = Math.max(...COURSES.map(course => course.traffic.count));

/** Course used when none was picked (tests, the menu backdrop). */
export const DEFAULT_COURSE = COURSES[2];

export function getCourse(id: string | null | undefined): CourseConfig {
  return COURSES.find(course => course.id === id) ?? DEFAULT_COURSE;
}
