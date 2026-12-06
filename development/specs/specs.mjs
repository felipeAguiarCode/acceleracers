#!/usr/bin/env node
// Specs of the project: every user request, its status, acceptance criteria and how it was done.
// The database is development/specs/requests.json; specs/ (an index plus one file per theme) is generated from it.
//
//   node development/specs/specs.mjs build                       regenerate specs/
//   node development/specs/specs.mjs pending                     list the open requests (pendente / parcial)
//   node development/specs/specs.mjs show <id>                   print one request
//   node development/specs/specs.mjs add <request.json>          record a request (status pendente), then build
//   node development/specs/specs.mjs done <id> <note.md>         mark it feito with the note in the file, then build
//   node development/specs/specs.mjs set <id> <status> [note.md] any status (parcial, substituido, adiado, regra…)
//
// request.json: { "text": "the user's words, verbatim", "theme": "10-pistas-e-fases", "criteria": ["…"], "ts": "optional ISO time" }
// Notes and texts go through files on purpose: Portuguese text with quotes and accents survives any shell.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');
const DB = join(here, 'requests.json');
const OUT = join(root, 'specs');
const OPEN = new Set(['pendente', 'parcial']);
const ORDER = ['feito', 'parcial', 'pendente', 'substituido', 'adiado', 'regra'];

const load = () => JSON.parse(readFileSync(DB, 'utf8'));
const save = data => writeFileSync(DB, `${JSON.stringify(data, null, 1)}\n`, 'utf8');
const rid = id => `R${String(id).padStart(3, '0')}`;
/** Python's str.splitlines() for the texts we keep: no trailing empty line. */
const lines = text => { const rows = text.split(/\r\n|\r|\n/); if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop(); return rows; };
const fail = message => { console.error(message); process.exit(1); };

export function render(data) {
  const label = data.statuses;
  const byTheme = new Map(data.themes.map(theme => [theme.id, []]));
  const counts = {};
  for (const request of data.requests) {
    if (!byTheme.has(request.theme)) fail(`${rid(request.id)}: unknown theme ${request.theme}`);
    if (!label[request.status]) fail(`${rid(request.id)}: unknown status ${request.status}`);
    byTheme.get(request.theme).push(request);
    counts[request.status] = (counts[request.status] ?? 0) + 1;
  }
  const files = {};
  for (const theme of data.themes) {
    const out = [`# Spec ${theme.id.slice(0, 2)} · ${theme.title}`, '',
      'Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).', ''];
    for (const request of byTheme.get(theme.id)) {
      out.push(`## ${rid(request.id)} · ${request.ts.slice(0, 16).replace('T', ' ')} · ${label[request.status]}`, '');
      for (const row of lines(request.text)) out.push(row.trim() ? `> ${row}` : '>');
      out.push('');
      if (request.criteria) {
        out.push('**Critérios de aceite:**');
        for (const item of request.criteria) out.push(OPEN.has(request.status) && !item.endsWith('— feito.') ? `- [ ] ${item}` : `- [x] ${item}`);
        out.push('');
      }
      if (request.note) out.push(`**Como ficou:** ${request.note}`, '');
    }
    files[`${theme.id}.md`] = out.join('\n');
  }
  const index = [`# ${data.title}`, '',
    'Todo pedido do usuário vira uma entrada numa spec, com o texto original, a data, o status e os critérios de aceite.',
    'Processo: (1) a cada pedido novo, registrar aqui antes de implementar; (2) de tempos em tempos e sempre antes de encerrar um trabalho, '
    + 'revisar esta tabela e implementar tudo o que estiver ⏳ Pendente ou 🟡 Parcial; (3) ao concluir, marcar ✅ e anotar como ficou.',
    'Pedidos enviados enquanto um trabalho estava em andamento também entram (eles ficam na fila da sessão).', '',
    '| Status | Quantidade |', '| --- | ---: |'];
  for (const status of ORDER) index.push(`| ${label[status]} | ${counts[status] ?? 0} |`);
  index.push('', '## Specs por tema', '', '| Spec | Pedidos | Abertos |', '| --- | ---: | ---: |');
  for (const theme of data.themes) {
    const items = byTheme.get(theme.id);
    const open = items.filter(request => OPEN.has(request.status)).map(request => rid(request.id));
    index.push(`| [${theme.title}](${theme.id}.md) | ${items.length} | ${open.length ? open.join(', ') : '—'} |`);
  }
  index.push('', '## Em aberto', '');
  for (const request of data.requests.filter(item => OPEN.has(item.status))) {
    const first = Array.from(lines(request.text)[0]).slice(0, 120).join('');
    index.push(`- **${rid(request.id)}** (${label[request.status]}, [${request.theme}](${request.theme}.md)): ${first}`);
  }
  index.push('');
  files['README.md'] = index.join('\n');
  return { files, counts };
}

function build(data) {
  const { files, counts } = render(data);
  mkdirSync(OUT, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT, name), text, 'utf8');
  console.log('specs written', JSON.stringify(counts));
}

const find = (data, id) => data.requests.find(request => request.id === Number(String(id).replace(/^R/i, ''))) ?? fail(`no request ${id}`);
const readText = file => readFileSync(resolve(file), 'utf8').trim();

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [command = 'build', ...args] = process.argv.slice(2);
  const data = load();
  if (command === 'build') build(data);
  else if (command === 'pending') {
    const open = data.requests.filter(request => OPEN.has(request.status));
    if (!open.length) console.log('nenhuma pendência');
    for (const request of open) console.log(`${rid(request.id)} ${request.status} [${request.theme}] ${lines(request.text)[0].slice(0, 140)}`);
  } else if (command === 'show') {
    console.log(JSON.stringify(find(data, args[0]), null, 2));
  } else if (command === 'add') {
    if (!args[0]) fail('usage: add <request.json>');
    const input = JSON.parse(readFileSync(resolve(args[0]), 'utf8'));
    if (!input.text || !input.theme) fail('request.json needs "text" and "theme"');
    if (!data.themes.some(theme => theme.id === input.theme)) fail(`unknown theme ${input.theme}; themes: ${data.themes.map(theme => theme.id).join(', ')}`);
    const existing = data.requests.find(request => request.text === input.text);
    if (existing) { console.log(`already recorded as ${rid(existing.id)}`); process.exit(0); }
    const id = Math.max(0, ...data.requests.map(request => request.id)) + 1;
    const entry = { id, ts: input.ts ?? new Date().toISOString(), theme: input.theme, status: 'pendente', text: input.text };
    if (input.criteria?.length) entry.criteria = input.criteria;
    entry.note = '';
    data.requests.push(entry);
    save(data);
    console.log(`recorded ${rid(id)}`);
    build(data);
  } else if (command === 'done' || command === 'set') {
    const [id, ...rest] = args;
    const status = command === 'done' ? 'feito' : rest.shift();
    const noteFile = rest[0];
    if (!id || !status) fail(`usage: ${command === 'done' ? 'done <id> <note.md>' : 'set <id> <status> [note.md]'}`);
    if (!data.statuses[status]) fail(`unknown status ${status}; statuses: ${Object.keys(data.statuses).join(', ')}`);
    const request = find(data, id);
    request.status = status;
    if (noteFile) request.note = readText(noteFile);
    else if (status === 'feito' && !request.note) fail('a done request needs a note: how it was done, what was checked');
    save(data);
    console.log(`${rid(request.id)} → ${status}`);
    build(data);
  } else fail(`unknown command ${command}`);
}
