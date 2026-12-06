---
name: rosso-noir-jazz
description: Gerar, ajustar ou renderizar as músicas calmas de jazz neo noir do Rosso Coast (development/audio-studio/noir-jazz), pensadas para os menus no futuro. Use para pedidos de jazz, noir, neo noir, música de menu calma, música lenta, sax, trompete, vibrafone, chuva ao fundo, novos climas ou para levar essas músicas aos menus.
---

# Jazz neo noir

Segundo gerador de músicas do projeto (R290), **separado do eurobeat** (`development/audio-studio/eurobeat`, skill `rosso-music`). Ele faz jazz lento de madrugada, com cidade chuvosa ao fundo, todo composto e sintetizado pelo projeto: sem samples, sem melodias, títulos ou letras de terceiros.

- **Nada entra no jogo por enquanto.** Tudo sai em `development/output/noir-jazz/` (ignorada pelo git). O usuário disse: "vamos usar em outros menus no futuro".
- **Documentação completa:** `development/audio-studio/noir-jazz/README.md`. Leia antes de mexer, e atualize junto com o código.

## Comandos

```bash
npm run noir                                  # vitrine: uma de cada clima, sempre as mesmas (development/output/noir-jazz/showcase/)
npm run noir -- --generate=8 --seed=2900      # lote (sem --seed, a seed vem do relógio e é impressa)
npm run noir -- --seeds=a,b                   # músicas específicas
npm run noir -- --generate=6 --mood=rain      # um clima (--list-moods); --form=short = 36 compassos
npm run noir -- --generate=40 --dry           # só o catálogo
```

Cada música leva de 25 a 60 s e ocupa cerca de 300 MB durante a renderização. Por isso o padrão é renderizar no máximo 4 ao mesmo tempo (`--jobs`).

## Climas

| Clima | BPM | Caráter |
| --- | --- | --- |
| `smoke` | 50–62 | doom jazz: tenor sobre Rhodes, baixo longo (pizzicato ou arco), giros de vassourinha |
| `rain` | 62–76 | balada com swing: trompete com surdina, piano rolado, baixo em dois (walking no solo), cordas |
| `neon` | 68–86 | sintético: pad anos 80, sax ou sintetizador, baixo sintético, bateria eletrônica em meio tempo |
| `velvet` | 78–92 | lounge: vibrafone, piano, walking bass, ride em swing, estalos de dedo |

**Forma:**
- `full` (64 compassos): intro 4, AABA, solo 16, tema e tag 4;
- `short` (36 compassos): intro e AABA.

O loop volta ao primeiro A (compasso 4). Alvo de **−16 LUFS** no WAV (−16,3 no MP3), com teto de −1,5 dBFS.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `development/audio-studio/noir-jazz/moods.ts` | Os climas |
| `development/audio-studio/noir-jazz/harmony.ts` | Acordes, escalas, progressões e voicings |
| `development/audio-studio/noir-jazz/titles.ts` | Títulos, `KNOWN_TITLES` e `AVOID` |
| `development/audio-studio/noir-jazz/compose.ts` | Plano, tema, solo, respostas, comping, baixo, bateria e cidade; `SHOWCASE` |
| `development/audio-studio/noir-jazz/instruments.ts` | Os instrumentos |
| `development/audio-studio/noir-jazz/synth.ts` | Mix (`MIX`, `LEVEL`, `BEDS`), sons contínuos da cidade, eco de fita, sala e master |
| `development/audio-studio/noir-jazz/render-noir.mjs` | Linha de comando |
| `tests/noir-jazz.test.ts` | 12 testes, incluindo uma renderização a 8 kHz |

Os filtros, osciladores e o medidor de loudness vêm de `development/audio-studio/eurobeat/`, só importados. Não mexa em `development/audio-studio/eurobeat/eurobeat.ts` nem `synth.ts` por causa deste gerador: o `--legacy` do eurobeat precisa continuar reproduzindo as músicas antigas byte a byte.

## Ao gerar ou mudar

1. Gere em `--out` ou num lote e confira:
   - o catálogo;
   - o loudness: `ffmpeg -i x.wav -af ebur128=peak=true -f null -`;
   - o espectrograma.
   O usuário está no PC: as prévias são arquivos. Nunca toque som.
2. **Mudou níveis?** Meça cada grupo sozinho (`renderTuneSync(tune, 22050, { master: false, parts: [...] })`, com `'beds'` para os sons contínuos) e compare com a tabela "Mixagem e master" do README.
3. **Título novo parecido com um famoso?** Acrescente-o em `KNOWN_TITLES`. No R290, a vitrine sorteou AFTER THE RAIN, um standard famoso, que entrou na lista; o título da vitrine mudou e a música ficou igual.
4. Rode `node --import tsx --test tests/noir-jazz.test.ts` e depois `npm test`.

## Levar aos menus, quando o usuário mandar

Siga o README, seção "Levar para o jogo, no futuro":

1. Escolha as músicas e fixe a seed e o título de cada uma.
2. Renderize em `dist/assets/audio/<pasta>/`, com um manifesto que traga o `loopStart`.
3. Toque com loop, tomando como base a rádio de `src/audio/music.ts`.
4. Atualize os créditos: `dist/assets/CREDITS.txt`, `docs/credits.md` e `showCredits` em `src/main.ts`.
5. Confira o volume no jogo: as músicas estão 5 LU abaixo do eurobeat.

## Lições (R290)

- **Instrumentos com volumes muito diferentes:** no mesmo `MIX`, o tenor ficava cerca de 8 dB acima do trompete com surdina e o piano 5 dB abaixo do Rhodes. `LEVEL` iguala o solista e o teclado. Valores medidos, em LUFS de cada grupo sozinho antes do master:

  | Grupo | LUFS |
  | --- | --- |
  | melodia | cerca de −17 |
  | teclado | cerca de −24 |
  | baixo | cerca de −21 |
  | toques de bateria | cerca de −33 |
  | ride | cerca de −30 |
  | cidade | −32 a −38 |

  Na primeira mistura, o shaker estava a −50 e o ride do lounge a −41: sumiam.
- **Ruído filtrado como modulação:** ruído branco passado num passa-baixas de poucos Hz fica minúsculo, cerca de 0,02 de amplitude, e a amplitude depende da taxa de amostragem. Multiplique por `√(sampleRate / fc)` para voltar a cerca de ±1. Foi assim no tremular das cerdas da vassourinha e no ronco do trovão.
- **Nota longa sobre a troca de acorde:** a cadência segurava um Sol sobre D7alt (choque de segunda menor com o Fá♯). Agora a nota fica num tom comum aos acordes atravessados, ou para na troca.
- **Tema reconhecível:** uma variação de registro no terceiro A mudava as notas do tema. Todo A agora toca as mesmas notas, e o teste confere.
- **Loop sem emenda com efeitos de modulação:** wow, tremolo e eco usam frequências com um número inteiro de ciclos no loop. O wow lê o fim do loop quando o atraso passa para antes do ponto de loop. Os sons contínuos da cidade fazem os seus dois últimos segundos se misturarem aos dois primeiros do loop. Na vitrine, o salto na emenda ficou do tamanho dos passos normais da música.
- **Critério de nível no fim do loop:** comparar só 0,5 s era curto demais, porque a cadência pode parar na troca de acorde. O teste compara os últimos 2 s com o nível do loop inteiro.

## Lição (R291)

- **A pasta mudou:** o gerador está em `development/audio-studio/noir-jazz/`, ao lado do eurobeat (`development/audio-studio/eurobeat/`), com o índice em `development/audio-studio/README.md`. Os imports do eurobeat são `../eurobeat/eurobeat.ts` e `../eurobeat/synth.ts`, e `render-noir.mjs` encontra a raiz subindo três pastas. A saída continua em `development/output/noir-jazz/`. Na mudança, a vitrine saiu byte a byte igual à de antes; no catálogo, só mudou o tempo de render (`seconds`). Scripts de medida que importam `compose.ts` por caminho absoluto precisam do caminho novo.
