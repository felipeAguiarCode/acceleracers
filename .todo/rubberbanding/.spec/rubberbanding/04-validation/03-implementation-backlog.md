# Validação 03 — Backlog, riscos e entregas

| ID | Tarefa | Depende de | Evidência de conclusão |
|---|---|---|---|
| B01 | Auditoria de repositório e baseline | — | Mapa de módulos, testes atuais, riscos |
| B02 | Config loader, validação e OFF | B01 | T11/T14/T15 |
| B03 | Snapshot e progresso | B01 | T13/I07/I08/I10 |
| B04 | Curvas, referência híbrida e targets | B02/B03 | T01–T05/T12/T19/T20 |
| B05 | Lifecycle, filtro e gates | B04 | T06–T08/T16/T21–T30 |
| B06 | Shadow telemetry | B05 | I15; comparação fixture |
| B07 | Adapter aceleração | B06 | I01–I06/I14/I16/I22 |
| B08 | Teto opcional | B07 | T09/T10/T28/T29; teste momentum/RPM |
| B09 | Presets, finish fade, anti-abuso mínimo | B07 | T17/T18/I13/I17/I21 |
| B10 | Playtests e calibração | B07/B09 | Relatório ON/OFF e regressão |
| B11 | Ativação por flag | B10 | Aprovação, rollback documentado |
| B12 | Story/Classic/Pursuit opcionais | B11 + aprovação | I19/I20 e testes específicos |

## Riscos

| Risco | Mitigação |
|---|---|
| Engine cinemática aplica clamp instantâneo | Não usar teto extra; adaptar taxa de aceleração sem mudar posição |
| Progresso não monotônico / fork ambíguo | Exigir rota comparável; neutralizar em invalidade |
| Dupla aplicação de força | Único adapter e comando por tick; assert contra stale |
| IA perde controle com aceleração extra | Limites de tração e segurança prevalecem; caps menores |
| Drift e pontuação alterados | Não mexer em grip/score; regressão OFF |
| Líder vira alvo de penalidade oculta | BATTLE apenas positivo; CLASSIC_AI isolado |
| Boost em cadeia gera bunching | Pesos limitados, sem recursão, speedFactor, zona neutra |
| Exploração da reta final | Fade individual, sem reserva, manter consequências |
| Regressão de desempenho | Perfil O(n log n), logs limitados, monitorar antes de otimizar |
| Preset mal configurado | Validação estrita e fail-safe OFF |
| Falta de acesso a repositório | Não assumir APIs, localizar contratos no audit |

## Revisão final para Codex

Confirmar que documentação e config são consistentes, novos módulos seguem convenções do repositório, testes verificam invariantes (não apenas caminho feliz), e nenhuma regra proprietária é afirmada como reproduzida. Não declarar fidelidade exata a Wangan. Entregar lista de arquivos, comandos reais executados, resultados, limitações, comparação baseline e plano de rollback.
