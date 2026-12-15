# Estudo 01 — Fundamentos de rubberbanding

## Conceito

Rubberbanding é um mecanismo de balanceamento de ritmo durante a corrida. Um controlador observa a distância relativa, decide a necessidade de assistência e ajusta a capacidade de recuperação sem dirigir o carro pelo jogador. A analogia é um elástico com folga, tensão limitada e retorno gradual. O mecanismo é uma espécie de ajuste dinâmico de dificuldade (DDA), mas não é sinônimo de toda DDA: ajustes de habilidade antes da corrida, matchmaking e dificuldade por capítulo podem ser independentes.

### Modelo clássico centrado no jogador

Defina gap = progresso do humano − progresso do NPC, em metros. Gap positivo: NPC atrás; negativo: NPC à frente. Uma zona neutra evita oscilações na disputa direta. Fora dela, um multiplicador positivo para perseguidor e negativo para líder NPC pode ser calculado. O efeito é limitado. Exemplo didático com velocidade-base de 200 km/h, zona neutra de 30 m e saturação em 230 m, bônus de 15% e redução de 10%:

| Gap (m) | Multiplicador | Velocidade-alvo ilustrativa (km/h) |
|---:|---:|---:|
| -300 | 0,90 | 180 |
| -130 | 0,95 | 190 |
| -30 | 1,00 | 200 |
| 0 | 1,00 | 200 |
| 30 | 1,00 | 200 |
| 130 | 1,075 | 215 |
| 230 | 1,15 | 230 |
| 300 | 1,15 | 230 |

Não é alteração imediata da velocidade física. O alvo é realizado através da condução, aceleração, marcha e limites existentes. O capítulo 42 de Game AI Pro descreve banding em ambos os sentidos, zona neutra, saturação e combinação de habilidade/potência [R4].

## Curvas possíveis

| Modelo | Comportamento | Vantagem | Risco |
|---|---|---|---|
| Linear | Varia proporcionalmente à distância normalizada | Fácil calibrar e auditar | Inflexão abrupta nas bordas |
| Potência (x²) | Cresce pouco no início, mais forte perto da saturação | Preserva pequenas vantagens | Recuperação tardia |
| Smoothstep (S) | Cresce suavemente e estabiliza no máximo | Derivada zero nas extremidades | Exige observar ganho médio |
| Threshold | Faixas discretas | Fácil comunicar a designers | Saltos se não filtrado |
| Adaptativo | Distância + ritmo + contexto | Pode evitar excesso de aproximação | Mais parâmetros e interações |

## O que pode ser controlado

1. Perfil de IA: qualidade do traçado, aproveitamento de oportunidades, controle de acelerador e frenagem dentro da habilidade permitida.
2. Performance: capacidade de aceleração/retomada, orçamento de força longitudinal e, opcionalmente, teto de velocidade arcade.
3. Ritmo: intensidade por fase de corrida, tipo de disputa e dificuldade.
4. Eventos narrativos: ataques temporários de rivais; camada separada.

Não alterar diretamente aderência, colisão, gravidade ou posição; não dar imunidade a erro. Para evitar dupla contagem, cada ajuste precisa de um único proprietário.

## Trade-offs e patologias

- Bunching: todos recebem targets parecidos e se aglomeram. Use zonas neutras, limites locais e diversidade de veículos.
- Oscilação: mudança frequente de líder faz o auxílio alternar. Filtre targets, não imponha velocidade instantânea.
- Sandbagging: perder posição deliberadamente para guardar vantagem. Não use reserva acumulável, reduza assistência na chegada, mantenha perdas físicas.
- Injustiça: NPC supera limites absurdamente ou perde toda vantagem. Use perfil transparente e cap verificável.
- Exploração de mapa: distância em linha reta pode confundir viadutos e pistas paralelas. Use progresso na rota.
- Corrida sem consequências: recuperação infinita. Permita fuga e derrotas reais; preserve desempenho individual.

## Referências de design em outros jogos

Mario Kart combina várias mecânicas de recuperação (inclusive distribuição de itens); jogos arcade como Need for Speed são frequentemente associados a catch-up, com variação entre títulos. Não presumir fórmula ou comportamento igual em toda uma série. Wangan VS distingue-se pelo auxílio aplicável a competidores humanos. Time Attack deve ser uma referência sem handicap. Estes exemplos são contextuais; a especificação não tenta reproduzir outros jogos.
