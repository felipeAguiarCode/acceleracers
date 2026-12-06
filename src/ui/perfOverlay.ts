/**
 * R344: the performance overlay of OPTIONS › DEVELOPER, like the overlays of PC games (frame rate counter, frame time
 * graph, CPU, GPU and memory). Off by default; three levels:
 *   FPS        the frame rate alone;
 *   FPS + MS   the frame rate, the frame time (ms) and the 1% low;
 *   COMPLETO   all that, the frame time graph of the last 120 frames, the game's JS per frame (CPU), draw calls and
 *              triangles (GPU), memory (JS heap, textures, geometries), the drawing buffer and the quality with the
 *              governor's step.
 * It sits in a corner (chosen in the tab), over the race and the menus, and never takes the mouse.
 *
 * Cheap on purpose: every frame only writes two numbers into rings (the interval and the JS time, see main.ts
 * `frame`); the text and the graph are redrawn four times a second, into elements built once. Off, it writes the
 * rings and nothing else.
 */

/** The levels, in the order of the tab's choices. */
export const PERF_LEVELS = ['DESLIGADO', 'FPS', 'FPS + MS', 'COMPLETO'] as const;
/** The corners, in the order of the tab's choices. */
export const PERF_CORNERS = ['CIMA · ESQUERDA', 'CIMA · DIREITA', 'BAIXO · ESQUERDA', 'BAIXO · DIREITA'] as const;
const CORNER_IDS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
/** Saved choices (both off / top left by default). */
export const PERF_KEYS = { level: 'rosso-dev-perf', corner: 'rosso-dev-perf-corner' } as const;
/** Text and graph refresh (ms): four times a second. */
export const PERF_REFRESH_MS = 250;
/** Frames kept: the 1% low and the graph look back this far (about 4 s at 60 FPS). */
export const PERF_RING = 240;
/** Frames on the graph. */
export const PERF_GRAPH_FRAMES = 120;

export interface FrameStats {
  /** Frames per second over the last second. */
  fps: number;
  /** Average frame time (ms) over the last second. */
  ms: number;
  /** The 1% low: the frame rate of the slowest 1% of the frames kept. */
  low: number;
  /** The longest frame (ms) of the last second. */
  max: number;
  /** The game's own JS per frame (ms), average and longest, over the last second. */
  js: number;
  jsMax: number;
}

/**
 * Stats over rings of frame intervals and JS times (ms), newest at `head - 1`, `count` filled. The second is counted
 * back from the newest frame; the 1% low takes every frame kept.
 */
export function frameStats(intervals: ArrayLike<number>, js: ArrayLike<number>, count: number, head: number, windowMs = 1000): FrameStats {
  const size = intervals.length;
  let time = 0, frames = 0, max = 0, jsSum = 0, jsMax = 0;
  for (let back = 1; back <= count && time < windowMs; back++) {
    const at = (head - back + size) % size;
    const interval = intervals[at];
    time += interval;
    frames++;
    max = Math.max(max, interval);
    jsSum += js[at];
    jsMax = Math.max(jsMax, js[at]);
  }
  if (!frames || time <= 0) return { fps: 0, ms: 0, low: 0, max: 0, js: 0, jsMax: 0 };
  const kept: number[] = [];
  for (let back = 1; back <= count; back++) kept.push(intervals[(head - back + size) % size]);
  kept.sort((a, b) => b - a);
  // The slowest 1% (at least one frame): their average frame time as a rate.
  const slow = Math.max(1, Math.floor(kept.length / 100));
  let slowSum = 0;
  for (let index = 0; index < slow; index++) slowSum += kept[index];
  return { fps: (frames * 1000) / time, ms: time / frames, low: 1000 / (slowSum / slow), max, js: jsSum / frames, jsMax };
}

/** What the full level reads from the game, four times a second. */
export interface PerfReadings {
  calls: number;
  triangles: number;
  programs: number;
  geometries: number;
  textures: number;
  width: number;
  height: number;
  ratio: number;
  /** Quality label (LEVE, ALTA, ULTRA), the governor's step and how many steps it has. */
  quality: string;
  step: number;
  steps: number;
  /** False when the 3D scene was not drawn this frame (under the title's print and video, R342). */
  drawn?: boolean;
}

export interface PerfSource {
  readings(): PerfReadings;
}

export interface PerfOverlay {
  /** Every frame: its timestamp (requestAnimationFrame) and the game's JS time for it (ms). */
  frame(timestamp: number, jsMs: number): void;
  readonly level: number;
  readonly corner: number;
  setLevel(level: number): void;
  setCorner(corner: number): void;
  /** What the overlay shows now (debug and tests): level, corner, the lines and the last stats. */
  debug(): { level: number; corner: string; lines: string[]; stats: FrameStats | null; paints: number; paintMs: number; paintMaxMs: number };
}

const clampIndex = (value: number, length: number) => (Number.isFinite(value) ? Math.max(0, Math.min(length - 1, Math.round(value))) : 0);
const fixed = (value: number, digits = 1) => value.toFixed(digits);
/** 1234567 → "1.23 M", 45678 → "45.7 K". */
export function compactCount(value: number): string {
  if (value >= 1e6) return `${fixed(value / 1e6, 2)} M`;
  if (value >= 1e4) return `${fixed(value / 1e3, 1)} K`;
  return String(Math.round(value));
}

/** The text lines of a level (the graph sits between the second and the third line of COMPLETO). */
export function perfLines(level: number, stats: FrameStats, readings: PerfReadings | null, heapMb: number | null): string[] {
  if (level <= 0) return [];
  const fps = `${Math.round(stats.fps)} FPS`;
  if (level === 1) return [fps];
  const timing = `${fixed(stats.ms)} ms · 1% LOW ${Math.round(stats.low)}`;
  if (level === 2 || !readings) return [fps, timing];
  return [
    fps,
    `${timing} · MAX ${fixed(stats.max)} ms`,
    `CPU  JS ${fixed(stats.js)} ms · MAX ${fixed(stats.jsMax)}`,
    readings.drawn === false ? 'GPU  3D NÃO DESENHADO (TÍTULO)' : `GPU  ${readings.calls} DRAW · ${compactCount(readings.triangles)} TRI · ${readings.programs} PROG`,
    `MEM  HEAP ${heapMb === null ? '—' : `${Math.round(heapMb)} MB`} · TEX ${readings.textures} · GEO ${readings.geometries}`,
    `RES  ${readings.width}×${readings.height} ×${fixed(readings.ratio, 2)}`,
    `QUAL ${readings.quality} · PASSO ${readings.step}/${Math.max(0, readings.steps - 1)}`,
  ];
}

/** Frame time colour: on time for 60 Hz, late (30-60 FPS), or slower than 30 FPS. */
const frameColor = (ms: number) => (ms <= 17.5 ? '#5dff8c' : ms <= 34 ? '#ffd23a' : '#ff4d4d');

export function createPerfOverlay(source: PerfSource, options: { level?: number; corner?: number; doc?: Document | null } = {}): PerfOverlay {
  const doc = options.doc === undefined ? (typeof document !== 'undefined' ? document : null) : options.doc;
  const intervals = new Float32Array(PERF_RING);
  const js = new Float32Array(PERF_RING);
  let head = 0, count = 0, last = 0, paintedAt = -Infinity, paints = 0;
  /** What a paint costs (ms): the sum and the longest, for the debug report. */
  let paintSum = 0, paintMax = 0;
  let level = clampIndex(options.level ?? 0, PERF_LEVELS.length);
  let corner = clampIndex(options.corner ?? 0, PERF_CORNERS.length);
  let lines: string[] = [];
  let stats: FrameStats | null = null;

  let root: HTMLElement | null = null;
  let fps: HTMLElement | null = null;
  let rows: HTMLElement[] = [];
  let graph: HTMLCanvasElement | null = null;

  function build(): void {
    if (!doc || root) return;
    root = doc.createElement('div');
    root.className = 'perf-overlay';
    root.setAttribute('aria-hidden', 'true');
    const line = '<span class="perf-line"><i></i><span></span></span>';
    root.innerHTML = `<b class="perf-fps"></b>${line}<canvas class="perf-graph" width="240" height="64"></canvas>${line.repeat(5)}`;
    fps = root.querySelector('.perf-fps');
    rows = [...root.querySelectorAll<HTMLElement>('.perf-line')];
    graph = root.querySelector('canvas');
    doc.body.append(root);
  }

  function place(): void {
    if (!root) return;
    root.dataset.level = String(level);
    root.dataset.corner = CORNER_IDS[corner];
    root.hidden = level === 0;
  }

  function drawGraph(): void {
    const context = graph?.getContext('2d');
    if (!graph || !context) return;
    const { width, height } = graph;
    context.clearRect(0, 0, width, height);
    // Scale: 0 to 50 ms, with the 60 FPS (16.7 ms) and 30 FPS (33.3 ms) lines.
    const top = 50;
    const y = (ms: number) => height - Math.min(ms, top) / top * height;
    context.fillStyle = 'rgba(255, 255, 255, .14)';
    context.fillRect(0, Math.round(y(16.7)), width, 1);
    context.fillRect(0, Math.round(y(33.3)), width, 1);
    const frames = Math.min(count, PERF_GRAPH_FRAMES);
    const bar = width / PERF_GRAPH_FRAMES;
    for (let back = 1; back <= frames; back++) {
      const ms = intervals[(head - back + PERF_RING) % PERF_RING];
      const x = width - back * bar;
      context.fillStyle = frameColor(ms);
      context.fillRect(x, y(ms), Math.max(1, bar - 0.5), height - y(ms));
    }
  }

  function paint(): void {
    const began = performance.now();
    draw();
    const spent = performance.now() - began;
    paintSum += spent;
    paintMax = Math.max(paintMax, spent);
  }

  function draw(): void {
    stats = frameStats(intervals, js, count, head);
    const full = level === 3;
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    lines = perfLines(level, stats, full ? source.readings() : null, full && memory ? memory.usedJSHeapSize / 1048576 : null);
    paints++;
    if (!root) return;
    if (fps) {
      if (fps.textContent !== lines[0]) fps.textContent = lines[0] ?? '';
      // The FPS colour follows the 1% low as well: a smooth 60 with hitches shows yellow.
      fps.style.color = frameColor(1000 / Math.max(1, Math.min(stats.fps, stats.low)));
    }
    // The other lines: an amber label (CPU, GPU…) before two spaces, then the values.
    for (let index = 0; index < rows.length; index++) {
      const text = lines[index + 1] ?? '';
      const split = text.indexOf('  ');
      const label = split > 0 ? text.slice(0, split) : '';
      const value = split > 0 ? text.slice(split + 2) : text;
      const [labelNode, valueNode] = rows[index].children as unknown as [HTMLElement, HTMLElement];
      if (labelNode.textContent !== label) labelNode.textContent = label;
      if (valueNode.textContent !== value) valueNode.textContent = value;
      rows[index].hidden = !text;
    }
    if (full) drawGraph();
  }

  if (level > 0) { build(); place(); }

  return {
    frame(timestamp, jsMs) {
      const interval = last ? timestamp - last : 0;
      last = timestamp;
      // A hidden tab or a breakpoint is not a frame.
      if (interval > 0 && interval < 1000) {
        intervals[head] = interval;
        js[head] = jsMs;
        head = (head + 1) % PERF_RING;
        count = Math.min(PERF_RING, count + 1);
      }
      if (level > 0 && timestamp - paintedAt >= PERF_REFRESH_MS) {
        paintedAt = timestamp;
        paint();
      }
    },
    get level() { return level; },
    get corner() { return corner; },
    setLevel(next) {
      level = clampIndex(next, PERF_LEVELS.length);
      if (level > 0) build();
      place();
      paintedAt = -Infinity;
    },
    setCorner(next) {
      corner = clampIndex(next, PERF_CORNERS.length);
      place();
    },
    debug() { return { level, corner: CORNER_IDS[corner], lines: [...lines], stats, paints, paintMs: paints ? paintSum / paints : 0, paintMaxMs: paintMax }; },
  };
}
