/**
 * Start lights (R180): the arcade gantry that replaces the 3-2-1 countdown. Three big lamps light one after the
 * other (red, yellow, green) over a launch meter in the spirit of NFS ProStreet: the revs as a bar along the
 * range, with the bog, good, PERFECT and wheelspin zones of this car marked on it, and a word for where the needle
 * sits. At the green the panel shows the grade of the start for a moment, then goes away.
 *
 * At the green (R227) a huge golden GO! slams onto the middle of the screen with speed streaks behind it, holds a
 * beat and bursts away (the announcer's voice plays with it: src/audio/arcade.ts).
 *
 * Original markup and styling (src/styles/hud.css, `.rh-start`, `.rh-go`); it lives inside the race HUD.
 */
import { LAUNCH, launchGrade, type CarConfig, type LaunchGrade } from '../game';

/** 0 lamps off (READY), 1 red, 2 yellow, 3 green. */
export type LightPhase = 0 | 1 | 2 | 3;

/** Start sequence timing (s): when each lamp lights; the race starts with the green. `goTime`: the GO! on screen. */
export const START_LIGHTS = { red: 0.6, yellow: 1.75, green: 2.9, resultTime: 1.5, goTime: 1.3 };

/** The lamp lit at `time` seconds into the sequence. */
export function lightPhase(time: number): LightPhase {
  return time >= START_LIGHTS.green ? 3 : time >= START_LIGHTS.yellow ? 2 : time >= START_LIGHTS.red ? 1 : 0;
}

export interface StartLights {
  /** Shows the gantry for this car (its launch zones on the meter). */
  show(car: CarConfig): void;
  /** Lamp and revs this frame. */
  update(phase: LightPhase, rpm: number): void;
  /** The green: the grade of the start, shown for a moment before the panel leaves. */
  result(grade: LaunchGrade): void;
  rollingCue(word: string): void;
  boostChoice(choice: 'available' | 'off' | null): void;
  hide(): void;
}

const ZONE_WORDS: Record<LaunchGrade, string> = { bog: 'LOW REVS', good: 'GOOD', perfect: 'PERFECT', spin: 'WHEELSPIN' };
const RESULT_WORDS: Record<LaunchGrade, [string, string]> = {
  perfect: ['PERFECT START', 'パーフェクトスタート'],
  good: ['GOOD START', 'グッドスタート'],
  bog: ['SLOW START', 'スロースタート'],
  spin: ['WHEELSPIN', 'ホイールスピン'],
};

export function createStartLights(parent: HTMLElement, gradientId = 'rh-go-gold'): StartLights {
  const root = document.createElement('div');
  root.className = 'rh-start';
  root.hidden = true;
  root.setAttribute('aria-live', 'polite');
  root.innerHTML = `
    <div class="rh-start-gantry">
      <span class="rh-start-cap"><b>START</b><em>スタート</em></span>
      <div class="rh-lamps"><i class="rh-lamp red"></i><i class="rh-lamp yellow"></i><i class="rh-lamp green"></i></div>
    </div>
    <div class="rh-launch">
      <div class="rh-launch-head"><span>LAUNCH</span><em data-s="word">REV THE ENGINE</em></div>
      <div class="rh-launch-bar"><i class="rh-launch-zones" data-s="zones"></i><i class="rh-launch-fill" data-s="fill"></i><b class="rh-launch-needle" data-s="needle"></b></div>
      <div class="rh-launch-scale"><span>IDLE</span><span>RPM</span><span>LIMIT</span></div>
    </div>
    <div class="rh-start-result" data-s="result"><strong data-s="resultText"></strong><small data-s="resultJp"></small></div>`;
  parent.append(root);
  const boost = document.createElement('div');
  boost.className = 'rh-start-boost';
  boost.hidden = true;
  boost.setAttribute('role', 'status');
  parent.append(boost);
  // GO! (R227): its own layer, so it outlives the panel.
  const go = document.createElement('div');
  go.className = 'rh-go';
  go.setAttribute('aria-hidden', 'true');
  // An SVG word (a gold gradient fill under a dark outline): crisp at any size, whatever the layers around it do.
  go.innerHTML = '<i class="rh-go-burst"></i><i class="rh-go-streaks"></i>'
    + `<svg class="rh-go-word" viewBox="0 0 560 210"><defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1">`
    + '<stop offset="0" stop-color="#fffbe2"/><stop offset=".2" stop-color="#fff27a"/><stop offset=".44" stop-color="#ffd500"/>'
    + '<stop offset=".55" stop-color="#ffae00"/><stop offset=".63" stop-color="#fff0a0"/><stop offset=".78" stop-color="#f0a000"/><stop offset="1" stop-color="#b86a00"/>'
    + `</linearGradient></defs><text x="280" y="178" fill="url(#${gradientId})">GO!</text></svg>`;
  parent.append(go);
  const word = go.querySelector('text')!;
  let goTimer = 0;
  function showGoWord(value: string): void {
    word.textContent = value;
    go.classList.remove('on'); void go.offsetWidth; go.classList.add('on');
    window.clearTimeout(goTimer);
    goTimer = window.setTimeout(() => go.classList.remove('on'), START_LIGHTS.goTime * 1000);
  }
  function boostChoice(choice: 'available' | 'off' | null): void {
    const text = choice === 'available' ? 'HOLD BRAKE TO DISABLE CATCH-UP' : 'CATCH-UP BOOST OFF';
    boost.hidden = choice === null;
    if (choice !== null && boost.textContent !== text) boost.textContent = text;
  }
  const part = (key: string) => root.querySelector<HTMLElement>(`[data-s="${key}"]`)!;
  const lamps = Array.from(root.querySelectorAll<HTMLElement>('.rh-lamp'));
  let car: CarConfig | null = null;
  let shownPhase = -1;
  let shownZone = '';
  let hideTimer = 0;

  return {
    show(next) {
      car = next;
      window.clearTimeout(hideTimer);
      shownPhase = -1;
      shownZone = '';
      root.hidden = false;
      root.className = 'rh-start';
      // The zones along the range (idle → redline): bog, good, PERFECT, good, wheelspin.
      const share = (rpm: number) => ((rpm - LAUNCH.idle) / (next.redline - LAUNCH.idle)) * 100;
      const at = (value: number) => `${Math.max(0, Math.min(100, share(value * next.redline))).toFixed(1)}%`;
      part('zones').style.background = `linear-gradient(90deg,
        var(--z-bog) 0 ${at(LAUNCH.good[0])}, var(--z-good) ${at(LAUNCH.good[0])} ${at(LAUNCH.perfect[0])},
        var(--z-perfect) ${at(LAUNCH.perfect[0])} ${at(LAUNCH.perfect[1])}, var(--z-good) ${at(LAUNCH.perfect[1])} ${at(LAUNCH.good[1])},
        var(--z-spin) ${at(LAUNCH.good[1])} 100%)`;
      part('word').textContent = 'REV THE ENGINE';
      part('result').classList.remove('on');
    },
    update(phase, rpm) {
      if (!car || root.hidden) return;
      if (phase !== shownPhase) {
        shownPhase = phase;
        lamps.forEach((lamp, index) => lamp.classList.toggle('on', index === phase - 1));
        root.dataset.phase = String(phase);
      }
      const share = Math.max(0, Math.min(1, (rpm - LAUNCH.idle) / (car.redline - LAUNCH.idle)));
      part('fill').style.transform = `scaleX(${share.toFixed(3)})`;
      part('needle').style.left = `${(share * 100).toFixed(1)}%`;
      const zone = rpm <= LAUNCH.idle + 150 ? 'idle' : launchGrade(car, rpm);
      if (zone !== shownZone) {
        shownZone = zone;
        root.dataset.zone = zone;
        part('word').textContent = zone === 'idle' ? 'REV THE ENGINE' : ZONE_WORDS[zone as LaunchGrade];
      }
    },
    result(grade) {
      boostChoice(null);
      const [text, jp] = RESULT_WORDS[grade];
      part('resultText').textContent = text;
      part('resultJp').textContent = jp;
      root.dataset.grade = grade;
      const node = part('result');
      node.classList.remove('on'); void node.offsetWidth; node.classList.add('on');
      root.classList.add('done');
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => { root.hidden = true; }, START_LIGHTS.resultTime * 1000);
      showGoWord('GO!');
    },
    rollingCue: showGoWord,
    boostChoice,
    hide() {
      boostChoice(null);
      window.clearTimeout(hideTimer);
      window.clearTimeout(goTimer);
      root.hidden = true;
      go.classList.remove('on');
    },
  };
}
