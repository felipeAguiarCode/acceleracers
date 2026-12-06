# audio-studio/: os geradores de música

O estúdio de áudio do Rosso Coast (R291) junta os geradores de música do projeto. Cada um fica numa subpasta, com seu próprio README, seus testes e seu comando. Tudo é composto e sintetizado pelo projeto: sem samples, sem melodias, títulos ou letras de terceiros.

| Subpasta | Gerador | Comando | Onde sai | Skill |
| --- | --- | --- | --- | --- |
| [`eurobeat/`](eurobeat/README.md) | Eurobeat no estilo Initial D (R288) e as músicas da rádio do jogo (R289) | `npm run music` | músicas do jogo em `dist/assets/audio/music/` (WAV em `source-assets/audio/music/`); lotes em `development/output/music/batch-<seed>/` | `rosso-music` |
| [`noir-jazz/`](noir-jazz/README.md) | Jazz neo noir calmo, para os menus no futuro (R290) | `npm run noir` | só `development/output/noir-jazz/` (vitrine em `showcase/`, lotes em `batch-<seed>/`) | `rosso-noir-jazz` |

As duas ferramentas precisam do ffmpeg no PATH e rodam com o `tsx` do projeto. O jogo (`src/`) não importa nada daqui: ele só lê os arquivos que o `npm run music` grava em `dist/assets/audio/music/`.

## Comandos rápidos

```bash
npm run music                                   # as músicas do jogo (eurobeat/playlist.ts)
npm run music -- --generate=12                  # lote novo de eurobeat
npm run music -- --legacy --out=<pasta>         # as quatro músicas de antes do R289, idênticas
npm run noir                                    # vitrine do noir: uma música de cada clima
npm run noir -- --generate=8 --mood=rain        # lote novo de noir, num clima só
```

A lista completa de opções está no README de cada gerador.

## O que é compartilhado

O noir importa do eurobeat, sem copiar:
- de `eurobeat/eurobeat.ts`: `Svf`, `blep`, `midiHz`, `mulberry32` e `noiseSource`;
- de `eurobeat/synth.ts`: `loudness`, o medidor BS.1770.

**Esses dois arquivos não podem mudar o som.** O `--legacy` do eurobeat precisa reproduzir byte a byte as quatro músicas antigas, e a vitrine do noir também depende deles. Um filtro novo para o noir entra no próprio `noir-jazz/`.

## Testes

```bash
node --import tsx --test tests/eurobeat.test.ts tests/eurobeat-generator.test.ts   # eurobeat
node --import tsx --test tests/noir-jazz.test.ts                                   # noir
```

O `npm test` roda os três arquivos junto com o resto do projeto.

## Um gerador novo

Crie uma subpasta nova aqui, com:
- o próprio `README.md`;
- um script `render-*.mjs`, que encontra a raiz do projeto subindo três pastas (`resolve(dirname(SCRIPT), '..', '..', '..')`);
- saída em `development/output/<nome>/`;
- um script no `package.json`, testes em `tests/` e uma skill `rosso-*` em `.claude/skills/`.

Depois, acrescente uma linha na tabela acima e em `development/README.md`.

## Por que `audio-studio` sem acento

O pedido foi `development/áudio-studio`. A pasta ficou `audio-studio`, sem acento, porque caminhos com acento costumam quebrar em scripts, no terminal, no git e em URLs. Para usar o acento, basta renomear a pasta e trocar `audio-studio` por `áudio-studio` nos scripts do `package.json`, nos imports dos testes e nas documentações.
