# Integração 01 — Arquitetura e contratos

## Estrutura lógica (adaptar ao repositório)

Race Manager → Snapshot Adapter → Rubberbanding Controller → Assistance Command → Driver/Vehicle Adapter → Física existente. Race Manager e Física permanecem donos de classificação, progresso, posição e velocidade. Telemetria observa, não interfere. Race Director opcional é outra fonte de demanda que passa pelo orçamento comum.

### ADR-01 — Separar decisão e atuação

Decisão: domínio puro e independente de Three.js; integração fina com motor existente. Motivo: testar sem render, preservar gameplay e permitir desligar. Alternativas rejeitadas: escrever velocidade diretamente, alterar todas as forças por multiplicador global, codificar por carro em cada update. Consequência: Codex deve identificar o ponto real de aplicação da força longitudinal. Não presumir nomes de arquivos existentes.

### ADR-02 — Política por modo

Decisão: um controlador por sessão e política mutuamente exclusiva. Story é extensão de demanda, não outra política cumulativa. Motivo: evitar stacking e regras contraditórias. Desvantagem: exige roteamento explícito de modos. Alternativa rejeitada: todos os modos compartilham boost global.

### ADR-03 — Snapshot consistente

Decisão: uma leitura imutável por tick e cálculo de todas as saídas antes da aplicação. Motivo: eliminar dependência de ordem de iteração e feedback recursivo. Custo: snapshot O(n), ordenação O(n log n); 2–4 competidores é trivial. Para grandes grids, otimizar só após profiling.

## Contrato de entrada — RaceSnapshot

| Campo lógico | Tipo/unidade | Obrigatoriedade | Regra |
|---|---|---|---|
| raceId | string | sim | Único por sessão |
| tick | inteiro >=0 | sim | Monotônico por sessão |
| elapsedS, dtS | segundos | sim | Finito; relógio de simulação |
| status | ready/running/paused/finished | sim | Só running calcula |
| mode | enum do jogo | sim | Mapeamento explícito para política |
| policy, presetId | enum/string | sim | Imutável durante sessão normal |
| routeId, routeVersion | string | sim | Identidade e revisão do traçado |
| isFinalLap | boolean | condicional | Obrigatório em circuitos para fade |
| competitors | coleção | sim | IDs únicos, snapshot completo |

## Contrato — CompetitorSnapshot

| Campo lógico | Tipo/unidade | Regra |
|---|---|---|
| id | string | Estável por sessão |
| kind | human/npc/ghost/traffic | Tráfego excluído; ghost passivo excluído |
| progressM | m | Progresso validado, acumulado |
| longitudinalSpeedMps | m/s | Projeção no sentido da rota, não magnitude da velocidade em ré |
| remainingDistanceM | m ou null | Na rota atual, inclui voltas restantes |
| routeComparable | boolean | Determinado pelo Race Manager |
| status | active/finished/dnf/resetting/offTrack/disconnected | Somente active elegível |
| controlEligible | boolean | Sem perda de controle bloqueante |
| naturalSpeedCapMps | m/s ou null | Teto base, nunca valor modificado |
| absoluteArcadeSpeedCapMps | m/s ou null | Deve >= natural cap para permitir boost extra |
| supportsExtraSpeedCap | boolean | Autorização explícita do adaptador e veículo |
| profileScale, tuningFactor | [0,1] | Padrão 1 |
| qualityFactor | [0,1] | Opcional, padrão 1 |
| throttle, brake, driftActive, safeLongitudinalBudget | dados do motor | Opcionais, usar só se confiáveis |
| collisionEvents | coleção | IDs, timestamp sim, magnitude/severity se disponível |

## Contrato — AssistanceCommand

| Campo | Tipo | Significado |
|---|---|---|
| raceId/tick/competitorId | ids | Rejeitar stale commands |
| targetIntensity | [0,1] | Demanda calculada |
| appliedIntensity | [0,1] | Estado suavizado |
| effectiveIntensity | [0,1] | Gateado |
| accelerationMultiplier | número | 1 a 1+cap em BATTLE |
| requestedSpeedCapMps | número ou null | null = não substituir teto base |
| skillAssist | [0,1] | 0 no MVP; só usar se ativado |
| state, reasonCodes | enum/lista | Diagnóstico |
| referenceIds | ids | Líder/predecessor utilizados |

Saída neutra: target/applied/effective=0, accelerationMultiplier=1, requestedSpeedCapMps=null, skillAssist=0, motivos do estado. `null` significa ausência de override, não limite infinito ou zero. Em shadow mode, calcular comandos hipotéticos mas enviar sempre neutro à física; separar campo de diagnóstico da saída aplicada. A física pode rejeitar qualquer comando por segurança e informar razão. O próximo tick lê o resultado real.

## Sequência de integração

1. Race Manager atualiza participantes e rota/checkpoints a partir do estado físico do tick anterior.
2. Adaptador coleta e valida snapshot no relógio fixo da simulação.
3. Controller ordena ativos, calcula target e estados, emite comando para cada elegível e neutro para os demais.
4. Driver/vehicle adapter aplica comando somente na etapa autorizada do modelo de condução e força longitudinal; preservar inputs.
5. Physics engine integra movimento uma vez, resolve contato, marcha, tração, limites.
6. Atualizar progresso e telemetria para próximo tick. Nunca aplicar duas vezes no mesmo tick.

Se o motor trabalha com `targetSpeed` e não força, mapear para alvo limitado pelo envelope já existente, sem alterar velocidade real. Em modelos cinemáticos sem aceleração explícita, usar limite de taxa de variação existente; se inexistente, registrar bloqueio e propor adaptador pequeno, não alterar física global. Em multiplataforma, não acoplar a lógica ao FPS.

## Estrutura de módulos sugerida (não obrigatória)

| Módulo lógico | Função |
|---|---|
| rubberbanding.types | Tipos e enumerações |
| rubberbanding.config | Validação e resolução de presets |
| rubberbanding.curves | Funções puras de curva |
| rubberbanding.progress | Adaptador de progresso |
| rubberbanding.policy | OFF / BATTLE / extensões |
| rubberbanding.state | Filtro, cooldown, lifecycle |
| rubberbanding.controller | Orquestração do tick |
| rubberbanding.adapter | Único ponto de atuação |
| rubberbanding.telemetry | Eventos/debug/replay |
| rubberbanding.tests | Unitários, contratos e integração |

Respeitar a arquitetura real. Não criar duplicatas de Race Manager, Vehicle Controller ou outro sistema existente.
