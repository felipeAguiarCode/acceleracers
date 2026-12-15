# Core 02 — Modelo matemático normativo v1

## 1. Inputs

Para cada competidor i, snapshot do tick: progresso s_i (m), velocidade longitudinal v_i (m/s), estado, autorização, dados de rota, tuning factor, escala de perfil e qualidade. Em ordem descendente de progresso, defina L = líder e P = predecessor elegível. O ranking esportivo continua sob autoridade do jogo; em empate, ordem anterior válida e depois ID estável servem apenas ao snapshot.

A referência local deve estar na mesma rota comparável, ativa, sem reset/teleporte e com velocidade >= minReferenceSpeedMps. Se não houver predecessor elegível, use apenas líder se comparável e válido; se líder estiver parado/inválido e não for possível referenciar com segurança, target zero para esse competidor (não trocar o líder esportivo). Veículos civis, DNF, finished, replay passivo e telemetria inválida nunca são referências. Se o líder estiver em pausa global, todos neutros.

## 2. Curva de distância

Defina clamp(x,0,1) como saturação do valor ao intervalo. Gap global gL = max(0,s_L − s_i); local gP = max(0,s_P − s_i). Zona neutra D, saturação S, S > D >= 0. Distância normalizada:

x(g) = clamp((g − D)/(S − D), 0, 1)

Curva padrão smoothstep: F(g) = x²(3 − 2x).

Alternativas selecionáveis: linear F=x; power2 F=x². Para thresholds, usar interpolação linear entre pontos configurados e monotônicos; não necessário no MVP. Não misturar curvas em um tick. Curva em S não é evidência de Wangan.

| Gap m | x (D=50,S=450) | Smoothstep |
|---:|---:|---:|
| 0 | 0 | 0 |
| 50 | 0 | 0 |
| 150 | 0,25 | 0,15625 |
| 250 | 0,50 | 0,5 |
| 350 | 0,75 | 0,84375 |
| 450 | 1 | 1 |
| 600 | 1 | 1 |

## 3. Corrente híbrida (BATTLE)

Se líder ou inelegível: target 0. Para outros:

- Se predecessor válido: distanceDemand = wL × F(gL) + (1 − wL) × F(gP), wL padrão 0,6.
- Se predecessor indisponível: distanceDemand = F(gL).
- Em 1v1 P = L, portanto o resultado é F(gL), independente do peso.
- Se gL <= D, distanceDemand é zero (zona neutra). A corrente não propaga multiplicadores de outros carros. Todos calculam a partir de snapshots, não saídas já ajustadas do mesmo tick.

Velocidade de referência vRef = wL × vL + (1 − wL) × vP quando P válido; senão vL. Isso limita a dependência de um predecessor lento e evita uma cadeia recursiva de ganho.

Closing speed c = v_i − vRef, em m/s. Para c <= closingStartMps, speedFactor = 1. Para c > closingStartMps:

z = clamp((c − closingStartMps)/(closingFullMps − closingStartMps),0,1)

speedFactor = 1 − (1 − minClosingFactor) × z.

Padrão: closingStart 5 m/s, closingFull 15 m/s, minClosingFactor 0,35. O fator reduz excesso de assistência quando já se aproxima rápido; não força desaceleração física. Mantém capacidade de auxílio mesmo com aproximação natural. Em BATTLE, não criar penalidade negativa.

## 4. Fatores contextuais

- `profileScale` [0,1] por carro/rival; padrão 1. Nunca obtido de um nome de modelo.
- `tuningFactor` [0,1] por sessão; padrão 1. Sem mapeamento confiável de tuning gauges, mantenha neutro. Opcional: interpolar entre 1 e um fator mínimo configurado a partir da progressão normalizada, explicitamente definido pelo game designer; não inferir regra original.
- `phaseFactor` = startFactor × finishFactor. StartFactor = clamp((raceElapsedS − startGraceS)/startRampS,0,1). Se fase ainda não ativa, zero. FinishFactor = 1 fora da janela final. Dentro dela, R = distância restante para o competidor (m); clamp(R / finishFadeDistanceM,0,1). Para circuito, somente na última volta. Se duração/rota final desconhecida, finishFactor=1 e registrar razão.
- `abuseFactor`: 1 normalmente; 0 em exploração confirmada conforme documento de estados. Frenagem legítima não é abuso. Durante estado bloqueado, não acumular assistência.
- `collisionFactor`: 0 durante cooldown, depois clamp((tempo desde fim do cooldown)/collisionRampS,0,1). Antes do primeiro impacto é 1. Impacto significativo definido pelo contrato de eventos; impactos pequenos não reiniciam indefinidamente.
- `qualityFactor` [0,1] opcional, padrão 1. Se houver integração segura, combina somente indicadores já disponíveis de condução/tração, sem penalizar drift válido. Não duplicar limites da física.

Demanda target = clamp(distanceDemand × speedFactor × profileScale × tuningFactor × phaseFactor × abuseFactor,0,1). CollisionFactor e qualityFactor são gates de saída, não entram no filtro normal. Em cooldown/abuso ativo/invalidade, resetar estado filtrado para zero, target 0 e não armazenar reserva.

## 5. Suavização dependente do tempo

A cada tick fixo de simulação, alpha = 1 − exp(−dt/tau), tau=riseTimeS se target >= appliedAnterior, senão fallTimeS. Novo applied = appliedAnterior + alpha × (target − appliedAnterior), limitado a [0,1]. Tau estritamente positivo. Em dt=0, manter estado; negativo/não finito provoca fallback neutro. O jogo deve usar substeps do relógio existente; não integrar uma pausa como dt enorme. Se dt ultrapassar maxTickS, usar subpassos válidos se fornecidos ou neutralizar e registrar erro. Nenhuma dependência da frequência de render.

Ao assumir liderança, target torna-se zero imediatamente e, nesta V1, preservar decaimento do comando pela constante fallTimeS; o líder em steady state tem intensidade zero. Isso não contradiz a ausência de novo boost ao líder. Gates duros (OFF, inválido, colisão, segurança, fim de corrida, abuso) neutralizam modificadores de saída imediatamente e limpam estado quando previsto. Em nenhum caso escrever velocidade real para fazê-la cair. Ao reativar, iniciar do estado zero.

## 6. Saídas físicas

Eff = applied × collisionFactor × qualityFactor, com gates duros. O multiplicador de aceleração disponível = 1 + maxAccelerationBonus × Eff. Ele multiplica a capacidade de aceleração longitudinal positiva do modelo existente, antes das restrições; não multiplica freio, drag ou velocidade já acumulada. Se Eff=0, o teto solicitado é null (sem override). Para Eff>0, o teto solicitado = naturalSpeedCap × (1 + maxSpeedCapBonus × Eff), apenas com suporte explícito e preset permitindo. O teto final solicitado é min(teto solicitado, absoluteArcadeSpeedCap do veículo), e a física ainda limita pela marcha/RPM e segurança da curva. Se teto natural desconhecido ou adaptador não suporta teto extra, não mudar teto. Não reduzir artificialmente o teto natural se o cap absoluto estiver mal configurado; rejeitar config/adaptador e emitir neutro.

Skill assist opcional: mapear Eff para uma melhoria limitada no planejamento do NPC, sem permitir manobras incompatíveis com física ou perfil. Não empilhar ganho de força por dois canais; prioridade: habilidade dentro do envelope existente, aceleração e teto opcional somente para orçamento residual ou política explicitamente configurada. No MVP, skill assist desligado, aceleração apenas.

## 7. Garantias e limites

- 0 <= target, applied, Eff <= 1; aceleração multiplicada nunca acima de 1+maxAccelerationBonus, teto nunca acima do cap permitido.
- Para variáveis fixas, demanda de distância é monotônica e contínua nas curvas padrão.
- Em BATTLE, líder não recebe novo boost; nenhum competidor recebe debuff.
- A equação não garante convergência: diferença natural de performance, curvas, tráfego e limites podem impedir recuperação.
- Não acumular bônus sobre valor modificado de tick anterior. Sempre usar base imutável do veículo.

## 8. Exemplo instantâneo verificável

Em 1v1, gap 250 m, diferença de velocidade 0, todos os fatores 1, sem filtro em steady state: x=0,5, F=0,5; Eff=0,5; aceleração ×1,15; teto natural 310 km/h ×1,05 = 325,5 km/h, se autorizado. Após 2 s a partir de zero com target fixo 0,5 e tau=2 s, applied≈0,316060; aceleração ×1,094818. Os valores de aceleração e teto são comandos/limites, não velocidade real.
