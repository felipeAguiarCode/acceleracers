// R282: on the ARCADE game screen, a rectangular card in the middle explains the selected game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { GAME_INFO, GAME_LABEL } from '../src/ui/arcadeMenu';
import { BATTLE } from '../src/battle/rules';

const project = resolve(import.meta.dirname, '..');
const read = (...parts: string[]) => readFileSync(resolve(project, ...parts), 'utf8');

test('every ARCADE game has its card: a lead, three rules and how it is won (R307: no chips under it)', () => {
  assert.deepEqual(Object.keys(GAME_INFO).sort(), Object.keys(GAME_LABEL).sort());
  for (const [id, info] of Object.entries(GAME_INFO)) {
    assert.ok(info.lead.length > 10 && info.lead.length <= 60, `${id}: a short lead`);
    assert.equal(info.rules.length, 3, `${id}: three rules`);
    for (const rule of info.rules) assert.ok(rule.length <= 100, `${id}: a rule fits one or two lines (${rule.length})`);
    assert.ok(info.win.length > 10 && info.win.length <= 80, `${id}: how it is won`);
    assert.ok(!('chips' in info), `${id}: no chips (R307)`);
  }
});

test('the card tells the real rules of each game', () => {
  const all = (id: keyof typeof GAME_INFO) => [GAME_INFO[id].lead, ...GAME_INFO[id].rules, GAME_INFO[id].win].join(' ');
  assert.match(all('challenge'), /relógio/);
  assert.match(all('challenge'), /checkpoint/);
  // OUTRUN (the SP battle until R302): the car behind bleeds SP; at the end of the distance the bigger SP wins (rules.ts).
  assert.match(all('sp'), /para trás perde SP/);
  assert.match(GAME_INFO.sp.win, /mais SP/);
  assert.doesNotMatch(read('src', 'ui', 'arcadeMenu.ts'), /esteja na frente no fim/);
  // POINT-TO-POINT: first across the line; a lead of 1 km ends it (rules.ts).
  assert.match(GAME_INFO.race.win, /chegada/);
  assert.equal(BATTLE.leftBehind, 1000);
  assert.match(all('race'), /1 km de vantagem/);
  assert.match(all('race'), /Não há SP/);
  // R300: no tug of war any more; the card says where the position is.
  assert.doesNotMatch(all('race'), /cabo de guerra/);
  assert.match(all('race'), /1\/2 ou 2\/2/);
});

test('the cards are built on the GAME screen, one per game, and the front one follows the selection (R306, R307)', () => {
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  // R307: a card per game in a carousel; the selected one in front, the others behind it on both sides.
  assert.match(menu, /<section class="cab-game-info" data-game="\$\{game\.id\}" data-gi="\$\{index\}">\$\{gameInfoHtml\(game\)\}<\/section>/);
  assert.match(menu, /function layoutGames\(\): void \{[\s\S]*?card\.dataset\.slot = String\(offset\);[\s\S]*?card\.classList\.toggle\('front', front\);/);
  assert.match(menu, /off \? 'Os duelos precisam da física completa/, 'says when the duels are unavailable');
  // R306: the game's icon at left (its tag, the mode's name and the Japanese name on it), the description at right,
  // the position among the games and the call to turn the wheel at the foot.
  assert.match(menu, /<div class="cab-gi-art\$\{off \? ' off' : ''\}"[^>]*>\s*<span class="cab-gi-tag">[\s\S]*?<svg class="cab-gi-glyph"[\s\S]*?<b class="cab-gi-mode">\$\{GAME_LABEL\[game\.id\]\}<small>MODE<\/small><\/b>\s*<span class="cab-gi-jp">\$\{game\.jp\}<\/span>\s*<\/div>\s*<div class="cab-gi-text">/);
  assert.match(menu, /<span class="cab-gi-count"><b>\$\{index \+ 1\}<\/b> \/ \$\{GAMES\.length\}<\/span>/);
  assert.match(menu, /<div class="cab-gi-side"><p class="cab-gi-win/);
  assert.match(menu, /<footer class="cab-gi-foot">[\s\S]*?<b>ハンドルで選んでください<\/b><\/footer>/);
  const css = read('src', 'styles', 'cabinet.css');
  const rule = /\.cab-game-info \{([^}]*)\}/.exec(css)?.[1] ?? '';
  // Centred, 118u wide or the screen less 12u each side (room for the chevrons; 4:3 is 133u wide), under the title bar.
  assert.match(css, /--gi-w: min\(calc\(var\(--u\) \* 118\), calc\(100% - var\(--u\) \* 24\)\);/);
  assert.match(rule, /left: 50%;/);
  assert.match(rule, /translate: -50% 0;/);
  assert.match(rule, /width: var\(--gi-w\);/);
  assert.match(rule, /top: calc\(var\(--u\) \* 19\);/);
  assert.match(rule, /grid-template-columns: calc\(var\(--u\) \* 26\) minmax\(0, 1fr\);/);
  assert.match(rule, /grid-template-areas: 'art text';/);
  assert.match(css, /\.cab-gi-art \{ grid-area: art;[^}]*aspect-ratio: 1;/, 'the icon is a round medallion');
  // No prompt band and no plates on this screen any more; the cards take the clicks (decide) and the mouse wheel.
  assert.match(read('src', 'styles', 'wangan.css'), /\.cab-root\[data-screen='arcade'\] :is\(\.cab-player, \.cab-prompt\) \{ display: none; \}/);
  assert.doesNotMatch(css, /cab-dial|cab-game-card/);
  assert.match(css, /\.cab-body \.cab-game-info \{ pointer-events: auto; \}/);
});

test('R307: the side cards wait behind the front one, dimmed; ≪ ≫ chevrons; a slide like the arcade racers; no chips', () => {
  const css = read('src', 'styles', 'cabinet.css');
  const rule = /\.cab-game-info \{([^}]*)\}/.exec(css)?.[1] ?? '';
  // Behind: smaller, almost off and a step back in depth; the front card comes forward at full size.
  assert.match(rule, /transform: translateX\(calc\(var\(--slot, 0\) \* 58%\)\) scale\(\.78\);/);
  assert.match(rule, /opacity: \.3;/);
  assert.match(rule, /z-index: 4;/);
  // R321: the slide glides and stops (it used to overshoot a touch and settle: it read as a shake).
  assert.match(rule, /transition: transform \.4s var\(--cab-ease\),/, 'no overshoot');
  assert.match(css, /\.cab-game-info\.front \{ z-index: 6; transform: translateX\(0\) scale\(1\); opacity: 1; filter: none; \}/);
  // A card wrapping round from one end to the other (3 games) pops in instead of crossing the screen.
  assert.match(css, /\.cab-game-info\.wrap \{ animation: cab-gi-wrap/);
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /Math\.abs\(offset - previous\) > 1\) \{\s*card\.classList\.remove\('wrap'\); void card\.offsetWidth; card\.classList\.add\('wrap'\);/);
  // ≪ ≫ at both sides of the front card, flashing on a move; a click on a side card brings it in front.
  assert.match(menu, /<button type="button" class="cab-chev prev" data-wheel-step="-1"[^>]*><i><\/i><i><\/i><\/button>/);
  assert.match(menu, /<button type="button" class="cab-chev next" data-wheel-step="1"[^>]*><i><\/i><i><\/i><\/button>/);
  assert.match(css, /\.cab-chev\.go \{ animation: cab-chev-go/);
  assert.match(menu, /if \(slot === 0\) confirm\(\); else move\(slot < 0 \? 'left' : 'right'\);/);
  // No "1 crédito" chips under the card any more.
  assert.doesNotMatch(menu, /class="cab-gi-chips/);
  assert.doesNotMatch(css, /cab-gi-chips/);
  // OUTRUN's icon: two car fronts side by side, disputing (two cabins, two bodies).
  const icon = /\{ id: 'sp', en: 'Outrun', [^}]*icon: '([^']+)'/.exec(menu)?.[1] ?? '';
  assert.equal((icon.match(/q0-1\.2 1\.2-1\.2h7\.2q1\.2 0 1\.2 1\.2v3\.2z/g) ?? []).length, 2, 'two car bodies');
  assert.equal((icon.match(/h4l1\.2 3\.6/g) ?? []).length, 2, 'two cabins');
});

test('R308: CHALLENGE is called TIME ATTACK wherever the player sees it; the id stays challenge', () => {
  assert.equal(GAME_LABEL.challenge, 'TIME ATTACK');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /\{ id: 'challenge', en: 'Time Attack', jp: 'タイムアタック',/);
  assert.match(menu, /'TIME ATTACK contra o relógio \(drift, trânsito e checkpoints\) ou duelo 1x1 contra um rival: OUTRUN e POINT-TO-POINT\.'/);
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) {
    // The magazine's headline "THE CHALLENGE GOES ON" is an English phrase, not the mode's name.
    const text = read(file).replace(/THE CHALLENGE GOES ON/g, '');
    assert.doesNotMatch(text, /\bCHALLENGE\b|チャレンジ|'Challenge'/, file);
  }
});

test('R298: the race duel is called POINT-TO-POINT wherever the player sees it; its id stays race (saved choices keep working)', () => {
  assert.equal(GAME_LABEL.race, 'POINT-TO-POINT');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /\{ id: 'race', en: 'Point-to-Point', jp: 'ポイント・トゥ・ポイント',/);
  assert.match(read('src', 'main.ts'), /ruleJp: rule === 'race' \? 'ポイント・トゥ・ポイント' : 'アウトラン'/);
  // No old name left in the game's code, styles or page.
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) {
    assert.doesNotMatch(read(file), /RACE BATTLE|Race Battle|race battle|レースバトル/, file);
  }
});

test('R302: the SP duel is called OUTRUN wherever the player sees it, described as other games do; id, rules and SP stay', () => {
  assert.equal(GAME_LABEL.sp, 'OUTRUN');
  const menu = read('src', 'ui', 'arcadeMenu.ts');
  assert.match(menu, /\{ id: 'sp', en: 'Outrun', jp: 'アウトラン', tag: 'DUEL · SP',/);
  assert.match(menu, /text: 'Desafie um rival e abra uma certa distância dele no trajeto até vencer: quem fica atrás ou bate perde SP\.' \}/);
  assert.match(menu, /um rival: OUTRUN e POINT-TO-POINT\./, 'the ARCADE mode line');
  assert.match(read('src', 'main.ts'), /: 'アウトラン',/);
  assert.match(read('src', 'ui', 'battleResult.ts'), /data\.rule === 'sp' \? 'OUTRUN' : 'POINT-TO-POINT'/);
  // The card: open a gap on the route to win, and the SP rule as it is (rules.ts did not change).
  assert.match(GAME_INFO.sp.lead, /abra distância dele no trajeto/);
  assert.match(GAME_INFO.sp.win, /Abra distância até zerar o SP do rival, ou tenha mais SP no fim do trajeto/);
  assert.equal(BATTLE.deadZone, 20);
  // The saved choice keeps its id.
  assert.match(menu, /\{ id: 'sp', /);
  // No old name left in the game's code, styles or page (the lowercase history notes say "SP battle").
  const walk = (dir: string): string[] => readdirSync(resolve(project, dir), { withFileTypes: true })
    .flatMap(item => item.isDirectory() ? walk(`${dir}/${item.name}`) : /\.(ts|css|html)$/.test(item.name) ? [`${dir}/${item.name}`] : []);
  for (const file of walk('src')) assert.doesNotMatch(read(file), /SP BATTLE|SP Battle|SPバトル/, file);
});
