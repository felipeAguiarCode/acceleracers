# Integração 03 — Modos de jogo e pacing narrativo

## Roteamento padrão

| Modo | Política | Regra |
|---|---|---|
| Arcade / Battle / VS com boost | BATTLE | Auxílio positivo aos perseguidores |
| Hardcore / VS sem boost | OFF | Sem nenhum ajuste |
| Time Attack | OFF | Forçado, mesmo que preset ON |
| Story | BATTLE (padrão) | Director opcional, separado |
| Ghost passivo | OFF | Replay não pode ser manipulado |
| Ghost interativo | BATTLE opcional | Apenas com contrato físico válido |
| Drift Challenge | OFF por padrão | Não interferir em ranking/medição do desafio |
| Pursuit | PURSUIT opcional | Política própria, não empilhar BATTLE |
| Modo desconhecido | OFF | Fail-safe |

Não assumir que esses modos existem no repositório. O roteamento efetivo deve ser mapeado e testado. A preferência do jogador por ON/OFF pode ser selecionada antes da corrida; padrão global OFF até validação. Multiplayer real futuro: autorização da sessão e relógio/ordem são server/host authoritative; clientes não calculam multiplicadores com telemetria manipulável; sincronizar versão de config e raceId; não mudar presets no meio da disputa.

## CLASSIC_AI opcional

Reutilizar curva de distância e filtro. Gap = sHuman − sNPC. Em gap > deadzone, assistência positiva ao NPC. Em gap < -deadzone, ritmo conservador limitado ao NPC líder; jogador nunca modificado. Aplicar máximos separados, exemplo inicial 15% assistência de aceleração e 10% redução de ritmo. Não reduzir força mínima necessária a movimento; desativar redução a baixa velocidade/colisão/curvas de segurança. No caso de múltiplos humanos, esta política fica OFF até definição explícita de referência. Não empilhar com BATTLE.

## Story Director — opcional, não é rubberbanding proprietário

O diretor pode programar fases e eventos de personalidade. O capítulo define skill base e características naturais antes do início. Durante corrida, eventos podem solicitar intensidade adicional a partir de gatilho de progresso validado. A posição e o resultado não são alterados diretamente. Combinar demanda narrativa e BATTLE pelo maior valor (max) com cap e gates comuns, nunca somar bônus. Um evento que beneficiaria líder em BATTLE deve usar apenas escolhas de habilidade dentro do envelope natural; não conceder boost positivo novo ao líder. Se designer desejar exceção cinematográfica, deve definir uma política narrativa separada, explícita, com orçamento e testes; não no MVP.

| Fase ilustrativa de duelo 15 km | Progresso | Objetivo |
|---|---|---|
| Introduction | 0–2 km | Apresentação do rival, assistência gradual |
| First Attack | 2–5 km | Rival demonstra perfil |
| Competitive | 5–8 km | Disputa de posições |
| Rival Event | 8–10 km | Evento narrativo único e finito |
| Recovery | 10–12 km | Oportunidades de retomar contato |
| Final Battle | 12–15 km | Decisão real, fade nos últimos 600 m |

Evento: ID, janela de progresso, pré-condições, duração máxima, cooldown, intensidade limitada, motivo, condição de término e flag. Disparar uma vez por sessão; não repetir em reset/checkpoint salvo regra de capítulo. Desabilitar com Boost OFF se evento alterar assistência física; narrativa visual/diálogo pode continuar. A vitória depende de cruzar chegada antes do rival. Nenhum ataque invencível ou vitória scripted oculta.

## Pursuit — extensão opcional para perseguição policial no jogo

Objetivo diferente: polícia deve ter possibilidade real de captura e fugitivo de fuga. O controller de captura/fuga do jogo é autoridade; assistência não modifica contador ou gatilhos de vitória. Exemplo de faixas de distância longitudinal: 0–30 m zona de captura; 30–150 m disputa; 150–300 m risco; 300–500 m auxílio moderado à retomada da polícia (se NPC perseguidor ou jogador autorizado); >500 m possível fuga conforme regra existente. Valores são calibráveis, não parâmetros de NFS.

Em hipótese de jogador policial, não aumentar performance do fugitivo simplesmente porque a distância diminui ou captura está próxima. Pode reduzir discretamente o ritmo de fuga em gaps grandes somente se política escolhida permitir e sem reduzir abaixo da capacidade natural mínima. Não bloquear fuga por tempo infinito. Ao entrar na zona de captura, neutralizar ajustes que atrasariam o desfecho. Em hipótese de jogador fugitivo, usar regra espelhada apenas após aprovação específica. Se a pista permitir atalhos/ramificações, gap deve ser comparável e, se não for, desativar ajuste. Preserve HUD e mecânicas de perseguição existentes.
