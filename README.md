# MIDNIGHT MIAMI DRIFT

Jogo de corrida arcade em TypeScript, Three.js e Rapier, no espírito das máquinas japonesas de corrida por checkpoints: escolha o circuito, a montadora e o carro, enfrente o trânsito (ou a pista vazia), faça drift e chegue ao fim antes que o tempo acabe.

São **quarenta e sete carros** em **dez categorias** (catorze Ferrari, sete Lamborghini, três McLaren, dois Toyota, dois Mazda, oito Nissan, um Honda, dois Porsche, um táxi e **sete viaturas de polícia**; entre eles os clássicos **166 MM Barchetta** (o spider de 1948), **Dino 246** e **Dino 246 GTS** (a spider targa de 1972), **288 GTO**, **Testarossa**, **512 TR**, **Countach 5000 QV**, **Countach 25th Anniversary** e **Diablo SV**, o **Sprinter Trueno GT-APEX (AE86)**, os **RX-7 FC3S e FD3S**, os **Fairlady Z S30 e 300ZX (Z32)**, os **Skyline GT-R R32 e R34**, os **Silvia K's S13 e S14**, o **180SX**, o **Sileighty**, o **NSX**, o **911 Turbo (930)**, um **Porsche 911 Carrera RS** com pintura de corrida própria e o **Cab 2001**, táxi amarelo da frota fictícia Miami Cab), **três circuitos** (a costa italiana, uma descida de serra japonesa à noite e Miami à meia-noite) e **cinco percursos**, do treino livre sem trânsito ao nível expert. A pista, a física, os desafios, os menus, o logotipo e o HUD são próprios. Os modelos dos carros, os logotipos das fabricantes, parte do cenário, as gravações de áudio e as fontes são assets gratuitos, com créditos e licenças preservados.

(O nome interno do pacote e as chaves `rosso-*` do armazenamento local continuam como antes, para manter recordes e preferências.)

## Jogar localmente

Requisitos: **Node.js 22 ou superior** e um navegador com WebGL2 e aceleração gráfica habilitada. O ZIP já inclui a versão compilada e todos os assets necessários. No Windows, extraia tudo e abra **INICIAR-JOGO.bat**. O navegador abre automaticamente, sem conta ou login.

Também é possível iniciar pelo terminal, sem instalar dependências para jogar:

```bash
node scripts/serve.mjs
```

Abra **http://localhost:8080**. Mantenha o terminal aberto durante a partida e use Ctrl+C para encerrar o servidor local.

Para alterar o código e compilar novamente:

```bash
npm ci
npm run build
npm start
```

Também é possível servir a pasta `dist/` com qualquer servidor de arquivos estáticos. O jogo não precisa de um servidor de aplicação. Bibliotecas, física (WASM embutido), decodificador Draco, modelos, sons e fontes são servidos localmente; nada é baixado de terceiros durante uma partida.

## Controles

Controles **XInput** (Xbox) e **DualSense** (PS5) funcionam pelo Gamepad API do navegador, no **layout do OutRun 2 de Xbox**: gatilhos para acelerar e frear (um toque no freio faz o drift) e os botões X e B para o câmbio. Ao conectar o controle, uma mensagem confirma o modelo e as dicas de botão dos menus passam a mostrar os glifos dele. Todas as colunas funcionam ao mesmo tempo. O preset de teclado e cada tecla podem ser redefinidos no menu de pausa, em **CONTROLES**.

| Ação | Teclado (arcade) | Teclado (WASD) | Xbox (XInput) | PS5 (DualSense) |
| --- | --- | --- | --- | --- |
| Esterçar | ← → | A D | Analógico esquerdo ou D-pad | Analógico esquerdo ou D-pad |
| Acelerar | ↑ ou X | W | RT (analógico) ou A | R2 (analógico) ou ✕ |
| Frear (toque = drift) | ↓ ou Z | S | LT (analógico) | L2 (analógico) |
| Subir marcha (MT) | E ou Shift direito | E | X ou RB | ▢ ou R1 |
| Reduzir marcha (MT) | Q ou Ctrl direito | Q | B ou LB | ○ ou L1 |
| Câmera | C | C | Y ou View | △ ou Create |
| Pausa | Esc ou P | Esc | Menu | Options |
| Toque de drift (atalho opcional) | Espaço | Espaço | — | — |
| Recomeçar | R, com o jogo pausado ou no resultado | | | |

Nos menus: setas, WASD, analógico ou D-pad movem; Enter, A ou ✕ confirmam; Esc, Backspace, B ou ○ voltam; **Q/E, PageUp/PageDown, LB/RB ou L1/R1** trocam a aba de montadora. O mouse também funciona.

## Fluxo da máquina

**PRESS START → licença** (nome do piloto, classe C → S) **→ modo → circuito → percurso → montadora → carro** (e cor) **→ setup** (câmbio AT/MT e faróis; não há mais uma tela só de câmbio) **→ contagem → corrida → GOAL! / TIME UP → resultado**.

A tela de título mostra **só o logotipo**, sobre a estrada vazia à noite (a câmera desliza devagar pela pista), com o HI-SCORE no canto, **INSERT A COIN** piscando no centro e o aviso de marcas (Start toca o som de uma ficha caindo na máquina e marca CREDIT 01); ao fundo da licença, da escolha de modo e das opções, dois carros disputam um duelo de drift em 3D. Os menus seguem a linguagem das máquinas japonesas de corrida (a referência é o visual de *Ridge Racer Type 4* e de *Initial D Arcade Stage 8*, sem copiar arte, logotipos ou textos): títulos finos em itálico largo com selo vermelho, placas creme e âmbar, cronômetro de gabinete e glifos de botão, em tamanhos de tela de gabinete (`src/styles/menu-r4.css`).

Os menus não numeram os itens: o item escolhido fica numa moldura âmbar que **pulsa**, como nas máquinas. Carro e setup têm um **SELECT TIME** no canto: ao zerar, a escolha atual é confirmada sozinha. Confirmar o carro dá uma acelerada no motor do carro escolhido.

Na tela de **montadora**, cada placa mostra o logotipo (ou o nome em letreiro), o país e as miniaturas dos carros. A **seleção de carro** é uma garagem: abas de montadora no alto (**Q/E** ou **LB/RB**), ficha do carro à esquerda (nota geral, barras de velocidade, aceleração, controle e drift, velocidade final, giro de troca e comprimento), o carro **acelerando numa reta** ao centro, a cor à direita e, embaixo, a fileira de cartões de todos os carros. **← →** trocam o carro (passando de uma montadora para a seguinte) e **↑ ↓** trocam a **cor** (cor de fábrica e doze cores; os carros com pintura na textura, como o 911 e o táxi, mantêm a original). A cor escolhida fica salva para cada carro. O modelo detalhado só é baixado quando o carro é escolhido; até lá aparece a versão leve. Nos carros japoneses, no 911 e no táxi, as rodas giram e as dianteiras esterçam.

### Capa de revista e onomatopeias

Ao cruzar a chegada, o jogo **congela o quadro exato** em que você deixou o carro (ângulo do drift, fumaça, lanternas e faróis, sem pose encenada) e o fotografa de um **ângulo sorteado** a cada corrida (de frente, de lado, de três quartos, rente ao chão ou do alto, nunca bem de trás), com o obturador soando. Com a foto, monta uma **capa de revista** antes do resultado: a japonesa **峠王 TOUGE-OH** ou a americana **STREET ANGLE**, ambas inventadas para o jogo. A manchete é sorteada de acordo com a classe do resultado (S a D), e a capa traz pontos, metros em drift, combo e stylish rank. Enter, A ou ✕ (ou 8 segundos) levam ao resultado. Se o tempo acaba antes da chegada, o jogo vai direto ao resultado.

Durante a corrida aparecem, de vez em quando (não em todo momento, uma por vez), **onomatopeias de mangá**: palavras curtas em katakana escritas **de cima para baixo**, numa coluna **levemente na diagonal** (com uma leve curva) em que as letras **crescem conforme sobem**, pequenas junto ao pneu e maiores no alto. Elas **saem do próprio pneu traseiro** (a primeira letra fica sobre ele), do lado para onde a traseira escorrega, curvando para fora do carro, e acompanham o carro. A letra é quadrada e grossa, com contorno duplo de mangá, linhas de foco e um leve tremor. Há mais de oitenta palavras, sorteadas por momento: entrada do drift (キキッ, ズザッ…), troca de lado (ドギャ, グオン…), multiplicador subindo (ゴゴゴ, ドドド…), batidas (ガシャ, ドガッ…), passagens raspando (ヒュン…), troca perfeita (ブォン…) e raspadas no guard rail (ギギギ, ガリガリ…).

## Percursos

Todo percurso atravessa o circuito inteiro. O que muda é o **trânsito**: quantos carros, em que sentido e a que velocidade. Muda também o relógio. Os tempos abaixo são os da costa; a serra e Miami ajustam o relógio ao tamanho dos trechos. A **serra é uma rota só de drift: não tem trânsito em nenhum percurso**, e os desafios de trânsito não aparecem nela.

| | Percurso | Nível | Trânsito | Sentido | Tempo inicial · por checkpoint |
| --- | --- | --- | --- | --- | --- |
| F | STRADA LIBERA | Treino livre · 練習 | **Nenhum** | — | 120 s · +90 s |
| A | DOMENICA | Iniciante · 初級 | Leve (12 carros) | Mão única | 100 s · +75 s |
| B | ORA DI PUNTA | Intermediário · 中級 | Pesado (26) | Mão única | 98 s · +72 s |
| C | DOPPIO SENSO | Avançado · 上級 | Médio (28) | **Mão dupla** | 98 s · +72 s |
| D | CONTROMANO | Expert · 超級 | Intenso (36), contramão mais rápida | **Mão dupla** | 96 s · +70 s |

No **STRADA LIBERA** a pista fica vazia: serve para treinar o traçado e os drifts, e os desafios de trânsito não aparecem. Nos percursos de **mão dupla**, as faixas da esquerda vêm de frente (faixa central amarela dupla na pista, faróis acesos à noite). Passar raspando num carro que vem de frente vale **HEAD-ON DODGE**, e andar na contramão acima de 150 km/h rende **WRONG WAY** a cada 3 segundos. Uma batida de frente custa caro.

## Circuitos

| Circuito | Extensão | Pista | Cenário |
| --- | --- | --- | --- |
| **COSTA ROSSA** · コスタ・ロッサ | 17,5 km, 5 trechos | 4 faixas, 16 m | Costa italiana: mar, ilhas, palmeiras e falésias. À noite. |
| **TSUKIMI TOUGE** · 月見峠ダウンヒル | 8 km, 4 trechos, 324 m de descida | 2 faixas, 11 m, faixa dupla amarela | Serra japonesa à noite: pinheiros, paredões, refletores, placas de grampo, postes, santuários, máquina de bebidas no cume e o lago na chegada. Sequência de cinco grampos no trecho 2. |
| **MIDNIGHT MIAMI** · ミッドナイト・マイアミ | 15 km, 5 trechos | 4 faixas, 16 m | Ocean Drive com hotéis art déco e néon, a ponte MacArthur, os arranha-céus de Brickell, a ponte Rickenbacker e Key Biscayne. À noite. |

Trechos da serra: Tsukimi Summit, Hairpin Alley, Shirakaba Forest e Mizuumi Finish. Trechos de Miami: Ocean Drive, MacArthur Causeway, Brickell Skyline, Rickenbacker Bridge e Key Biscayne. Na descida, a gravidade acelera o carro; freie antes dos grampos e contorne de lado.

Cada circuito tem **dois túneis** (`src/world/tunnels.ts`): na costa, a Galleria San Rocco (trecho 2) e a Galleria del Capo (trecho 4); na serra, o Shirakaba Tunnel e o Kohan Tunnel; em Miami, o Bayfront Tunnel e o Brickell Underpass. A boca tem moldura de concreto e placa com o nome e a extensão; nas estradas de montanha, um morro cobre o túnel. Lá dentro: paredes de azulejo com uma faixa na cor do circuito, abóbada escura, **duas fileiras de luz de sódio a cada 4 m** que passam em sequência sobre o carro, poças de luz laranja na pista e nas paredes, olhos-de-gato âmbar, a luz da lua cortada e **reverberação** no motor e nos efeitos.

### Costa Rossa

| Trecho | Distância | Paisagem |
| --- | --- | --- |
| 1 · Riviera Azzurra | 0–3,5 km | Costa de palmeiras |
| 2 · Passo del Sole | 3,5–7 km | Serra com pinheiros, até 60 m de altitude |
| 3 · Costa Dorata | 7–10,5 km | Costa dourada |
| 4 · Scogliera del Vento | 10,5–14 km | Estrada nas falésias, curvas mais fechadas |
| 5 · Capo Rosso | 14–17,5 km | Curvas longas e rápidas até a chegada no cabo |

**Todas as fases são noturnas** (lua, postes e faróis); não há escolha de horário. Cada desafio concluído vale **4 segundos** e pontos. Bater no trânsito desconta **2 segundos**, e no guard rail, **1 segundo**. Uma batida no guard rail solta, no estilo de *Burnout*, uma chuva de faíscas ao longo do trilho, pedaços da carroceria (na cor do carro), do plástico e do vidro quicando na pista, poeira, um clarão em estrela e um pulso de luz que ilumina o trilho e o carro, com tremor de câmera, um clarão na tela do lado da batida e, nas batidas fortes, um instante em câmera lenta. Raspar no trilho mantém um jato de faíscas e uma luz piscando no ponto de contato.

**Som do guard rail:** cada batida faz o trilho de aço ressoar (parciais metálicos inarmônicos, mais fortes quanto mais forte a batida), com um estalo e um baque grave, do lado do trilho atingido. Raspando, o rangido metálico vem do lado do trilho, junto com o chiado das faíscas e uma pancada a cada poste (de 5 em 5 m), cada vez mais rápida com a velocidade; um toque leve já soa como uma batidinha no aço.

### Velocidade, luz e som

- **Rastro das lanternas** (*tail light trails*): acima de cerca de 225 km/h, com o acelerador no fundo, as lanternas traseiras deixam rastros vermelhos curtos, cheios a 320 km/h. O rastro segue a trajetória (curva junto no drift), tem comprimento limitado e some ao frear ou bater (`src/render/lightTrails.ts`).
- **Optical flow:** zebras e faixas curtas, refletores olho-de-gato a cada 10 m nos postes do guard rail (âmbar à esquerda, branco à direita, acesos à noite), postes de luz e as luzes dos túneis passando rente ao carro.
- **Tranco na troca de marcha** (*gear shift kick*), como nos Need for Speed mais arcade: a câmera dá um pequeno tranco a cada troca, para trás e para cima ao subir a marcha (maior na troca perfeita), para a frente ao reduzir, e assenta em menos de meio segundo.
- **Fisheye dinâmico:** distorção em barril que começa a 120 km/h e cresce até 340 km/h, sutil no centro e mais forte nos cantos (mais suave na câmera de para-choque).
- **Efeitos sonoros:** vento proporcional à velocidade (gravação mais um sopro sintetizado com rajadas), **Doppler** ao passar pelos carros do trânsito (o ronco e o rolar dos pneus deles descem de tom na passagem), **assobio progressivo do turbo** (enche com atraso e esvazia ao aliviar), **turbo flutter** (o "tu-tu-tu" da descarga de pressão ao soltar o acelerador com pressão alta), **whine da transmissão** em giro alto, **reverberação nos túneis**, **grave** acima de cerca de 270 km/h e **whoosh** com chiado de ar no impulso da troca perfeita.

## Como fazer drift

Como no OutRun 2: sem freio de mão, o drift sai da técnica. Entre na curva acima de **75 km/h**, esterçando, e:

1. **Toque no freio** com o acelerador pressionado (ou volte a acelerar em até 0,65 s). Segurar o freio por mais de 0,2 s é frenagem, não drift.
2. **Troca rápida (MT):** reduza e volte a subir a marcha, **Q → E, em até 0,45 s**. É a entrada mais forte, não perde velocidade e serve para trocar o drift de lado mantendo o combo.
3. **Redução e acelerador (MT):** reduza, esterce e acelere em até 0,75 s.
4. **Espaço:** atalho de toque (a tecla pode ser trocada em CONTROLES).

Mantenha o acelerador: mais volante para dentro abre o ângulo, menos volante fecha. O carro desenha a curva de lado quase sem perder velocidade. Para sair, volte o volante ao centro ou contraesterce. Saia limpo para confirmar os pontos; uma batida perde o combo ainda não confirmado.

Os efeitos crescem com o tempo de drift, sem degraus:

- **Fumaça:** começa rala (cerca de um quinto) e engrossa até a nuvem cheia em uns 3,5 s; ao endireitar, afina em pouco mais de 1 s.
- **Calor dos pneus** (só o seu carro, na corrida): num drift longo os pneus esquentam aos poucos. Primeiro saem **faíscas**, depois **pequenas labaredas** e, no fim, o **fogo** completo, em cerca de 15 s a ×1 (mais rápido com multiplicador e stylish rank altos). Ao sair do drift o fogo continua queimando, cada vez menor, por uns 4 s.
- **Marcas de pneu** no estilo de *Initial D*: faixas contínuas de borracha preta, de bordas suaves e com sulcos, que escurecem conforme o drift dura e **ficam na pista**. Elas aparecem também em frenagens fortes, e as rodas da frente deixam faixas mais fracas em ângulos grandes. À noite a borracha tem um leve brilho de lua, visto de longe. Dá para vê-las atrás dos carros no duelo do título, na foto da chegada, com a câmera ALTA e nas curvas.

A F40 é a mais arisca (passa do ângulo), a 458 Italia a mais equilibrada e a Aventador SVJ pesada e veloz. Os outros carros partem desses três temperamentos (`src/physics/handling.ts`):

- **Ariscos:** F430, F1 LM, Elva, 288 GTO, Dino 246 e Dino 246 GTS, 166 MM Barchetta, 911 Carrera RS, 911 Turbo (930), RX-7 FC3S e FD3S, Fairlady Z S30, Silvia S14, 180SX e Sileighty.
- **Equilibrados:** 488 Pista, SF90 XX, Roma, Testarossa, 512 TR, Huracán EVO, Temerario, 570S, 300ZX e NSX.
- **Pesados:** 812 Superfast, 12Cilindri, Revuelto, os dois Countach, Diablo SV, Skyline GT-R R32, Cab 2001 e as viaturas antigas.

A SF90 XX e a Revuelto aceleram mais forte; a F1 LM tem a maior velocidade final. O 911, leve e de motor traseiro, pendula nas curvas: entra de lado com um toque e pede correção cedo. O táxi é pesado e macio, escorrega muito e segura drifts longos.

## Pontuação

Drifts, passagens raspando no trânsito, vácuo, velocidade máxima e checkpoints alimentam uma **corrente de skills** com multiplicador e um medidor de estilo de D a SSS. A corrente é confirmada quando você fica alguns segundos sem novas skills, e uma batida a perde. Além das entradas e trocas de lado, cada drift pode render **técnicas**: ANGLE KING (ângulo muito aberto por um tempo), STRAIGHT-LINE DRIFT (de lado numa reta), HAIRPIN HERO (num grampo), SWEEPER (numa curva longa), DOWNHILL DRIFT (em descida), APEX KISS (raspando a parte de dentro da curva), BULLET ENTRY (entrada acima de 230 km/h), FEINT (trocar de lado logo após a entrada), MANJI SWING (três trocas de lado em 4 s) e CLEAN EXIT (sair de um drift grande sem raspar). Os elogios na tela (SWEET!, MIDNIGHT MAGIC!, TOUGE LEGEND!…) são sorteados entre cerca de sessenta frases, em três níveis.

No HUD, **TIME** e **SCORE** usam a mesma fonte de sete segmentos da tela de resultado. O aviso de **CHECKPOINT** e os segundos ganhos aparecem num cartão pequeno à direita, abaixo do ranking, no lugar da seta da próxima curva, e somem em poucos segundos.

A tela de resultado mostra o **melhor stylish rank** alcançado na corrida, com a letra e o nome na cor do rank (por exemplo, SSS · SUPREME SIDEWAYS STYLE!!!).

### Classificação do resultado

| Classe | Requisitos (rota completa) |
| --- | --- |
| S | Chegar com 30.000 pontos, 3.300 m em drift, 10 desafios e no máximo 5 colisões. |
| A | Chegar com 15.000 pontos, 2.000 m em drift e 7 desafios. |
| B | Chegar com 6.000 pontos, 850 m em drift e 3 desafios. |
| C | Chegar sem cumprir os requisitos acima. |
| D | Tempo esgotado antes da chegada. |

A **classe da licença** sobe com o seu recorde: B a partir de 25.000 pontos, A a partir de 60.000 e S a partir de 100.000.

## Carros e trocas de marcha

Os valores abaixo são os **alvos implementados no jogo**, em km/h. As velocidades de troca e a resposta dos carros foram ajustadas para a mecânica arcade; não são recomendações para dirigir os veículos reais.

| Carro | Marchas | Limite no jogo | 1ª → 2ª | 2ª → 3ª | 3ª → 4ª | 4ª → 5ª | 5ª → 6ª | 6ª → 7ª | 7ª → 8ª |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ferrari F40 | 5 | 324 | 78 | 126 | 179 | 239 | — | — | — |
| Ferrari Testarossa | 5 | 302 | 84 | 134 | 188 | 246 | — | — | — |
| Ferrari 512 TR | 5 | 308 | 86 | 138 | 192 | 250 | — | — | — |
| Ferrari 288 GTO | 5 | 306 | 80 | 128 | 182 | 242 | — | — | — |
| Ferrari Dino 246 | 5 | 290 | 82 | 130 | 182 | 236 | — | — | — |
| Ferrari Dino 246 GTS | 5 | 287 | 82 | 129 | 180 | 234 | — | — | — |
| Ferrari 166 MM Barchetta | 5 | 270 | 70 | 112 | 160 | 214 | — | — | — |
| Ferrari 458 Italia | 7 | 325 | 74 | 108 | 145 | 189 | 236 | 286 | — |
| Ferrari F430 | 6 | 315 | 78 | 119 | 166 | 220 | 277 | — | — |
| Ferrari 488 Pista | 7 | 335 | 76 | 111 | 149 | 195 | 243 | 295 | — |
| Ferrari 812 Superfast | 7 | 340 | 78 | 113 | 152 | 198 | 247 | 299 | — |
| Ferrari SF90 XX | 8 | 330 | 70 | 100 | 131 | 166 | 206 | 247 | 290 |
| Ferrari 12Cilindri | 8 | 340 | 72 | 103 | 135 | 171 | 212 | 254 | 299 |
| Ferrari Roma | 8 | 320 | 68 | 97 | 127 | 161 | 199 | 239 | 282 |
| Lamborghini Aventador SVJ | 7 | 350 | 80 | 124 | 171 | 218 | 269 | 312 | — |
| Lamborghini Countach 25th Anniversary | 5 | 304 | 84 | 134 | 188 | 246 | — | — | — |
| Lamborghini Countach 5000 QV | 5 | 300 | 84 | 134 | 188 | 246 | — | — | — |
| Lamborghini Diablo SV | 5 | 318 | 88 | 142 | 198 | 258 | — | — | — |
| Lamborghini Huracán EVO | 7 | 325 | 74 | 108 | 145 | 189 | 236 | 286 | — |
| Lamborghini Revuelto | 8 | 350 | 74 | 106 | 139 | 176 | 218 | 262 | 308 |
| Lamborghini Temerario | 8 | 343 | 73 | 104 | 136 | 173 | 214 | 257 | 302 |
| McLaren F1 LM | 6 | 355 | 88 | 134 | 187 | 248 | 312 | — | — |
| McLaren 570S | 7 | 328 | 75 | 109 | 146 | 191 | 238 | 289 | — |
| McLaren Elva | 7 | 326 | 74 | 108 | 145 | 190 | 237 | 287 | — |
| Toyota Sprinter Trueno GT-APEX (AE86) | 5 | 292 | 72 | 116 | 165 | 222 | — | — | — |
| Toyota Supra RZ | 6 | 318 | 80 | 126 | 176 | 232 | 284 | — | — |
| Mazda Savanna RX-7 (FC3S) | 5 | 296 | 74 | 120 | 170 | 226 | — | — | — |
| Mazda RX-7 Type R (FD3S) | 5 | 306 | 78 | 124 | 174 | 232 | — | — | — |
| Nissan Fairlady Z (S30) | 5 | 286 | 72 | 116 | 164 | 220 | — | — | — |
| Nissan Skyline GT-R (R32) | 5 | 308 | 80 | 126 | 176 | 234 | — | — | — |
| Nissan Skyline GT-R (R34) | 6 | 312 | 78 | 122 | 170 | 224 | 276 | — | — |
| Nissan Silvia K's (S13) | 5 | 298 | 74 | 120 | 170 | 228 | — | — | — |
| Nissan Silvia K's (S14) | 5 | 300 | 76 | 122 | 172 | 230 | — | — | — |
| Nissan 180SX Type X | 5 | 296 | 74 | 120 | 170 | 226 | — | — | — |
| Nissan Sileighty | 5 | 298 | 74 | 120 | 170 | 228 | — | — | — |
| Nissan Fairlady Z 300ZX (Z32) | 5 | 310 | 80 | 128 | 180 | 238 | — | — | — |
| Honda NSX (NA1) | 5 | 310 | 80 | 128 | 180 | 238 | — | — | — |
| Porsche 911 Carrera RS | 5 | 300 | 76 | 122 | 172 | 232 | — | — | — |
| Porsche 911 Turbo (930) | 4 | 296 | 86 | 142 | 204 | — | — | — | — |
| Miami Cab 2001 (táxi) | 4 | 290 | 92 | 158 | 224 | — | — | — | — |
| Police Fairheaven LT '80 | 4 | 290 | 90 | 156 | 222 | — | — | — | — |
| Police Negotiator '80 | 4 | 292 | 92 | 158 | 224 | — | — | — | — |
| Police Phoenix 455 '71 | 4 | 300 | 96 | 160 | 228 | — | — | — | — |
| Police Crown Victoria '98 | 4 | 294 | 92 | 158 | 224 | — | — | — | — |
| Police Thunderbolt '96 | 4 | 298 | 94 | 160 | 226 | — | — | — | — |
| Police Urban '10 Enforcer | 5 | 302 | 82 | 130 | 184 | 244 | — | — | — |
| Police Saba V12 '95 | 6 | 305 | 76 | 122 | 170 | 222 | 270 | — | — |

Os clássicos, os japoneses, o 911, o táxi e as viaturas usam números de "arcade spec": rápidos o bastante para o relógio de todos os circuitos. O AE86 e o Silvia S13 são leves e soltam a traseira com facilidade; o Skyline, de tração integral, segura mais e pede mais força para sair de lado. Entre os clássicos, o 288 GTO (leve e turbo) e a pequena Dino 246 (V6, 1.080 kg) são os mais ariscos, a Testarossa e a 512 TR (largas, boxer de doze) são estáveis, e os dois Countach e o Diablo SV são pesados atrás. A Diablo SV tem a pintura amarela original com os grafismos SV, fixa na garagem. As viaturas são sedãs americanos longos e macios: escorregam muito e seguram drifts longos; a Urban '10 e a Saba V12, mais modernas, seguram mais.

Os japoneses dos anos 70 a 90 seguem o mesmo espírito: os dois RX-7 têm motor rotativo (zumbido liso, giro alto, assobio de turbo e flutter), o Fairlady Z S30 é um seis em linha aspirado clássico, o Silvia S14, o 180SX e o Sileighty são turbo de quatro cilindros leves e fáceis de jogar de lado, o Skyline R32 tem tração integral e segura mais, o 300ZX é biturbo e estável, e o NSX (V6 aspirado, central) gira alto e é equilibrado. A 166 MM Barchetta, o spider de 1948, é a mais leve de todas (820 kg) e a mais lenta no fim da reta, e o 911 Turbo (930) tem só quatro marchas e entra de lado com facilidade.

### Polícia · パトカー

A oitava placa da seleção de montadora, **POLICE**, reúne sete viaturas numa categoria própria: Fairheaven LT '80, Negotiator '80, Phoenix 455 '71, Crown Victoria '98, Thunderbolt '96, Urban '10 Enforcer e Saba V12 '95. As pinturas são genéricas ("POLICE", números inventados, selos ilegíveis), sem nenhum órgão policial real; Fairheaven, Negotiator, Phoenix, Thunderbolt, Urban e Saba são marcas fictícias do autor dos modelos. A pintura é fixa (faz parte da textura), como no táxi e no 911. O táxi e as viaturas V8 usam um som de V8 americano de virabrequim cruzado, mais grave e irregular.

No **AT**, as trocas seguem o mapa de cada carro. No **MT**, a marcha limita a velocidade, trocas antecipadas reduzem a aceleração e a troca no ponto certo (o painel pisca) dá um pequeno impulso e pontos. As referências dos modelos reais e a origem dos modelos 3D estão em [docs/assets.md](docs/assets.md).

## Desenvolver e verificar

```bash
npm run typecheck
npm test
npm run build
```

| Comando | Finalidade |
| --- | --- |
| `npm ci` | Instala as versões registradas em `package-lock.json`. |
| `npm run typecheck` | Verifica os tipos com TypeScript. |
| `npm test` | Executa os testes com o runner nativo do Node e tsx (regras, pista, entrada, física com Rapier, trânsito, skills). |
| `npm run build` | Gera o JavaScript de produção e copia HTML, CSS e assets para `dist/`. |
| `npm start` | Serve a versão compilada em http://localhost:8080. |

Com `?debug` na URL, um painel mostra a telemetria do drift (ângulo, alvo, fase, taxa de guinada) para afinar `src/physics/handling.ts` no navegador, e `window.__rossoDebug.teleport(distância, km/h)` leva o carro a qualquer ponto da pista (túneis, cenário). `?model=legacy` usa o modelo antigo, sem Rapier.

### Memória

O que sai de uso é liberado, na GPU e na memória do navegador (`src/render/dispose.ts`):

- **Modelos detalhados dos carros:** na garagem ficam carregados só o carro em exibição e os vizinhos que estão sendo preparados (no máximo cinco); numa corrida, só o carro do jogador. Os outros devolvem geometria e texturas (inclusive as imagens decodificadas) e são esquecidos; voltar a um deles baixa o modelo de novo. As versões leves (trânsito e miniaturas) ficam sempre.
- **Troca de circuito:** o cenário antigo é descartado inteiro, e o cache de materiais cel-shading e as listas de renderização deixam de segurar seus objetos.
- **Rival do duelo e miniaturas:** os materiais próprios saem do cache quando não são mais usados.
- **Áudio:** as gravações de motor decodificadas ficam só para o carro atual; as dos outros carros são soltas e voltam a ser carregadas quando um carro precisa delas. Sons de interface, efeitos e os trechos de acelerada da seleção de carro ficam sempre carregados.

Com `?debug`, `window.__rossoCoast.getState().renderer.memory` mostra geometrias e texturas vivas na GPU, quantos modelos detalhados estão carregados e o tamanho do cache de materiais.

### Organização

| Caminho | Conteúdo |
| --- | --- |
| `src/main.ts` | Laço principal, integração das telas, entrada, áudio e renderização. |
| `src/game.ts` | Regras: carros, câmbio, drift, desafios, checkpoints, cronômetro e classificação. |
| `src/circuits.ts` | Os três circuitos: trechos, pista, faixas, relógio e escala de trânsito. |
| `src/stages.ts`, `src/courses.ts` | Trechos do circuito ativo e os cinco percursos (trânsito e relógio). |
| `src/paints.ts` | Paleta de cores da seleção de carro. |
| `src/track.ts` | Geometria da pista (curva, elevação, projeção mundo → pista), sem DOM. |
| `src/traffic.ts` | Trânsito com seed, nos dois sentidos, no passo fixo. |
| `src/physics/` | Rapier: corpo do carro, guard rails, diretor de drift e parâmetros por carro. |
| `src/skills.ts` | Corrente de skills e medidor de estilo. |
| `src/world.ts`, `src/world/` | Estrada, portais, túneis (`tunnels.ts`) e um tema por circuito (costa, serra, Miami): terreno, céu, água e cenário. |
| `src/renderer.ts`, `src/render/` | Carros, trânsito, câmeras (com o tranco de troca), cel-shading, pós-processamento (desfoque radial e fisheye), rastro das lanternas, efeitos, sol e atmosfera. |
| `src/audio.ts`, `src/audio/` | Motor híbrido (gravações + síntese, turbo, flutter, whine), efeitos (guard rail, Doppler, vento, grave, nitro), mixer com reverb de túnel, sons de menu e Coast FM. |
| `src/ui/` | Menus arcade, HUD, pausa, resultado, capa de revista (`coverShot.ts`) e onomatopeias (`onomatopoeia.ts`). |
| `src/styles/` | CSS legível por tela. |
| `tests/` | Testes de comportamento. |
| `scripts/` | Build, servidor local, download e preparação dos assets. |
| `dist/assets/` | Assets de produção, créditos e textos de licença. |
| `docs/` | Física, origem dos assets, créditos e verificação. |

A pasta `dist/assets/` faz parte dos arquivos do projeto e o build preserva seu conteúdo. Para publicar em um host estático, envie **todo o conteúdo de `dist/`** após o build.

## Créditos

Créditos completos: [docs/credits.md](docs/credits.md). Índice de licenças: [LICENSES.md](LICENSES.md). Uma cópia legível acompanha a distribuição em `dist/assets/CREDITS.txt`.

- Carros: Black Snow; vicent091036; BlackCube, com contribuições de 3Duae e ultramirage10; Ddiaz Design; Galaxy Car Showroom; Harsh Palan; Ajay Gawde; Martin Trafas (Supra, via o projeto redline-web). Licença CC BY 4.0. Philipp Busse (Porsche 911, CC BY 4.0, repintado com uma pintura de corrida própria do jogo, sem logotipos). Lexyc16 (Skyline GT-R R34 e, via o conjunto Objaverse, Sprinter Trueno AE86, RX-7 FC3S e FD3S, Fairlady Z S30, Skyline GT-R R32, Silvia S14, 180SX, Sileighty, 300ZX Z32, NSX e 911 Turbo 930), SantyFrow (Ferrari 166 MM Barchetta, via Objaverse), bagged_ls (Silvia S13, via o projeto mklgame), 8sianDude (táxi Crown Victoria 2001, com um emblema próprio “MIAMI CAB” no lugar do logotipo de uma empresa real), Flamestroke (Testarossa), Randomness (288 GTO), SINNIK (Countach 1989), Pajac14 (Dino 246), anathlyst (Diablo SV), Daniel Zhabotinsky (viaturas Fairheaven, Negotiator, Phoenix, Thunderbolt, Urban e Saba) e Mateusz Woliński (viatura Crown Victoria), todos CC BY 4.0.
- Logotipos das fabricantes: Wikimedia Commons, domínio público (marcas registradas dos titulares). Toyota, Mazda, Nissan, Honda, Porsche, Miami Cab e Police aparecem só com o nome, em letreiro próprio. As pinturas das viaturas são genéricas, sem órgão policial real.
- Cenário: Kenney e Quaternius, CC0 1.0. Poly Pizza, CC BY 3.0: “Telephone pole” (Poly by Google), “Japanese Stone Lamp” (Flopsi), “Torii Gate” (Hattie Stroud), “Low poly vending machine” (Anastasiia Ku) e “Lifeguard Tower” (Daniel Doran).
- Áudio: gravações CC0 (Freesound, OpenGameArt, Kenney). “Car tire squeal skid loop”, por audible-edge (Tom Haigh), loop de qubodup, CC BY 3.0.
- Three.js: autores do Three.js, MIT. Rapier: Dimforge, Apache 2.0. Draco: Google, Apache 2.0.
- Fontes: Barlow e Barlow Condensed (The Barlow Project Authors), Saira (The Saira Project Authors), Dela Gothic One (artakana), Yuji Syuku (Kinuta Font Factory), Shippori Mincho B1 (FONTDASU) e DSEG7 (keshikan), todas SIL Open Font License 1.1.

All trademarks and copyrights associated with the manufacturers, cars, models, trade names, brands and visual images depicted in this game are the property of their respective owners. Ferrari, Lamborghini, McLaren, Toyota, Mazda, Nissan, Honda, Porsche, Ford, seus logotipos e os nomes dos veículos (Testarossa, Countach, Skyline, Silvia, RX-7, Fairlady Z, NSX, Crown Victoria e outros) pertencem aos respectivos titulares; não há vínculo com as fabricantes nem com os jogos de arcade usados como referência de estilo.
