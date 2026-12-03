# Spec 06 · HUD, pontuação, skill chain e ranking

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R004 · 2026-12-02 18:20 · ✅ Feito

> deixe as huds durante o jogo em si muito mais parecida com as de maquinas de arcade de wagan midnight, (se precisar baixar assets baixe)

**Como ficou:** HUD inspirada no Wangan; depois refinada para o estilo Forza Horizon (R54, R57, R61).

## R021 · 2026-12-02 19:42 · ✅ Feito

> quero o sistema de pontuação e barra de equilibrio do drift um pouco mais pra cima, fora da visão do carro, quero algo mais ao estilo forza horizon 5, aonde os numeros e multiplicador vão subindo, e dependendo do tipo de drift ele vai aparecendo embaixo tipo 'gear drift', 'awsome drift', e dependendo do nivel e combo de diferente tipos ganho selos igual em forza horizon 5 que aparece em uma caixinha como 'awesome skill chain', 'drift king', etc; quero esse menu de drift estilo forza horizon e um sistema de equilibrio como tem hoje um ranking ao estilo devil may cry que vai subindo tipo 'd' de 'drifter', 'c' de 'crazy'. com efeitos parecidos e supindo até o SSS, dependendo do nível ele vai mudando de cor e o efeito estilo devil may cry

**Como ficou:** Skill chain estilo FH5 no alto e rank estilo DMC de D a SSS. `src/skills.ts`, `src/ui/hud.ts`.

## R022 · 2026-12-02 19:44 · ✅ Feito

> ações como passar por entre carros, quase bater, passar por um fio e etc vão combando no drift e vai aparecendo o nome do efeito, crie mais situações que vão combando igual no forza horizon

**Como ficou:** Near-miss, passar entre carros e outras situações entram no combo.

## R024 · 2026-12-02 19:51 · ✅ Feito

> hoje durante a gameplay tem no canto superior esquerdo o nome do jogo remova isso

**Como ficou:** Nome do jogo removido da gameplay.

## R027 · 2026-12-02 19:55 · ✅ Feito

> remova do canto inferior esquerdo aqueles atalhos de significado de controles

**Como ficou:** Atalhos de controle removidos do canto inferior esquerdo.

## R038 · 2026-12-02 20:31 · ✅ Feito

> quero o sistema de pontuação e barra de equilibrio do drift um pouco mais pra cima, fora da visão do carro, quero algo mais ao estilo forza horizon 5, aonde os numeros e multiplicador vão subindo, e dependendo do tipo de drift ele vai aparecendo embaixo tipo 'gear drift', 'awsome drift', e dependendo do nivel e combo de diferente tipos ganho selos igual em forza horizon 5 que aparece em uma caixinha como 'awesome skill chain', 'drift king', etc; quero esse menu de drift estilo forza horizon e um sistema de equilibrio como tem hoje um ranking ao estilo devil may cry que vai subindo tipo 'd' de 'drifter', 'c' de 'crazy'. com efeitos parecidos e supindo até o SSS, dependendo do nível ele vai mudando de cor e o efeito estilo devil may cry; coisas como drift quebrado por um fio etc aparece ali de maneira discreta ao invés de uma caixa

**Como ficou:** Igual a R21.

## R039 · 2026-12-02 20:32 · ✅ Feito

> tire do velocimento 'proxima troca'

**Como ficou:** "Próxima troca" removido do velocímetro.

## R040 · 2026-12-02 20:33 · ✅ Feito

> a pontuação deve ficar no alto do canto superior direito

**Como ficou:** Pontuação no canto superior direito.

## R041 · 2026-12-02 20:33 · ✅ Feito

> a linha de trecho deve ficar no canto superior esquerdo

**Como ficou:** Linha de trecho no canto superior esquerdo.

## R044 · 2026-12-02 20:45 · ✅ Feito

> perfect shift não deve contar pro combo, alem disso as tecnicas de drifts não devem empilhar uma embaixo da outra, devem ir substituindo a outra

**Como ficou:** Troca perfeita fora do combo; técnicas substituem a anterior.

## R045 · 2026-12-02 20:46 · ↪️ Substituído

> os selos devem ser menores e aparecem no lugar da ultima tecnica de drift

**Como ficou:** Selos removidos em R52.

## R046 · 2026-12-02 20:49 · ↪️ Substituído

> os selos devem aparecer bem menores e devem ter mensagens tipo 'you are very cool', 'man this is insane', 'i feel need, the need for speed', e frases curtas, postivas e encorajadoras

**Como ficou:** Frases viraram as "cool phrases" de R52.

## R048 · 2026-12-02 20:50 · ↪️ Substituído

> o selo desbloqueado deve aparecer no lado direito de baixo da barrinha de ranking

**Como ficou:** Selos removidos em R52.

## R051 · 2026-12-02 20:59 · ✅ Feito

> hoje o 'SSS' fica brilhando com cores de arco iris, não gostei disso, ficou muito epilético, deixe epico mais sem esse efeito

**Como ficou:** SSS épico sem arco-íris.

## R052 · 2026-12-02 21:00 · ✅ Feito

> remova a ideia dos selos, deixe essa frase de afirmação ali aonde fica aparecendo as tecnicas de drift que foram utilizadas, sempre frases curtas e de afirmação, elas ficam um tempo na tela, depois são trocadas novamente pelas técnicas, devem aparecer de tempo em tempo, frases cool sempre em ingles

**Como ficou:** Frases curtas em inglês alternam com as técnicas de drift.

## R054 · 2026-12-02 21:02 · ✅ Feito

> tanto o mapa no radar quanto o velocimetro estão muito coloridos, deixe eles mais como o estilo da hud do forza horizon 5

**Como ficou:** Radar e velocímetro discretos, estilo FH5.

## R055 · 2026-12-02 21:03 · ✅ Feito

> o velocimentro pode ser como é hoje de gauge, ou uma caixa inspirada em outrun 2 coast to coast

**Como ficou:** Velocímetro em gauge.

## R057 · 2026-12-02 21:11 · ✅ Feito

> as huds durante a gameplay tão muito coloridas, quero algo 'branco' quase transparente igual as forza horizon

**Como ficou:** HUD branca quase transparente.

## R060 · 2026-12-02 21:17 · ✅ Feito

> a parte do proximo trecho eu quero que fique no lado direito, abaixo da barra do rank e que tenha efeito de aparecer igual é nos jogos rally da FIA

**Como ficou:** Próximo trecho à direita, abaixo do rank, com entrada estilo rally.

## R061 · 2026-12-02 21:41 · ✅ Feito

> a hud da gameplay esta muito branca, quero uma leve cor de acento; no radar de roadmap deixe uma borda (tipo do need for speed undeground 2)

**Como ficou:** Cor de acento e borda no radar.

## R063 · 2026-12-02 21:42 · ✅ Feito

> o quadro da missão deixe levemente mais para baixo

**Como ficou:** Quadro da missão mais baixo.

## R067 · 2026-12-02 21:59 · ✅ Feito

> No resultado final também deixe o melhor stylish ranking

**Como ficou:** Melhor style rank no resultado. `src/ui/resultScreen.ts`.

## R072 · 2026-12-02 22:24 · ✅ Feito

> A caixinha de pontuação deve ficar levemente mais para baixo está muito grudado hoje no tempo

**Como ficou:** Caixa de pontuação afastada do tempo.

## R075 · 2026-12-02 22:28 · ✅ Feito

> Deixe o radar a esquerda sem as ranhuras, deixe mais minimalista igual em forza horizon

**Como ficou:** Radar minimalista, sem ranhuras.

## R097 · 2026-12-03 00:10 · ✅ Feito

> Deixa a caixa de missão levemente mais para baixo 
>
>
> A caixa de curva deixe levemente maior

**Como ficou:** Missão mais baixa e caixa de curva maior.

## R107 · 2026-12-03 01:46 · ✅ Feito

> checkpoint e minutos extras após checkpoint aparecem muito grande no centro da tela e tiram a visão, quero eles menores e embaixo da parte da parte de ranking a direita (temporariamente no lugar da seta de próxima curva)

**Como ficou:** Checkpoint e tempo extra menores, à direita.

## R108 · 2026-12-03 01:47 · ✅ Feito

> quero que o score e o tempo apareçam com a mesma fonte que aparece na tela de results

**Como ficou:** Score e tempo na fonte da tela de resultados.

## R115 · 2026-12-03 02:04 · ✅ Feito

> aumente o leque de variedade de cool frases e de possibilidades de técnicas de drift

**Como ficou:** Mais frases e técnicas de drift.

## R117 · 2026-12-03 02:21 · ✅ Feito

> na tela de gameplay: tire o nome do carro de debaixo do score; deixe a caixa de missão levemente mais para baixo

**Como ficou:** Nome do carro fora do score; missão mais baixa.

## R118 · 2026-12-03 02:23 · ✅ Feito

> deixe o o timer levemente maior

**Como ficou:** Timer maior.

## R145 · 2026-12-03 06:57 · ⏳ Pendente

> Na hora de combar os drift e ir surgindo os textos e ir trocando por outros use as animações como nesse vídeo 
>
> https://pin.it/6Y5BHgXC8

**Critérios de aceite:**
- [ ] Animações da skill chain como no vídeo de referência (Forza Horizon 5): cada skill nova entra com pop/escala e deslize, a anterior sai para cima esmaecendo, o nome é trocado com transição, o contador de pontos sobe rolando e o multiplicador dá um soco ao mudar.

## R148 · 2026-12-03 06:57 · ⏳ Pendente

> No canto inferior esquerdo eu quero uma caixa de marchas (de acordo com a quantidade de marchas que aquele carro tiver, ao passar deve ter uma animação da marcha trincada indo pra lá, a caixa do mapa minimalista como na imagem em questão, mas ainda quadrada

**Critérios de aceite:**
- [ ] Canto inferior esquerdo: caixa de marchas em H com o número de marchas do carro (4, 5, 6 ou 7, mais ré), estilo da referência (círculos numerados com linhas de trilho).
- [ ] A marcha engatada fica destacada; ao trocar, o pino anima deslizando pelo trilho até a nova marcha.
- [ ] Mostra AT ou MT embaixo (como o "SMT" da referência).
- [ ] Ao lado, o mapa minimalista como na referência: caixa quadrada translúcida com o traçado em linha clara fina e o ponto do jogador.
