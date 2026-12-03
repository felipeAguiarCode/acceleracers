# Spec 08 · Áudio: motor, efeitos, menus e rádio

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R008 · 2026-12-02 18:31 · ⏸️ Adiado

> as radios devem ser todas musicas estilo eurobeats

**Como ficou:** Rádio adiada no plano: a Coast FM sintetizada continua; o barramento de música já está separado para receber as rádios eurobeat.

## R020 · 2026-12-02 19:36 · ✅ Feito

> quero os sons de efeitos e barulhos de menus, vitórias e derrotas mais ao estilo outrun e jogos initial D

**Como ficou:** Sons de menu, vitória e derrota estilo arcade. `src/audio/arcade.ts`.

## R114 · 2026-12-03 02:03 · ✅ Feito

> ao apertar start na tela inicial deve fazer barulho de moeda inserida

**Como ficou:** Som de moeda ao apertar start.

## R128 · 2026-12-03 03:01 · ✅ Feito

> Deixe barulhos e efeitos sonoros de bater e até ao arrastar nos guardrails

**Critérios de aceite:**
- [x] Batida no guardrail: som de impacto metálico pela força do impacto (leve, médio, forte), diferente da batida no tráfego.
- [x] Raspar no guardrail: loop de metal arrastando enquanto houver contato, com volume e tom pela velocidade, e um chiado agudo de faísca por cima.
- [x] Entrada e saída do contato suaves, sem estalos; silencia na pausa.

**Como ficou:** Batida no guardrail com seis parciais inarmônicos de viga de aço, estalo e baque, pela força do impacto e no lado do trilho (`railHit` em `src/audio/sfx.ts`), sobre um crash mais baixo. Raspada: loop de metal, chiado de faíscas e uma pancada por poste (5 m), tudo pelo lado do trilho; entrada e saída com rampa; silencia na pausa.

## R132 · 2026-12-03 03:06 · ✅ Feito

> Implemente melhorias de efeitos sonoros para deixar o jogo ainda melhor de acordo com a tabela abaixo 
>
> Efeito Finalidade
> Wind Rush Som do vento proporcional à velocidade.
> Doppler Effect Alteração sonora ao ultrapassar veículos.
> Turbo Whistle Assobio progressivo da turbina.
> Turbo Flutter Descarga de pressão ao soltar o acelerador.
> Transmission Whine Som agudo da transmissão em alta rotação.
> Tunnel Reverb Reverberação dinâmica dentro de túneis.
> Bass Rumble Vibração sonora grave em velocidades extremas.
> Nitro Whoosh Explosão sonora de ar durante o boost

**Critérios de aceite:**
- [x] Wind Rush: vento proporcional à velocidade (já existe; manter e reforçar em alta).
- [x] Doppler Effect: ao ultrapassar ou cruzar com carros do tráfego, o som de passagem muda de tom (agudo chegando, grave indo embora) e de lado.
- [x] Turbo Whistle: assobio progressivo da turbina nos carros turbo (já existe; manter progressivo com o boost).
- [x] Turbo Flutter: ao soltar o acelerador com pressão alta, a descarga em "flutter" (chiado com batidas rápidas), não só um sopro.
- [x] Transmission Whine: chiado agudo do câmbio em alta rotação, subindo com a velocidade de cada marcha.
- [x] Tunnel Reverb: reverberação dinâmica dentro de túneis (o jogo precisa ter túneis: adicionar túneis às pistas).
- [x] Bass Rumble: vibração grave em velocidades extremas (a partir de ~280 km/h).
- [x] Nitro Whoosh: explosão de ar quando um boost é ativado (no jogo: o empurrão da troca perfeita).

**Como ficou:** Wind rush com rajadas; Doppler nas passagens pelo tráfego; assobio do turbo com oitava e ar da turbina; flutter de 5–10 pulsos ao soltar; whine do câmbio e do diferencial; reverb de túnel por convolução (túneis novos nas três pistas); grave acima de ~265 km/h; whoosh no empurrão da troca perfeita. Tudo sintetizado, sem arquivos novos.
