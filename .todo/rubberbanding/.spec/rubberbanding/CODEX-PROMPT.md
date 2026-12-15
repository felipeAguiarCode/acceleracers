# Prompt mestre para Codex

Você é o engenheiro responsável por integrar um sistema de Rubberbanding inspirado em Wangan Midnight Maximum Tune ao jogo de corrida existente neste repositório. Leia todo o diretório `.spec/rubberbanding/`, especialmente START-HERE, o core, os contratos, a configuração e os casos de teste. O objetivo é implementar o comportamento especificado, não recriar o jogo proprietário nem reconstruir o jogo atual.

## Fase 0 — Audit antes de escrever código

- Inspecione AGENTS.md, documentação, scripts de build/test, dependências, linguagem e convenções já utilizadas. Identifique Race Manager, controlador do jogador, IA, veículo, física, progresso na pista, voltas/checkpoints, drift, eventos de colisão, relógio da simulação, configurações, HUD e modos de jogo.
- Determine as unidades atuais e a autoridade de cada dado. Confirme como obter progresso contínuo na rota, como tratar ramificações e como aplicar um multiplicador sem violar a física.
- Mapeie cada contrato para módulos existentes. Não invente rotas, classes, APIs ou arquivos que não existem. Se faltar um ponto de integração, proponha o menor adaptador possível.
- Produza um plano com arquivos a modificar, novos módulos, riscos, testes e passos de rollback. Se não existir acesso ao repositório, não alegue implementação concluída.

## Fase 1 — Core puro e testes

- Implemente a política BATTLE e OFF primeiro; use TypeScript se a stack existente o suportar. Tipagem explícita, funções curtas, nomes em inglês; `get*` para leitura/cálculo, `load*` para carregamento, `set*` para mutação; constantes UPPER_SNAKE_CASE, variáveis lowerCamelCase.
- Use os contratos e fórmulas do core, respeitando SI internamente. Valide configs e dados de entrada. Sem dependência de Three.js, renderer, DOM, wall clock ou rede no domínio.
- Teste em AAA (Arrange, Act, Assert), incluindo invariantes e fixtures. Não altere os números esperados para mascarar falhas.

## Fase 2 — Integração incremental

- Conecte snapshots e estado de corrida em shadow mode, sem aplicar assistência. Compare logs a fixtures e observe ordenação e progressão.
- Adicione adaptador de assistência de aceleração à física existente. Não sobrescreva posição ou velocidade; nunca altere aderência para favorecer um carro. Preserve controles e dirigibilidade, incluindo drift.
- Habilite speed cap extra somente se a física e o veículo declararem suporte; caso contrário, apenas aceleração/IA. Não implemente um segundo integrador de física.
- Aplique suavização, regras de colisão, proteção contra abuso, regras de chegada e fallback OFF. Integre IA por limites e decisões existentes, não por teleporte ou script de resultado.

## Fase 3 — Validação e balanceamento

- Execute testes unitários, de integração, replay e build/lint/typecheck existentes. Faça cenários 1v1, 4 carros, acidente, pista técnica, reta, ultrapassagens, Boost OFF e Time Attack.
- Use os dados sintéticos como oráculos numéricos, não como comportamento real garantido. Compare baseline OFF e ON com mesma seed e inputs quando possível.
- Ative debug apenas por flag. Faça relatório de métricas, divergências e limitações. Mantenha feature flag OFF por padrão até aprovação de playtest.

## Fase 4 — Extensões opcionais

Apenas se o repositório já tiver os modos correspondentes ou se o usuário aprovar: CLASSIC_AI, Story Director, Pursuit e multiplayer. Não transformar esta tarefa em reescrita completa de AI, HUD, renderização ou corrida.

## Entregáveis do Codex

1. Plano auditável e lista de alterações reais.
2. Código modular e testes automatizados.
3. Configuração carregada/validada e flag OFF funcional.
4. Evidências de build e testes, incluindo falhas ou bloqueios.
5. Relatório de compatibilidade com HUD, controles, drift, tráfego e modos existentes.
6. Instruções para habilitar/desabilitar, ajustar presets e reverter sem quebrar dados salvos.

## Proibições

Não copiar o código ou assets proprietários de Wangan; não inventar parâmetros oficiais; não modificar física-base permanentemente; não forçar vitória/derrota; não conceder boost ao trânsito; não editar controles, câmera, HUD ou rotas sem necessidade. Não declarar testes que não foram executados. Se existir conflito, registre e resolva conforme a hierarquia normativa.
