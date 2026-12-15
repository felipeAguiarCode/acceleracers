# Especificação principal (PRD)

**ID:** RB-PRD-001 • **Status:** proposta pronta para implementação incremental • **Versão:** 1.0.0

## 1. Objetivo e contexto

Adicionar um sistema de rubberbanding modular a um jogo arcade de corridas já existente. O objetivo é proporcionar disputas próximas, recuperação após desvantagens e alternância de liderança sem determinar vencedores. A referência principal é a filosofia de battle e catch-up de Wangan Midnight Maximum Tune. O jogo existente, incluindo dirigibilidade, drift, câmera, HUD e outros modos, deve ser preservado. A hipótese inicial é uma corrida single-player com jogador humano e 1–3 rivais IA; a mesma política de batalha pode futuramente servir a multiplayer local/online, mas networking não faz parte do MVP.

## 2. Resultado esperado

- Disputa relevante por mais tempo, sem carros permanentemente agrupados.
- Rivais com diferenças naturais de potência, retomada e habilidade.
- Auxílio suave, limitado e dependente do contexto, não aceleração instantânea.
- Erros, colisões, escolha de carro e habilidade continuam determinantes.
- Corrida sem assistência reproduz exatamente o comportamento-base do jogo.
- Resultados reproduzíveis em testes e diagnóstico acessível ao desenvolvedor.

## 3. Escopo por entrega

| Etapa | Incluído | Não incluído |
|---|---|---|
| MVP | Progresso relativo; snapshots; Boost OFF; 1v1/1vN battle; zona neutra; curvas; assistência de aceleração limitada; regras de segurança; testes | UI nova obrigatória; multiplayer real; refatoração geral |
| V1 | Chain híbrido; speed cap opcional; suavização; colisões; momentum; presets; telemetria; replay de testes | Economia, novos carros, mapa, assets |
| V1.1 opcional | Story pacing, assistência clássica a NPCs, Pursuit adaptativo, multiplayer authority | Eventos narrativos obrigatórios; engenharia reversa |

## 4. Requisitos funcionais rastreáveis

| ID | Requisito | Prioridade |
|---|---|---|
| RB-01 | Medir progresso ao longo da rota válida, incluindo voltas quando aplicável | P0 |
| RB-02 | Criar snapshot imutável de todos os competidores ativos; ordenar de forma determinística | P0 |
| RB-03 | Escolher política por modo e preset, sem assistência ao líder em BATTLE | P0 |
| RB-04 | Calcular gap, curva limitada, intensidade e referência local/global | P0 |
| RB-05 | Aplicar filtro dependente do tempo; evitar alterações abruptas de velocidade real | P0 |
| RB-06 | Integrar auxílio por meio de controles/limites já existentes; nunca teleportar | P0 |
| RB-07 | Suspender auxílio em estados inválidos, colisões e condições de segurança | P0 |
| RB-08 | Preservar características do veículo, drift, colisões, física, HUD e input do jogador | P0 |
| RB-09 | Boost OFF neutro, inclusive em reinício, carregamento, pausa e Time Attack | P0 |
| RB-10 | Reavaliar posições após ultrapassagens, preservar momentum físico | P0 |
| RB-11 | Telemetria com motivos de limitação, comparação ON/OFF e regressão | P1 |
| RB-12 | Configurar presets sem alteração de código, validar os limites | P1 |
| RB-13 | Reduzir auxílio no final; garantir possibilidade real de fuga/vitória | P1 |
| RB-14 | Evitar sandbagging, recuperação infinita e punição a frenagens legítimas | P1 |
| RB-15 | Separar Story Director e catch-up; combinar dentro do mesmo orçamento | P2 |
| RB-16 | Política Pursuit própria, sem boost que impeça captura | P2 |
| RB-17 | Perfis de assistência por carro/driver e tuning sem alterar dados persistentes | P1 |
| RB-18 | Testar casos de pista bifurcada, voltas, reset, DNF e sessão desconectada | P1 |

## 5. Invariantes obrigatórios

1. Nenhuma alteração direta de posição, velocidade real, ordem de chegada ou tempo de corrida pelo rubberbanding. A física é a autoridade.
2. Limites de aderência, velocidade segura em curva, marcha/RPM, colisão e estabilidade têm precedência sobre assistência. O teto extra arcade só existe se explicitamente autorizado pelo preset e pelo veículo.
3. Em BATTLE, líder recebe target zero; nunca sofre penalidade automática. A assistência ao jogador humano segue a mesma regra dos NPCs. CLASSIC_AI é outra política, opt-in, não empilhar.
4. Em Boost OFF, Time Attack, estado de corrida não ativo ou falha de contrato, saída exatamente neutra: nenhum buff/debuff residual. Não impor redução abrupta da velocidade real ao limpar o estado.
5. Trânsito civil não é competidor nem referência de rubberbanding. Não modificar spawns ou colisões para forçar um resultado.
6. A cada tick, todos os targets derivam do mesmo snapshot, independentemente da ordem de iteração.
7. A lógica não depende de FPS, relógio de parede ou latência de renderização.
8. Corridas e perfis podem ser vencidos ou perdidos com diferenças grandes. Nunca forçar chegada apertada.
9. Nenhuma mudança de HUD, controles ou física-base sem necessidade comprovada e aprovação no plano de integração.

## 6. Histórias de usuário

- Como jogador, quero recuperar distância quando fico para trás, sem ser presenteado com uma vitória.
- Como jogador habilidoso, quero que uma pilotagem limpa permita abrir e manter vantagem.
- Como jogador, quero que o comportamento do rival seja consistente após uma ultrapassagem.
- Como designer, quero escolher o nível de catch-up e desativá-lo para uma corrida hardcore.
- Como desenvolvedor, quero observar a razão de cada ajuste e rodar testes determinísticos sem depender da renderização.

## 7. Decisões iniciais a validar no repositório

Modelo base: BATTLE com referência híbrida, smoothstep, boost de aceleração e teto de velocidade opcional. Perfil `arcade-wangan` inicial: 50–450 m, máximo 30% de aceleração e 10% de teto (apenas quando autorizado), ativação 2 s, desativação 3 s. Esses números são escolhas de design, não parâmetros oficiais. Implementar inicialmente em modo shadow ou flag OFF. Linguagem sugerida TypeScript, funções pequenas e nomes em inglês, respeitando stack real do jogo. Não introduzir framework por conveniência. Caso o jogo não permita modularizar potência sem alterar física ou sensação de condução, implementar apenas assistência de decisão de IA até que a integração seja validada.

## 8. Critérios de sucesso

Todos os testes P0 passam; nenhuma regressão observável com Boost OFF; simulação com seed/config iguais reproduz os mesmos targets; boost respeita tetos e regras de segurança; trajetórias e identidade dos carros continuam perceptíveis; jogadores melhores mantêm vantagem estatística em playtests. Métricas propostas e critérios de liberação em `04-validation/telemetry-playtests.md`.
