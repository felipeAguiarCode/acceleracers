# Pré-carregamento e aquecimento (NOW LOADING, shaders, sobreposições e garagem)

> **Área:** carregamento · **Pedido:** R196, R293 e R299 (o aquecimento da garagem vem da seção "Garagem sem flicker" de `docs/verification.md`) · **Código:** `src/ui/loadingScreen.ts`, `src/main.ts` (`startRace`), `src/renderer.ts` (`prepareRace`, `primePrograms`, `prepareCar`, `warmCar`), `src/ui/warmOverlays.ts`

## O problema

- **Primeira vez de um shader:** o primeiro uso de um programa lê de volta o status do link e os uniforms do processo da GPU, que espera tudo o que está na fila antes. No meio da corrida, era um quadro de 80–280 ms a cada coisa desenhada pela primeira vez (o primeiro carro de um modelo do trânsito no alcance, a primeira sombra dele).
- **Primeira vez de uma sobreposição HTML:** o navegador monta o programa de GPU de cada efeito na primeira vez (brilho cônico, sombra grande e suave, modo de mistura, emoji colorido, título grande com contorno). O primeiro corte do rival ou o primeiro título de batida custava 70–100 ms.
- **Garagem:** a primeira visita a um carro montava o modelo, compilava os shaders e subia as texturas no mesmo quadro.

## A técnica

- **Tela de carregamento que não pode ser pulada**, como nos jogos de corrida de PS2: ela fica até tudo estar pronto.
- **Aquecimento de shaders** (*shader warm-up*), prática comum em jogos: usar cada programa uma vez antes de precisar dele, longe da ação.
- **Pré-carregamento dos vizinhos** e **cache do que já foi montado**: o próximo carro provável é preparado aos poucos, em fatias de tempo por quadro, e voltar a um carro é só uma troca.

## Como está no jogo

**NOW LOADING** (`src/ui/loadingScreen.ts`, R187, R196, R203):

- `LOADING.minimum` = 5,5 s na tela, no mínimo; `LOADING.fade` = 0,35 s.
- `LOADING_STEPS` = `circuit`, `car`, `shaders`, `sound`. As etapas só movem a barra e a porcentagem. Desde o R203 não há lista delas na tela.
- Nenhuma tecla ou botão encerra a tela. Só o `?debug` tem `__rossoDebug.skipLoading()`, para testes.

**A ordem em `startRace`** (`src/main.ts`):

1. `showLoading` abre a tela.
2. `simulation.setTrack`, espera `circuitReady` → `stepDone('circuit')`.
3. Monta o estado da corrida, o HUD e liga `warmOverlays` (abaixo).
4. `renderer.setCar(selectedCar)` → `stepDone('car')`.
5. Em paralelo (`Promise.all`):
   - `renderer.prepareRace()` → `stepDone('shaders')`;
   - `audio.prepareCar(selectedCar)` decodifica as gravações do motor → `stepDone('sound')`;
   - no duelo, `renderer.setRival(...)` e `audio.prepareRival(...)`.
6. `finally`: `loading.markReady()`.

**`prepareRace`** (`src/renderer.ts`):

1. `renderer.compileAsync(scene, camera)`, numa corrida contra um limite de 4000 ms. Usa `KHR_parallel_shader_compile` onde houver.
2. `primePrograms()` (R293): usa cada programa da corrida uma vez.
   - Mostra toda malha, `Points`, `Sprite` e `Line` escondida (e os pais), e desliga o recorte por frustum.
   - Não liga luzes escondidas: isso mudaria o número de luzes de todos os programas, e os programas da corrida continuariam inéditos.
   - Liga a sombra de todos os lotes do trânsito.
   - No passe de sombra, cada malha marca `depthMaterial.needsUpdate = true`, para cada peça pedir o próprio programa de profundidade. Sem isso, a corrida encontraria combinações que esta passada única não viu.
   - Desenha a cena uma vez, com `shadowMap.needsUpdate = true`, num alvo de 1×1 (`warmTarget`, na alta com pós) ou no canvas (na leve), escondido pela tela de carregamento. Desenha também a sobreposição das linhas de anime.
   - Devolve tudo como estava.
3. `quietShadowSamplers()` (veja `shadow-sampler-uniform.md`).

**Sobreposições** (`warmOverlays(rival)`, `src/ui/warmOverlays.ts`, R293 e R299):

- Um `div.warm-ghost` fixo, **logo abaixo da tela de carregamento** (`z-index: 59`; a tela tem 60 e um fundo opaco), com opacidade cheia (`src/styles/controls.css`). O navegador desenha as sobreposições de verdade, e o jogador não vê nada delas.
- Até o R299 ele ficava por cima de tudo (`z-index: 2147483000`) com `opacity: .01`. Um título branco grande sobre o fundo escuro mudava 2–3 níveis de cor, e o "CRASH!" aparecia de leve no NOW LOADING.
- Dentro dele: o título de batida (`createCrashOverlay(...).show(240)`) e uma onomatopeia de batida. No duelo, também o corte do rival (`'カモン!! 🔥'`, expressão `angry`) e o celular com duas mensagens.
- Fica `WARM_SECONDS` = 1,6 s, o bastante para as animações de entrada e a primeira bolha do celular, e se remove sozinho. `startRace` para um aquecimento anterior antes de começar outro. Desde o R299, ele também para quando a tela de carregamento começa a sair (o retorno de `loading.show` em `showLoading`) e quando a corrida é abandonada (`returnToGarage`): atrás de uma tela que some, ele nunca aparece no fade.

**Garagem: modelo preparado** (`prepareCar`, `preparedCars`):

- Um `Map` do template para `{ model, brakes, paints, wheels }`.
- Na primeira vez: clona o template, aplica os materiais, converte para cel shading, acha as tintas e as rodas e liga a sombra substituta (`shadow-proxy.md`).
- Nas seguintes: devolve o mesmo modelo. `applyCar` só troca malhas prontas e recolore a tinta no lugar.

**Garagem: aquecimento dos vizinhos** (`showCar`, `warmCar`):

- Ao mostrar um carro, `warmHoldUntil = agora + WARM_HOLD_MS` (500 ms): o quadro da troca fica leve.
- Os vizinhos são ±1 e ±2 na ordem da garagem (`GARAGE_ORDER`, agrupada por montadora). Só na seleção de carro.
- Depois que o modelo detalhado de um vizinho carrega, `warmCar` enfileira em `warmTasks`:
  - `prepareCar` (o modelo pronto);
  - por malha, `compileWarm`: compila a variante que o quadro vai usar, adia a leitura dos uniforms até o programa estar linkado (`isReady`) e faz um desenho simples num alvo de 1×1 para subir os buffers e compilar a variante de sombra;
  - por textura, `renderer.initTexture`.
- O laço de render, na garagem e depois da espera, roda tarefas por até `WARM_BUDGET_MS` = 3 ms por quadro (pelo menos uma).
- Uma troca espera o modelo detalhado por até `HI_RES_WAIT_MS` = 350 ms antes de mostrar a versão leve.
- Na largada, `warmTasks` é esvaziada e `releaseHiRes` mantém só o carro do jogador (e o rival do duelo).

## Números

- **R196:** com Enter, Espaço e Esc apertados sem parar, a tela durou 5,9–6,0 s e terminou com as quatro etapas marcadas.
- **R293, shaders:** antes, a primeira vez de cada programa no meio da corrida custava um quadro de 80–280 ms. Agora todos são usados sob o NOW LOADING.
- **R293, sobreposições:** antes, a primeira vez custava 70–100 ms.
- **R299, nada aparece:** no cenário `loading`, cada quadro do NOW LOADING com o aquecimento na página foi comparado com o mesmo quadro sem ele. Atrás da tela, 0 pixels diferentes (duelo e CHALLENGE). Na posição antiga, no mesmo build, ele aparecia nas 2 capturas em que estava na página, com até 3 níveis de diferença.
- **R299, o aquecimento ainda vale:** no cenário `warm --trace=true`, contando os programas que o Skia monta (`GrGLProgramBuilder::finalize`) no primeiro corte do rival, 12 s depois da largada, com a janela de controle em 0–1:
  - sem aquecimento: 14 e 11 programas;
  - atrás da tela (R299): 8 e 1;
  - por cima a 1% (antes do R299): 5 e 4.

  O título de batida monta 1–2 programas sem aquecimento e 1 com ele, nas duas posições. O celular não monta nenhum.
- **Garagem** (Chrome headless com SwiftShader, quadro mediano de 40 ms): o pior quadro da primeira visita a um carro caiu de 250–770 ms para cerca de 60–200 ms, e as revisitas ficaram em 40–60 ms.
- **Memória:** ao percorrer os 21 carros da garagem, ficaram no máximo 5 modelos detalhados carregados (o carro em exibição e os vizinhos).

## Como verificar

- `tests/controls-art.test.ts`, teste R187/R196: `LOADING.minimum` entre 4 e 8 s, sem `skipAfter` e `LOADING_STEPS` nas quatro etapas.
- Com `?debug`, `__rossoDebug.firstUse()`: a primeira chamada arma; as seguintes listam os objetos cujo desenho criou um programa novo desde a anterior (passe principal ou de sombra). Uma lista vazia na corrida quer dizer nenhum shader compilado tarde. As malhas novas entram na vigilância a cada segundo.
- `window.__rossoCoast.getState()`: `loading`, `loadingProgress`, `renderer.programs` e `renderer.memory.hiResCars`.
- `node development/headless/run.mjs smoke --serve` (depois de `npm run build`): do título à corrida, com erros de console.
- `node development/headless/run.mjs loading --serve --game=race` (R299): o NOW LOADING de verdade, com os pixels que o aquecimento muda em cada quadro (deve dar 0); `--ghost=top` mostra a posição antiga.
- `node development/headless/run.mjs warm --serve --game=race --trace=true --settle=12000` (R299): os programas montados e o quadro mais longo na primeira batida, no primeiro corte e no celular; `--warm=none` é o controle sem aquecimento.

## Limites

- **Tempo fixo:** a tela fica pelo menos 5,5 s, mesmo numa máquina que carrega tudo antes.
- **Limite de 4 s no `compileAsync`:** numa máquina lenta, o que não compilou a tempo compila no `primePrograms`, ainda sob a tela, num bloco só.
- **Rival do duelo:** `renderer.setRival` corre no mesmo `Promise.all` que `prepareRace`. Se o modelo detalhado do rival chegar depois do `primePrograms`, ele não passa por essa passada.
- **O primeiro corte do rival ainda custa um quadro longo** (R299, cenário `warm`): de 100 a 217 ms nas três situações, com ou sem aquecimento, na posição nova ou na antiga. O aquecimento corta a maior parte dos programas montados, mas não o quadro todo. A causa do restante não foi investigada.
- **Variação:** atrás da tela, o número de programas que sobram no primeiro corte variou de 1 a 8 entre rodadas; por cima, de 4 a 5.
- **O que nasce depois da largada** (efeitos novos, objetos tardios de um circuito) não é aquecido. `__rossoDebug.firstUse()` serve para achar esses casos.
- **Garagem:** só os quatro vizinhos são aquecidos. Pular vários carros de uma vez cai num carro frio. Cada modelo preparado fica na memória enquanto o carro está na janela da garagem.
