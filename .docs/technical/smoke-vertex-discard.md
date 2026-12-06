# Fumaça invisível descartada no vertex shader

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/render/effects.ts` (`SMOKE_VERTEX`; a mesma linha em `BILLBOARD_VERTEX`, das chamas)

## O problema

- A fumaça do drift é um pool de baforadas instanciadas: `MAX.smoke` = 1500 na alta e 520 na leve. O desenho sempre usa o pool inteiro (`instanceCount = max`).
- Uma baforada que não aparece ainda chegava ao fragment shader:
  - **perto da câmera**, a baforada some pelo `vFade`, mas o quadro dela pode cobrir a tela inteira. O fragment shader amostrava o atlas em cada pixel e jogava todos fora (`if (alpha < 0.01) discard`);
  - **no fim da vida**, a opacidade cai a quase zero com o mesmo resultado.
- Num drift longo, com a fumaça grossa em volta da câmera, isso é muito fill rate gasto em pixels descartados.

## A técnica

- Decidir a visibilidade **por vértice, antes da rasterização**. Se a baforada não pode aparecer, os quatro vértices vão para fora do volume de recorte, e a GPU descarta o quadro inteiro sem gerar nenhum pixel.
- O truque: `gl_Position = vec4(0.0, 0.0, 2.0, 1.0)`. Com `z / w = 2`, fora do intervalo −1..1, o triângulo é recortado.
- Funciona porque as baforadas são billboards de frente para a câmera: os quatro cantos têm a mesma profundidade e a mesma opacidade, então todos tomam a mesma decisão.

## Como está no jogo

**`SMOKE_VERTEX`:**

- `vFade = smoothstep(1.4, 6.0, -mv.z)`: a baforada some a menos de 1,4 m da câmera e aparece inteira a partir de 6 m.
- `vAlpha = iData.y`: a opacidade da baforada neste quadro.
- `if (vAlpha * vFade < 0.004) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`

**`BILLBOARD_VERTEX`** (chamas) tem a mesma regra, com `vFade = smoothstep(1.2, 5.5, -mv.z)`.

**Por que o visual não muda:** no `SMOKE_FRAGMENT`, a opacidade final é `vAlpha × vFade × (fatores ≤ 1)` e o pixel é descartado abaixo de 0,01. Se `vAlpha × vFade` já está abaixo de 0,004, todo pixel daquela baforada seria descartado de qualquer jeito.

**Baforadas mortas:** `writeBillboards` grava tamanho 0 e opacidade 0 nas vagas sem baforada viva. O quadro já não tem área, e o vertex shader o recorta também.

**Relacionado** (também R293): nos passos leves do governador, `setDensity` emite menos baforadas (até 60% no passo 7), cada uma mais opaca por `(1 / densidade) ** 0.75`, para o corredor de fumaça parecer o mesmo com menos camadas para misturar. Veja `frame-governor.md`.

## Números

- "Fumaça invisível descartada no vertex shader" (R293, `docs/verification.md`), sem medição isolada.
- No conjunto das técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador. A cena `drift` foi de 23,6 / 12 para 28,5 / 20 (FPS médio / 1% low), no passo 0 sem governador.

## Como verificar

- `npm run bench -- --scenes=drift` (depois de `npm run build`): o drift longo com fumaça, faíscas e fogo. Para o custo bruto, `--governor=off --step=0`.
- `window.__rossoCoast.getState().renderer.effects` traz `smoke`, `sparks`, `flames`, `build` e `heat`.
- `tests/drift-effects.test.ts` cobre a fumaça progressiva do drift (comportamento, não o shader).
- O smoke do R293 mostra a fumaça normal.

## Limites

- **Só ajuda o que é invisível:** baforadas visíveis custam o mesmo de antes. Para elas, o alívio vem da densidade do governador.
- **Limiar fixo:** 0,004 no vertex shader contra 0,01 no fragment shader. Uma baforada entre os dois ainda chega ao fragment shader e é descartada lá.
- **O pool é desenhado inteiro:** as vagas vazias ainda passam pelo vertex shader (4 vértices cada), mesmo sem pixels.
