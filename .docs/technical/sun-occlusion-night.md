# Leitura de oclusão do sol desligada à noite

> **Área:** CPU do quadro · **Pedido:** R293 · **Código:** `src/render/post.ts` (`probeSun`, `PostFrame.probe`), `src/renderer.ts` (`probe: day > 0.01`); quem usa o resultado é `src/render/sunFlare.ts`

## O problema

- O lens flare de dia (`src/render/sunFlare.ts`) precisa saber quanto do sol está encoberto.
- Na qualidade alta, isso vem de uma sonda em `src/render/post.ts`: um shader lê a profundidade em volta do sol num alvo de 1×1 pixel, e o jogo lê esse pixel de volta (`readRenderTargetPixelsAsync`), a cada três quadros.
- À noite, o brilho da pós (`glare`) segue a **Lua** (`applyAtmosphere` aponta `glareDirection` para a Lua quando `moonDisk > 0.5`). Com a Lua na tela, a sonda continuava rodando, mesmo sem flare nenhum para apagar.
- No Chrome, a leitura de volta espera a GPU terminar o quadro. O comentário de `PostFrame.probe` registra que, a cada três quadros, ela tomava um terço do tempo de CPU à noite. Esse número não está em `docs/verification.md`.
- Todos os circuitos do jogo são à noite.

## A técnica

- Não ler de volta da GPU o que ninguém vai usar.
- Leituras de volta (GPU → CPU) são caras porque forçam a sincronia entre os dois. A regra geral em renderização em tempo real é evitá-las ou adiá-las.

## Como está no jogo

**No renderer** (`src/renderer.ts`, dentro de `render`):

- `day = atmosphereNow.sunDisk × (1 − atmosphereNow.moonDisk)`, zerado também no palco da seleção de carro.
- `sunFlare.update(...)` recebe `day` e, na qualidade alta, `visibility = post.sunVisibility`.
- `post.render({ …, probe: day > 0.01 })`: a sonda só roda com sol de verdade.
- O flare em sobreposição só é desenhado com `day > 0.01`.

**Na pós** (`src/render/post.ts`):

- `probeSun(onScreen)` recebe `frame.probe !== false && inside && glare.uniforms.uOnScreen.value > 0.001`.
- Fora da tela (ou com a sonda desligada), `sunVisibility` vira 0 e nada é lido.
- Ligada, a sonda roda a cada três quadros (`probeFrame++ % 3`) e nunca com uma leitura pendente (`probePending`).
- O shader `SunProbeShader` amostra 7×7 pontos de profundidade num disco em volta do sol.
- Depois de pedir a leitura, o código desliga o `PIXEL_PACK_BUFFER`, que o three.js deixava ligado e quebrava `readPixels` síncronos (as miniaturas dos carros saíam em branco).

**Na qualidade leve** não há pós: o `Lensflare` fica na cena principal e faz o próprio teste de oclusão.

## Números

- "Leitura de oclusão do sol desligada à noite" (R293, `docs/verification.md`), sem medição isolada.
- O comentário do código cita a leitura tomando um terço do tempo de CPU a cada três quadros, à noite.
- No conjunto das técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- Não há teste automático.
- `node development/headless/run.mjs profile --serve` (depois de `npm run build`) mostra as funções com mais tempo de CPU num quadro de corrida, que é à noite em todos os circuitos.- O flare de dia continua: com sol na tela, `post.sunVisibility` volta a variar.

## Limites

- **Só desliga quando não há sol:** de dia, a sonda continua lendo de volta a cada três quadros, com o mesmo custo de antes.
- **O resultado chega atrasado:** a leitura é assíncrona, então `sunVisibility` tem um ou dois quadros de atraso.
