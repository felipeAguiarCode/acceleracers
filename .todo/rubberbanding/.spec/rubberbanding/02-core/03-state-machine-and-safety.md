# Core 03 — Estados, transições e proteção

## Máquina de estados

Os estados abaixo são rótulos de diagnóstico derivados dos gates e intensidades; não são caminhos exclusivos que alteram a fórmula. Precedência: DISABLED > INVALID > SUSPENDED > COLLISION > ABUSE > FINISH > NEUTRAL > BUILDING/ACTIVE/SATURATED/DECAYING.

| Estado | Entrada | Comportamento | Saída |
|---|---|---|---|
| DISABLED | OFF, flag OFF, Time Attack, corrida não ativa | Target=0, applied=0, output neutro | Nova sessão válida/habilitação permitida antes da corrida |
| INVALID | Snapshot/rota/dt/config inválidos | Neutro imediato, reset e motivo | Novo snapshot válido |
| SUSPENDED | Reset, fora da pista, marcha ré, baixa velocidade, segurança bloqueada | Neutro imediato; não acumula | Estado seguro e dados válidos |
| COLLISION | Impacto significativo | Zerar applied, cooldown, depois rampa | Cooldown termina e rampa recupera |
| ABUSE | Evidência explícita de atraso deliberado | Zerar applied, bloquear por janela | Condução elegível sustentada |
| FINISH | Cruzou chegada / DNF | Neutro definitivo nessa sessão | Nova sessão |
| NEUTRAL | Target=0 e applied <= epsilon | Exatamente neutro | Target positivo |
| BUILDING | Target > applied + epsilon | Filtro de subida | Atingir alvo/teto |
| ACTIVE | Target e applied próximos; applied > epsilon | Manter | Mudança de target |
| SATURATED | Target >= 1-epsilon, applied >= 1-epsilon | Sem aumentar além do limite | Target cai |
| DECAYING | Target < applied - epsilon | Filtro de queda | Estado neutro ou novo target |

Epsilon recomendado 0,0001. Se target zero e applied <= epsilon, snap do estado interno a zero, não da velocidade. `POSITION_CHANGED` é evento de telemetria, não estado. Se nova liderança é confirmada pelo snapshot, aplicar regra imediatamente ao target. Evitar flapping em progressos praticamente iguais via tolerância de empate (0,5 m) e critério estável, sem reordenar posições esportivas oficiais. Use ordenação por progresso e depois um desempate estável; a tolerância pode ser aplicada a grupos contíguos ancorados no maior progresso do grupo para não criar comparador não transitivo.

## Segurança e precedência

Gates duros neutralizam os modificadores e limpam applied do competidor: falha de dados; fim; reset/reverse; impacto significativo; tráfego não elegível; baixa velocidade abaixo de minEligibleSpeedMps; perda de controle sinalizada pela física; abuse ativo. Frenagem, curva, drift autorizado e aceleração parcial não são abuso. Em situação de risco imediata (limite de aderência/obstáculo) a física limita a força sem necessidade de reset permanente de estado; registrar quando conhecida. Não travar direção nem cancelar drift.

### Colisão

O motor de colisão é a fonte do evento, não o rubberbanding. Use severity normalizada em [0,1] se houver; caso contrário, derive a partir da perda longitudinal positiva de velocidade em m/s ou impulso documentado, sem estimar a partir de efeitos visuais. V1: impacto significativo se severity >= 0,5 OU perda longitudinal >= 8 m/s (quando medida confiável). Deduplicar eventos com ID ou janela de contato definida pelo motor, não reiniciar cooldown a cada frame de um contato persistente. Novo impacto significativo independente reinicia cooldown.

No impacto significativo: target/applied zero, `collisionCooldownS=1`; após cooldown, gate sobe de 0 a 1 em `collisionRampS=2`; o filtro volta a construir normalmente. Durante cooldown o veículo ainda possui sua aceleração natural. Microcontatos só afetam a física normal. Não recuperar a velocidade perdida automaticamente. Não aplicar dano adicional nem impedir ação do jogador.

### Anti-abuso

MVP: bloquear quando fora da rota/voltando de propósito, veículo parado ou repetição de reset. Não usar simplesmente desaceleração, perda de gap, pedal parcial ou freio como evidência. Opcional V1: detectar tempo de coast muito baixo em reta livre a partir de informações confiáveis de acelerador, freio, segurança, curva e tráfego; só marcar após pelo menos 3 s de evidência contínua, com diagnóstico; bloquear por 2 s e rearmar após 2 s de condução elegível. Se não há sinais suficientes, desativar detector heurístico, manter caps, fase final e ausência de reserva. Não impedir que um jogador iniciante recupere após acidente. Não confundir drift com exploração.

## Fase final e posicionamento

A redução da fase final segue distância restante individual, não apenas distância do líder. Mesmo que o líder cruze a linha, o Race Manager registra chegada real; para os restantes, o módulo não usa um competidor finalizado como referência. Se restar apenas um competidor ativo, estado neutro e sem assistência. Sem mudança de classificação ou tempo final. Não desabilitar controle de corrida ou captura por status de boost.

## Fail-safe e ciclo de sessão

- Config inválida: não habilitar perfil; logar um erro claro e usar OFF.
- Snapshot incompleto: neutralizar apenas veículo/referência afetada quando seguro; neutralizar sessão se rota/ranking global incoerentes.
- Pausa: congelar o relógio e não avançar filtro; remover saída se simulação não ativa, sem reset de velocidade. Retomada inicia assistência de zero (não usar dt acumulado).
- Restart/respawn: limpar mapa de estados, eventos deduplicados e caches associados à sessão/veículo.
- Troca de preset no meio da corrida: não suportada por padrão. Debug pode alterar em sessão não competitiva, com reset de estado e registro.
- IDs de veículo devem ser estáveis e distintos. Remoção/desconexão limpa estado; não reaproveitar intensidade de outro carro.
