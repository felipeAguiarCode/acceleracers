# Integração 02 — Progresso, física, IA e preservação de gameplay

## Progresso em pistas 3D

O mapa pode possuir spline central, segmentos, checkpoints, forks, viadutos e trechos paralelos. Usar comprimento de arco na rota, não coordenada X/Z nem distância cartesiana ao rival. O progresso deve incluir o índice do segmento válido, distância acumulada anterior, posição projetada no segmento e voltas validadas. Nunca contar volta por simples cruzamento espacial sem checkpoint. Use o mecanismo existente se já cumprir esse contrato.

### Circuitos

Progresso acumulado = voltas completadas × comprimento de volta + progresso válido da volta. Ao cruzar a linha, deve continuar crescente no sentido normal. Voltas atrasadas: se gap >= uma volta completa, excluir referência cruzada e neutralizar esse pareamento (evitar banding de carro que tomou volta). Não usar módulo do comprimento para calcular gap. Desclassificação e finalização são eventos do Race Manager.

### Ramificações

Antes da decisão de ramo, todos podem ser comparáveis na rota comum. Após decisão, mapear o progresso a um eixo comparável somente se existir equivalência oficial de rota/checkpoints. Quando não houver, `routeComparable=false` para pares incompatíveis e assistência neutra. Não tentar aproximar por linha reta, nem acelerar atalho. Após junção, retomar do estado zero quando comparabilidade for restaurada. Invalidar snapshot durante reset de rota/teleporte. Diferenciar progresso de ranking oficial, que pode usar regras de checkpoint.

## Física e envelope de atuação

O módulo fornece solicitação, não força imperativa. A sequência de precedência é: comando natural do piloto → capacidade longitudinal assistida → marcha/RPM/limites do veículo → orçamento de tração → segurança/colisão/frenagem → integração. Não multiplicar componentes duas vezes. Aceleração negativa, arrasto, freios, direção e transferência de peso ficam inalterados. Um aumento de teto é limite, não força nem garantia de atingir o teto. Se a velocidade acumulada exceder o novo limite durante decay, não truncá-la; usar arrasto e controle de aceleração normais do motor. Se o motor atual faz hard clamp, a integração deve preservar a velocidade já adquirida sem reescrever a física; caso não seja viável, deixar teto extra desabilitado.

### Drift

- Preservar ângulo, slip, grip, curvas de torque, pontuação e transição de drift.
- Nunca usar `driftActive` sozinho como penalidade de qualidade; a técnica pode ser intencional e correta.
- Assistência de aceleração só usa o orçamento longitudinal disponível durante o drift. Quando não houver margem, o comando pode ficar limitado a neutro sem alterar a derrapagem.
- Não aumentar lateral grip para compensar torque extra; não ajustar trajetória do jogador.
- Avaliar trajetórias e pontuação em Boost OFF para regressão exata. Com ON, diferenças de resultado devem decorrer da assistência, não de mudança nos critérios de pontuação.

### Trânsito e colisão

O tráfego é simulação independente; não participa do ranking nem recebe boost. Não criar tráfego em função de necessidade de recuperação. A IA continua planejando ultrapassagem e evitando obstáculos usando seus mecanismos existentes. Comandos de auxílio jamais autorizam atravessar colisores ou ignorar frenagem de emergência. Impactos continuam consumindo velocidade; cooldown afeta apenas assistência.

## IA de pilotagem

O controlador de IA recebe assistência como limite de performance, sem interferir na seleção da rota e identidade de cada piloto. Se houver suporte a melhoria de habilidade, melhorar apenas parâmetros dentro de intervalos documentados, tais como eficiência de aceleração na saída, consistência de linha e aproveitamento de oportunidade. Não provocar acidentes deliberadamente para reduzir ritmo. Em BATTLE, todos os perseguidores têm mesma lógica, mas veículos e drivers mantêm envelopes diferentes. Em CLASSIC_AI opcional, penalidade em NPCs líderes pode ser expressa como escolha de ritmo mais conservadora, nunca remover capacidade mínima de arrancada.

## HUD, áudio e controles

Sem alteração obrigatória de interface. O velocímetro deve mostrar a velocidade real, não o teto solicitado. Não apresentar aumento de HP como tuning permanente. Se debug habilitado, painel separado com dados de assistência; nenhuma alteração de layout principal. Verificar áudio de marcha/limiter se teto extra for usado; não aumentar RPM artificialmente. Se a física não permite integração segura, registrar bloqueio e usar habilidade de IA ou OFF.
