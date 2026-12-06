/**
 * Check a rival's voice sheet (src/battle/lines/persona/<id>.ts) on its own, before it is registered in
 * src/battle/lines/persona/index.ts (R340): the same rules the tests hold every rival to (tests/rival-phone-lines,
 * rival-talk, pass-lines, rival-voices, rival-emoji), so a sheet can be written and fixed without the rest of the
 * game knowing about it yet.
 *
 * usage: node --import tsx development/rivals/check-voice.ts <rival-id> [<rival-id> ...]
 * Exit code 1 if any sheet breaks a rule; every problem is listed.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LINE_KINDS, LINE_MINIMUM, PASS_KINDS, PHONE_KINDS, TOKENS, bubbles, variants, type Chat, type LineKind, type RivalLines } from '../../src/battle/lines.ts';
import { ALL_RIVALS } from '../../src/battle/rivals.ts';
import { showOffProfile } from '../../src/ai/showOff.ts';
import { EMOJI_STYLES, addEmoji, hasEmoji } from '../../src/battle/emoji.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
// The forbidden names live in the phone test; read them from there so the two never drift apart (importing the test
// file would run it).
const phoneTest = readFileSync(resolve(ROOT, 'tests', 'rival-phone-lines.test.ts'), 'utf8');
const forbiddenSource = /export const FORBIDDEN = \/(.*)\/i;/.exec(phoneTest)?.[1];
if (!forbiddenSource) throw new Error('FORBIDDEN not found in tests/rival-phone-lines.test.ts');
const FORBIDDEN = new RegExp(forbiddenSource, 'i');
/** The words that say how a pass happened (tests/pass-lines.test.ts). */
const HOW = {
  Speed: ['reta', 'velocidade', 'motor', 'potência', 'vácuo', 'pé embaixo', 'acelera', 'giro', 'marcha', 'cavalos', 'freada', 'freei', 'frear', 'traçado', 'no braço', 'grip', 'km/h', 'cronômetro'],
  Drift: ['drift', 'de lado', 'derrap', 'deslizando', 'contraesterço', 'fumaça', 'sideways'],
  Two: ['duas rodas', '2 rodas', 'sobre duas', 'em duas', 'empinad', 'inclinad', 'de pé'],
} as const;
const SWEARING = /porra|caralho|merda|\bput[ao]s?\b|\bfod[aei]|viad|retardad|mongol|aleijad|macac|favelad|\bcu\b|buceta|piroca/i;

function sendings(chat: Chat): string[] {
  if (typeof chat === 'string') return [chat];
  let out = [''];
  for (const bubble of chat) {
    const versions = typeof bubble === 'string' ? [bubble] : bubble;
    out = out.flatMap(text => versions.map(version => `${text} ${version}`.trim()));
  }
  return out;
}

const phoneCap = (kind: LineKind) => (kind === 'intro' ? 110 : kind === 'crash' ? 100 : kind === 'won' || kind === 'lost' ? 125 : 80);

async function check(id: string): Promise<string[]> {
  const problems: string[] = [];
  const say = (text: string) => problems.push(text);
  const rival = ALL_RIVALS.find(r => r.id === id);
  if (!rival) return [`${id}: not in src/battle/rivals.ts`];
  const file = resolve(ROOT, 'src', 'battle', 'lines', 'persona', `${id}.ts`);
  if (!existsSync(file)) return [`${id}: no sheet at ${file}`];
  const source = readFileSync(file, 'utf8');
  if (source.includes('\r\n')) say(`${id}: the sheet must use LF line endings`);
  const module = (await import(pathToFileURL(file).href)) as { LINES?: RivalLines; QUOTE?: string };
  const lines = module.LINES;
  if (!lines) return [`${id}: no LINES export`];
  if (module.QUOTE !== rival.quote) say(`${id}: QUOTE "${module.QUOTE}" differs from rivals.ts "${rival.quote}"`);
  const shows = showOffProfile(rival).lead !== null;
  let versions = 0;
  let tokens = 0;
  const seen = new Map<string, string>();
  for (const kind of LINE_KINDS) {
    const pool = lines[kind] as readonly Chat[] | undefined;
    if (!pool) { say(`${id}: no "${kind}" lines`); continue; }
    const min = kind === 'show' && !shows ? 0 : LINE_MINIMUM[kind];
    if (pool.length < min) say(`${id} ${kind}: ${pool.length} lines, needs ${min}`);
    const keys = pool.map(chat => JSON.stringify(chat));
    if (new Set(keys).size !== keys.length) say(`${id} ${kind}: a message repeats`);
    for (const chat of pool) {
      if ((kind === 'crash' || kind === 'won' || kind === 'lost') && typeof chat !== 'string') say(`${id} ${kind}: must be one plain string: ${JSON.stringify(chat)}`);
      if (typeof chat !== 'string') {
        if (chat.length < 1 || chat.length > 4) say(`${id} ${kind}: 1 to 4 bubbles: ${JSON.stringify(chat)}`);
        if (kind === 'intro' && chat.length > 3) say(`${id} intro: 3 bubbles at most: ${JSON.stringify(chat)}`);
        for (const bubble of chat) {
          if (typeof bubble !== 'string') {
            if (bubble.length < 2) say(`${id} ${kind}: a choice needs 2+ versions: ${JSON.stringify(bubble)}`);
            versions++;
          }
        }
      }
      for (const text of variants(chat)) {
        if (!text.trim()) say(`${id} ${kind}: empty bubble`);
        if (text !== text.trim()) say(`${id} ${kind}: spaces around "${text}"`);
        if (FORBIDDEN.test(text)) say(`${id}: a forbidden name in "${text}"`);
        if (SWEARING.test(text)) say(`${id}: swearing or a slur in "${text}"`);
        if (text.length > phoneCap(kind)) say(`${id} ${kind}: too long (${text.length} > ${phoneCap(kind)}): "${text}"`);
        for (const [, name] of text.matchAll(/\{([^}]*)\}/g)) {
          if (!(name in TOKENS)) say(`${id} ${kind}: unknown token {${name}} in "${text}"`);
          else if (!(TOKENS[name as keyof typeof TOKENS] as readonly LineKind[]).includes(kind)) say(`${id}: {${name}} makes no sense in ${kind}: "${text}"`);
          tokens++;
        }
        if (/[{}]/.test(text.replace(/\{(player|gap|left)\}/g, ''))) say(`${id} ${kind}: stray brace in "${text}"`);
        if (text.length >= 18 && kind !== 'intro' && (PHONE_KINDS as readonly string[]).includes(kind)) {
          const where = seen.get(text);
          if (where) say(`${id}: "${text}" in ${where} and ${kind}`);
          seen.set(text, kind);
        }
      }
    }
  }
  if (versions < 5) say(`${id}: ${versions} bubbles with versions, needs 5+`);
  if (tokens < 4) say(`${id}: ${tokens} tokens, needs 4+`);
  if (lines.intro.filter(chat => bubbles(chat).length >= 2).length < 2) say(`${id}: needs 2+ intros in several bubbles`);
  for (const kind of ['dominant', 'launch', 'chat', 'behind'] as const) {
    if (!lines[kind].some(chat => bubbles(chat).length >= 2)) say(`${id} ${kind}: needs a message in several bubbles`);
  }
  for (const kind of PASS_KINDS) {
    const words = HOW[kind.replace(/^passed|^pass/, '') as keyof typeof HOW];
    for (const chat of lines[kind]) {
      for (const text of sendings(chat)) if (!words.some(word => text.toLowerCase().includes(word))) say(`${id} ${kind}: does not say how ("${text}"); use one of: ${words.join(', ')}`);
    }
  }
  // Emojis: the share of plain messages the register decorates should land near its "add" (tests/rival-emoji).
  const style = EMOJI_STYLES[id];
  if (!style) say(`${id}: no EMOJI_STYLES entry`);
  else {
    let plain = 0, added = 0, total = 0;
    for (const kind of ['intro', ...PHONE_KINDS] as LineKind[]) {
      for (const chat of lines[kind] as readonly Chat[]) {
        const raw = bubbles(chat);
        total++;
        if (raw.some(hasEmoji)) continue;
        plain++;
        if (addEmoji(id, kind, raw).some(hasEmoji)) added++;
      }
    }
    const share = plain ? added / plain : 0;
    if (Math.abs(share - style.add) >= 0.09) say(`${id}: emojis on ${(share * 100).toFixed(0)}% of the plain messages, register wants ~${Math.round(style.add * 100)}% (reword a few messages or tell the lead)`);
    if (total <= 100) say(`${id}: only ${total} messages`);
    console.log(`${id}: ${total} messages, ${plain} plain, emoji share ${(share * 100).toFixed(0)}% (wants ${Math.round(style.add * 100)}%), ${versions} with versions, ${tokens} tokens`);
  }
  return problems;
}

const ids = process.argv.slice(2);
if (!ids.length) {
  console.error('usage: node --import tsx development/rivals/check-voice.ts <rival-id> [...]');
  process.exit(2);
}
let failed = false;
for (const id of ids) {
  const problems = await check(id);
  if (problems.length) {
    failed = true;
    console.log(`\n${id}: ${problems.length} problem(s)`);
    for (const problem of problems) console.log(`  - ${problem}`);
  } else console.log(`${id}: OK`);
}
process.exit(failed ? 1 : 0);
