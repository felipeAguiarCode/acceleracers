# Spec 03 · Câmera e sensação de velocidade

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R005 · 2026-12-02 18:21 · ✅ Feito

> deoxe a camera posicionadas tais como outrun 2 e automodelista de ps2, além tambem de usar efeitos de velocidade tipo automodelista, e efeitos de drift estilo ele tambem

**Como ficou:** Presets OUTRUN e MODELLISTA, linhas de velocidade e efeitos de drift. `src/render/camera.ts`, `src/render/speedLines.ts`.

## R006 · 2026-12-02 18:23 · ✅ Feito

> as cameras hoje estão muito distantes, deixe mais perto

**Como ficou:** Câmeras bem mais próximas do carro.

## R013 · 2026-12-02 18:58 · ✅ Feito

> em need for speed nitro, ao decorrer de um drift, a camera da um leve efeito de zoom na traseira do carro pegando um angulo bem dinamico, deixe esse efeito de camera cinematografica nos drifts: https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcStu4lFzTidQWz2Eyc983ZuOmkWOsEEBhSdTJmkfyNPCRiaR1owDbiYRqo&s=10

**Como ficou:** Câmera cinematográfica de drift (DRIFT_CINEMATIC) estilo NFS Nitro.

## R014 · 2026-12-02 19:00 · ✅ Feito

> mais algumas referencias pro drift cinematografico aonde a camera da um zoom in perto da traseira do carro https://i.ytimg.com/vi/pFkh6YWFwYI/hqdefault.jpg?sqp=-oaymwEmCOADEOgC8quKqQMa8AEB-AH-BIAC6AKKAgwIABABGGUgYShJMA8=&rs=AOn4CLAxlKzRw5g2w8TbYNTFeUCK0TSkvw , https://i.ytimg.com/vi/I5qW1xsYtpk/hq720.jpg?sqp=-oaymwE7CK4FEIIDSFryq4qpAy0IARUAAAAAGAElAADIQj0AgKJD8AEB-AH-CYAC0AWKAgwIABABGF8gZSguMA8=&rs=AOn4CLB0kW5axzYgn51JUx6gVpQbKZ7qxw , https://i.ytimg.com/vi/qxsXqjLLIRU/maxresdefault.jpg

**Como ficou:** Referências aplicadas no zoom perto da traseira.

## R028 · 2026-12-02 19:59 · ✅ Feito

> quero linhas brancas sutis para efeito de velocidade iguai jogos arcade e jogos estilo automodelista

**Como ficou:** Linhas brancas sutis de velocidade.

## R030 · 2026-12-02 20:21 · ✅ Feito

> melhore o efeito de linhas mais ao estilo automodelista

**Como ficou:** Linhas no estilo Auto Modellista.

## R031 · 2026-12-02 20:21 · ✅ Feito

> o jogo não esta passando efeito de velocidade, melhore isso, algo mais outrun, o jogo parece meio lento hoje

**Como ficou:** Sensação OutRun: FOV amplo, objetos laterais, linhas.

## R032 · 2026-12-02 20:22 · ✅ Feito

> a camera default é a alta, em alta velocidade, tipo os need for speed undeground da um leve efeito (leve mesmo) de aproximar, aumenta as linhas e um leve efeito de shake

**Como ficou:** Leve aproximação, mais linhas e shake leve em alta velocidade.

## R037 · 2026-12-02 20:30 · ✅ Feito

> melhore ainda mais as linhas brancas e efeito de velocidade, iguais em need for speed undeground quanto maior a velocidade um leve efeito de shake, leve mesmo

**Como ficou:** Linhas mais fortes e shake leve proporcional à velocidade.

## R042 · 2026-12-02 20:38 · ✅ Feito

> os efeitos de linha em movimento devem ser brancas e com leve efeito de transparencia, ao estilo automodelista

**Como ficou:** Linhas brancas com transparência.

## R073 · 2026-12-02 22:25 · ✅ Feito

> Assim como em Need for speed underground, em uma certa velocidade da um leve efeito de shake para dar ainda mais sensação de velocidade

**Como ficou:** Shake leve acima de uma velocidade.

## R129 · 2026-12-03 03:03 · ✅ Feito

> Com velocidades muito altas mesmo
> Eu quero um leve efeito de Tail Light Trails
> Rastros vermelhos deixados pelas lanternas traseiras durante acelerações intensas.
>
> Optical Flow
> Faixas de asfalto, postes, guardrails, iluminação de túneis e objetos próximos passam rapidamente pelo jogador, reforçando a percepção de deslocamento.

**Critérios de aceite:**
- [x] Tail light trails: em velocidades muito altas (a partir de ~250 km/h) e acelerando forte, as lanternas traseiras deixam rastros vermelhos curtos que somem rápido.
- [x] Leves: intensidade cresce com a velocidade; somem ao frear forte, ao parar de acelerar ou abaixo do limite.
- [x] Optical flow: mais referências próximas passando rápido (refletores nos guardrails, marcações e luminárias de túnel), reforçando o deslocamento.

**Como ficou:** Rastros vermelhos curtos (2,6 m) das lanternas acima de ~250 km/h com o acelerador no fundo, que somem ao frear ou aliviar (`src/render/lightTrails.ts`). Optical flow: dois túneis por circuito com luzes de sódio a cada 4 m (`src/world/tunnels.ts`) e refletores nos postes do guardrail a cada 10 m.

## R130 · 2026-12-03 03:04 · ✅ Feito

> Quero um efeito de Gear Shift Kick Pequeno tranco visual a cada troca de marcha.
> Como em Need for speeds mais arcades

**Critérios de aceite:**
- [x] Gear shift kick: a cada troca de marcha (subida ou redução), um pequeno tranco visual na câmera (arfagem curta + leve punch de FOV).
- [x] Mais forte na troca perfeita, mais fraco nas reduções; nunca na largada (contagem).

**Como ficou:** Tranco de arfagem curto em cada troca (para cima ao subir, para baixo ao reduzir) com punch de FOV; maior na troca perfeita, menor nas reduções; nunca na contagem (`SHIFT_KICK` em `src/render/camera.ts`).

## R131 · 2026-12-03 03:04 · ✅ Feito

> Leve efeito de Dynamic Fisheye Distorção óptica que aumenta progressivamente com a velocidade.

**Critérios de aceite:**
- [x] Dynamic fisheye: distorção de lente em barril que cresce de forma progressiva com a velocidade (zero em baixa, sutil no máximo).
- [x] Sem cortar o HUD (só a cena 3D) e sem bordas pretas; desligável junto com os efeitos de velocidade na qualidade leve.

**Como ficou:** Distorção em barril de 120 a 340 km/h (máximo 0,11) no pós-processamento, com os cantos presos (sem bordas pretas), sem tocar o HUD, mais fraca na câmera de para-choque e desligada na qualidade leve (`POST.fisheye`).

## R138 · 2026-12-03 06:57 · ⏳ Pendente

> Quero implementar mais algumas coisas para melhorarmos a sensação de velocidade 
>
> Com velocidades muito altas mesmo
> Eu quero um leve efeito de Tail Light Trails
> Rastros vermelhos deixados pelas lanternas traseiras durante acelerações intensas.
>
> Optical Flow
> Faixas de asfalto, postes, guardrails, iluminação de túneis e objetos próximos passam rapidamente pelo jogador, reforçando a percepção de deslocamento.
>
> Quero um efeito de Gear Shift Kick Pequeno tranco visual a cada troca de marcha.
> Como em Need for speeds mais arcades
>
> Leve efeito de Dynamic Fisheye Distorção óptica que aumenta progressivamente com a velocidade.

**Critérios de aceite:**
- [ ] Reenvio dos pedidos R129–R131 (tail light trails, optical flow, gear shift kick, dynamic fisheye): conferir que continuam ativos e visíveis em velocidades muito altas.

## R142 · 2026-12-03 06:57 · ⏳ Pendente

> Quero adicionar um efeito de Camera Roll Inclinação lateral de leve da câmera durante curvas.

**Critérios de aceite:**
- [ ] Camera roll: leve inclinação lateral da câmera para dentro da curva, proporcional à curvatura/esterço e à velocidade, suave (mola), limitada a poucos graus.
- [ ] Desligável/ajustável sem afetar o HUD.

## R144 · 2026-12-03 06:57 · ⏳ Pendente

> Quero duas novas câmeras, cada uma inspirada nas imagens em anexo 
>
> Chame elas de chase  w e chase fov y

**Critérios de aceite:**
- [ ] Duas câmeras novas no ciclo da tecla C/Y: "CHASE W" (inspirada na primeira imagem: um pouco mais alta e afastada, horizonte alto, carro pequeno no centro-baixo, vista ampla da pista) e "CHASE FOV Y" (inspirada na segunda: baixa e próxima, FOV vertical largo, carro grande no terço inferior).
- [ ] Nomes aparecem no aviso de câmera e nas opções de câmera.

## R147 · 2026-12-03 06:57 · ⏳ Pendente

> Use as linhas de efeito em anexo como referência para as linhas de efeito de alta velocidade

**Critérios de aceite:**
- [ ] Linhas de velocidade como na referência (anime): traços brancos longos e finos, afinando nas pontas, saindo das bordas em direção ao ponto de fuga, mais densos nas laterais e no céu, deixando o centro livre.
