/**
 * The VS screen before a duel (R210, R214): an intimate face-off on the road itself. After the rival's arrival and
 * license card, the camera sits low just behind the start line (renderer view mode 'versus'), and the two cars roll
 * in together from behind it, braking side by side to a stop at their slots (R220; main.ts moves them); over it, a
 * brushed band with the circuit, the course, the rule and the hour, a big VS that is drawn on the spot (R220: the
 * outline of the V and then the S traced in their drivers' glow, a slash, then the chrome fills in with a flash and
 * the outline turns dark), and at the bottom the two drivers' plates, each under its own car (the rival's on the
 * side it pulled up on), with its face, name, car, class and nickname; the rival's face changes expression. The
 * edges of the frame darken. About five seconds; confirm skips it after a second and a half; then the start lights.
 * Original layout and lettering (styles: battle.css).
 */
import { faceBox, setFaceExpression } from '../battle/faces';

export interface VersusDriver { id: string; name: string; nick: string; nickJp?: string; level: string; car: string; power: string; color?: string }

export interface VersusData {
  player: VersusDriver;
  rival: VersusDriver;
  circuit: string;
  circuitJp: string;
  course: string;
  courseJp: string;
  rule: string;
  ruleJp: string;
  distance: string;
  difficulty: string;
  confirmKey: string;
  /** Which side of the frame the rival's car is on, seen from behind (its plate goes under it). */
  rivalSide: 'left' | 'right';
}

/** Seconds: the whole screen, when it may be skipped, the rival's face beats, and when the drawn VS fills in (its impact). */
export const VERSUS = { seconds: 5.2, skipAfter: 1.5, signatureAt: 2.5, grinAt: 4, impactAt: 1.2 } as const;

/** One drawn letter: an SVG text whose outline is traced, then filled with chrome (its own gradient id). */
const letter = (char: 'V' | 'S') => {
  const id = `vs-chrome-${char.toLowerCase()}`;
  return `<span class="vs-letter ${char.toLowerCase()}"><svg viewBox="0 0 200 210" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`
    + '<stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#e9edf2"/><stop offset=".5" stop-color="#8c96a3"/>'
    + '<stop offset=".62" stop-color="#f6f7f9"/><stop offset="1" stop-color="#b7bec8"/></linearGradient></defs>'
    + `<text x="100" y="178" fill="url(#${id})">${char}</text></svg></span>`;
};

export interface VersusScreen {
  readonly active: boolean;
  /** Seconds since the screen came up. */
  readonly time: number;
  show(data: VersusData, done: () => void): void;
  /** Confirm pressed: skips once the minimum time has passed. */
  confirm(): void;
  update(dt: number): void;
  hide(): void;
}

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!));

/**
 * R298: each line of the top band stays one line inside the band. The Japanese line (circuit / course / rule / night)
 * runs long with the longest names and POINT-TO-POINT's ポイント・トゥ・ポイント; its font shrinks until it fits, never
 * below 40% of the base size.
 */
export function fitBand(band: HTMLElement): void {
  fitLines(band.querySelectorAll<HTMLElement>('b, small'), 0.4);
}

/** One-line texts shrunk step by step until they fit their box, down to `floor` of their CSS size. */
export function fitLines(lines: Iterable<HTMLElement>, floor: number): void {
  for (const line of lines) {
    line.style.fontSize = '';
    const base = parseFloat(getComputedStyle(line).fontSize);
    let size = base;
    for (let i = 0; i < 24 && line.scrollWidth > line.clientWidth + 1 && size > base * floor; i++) {
      size = Math.max(base * floor, Math.floor(size * Math.min(0.97, line.clientWidth / line.scrollWidth)));
      line.style.fontSize = `${size}px`;
    }
  }
}

/** The plates' nicks whole (R340: TROUBLE & DOUBLE ran past its plate at 1024×768): a long one shrinks, never "…". */
const fitPlates = (root: HTMLElement) => fitLines(root.querySelectorAll<HTMLElement>('.vs-info b'), 0.5);

export function createVersusScreen(root: HTMLElement): VersusScreen {
  let clock = 0;
  let onDone: (() => void) | null = null;
  let skip: HTMLElement | null = null;
  let rivalFace: HTMLElement | null = null;
  const beats = new Set<string>();
  const finish = () => {
    const done = onDone;
    onDone = null;
    root.classList.add('hidden');
    done?.();
  };
  const plate = (driver: VersusDriver, side: 'player' | 'rival', at: 'left' | 'right') => {
    const element = document.createElement('div');
    element.className = `vs-plate ${side} at-${at}`;
    if (driver.color) element.style.setProperty('--plate', driver.color);
    const face = faceBox(driver.id, driver.name, { size: 'lg', side, label: false, expression: 'smirk' });
    const frame = document.createElement('div');
    frame.className = 'vs-face';
    frame.append(face);
    const info = document.createElement('div');
    info.className = 'vs-info';
    const head = side === 'player' ? 'DRIVER <i>ドライバー</i>' : `RIVAL <i>ライバル</i><em>LV ${escape(driver.level)}</em>`;
    info.innerHTML = `<small>${head}</small><b>${escape(driver.nick)}</b>`
      + `<span><i>MACHINE</i>${escape(driver.car)}</span>`
      + `<span><i>${side === 'player' ? 'CLASS' : 'NAME'}</i>${escape(side === 'player' ? `${driver.level} · ${driver.power}` : driver.name)}</span>`
      + (driver.nickJp ? `<span class="vs-jp">${escape(driver.nickJp)}</span>` : '');
    element.append(frame, info);
    if (side === 'rival') rivalFace = face;
    return element;
  };
  return {
    get active() { return !!onDone; },
    get time() { return clock; },
    show(data, done) {
      clock = 0;
      beats.clear();
      onDone = done;
      root.replaceChildren();
      root.style.setProperty('--rival', data.rival.color ?? '#3ddc6a');
      root.classList.toggle('flip', data.rivalSide === 'left');
      const shade = document.createElement('div');
      shade.className = 'vs-shade';
      const band = document.createElement('div');
      band.className = 'vs-band';
      band.innerHTML = `<b>${[data.circuitJp, data.courseJp, data.ruleJp, '夜'].map(escape).join('<s>／</s>')}</b>`
        + `<small>${[data.circuit, data.course, data.rule, data.distance, data.difficulty].map(escape).join(' · ')}</small>`;
      const mark = document.createElement('div');
      mark.className = 'vs-mark';
      mark.innerHTML = `${letter('V')}<svg class="vs-slash" viewBox="0 0 400 210" aria-hidden="true"><path d="M-30 150 L430 62"/></svg>${letter('S')}`;
      skip = document.createElement('div');
      skip.className = 'vs-skip';
      skip.textContent = `${data.confirmKey} · PULAR`;
      const playerSide = data.rivalSide === 'left' ? 'right' : 'left';
      root.append(shade, band, mark, plate(data.player, 'player', playerSide), plate(data.rival, 'rival', data.rivalSide), skip);
      root.classList.remove('hidden');
      fitBand(band);
      fitPlates(root);
      // The display fonts can land after this first layout, and their widths differ from the fallback's.
      void document.fonts?.ready.then(() => { if (band.isConnected) { fitBand(band); fitPlates(root); } });
    },
    confirm() { if (onDone && clock >= VERSUS.skipAfter) finish(); },
    update(dt) {
      if (!onDone) return;
      clock += dt;
      skip?.classList.toggle('on', clock >= VERSUS.skipAfter);
      // The rival's face is alive: its signature pose, then a grin.
      if (rivalFace && clock >= VERSUS.signatureAt && !beats.has('signature')) { beats.add('signature'); setFaceExpression(rivalFace, 'signature'); }
      if (rivalFace && clock >= VERSUS.grinAt && !beats.has('grin')) { beats.add('grin'); setFaceExpression(rivalFace, 'smug'); }
      if (clock >= VERSUS.seconds) finish();
    },
    hide() { onDone = null; root.classList.add('hidden'); root.replaceChildren(); },
  };
}
