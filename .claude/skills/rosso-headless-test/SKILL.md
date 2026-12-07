---
name: rosso-headless-test
description: Rodar e verificar o jogo Rosso Coast no navegador em segundo plano (Chrome headless, sem som), com capturas, FPS e erros de console. Use para conferir qualquer mudança visual, de menu, HUD, céu, pista ou carro no jogo de verdade, e para escrever um cenário de teste novo.
---

# Testar o jogo em segundo plano

**Regra do usuário (R215, revista no R350):** o jogo é testado **headless**, sem abrir janela; nunca abra o Chrome visível. Desde o R350 (06/12, escolha do usuário) os testes **tocam som** no PC: o driver não passa mais `--mute-audio`. `--mute` silencia uma rodada quando for preciso.

## Rodar

```bash
npm run build                                   # o dist precisa ter o código e o CSS atuais
node development/headless/run.mjs smoke --serve # sobe scripts/serve.mjs na porta da URL se nada responder
```

- **URL padrão:** `http://localhost:8093/?debug`. O `--serve` usa `ROSSO_PORT=8093`; o `npm start` sozinho usa 8080.
- **Opções comuns:** `--out=<dir>` (padrão `development/output/<cenário>-<hora>`), `--url=`, `--w=1280 --h=720`, `--keep-profile` (mantém o perfil do Chrome, que por padrão é apagado no fim).
- **Saída:**
  - o que o cenário relata;
  - os erros de console (o ruído do compilador de shader é filtrado);
  - código de saída 1 em caso de falha ou de erro na página.

**Cenários** (`development/headless/scenarios/`, cada arquivo documenta as próprias opções):

| Cenário | O que faz |
| --- | --- |
| `smoke` | Título → corrida, acelera, faz um drift: capturas, estado e erros |
| `tour` | Capturas ao longo de um circuito (`--circuit=miami --at=1500,7900 [--lateral=] [--side=1] [--fps]`; `--kmh=300 --gear=6` para ver os efeitos de velocidade, R305) |
| `sky` | Céu do circuito: perseguição e vistas da Lua, de costas, do zênite e de lado, mais `__rossoDebug.sky()` |
| `menus` | Todas as telas do título ao setup, com texto cortado pela borda |
| `timer` | O relógio SELECT TIME (R317) na MODE SELECT até zerar: classes, animações rodando (`getAnimations`), arco, rastro e a escolha decidida no zero (~50 s) |
| `wheel` | O volante da MODE SELECT (R318) e da ARCADE MODE: toque, segurar, inclinação, mouse e pedais |
| `garage` | A garagem do carro e o loop da fileira (R320): bordas, volta sem cartão cruzando a tela, setas, nomes; FPS com a fileira à mostra e escondida |
| `cover` | Capa de revista com os nomes mais longos, nas duas revistas, procurando texto cortado |
| `goal-cover` | Corrida real terminada na hora (`__rossoDebug.finish`), com foto das duas revistas |
| `battle` | OUTRUN (duelo de SP, chamado SP BATTLE até o R302): pula loading, chegada e VS, põe o rival `--gap` m à frente em `--at` e filma do alto, registrando velocidade, drift e SP (`--circuit=shiosai --rival=agent-nitro --at=6720,12220`) |
| `music` | Rádio eurobeat: espera a música começar, confere o NOW PLAYING depois do NOW LOADING, segue a posição e passa para a próxima música com `restart` (`--races=4 --listen=10`) |
| `draft` | Vácuo com a carga presa (`__rossoDebug.draft`): sem, meia, cheia, o contador DRAFTING e o depósito, FPS com e sem vácuo (`--at=1500 --kmh=230 --hold=3000`) |
| `draft-duel` | Vácuo de verdade num OUTRUN: o rival logo à frente na sua faixa e depois logo atrás (`--gap=11`) |
| `memory` | Sessão longa (R294): todos os circuitos `--laps` vezes, um carro por circuito. Mede heap, ArrayBuffers, recursos e bytes da GPU (`?debug&meter`), áudio, DOM e os processos do Chrome. Faz o censo de geometrias esquecidas e, com `--snapshots=true`, mostra o que cresceu no heap por construtor. Falha se um circuito crescer além de `--tolerance` |
| `alloc` | Lixo por quadro (R294): perfilador de alocação do V8 num cruzeiro, drift ou duelo, com MB/s, KB por quadro e as funções que mais alocam |
| `radio` | A rádio em streaming renderizada pelo Chrome e comparada amostra a amostra com o ideal (R294) |
| `circuit-shots` | As prints dos cartões da CIRCUIT SELECT (R310): uma corrida por circuito no trecho principal, sem HUD (estilo `body > *:not(#viewport)` escondido), gravadas em `dist/assets/ui/circuits/<id>.webp`. `--try=0.2,0.5` captura vários pontos sem gravar |
| `garage` | A garagem giratória da seleção de carro (R311): o carro girando, troca de carro e de montadora, FPS, chamadas, texto cortado na ficha e rolagem lateral do menu |
| `wheel` | Seleção de volante do ARCADE MODE (R303/R304): toque, tecla segurada, arraste, setas, pedais; ângulo, LEDs, texto cortado e FPS comparado com a MODE SELECT |
| `pause` | Pausa e OPTIONS nível por nível (R301): ENTER em cada submenu, ESC de volta, captura, placas sem ícone e texto cortado (`--where=pause,options`) |
| `duel-screens` | NOW LOADING, VS, HUD do duelo (rival 25 m à frente e atrás) e resultado, com texto cortado (`--rule=race\|sp --win=0\|1`; com `--win=1`, o CONTINUE? do R337; o apelido do quadro medido ao subpixel, R340) |
| `rival-select` | RIVAL SELECT com todos os rivais, um a um: texto cortado, apelido e linha em japonês numa linha só (R340, `--shots=id,id`) |
| `crash-ab` | A mesma batida em dois builds, para o FPS antes e depois (R338, `--url=` de cada build, rodadas intercaladas) |
| `crash` | Batida por trás a 240 km/h e de raspão a 150 km/h (R338): capturas por fase, estado dos destroços, FPS e JS por quadro (`--kmh= --slow= --offset=`) |
| `title-shot` | O fundo da tela de título (R341): dois carros de lado numa curva, câmera de frente, sem HUD, gravado em `dist/assets/ui/title-drift.webp` (`--write=false` só olha) |
| `title-screen` | A tela de título (R341): texto cortado, partes sem se encostar, print carregada, ficha, PRESS e a tela seguinte, com A/B de FPS das camadas (`--fps=2`) |

Para ver várias capturas de uma vez, monte uma folha de contato:

```bash
node development/headless/sheet.mjs <saida.jpg> 3 1800 <img…>
```

Depende do sharp: rode `npm install --prefix development` uma vez.

**Olhe as capturas** com a ferramenta Read. Uma tela preta ou o título parado é falha, mesmo com o código de saída 0.

## Escrever um cenário

Crie `development/headless/scenarios/<nome>.mjs` exportando `default async function (game, opts)`. A API do `driver.mjs`:

| Função | Uso |
| --- | --- |
| `game.evaluate(js)` | Avalia na página e aguarda Promise (`awaitPromise`) |
| `game.getState()` | `window.__rossoCoast.getState()`: mode, distance, speed, frames, assetsReady, loading, renderer |
| `game.debug(método, …args)` | `window.__rossoDebug.*`: teleport(d, kmh, marcha, lateral), view({...}\|null), sky(), finish(ok, rank), skipLoading(), selectCar, crash, battle… |
| `game.down/up/tap/press(código, ms)` | Teclado (`KeyW`, `Enter`, `KeyR`…) |
| `game.shot(nome)` | Captura JPEG (ou `{png:true}`) |
| `game.logs()` | Todas as linhas do console `{ level, text }`, inclusive o ruído do compilador de shader que `errors()` filtra |
| `game.fps(ms)`, `game.errors()`, `game.screen()` | FPS, erros, tela de menu atual |
| `startRace(game, {circuit, course, gameType, driver})` | Da página ao início da corrida, pulando o NOW LOADING |
| `withStorage(game, {...})` | Chaves `rosso-*` e recarrega a página |
| `clippedText(game, raiz, {boxSelector, untilt, ignore})` | Textos que passam da borda da caixa. Pula o que está todo fora (cartões distantes), o invisível e os seletores de `ignore` |

## Lições dos pedidos anteriores

- **Build antes:** sem `npm run build`, o dist tem o CSS antigo. No R285, a correção parecia não funcionar por isso.
- **FPS depende da carga da máquina:** compare sempre com a costa medida no mesmo momento. No R284, 19 a 23 FPS eram a CPU ocupada por outro uso, não a mudança.
- **Sorteio na carga:** `Math.random` fica preso como padrão em módulos carregados (a revista da capa é sorteada assim). Para cobrir os dois casos, repita até ver ambos (`goal-cover`) ou monte o módulo com um gerador próprio (`cover`).
- **Créditos acabam:** depois de 2 corridas o jogo volta ao título. Chame `startRace` de novo.
- **Debug só com `?debug`:** `teleport` com o acelerador apertado dá cenas em velocidade. `view({ahead, up, left, dir})` fixa a câmera para comparar antes e depois no mesmo ponto.
- R289, áudio: o AudioContext funciona no Chrome headless (com ou sem `--mute`). `__rossoCoast.audio()` dá o estado do mixer e da rádio (`music`: música, posição, decodificadas, pendentes). A música começa ainda no modo `countdown`, embaixo do NOW LOADING; para pegar o começo, faça o polling logo depois do `restart`, sem esperar o modo `race`.
- R287, duelo: o `startRace` só leva ao CHALLENGE. Para um duelo, chame `debug('battle', {...})` em corrida e pule `skipLoading`, `battleSkipArrival` e `battleSkipVersus` até `battleState().phase === 'duel'` (cenário `battle`). Depois, `teleport` move só o jogador, e `setGap` põe o rival na frente na velocidade do jogador. Por isso a ordem é teleport com velocidade, setGap e teleport parado.
- **Antes e depois:** registre os números (px, FPS, contagens) para a nota da spec e para `docs/verification.md`.
- **R292, disco cheio:** cada rodada criava um perfil do Chrome de 30 a 50 MB e o deixava na saída; 319 deles, cerca de 14 GB, encheram o disco no meio do pedido. Agora o `close()` do driver apaga o perfil (`--keep-profile` mantém). Antes de apagar arquivos do usuário para liberar espaço, pergunte.
- **R292, tela inteira azul-clara:** com um efeito novo visível, o quadro 3D sumiu e apareceu o fundo da página, com 0 erros de console. Era NaN no shader (`pow()` de um número negativo: um varying interpolado passando um fio de 1). O bloom espalha um único pixel NaN pela tela inteira. Proteja `pow`, `normalize` e divisões nos shaders novos. Se a tela ficar da cor do fundo da página, procure NaN antes de procurar erro de compilação; `game.logs()` mostra o console completo.
- **R293, benchmark de FPS:** `npm run bench` (depois de `npm run build`) mede dez cenas fixas e falha abaixo de 30 FPS. `--governor=off --step=0` dá o custo bruto da qualidade, e `profile` dá o perfil de CPU (compile com `node scripts/build.mjs --profile` para ter nomes legíveis e compile normal depois). Os quadros obedecem à tela de 60 Hz: 16,7, 33,3 ou 50 ms. Um 1% low de 29,9 significa 30 FPS cumpridos.
- **R295, trânsito:** com `?debug`, `getState().trafficPool` traz o pool de corpos (presos, livres, crescimentos, zona de cada carro) e `debug('trafficCars')` lista os carros lógicos com a distância até o jogador. `debug('trafficPool', false)` volta a um corpo por carro, para comparar. O cenário `traffic` faz as duas coisas. As linhas com o pool ligado e desligado mostram velocidades diferentes no mesmo instante porque o tempo real não é travado. A prova de que a corrida é a mesma é o `development/perf/traffic.ts`, no Node.
- **R294, memória:** `?debug&meter` liga o medidor da GPU (`src/render/gpuMeter.ts`, os bytes que o WebGL recebeu, por tipo) e o censo `debug('leaks')`, que lista as geometrias ainda enviadas à GPU que nada usa, agrupadas por vértices, atributos e nome. Com isso, o vazamento aparece pelo nome. Dois casos do R294:
  - as `InstancedMesh` nunca recebiam `dispose()`, e os buffers de instância ficavam na GPU a cada troca de circuito: de 5 mil para 31 mil buffers e de 0,9 para 2 GB no processo da GPU em 18 corridas;
  - a sombra do rival do menu ficava para trás a cada duelo.

  Dê nome às geometrias que você cria (`geometry.name`), para o censo dizer de quem são. A primeira volta de cada circuito inclui o que só acontece na primeira visita (código compilado, programas de shader, caches); compare a partir da segunda. Os números do Windows (`processMemory.mjs`) oscilam dezenas de MB com os caches dos alocadores: relate, não julgue.
- **R293, falha que não é do jogo:** rodadas de madrugada falhavam em cenas diferentes a cada vez, já no passo mais leve, enquanto as mesmas cenas isoladas ficavam presas em 60 FPS. Os quadros de 50 ms vinham em rajadas, com o JS do quadro normal (6–10 ms). A causa era a GPU dividida com outros programas, como outra sessão rodando headless ao mesmo tempo. Para separar: meça a cena isolada, meça o JS por quadro com um embrulho de `requestAnimationFrame` e veja a coluna "GPU de outros programas" do bench. Não rode dois benchmarks, nem um benchmark junto com outro cenário. No Windows em português, `Get-Counter` com caminhos em inglês falha; use as classes WMI (`Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine`).
- **R294, bench que cai sem mudança de código:** rode sempre `npm run bench`, que passa `--w=1920 --h=1080`. Um `run.mjs bench` sem isso roda em 1280×720, e os passos do governador não se comparam com os de outras rodadas. Na tarde do R294, o mesmo build deu de 55,5 a 41,9 FPS na costa em rodadas com minutos de diferença, sempre no passo mais leve. Com metade dos pixels do R295, a GPU do bench ficava em 65–68% de uso (coluna `gpu.self` do `bench.json`), com os mesmos triângulos e programas: era a GPU da máquina mais lenta, não o jogo. Para julgar se uma mudança custa quadros, faça um A/B intercalado no mesmo build (A, B, A, B, só com as cenas suspeitas, `--scenes=`), ligando e desligando a mudança sem recompilar. No R294, a música inteira contra a música em blocos foi feita tirando `chunks` do manifesto em `dist` e restaurando no fim (`trap`). Não compare com um bench de outra hora do dia.
- **R299, "invisível" que aparece:** o aquecimento das sobreposições do R293 ficava por cima do NOW LOADING com 1% de opacidade. Um título branco grande sobre o fundo escuro muda 2–3 níveis de cor, e o "CRASH!" aparecia de leve. Medir "não aparece" é comparar pixels: o cenário `loading` tira o mesmo quadro com e sem o elemento (as animações da tela pausadas, cabeçalho e barra de fora) e conta os pixels diferentes; `--ghost=top` reproduz a posição antiga no mesmo build. Para aquecer algo sem mostrar, ponha-o **atrás** de uma tela opaca, com opacidade cheia, e confira com o cenário `warm --trace=true --settle=12000` que o navegador ainda desenha o que está escondido. Nesse cenário, o quadro mais longo não serve para julgar: com a GPU ocupada, quadros de 50–67 ms aparecem também antes de cada evento, e até a posição antiga deu 217 ms. O que decide é contar no trace os programas que o Skia monta (`GrGLProgramBuilder::finalize`) depois da primeira vez, com uma janela de controle sem nada novo; espere uns 12 s depois da largada, porque logo depois dela a própria corrida monta de 4 a 7 programas.
- **R301, do título a uma tela do menu sem `startRace`:** o primeiro ENTER só põe a ficha e o segundo é o START. Sem nome de piloto salvo, o START abre a licença em vez da MODE SELECT, então grave `rosso-driver-name` com `withStorage` antes. Na MODE SELECT, o selecionado é `#garage .cab-mode.selected` (`dataset.mode`); depois do ENTER, espere `game.screen()` mudar, porque a placa pisca antes de trocar de tela (`decide`). O cenário `pause` faz esse caminho.
- **R300, HUD do duelo:** `duel-screens` põe o rival 25 m à frente e 25 m atrás com `setGap` e guarda a posição (`.bh-pos`) e quantas barras aparecem no topo. O `innerText` dos 7 segmentos inclui o `!` (dígito em branco) e o fantasma `88.8`.
- **R303, mouse e estado de animação:** o driver não tem mouse; use `game.send('Input.dispatchMouseEvent', { type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x, y, button: 'left', buttons: 1 })`, que gera os pointer events de verdade, inclusive `setPointerCapture`. Para medir algo animado por JS, leia a variável CSS que o código escreve (`getComputedStyle(el).getPropertyValue('--steer')`) logo depois do passo: 90 ms depois de um toque o volante estava a +50,7° e 1,2 s depois, em 0°. Meça o FPS da tela nova e de uma tela vizinha na mesma rodada (`fps mode` × `fps`), porque em 1920×1080 o fundo 3D sozinho já dá cerca de 40 FPS.
- **R305, teleporte passa o checkpoint:** um `teleport` além de uma linha de trecho conta o checkpoint (+tempo, CHECKPOINT RUSH na tela). Em 1,6 s o carro anda cerca de 50 m a 120 km/h e 130 m a 300 km/h, então para fotografar um portão pare antes dele.
- **R309–R311, menus com tempo:** cada tela de seleção tem SELECT TIME (30 s no carro) e confirma sozinha no zero. Um cenário que fica muito tempo numa tela (capturas, `fps(3000)`, várias trocas) cai na tela seguinte no meio do caminho; no `garage`, `missing .cab-spec` no fim era isso. Some as esperas e fique abaixo do tempo.
- **R311, A/B sem cenário novo no repositório:** `run.mjs` aceita o caminho de um `.mjs` (`node development/headless/run.mjs C:/…/scratchpad/ab.mjs --serve`), com o `driver.mjs` importado por `file:///…`. Para comparar duas telas no mesmo build, alterne-as na mesma sessão (garagem ↔ setup, três rodadas) e descarte a primeira medida (aquecimento): 33 → 51 FPS na mesma tela.
- **R310, dados do circuito na página:** `game.debug('circuit')` dá `{ id, total, previewShare }` do circuito carregado. Os pontos de prévia não são sempre bons para uma foto (túnel, pórtico, placa grande na frente): rode `--try` com vários pontos e olhe a folha de contato antes de gravar.
- **R312, efeito que se perde numa troca de layout:** ao trocar as placas do arco por cartões (R307), o arco que inclinava com o volante sumiu sem nenhum teste falhar. Quando um efeito acompanha outro elemento, faça o cenário ler o efeito (o `wheel` agora lê o ângulo da fileira de cartões pela matriz do `transform`: `Math.atan2(m.b, m.a)`) e falhar se ele não acompanhar e não voltar.
- **R314, um visual para duas raízes:** a pausa (`.cab-pause`) fica fora de `.cab-root`. Para ela usar os componentes do `wangan.css`, as regras compartilhadas viraram `:is(.cab-root, .cab-pause) .cab-…` (36 regras) e as variáveis valem para as duas raízes; o resultado (`.rs-root`) ficou de fora de propósito, com um teste que confere isso. Rode o cenário `pause` nas três resoluções depois.
- **R317, animação CSS medida na página:** para saber se um efeito rodou, leia `elemento.getAnimations({ subtree: true })` filtrando `playState === 'running'` e pegue os `animationName`, logo depois do gatilho (+40 a +60 ms); leia o valor animado com as propriedades individuais (`getComputedStyle(el).scale`, `rotate`, `translate`), que voltam `none` em repouso. Um número "fantasma" atrás do real (o rastro da contagem) aparece no `clippedText` como texto cortado: ponha o seletor no `ignore` do `menus`.
- **R320, loop que não cruza a tela:** para provar que um cartão que dá a volta não atravessa a tela, guarde o `left` de cada cartão visível em cada `requestAnimationFrame` (inicie a amostra numa Promise em `window`, aperte a tecla e leia a Promise depois) e compare o maior passo por quadro com a largura do passo. Durante a troca de carro o modelo carrega e sobram 4 a 6 quadros em 700 ms: um deslize normal chega a um passo inteiro num quadro, então o limite é 2 passos (cruzar a tela seria dezenas).
- **R320, FPS que oscila:** rodadas seguidas deram 54, 59,8 e 54,3 na mesma tela. Antes de culpar a mudança, faça o A/B na mesma rodada, intercalado (base, sem a parte, base de novo, com `<style>` injetado), com uma sonda no scratchpad. A fileira nova deu 59,5 / 60 / 60: sem custo.
- **R326/R332, carregamento que só aparece em rede lenta:** o círculo de carregando dura milissegundos com o cache local. Para vê-lo, limite a rede pelo CDP (`Network.emulateNetworkConditions` com latência e banda baixas) antes de abrir a tela, e registre quando ele acende e apaga e onde fica (`r332-probe.mjs`).
- **R333, mola medida quadro a quadro:** para medir o pico e o sobressinal do volante, amostre o ângulo em cada `requestAnimationFrame` dentro da página (um laço em `evaluate` que guarda um array) em vez de capturas espaçadas, que perdem o pico.
- **R331, mouse de verdade:** `game.send('Input.dispatchMouseEvent', { type: 'mousePressed' | 'mouseReleased', x, y, button: 'left', clickCount: 1 })` passa pelos mesmos caminhos de um clique real (hover, foco); um `element.click()` pula o `pointerdown`.
- **R331, corte em fonte de exibição:** glifos altos (Dela Gothic, Saira itálica) passam da caixa da linha na vertical sem estarem cortados. Meça só o corte horizontal e a contenção no botão ou cartão; para descrições com `line-clamp`, compare `scrollHeight` com `clientHeight` e acuse só mais de meia linha escondida.
- **R334, GPU dividida no A/B:** a rodada com outros programas usando 40–53% da GPU deu números que não se comparavam com a seguinte (6–18%). Para julgar uma mudança de resolução, faça o A/B intercalado no mesmo build com `--governor=off --load=scale,msaa,reach --scenes=` (A, B, A, B) e leia a coluna "GPU de outros programas".
- **R336, joystick falso:** o Chrome headless não tem controle. Antes de abrir a tela, troque `navigator.getGamepads` com `Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })`, com `pad` um objeto com `id` (o do Xbox ou o `054c-…` do DualSense), `mapping: 'standard'`, `connected`, `buttons` (`{ pressed, value }`) e `axes`; mude `buttons[i]` entre quadros para "apertar" (cenário `controls`). Isso prova a lógica e os nomes, não um controle físico.
- **R336, tecla que o driver não conhece:** o `driver.mjs` só manda as teclas da tabela `KEYS` ("unknown key Delete" no R336). Acrescente a tecla com o `code` e o `keyCode` (`Delete: ['Delete', 46]`).
- **R337, uma tecla a mais cai na tela seguinte:** apertar ESC "até acabar" levou o CONTINUE? ao MODE SELECT e a última tecla ao título. Aperte só enquanto o estado diz que a tela ainda espera (`continueState().phase === 'count'`). Cenário `continue`: TIME UP e duelo perdido, crédito, ficha, sozinho até o MODE SELECT, cortes e blocos sobrepostos (`--full=false` nas outras resoluções).
- **R338, CPU ou GPU:** o cenário `crash` embrulha o `requestAnimationFrame` e mede o JS de cada quadro (ms médio e pior) nas mesmas janelas do FPS. No R338 os destroços custavam +0,35 ms de JS (10,31 → 10,66 ms), e a queda de FPS era da fumaça e dos detritos na GPU. Use o mesmo truque para separar CPU de GPU em outro efeito.
- **R338, rótulo de captura:** as capturas atrasam em relação ao relógio do jogo. A primeira, "0120 ms", já mostrava a batida passada. Para o instante exato, faça a amostra na própria página, quadro a quadro com `requestAnimationFrame` (o `first-450ms` do `crash`), e nomeie as capturas pela fase, não pelo tempo.
- **R340, cenários novos:** `rival-select` passa por todos os rivais da RIVAL SELECT, procurando corte e quebra de linha do apelido. O `duel-screens --win=1` confere o CONTINUE?, que desde o R337 aparece no lugar da ficha numa derrota, e mede o apelido do quadro do rival ao subpixel.
- **R338, FPS antes e depois sem build guardado:** o commit do git é muito antigo para servir de "antes". O código anterior foi reconstruído numa pasta do scratchpad: as edições do pedido (scripts `s.replace(old, new)` lidos do histórico da sessão) desfeitas da mais nova para a mais antiga, os arquivos novos apagados, e o `tsc` limpo provando que nada sobrou. Depois:
  - junções para `node_modules` e `dist/assets` (`mklink /J`) e `node scripts/build.mjs` na pasta;
  - `ROSSO_PORT=8094 node <pasta>/scripts/serve.mjs` para o "antes" e 8093 para o atual;
  - `crash-ab --url=...` intercalado.
  - no fim, remova as junções com `rmdir` sem `/s`, que tira só o link. Uma limpeza do scratchpad que siga a junção apagaria o `node_modules` e os assets do projeto.
  Da próxima vez, quando um pedido tiver critério de desempenho, copie o `dist/game.js` antes de começar (para `development/output/<R>-before/`).
- **R338, encerrar servidores:** ao parar os servidores que você subiu, pare pelo PID que você mesmo iniciou, nunca por um filtro como `*serve.mjs*`. No R338 esse filtro derrubou também um `npm start` na 8080 que não era da sessão; ele foi religado do mesmo jeito (`cmd /c node scripts/serve.mjs`).
- **R341, print de cena com dois carros:**
  - Ache a curva com `node --import tsx development/tracks/bends.ts --circuit=<id>`.
  - `view({ ..., road: true })` prende a câmera na direção da pista. Sem isso ela gira com a carroceria de lado no drift.
  - O rival da IA só derrapa com espaço na linha dele: com o jogador na faixa de fora de uma curva à esquerda, ele desviou e não derrapou.
  - O rival é mais rápido: posto à frente, ele abre 20 m ou mais antes da curva. Comece com ele atrás (`setGap(-14)`) e o jogador por dentro, e ele entra de lado ao lado do jogador.
  - Só a primeira rodada na curva serviu: nas seguintes o rival já chegava 35–40 m à frente.
  - Uma captura PNG em 1080p leva cerca de meio segundo; JPEG 95 acompanha a rajada.
- **R341, esconder sobreposições:** `visibility: hidden` no pai não esconde um filho com `visibility: visible` próprio (as chamadas do duelo, no `#hud`). Use `visibility: hidden; opacity: 0` juntos.
- **R341, pisca nas capturas:** PRESS e INSERT COIN piscam (`cab-blink`) e uma captura pode cair na fase apagada. Tire duas com meio segundo de diferença, ou confira a cor com `getComputedStyle`.
- **R342, vídeo capturado do jogo** (cenário `title-video`):
  - **Relógio virtual:** troque `requestAnimationFrame` por uma fila e `performance.now` por um relógio próprio, e avance o tempo você mesmo (`tv.tick(ms)` chama a fila). Assim cada quadro é 1/30 s de jogo, por mais lenta que seja a captura.
  - **Leitura do quadro:** leia o canvas WebGL (`#viewport canvas`) com `drawImage` no mesmo `evaluate` do render. Não precisa de `preserveDrawingBuffer`, e o HUD (HTML) não entra.
  - **Carros por script:** `debug('drive', jogador, rival)` dirige os dois pelas regras do jogo (`null` devolve teclado e IA). `view({ rail: { lateral, lookLateral }, ahead, up, lookAhead, lookUp })` é uma câmera presa à pista. Um drift segura numa reta com o volante em torno de 0,45; velocidade e distância precisam de controle com termo integral (só o proporcional deixa erro fixo), e o acelerador nunca abaixo de 0,1, senão o diretor encerra o drift.
  - **Codec:** o Chrome desta máquina dá `PIPELINE_ERROR_DECODE` em todo VP9. H.264 e AV1 tocam. Teste um vídeo novo numa página só com ele (`navigate` para o arquivo) antes de culpar o jogo.
  - **3D embaixo do título:** o 3D desenhado por baixo de uma capa opaca derrubava o vídeo a 0,22× no headless. O título agora pula o render (`__rossoDebug.titleCover(false)` volta a desenhar, para o A/B).
  - **Seek não testa loop:** com um único quadro-chave, um seek perto do fim fica segundos em `readyState` 1. Teste o loop acompanhando `currentTime` até ele dar a volta sozinho.
- **R345, classe CSS repetida:** a regra solta `.cab-maker` do selo do título (R341) também pegava os cartões da MAKER SELECT, que usam a mesma classe, e os deslocava meia largura. O cenário do título nunca veria isso. Ao mexer no CSS de uma tela, rode `menus` e compare as outras telas com uma captura anterior **do mesmo layout**: a captura de 12-05 era de antes do volante (R318/R324) e enganava. Prefira regras com escopo (`.cab-title-foot .x`, `[data-screen='title'] .x`).
- **R346, tecla e som no headless mudo:**
  - o driver aceita `Numpad0`–`Numpad9` além de `Digit0`–`Digit9`;
  - para provar que um som tocou sem ouvir, leia `__rossoCoast.audio().voices` antes e logo depois da tecla: o cue agenda as vozes na hora;
  - a primeira tecla da página também abre o áudio, então as vozes chegam uns 0,9 s depois;
  - `debug('continueState').credits` lê a caixa de créditos em qualquer modo.
- **R344, medidor de desempenho do jogo:** OPTIONS › DEVELOPER liga um medidor (`src/ui/perfOverlay.ts`) com FPS, 1% low e JS por quadro medido em volta de `animate`.
  - Com `?debug`, `debug('perf', nível?, canto?)` liga o medidor sem salvar e devolve as linhas, as estatísticas e o custo das atualizações. Para medir o JS por quadro, isso substitui o embrulho de `requestAnimationFrame` do R293.
  - O cenário `developer` faz o A/B de FPS sem e com o medidor no mesmo ponto (A/B/A/B). Em 1920×1080 as rodadas caem em sequência com e sem o medidor: compare as médias intercaladas, não uma rodada.
  - No MODE SELECT, espere `screen() === 'mode'` antes de andar pelas medalhas: um Enter cedo demais cai na licença.
- **R347–R352, menus com música e créditos:**
  - `__rossoCoast.audio().menu` dá o estado da música dos menus (viva, tocando, cortada, posição, blocos, `starts`, `cuts`); `debug('menuStart')` faz o que o START faz (gasta um crédito e chama o LET'S RACE), `debug('menus', tela)` volta aos menus e `debug('driftTotals')` dá os pontos dos drifts confirmados. O cenário `menu-music` usa os três.
  - O AudioContext do Chrome headless roda (nível de saída medido acima de zero) mesmo com o PC sem nenhum dispositivo de saída de áudio (R350).
  - No título, ← → mudam o GRAPHICS (R351); qualquer outra tecla põe a ficha. Um cenário que pressionava uma seta para "acordar" o áudio no título precisa usar ↑ (que não faz nada ali).
  - Desde o R352 uma ficha é **1 crédito**: a largada do `startRace` gasta a única ficha do título. Cenários que rodam mais de uma corrida ou um CONTINUE precisam de fichas extras pela tecla 1 (`game.press('Digit1')`), como o `continue`.
- **R353, um relógio por lote:** o cenário `drift-calls` mostra 80 frases (40 nos dois lados), cada uma com ~1,5 s de espera. Numa corrida só, o relógio acabou no meio do lote, o HUD saiu e as caixas mediram 0,0,0,0 sem erro nenhum. Lote longo em corrida: uma corrida por parte (`startRace` de novo; com 1 crédito por ficha, o `startRace` põe a ficha dele). Desconfie de medidas zeradas antes de desconfiar do CSS.
- **R353, medir no meio da animação:** uma frase que entra com um soco em `transform: scale` mede errado no começo e no fim. Espere a parte parada (22% a 76% do movimento: 480 ms para as frases de 1,3 s, 700 ms para as de 2 s) e meça com `getBoundingClientRect`. Para os glifos, `document.fonts.check('16px "Dela Gothic One"', texto)` na própria página diz se a fonte cobre o texto.
- **R354, um drift real longo sem `debug`:** o cenário `drift-king` é a receita. O controlador do `title-video`, só do jogador, roda dentro da página a cada `requestAnimationFrame` e chama `__rossoDebug.drive` (sem ida e volta do CDP por quadro): faixa, entrada arcade (volante −0,9 e um toque de freio de 0,2 s), depois a linha de 0,45 com a oscilação de 2,5 s e a integral da velocidade. Na reta da via subterrânea (`underground`, curso `free`, teleporte a 3540 m, entrada a 3660 m, 144 km/h, faixa −3,3) ele segura mais de 12 s de drift, sem batidas e sem trânsito. Assim dá para provar regras de tempo de drift (frases aos 10 s, multiplicador) no jogo de verdade. Anote os elementos do HUD na própria página, quando aparecem, com `getState().driftTime`.
  - Na primeira rodada ele achou um defeito que os testes de unidade não pegavam: duas frases no mesmo passo, e a fila do HUD mostrou a importante 2 s atrasada. Depois de um achado assim, escreva o teste de unidade do caso e confira que ele falha na ordem antiga.
  - Uma frase lateral (`.rh-call`) medida no primeiro quadro ainda está no soco de entrada (−44 px para fora da tela): meça 0,5 s depois. Ela não tem `data-side`; tire o lado do centro da caixa.
- **R357, 404 com a URL:** o driver junta a URL do recurso ao texto do `Log.entryAdded`. Um "Failed to load resource" sem nome agora diz qual arquivo faltou (foi o cartão `ghostline.webp` do CIRCUIT SELECT).
- **R357, onde a captura do `tour` cai:** o `tour` teleporta e segura W por 1,6 s, então a captura fica uns 73 m depois do `--at` a 164 km/h. Para mirar uma cena curta (a entrada de uma estação, um vagão), desconte isso.
- **R357, contato velho depois do teleporte:** um contato da física que sobrevive ao teleporte mostra `scrape true` e batidas falsas no painel de debug. Se o estado de contato não zera no teleporte, o defeito está no `resetCar`, não no cenário.
- **R358, olhar o material de verdade:** num cenário avulso (um `.mjs` fora do projeto, passado ao `run.mjs`), `__rossoDebug.three().scene` dá a cena desenhada. Dá para conferir que o material toon de uma malha tem o mapa certo (imagem, tamanho, `repeat`, anisotropia) antes de culpar a iluminação por uma textura que não aparece.
- **R358, brilho de um chão novo:** o mesmo mapa com outro tom muda muito à noite sob a rampa toon. Compare recortes da região da pista na frente do carro (`sharp().extract`) no mesmo ponto, antes e depois, em vez do quadro inteiro.
