/**
 * Auto Modellista-style manga speed lines, drawn on a 2D canvas over the WebGL view.
 *
 * White, slightly transparent tapered streaks (a soft glow under a crisp core) that shoot outward from the
 * vanishing point and flicker in and out in a fraction of a second — the cel/manga look, not motion blur.
 * Their number, length and speed grow with the car's speed, during drifts and on boosts, and they keep
 * clear of the middle-bottom of the screen, where the car is.
 */
export interface SpeedLinesInput {
  speedKmh: number;
  drifting: boolean;
  /** Focus offset in screen fractions (e.g. the drift camera looking into the corner). */
  focusX?: number;
  active: boolean;
}

export interface SpeedLines {
  render(dt: number, input: SpeedLinesInput): void;
  /** Short burst (perfect shift, drift entry, transfer, skill chain tier). */
  pulse(amount: number): void;
  setQuality(quality: 'high' | 'low'): void;
  resize(): void;
  dispose(): void;
}

interface Streak { active: boolean; angle: number; radius: number; speed: number; length: number; width: number; alpha: number; age: number; life: number }

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export const SPEED_LINES = {
  /** White streaks: speed range over which they ramp in. */
  startKmh: 80,
  fullKmh: 300,
  /** Streaks spawned per second at full level (more lines at higher speed). */
  spawnRate: { high: 260, low: 130 },
  slots: { high: 150, low: 70 },
  /** Inner edge of the field as a fraction of the half-diagonal; larger straight below the focus (the car). */
  innerRadius: 0.34,
  carClearance: 0.42,
  maxAlpha: 0.4,
  driftBoost: 0.35,
  focusY: 0.42,
};

export function createSpeedLines(container: HTMLElement): SpeedLines {
  const canvas = document.createElement('canvas');
  canvas.className = 'speed-lines';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2';
  container.append(canvas);
  const context = canvas.getContext('2d')!;
  let quality: 'high' | 'low' = 'high';
  let streaks: Streak[] = [];
  let intensity = 0;
  let boost = 0;
  let focusX = 0.5;
  let width = 0;
  let height = 0;
  let cleared = true;
  let spawnCarry = 0;
  let seed = 0x6d2b79f5;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };

  /** Minimum radius at this angle: streaks never cross the car (straight below the focus point). */
  const innerAt = (angle: number) => SPEED_LINES.innerRadius + SPEED_LINES.carClearance * Math.max(0, Math.sin(angle)) ** 4;

  const allocate = () => {
    streaks = Array.from({ length: SPEED_LINES.slots[quality] }, () => ({ active: false, angle: 0, radius: 0, speed: 0, length: 0, width: 0, alpha: 0, age: 0, life: 1 }));
  };
  const spawn = (level: number) => {
    const streak = streaks.find(candidate => !candidate.active);
    if (!streak) return;
    streak.active = true;
    streak.angle = random() * Math.PI * 2;
    streak.radius = innerAt(streak.angle) + random() * 0.32;
    streak.speed = 1.6 + random() * 2.2 + level * 1.6;
    streak.length = 0.08 + random() * 0.16 + level * 0.14;
    streak.width = 1.2 + random() * 2.8;
    streak.alpha = 0.45 + random() * 0.55;
    streak.age = 0;
    streak.life = 0.09 + random() * 0.2;
  };
  function resize(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    cleared = true;
  }
  allocate();
  resize();

  /** A tapered wedge from radius r0 (width w0) to r1 (width w1) along `angle`, in screen pixels. */
  function wedge(cx: number, cy: number, reach: number, angle: number, r0: number, r1: number, w0: number, w1: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle) * 0.86;
    const length = Math.hypot(c, s) || 1;
    const px = -s / length;
    const py = c / length;
    const x0 = cx + c * r0 * reach, y0 = cy + s * r0 * reach;
    const x1 = cx + c * r1 * reach, y1 = cy + s * r1 * reach;
    context.moveTo(x0 + px * w0, y0 + py * w0);
    context.lineTo(x1 + px * w1, y1 + py * w1);
    context.lineTo(x1 - px * w1, y1 - py * w1);
    context.lineTo(x0 - px * w0, y0 - py * w0);
    context.closePath();
  }

  return {
    render(dt, input) {
      const step = Math.min(Math.max(dt, 0), 0.05);
      const target = input.active
        ? smoothstep(SPEED_LINES.startKmh, SPEED_LINES.fullKmh, input.speedKmh) * (input.drifting ? 1 + SPEED_LINES.driftBoost : 1)
        : 0;
      intensity += (target - intensity) * (1 - Math.exp(-5 * step));
      boost = Math.max(0, boost - step * 1.6);
      focusX += ((0.5 + (input.focusX ?? 0)) - focusX) * (1 - Math.exp(-3 * step));
      const level = Math.min(1.5, intensity + boost);
      const anyActive = streaks.some(streak => streak.active);
      if (level < 0.02 && !anyActive) {
        if (!cleared) { context.clearRect(0, 0, width, height); cleared = true; }
        return;
      }
      context.clearRect(0, 0, width, height);
      cleared = false;
      const cx = focusX * width;
      const cy = SPEED_LINES.focusY * height;
      const reach = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
      const scale = width / 1280;

      // White streaks: spawn rate grows with the level squared, so lines multiply near top speed.
      if (step > 0) {
        spawnCarry += SPEED_LINES.spawnRate[quality] * Math.min(1, level) ** 1.6 * step * (1 + boost);
        while (spawnCarry >= 1) { spawn(Math.min(1, level)); spawnCarry -= 1; }
      }
      for (const streak of streaks) {
        if (!streak.active) continue;
        streak.age += step;
        const t = streak.age / streak.life;
        if (t >= 1) { streak.active = false; continue; }
        streak.radius += streak.speed * step * (0.5 + streak.radius);
        const outer = streak.radius;
        const inner = Math.max(innerAt(streak.angle) * 0.92, outer - streak.length * (0.6 + outer));
        // Snap in, hold, snap out: a flicker rather than a fade.
        const envelope = Math.min(1, t * 6) * Math.min(1, (1 - t) * 4);
        const alpha = SPEED_LINES.maxAlpha * Math.min(1, level + 0.25) * streak.alpha * envelope;
        if (alpha < 0.02 || outer <= inner) continue;
        // Soft glow pass, then the crisp core.
        const w1 = streak.width * (0.6 + outer) * scale;
        context.beginPath();
        wedge(cx, cy, reach, streak.angle, inner, outer, 0.6 * scale, w1 * 2.6);
        context.fillStyle = `rgba(255,255,255,${(alpha * 0.18).toFixed(3)})`;
        context.fill();
        context.beginPath();
        wedge(cx, cy, reach, streak.angle, inner, outer, 0.2 * scale, w1);
        context.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        context.fill();
      }

    },
    pulse(amount) { boost = Math.min(0.9, boost + amount); },
    setQuality(next) {
      if (next === quality) return;
      quality = next;
      allocate();
    },
    resize,
    dispose() { canvas.remove(); },
  };
}
