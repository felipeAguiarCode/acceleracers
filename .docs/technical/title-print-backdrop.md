# Título sobre uma print: o fundo 2D para quando a print o cobre

> **Área:** CPU e GPU do quadro (menus) · **Pedido:** R341 · **Código:** `src/ui/arcadeMenu.ts` (`buildTitle`, `titlePhotoShown`, `update`), `src/styles/cabinet.css` (bloco do título)

## O problema

- **O fundo 2D da carga:** antes do R341, enquanto os modelos carregavam, a tela de título desenhava num canvas 2D (`drawScene`), a cada quadro, uma rodovia noturna com prédios, postes e rastros de luz. Depois da carga, o 3D aparecia por trás do logotipo.
- **A print do R341:** o pedido trocou o fundo por uma print do próprio jogo (`dist/assets/ui/title-drift.webp`, 1920 × 1080, 80 KB). Ela é opaca e cobre a tela inteira, então o canvas 2D continuaria a ser desenhado sem ninguém ver.
- **Os raios:** o título antigo tinha raios azuis girando (um `repeating-conic-gradient` de 200u × 200u com máscara radial, a 60 s por volta). Uma camada desse tamanho girando é rasterizada de novo a cada quadro.

## A técnica

- **O fundo 2D só desenha enquanto a print não chegou.** A `update` do menu pergunta a `titlePhotoShown()`, que confere `img.complete && img.naturalWidth > 0`. Com a print na tela, a `drawScene` não roda.
- **A print é uma imagem estática numa camada** com um filtro CSS e uma aproximação lenta (`scale` de 1 a 1,06 em 26 s). O filtro e a aproximação são do compositor: a imagem é decodificada e rasterizada uma vez.
- **Os raios girando saíram.** A composição da referência não tem raios, e eles eram o efeito mais caro da tela.

## Como está no jogo

```ts
// src/ui/arcadeMenu.ts
function titlePhotoShown(): boolean {
  const photo = q<HTMLImageElement>('.cab-title-photo img');
  return !!photo && photo.complete && photo.naturalWidth > 0;
}
// update(dt):
if (screen === 'title' && !ready && !titlePhotoShown()) drawScene(Math.min(dt, 0.05));
```

```css
/* src/styles/cabinet.css */
.cab-title-photo img { object-fit: cover; object-position: 66% 62%; filter: sepia(.4) saturate(1.4) contrast(1.12) brightness(1.05);
  animation: cab-fade-in .9s ease-out both, cab-title-push 26s ease-in-out infinite alternate; }
.cab-title-photo::after { /* lavagem âmbar */ mix-blend-mode: multiply; opacity: .34; }
```

O 3D continua sendo renderizado embaixo da print (a vista `scenery` de sempre), como antes do R341. A mudança não o desliga.

## Números medidos

O A/B foi feito no mesmo build pelo cenário `title-screen --fps=3`: o título como está, depois as camadas do R341 escondidas (`display: none` na print, na grade e nas faixas, o que mostra o 3D por baixo), em rodadas intercaladas de 3 s.

| Resolução | Com a print e as faixas | Sem elas |
| --- | --- | --- |
| 1920×1080 | 22,8 / 33,5 / 37,7 FPS | 14,6 / 15,9 / 22,6 FPS |
| 1280×720 | 45,7 / 53,9 / 59,4 FPS | 39,8 / 42,4 / 55 FPS |

- **Resultado:** com a print o título fica mais rápido em todas as rodadas. A composição do 3D por baixo de uma camada opaca sai mais barata.
- **O que não foi medido à parte:**
  - a parada da `drawScene` na carga, que só acontece nos poucos segundos antes da print chegar;
  - a saída dos raios: o A/B esconde as camadas novas, mas os raios já não existem no build.

## Como verificar

```bash
npm run build
node development/headless/run.mjs title-screen --serve --w=1920 --h=1080 --fps=3
```

A linha `fps with the R341 layers … | without …` traz as rodadas. Os números sobem de uma rodada para a outra porque o governador e o aquecimento do navegador mudam. Compare as colunas rodada a rodada, não com outro horário.

## Limites

- **O 3D ainda roda embaixo da print opaca.** Desligar o render no título seria outro ganho, mas muda o caminho do renderer (`setGarageView`) e a transição para as telas seguintes, que usam o 3D. Isso ficou fora do pedido. *(Feito no R342, com o fundo em vídeo: o laço pula o desenho enquanto a capa cobre a tela; veja `title-video-cover.md`.)*
- **Antes da print chegar,** o fundo 2D ainda aparece. A print tem 80 KB e é local, então isso dura um instante.
