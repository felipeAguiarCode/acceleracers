# Cenário em trechos, com distância de desenho e grupo de detalhe

> **Área:** GPU · CPU do quadro · **Pedido:** anterior às specs (o alcance pelo governador veio no R293) · **Código:** `src/world.ts` (`createWorld`, `update`, `loadScenery`), `src/world/common.ts` (`addInstances`, `Chunk`)

## O problema

- Os circuitos têm de 8 km (Tsukimi Touge) a 17,5 km (Costa Rossa). Desenhar o cenário inteiro a cada quadro seria um custo enorme por nada: quase tudo está atrás do carro ou longe demais.
- O limite deste jogo é o número de chamadas WebGL, não os pixels (R293). Postes, refletores, guard rails, pedras e árvores se repetem milhares de vezes. Uma chamada por objeto não cabe.
- Cada circuito tem os seus modelos de cenário. Carregar os de todos seria download e memória sem uso.

## A técnica

- **Trechos fixos ao longo da pista**, mostrados só perto do carro: a distância de desenho dos jogos de corrida, medida pela distância percorrida na pista.
- **Duas distâncias:** uma para o trecho (estrada, guard rails, postes) e uma mais curta para os objetos pequenos, que de longe ocupam poucos pixels.
- **Instâncias:** cada tipo de objeto vira uma `InstancedMesh` por trecho, uma chamada para todas as cópias.
- **Carregar por circuito:** só os modelos do tema em uso.

## Como está no jogo

**Trechos** (`createWorld`, `src/world.ts`):

- `CHUNK_LENGTH` = 300 m. Os trechos vão de −300 m até `TOTAL_LENGTH + 600`, todos montados na criação do circuito.
- Cada `Chunk` tem `group` e, dentro dele, `detail` ("Small props, hidden sooner than the chunk itself").
  - Em `group`: estrada, acostamento, linhas de borda, a mobília da estrada (`addRoadFurniture`: guard rails, postes de luz, refletores, zebras, faixas, setas de curva), os túneis, os portais e as peças grandes do tema.
  - Em `detail`: os modelos GLB de `loadScenery` e as peças pequenas que o tema põe lá (muros e marcos da costa, corrimãos e placas da Shiosai, pétalas no chão da Hanafubuki).
- Antes do primeiro `update`, aparecem só os trechos entre −150 m e 1.500 m.

**`update(distance, elapsed)`**, a cada quadro (`world.update(distance, time)` em `src/renderer.ts`):

```ts
const ahead = (quality === 'high' ? 1350 : 900) * reach;
const detail = (quality === 'high' ? 950 : 520) * reach;
chunk.group.visible = chunk.end > distance - 190 && chunk.start < distance + ahead;
chunk.detail.visible = chunk.end > distance - 100 && chunk.start < distance + detail;
```

- `setReach(value)` limita `reach` entre 0,5 e 1. Vem do governador de quadros: `setLoad` passa `load.reach` de `LOAD_STEPS` (1, 1, 1, 1, 0,85, 0,8, 0,72, 0,62; veja `src/render/frameGovernor.ts`).
- Pelo código, na qualidade alta o trecho vai até 1.350 m à frente e o detalhe até 950 m. No passo 7 do governador, 837 m e 589 m. Na qualidade leve, 900 m e 520 m, e no passo 7, 558 m e 322 m.

**Instâncias** (`addInstances`, `src/world/common.ts`):

- `addInstances(group, geometry, material, transforms, castShadow = false)` não cria nada se a lista está vazia.
- Cria uma `InstancedMesh(geometryForInstances(geometry), material, transforms.length)`, grava as matrizes uma vez, liga `receiveShadow` e calcula a esfera de limites. Assim cada malha de cada trecho também é cortada pelo frustum.
- `geometryForInstances` (R293) dá a cada malha uma vista da geometria compartilhada, com VAO próprio (`src/render/instanceGeometry.ts`).

**Modelos do circuito** (`loadScenery`):

- Baixa só `theme.models`, de `./assets/environment/<arquivo>.glb`.
- Cada malha do modelo é clonada e "assada" uma vez (transformação e normalização na geometria).
- Por trecho, as posições que ficam (fora dos túneis e sem pisar na estrada) são agrupadas pela variante de janela acesa. Cada grupo vira uma `InstancedMesh` em `chunk.detail`.
- Só árvores e prédios projetam sombra.

**Troca de circuito:** `world.dispose()` descarta tudo o que o circuito desenhou (veja `release-on-unload.md`).

## Números

- **Modelos por circuito** (`theme.models`, tamanhos de `dist/assets/environment/`):

  | Circuito | GLBs | Bytes |
  | --- | ---: | ---: |
  | Costa Rossa | 18 | 924.572 |
  | Tsukimi Touge | 21 | 1.657.444 |
  | Hanafubuki Touge | 12 | 695.096 |
  | Shiosai Skyway | 8 | 443.676 |
  | Midnight Miami | 7 | 1.155.912 |
  | Neon Highway | 0 | 0 |

  Os 57 arquivos da pasta somam 6.329.468 bytes; cada circuito baixa só a sua parte.
- **R244** (`docs/verification.md`): no pior trecho de 300 m da floresta da Tsukimi há 41 bétulas, de 1.704 triângulos cada, cerca de 70 mil instanciados. Ficam no grupo de detalhe, que se esconde antes do trecho. As peças geradas por código somam no máximo 7.200 triângulos por trecho.
- O ganho isolado da distância de desenho não foi medido.

## Como verificar

- `tests/touge.test.ts`, `tests/sakura.test.ts` e `tests/shiosai.test.ts` montam trechos no Node (`{ group, detail, start, end: start + 300, placements }` e `theme.chunk(chunk, materials)`) e conferem o que cada trecho recebe.
- `tests/memory.test.ts` (R294): o descarte alcança cada `InstancedMesh`.
- Com `?debug`, `__rossoDebug.teleport(distância, km/h)` leva o carro a qualquer ponto, e `__rossoDebug.load(passo)` força um passo do governador. `getState().renderer` traz `calls` e `triangles`.
- `node development/headless/run.mjs tour --serve --circuit=miami --at=1500,7900` fotografa pontos de um circuito.

## Limites

- **Distância ao longo da pista, não em linha reta.** Num trecho sinuoso, uma parte da estrada visível do outro lado do vale, mas a mais de `ahead` metros pela pista, não é desenhada. O fundo distante de cada tema é separado (`theme.background`).
- **Trecho inteiro de uma vez:** na borda, os 300 m aparecem juntos.
- **Memória:** todos os trechos do circuito existem desde a criação. A técnica corta o desenho, não a memória.
- **Volta a um circuito:** um `GLTFLoader` novo baixa os modelos de novo. O cache HTTP do navegador pode evitar a rede, mas a montagem se repete.
