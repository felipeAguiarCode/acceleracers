# Taxa de alocação por quadro

> **Área:** medição · memória · CPU do quadro · **Pedido:** R294 · **Código:** `development/headless/scenarios/alloc.mjs`

## O problema

O JavaScript não libera memória na hora: o que o jogo aloca a cada quadro vira lixo, e o coletor do V8 o recolhe depois. Se o lixo for muito, a coleta rouba tempo e pode causar um engasgo no meio da corrida. Antes do R294 não se sabia quanto lixo uma corrida produzia, nem quem produzia.

## A técnica

Nos consoles da época do Burnout 3 e do Need for Speed, a regra era não alocar memória durante a corrida: tudo saía de pools criados no carregamento, para que nenhuma pausa de memória custasse um quadro. O equivalente no navegador é medir o lixo por quadro e atacar só o que pesa.

O cenário `alloc` usa o perfilador de alocação por amostragem do V8 (`HeapProfiler.startSampling`, uma amostra a cada 4 KB). Ele conta também os objetos já recolhidos pelas coletas menores e maiores. Assim, a medição pega o lixo, não só o que sobrevive.

## Como está no jogo

O cenário é uma ferramenta de medição; o jogo não muda.

- **Cenas:** `--scene=cruise` (cruzeiro no trânsito a `--kmh=220`), `drift` (drift contínuo, com fumaça e faíscas) e `duel` (OUTRUN contra AGENT NITRO).
- **Medição:** começa 3 s depois de a corrida estar andando e dura `--seconds=10`.
- **Relatório:** MB/s alocados, KB por quadro e as `--top=20` funções que mais alocam, pelos bytes próprios, com a posição no código.
- **Nomes legíveis:** compile com `node scripts/build.mjs --profile` antes de medir, e depois compile normal de novo. No build normal os nomes saem minificados, mas a posição (linha:coluna) permite comparar duas medições do mesmo build.
- **Saída:** `alloc.json` na pasta de saída.

## Números

Cruzeiro na costa, no build normal, com o Chrome headless sem som (1280×720, cerca de 36 FPS):

| | antes do R294 | depois do R294 |
| --- | --- | --- |
| taxa de alocação | 18,06 MB/s | 17,17 MB/s |
| por quadro | 508,8 KB | 482,9 KB |
| `getParameters` + `getProgramCacheKeyParameters` + `join` (trocas de programa do three.js) | 2,80 MB/s | 2,25 MB/s |
| `setValueV3f` (envio de vec3 ao WebGL) | 3,36 MB/s | 3,28 MB/s |

Drift na costa, depois do R294: 19,62 MB/s, 451,2 KB por quadro. Não há medição de drift antes do R294.

**Quem aloca** (build `--profile`, cruzeiro na costa, antes do R294: 17,97 MB/s):

| função | onde | parte do lixo |
| --- | --- | --- |
| `setValueV3f` | three.js, envio de uniform vec3 | 18,7% |
| `update` | `src/render/effects.ts` | 8,1% |
| `join` (nativa) | chaves de programa do three.js | 5,6% |
| `getParameters` | three.js, reavaliação de programa | 5,5% |
| `getProgramCacheKeyParameters` | three.js, reavaliação de programa | 4,7% |
| `drawTraffic` | `src/renderer.ts` | 4,7% |
| `setValueM4` | three.js, envio de uniform mat4 | 4,4% |
| `setValue` | three.js | 3,2% |
| `__wbg_call_…` | ponte do Rapier (WebAssembly) | 2,9% |
| `setProgram` | three.js | 1,9% |

- **Envio de uniforms e reavaliação de programas do three.js:** juntos dão 44% do lixo. As trocas de programa vinham de materiais desenhados por malhas comuns e instanciadas. O R294 deu uma cópia própria às malhas comuns (`material-per-mesh-kind.md`), e o lixo das chaves de programa caiu 20% na costa.
- **`setValueV3f`:** não mudou. O lixo dela não vem das trocas de programa. Ela é código do three.js e chama o WebGL do navegador; o que aloca lá dentro não foi investigado.
- **Código do jogo:** os maiores alocadores do próprio jogo são os efeitos (8,1%), o trânsito (4,7%) e a amostragem da pista (`getRoadSample`, `getCourseHeading`, `sampleInto`, de 1,4% a 1,7% cada).

**Custo da coleta:** no perfil de CPU do highway (build `--profile`, antes do R294), o coletor ficou com 0,1% do tempo de CPU, contra 48,3% de tempo ocioso.

## A decisão: sem "zero lixo" no quadro

Reescrever o laço da corrida para não alocar nada, como nos consoles, foi avaliado e não foi feito:

- **O coletor custa 0,1% da CPU.** Mesmo zerando todo o lixo, o ganho máximo seria esse 0,1%.
- **Benchmark:** o de 30 FPS passa em todas as cenas (`fps-benchmark.md`).
- **O maior alocador é do three.js:** zerar o lixo exigiria mudar a biblioteca.

O que foi feito é o que a medição apontou: cortar as trocas de programa, que também custam tempo de CPU (`getProgram` levava 12 ms por segundo de jogo no highway). O cenário fica no projeto para medir de novo se o lixo crescer.

## Como verificar

```bash
node development/headless/run.mjs alloc --serve --scene=cruise --out=development/output/alloc-cruise
node development/headless/run.mjs alloc --serve --scene=drift  --out=development/output/alloc-drift
node development/headless/run.mjs profile --serve --circuit=highway --at=4000   # tempo de CPU por função, com a parte do coletor
```

Para comparar duas medições, use o mesmo build, a mesma cena e a mesma resolução.

## Limites

- **Amostragem:** uma amostra a cada 4 KB. As funções que alocam pouco podem oscilar de uma rodada para outra, mas as do topo ficam estáveis: `setValueV3f`, que o R294 não mexeu, deu 3,36 MB/s antes e 3,28 MB/s depois.
- **Headless:** o Chrome headless roda a 30–60 FPS, e o lixo por quadro depende da taxa de quadros. Compare MB/s com MB/s, na mesma resolução.
- **Só JavaScript:** não mede a memória do WebAssembly do Rapier, nem a da GPU. Para elas, veja `long-session-soak.md` e `gpu-meter-leak-census.md`.
