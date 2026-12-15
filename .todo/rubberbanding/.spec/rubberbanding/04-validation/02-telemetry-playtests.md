# Validação 02 — Telemetria, laboratório e playtests

## Telemetria de desenvolvimento

Amostragem recomendada 5–10 Hz para logs; cálculo roda no tick de simulação. Registrar eventos relevantes imediatamente. Usar buffer circular limitado, exportação local e flag de debug; não logar indefinidamente por frame, nem exigir serviço externo.

| Campo | Unidade/valor | Uso |
|---|---|---|
| raceId, tick, elapsedS, configVersion, seed | IDs/números | Reproduzir sessão |
| competitorId, rank, mode, policy | valores estáveis | Identificar decisão |
| progressM, remainingDistanceM | m | Traçado e fase |
| leaderGapM, previousGapM | m | Demanda global/local |
| referenceIds, referenceSpeedMps, closingSpeedMps | ids, m/s | Explicar corrente |
| distanceDemand, speedFactor, phaseFactor | [0,1] | Componentes |
| profileScale, tuningFactor, collisionFactor, qualityFactor | [0,1] | Gates |
| targetIntensity, appliedIntensity, effectiveIntensity | [0,1] | Filtro e saída |
| accelerationMultiplier, requestedSpeedCapMps | fator, m/s/null | Comando |
| actualSpeedMps, actualAccelerationMps2 | m/s, m/s² | Resultado físico |
| state, reasonCodes | enum/lista | Explicabilidade |
| event | collision, overtake, reset, finish, configRejected etc. | Linha temporal |

Motivos mínimos: DISABLED, SHADOW, TIME_ATTACK, LEADER, DEAD_ZONE, INVALID_CONFIG, INVALID_SNAPSHOT, INVALID_ROUTE, INVALID_REFERENCE, FINISHED, LOW_SPEED, RESETTING, REVERSE, CONTROL_LOST, COLLISION_COOLDOWN, ABUSE, START_GRACE, FINISH_FADE, SPEED_CLOSING_LIMIT, TRACTION_LIMIT, SPEED_CAP_UNSUPPORTED, ABSOLUTE_CAP, STALE_COMMAND. Reason codes podem coexistir; indicar o gate dominante sem ocultar outros. Nenhum HUD novo obrigatório; overlay de dev opcional apresenta timeline, barras de intensidade e comparação ON/OFF.

## Métricas por corrida

| Métrica | Definição |
|---|---|
| Average gap | Média temporal da distância para líder entre ativos comparáveis; reportar por rank e por carro |
| Maximum gap | Máxima distância observada, excluir estados inválidos mas reportar sua quantidade |
| Finish gap | Diferença de tempos de chegada (s); metros apenas se medidos no mesmo instante |
| Time in battle | Fração de tempo em que predecessor elegível está a <=50 m |
| Overtakes | Mudanças reais de posição confirmadas, deduplicadas; excluir DNF/reset |
| Lead changes | Mudanças confirmadas de líder esportivo |
| Recovery time | Tempo após gap cruzar limiar de 150 m até <=50 m; se não ocorre, censurar e reportar |
| Collision recovery | Tempo até recuperar velocidade pré-impacto, separar assistência de perda natural |
| Boost duty cycle | Fração do tempo com effectiveIntensity>0,05 |
| Average boost | Média de effectiveIntensity por competidor |
| Cap violations | Comandos fora do cap ou alterações diretas de movimento; meta zero |
| Skill-to-win correlation | Taxas de vitória por grupo de habilidade/controladores fixos |
| Exploit success | Diferença de tempo/resultado entre pilotagem limpa e atraso deliberado |

## Plano de experimentação

1. Baseline OFF com pelo menos 10 seeds representativas por pista/perfil, se motor determinístico. Salvar inputs e resultado. Shadow deve reproduzir baseline físico.
2. Comparar ON com mesmas seeds e condições, reconhecer que tráfego/IA pode divergir após mudança de comportamento.
3. Testar reta longa, traçado urbano e técnico; em 1v1, 1v3, carros equivalentes e diferentes. Grupos de IA determinística iniciante/intermediária/elite, mais sessão humana manual.
4. Alterar apenas um parâmetro por rodada, medir efeitos e sensação. Prioridade: aceitação física, depois distância, aceleração, suavização, corrente, teto e fase final.
5. Comparar ablação: sem corrente (wL=1), sem teto, sem fade, sem gates opcionais. Não desabilitar invariantes de segurança.
6. Repetir baseline após qualquer modificação de integração. Registrar seed, versão do código e config, mapa, carro, driver e resultado.

## Critérios de liberação propostos (não números de Wangan)

| Critério | Gate |
|---|---|
| Regressão OFF, violações de cap, teleporte, bypass de colisão | Zero regressões/violações observadas; todos P0 passam |
| Robustez | Sem NaN, vazamento de estado ou exceções não tratadas |
| Assistência | Em cenários representativos, reduz gap médio vs OFF sem exigir convergência a zero |
| Habilidade | Piloto elite continua vencendo mais frequentemente que iniciante com mesmo carro; não exigir taxa universal antes de medir baseline |
| Sandbagging | Atraso deliberado não melhora sistematicamente tempo/resultado na bateria de seeds |
| Identidade do carro | Vantagens relativas em retas/curvas preservadas por avaliação qualitativa e dados |
| Experiência | Sem relatos recorrentes de aceleração impossível, ultrapassagem automática, final forçado ou drift quebrado |

Métricas-alvo quantitativas de sensação devem ser calibradas com baseline do jogo, não inventadas como critérios finais universais. Nunca otimizar exclusivamente finish gap.

## Rollout

Etapa 0: OFF. Etapa 1: shadow. Etapa 2: BATTLE aceleração apenas, sessões de dev. Etapa 3: ativar teto opcional após testes. Etapa 4: playtest com perfis. Etapa 5: opt-in de usuário. Manter OFF e remover comandos ativos em rollback. Não alterar saves de carros. Registro de decisões e changelog de presets obrigatório.
