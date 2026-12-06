# HUD em camadas do compositor, com estilos escritos só quando mudam

> **Área:** CPU do quadro · **Pedido:** R293 · **Código:** `src/ui/hud.ts`, `src/ui/battleHud.ts`, `src/ui/rivalTalk.ts`, `src/main.ts` (vinheta), `src/styles/hud.css`, `src/styles/battle.css`

## O problema

- O HUD é HTML e SVG por cima do canvas. O navegador refaz estilo, layout e pintura do que muda, e essa pintura roda no mesmo processo de GPU que traduz o WebGL do jogo.
- Antes, os mostradores eram redesenhados a cada quadro. O comentário em `src/ui/hud.ts` registra que isso custava cerca de 5 FPS no duelo.
- Mudar `left` ou `width` a cada quadro refazia o layout do painel a cada quadro.
- Escrever o mesmo valor de novo num estilo inline ainda reestiliza o elemento, e um valor novo a cada quadro reiniciava a `transition` a cada quadro.
- Esses números não estão em `docs/verification.md`.

## A técnica

- **Camadas do compositor:** o que se move a cada quadro vai para uma camada própria (`will-change: transform` ou `opacity`) e é movido só com `transform` ou `opacity`. O compositor move a camada pronta, sem repintar o resto. É a prática recomendada para animação no navegador.
- **Escrever só quando muda:** o valor novo é comparado com o último escrito, e o DOM só é tocado se for diferente.
- **Arredondar antes de comparar:** `toFixed(1)` ou `toFixed(3)` corta as mudanças que ninguém vê.

## Como está no jogo

**Ajudantes** (`createHud`, `src/ui/hud.ts`):

- `text(key, value)`: só escreve `textContent` se o texto mudou.
- `setStyle(node, 'transform' | 'width' | 'left', value)`: só escreve o estilo inline se o valor mudou.
- `setVar(node, name, value)` (`src/ui/battleHud.ts`): o mesmo, para propriedades CSS customizadas.

**Mostradores** (velocímetro `.rh-tach` e conta-giros `.rh-revs`), três camadas cada:

- o mostrador impresso (SVG estático, rasterizado uma vez);
- as partes vivas (`svg.rh-live`: arco aceso e lâmpada de troca);
- o ponteiro com o cubo (`svg.rh-needle`), girado por `rotate(...)` em volta do centro (`transform-origin: 50% 50%`).
- O ângulo é escrito com `toFixed(1)` e só quando a string muda (`speedTurn`, `rpmTurn`).
- CSS: `:is(.rh-tach, .rh-revs) svg { will-change: transform; }` e `.rh-tach-readout { will-change: transform; }`, para os dígitos não redesenharem o mostrador embaixo.

**Corrente de pontos e estilo** (`src/styles/hud.css`):

- `.rh-chain, .rh-style, .rh-time { will-change: transform, opacity; }`
- As barras `.rh-chain-timer span` e `.rh-style-meter span` têm `will-change: transform` e mudam por `scaleX(...)` via `setStyle`, com `toFixed(3)`.
- O marcador do ângulo do drift anda numa camada de largura cheia, `.rh-balance-run`, com `translateX(%)` em vez de `left`.

**Barra do percurso:** `width` e `left` só são escritos quando o progresso muda um décimo de ponto percentual (`shownProgress`, `toFixed(1)`).

**Vinheta de velocidade** (`src/main.ts`): a opacidade sai com `toFixed(2)` e só é escrita quando muda (`shownVignette`). CSS: `#speed-vignette { will-change: opacity; }`. A sombra interna de tela cheia é desenhada uma vez.

**Duelo** (`src/ui/battleHud.ts`, `src/styles/battle.css`):

- As barras de SP mudam por `--fill` via `setVar`, com `toFixed(3)`. CSS: `.bh-bar > i { transform: scaleX(var(--fill)); will-change: transform; }`.
- No POINT-TO-POINT (desde o R300, sem barras nem corda), a barra listrada de km do canto usa `--left` do mesmo jeito (`setVar`, `toFixed(3)`, `transform: scaleX`). Os números de posição, km, tempo e vantagem só são escritos quando o texto muda (`text()`).
- O chevron do rival e a seta de borda (`.bh-marker`, `.bh-edge`) têm `will-change: transform, opacity` e andam por `transform`.

**Celular do rival** (`src/ui/rivalTalk.ts`): a classe `ringing` sai uma vez só, não a cada quadro.

**Vidro fosco:** nos passos leves do governador, `body.hud-lite` tira o `backdrop-filter` do HUD. O comentário em `src/styles/hud.css` cita cerca de 6 FPS numa GPU modesta para o desfoque, que relê a imagem 3D atrás de cada painel a cada quadro. Veja `frame-governor.md`.

## Números

- "HUD: ponteiros, marcadores, contadores e barras em camadas próprias, com os estilos escritos só quando mudam" (R293, `docs/verification.md`), sem medição isolada.
- Os comentários do código citam cerca de 5 FPS (mostradores no duelo) e cerca de 6 FPS (vidro fosco numa GPU modesta).
- No conjunto das técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador. O duelo foi de 19 / 10 para 31,3 / 20 (FPS médio / 1% low), no passo 0 sem governador.

## Como verificar

- Com `?debug`, `__rossoDebug.meter()` lê os ângulos dos ponteiros a partir do `rotate(...)` do `.rh-needle` (`speedAngle`, `rpmAngle`).
- `npm run bench -- --scenes=duel` (depois de `npm run build`): o duelo, com o HUD do OUTRUN inteiro.
- No DevTools do Chrome, a aba Layers mostra as camadas, e o "Paint flashing" mostra o que ainda é repintado.
- Não há teste unitário das camadas.

## Limites

- **Cada camada custa memória de GPU.** Por isso só os elementos que mudam sempre têm `will-change`, não o HUD inteiro.
- **Textos ainda repintam:** um número novo (pontos, tempo, velocidade) repinta a camada dele. A camada só evita repintar o que está embaixo.
- **O chevron e a seta do rival** recebem `transform` novo em todo quadro em que aparecem, porque se movem sempre. O ganho ali é a camada, não a comparação.
- **O minimapa** é um canvas 2D desenhado à parte, fora desta técnica.
