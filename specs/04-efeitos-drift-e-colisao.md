# Spec 04 · Efeitos de drift, fumaça, faíscas, fogo e colisões

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R010 · 2026-12-02 18:36 · ✅ Feito

> deixe mais efeitos ao fazer drift de fumaçã

**Como ficou:** Mais fumaça no drift. `src/render/effects.ts`.

## R011 · 2026-12-02 18:36 · ✅ Feito

> deixe mais efeitos ao fazer drift de fumaça e até faíscas estilo automodelistas ou outrun 2

**Como ficou:** Fumaça e faíscas estilo Auto Modellista / OutRun 2.

## R017 · 2026-12-02 19:25 · ✅ Feito

> dependendo do multiplicador de drift deixe efeitos tipo faísca igual no crazy taxi saindo das rodas, ou se for muito alto até pegando fogo como no need for speed nitro

**Como ficou:** Faíscas (Crazy Taxi) e fogo (NFS Nitro) pelo multiplicador; depois progressivo (R123).

## R018 · 2026-12-02 19:30 · ✅ Feito

> deixe efeitos de fumaça nas rodas na hora do drift igual de jogos arcades tradicionais

**Como ficou:** Fumaça arcade saindo das rodas.

## R025 · 2026-12-02 19:53 · ✅ Feito

> lembre-se de todos efeitos visuais que te pedi na hora do drift, quero deixar bem épico e com cara de arcade

**Como ficou:** Todos os efeitos visuais de drift reunidos.

## R033 · 2026-12-02 20:24 · ✅ Feito

> deve sair fumaça dos pneus ao realizar drift igual no outrun 2

**Como ficou:** Fumaça dos pneus como no OutRun 2.

## R036 · 2026-12-02 20:30 · ✅ Feito

> quero efeito de fumaça ao fazer o drift

**Como ficou:** Fumaça no drift.

## R043 · 2026-12-02 20:40 · ✅ Feito

> melhore os efeitos de fumaça,se precisar baixe assets, deixe mais variada e mais épica

**Como ficou:** Fumaça variada (atlas próprio). `src/render/smokeAtlas.ts`.

## R047 · 2026-12-02 20:49 · ✅ Feito

> dependendo do ranking, alem da fumaça, deve sair faíscas das rodas, ou até fogo, estilo crazy taxi ou need for speed nitro

**Como ficou:** Faíscas e fogo pelo rank; progressivo em R123.

## R122 · 2026-12-03 02:43 · ✅ Feito

> quando os carros baterem nos guardrails deve soltar faíscas e efeitos estilo de burnout 3, baixe assets ou use efeitos de iluminação se precisar

**Como ficou:** Faíscas e flash estilo Burnout 3 nas batidas e raspadas. `src/render/impact.ts`.

## R123 · 2026-12-03 02:47 · ✅ Feito

> Quero melhorar os efeitos do Drift, a fumaça deve ser parcial de ir aumentando de acordo com o tempo do Drift, as marcas no chão deixadas pelo pneu deixe como nos jogos de initial D, os efeitos de fogo devem ser crescente, quanto mais tempo mais incendiando ele vai, desde iniciar em faíscas . Para depois virar leves labaredas para depois virar fogo como é hoje, deixe as transições bem fluidas e que levem tempo para acontecer de maneira bem progressiva

**Como ficou:** Fumaça crescendo com o tempo de drift, marcas estilo Initial D, faíscas → labaredas → fogo.

## R135 · 2026-12-03 06:57 · ⏳ Pendente

> Vamos melhorar os efeitos de fumaça deixando o efeito mais refinado e saindo a partir dos pneus mesmo como nas imagens de referência

**Critérios de aceite:**
- [ ] Fumaça mais refinada, nascendo no contato dos pneus traseiros com o asfalto (não do centro do carro), como nas duas referências (jato baixo que se abre em nuvem atrás de cada roda).
- [ ] Jato denso e branco logo atrás de cada pneu, que se expande e esmaece com suavidade, sem quadrados nem cortes duros.
- [ ] Sem perder desempenho: a contagem continua escalada pela qualidade.

## R136 · 2026-12-03 06:57 · ⏳ Pendente

> Mandando outra referência de fumaças para deixar mais refinado no nosso game também

**Critérios de aceite:**
- [ ] Referência em pixel art: duas plumas brancas separadas, uma por roda traseira, com puffs arredondados e contorno limpo que sobem e se espalham para trás.
- [ ] A fumaça do jogo deve ler como duas colunas distintas (uma por pneu) no começo e se juntar atrás do carro.

## R137 · 2026-12-03 06:57 · ⏳ Pendente

> Deixe as marcas de pneus mais parecidos com essa referência

**Critérios de aceite:**
- [ ] Marcas de pneu como na referência (Asphalt 3D): faixas escuras e nítidas, uma por pneu traseiro, contínuas nas curvas, com bordas definidas e leve variação de opacidade.
- [ ] Também nas dianteiras em drift forte, mais fracas; somem devagar com a distância e o tempo.

## R143 · 2026-12-03 06:57 · ⏳ Pendente

> Se precisar baixar alguma lib para desenhar melhor as fumaças baixe

**Critérios de aceite:**
- [ ] Se ajudar, usar uma lib (licença permissiva) para desenhar melhor a fumaça; caso contrário, refinar o shader próprio. Registrar a decisão.
