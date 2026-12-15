# Rubberbanding / Wangan-inspired Race Pacing

**Versão:** 1.0.0 | **Data:** 2026-12-13 | **Tipo:** especificação de produto e engenharia, não código de produção.

Pacote para adicionar uma camada de competitividade dinâmica a um jogo de corrida arcade existente, inspirada em Wangan Midnight Maximum Tune, sem substituir a dirigibilidade, HUD, física, IA de tráfego, mapa ou sistema de corrida já existentes.

## Como utilizar com Codex

1. Extraia este ZIP na raiz do repositório. Preserve a pasta `.spec/rubberbanding/`. O README deste ZIP pode ser lido sem sobrescrever o README do seu jogo: em caso de conflito, mova somente `.spec/rubberbanding/`.
2. Abra o Codex no repositório e cole o conteúdo de `.spec/rubberbanding/CODEX-PROMPT.md`.
3. Solicite primeiro a etapa de auditoria e integração. Não mande reescrever o jogo. O Codex deve localizar os contratos existentes antes de propor mudanças.
4. Implemente o MVP com feature flag e Boost OFF verificável, depois o modelo de batalha, integração física, testes e balanceamento. Só habilite o preset final após os testes.
5. Execute a suíte de testes e os cenários de validação. Os dados numéricos são referências iniciais, não garantias de experiência em uma física real.

## Ordem de leitura

| Ordem | Arquivo | Papel |
|---|---|---|
| 1 | `.spec/rubberbanding/START-HERE.md` | Escopo, decisões e requisitos |
| 2 | `.spec/rubberbanding/01-research/` | Estudo geral e Wangan, evidências |
| 3 | `.spec/rubberbanding/02-core/` | Modelo formal, curvas, estados e presets |
| 4 | `.spec/rubberbanding/03-integration/` | Contratos, IA, física, modos, integração |
| 5 | `.spec/rubberbanding/04-validation/` | Simulações, casos de teste, observabilidade e rollout |
| 6 | `.spec/rubberbanding/config/` | Configuração JSON de referência, versionada |
| 7 | `.spec/rubberbanding/fixtures/` | Dados sintéticos para testes e comparação |
| 8 | `.spec/rubberbanding/CODEX-PROMPT.md` | Instrução operacional para implementação |

## Hierarquia normativa

O escopo e os invariantes em START-HERE prevalecem. Para comportamento exato, consulte o modelo matemático e contratos do core. O JSON define os valores iniciais do preset (deve concordar com o core). Os testes verificam esses contratos; os exemplos de estudo não são requisitos normativos. Se houver conflito, pare a mudança afetada, documente a divergência e proponha a menor resolução. Não copie números ilustrativos de Wangan como se fossem medições oficiais.

**Limites:** não foi fornecido o repositório do jogo; os adaptadores e caminhos concretos serão descobertos pelo Codex. Não há engenharia reversa, acesso ao código proprietário de Wangan nem execução de testes dentro do jogo. A implementação fica a cargo do Codex. O pacote contém somente documentação, configuração de referência e dados de simulação.
