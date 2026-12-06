# Título em vídeo: o 3D não é desenhado embaixo da capa opaca

> **Área:** GPU e CPU do quadro (menus) e decodificação de vídeo · **Pedido:** R342 · **Código:** `src/main.ts` (`animate`, `titleCover`), `src/ui/arcadeMenu.ts` (`coversScene`, `titleVideo`, `playTitleVideo`)

## O problema

- **O fundo do título virou vídeo:** desde o R342, o fundo da tela de título é um vídeo de 10 s em loop (`dist/assets/ui/title-drift.mp4`, H.264, 1920 × 1080, 30 quadros/s), sobre a print do R341. Os dois são opacos e cobrem a tela inteira.
- **O 3D continuava sendo desenhado embaixo:** o laço do jogo desenhava a vista `scenery` em ULTRA/ALTA a cada quadro, sem ninguém ver. A nota do R341 (`title-print-backdrop.md`) já registrava isso como limite.
- **O vídeo perdia a disputa:** com o 3D desenhado, o vídeo andava a uma fração do tempo real no Chrome headless em 1920 × 1080 (0,22 s de vídeo por segundo num acompanhamento de 12 s, e 0,31 a 0,49 nas rodadas do A/B). Depois do loop ele chegou a parar esperando quadros (`readyState` 1 e 2). Sozinho, numa página só com o vídeo, o mesmo arquivo tocava a 1,00×.

## A técnica

- **O menu diz quando cobre a cena.** `menu.coversScene()` é verdadeiro na tela de título já montada, com o menu visível e a print carregada (`titlePhotoShown()`). A print é o poster do vídeo e fica embaixo dele, então "a print carregou" já basta para a tela estar coberta.
- **O laço pula só o desenho.** Com a capa no lugar, `animate` não chama `renderer.render`. Entrada, áudio, menus, governador e contagem de quadros seguem como antes.
- **A volta é no mesmo quadro.** Ao sair do título (PRESS START), a tela muda dentro de `updateInput`, antes do ponto de desenho do mesmo quadro. A licença e a MODE SELECT, que mostram o 3D (a vista `battle`), já saem desenhadas no primeiro quadro.
- **O aquecimento de shaders não depende do título.** A compilação e o primeiro uso dos programas da corrida acontecem em `prepareRace`, embaixo do NOW LOADING (R293), e não nos quadros do título.
- **Interruptor para o A/B:** com `?debug`, `__rossoDebug.titleCover(false)` volta a desenhar o 3D embaixo do título, para medir a diferença no mesmo build.

## Como está no jogo

```ts
// src/ui/arcadeMenu.ts (o objeto do menu)
coversScene: () => screen === 'title' && built === 'title' && !root.classList.contains('hidden') && titlePhotoShown(),

// src/main.ts (animate)
const covered = titleCover && mode === 'garage' && !!menu?.coversScene();
if (!covered) renderer.render(rolling ?? view, traffic, mode, /* … */);
```

## Números medidos

Cenário `title-screen --fps=2` (A/B/C intercalado no mesmo build, rodadas de 3 s). "Vídeo ×" é segundos de vídeo por segundo real.

| Resolução | 3D pulado (R342) | 3D desenhado embaixo do vídeo | Só a print, 3D desenhado (R341) |
| --- | --- | --- | --- |
| 1920×1080 | 60 FPS, ×1,00 / 55,5 FPS, ×0,93 | 35,1 FPS, ×0,49 / 31,2 FPS, ×0,36 | 21,9 / 21,1 FPS |
| 1280×720 | 59,9 FPS, ×1,00 / 59,8 FPS, ×0,99 | 54 FPS, ×0,73 / 53,2 FPS, ×0,68 | 44,9 / 44,1 FPS |

- **Acompanhamento de 12 s** (com o 3D pulado, nas três resoluções): o vídeo dá a volta no loop uma ou duas vezes e segue, a 1,00×, com 0 a 5 quadros perdidos desde o início.
- **A segunda rodada da primeira coluna em 1920×1080** (×0,93) vem logo depois de o vídeo ter sido pausado e retomado pela rodada anterior: ele ainda estava voltando ao ritmo.
- **Smoke** (corrida, que não passa pelo título): 42,3 FPS, 0 erros.

## Como verificar

```bash
npm run build
node development/headless/run.mjs title-screen --serve --w=1920 --h=1080 --fps=2
```

Leia o bloco `A/B/C`. Compare as colunas rodada a rodada, no mesmo build e no mesmo horário.

## Limites

- **Os números são do Chrome headless desta máquina.** Num Chrome com a janela aberta, a decodificação de H.264 vai para o hardware e a disputa deve ser menor. O ganho do 3D pulado continua: são quadros desenhados que ninguém via.
- **Antes da print carregar, o 3D ainda é desenhado.** A print é local e tem 64 KB, então isso dura um instante.
- **A MODE SELECT desenha a vista `battle` desde o primeiro quadro.** O título não deixa mais a vista `scenery` "aquecida" por trás. Na captura da MODE SELECT, logo depois do PRESS START, o 3D aparece inteiro. O tempo do primeiro quadro dessa tela não foi medido à parte.
