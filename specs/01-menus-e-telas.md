# Spec 01 · Menus e telas (título, licença, montadora, car select, setup, pausa)

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R001 · 2026-12-02 18:13 · ✅ Feito

> O jogo em questão, ele é um jogo baseado no OutRun 2 Coast to Coast. Eu quero que você deixe todos os menus parecidos com aqueles menus de arcade de corrida japonês, hoje tá com muito cara de site. Então, tipo o jogo do Initial D, Wangan e do próprio OutRun. Tanto o menu inicial de start quanto de seleção ali de licença, seleção de carros. Outra coisa, eu quero que você melhore a dirigibilidade aí, lembrando que o foco é muito mais arcade e em drift. Melhore o drift, melhore os sons também dos carros, deixe o mais perto do real possível. Use o máximo que você puder de assets encontrado na web. Vamos refatorar esse jogo pra deixar ele ainda melhor.a cena de seleção de carros utilize como base o menu de seleção do jogo automodelista

**Como ficou:** Menus no estilo dos arcades japoneses (depois R4 / Initial D Stage 8), car select com base no Auto Modellista; direção arcade com Rapier; sons gravados. `src/ui/arcadeMenu.ts`, `src/styles/menu-r4.css`.

## R015 · 2026-12-02 19:04 · ✅ Feito

> deixe os menus com cara de ui de jogos de maquina arcade japonesa de jogos de corrida, com base nos jogos de referencia que te passei, mas passe uma vibe de miami, meio automodelista menu aesthetic

**Como ficou:** Vibe Miami (neon, pôr do sol) na estética Auto Modellista.

## R019 · 2026-12-02 19:31 · ✅ Feito

> no menu de pause (que tambem deve ser estilo menu de initial D, deve ter a opção de trocar os controles e tambem de escolher uma camera)

**Como ficou:** Pausa estilo Initial D com troca de controles e de câmera. `src/ui/pauseMenu.ts`.

## R026 · 2026-12-02 19:54 · ✅ Feito

> remova do canto superior esquerdo aqueles botões de volume, tela cheia, alta e etc, tudo aquilo deve estar no menu de pause

**Como ficou:** Volume, tela cheia e qualidade foram para o menu de pausa.

## R029 · 2026-12-02 20:20 · ✅ Feito

> amei a interface do menu de pause, é isso que eu quero na ui dos demais main menus, tipo menu de escrever o nome na licença , escolher a montadora (estilo automodelista) escolher o carro ao estilo outrun 2 com efeito do carro girando

**Como ficou:** Licença, montadora e car select no padrão visual da pausa.

## R035 · 2026-12-02 20:30 · ✅ Feito

> o menu de pause fica se refazendo ao passar o mouse, não quero isso

**Como ficou:** Pausa não se refaz mais ao passar o mouse.

## R059 · 2026-12-02 21:16 · ✅ Feito

> crie toda a estrutura de main menu de escolha de carro , pistas e etc ao estilo maquinas de arcade de corrida, e usando como base o automodelista de ps2 e r4 ridge racer type 4

**Como ficou:** Estrutura completa de menus (modo, circuito, curso, montadora, carro, setup).

## R064 · 2026-12-02 21:45 · ✅ Feito

> na tela de escolher os carros na esquerda eu quero que as opções de carros sejam tipo um 'spin menu' como na imagem de referência mostrando a montadora o logo e o carro; o carro deve girar mais devagar

**Como ficou:** Lista de carros em spin menu; refeita em R99.

## R065 · 2026-12-02 21:47 · ✅ Feito

> o carro ta muito escondido, deixe ele mais a mostra, além disso ao escolher ele deve fazer um barulho de acelerar, deve aparecer se quer automatico ou manual (igual menu de initial D) ao escolher deve aparecer a seleção de horario e farois;ao selecionar o barulho de acelerar

**Como ficou:** Carro mais visível, ronco ao escolher, AT/MT (hoje no machine setup).

## R068 · 2026-12-02 22:00 · ✅ Feito

> No car select na esquerda do card deixe o logo das montadoras

**Como ficou:** Logo das montadoras no card.

## R069 · 2026-12-02 22:09 · ✅ Feito

> No car select o carro não deve estar girando, ele deve estar meio 3/4 mostrando levemente de frente

**Como ficou:** Carro parado em 3/4 de frente.

## R079 · 2026-12-02 22:39 · ✅ Feito

> O nome do jogo vai ser midnight Miami Drift

**Como ficou:** Nome: Midnight Miami Drift.

## R080 · 2026-12-02 22:46 · ✅ Feito

> É possível hoje além do carro escolher a cor ? Se sim com o carro selecionado use as setas de direita e esquerda para mudar a cor, se não der ou for forçar a barra, não o faça 
>
> Deixe o menu à esquerda mais com cara de spin igual do frontend do batocera, hoje ele tá muito reto

**Como ficou:** Troca de cor no car select.

## R081 · 2026-12-02 22:50 · ✅ Feito

> Nos menus, eu quero que as fontes e letreiros sejam inspirados nas séries de jogos Yakuza

**Como ficou:** Fontes e letreiros inspirados em Yakuza.

## R082 · 2026-12-02 22:51 · ✅ Feito

> Antes da tela de car select, deve ter uma tela de montadora, a pessoa escolhe uma montadora e entra depois na tela de escolher o carro, deixe essa tela de montadoras bem estilo jogos arcades de corrida

**Como ficou:** Tela de montadora antes do car select.

## R084 · 2026-12-02 22:56 · ✅ Feito

> Quero que o carro seja mostrado nesse mesmo ângulo na tela de car select

**Como ficou:** Mesmo ângulo de referência no car select.

## R085 · 2026-12-02 22:56 · ✅ Feito

> Quero a tela de start com um logo personalizado e uma cena nesse estilo, quero o nome do jogo bem num estilo desses jogos árcades de corrida, to passando uma tela de exemplo pra você, essa é a tela de start

**Como ficou:** Tela de start com logo próprio.

## R091 · 2026-12-02 23:45 · ↪️ Substituído

> Na tela inicial de fundo deixe dois carros dando Drift de fundo tipo batalhando

**Como ficou:** Removido a pedido em R121.

## R092 · 2026-12-02 23:47 · ✅ Feito

> Na tela de select car, o carro deve estar acelerando e correndo em pista reta

**Como ficou:** Car select com o carro em pista reta, com linhas de movimento.

## R093 · 2026-12-02 23:48 · ✅ Feito

> Deixe o design dos main menus mais ao estilo menus de initial D stage 8 , bem de maquinas de arcade de corrida

**Como ficou:** Design estilo Initial D Stage 8.

## R095 · 2026-12-02 23:55 · ✅ Feito

> Quero os main menus mais uma vibe estilo o R4 ridge racer type r4

**Como ficou:** Vibe R4 Ridge Racer Type 4.

## R096 · 2026-12-02 23:56 · ✅ Feito

> Quero os main menus mais uma vibe estilo o R4 ridge racer type r4
>
> Mas com tamanhos e estilos de menus de máquinas de árcades de corridas japoneses

**Como ficou:** R4 com tamanhos de menu de arcade.

## R099 · 2026-12-03 00:11 · ✅ Feito

> Vamos refazer por completo o menu de seleção de carros, deixe ele algo mais nessa linha em anexo, dentro do meu padrão de ui do R4 ridge racer r4 arcade race menu style

**Como ficou:** Car select refeito no padrão R4 (garagem estilo Wreckfest).

## R101 · 2026-12-03 00:35 · ✅ Feito

> No Market select não deixe números nas telas, melhore deve ser selecionável
> Igual menus de jogos árcades que ficam pulsando a caixa de seleção

**Como ficou:** Seleção de montadora sem números, com caixa pulsando.

## R103 · 2026-12-03 01:18 · ✅ Feito

> na tela de car select esta dando flick no carro, corrija isso

**Como ficou:** Flick do carro no car select corrigido.

## R110 · 2026-12-03 01:56 · ✅ Feito

> remova numeros dos main menus no geral

**Como ficou:** Sem números nos menus.

## R111 · 2026-12-03 01:57 · ✅ Feito

> deixe a transmission na machine setup tambem, e não deixe a opção de escolher horario do dia, 100% das fases serão noturnas

**Como ficou:** Transmissão no machine setup; sem escolha de horário (100% noite).

## R113 · 2026-12-03 02:03 · ✅ Feito

> na tela de press start tire os textos verdes do canto superior direito; remova o free to play e troque por insert a coin e deixe centralizado

**Como ficou:** Sem textos verdes; INSERT COIN centralizado.

## R121 · 2026-12-03 02:37 · ✅ Feito

> no menu inicial remova os dois carros correndo, deixe apenas o logo

**Como ficou:** Só o logo na tela inicial.

## R126 · 2026-12-03 02:54 · ✅ Feito

> Nós main menus remova a tela de transmission pois ela já está na machine setup

**Como ficou:** Tela de transmissão removida do fluxo (fica no machine setup).

## R134 · 2026-12-03 04:30 · ✅ Feito

> Na terra de car select remova os faróis que tem duas bolinhas de luz ligadas ali

**Critérios de aceite:**
- [x] No car select, remover as duas "bolinhas de luz" (os brilhos dos faróis acesos) que aparecem no carro.
- [x] O carro continua bem iluminado e os faróis da corrida não mudam.

**Como ficou:** Os dois brilhos dos faróis saíram da seleção de carro; a iluminação da garagem e os faróis da corrida continuam.

## R140 · 2026-12-03 06:57 · ⏳ Pendente

> A tela de marker select está com as caixas muito apertadas, deixe carrossel o que não couber vai apertando pro lado e vai aparecendo, deve ser em looping ou seja depois da última volta pra primeira

**Critérios de aceite:**
- [ ] Maker select em carrossel: caixas com largura confortável; as que não cabem ficam fora da tela e entram deslizando ao navegar.
- [ ] Em loop: depois da última montadora volta para a primeira (e vice-versa), com animação de deslize.
- [ ] Teclado, gamepad e mouse continuam funcionando.
