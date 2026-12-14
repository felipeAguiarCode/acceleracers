import type { CircuitConfig } from '../circuits';
import type { HeartRoad } from '../heartRoads';
import { createFlatSample } from '../track';

// Both layers use this viewport. The canvas holds the relief, the SVG holds the road and its direction marker.
export const MAP_WIDTH = 920;
export const MAP_HEIGHT = 440;
type Point = { x: number; y: number };
const xy = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;

function projectRoute(circuit: CircuitConfig) {
  const length = circuit.lapLength ?? circuit.profile.length;
  const count = Math.min(1100, Math.max(100, Math.ceil(length / (circuit.lapLength ? 5 : 20))));
  const track = circuit.track();
  const sample = createFlatSample();
  const world = Array.from({ length: count + 1 }, (_, i) => {
    track.sampleInto(i * length / count, sample);
    return { x: sample.x, y: sample.z, elevation: sample.y };
  });
  // Lay the long axis of the road across the table, including circuits that run diagonally in world space.
  const cx = world.reduce((sum, p) => sum + p.x, 0) / world.length;
  const cy = world.reduce((sum, p) => sum + p.y, 0) / world.length;
  let xx = 0, yy = 0, cross = 0;
  for (const p of world) {
    const x = p.x - cx, y = p.y - cy;
    xx += x * x; yy += y * y; cross += x * y;
  }
  const angle = .5 * Math.atan2(2 * cross, xx - yy);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const last = world[count], first = world[0];
  const sign = !circuit.lapLength && (last.x - first.x) * cos + (last.y - first.y) * sin < 0 ? -1 : 1;
  const projected = world.map(p => {
    const u = sign * ((p.x - cx) * cos + (p.y - cy) * sin);
    const v = sign * ((p.x - cx) * sin - (p.y - cy) * cos);
    return { x: u + .22 * v, y: .7 * v - .19 * u };
  });
  const xs = projected.map(p => p.x), ys = projected.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const scale = Math.min((MAP_WIDTH - 216) / Math.max(1, right - left), (MAP_HEIGHT - 148) / Math.max(1, bottom - top));
  const points = projected.map(p => ({
    x: MAP_WIDTH / 2 + (p.x - (left + right) / 2) * scale,
    y: MAP_HEIGHT / 2 + (p.y - (top + bottom) / 2) * scale,
  }));
  return { points, elevations: world.map(p => p.elevation), length };
}

// A cutaway relief in cabinet colours. Its footprint follows the selected centreline. Lots, streets and buildings
// are illustrative. Draw the whole surface first, then the blocks from back to front so their sides overlap correctly.
function drawRelief(ctx: CanvasRenderingContext2D, points: Point[], circuit: CircuitConfig) {
  const tileW = 26, tileH = 15, skew = .56;
  const cells = new Set<number>();
  const key = (col: number, row: number) => row * 128 + col + 32;
  const seed = Array.from(circuit.id).reduce((sum, c) => sum * 31 + c.charCodeAt(0) | 0, 0);
  const noise = (col: number, row: number, salt = 0) => {
    const value = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7 + seed % 977) * 43758.5453;
    return value - Math.floor(value);
  };
  let previous: Point | undefined;
  for (const p of points) {
    if (previous && Math.hypot(p.x - previous.x, p.y - previous.y) < 9) continue;
    previous = p;
    const row = Math.floor(p.y / tileH), col = Math.floor((p.x - skew * p.y) / tileW);
    for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) {
      if ((i + .3 * j) ** 2 / 15 + j * j / 12 < .86 + .34 * noise(col + i, row + j)) cells.add(key(col + i, row + j));
    }
  }
  const land = [...cells].sort((a, b) => a - b);
  const quad = (color: string, ...coords: number[]) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    ctx.closePath(); ctx.fill();
  };
  const block = (x: number, y: number, w: number, d: number, h: number, roof: string, front: string, side: string) => {
    const s = skew * d;
    quad(front, x + s, y + d - h, x + w + s, y + d - h, x + w + s, y + d, x + s, y + d);
    quad(side, x + w, y - h, x + w + s, y + d - h, x + w + s, y + d, x + w, y);
    quad(roof, x, y - h, x + w, y - h, x + w + s, y + d - h, x + s, y + d - h);
  };
  const parkland = /downhill|touge|mountain/i.test(circuit.tag + circuit.place) || Boolean(circuit.lapLength && circuit.id !== 'monaco');
  const waterside = circuit.seaLevel !== undefined || /seaside|ocean drive|bayshore|yokohane/i.test(circuit.tag);
  for (const buildings of [false, true]) for (const cell of land) {
    const row = Math.floor(cell / 128), col = cell - row * 128 - 32;
    const y = row * tileH, x = col * tileW + skew * y;
    const r = noise(col, row);
    const shore = waterside && Math.sin(x / 101 + seed % 5) * 55 + y - MAP_HEIGHT / 2 > 43;
    const grove = parkland || Math.sin(col * .68) + Math.cos(row * .71 + seed % 13) > 1.3;
    if (!buildings) {
      block(x, y + 12, tileW + .6, tileH + .45, 12, '#e7e6e0', '#8c9599', '#69757c');
      if (shore || grove) {
        const color = shore ? '#9eafb6' : r < .35 ? '#c5cec2' : '#c0cabc';
        quad(color, x, y, x + tileW + .5, y, x + tileW + 8.7, y + tileH + .3, x + 8.2, y + tileH + .3);
      } else {
        quad('#c6cbca', x + 2, y + 1.5, x + 24, y + 1.5, x + 31, y + 13.2, x + 9, y + 13.2);
      }
      continue;
    }
    if (shore) {
      if (r < .11) quad('#c2cdd0', x + 3, y + 7, x + 20, y + 7, x + 16, y + 8.4, x + 5, y + 8.4);
      continue;
    }
    if (grove || r < .18) {
      if (r < .49) {
        const tip = y - 3 - 11 * r;
        quad('#899c90', x + 5, y + 9, x + 12, tip, x + 20, y + 9, x + 14, y + 12);
        quad('#b3c1b1', x + 5, y + 9, x + 12, tip, x + 14, y + 12);
      }
      continue;
    }
    const height = r > .89 ? 15 + r * 12 : 2 + r * 7;
    const w = 8 + 11 * noise(col, row, 1);
    block(x + 5, y + 5, w, 7, height, r > .65 ? '#f6f5ef' : '#e0e3df', '#abb1b0', '#889294');
    if (height > 15) block(x + 8, y + 5 - height, w * .55, 4, 3, '#e7eae5', '#bec6c3', '#9ea8a7');
  }
}

function tag(ctx: CanvasRenderingContext2D, point: Point, text: string, above: boolean) {
  ctx.font = 'bold 14px Arial, sans-serif';
  const width = Math.ceil(ctx.measureText(text).width) + 18;
  const x = Math.max(4, Math.min(MAP_WIDTH - width - 4, point.x - width / 2));
  const y = point.y + (above ? -43 : 20);
  ctx.strokeStyle = '#253037'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(point.x, point.y); ctx.lineTo(point.x, above ? y + 22 : y); ctx.stroke();
  ctx.fillStyle = '#253037'; ctx.fillRect(x, y, width, 22);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(text, x + width / 2, y + 16);
}

function roadStroke(ctx: CanvasRenderingContext2D, path: Path2D, color: string, width: number) {
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(path);
}

function drawForks(ctx: CanvasRenderingContext2D, road: HeartRoad) {
  const last = road.areas.length - 1;
  const node = (stage: number, column: number) => ({ x: 80 + stage * (MAP_WIDTH - 160) / last, y: 207 + (column - stage / 2) * 74 });
  const preview = [`M${xy(node(0, 0))}`];
  let column = 0;
  for (let stage = 0; stage < last; stage++) {
    const choice = stage % 2 === 0 ? 'easy' : 'hard';
    for (const link of road.connections.filter(link => link.from.stage === stage)) {
      const a = node(stage, link.from.column), b = node(stage + 1, link.to.column);
      const curve = `C${a.x + 95} ${a.y} ${b.x - 95} ${b.y} ${xy(b)}`;
      const branch = new Path2D(`M${xy(a)}${curve}`);
      roadStroke(ctx, branch, '#283438', 10);
      roadStroke(ctx, branch, link.branch === 'easy' ? '#319e92' : '#cf695a', 5);
      if (link.from.column === column && link.branch === choice) preview.push(curve);
    }
    const next = road.connections.find(link => link.from.stage === stage && link.from.column === column && link.branch === choice)!;
    column = next.to.column;
  }
  for (const areas of road.areas) for (const area of areas) {
    const p = node(area.stage, area.column);
    const prefix = area.stage === 0 ? 'START · ' : area.stage === last ? `FINISH ${String.fromCharCode(65 + area.column)} · ` : '';
    tag(ctx, p, prefix + area.name, true);
  }
  ctx.textAlign = 'left'; ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#16685f'; ctx.fillText('← EASY', 24, MAP_HEIGHT - 12);
  ctx.fillStyle = '#9d362f'; ctx.fillText('HARD →', 108, MAP_HEIGHT - 12);
  return preview.join('');
}

function elevationPlot(elevations: number[]) {
  const min = Math.min(...elevations), span = Math.max(15, Math.max(...elevations) - min);
  const stride = Math.ceil(elevations.length / 140);
  return elevations.map((value, i) => i % stride && i !== elevations.length - 1 ? '' :
    `${i === 0 ? 'M' : 'L'}${(i * 240 / (elevations.length - 1)).toFixed(1)} ${(26 - (value - min) * 22 / span).toFixed(1)}`).join('');
}

export function drawCircuitMap(circuit: CircuitConfig, canvas: HTMLCanvasElement, overlay?: SVGSVGElement, elevation?: SVGPathElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  const { points, elevations, length } = projectRoute(circuit);
  elevation?.setAttribute('d', elevationPlot(elevations));
  let route: string;
  if (circuit.heartRoad) {
    route = drawForks(ctx, circuit.heartRoad);
  } else {
    drawRelief(ctx, points, circuit);
    route = points.map((p, i) => (i === 0 ? 'M' : 'L') + xy(p)).join('');
    const line = new Path2D(route);
    roadStroke(ctx, line, '#313b40', 14);
    roadStroke(ctx, line, '#fff4e5', 9);
    roadStroke(ctx, line, '#db1637', 6);
    for (const stage of circuit.lapLength ? [] : circuit.stages.slice(1)) {
      const p = points[Math.round(stage.start / length * (points.length - 1))];
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#ffdb79'; ctx.fill(); ctx.strokeStyle = '#353e42'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    tag(ctx, points[0], circuit.lapLength ? 'START / FINISH' : 'START', false);
    if (!circuit.lapLength) tag(ctx, points[points.length - 1], 'GOAL', true);
  }
  if (!overlay) return;
  // Restart at the new start line even when the existing SVG document has been open for several seconds.
  overlay.innerHTML = `<defs><path id="cab-selected-route" d="${route}" pathLength="1"/>
      <g id="cab-map-pointer"><path d="M16 0 -11 10 -6 0 -11 -10Z" fill="#fbfcf8" stroke="#20282e" stroke-width="5" stroke-linejoin="round"/>
      <path d="M11 0 -7 6 -3 0 -7 -6Z" fill="#ffb72c"/></g></defs>
    <use class="cab-route-wake" href="#cab-selected-route" fill="none" stroke="#ffac32" stroke-width="4" stroke-linecap="round" stroke-dasharray=".035 1.1">
      <animate attributeName="stroke-dashoffset" from=".035" to="-.965" dur="8s" repeatCount="indefinite"/></use>
    <g class="cab-route-runner"><animateMotion dur="8s" repeatCount="indefinite" rotate="auto"><mpath href="#cab-selected-route"/></animateMotion>
      <use href="#cab-map-pointer"/></g><use class="cab-route-still" href="#cab-map-pointer"/>`;
  overlay.setCurrentTime(0);
  const guide = overlay.querySelector<SVGPathElement>('#cab-selected-route')!;
  const start = guide.getPointAtLength(0), ahead = guide.getPointAtLength(2);
  const heading = Math.atan2(ahead.y - start.y, ahead.x - start.x) * 180 / Math.PI;
  overlay.querySelector('.cab-route-still')!.setAttribute('transform', `translate(${xy(start)}) rotate(${heading})`);
}
