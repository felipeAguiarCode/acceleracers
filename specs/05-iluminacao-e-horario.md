# Spec 05 · Iluminação, sol e horário das fases

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R016 · 2026-12-02 19:21 · ✅ Feito

> quero que o jogo ganhe aquele aspecto de sol batendo, e reflexos de luz, use libs de iluminação e particulas se precisar, quero algo bem arcade

**Como ficou:** Sol batendo, flare, bloom e brilhos especulares. `src/render/sunFlare.ts`, `src/render/post.ts`.

## R050 · 2026-12-02 20:53 · ↪️ Substituído

> quero que tenha a fase de dia e a fase a noite

**Como ficou:** Substituído por R53 e R111: todas as fases são noturnas.

## R053 · 2026-12-02 21:01 · ✅ Feito

> por default todas as fases do jogo serão a noite

**Como ficou:** Noite por padrão.

## R056 · 2026-12-02 21:09 · ✅ Feito

> os efeitos de iluminação estão muito estourados, melhore isso

**Como ficou:** Bloom e exposição ajustados.

## R058 · 2026-12-02 21:13 · ✅ Feito

> os efeitos dos farois dianteiros não estão naturais, deixe natural e mais fraco e com um botão para desligar

**Como ficou:** Faróis naturais e mais fracos, com botão para desligar.

## R062 · 2026-12-02 21:42 · ↪️ Substituído

> nas fases de dia deixe um efeito de sol rebatendo, use a lib de luzes

**Como ficou:** Sem fases de dia desde R111; o flare do sol continua no visual.

## R253 · 2026-12-04 11:00 · ✅ Feito

> Hoje o farol dianteiro de todos os carros está bugado: fazer uma configuração para cada carro de onde fica o ponto luminoso e criar o efeito de feixe de luz dianteiro, iluminando o trecho da pista à frente.

**Critérios de aceite:**
- [x] Cada carro tem a sua configuração de faróis (posição dos dois pontos luminosos dianteiros em relação ao modelo: altura, largura, avanço), medida no modelo de cada um, para o brilho nascer exatamente nos faróis e não flutuar fora do carro nem ficar dentro da carroceria.
- [x] Os carros com faróis escamoteáveis (AE86, RX-7, MX-5, NSX, 300ZX, F40, Countach, Diablo, Testarossa, 512 TR…) têm o ponto no lugar onde o farol fica.
- [x] Feixe de luz dianteiro visível: cones/fachos claros saindo dos faróis e uma mancha de luz iluminando o asfalto à frente do carro, mais forte à noite, acompanhando a direção e a inclinação do carro, também no rival.
- [x] Funciona com farol ligado/desligado e com a opção de faróis do setup; sem custo de desempenho perceptível.
- [x] Testado no navegador em segundo plano e sem som com vários carros; README e specs atualizados.

**Como ficou:** Cada um dos 49 carros tem o ponto do farol medido no próprio modelo (`CAR_HEADLAMPS` em `src/carLights.ts`). A medição foi feita numa folha de vistas de frente e de lado com grade de 5 cm, no mesmo espaço em que o renderer põe o modelo. Os escamoteáveis usam o farol que o modelo mostra: o AE86 e o 180SX com os faróis levantados, e o NSX com o ponto na tampa.
O brilho, a luz de spot e os fachos nascem na lente, para o jogador e para o rival (`headLamp`). À noite, os faróis mostram:
- **fachos** que sempre ficam de frente para a câmera, com perfil gaussiano, saindo das lentes;
- uma **mancha de luz no asfalto** à frente, que acompanha a altura da pista, só no asfalto e no acostamento (`src/render/headBeams.ts`).
Tudo é feito com malhas aditivas, sem luz nova, então não recompila material. Testado em `tests/car-lights.test.ts` e no navegador headless e sem som com vários carros, de frente, de cima e o rival por trás.

## R272 · 2026-12-04 19:00 · 📌 Regra permanente

> Todas as pistas são sempre à noite.

**Critérios de aceite:**
- [x] Toda pista, atual ou futura, roda sempre à noite; não há opção de dia.
- [x] O cenário de cada pista nova é pensado e conferido à noite: luzes, brilho e contraste.

**Como ficou:** Todas as pistas são sempre à noite: o jogo fixa o horário noturno (`renderer.setTimeOfDay('night')` em `src/main.ts`), e toda pista nova é desenhada e conferida à noite.
