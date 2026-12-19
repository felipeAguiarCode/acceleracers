// R300: the POINT-TO-POINT HUD has no bars on top; the position (1/2, 2/2) at the top left with the distance left in
// a route line and TOTAL TIME, the advantage in metres at the top right. The OUTRUN keeps its bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve } from 'node:path';
import { createBattle, stepBattle, type BattleCar } from '../src/battle/rules.ts';
import { courseMarker, raceTime } from '../src/ui/battleHud.ts';
import { routeCheckpoints } from '../src/ui/routeProgress.ts';

const root = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => fs.readFileSync(resolve(root, ...parts), 'utf8');
const rule = (css: string, selector: string) => {
  const at = css.indexOf(`
${selector} {`); // the rule at the start of a line, not a compound selector ending in it
  assert.ok(at >= 0, `${selector} exists`);
  return css.slice(at, css.indexOf('}', at));
};

test('R300: POINT-TO-POINT hides the whole top line and REMAIN DISTANCE; OUTRUN keeps them', () => {
  const css = read('src', 'styles', 'battle.css');
  assert.match(css, /\.bh\[data-rule='race'\] \.bh-top, \.bh\[data-rule='race'\] \.bh-remain \{ display: none; \}/);
  // The position block and the advantage exist only in the POINT-TO-POINT.
  assert.match(css, /\.bh-pos, \.bh-adv \{ display: none; \}/);
  assert.match(css, /\.bh\[data-rule='race'\] \.bh-pos \{ display: grid; \}/);
  assert.match(css, /\.bh\[data-rule='race'\] \.bh-adv \{ display: flex; \}/);
  assert.doesNotMatch(css, /\.bh-tug/, 'the tug of war is gone');
  assert.doesNotMatch(css, /\.bh\[data-rule='sp'\][^{]*\{[^}]*display: none/, 'nothing is hidden in the OUTRUN');
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.doesNotMatch(hud, /bh-tug|tugOfWar/);
  assert.match(hud, /<div class="bh-bar bh-bar-player">/, 'the SP bars stay for the OUTRUN');
});

test('the top-left position block shows rank, course markers, kilometres and total time', () => {
  const hud = read('src', 'ui', 'battleHud.ts');
  const block = /<div class="bh-pos" data-k="pos">([\s\S]*?)\n    <\/div>/.exec(hud)?.[1] ?? '';
  assert.match(block, /<div class="bh-pos-rank" data-k="posRank"><b data-k="posValue">-<\/b><span>\/2<\/span><\/div>/);
  assert.match(block, /<div class="bh-pos-km"><i data-k="posBar"><\/i><div class="bh-seg">.*<span data-k="posKm">.*<em data-k="posUnit">km<\/em><\/div>/);
  assert.match(block, /<small>TOTAL TIME<\/small><b data-k="posTime">/);
  assert.match(hud, /<div class="bh-adv" data-k="adv"><small>ADVANTAGE<\/small><b data-k="advArrow"><\/b>.*<span data-k="advValue">.*<em>m<\/em><\/div>/);
  const css = read('src', 'styles', 'battle.css');
  assert.match(rule(css, '.bh-pos'), /position: absolute; left: 22px; top: 10px; grid-template-columns: auto auto; grid-template-areas: 'rank km' 'time time'/);
  assert.match(rule(css, '.bh-pos-rank'), /font: 900 italic 66px/);
  const raceCss = read('src', 'styles', 'hud.css');
  assert.match(rule(raceCss, '.rh-route, .bh-route'), /background: var\(--w-faint\)/);
  assert.match(rule(raceCss, '.rh-route i, .bh-route-checkpoints > i'), /width: 2px/);
  assert.match(block, /class="bh-route-checkpoints" data-k="duelCheckpoints"/);
  assert.match(block, /data-k="routePlayer"[^>]*><b>P1<\/b>/);
  assert.match(block, /data-k="routeRival"[^>]*><b>R<\/b>/);
  // The advantage sits over the rival's box (top 86px) at the right.
  assert.match(rule(css, '.bh-adv'), /top: 18px; right: max\(20px, calc\(50vw - 590px\)\)/);
  assert.match(css, /\.bh-adv\[data-lead='1'\] \{ --adv: #6fe3ff; \}/);
  assert.match(css, /\.bh-adv\[data-lead='0'\] \{ --adv: #ff6b5a; \}/);
});

test('the route divides the scored distance into its actual stages', () => {
  const stages = [0, 300, 1000, 1500, 2300, 3000].map(start => ({ start }));
  assert.equal(routeCheckpoints(stages, 300, 2300), '<i style="left:35.000%"></i><i style="left:60.000%"></i>');
  assert.equal(routeCheckpoints(stages, 1500, 1800), '');
  assert.equal(routeCheckpoints(stages, 1500, 1500), '');
});

test('each route arrow follows its own distance from the start, including passes and the finish', () => {
  const battle = createBattle({ rule: 'race', start: 300, length: 2000, spMax: [100, 100] });
  const frame = (player: number, rival: number) => {
    stepBattle(battle, [{ distance: player, scraping: false }, { distance: rival, scraping: false }], [[], []], 1 / 60);
    return [courseMarker(battle, 0), courseMarker(battle, 1)];
  };
  assert.equal(courseMarker(null, 0), '0%');
  assert.deepEqual(frame(280, 300), ['0.0%', '0.0%']);
  assert.deepEqual(frame(800, 900), ['25.0%', '30.0%']);
  assert.deepEqual(frame(1300, 1300), ['50.0%', '50.0%']);
  assert.deepEqual(frame(1900, 1800), ['80.0%', '75.0%']);
  assert.deepEqual(frame(2310, 2200), ['100.0%', '95.0%']);
});

test('R300: the position follows the rules\' leader, which changes only past 0.5 m (no flicker side by side)', () => {
  const hud = read('src', 'ui', 'battleHud.ts');
  assert.match(hud, /const position = battle && duel \? \(battle\.leader === 0 \? '1' : '2'\)/);
  assert.match(hud, /view\.approachLeft !== undefined \? \(view\.gap > \.5 \? '2' : '1'\) : '-'/);
  // The distance left is the player's own: the rival ahead adds its gap.
  assert.match(hud, /const left = battle \? Math\.max\(0, battle\.remain \+ Math\.max\(0, battle\.gap\)\) : view\.approachLeft \?\? null;/);
  assert.match(hud, /text\('posTime', raceTime\(battle\?\.elapsed \?\? 0\)\);/);
  assert.match(hud, /if \(rule !== 'sp'\) pointToPoint\(view\);/);
  const battle = createBattle({ rule: 'race', length: 5000, start: 0, spMax: [100, 100] });
  const car = (distance: number): BattleCar => ({ distance, scraping: false });
  const step = (player: number, rival: number) => { stepBattle(battle, [car(player), car(rival)], [[], []], 1 / 60); return battle.leader === 0 ? 1 : 2; };
  assert.equal(step(100, 99), 1);
  assert.equal(step(100, 100.3), 1, 'the rival 0.3 m ahead: still 1/2');
  assert.equal(step(100, 100.8), 2, 'the rival 0.8 m ahead: 2/2');
  assert.equal(step(100.2, 100), 2, 'the player 0.2 m ahead: still 2/2');
  assert.equal(step(101, 100), 1);
  // The player 2/2, 30 m behind: 30 m more to go than the leader.
  step(1000, 1030);
  assert.equal(battle.remain + Math.max(0, battle.gap), 5000 - 1000);
});

test('R300: TOTAL TIME reads like the arcade boards (minutes\'seconds"hundredths)', () => {
  assert.equal(raceTime(0), '0\'00"00');
  assert.equal(raceTime(31.35), '0\'31"35');
  assert.equal(raceTime(75.5), '1\'15"50');
  assert.equal(raceTime(600.004), '10\'00"00');
  assert.equal(raceTime(-1), '0\'00"00');
});

test('R300: the rival box takes a second line for the longest car instead of cutting it', () => {
  const css = read('src', 'styles', 'battle.css');
  assert.match(rule(css, '.bh-rbox-info span.bh-rbox-car'), /white-space: normal;.*-webkit-line-clamp: 2/);
  assert.match(read('src', 'ui', 'battleHud.ts'), /text\('rboxCar', \(rival\.car \?\? ''\)\.replace\(\/-\/g, '-\\u2060'\)\);/, 'no break inside RX-7');
});
