# Medidor de desempenho que não pesa no quadro

> **Área:** medição (CPU do quadro) · **Pedido:** R344 · **Código:** `src/ui/perfOverlay.ts` (`createPerfOverlay`, `frameStats`, `perfLines`), `src/main.ts` (`frame`, `perfOverlay`, `perfSetting`), `src/renderer.ts` (`perfReadings`), `src/styles/hud.css` (`.perf-overlay`)

## O problema

- **O pedido:** OPTIONS › DEVELOPER liga um medidor de FPS e de desempenho como os overlays dos jogos de PC: só o FPS; o FPS com o tempo de quadro e o 1% low; ou o completo, com gráfico do tempo de quadro, CPU, GPU, memória, resolução e qualidade.
- **O risco:** um medidor que mede o quadro não pode custar quadros, senão ele mostra o próprio peso.
  - Montar texto, ler o renderer e desenhar um gráfico a cada quadro custaria tempo de JS e layout em todos os quadros.
  - O `getStats()` do renderer, usado pelos cenários headless, monta um objeto grande: efeitos, trânsito, pétalas filtradas e assim por diante.

## A técnica

- **Por quadro, só dois números num anel.** `frame(timestamp, jsMs)` grava o intervalo desde o quadro anterior e o tempo de JS do quadro em dois `Float32Array` de 240 posições (cerca de 4 s a 60 FPS).
  - Intervalos acima de 1 s (aba escondida, depurador) não entram.
  - Com o medidor desligado, é só isso.
- **O JS do quadro é medido por fora.** `frame` em `src/main.ts` agenda o próximo quadro primeiro, como antes, e chama `animate` dentro de `performance.now()`. Mede o quadro inteiro do jogo sem tocar no código dele.
- **Texto e gráfico 4 vezes por segundo** (`PERF_REFRESH_MS = 250`):
  - **Estatísticas** (`frameStats`): FPS e tempo médio no último segundo, o 1% low (a média dos 1% de quadros mais lentos do anel, como taxa), o maior quadro e o JS médio e máximo.
  - **Leituras leves** (`renderer.perfReadings()`): draw calls, triângulos, programas, geometrias e texturas de `renderer.info`, mais o tamanho do drawing buffer. Nada do `getStats()`. O heap vem de `performance.memory` (só Chrome; nos outros navegadores aparece "—").
  - **DOM montado uma vez:** os elementos já existem e só o `textContent` muda, e só quando o texto mudou. O gráfico é um canvas 2D de 240×64 com 120 barras.
- **No título,** o 3D não é desenhado (R342). O medidor mostra "3D NÃO DESENHADO (TÍTULO)" em vez dos números do último quadro desenhado.
- **Sem tirar o mouse nem o layout de ninguém:** o medidor é `position: fixed`, com `pointer-events: none`, uma linha por item (`nowrap`), num dos quatro cantos.

## Como está no jogo

```ts
// src/main.ts
function frame(timestamp: number): void {
  requestAnimationFrame(frame);
  const start = performance.now();
  try { animate(timestamp); } finally { perfOverlay.frame(timestamp, performance.now() - start); }
}

// src/ui/perfOverlay.ts (frame)
if (interval > 0 && interval < 1000) { intervals[head] = interval; js[head] = jsMs; head = (head + 1) % PERF_RING; /* … */ }
if (level > 0 && timestamp - paintedAt >= PERF_REFRESH_MS) { paintedAt = timestamp; paint(); }
```

- **Níveis:** `PERF_LEVELS` (DESLIGADO, FPS, FPS + MS, COMPLETO).
- **Cantos:** `PERF_CORNERS`.
- **Chaves salvas:** `rosso-dev-perf` e `rosso-dev-perf-corner`. O medidor começa desligado, no canto superior esquerdo.

## Números medidos

Cenário `developer`, 2026-12-06:

- **Custo de cada atualização no nível COMPLETO, na corrida** (1280×720): **0,43 ms** em média e 0,90 ms no pior caso, em 173 atualizações. A 4 por segundo, dá cerca de 1,7 ms a cada segundo, perto de 0,2% do tempo a 60 FPS. Nos outros quadros, o medidor só grava os dois números no anel.
- **FPS sem e com o medidor completo** (A/B/A/B no mesmo ponto da corrida, 2,5 s cada):

  | Resolução | Sem | Com |
  | --- | --- | --- |
  | 1280×720 | 37,8 e 40,6 (39,2) | 39,5 e 45,3 (42,4) |
  | 1920×1080 | 29,1 e 26,5 (27,8) | 28,2 e 25,5 (26,9) |

  A diferença fica dentro do ruído da máquina nas duas resoluções. Em 1920×1080 a queda acompanha as rodadas (29,1 → 28,2 → 26,5 → 25,5), com e sem o medidor.

## Como verificar

- **`tests/r344-developer.test.ts`:**
  - o grupo e os textos;
  - `frameStats` com dois engasgos de 50 ms em 200 quadros (1% low = 20 FPS);
  - as linhas de cada nível;
  - o custo: nada é calculado desligado, e são 8 ou 9 atualizações em 2 s ligado, uma leitura do jogo por atualização;
  - a ligação no jogo.
- **Cenário headless:** `node development/headless/run.mjs developer --serve [--fps=2500]`. Percorre o OPTIONS do menu principal e da pausa, os níveis e os cantos, salva e recarrega, a corrida, o A/B de FPS e o custo de cada atualização.
- **Com `?debug`:** `__rossoDebug.perf(nível?, canto?)` liga o medidor sem salvar e devolve as linhas, as estatísticas, quantas atualizações houve e o custo médio e máximo.

## Limites

- **Sem tempo de GPU.** Os draw calls e triângulos são o retrato da carga, não o tempo da GPU. O WebGL não dá esse tempo de forma confiável sem a extensão de timer query, que o Chrome costuma desligar.
- **O JS medido é o do quadro do jogo** (`animate`). Ficam de fora a coleta de lixo, o layout e a pintura do navegador e o decodificador de vídeo. Esses tempos aparecem no intervalo entre quadros, não na linha CPU.
- **O 1% low olha os últimos ~4 s.** Logo depois de uma troca de tela ele inclui os quadros da transição.
- **`performance.memory` só existe no Chrome** e é arredondado por ele.
