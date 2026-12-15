# Validação 01 — Matriz de aceitação e testes (AAA)

Executar com o runner existente. Cada caso deve seguir Arrange / Act / Assert, incluindo configuração, snapshot ou simulação inicial, operação e resultado. Prioridade P0 bloqueia a liberação. Testes puros devem comparar números com tolerância de 1e-6; fixtures CSV têm arredondamento a 6 casas (tolerância 2e-5). Testes físicos têm tolerância do integrador existente, jamais compensar desvio alterando a fixture. Não usar snapshots visuais como única prova.

## A. Core e configuração

| Caso | Requisito | Arrange | Act | Assert | Pri |
|---|---|---|---|---|---|
| T01 | RB-04 | D=50,S=450 | Calcular F(0), F(50), F(450), F(600) | 0,0,1,1 | P0 |
| T02 | RB-04 | Preset Arcade | Calcular F(150,250,350) | 0,15625; 0,5; 0,84375 | P0 |
| T03 | RB-04 | 1v1 gap=250, velocidades iguais, fatores=1 | Calcular target | 0,5 para perseguidor e 0 para líder | P0 |
| T04 | RB-04 | gL=300, gP=100, wL=0,6 | Calcular demanda | 0,42734375 | P0 |
| T05 | RB-04 | c=10 m/s; start=5; full=15; min=0,35 | Calcular speedFactor | 0,675 | P0 |
| T06 | RB-05 | applied=0; target=0,5; tau=2 | Avançar 2 s em substeps | 0,3160602794 | P0 |
| T07 | RB-05 | applied=0,8; target=0; tau=3 | Avançar 3 s em substeps | 0,2943035529 | P0 |
| T08 | RB-05 | target fixo, estado igual | 2 s com dt 0,01/0,1/0,2 | Intensidades finais iguais, tolerância | P0 |
| T09 | RB-06 | Eff=0,5; cap=310 km/h; suporte extra | Gerar comandos | accel=1,15; teto 325,5 km/h, dentro do cap absoluto | P0 |
| T10 | RB-06 | Mesmo caso, sem suporte extra | Gerar comandos | teto null; aceleração ainda limitada | P0 |
| T11 | RB-12 | S<=D, tau<=0, NaN, peso>1, cap inválido | Carregar | Rejeitar, OFF com motivo | P0 |
| T12 | RB-04 | Amostra de gaps crescentes | Calcular F para cada curva | Monotonicidade e [0,1] | P0 |
| T13 | RB-02 | Mesmos 4 competidores, ordem do array permutada | Calcular | Mesmas saídas por ID | P0 |
| T14 | RB-09 | Time Attack com config ON | Resolver política | OFF, saída neutra | P0 |
| T15 | RB-09 | Corrida OFF, estado anterior positivo | Tick | Todos modificadores neutros, estado limpo | P0 |
| T16 | RB-10 | Perseguidor com applied=0,6 ultrapassa | Reordenar e avançar | Target novo líder=0, estado decai, velocidade não escrita | P0 |
| T17 | RB-13 | Restam 300 m; fade=600; fase ativa | Calcular phaseFactor | 0,5, se startFactor=1 | P1 |
| T18 | RB-13 | Start grace=3, ramp=4, elapsed=5 | Calcular startFactor | 0,5 | P1 |
| T19 | RB-04 | predecessor inválido, líder válido | Calcular | Usar F(gL), motivo fallback | P0 |
| T20 | RB-07 | Líder inválido para referência | Calcular | Neutro, motivo; não inventar referência | P0 |
| T21 | RB-07 | applied=0,7, impacto significativo | Tick | applied=0, target=0, saída neutra, cooldown | P0 |
| T22 | RB-07 | cooldown=1, ramp=2; impacto t=10 | Avaliar t=10,5/11/12/13 | Gate 0/0/0,5/1 | P0 |
| T23 | RB-07 | Mesmo ID de colisão repetido | Processar | Cooldown não reinicia | P1 |
| T24 | RB-14 | Frenagem legítima em curva/drift | Processar | Sem marca de abuso por esse fato | P0 |
| T25 | RB-17 | profileScale=0,5; tuningFactor=0,8; demanda=0,5 | Calcular target | 0,2 com demais fatores 1 | P1 |
| T26 | RB-09 | Pause/resume com longo tempo real | Tick | Sem dt acumulado; reset da saída, relógio congelado | P0 |
| T27 | RB-18 | dt negativo, não finito ou maior que maxTick sem substeps | Tick | Fail-safe neutro, reason code | P0 |
| T28 | RB-12 | Cap natural 310, absoluto 320, Eff=1 | Gerar teto | 320 km/h, não 341 | P0 |
| T29 | RB-12 | Cap absoluto abaixo do natural | Validar adaptador | Não reduzir natural; neutro e erro | P0 |
| T30 | RB-05 | target zero, applied abaixo epsilon | Tick | Estado e comando exatamente neutros, sem clamp de velocidade | P0 |

## B. Integração com jogo

| Caso | Requisito | Cenário | Critério | Pri |
|---|---|---|---|---|
| I01 | RB-08/09 | Replay OFF comparado ao baseline anterior à integração, mesmos inputs e seed | Progresso/velocidade/eventos/resultados equivalentes dentro da tolerância do motor | P0 |
| I02 | RB-06 | Aceleração com assist e depois OFF | Mudança de força limitada, sem escrita de posição ou velocidade, sem multiplicação cumulativa | P0 |
| I03 | RB-06/08 | Curva com aderência saturada | Restrições de tração prevalecem, não aumentar grip | P0 |
| I04 | RB-08 | Drift com OFF e ON | OFF preserva trajetória/pontos; ON não muda regra de drift nem pontuação | P0 |
| I05 | RB-07/08 | Colisão com parede/trânsito | Mesma resolução física; assistência zera e retoma após gate | P0 |
| I06 | RB-08 | Tráfego civil e NPC de corrida | Só rival pode receber auxílio; tráfego excluído do snapshot competitivo | P0 |
| I07 | RB-01 | Viaduto, carros espacialmente próximos mas longe na rota | Gap calculado pela rota, não distância 3D | P0 |
| I08 | RB-01/18 | Cruzar linha de volta | Progresso contínuo e gap correto; não inverter ordem falsa | P0 |
| I09 | RB-18 | Carro tomou volta | Par inválido, assistência não fixa em máximo indefinidamente | P1 |
| I10 | RB-18 | Fork incompatível e depois junção | Neutro no trecho incompatível, retoma de zero em rota válida | P0 |
| I11 | RB-18 | DNF, finish, respawn e restart | Limpeza de estado, sem reutilizar boost anterior | P0 |
| I12 | RB-10 | Duelo lado a lado e alternância de líder | Sem salto de velocidade; sem oscilação espúria de ranking | P0 |
| I13 | RB-13 | Líder cruza chegada com diferença grande | Resultado imutável; sem usar finalizado como referência | P0 |
| I14 | RB-08 | HUD, áudio, marchas e controles | Velocímetro real; controles e UI preservados, sem erro de limiter | P0 |
| I15 | RB-11 | Shadow mode | Log de target não zero, saída física neutra | P0 |
| I16 | RB-05 | Render 30/60/120 FPS, mesma sequência de ticks | Mesma trajetória conforme determinismo do motor | P0 |
| I17 | RB-14 | Stop/go, reset repetido, freio válido | Sem reserva acumulada; sem punir frenagem legítima | P1 |
| I18 | RB-17 | Dois veículos com tuning diferente | Identidade natural e saves intactos; não sobrescrever stats | P1 |
| I19 | RB-15 | Evento Story + catch-up | Usar max, não soma; gates e orçamento comuns | P2 |
| I20 | RB-16 | Pursuit na zona de captura | Não acelerar fugitivo pela proximidade; captura/fuga intactas | P2 |
| I21 | RB-09 | Troca para Hardcore antes de nova sessão | Nenhum estado residual da sessão anterior | P0 |
| I22 | RB-12 | Comando stale ou raceId errado | Adaptador rejeita e usa neutro | P0 |

## C. Propriedades (gerativas, seed fixa)

G01: para pelo menos 1.000 entradas válidas de gaps, speeds e fatores, verificar finitude e bounds. G02: preservar invariância à permutação dos competidores. G03: todos os gates duros geram saída neutra mesmo com applied anterior alto. G04: para target fixo e sem gates, filtro não ultrapassa alvo. G05: nenhuma saída BATTLE inferior ao multiplicador 1. G06: aplicação de saída não altera dados base persistentes. Use inputs de fronteira e valores extremos finitos; reportar seed de falha.

## D. Definition of Done

Cada P0 passa; P1 aplicáveis passam ou estão explicitamente desabilitados e registrados; P2 só se implementado. Build, lint, typecheck e testes do repositório passam ou as falhas preexistentes são distinguidas com evidência. Relatório lista testes executados, resultados, ambientes, arquivos, configuração, limitações e rollback. Revisão manual confirma ausência de alterações de gameplay fora do escopo.
