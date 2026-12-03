# Verificação

## Automática

- Compilação estática com esbuild e verificação estrita dos tipos TypeScript (`npm run typecheck`, `npm run build`).
- **Testes automatizados** (`npm test`), que cobrem:
  - Regras: câmbio, limitador, trocas, pontuação, colisões, desafios, checkpoints, chegada e fim do tempo. Os cinco trechos, o relógio de cada percurso e a classificação.
  - Pista: referencial (direita = forward × up), curvas, projeção mundo → pista e cenário no lugar.
  - Entrada: teclado (duas colunas), gamepad, toque, rampa de volante e redefinição de teclas.
  - Física com Rapier:
    - Direção na tela e troca de faixa.
    - Drift de freio, troca rápida Q → E e transferência de lado.
    - Saída do drift, guard rail a 350 km/h e CCD a 97 m/s.
    - Trânsito, determinismo e fuzz com 200 roteiros.
  - Trânsito: seed, reciclagem e mão dupla (contramão nas faixas da esquerda, near miss sem contar ultrapassagem, batida de frente).
  - Skills: corrente, ranks de estilo, HEAD-ON DODGE e WRONG WAY. O melhor stylish rank da corrida sobrevive à perda da corrente.
  - Garagem: 21 carros de sete montadoras, cada um com física própria, som de motor e os dois arquivos de modelo (detalhado e leve) em glTF binário. Nos quatro japoneses, os nós `rc_wheel_FL/FR/RL/RR` e o material `rc_paint` existem nos dois arquivos; o 911 e o táxi têm pintura fixa e os quatro nós de roda nos dois arquivos. Os títulos não repetem a palavra comum à marca e ao nome ("Miami Cab 78").
  - Circuitos: os três são contínuos e não se cruzam; a serra desce mais de 200 m com 2 faixas, Miami tem 4; `selectCircuit` troca trechos, extensão, perfil e faixas (e um id desconhecido volta à costa); o percurso livre tem 0 carros e o maior tempo; a serra não tem trânsito em nenhum percurso; a paleta de cores valida as escolhas.
  - Interpolação do passo fixo com taxas de quadro irregulares.
  - Velocidade, túneis e som (`tests/speed-effects.test.ts`): dois túneis por circuito, longe dos portais de checkpoint, da largada e da chegada; `tunnelAt` sobe na boca do túnel e chega a 1 lá dentro; o cenário fica fora dos túneis e do morro, mas o guard rail e os refletores ficam; o rastro das lanternas só aparece em velocidade muito alta com o acelerador no fundo, tem comprimento limitado e some ao frear; o tranco de troca de marcha vai para cima ao subir (maior na troca perfeita), para baixo ao reduzir, e assenta em menos de um segundo; o fisheye é sutil; Doppler, grave, whine e os parciais inarmônicos do guard rail; a resposta ao impulso do reverb de túnel tem reflexões iniciais, cauda que decai e é estéreo.
  - Carros (`tests/cars.test.ts`): 47 carros em 10 montadoras (14 Ferrari, com a Dino 246 GTS), rodas e pintura `rc_paint` nos modelos novos, o AE86 sem o letreiro de loja e com crédito a Lexyc16, um crédito por carro.
- Verificação numérica da pista: 17,5 km. Raio mínimo de ~243 m (Passo del Sole) e ~260 m nas falésias. Rampa máxima de 6,7%.

## No navegador (Chrome headless com SwiftShader, 1280×720)

Fluxo completo dirigido por teclado via DevTools Protocol, sem erros no console:

- Título, licença, modo, **seleção de percurso com os quatro níveis** (diagrama animado das faixas, rota com os cinco trechos), carro, câmbio, setup, corrida, GOAL e resultado.
- Corrida no percurso **CONTROMANO** à noite:
  - 36 carros, 18 na contramão.
  - Faróis acesos nos carros que vêm de frente.
  - HEAD-ON DODGE ao passar raspando.
  - Batida ao entrar na contramão.
- Corrida no **DOPPIO SENSO** de dia, com a faixa central amarela dupla, e tela de resultado sem o HUD por trás.
- HUD com "STAGE 1/5" e "17,5 KM".
- **Seleção de carro** percorrendo os 15 carros, de dia: cada modelo aparece parado no showroom, em vista 3/4 levemente de frente e com o nariz para a câmera (a orientação de cada modelo novo foi conferida assim). Os logotipos das fabricantes aparecem nas placas dos cartões, sem nenhum erro 404.
- Corrida com a McLaren F1 LM no DOPPIO SENSO e tela de resultado com o **BEST STYLISH RANK** (SSS, via `__rossoDebug.finish(true, 6)`).

### Midnight Miami Drift (circuitos, montadoras, cores)

Duas rodadas pelo mesmo protocolo, sem erros no console:

- Tela de título com o logotipo próprio, a via expressa ao entardecer, S/N e relógio no canto, FREE PLAY e o aviso de marcas; as fontes Yuji Syuku e Shippori Mincho B1 carregadas.
- Seleção de circuito (costa, serra, Miami) com mapa e perfil de elevação; percurso livre na serra (diagrama de 2 faixas, 98 s); seleção de montadora (Toyota e Nissan com letreiro próprio); AE86 na roleta em arco.
- Troca de cor com ← → (ARANCIO salva em `rosso-car-colors`); Skyline R34 e 180SX em Miami.
- Corrida na serra à noite com o AE86 e corrida em Miami com o R34; rodas girando e dianteiras esterçando.
- Ajustes conferidos depois da primeira rodada: títulos em uma linha, barra de etapas cabendo com o SELECT TIME, nomes longos reduzidos, mapa da costa na horizontal, reflexo do showroom mais fraco e nenhum desafio de trânsito no percurso livre.

### Menus R4, capa de revista, onomatopeias, 911 e táxi

Quatro rodadas pelo mesmo protocolo (`?debug`), sem erros no console:

- Título com o duelo de drift em 3D (F40 contra AE86, com fumaça) atrás do logotipo; modo, circuito, percurso, montadora, carro, câmbio e setup no visual R4, com as dicas de botão do teclado.
- Seleção de montadora com as **sete** placas numa linha (letreiros de Toyota, Nissan, Porsche e Miami Cab inteiros) e garagem da seleção de carro: abas (troca para Lamborghini com E), ficha com nota e barras, fileira de cartões centrada no carro escolhido, troca de cor com ↑ ↓ e de carro com ← → (do 911 ao táxi, `car "miami-cab"`).
- 911 Carrera RS: pintura branca, verde e vermelha visível no showroom, na miniatura e na corrida; drift de freio a 46° com fumaça.
- Táxi: no primeiro teste o carro media 2,18 m de altura e saía do quadro no showroom. A carroceria foi baixada para 78% (rodas intactas, 1,78 m) e a câmera do showroom recua para carros altos; depois disso, carro inteiro no quadro e drift de 48° na corrida, com "MIAMI CAB 78" no HUD.
- Capa na chegada (`__rossoDebug.finish(true, 4)` logo depois de um drift): no primeiro teste a fumaça do drift e a fumaça encenada da pose cobriam a foto. Agora a fumaça do drift é apagada ao montar a pose e os puffs encenados rolam para longe da câmera, como fundo; capas 峠王 TOUGE-OH (911) e STREET ANGLE conferidas, com o carro nítido, seguidas do resultado.
- Onomatopeias via `__rossoDebug.sfx(kind, side)`: palavra em pincel que surge, treme e some, fora da caixa de missão.
- Fontes japonesas reduzidas de novo: os 252 caracteres japoneses usados em `src/` existem nos três subconjuntos (Yuji Syuku, Shippori Mincho B1, Dela Gothic One).

### Garagem sem flicker, foto do goal, onomatopeias verticais, HUD e menus sem números

Rodadas no Chrome headless (SwiftShader, `?debug`), sem erros no console; `npx tsc --noEmit`, `npm test` (99/99) e `npm run build` limpos:

- **Seleção de carro sem flicker:** a troca de carro não reinicia a cena nem pisca a versão leve. Os shaders, as texturas e a geometria dos carros vizinhos (±1 e ±2) são preparados em segundo plano, em fatias de 3 ms por quadro. No headless, o pior quadro da primeira visita a um carro caiu de 250–770 ms para cerca de 60–200 ms, e as revisitas ficam em 40–60 ms (o quadro mediano do SwiftShader já é de 40 ms; numa GPU real os números são bem menores). Corrigido também um erro do three.js r182 (`readPixels: PIXEL_PACK buffer should not be bound`, que deixava miniaturas em branco).
- **Foto do goal:** `__rossoDebug.finish(true, 5, true)` no meio de um drift. A foto mostra o carro exatamente como estava (ângulo, parede de fumaça, lanternas), de um ângulo sorteado a cada corrida; o ângulo nunca é bem de trás e a câmera fica dentro dos guard rails.
- **Onomatopeias** (`__rossoDebug.sfx(kind, side)`): palavra curta em coluna vertical, levemente inclinada, saindo de cima do pneu traseiro do lado escolhido e acompanhando o carro, com contorno de mangá e tremor. Nas câmeras de para-choque e capô, onde o carro fica oculto, o código põe a palavra num canto baixo do mesmo lado (não fotografado).
- **Título:** sem o texto verde no canto; INSERT A COIN centralizado e piscando (sequência de quadros conferida); Start toca a ficha caindo e marca CREDIT 01.
- **Menus:** modo, circuito, percurso, montadora, carro, câmbio e setup sem números de item; moldura âmbar pulsando no item escolhido. Na tela de câmbio, o cartão escolhido (erguido e com brilho) era cortado no topo pela animação de entrada; a área do recorte foi ampliada e o cartão aparece inteiro.
- **Setup:** TRANSMISSÃO (AT/MT) e FARÓIS; sem escolha de horário, e todos os circuitos rodam à noite.
- **HUD na corrida:** TIME (maior) e SCORE na fonte de sete segmentos da tela de resultado, sem o nome do carro sob o SCORE e com a caixa de missão um pouco mais baixa. O cartão de CHECKPOINT (`__rossoDebug.checkpoint(30)`) aparece pequeno à direita, abaixo do ranking, no lugar da seta da próxima curva.

### Memória, título só com o logotipo, onomatopeias na diagonal e batidas no guard rail

Rodada no Chrome headless (`?debug`), sem erros no console; `npm test` (101/101) e `npm run build` limpos:

- **Memória** (`getState().renderer.memory`): ao percorrer os 21 carros da garagem, os modelos detalhados carregados ficaram em no máximo 5 (o carro em exibição e os vizinhos), e geometrias e texturas na GPU estabilizaram (cerca de 730–810 e 220–315) em vez de crescer a cada carro. Ao começar a corrida, caíram para 1 modelo detalhado, 661 geometrias e 181 texturas.
- **Título:** só o logotipo sobre a estrada vazia à noite, sem os carros; o duelo de drift continua nas telas de licença, modo e opções.
- **Onomatopeias** (`__rossoDebug.sfx`): coluna levemente na diagonal, letras pequenas junto ao pneu e maiores no alto, inclinada para fora nos dois lados.
- **Guard rail:** `__rossoDebug.railHit(1.2)` e uma batida real (esterçando contra o trilho a 82 km/h) mostram o clarão em estrela, os fragmentos (na cor do carro, plástico preto e vidro), a poeira, as faíscas (214 ativas logo após a batida) e o pulso de luz no trilho; ao raspar, o jato de faíscas e a luz piscando no ponto de contato.

### Efeitos do drift progressivos, marcas de pneu estilo Initial D, onomatopeias no pneu e menus sem a tela de câmbio

Rodada no Chrome headless (`?debug`), sem erros no console; `npm test` (107/107, com `tests/drift-effects.test.ts` e `tests/skid-marks.test.ts` novos) e `npm run build` limpos:

- **Menus:** o fluxo vai de modo, circuito, percurso, montadora e carro direto ao **setup** (TRANSMISSÃO e FARÓIS); a tela só de câmbio saiu, e o SELECT TIME fica no carro e no setup.
- **Drift longo** (F40 em MT, 1ª marcha, 82 km/h, segurando o drift por 18 s; `getState().renderer.effects`): a fumaça começou rala (10 nuvens, `build` 0,03) e engrossou até `build` 1 em cerca de 5 s (290 nuvens). As faíscas surgiram em torno de 4,5 s (`heat` 0,15), as primeiras labaredas em cerca de 11 s (`heat` 0,47) e o fogo completo em cerca de 17 s (`heat` 0,95, 40 chamas e 80 faíscas). Depois do drift, o fogo foi diminuindo (`heat` 0,8 → 0). A luz do fogo foi suavizada e recuada para trás do para-choque: com ela no máximo, a traseira do carro saía estourada em rosa.
- **Marcas de pneu:** `effects.marks` conta as faixas na pista (110 com 1 s de drift, 1.700 com 18 s). A primeira versão não aparecia: os quads estavam com a face virada para baixo e eram descartados. Corrigida a ordem dos vértices (o teste novo verifica a normal). Com as partículas escondidas pelo gancho `__THREE_DEVTOOLS__` (só no teste), o duelo do título mostra duas faixas contínuas curvando atrás da F40. A borracha preta quase sumia no asfalto escuro da noite, por isso ganhou um brilho frio de lua em ângulo rasante; vista de cima continua preta. Na câmera de perseguição as marcas ficam logo abaixo da borda da tela, atrás das rodas traseiras.
- **Onomatopeias** (`__rossoDebug.sfx`): saem do pneu traseiro (a primeira letra sobre ele) e curvam para fora, dos dois lados.

### Carros realistas: Skyline R34, Silvia S13, táxi Crown Victoria, clássicos dos anos 80 e categoria POLICE

Rodada no Chrome headless, sem erros no console; `npx tsc --noEmit`, `npm test` (107/107; `tests/cars.test.ts` agora exige 31 carros, 8 categorias, 7 viaturas, os nós de roda e a pintura `rc_paint` dos clássicos, e nenhum 180SX) e `npm run build` limpos:

- **Seleção de montadora:** as oito placas numa linha, com a nova **POLICE** (fundo azul-marinho com faixa vermelha e azul de giroflex) e o texto da categoria.
- **Garagem, uma a uma** (o SELECT TIME de 20 s obrigou a dividir a volta em três partes): as sete viaturas, o táxi, o Silvia S13, o Skyline R34, a Testarossa, o 288 GTO e o Countach aparecem com o nome certo, de frente para o lado da pista e com as quatro rodas no lugar. A troca de cor funciona nos clássicos (ROSSO na Testarossa e no Countach); no táxi e nas viaturas a pintura fica travada em COR DE FÁBRICA.
- **Countach:** na primeira versão só apareciam rodas gigantes. A carroceria estava presa a ossos (*skinned mesh*) e o arquivo tinha sido gerado antes da etapa que congela a pose; refeito, nenhum GLB novo tem mais *skin* nem animação.
- **Táxi:** o oval com o nome de uma empresa de táxi real foi coberto pelo emblema próprio “MIAMI CAB”, que aparece legível nas portas.
- **Corrida:** com o táxi (5,39 m) e a Thunderbolt '96, a câmera enquadra o carro inteiro, as rodas giram e o drift de freio entra (cerca de 44° a 48° a 160 km/h) com fumaça.
- **Pinturas das viaturas** conferidas textura por textura: “POLICE”, números inventados, bandeira, selos ilegíveis e as marcas fictícias do autor; nenhum órgão policial real nem referência a outro jogo.

### Mais clássicos: 512 TR, Dino 246, Countach 5000 QV e Diablo SV

Rodada no Chrome headless, sem erros no console; `npx tsc --noEmit`, `npm test` (107/107; `tests/cars.test.ts` agora exige 35 carros, 12 Ferrari, 7 Lamborghini, os nós de roda e a pintura `rc_paint` dos clássicos novos e a pintura fixa da Diablo) e `npm run build` limpos:

- **Garagem:** 512 TR e Dino 246 entre os clássicos da Ferrari, Countach 5000 QV e Diablo SV entre os Lamborghini, cada um com o nome, o ano e a ficha certos, de frente e com as quatro rodas no lugar. A cor troca na 512 TR, na Dino e no Countach QV (ROSSO); na Diablo SV fica travada em COR DE FÁBRICA, com o amarelo e os grafismos SV do modelo.
- **Rodas traseiras:** na primeira versão da 512 TR e do Countach QV as rodas traseiras saíram giradas 14° a 21°; o ajuste de esterço agora só vale para as dianteiras e só quando o eixo é claro.
- **Corrida:** com a Diablo SV e a 512 TR a câmera enquadra o carro inteiro e o drift de freio entra (cerca de 41° a 42° a 145 km/h) com fumaça e marcas.
- **Busca de modelos:** a F50 (inclusive a F50 Spider), a 308 GTS, a 348 e a 360 Spider existem no Sketchfab com CC BY, mas só baixam com conta e não há cópia pública; a 550 Barchetta e a F50 de Alex.Ka. são NC/ND; uma Diablo SV mais detalhada do Objaverse foi recusada por ter nomes de peças do GTA.

### Dino 246 GTS (2026-12-03)

A spec 125 pede uma Ferrari spider clássica dos anos 60 a 90. Sem cópia livre disponível, a Dino 246 GTS (targa de 1972) foi derivada do modelo CC BY 4.0 da Dino 246. Rodada no Chrome headless, sem erros no console; `npx tsc --noEmit`, `npm test` (116/116) e `npm run build` limpos.

- **Garagem:** a Dino 246 GTS entre a Dino 246 e a 166 MM, em amarelo de fábrica, com ficha 1972 · V6 2.4 · 195 CV · SPIDER COM TETO TARGA; sem o teto (bancos à vista), vidros das portas abaixados, arco targa e vidro traseiro no lugar.
- **Corrida:** na câmera de perseguição, a cabine aberta entre o para-brisa e o arco; drift de freio a 132 km/h com 45° de ângulo, quatro rodas girando, sem batidas.

### Clássicos do Objaverse, túneis, efeitos de velocidade e áudio (2026-12-03)

Rodada no Chrome headless, sem erros no console; `npx tsc --noEmit`, `npm test` (116/116) e `npm run build` limpos.

- **Garagem:** a 166 MM Barchetta entre as Ferrari; as novas placas MAZDA e HONDA (com letreiro próprio) e as dez placas de montadora cabendo na tela; RX-7 FC e FD, S30, R32, S14, 180SX, Sileighty, 300ZX, NSX e 911 Turbo (930) de frente, com as quatro rodas no lugar e a cor trocando. O AE86 novo (Lexyc16) sem o letreiro da loja e com placas lisas. Na seleção de carro não aparecem mais as duas bolinhas de luz dos faróis.
- **Túneis:** com `__rossoDebug.teleport`, a costa (Galleria San Rocco a 260–310 km/h), a serra (Shirakaba Tunnel, portal com moldura de concreto e face de rocha com a silhueta do morro) e Miami (Bayfront Tunnel, faixa rosa e rail ciano): faixas de luz de sódio passando sobre o carro, poças de luz laranja, placa com nome e extensão, saída com o cenário de volta. O primeiro portal da serra era um retângulo chapado flutuando sobre o vale e foi refeito com a silhueta do morro.
- **Rastro das lanternas:** a 280–295 km/h com o acelerador no fundo, rastros vermelhos atrás das lanternas; o primeiro ajuste ficou forte demais (parecia um feixe até a câmera) e foi encurtado e atenuado (2,6 m, mais fino e menos intenso).
- **Áudio:** a profundidade do reverb sobe de 0 para 0,41 na boca do túnel e fica em 1 lá dentro (`__rossoCoast.audio().tunnel`); uma batida no guard rail dispara as vozes do impacto metálico e a raspada mantém o rangido, o chiado de faíscas e as pancadas dos postes. O som em si (timbre do turbo, flutter, whine, Doppler) precisa ser ouvido no navegador de destino.

## Ensaio recomendado no navegador de destino (GPU real)

1. Jogue o percurso **DOMENICA** com a 458 Italia em AT para conhecer os cinco trechos.
2. Teste o drift de freio e a troca rápida Q → E em MT, e uma transferência de lado.
3. Jogue o **CONTROMANO** e confira a contramão (HEAD-ON DODGE, WRONG WAY, batidas de frente).
4. Confira a noite nos três circuitos (lua, postes e faróis) e a troca de carro na garagem sem piscar.
5. Desça o **TSUKIMI TOUGE** com o AE86 no percurso livre: freie antes dos grampos e contorne de lado.
6. Rode **MIDNIGHT MIAMI** à noite e confira o néon, as pontes e o trânsito.
7. Ligue um controle Xbox e depois um DualSense: confira a mensagem de conexão, os glifos nos menus, LB/RB nas abas e o layout OutRun 2 na corrida (gatilhos, X/▢ sobe, B/○ reduz).
8. Termine uma corrida e confira a capa de revista antes do resultado.
9. Meça o FPS em qualidade ALTA e LEVE.
10. Segure um drift longo (cerca de 15 s, em velocidade) e confira a passagem suave de fumaça rala a cheia e de faíscas a labaredas e fogo; troque para a câmera ALTA e veja as marcas de pneu nas curvas.
11. Passe pela categoria POLICE e pelos clássicos (Dino 246, 288 GTO, Testarossa, 512 TR, os dois Countach e a Diablo SV) na garagem e numa corrida, e ouça o V8 americano do táxi e das viaturas.
12. Passe pelos túneis dos três circuitos acima de 250 km/h: luzes do teto em sequência, reverberação do motor, rastro das lanternas e fisheye; ouça o assobio e o flutter de um turbo (RX-7, 180SX) ao soltar o acelerador, o Doppler ao passar pelo trânsito e o whine em giro alto.
13. Raspe e bata no guard rail: o aço ressoa do lado do trilho e as pancadas dos postes aceleram com a velocidade. Faça uma troca perfeita e ouça o whoosh com o tranco de câmera.

Trata-se de uma física arcade própria, inspirada nas entradas de drift, corridas por trechos e desafios do gênero. Não é a implementação original de OutRun e não replica sua física quadro a quadro.
