# Sessão longa medida (soak test de memória)

> **Área:** medição · memória · **Pedido:** R294 · **Código:** `development/headless/scenarios/memory.mjs`, `development/headless/scenarios/heap.mjs`, `development/headless/heapSummary.mjs`, `development/headless/processMemory.mjs`

## O problema

Um vazamento pequeno não aparece numa corrida: aparece depois de uma hora de jogo, quando o navegador fica lento ou a aba cai. Medir uma corrida só mostra quanto o jogo usa, não se ele devolve. E a primeira volta engana: a primeira visita a cada circuito e a cada carro cria coisas que ficam de propósito (código compilado pelo V8, programas de shader, caches), e isso parece crescimento.

## A técnica

O **soak test**: o jogo roda por muito tempo, repetindo o mesmo ciclo, e a memória é medida no mesmo ponto de cada ciclo. Se o jogo devolve o que usa, a partir do segundo ciclo os números param de subir. Os jogos de console passam por testes assim antes de sair, porque um console não tem memória virtual para esconder um vazamento.

## Como está no jogo

**`memory`** (`node development/headless/run.mjs memory --serve`):

- **Ciclo:** dá `--laps` voltas (padrão 3) por todos os circuitos, cada circuito com o seu carro. Assim, cada corrida troca de carro e de circuito, e cada circuito se compara com ele mesmo. Em cada corrida, guia `--drive` = 8 s em velocidade, com música, trânsito e efeitos.
- **Leituras**, depois de dois GCs forçados:
  - heap do V8 e ArrayBuffers (`Runtime.getHeapUsage`);
  - geometrias, texturas, modelos detalhados e cache de cel-shading do renderizador;
  - bytes por tipo do medidor da GPU e o censo de vazamentos (`?debug&meter`, veja `gpu-meter-leak-census.md`);
  - áudio decodificado (`__rossoCoast.audio()`);
  - DOM (`Memory.getDOMCounters`);
  - memória privada dos processos do Chrome, separando a página e o processo da GPU (`processMemory.mjs`, via WMI no Windows).
- **Critério:** a primeira volta vem antes da primeira visita aos outros circuitos e carros. Por isso, o que só é criado uma vez cai entre a volta 1 e a 2 e é relatado à parte ("first visit"). A sessão é julgada da volta `--from` (padrão: 2, com 3 voltas ou mais) até a última. O cenário falha se um circuito crescer mais que `--tolerance` = 8 MB (heap + buffers) ou ganhar mais de 8 geometrias e texturas.
- **`--snapshots=true`:** tira um heap snapshot depois de cada corrida e lista o que cresceu, por construtor, de uma volta para a outra.
- **Saída:** `memory.md` e `memory.json`.

**`heap`** (`node development/headless/run.mjs heap --serve`):

- Dá `--rounds` voltas e tira um snapshot depois da volta `--from` e outro depois da última.
- Compara os dois por construtor e **por caminho de retenção**: os arrays e ArrayBuffers somados pelo caminho que os alcança a partir das raízes (busca em largura sobre as arestas fortes, como a "distância" do DevTools; `byRetainer` em `heapSummary.mjs`). Um cache ou histórico que cresce aparece pelo nome de quem o segura.
- **Saída:** `heap.md` e `heap.json`.

## Números

**Sessão de 24 corridas** (`memory --laps=4`, com todas as mudanças do R294; "buffers" aqui são os ArrayBuffers do JS):

| circuito | 1ª visita (volta 1 → 2), heap + buffers | volta 2 → 4, heap + buffers | volta 3 → 4 | geometrias e texturas, volta 2 → 4 |
| --- | --- | --- | --- | --- |
| costa | +16,0 MB | +2,9 MB | +1,4 MB | 0 |
| Tsukimi | +13,0 MB | +1,9 MB | +0,6 MB | 0 |
| Hanafubuki | +11,4 MB | +1,6 MB | +1,3 MB | 0 |
| Shiosai | +8,0 MB | +1,1 MB | +0,5 MB | 0 |
| Miami | +7,5 MB | +0,7 MB | +0,4 MB | 0 |
| highway | +2,5 MB | +1,2 MB | +1,0 MB | 0 |

Uma sessão anterior, antes das cópias de material e das reivindicações de áudio, deu +2,6, +2,1, +1,7, +1,7, +0,9 e +1,9 MB da volta 2 à 4.

- **Primeira visita:** a costa, medida antes de qualquer outro circuito, ganha 16 MB até a volta 2. Os snapshots mostram o que é: código compilado (+2,6 MB na costa), programas de shader (+2.261 `WebGLUniformLocation` na Tsukimi) e os dados dos outros circuitos e carros na primeira visita. O highway, último da volta, quase não ganha nada, porque quando ele é medido pela primeira vez já houve a primeira visita de tudo.
- **Depois da primeira visita:** o crescimento é pequeno (de 0,7 a 2,9 MB nas duas voltas, de 0,4 a 1,4 MB na última), e o cenário `heap` mostra o heap **diminuindo** 2,5 MB da volta 2 para a 4 (54,4 → 52,0 MB). Pelo caminho de retenção, o que mais cresce é o `bindingStates` do three.js (veja os limites).
- **GPU e áudio:** as geometrias, as texturas, a música (17,3 MB) e as gravações de motor (22–24 MB) ficam iguais da volta 2 em diante. Os buffers WebGL ganham de 2 a 4 da volta 2 para a 3 e ficam idênticos da 3 para a 4, nas duas sessões: 10.484, 9.166, 10.543, 9.131, 8.855 e 8.271. O processo da GPU fica entre 1.149 e 1.256 MB da volta 2 à 4 (entre 1.243 e 1.333 MB na sessão anterior). O censo fica em 2 geometrias fixas nas 24 corridas.
- **Antes das correções** (`memory --laps=3`): o processo da GPU subia de 931 para 2.035 MB, e os buffers de 5.009 para 31.541. Foi esta sessão que achou os dois vazamentos do R294 (veja `release-on-unload.md`).

## Como verificar

```bash
npm run build
node development/headless/run.mjs memory --serve --laps=4 --snapshots=true --label=depois
node development/headless/run.mjs heap --serve --rounds=4 --from=2
```

Uma volta são seis corridas; com `--snapshots`, cada medição leva alguns segundos a mais. Rode sem outro cenário headless ao mesmo tempo: os dois usam a mesma porta e o mesmo `dist`.

## Limites

- **Processos do Windows:** a memória privada oscila dezenas de MB com os caches dos alocadores e do driver. Ela é relatada, não julgada.
- **Arrays internos do three.js:** o `WebGLBindingStates` guarda o estado de cada VAO num objeto indexado por `geometry.id` e, dentro dele, por `program.id`. Os dois números só sobem, então os arrays esparsos do V8 crescem mesmo com o número de entradas estável (4.174 → 4.180 geometrias). Medido: cerca de 90 KB por corrida. O custo é limitado: cada array para de crescer quando os ids passam de 1.024 (o V8 o troca por um dicionário), e o array de um circuito vai embora com as geometrias dele. Corrigir exigiria mudar o three.js.
- **Modo de desenvolvimento:** com `--meter`, o jogo roda com o medidor e o censo; `--meter=false` mede o jogo exatamente como quem joga.
