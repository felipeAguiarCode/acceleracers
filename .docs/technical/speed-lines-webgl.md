# Linhas de anime dentro do quadro WebGL

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/render/speedLines.ts`; ligação em `src/main.ts` (`createSpeedLines`, `renderer.setOverlay`) e desenho em `src/renderer.ts` (`render`, `primePrograms`)

## O problema

- As linhas de velocidade de anime eram um canvas 2D de tela cheia, redesenhado a cada quadro por cima do canvas do jogo.
- O navegador tinha de rasterizar esse canvas 2D e compor duas camadas de tela cheia a cada quadro.
- O comentário de `src/render/speedLines.ts` registra o custo: cerca de 4 FPS, entre rasterizar e compor. Esse número não está em `docs/verification.md`.

## A técnica

- Desenhar o mesmo efeito como **triângulos no próprio quadro WebGL**, numa passada de sobreposição depois da imagem pronta.
- Uma única malha com posições e opacidade por vértice: uma chamada de desenho, algumas centenas de triângulos.
- Nada de canvas extra, nada de camada extra para o compositor do navegador.

## Como está no jogo

**`createSpeedLines(container)`:**

- Cena própria com uma `OrthographicCamera` em pixels CSS da janela (y para baixo). A resolução do buffer não importa, então a escala do governador não muda o desenho.
- Uma `BufferGeometry` com `position` e `alpha` (`DynamicDrawUsage`), capacidade para `max(slots.high, slots.low)` riscos × 6 vértices.
- `ShaderMaterial` branco com a opacidade do vértice: `transparent`, `depthTest: false`, `depthWrite: false`, `toneMapped: false`.
- Cada risco são dois triângulos: um halo fraco e a agulha nítida (`VERTICES_PER_STREAK` = 6).

**`render(dt, input)`**, chamado em `src/main.ts` antes de `renderer.render`:

1. Atualiza a intensidade pela velocidade (`SPEED_LINES.startKmh` = 90 a `fullKmh` = 300), com reforço no drift, em duas rodas e no vácuo.
2. Nasce riscos (`spawnRate` alta 420 / leve 190 por segundo no máximo, `slots` alta 240 / leve 110).
3. Escreve os triângulos dos riscos vivos e ajusta `setDrawRange(0, vertexCount)`.
4. Só o trecho escrito sobe para a GPU (`addUpdateRange`).

**No renderer** (`src/renderer.ts`):

- `setOverlay(speedLines.overlay)` registra a sobreposição.
- No fim do quadro, depois do pós-processamento, se `overlay.visible` (há vértices) e fora da garagem, desenha `overlay.scene` com `overlay.camera` direto no canvas, com `autoClear = false`.
- Sem riscos, não há chamada nenhuma.
- `primePrograms` desenha a sobreposição uma vez sob a tela de carregamento, para o programa dela existir antes da largada.

## Números

- Linhas de anime "desenhadas no quadro WebGL, não num canvas por cima" (R293, `docs/verification.md`), sem medição isolada.
- O comentário do código cita cerca de 4 FPS para o canvas antigo.
- No conjunto das técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- `tests/speedLines.test.ts`: a distribuição das linhas (densas nos lados e no céu, raras sobre a estrada, meio e carro livres). Testa o desenho, não o caminho WebGL.
- `tests/slipstream-fx.test.ts`, teste do R292: as linhas ficam brancas e não sobrou a cor por `rgba` do canvas antigo.
- `node development/headless/run.mjs smoke --serve` (depois de `npm run build`): capturas a mais de 90 km/h mostram as linhas.

## Limites

- **Fora do pós-processamento:** não pegam bloom, desfoque de velocidade nem tone mapping (`toneMapped: false`), como o canvas antigo também não pegava.
- **Ainda são pixels transparentes por cima da imagem:** a mistura custa fill rate. O ganho veio de tirar o canvas 2D e a camada extra, não de desenhar menos.
