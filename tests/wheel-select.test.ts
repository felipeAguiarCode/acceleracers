// R303 / R304 / R306: the ARCADE MODE screen is the cabinet's wheel select: the top half of a steering wheel at the
// bottom centre turns with every move (a spring), one big card over it shows the chosen game, the accelerator decides
// and the brake goes back, as on a racing arcade machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LED_ANGLES, WHEEL, createWheel, pedalHtml, stepWheel, steeringWheelHtml, wheelLeds } from '../src/ui/steeringWheel.ts';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');
const run = (state: ReturnType<typeof createWheel>, steer: number, seconds: number) => {
  const angles: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) angles.push(stepWheel(state, steer, 1 / 60));
  return angles;
};

test('R303 (R333): a tap turns the wheel a little and it comes back to the centre without swinging past it', () => {
  // R333: no kick on a menu move any more (it shook between the options): only the held input turns the wheel.
  const wheel = createWheel();
  const out = run(wheel, 1, 0.1);
  const peak = Math.max(...out);
  assert.ok(peak > 5 && peak < WHEEL.maxAngle * 0.6, `a tap turns it a little (${peak.toFixed(1)}°)`);
  const back = run(wheel, 0, 1.2);
  assert.ok(Math.min(...back) >= 0, `never past the centre (${Math.min(...back).toFixed(2)}°)`);
  // One swell out and straight back: after its peak the angle only falls (it may carry on a frame or two after the key).
  const all = [...out, ...back];
  const top = all.indexOf(Math.max(...all));
  assert.ok(all.slice(top).every((angle, index, rest) => index === 0 || angle <= rest[index - 1] + 1e-9), 'straight back, no swing');
  assert.equal(back.at(-1), 0, 'settles exactly on the centre (the page stops writing)');
  // Left is the mirror image.
  const left = createWheel();
  assert.ok(Math.min(...run(left, -1, 0.1)) < -5);
});

test('R303 (R333): the live steering input turns it as far as it is pushed, to full lock, with no overshoot either way', () => {
  const wheel = createWheel();
  const going = run(wheel, -1, 1.5);
  assert.ok(Math.abs(wheel.angle + WHEEL.maxAngle) < 0.5, `full lock left (${wheel.angle.toFixed(1)}°)`);
  assert.ok(Math.min(...going) >= -WHEEL.maxAngle - 1e-9, 'never past full lock');
  const released = run(wheel, 0.5, 1.5);
  assert.ok(Math.abs(wheel.angle - WHEEL.maxAngle / 2) < 0.5, 'half the stick, half the lock');
  assert.ok(Math.max(...released) <= WHEEL.maxAngle / 2 + 1e-9, 'no swing past the half');
  // A frozen tab (several seconds in one step) is clamped and integrated in small steps.
  const frozen = createWheel();
  const angle = stepWheel(frozen, 1, 5);
  assert.ok(Number.isFinite(angle) && Math.abs(angle) <= WHEEL.maxAngle * 1.001);
  // Spring constants: critically damped (R303 was 0.61 of critical, about 9 % overshoot).
  const zeta = WHEEL.damping / (2 * Math.sqrt(WHEEL.stiffness));
  assert.ok(zeta >= 1 && zeta < 1.05, `damping ratio ${zeta.toFixed(3)}`);
});

test('R303: the shift-light LEDs light from the centre out toward the side it turns', () => {
  assert.equal(LED_ANGLES.length, WHEEL.leds);
  assert.deepEqual(wheelLeds(0), { side: 0, count: 0 });
  assert.deepEqual(wheelLeds(WHEEL.maxAngle), { side: 1, count: WHEEL.leds / 2 });
  assert.deepEqual(wheelLeds(-WHEEL.maxAngle / 2), { side: -1, count: 3 });
  assert.equal(wheelLeds(WHEEL.maxAngle * 2).count, WHEEL.leds / 2, 'never more than half');
});

test('R303: the wheel is drawn in three layers: the shadow, the wheel that turns, the fixed light and arrows in front', () => {
  const html = steeringWheelHtml();
  assert.match(html, /class="cab-wheel-layer cab-wheel-back"[\s\S]*class="cab-wheel-layer cab-wheel-turn"[\s\S]*class="cab-wheel-layer cab-wheel-front"/);
  // The wheel itself: rim with perforated grips at 9 and 3, stitching, the gold band at 12, three spokes, LEDs, hub badge.
  assert.equal((html.match(/class="cw-grip"/g) ?? []).length, 2);
  assert.equal((html.match(/class="cw-stitch"/g) ?? []).length, 2);
  assert.match(html, /class="cw-mark"/);
  assert.equal((html.match(/class="cw-spoke/g) ?? []).length, 3);
  assert.equal((html.match(/class="cw-led /g) ?? []).length, WHEEL.leds);
  // R306: no text on the wheel (the MMD badge is gone); the hub keeps a plain chevron emblem.
  assert.doesNotMatch(html, /<text\b/, 'no text drawn on the wheel');
  assert.doesNotMatch(html, /MMD/);
  assert.match(html, /<g class="cw-badge"><path d="M-13 -6/);
  // In front and fixed: the sheen, the glow, the sweep along the rim and the two curved arrows (buttons).
  assert.match(html, /class="cws-sheen"/);
  assert.match(html, /class="cws-sweep" r="99" pathLength="360"/);
  assert.match(html, /class="cws-arrow l" data-wheel-step="-1"/);
  assert.match(html, /class="cws-arrow r" data-wheel-step="1"/);
  // The pedals: brake (back) and accelerator (decide), with the device's key.
  assert.match(pedalHtml('brake'), /data-pedal="brake"[\s\S]*<b>BRAKE<\/b><em>戻る<\/em>/);
  assert.match(pedalHtml('accel'), /data-pedal="accel"[\s\S]*<b>ACCEL<\/b><em>決定<\/em>/);
});

test('R303/R304/R306: the screen builds the card, the wheel and the pedals; the wheel turns on each move; ↑/↓ are the pedals there', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  // R306: only the big card over the wheel, no plates on an arc; R307: one card per game, the others behind it.
  assert.match(menu, /<div class="cab-games" data-r="games">\$\{cards\}[\s\S]*?<\/div>\s*\$\{steeringWheelHtml\(\)\}\$\{pedalHtml\('brake'\)\}\$\{pedalHtml\('accel'\)\}/);
  assert.doesNotMatch(menu, /cab-dial|cab-game-card|layoutDial/);
  // The new front card swaps in from the side the wheel turned to; over the cards the mouse wheel moves, a click on
  // the front one decides and a click on one behind turns the row to it (R307).
  assert.match(menu, /lastTurn = Math\.sign\(direction\);/);
  assert.match(menu, /card\.style\.setProperty\('--dir', String\(lastTurn \|\| 1\)\);/);
  assert.match(menu, /if \(slot === 0\) confirm\(\); else move\(slot < 0 \? 'left' : 'right'\);/);
  assert.match(menu, /decide\('\.cab-game-info\.front', \(\) => goTo\(nextArcadeStep\(\)\)\);/);
  assert.match(menu, /if \(vertical\) return;\s*cursor = \(cursor \+ step \+ GAMES\.length\) % GAMES\.length;\s*turnWheel\(step\);/);
  // The pedals act once on the press, and only after being let go since the screen opened.
  assert.match(menu, /const down = value >= 0\.6;\s*if \(value < 0\.2\) state\.armed = true;/);
  assert.match(menu, /stepPedal\('accel', host\.throttle\(\), confirm\);\s*stepPedal\('brake', host\.brake\(\), back\);/);
  assert.match(menu, /pedals\.accel = \{ down: false, armed: false \};/);
  // The live input reaches the menu from the game's own input sampling.
  const main = read('src', 'main.ts');
  assert.match(main, /steer: \(\) => input\.steer,\s*throttle: \(\) => input\.throttle,\s*brake: \(\) => input\.brake,/);
  // A drag on the wheel moves the selection past a third of the lock.
  assert.match(menu, /Math\.abs\(drag\.steer\) > 0\.33/);
});

test('R303/R306: the layout leaves the card and the wheel their own bands and fits the screen down to 4:3', () => {
  const css = read('src', 'styles', 'cabinet.css');
  const vars = /\.cab-wheel-body \{([^}]*)\}/.exec(css)?.[1] ?? '';
  const u = (name: string) => Number(new RegExp(`--${name}: calc\\(var\\(--u\\) \\* ([\\d.]+)\\)`).exec(vars)?.[1]);
  const wheelY = u('wheel-y'), wheelR = u('wheel-r');
  assert.ok(wheelY < 100 && wheelY + 0 > 95, 'the hub just over the bottom edge: the top half of the wheel shows');
  // The card (top + max-height) ends over the rim and the arrows (the wheel's box is 2.2 radii for 220 units: the arrow
  // heads reach 116 units round the hub, their top 32° off the vertical).
  const card = /\.cab-game-info \{([^}]*)\}/.exec(css)?.[1] ?? '';
  const top = Number(/top: calc\(var\(--u\) \* ([\d.]+)\);/.exec(card)?.[1]);
  const tall = Number(/max-height: calc\(var\(--u\) \* ([\d.]+)\);/.exec(card)?.[1]);
  const arrows = wheelY - wheelR * 1.16 * Math.cos(32 * Math.PI / 180);
  assert.ok(top + tall < arrows, `the card ends (${top + tall}u) over the arrows (${arrows.toFixed(1)}u)`);
  // The pedals clear the rim and the arrows (107 of 100 units round the hub, the head 9 more).
  const pedal = /\.cab-pedal\[data-pedal='accel'\] \{ left: calc\(50% \+ var\(--u\) \* ([\d.]+)\); \}/.exec(css);
  assert.ok(pedal && Number(pedal[1]) - 6 > wheelR * 1.16, 'the pedals stand clear of the wheel and its arrows');
  // R309: the Wangan look (wangan.css) hides the boxes this screen does not use; its background is the light studio
  // with speed streaks (cab-bg-window), the band is off and the manga pattern is gone on every screen.
  const wangan = readFileSync(resolve(project, 'src', 'styles', 'wangan.css'), 'utf8');
  assert.match(wangan, /\.cab-root\[data-screen='arcade'\] :is\(\.cab-player, \.cab-prompt\) \{ display: none; \}/);
  assert.match(wangan, /\.cab-root:is\([^)]*\[data-screen='arcade'\][^)]*\) \.cab-bg-band \{ display: none; \}/);
  assert.match(wangan, /:is\(\.cab-root, \.cab-pause\) \.cab-bg-manga \{ display: none; \}/);
});
