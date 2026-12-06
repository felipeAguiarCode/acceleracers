// R260: each pass trigger draws at random from its own pool of at least four lines, for every rival.
// R261/R262: fifteen rivals rewritten in their own voices, each in a sheet of its own (src/battle/lines/persona/).
// R340: the twenty-two rivals of the second batch were written the same way from the start.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PASS_KINDS, RIVAL_LINES, bubbles, variants, type Chat } from '../src/battle/lines.ts';
import { PERSONAS } from '../src/battle/lines/persona/index.ts';
import { ALL_RIVALS } from '../src/battle/rivals.ts';
import { createTalk, createTalkMemory, pickLine } from '../src/battle/talk.ts';

const persona = (id: string) => readFileSync(resolve(import.meta.dirname, '..', 'src', 'battle', 'lines', 'persona', `${id}.ts`), 'utf8');
const all = (id: string) => (Object.values(RIVAL_LINES[id]).flat() as Chat[]).flatMap(chat => variants(chat)).join(' \n ').toLowerCase();

test('R260: every pass trigger of every rival is a pool of 4+ lines, drawn at random, never the same twice running', () => {
  for (const rival of ALL_RIVALS) {
    for (const kind of PASS_KINDS) {
      const pool = RIVAL_LINES[rival.id][kind];
      assert.ok(pool.length >= 4, `${rival.id} ${kind}`);
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const line = pickLine(createTalk(rival.id, seed * 7919, createTalkMemory()), kind);
        assert.ok(pool.includes(line), `${rival.id} ${kind}: from its own pool`);
        seen.add(JSON.stringify(line));
      }
      assert.ok(seen.size >= Math.min(4, pool.length), `${rival.id} ${kind}: ${seen.size} different lines drawn`);
      const talk = createTalk(rival.id, 3, createTalkMemory());
      let last = '';
      for (let i = 0; i < 12; i++) {
        const line = JSON.stringify(pickLine(talk, kind));
        assert.notEqual(line, last, `${rival.id} ${kind}: twice running`);
        last = line;
      }
    }
  }
});

const SECOND_BATCH = [
  'monster-mochi', 'straight-a', 'golden-hour', 'kid-scratch', 'bancho-blaze', 'blue-chip', 'aloha-tank', 'thunder-lily', 'riff-raider', 'hush',
  'slow-burn', 'gumshoe', 'champagne', 'requiem', 'redline', 'hornet', 'lady-knuckles', 'tin-star', 'black-ledger', 'gold-fang', 'ivory-don',
];

test('R261/R262/R340: the rewritten rivals still in the game (eleven since R339) and the twenty-one of R340 still in it (R343: BACKFIRE left) have a sheet of their own, and the roster card says their line', () => {
  const ids = ['agent-nitro', 'agent-wheel', 'racer-v', 'mike-777', 'nash-rash', 'miss-brah', 'paty-swan', 'trouble-double', 'rose-rivalz', 'angel-revenge', 'nana-f', ...SECOND_BATCH];
  assert.equal(ids.length, 32);
  assert.deepEqual(Object.keys(PERSONAS).sort(), [...ids].sort());
  for (const id of ids) {
    assert.equal(RIVAL_LINES[id], PERSONAS[id], `${id}: its sheet is its lines`);
    const quote = /^export const QUOTE = '((?:[^'\\]|\\.)*)';$/m.exec(persona(id))![1].replace(/\\'/g, "'");
    assert.equal(ALL_RIVALS.find(rival => rival.id === id)!.quote, quote, `${id}: the RIVAL SELECT line`);
  }
  // Naomi (AGENT NITRO) has no sister; since R339 her older self (AGENT NITRO II) is gone, and so are the sheets of
  // the four removed rewritten rivals.
  const naomi = ALL_RIVALS.filter(rival => rival.id.startsWith('agent-nitro'));
  assert.deepEqual(naomi.map(rival => rival.id), ['agent-nitro']);
  assert.doesNotMatch(all('agent-nitro'), /reiko|minha irmã|irmãzinha/);
  for (const gone of ['agent-nitro-ii', 'ryan-martinez', 'gamer-gt123', 'royal-clown']) {
    assert.equal(RIVAL_LINES[gone], undefined, gone);
    assert.ok(!existsSync(resolve(import.meta.dirname, '..', 'src', 'battle', 'lines', 'persona', `${gone}.ts`)), `${gone}: no sheet`);
  }
});

test('R261/R262: each voice reads as its own (a few of its words in its lines)', () => {
  const voice: Record<string, RegExp[]> = {
    'agent-nitro': [/hmpf/, /n-não|não que eu/, /idiota/],
    'agent-wheel': [/\bmm\b|milímetro/, /margem|calcul/],
    'racer-v': [/degrau/, /patrocin/, /equipe/],
    'mike-777': [/lição/, /aluno/],
    'nash-rash': [/filha|mel\b/, /foto/],
    'miss-brah': [/mermão|coé/, /caraca|sinistro|brabo/],
    'paty-swan': [/corta|ação/, /dublê|set\b/],
    'trouble-double': [/kai:/, /jin:/, /lanterninha|café com leite|bebê chorão/],
    'rose-rivalz': [/papai/, /plebe/],
    'angel-revenge': [/npc|lore|cringe/, /caixão|vampir|morceg/],
    'nana-f': [/cobaia/, /experimento|hipótese/],
    // R340
    'monster-mochi': [/bocão/, /senpai/, /onigiri|melonpan/],
    'straight-a': [/colega/, /regulamento|regra/, /boletim|nota/],
    'golden-hour': [/novato/, /óculos/, /brilh/],
    'kid-scratch': [/curativo/, /ralar|ralei|ralad|ralou/, /skate/],
    'bancho-blaze': [/topete/, /honra|orgulho/, /yankee|bancho/],
    'blue-chip': [/estagiário/, /ações|investimento|lucro/, /advogado|doutor/],
    'aloha-tank': [/chefe/, /karaokê/, /camisa/],
    'thunder-lily': [/bando/, /ronco|escapamento/, /riquinho/],
    'riff-raider': [/palco|show/, /solo|riff|\bbis\b/, /plateia/],
    'hush': [/…/, /chuva/, /silêncio/],
    'slow-burn': [/sem pressa|calma/, /refrigerad/, /irmão/],
    'gumshoe': [/garoto/, /suspeit/, /café/],
    'champagne': [/champanhe/, /brinde|brindar/, /rodada/],
    'requiem': [/verso|refrão|canção/, /mortal/, /vela/],
    'redline': [/alunos?/, /fábrica/, /linha vermelha/],
    'hornet': [/ferr(ão|oo|oar|oada)/, /zumbid|zum/, /colmeia|enxame/],
    'lady-knuckles': [/querid[oa]|meu bem/, /cobr|acert/, /família/],
    'tin-star': [/forasteiro/, /multa/, /xerife|condado/],
    'black-ledger': [/anot/, /juros|dívida|saldo/, /senhor kurogane/],
    'gold-fang': [/zé-ninguém/, /o velho|meu pai/, /herd|heran/],
    'ivory-don': [/meu filho|shin/, /no meu tempo|na minha época/, /proposta/],
  };
  for (const [id, words] of Object.entries(voice)) for (const word of words) assert.match(all(id), word, `${id}: ${word}`);
  // The two bullies still talk over each other; the heaviest teasing in the game, but no swearing and nothing
  // aimed at a group (body, disability, race, sexuality, where someone lives).
  assert.ok(RIVAL_LINES['trouble-double'].dominant.some(chat => bubbles(chat).length >= 3));
  assert.doesNotMatch(all('trouble-double'), /porra|caralho|merda|\bput[ao]s?\b|\bfod[aei]|viad|\bbich[ao]|retardad|mongol|aleijad|macac|\bgord[oa]s?\b|favelad/);
  assert.doesNotMatch(all('nash-rash'), /\b(hughes|elicia|gracia|fullmetal|alchemist)\b/);
});
