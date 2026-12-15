# Validação 04 — Simulações e exemplos numéricos

## Resultado do laboratório numérico

Seis cenários sintéticos executados com passo de 0,1 s durante 60 s, comparando a mesma condição inicial ON e OFF. Não representam telemetria do jogo real. O modelo de física substituta está documentado em `../fixtures/README.md`.

| Cenário | Gap último/líder OFF (m) | ON (m) | Gap médio OFF (m) | ON (m) | Líder final OFF / ON | Mudanças líder OFF / ON |
|---|---:|---:|---:|---:|---|---|
| duel_equal | 250.00 | 124.57 | 250.00 | 175.90 | A / A | 0 / 0 |
| duel_slower_chaser | 420.00 | 212.98 | 336.53 | 233.55 | A / A | 0 / 0 |
| leader_too_fast | 1246.67 | 821.03 | 746.80 | 557.67 | A / A | 0 / 0 |
| overtake_momentum | 176.67 | 175.19 | 83.49 | 84.87 | B / B | 1 / 1 |
| duel_collision | 439.48 | 183.88 | 392.87 | 274.76 | A / A | 0 / 0 |
| chain_four | 545.25 | 344.24 | 316.94 | 248.89 | A / A | 0 / 0 |

## Interpretação

- `duel_equal`: dois carros com teto natural igual. O auxílio reduz a distância; não garante ultrapassagem.
- `duel_slower_chaser`: o perseguidor naturalmente mais lento ganha oportunidade de aproximação com assistência.
- `leader_too_fast`: mesmo com saturação, o líder mantém grande vantagem; demonstra que o catch-up não é uma garantia.
- `overtake_momentum`: o perseguidor naturalmente mais rápido pode assumir liderança, e seu target de assistência cai. O carro não é desacelerado instantaneamente.
- `duel_collision`: impacto em t=12 s, carro B cai para 170 km/h; compara recuperação ON/OFF. O impacto permanece relevante.
- `chain_four`: quatro carros com performance diferente; carro C sofre impacto em t=20 s. Mostra a relação entre referência global/local e mudança de ordem.

## Exemplo cinemático independente

Líder a 300 km/h, perseguidor a 330 km/h e distância 200 m. Diferença = 30/3,6 = 8,333 m/s. Com velocidades constantes, tempo para alcançar = 24 s; após 10 s, gap ≈116,667 m. Se o perseguidor estiver a 280 km/h, gap cresce a 5,556 m/s. Não confundir cálculo de distância com cálculo de assistência.

## Duelo conceitual em 25 s (valores escolhidos para ilustrar fases, não saída do modelo normativo)

Líder mantém 300 km/h e rival naturalmente 290 km/h. Em cada intervalo de cinco segundos, fixe a velocidade ilustrativa do perseguidor indicada no começo do intervalo.

| Tempo (s) | Velocidade do perseguidor no próximo intervalo (km/h) | Gap ON (m) | Gap OFF (m) |
|---:|---:|---:|---:|
| 0 | 326 | 150.00 | 150.00 |
| 5 | 326 | 113.89 | 163.89 |
| 10 | 320 | 77.78 | 177.78 |
| 15 | 320 | 50.00 | 191.67 |
| 20 | 310 | 22.22 | 205.56 |
| 25 | 290 | 8.33 | 219.44 |

Ao chegar a gap≈8,33 m, a velocidade extra desaparece neste exemplo e o carro naturalmente mais lento pode voltar a perder distância. O modelo normativo, diferentemente, usa filtro e física contínua.

## Casos de playtest adicionais (a executar no jogo real)

| Situação | Resultado esperado qualitativo |
|---|---|
| Reta longa | Maior eficácia do teto, sem cap impossível |
| C1/circuito urbano | Retomadas limitadas por curva |
| Montanha/Hakone | Aderência e trajetória prevalecem |
| Drift challenge | OFF por padrão; pontuação e controles intactos |
| Boost OFF/Time Attack | Trajetórias idênticas ao baseline dentro da tolerância do motor |
| Posição lado a lado | Sem vantagem nova abrupta; momentum preservado |
| Fase final | Auxílio declina, resultado natural |
| Atraso deliberado | Não acumula reserva; sem vitória garantida |
| Rival rápido demais | Gap pode crescer, vitória não forçada |
| Pursuit captura | Não conceder escape pelo simples fato de polícia se aproximar |

A aprovação depende dos testes do jogo existente, não desta simulação isolada.
