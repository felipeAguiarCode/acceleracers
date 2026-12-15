# Estudo 02 — Wangan Midnight Maximum Tune

## Escopo e evidência

A inspiração é Wangan Midnight Maximum Tune, sobretudo o comportamento de VS e Story observado nas versões 5DX+/6/6RR. Não abrange automaticamente Wangan Midnight de PS2/PS3 nem todas as versões de arcade. Não há código-fonte proprietário ou medições controladas disponíveis neste estudo.

| Afirmação | Evidência | Status |
|---|---|---|
| Handicap para competidores muito atrasados em VS | FAQ oficial 6RR, Q9 [R1] | Confirmado |
| Intensidade determinada pelo número de gauges do jogador | FAQ oficial [R1] | Confirmado, função exata desconhecida |
| Todos podem pressionar freio na seleção de período para correr sem handicap | FAQ oficial [R1] | Confirmado, Hardcore Race |
| Líder escolhe ramificação de percurso | FAQ oficial [R1] | Confirmado para VS |
| Tuning Power e Handling; teto de progressão 840 HP no 6RR | Story Mode [R2] | Confirmado para versão citada |
| Ghosts representam pilotagem e podem interagir fisicamente | Ghost Battle [R3] | Confirmado |
| Time Attack sem rivais | FAQ oficial [R1] | Confirmado |
| Líder não recebe boost; 2º influencia 3º; 3º influencia 4º | Guia comunitário [R5] | Teoria observacional, não fórmula confirmada |
| Boost reduzido de 5DX+ para 6; trajetória e colisão interferem | Guia comunitário [R5] | Relato, não medição controlada |
| Distância, curva S, momentum, cooldown, pesos de corrente e limites numéricos | Este pacote | Propostas de projeto |
| Script de aceleração do rival em pontos da história | Interpretação de gameplay | Hipótese a testar; não confirmado como rubberbanding |

## VS: filosofia de battle

O handicap é automático, não um nitro coletável. O líder tem liberdade de traçado e posição; os perseguidores têm oportunidades de retomar o contato. Uma disputa interessante exige que velocidade relativa e capacidade de defender/ultrapassar continuem relevantes. Segundo o guia de comunidade, um pelotão de quatro competidores pode se comportar como uma corrente: ritmo do primeiro afeta segundo, segundo afeta terceiro, terceiro afeta quarto. Essa é a inspiração para o modelo híbrido do core, não um algoritmo descoberto.

## Corrente e efeito de ritmo

Exemplo ilustrativo: líder a 305 km/h; segundo a 315 km/h a 100 m; terceiro a 322 km/h a 160 m; quarto a 330 km/h a 240 m. Terceiro sofre impacto e perde velocidade. Um algoritmo centrado exclusivamente no líder não consideraria a alteração local; um modelo de corrente pode limitar a referência imediata do quarto. É necessário evitar que um único carro parado impeça todos os outros de perseguir o líder. Por isso, a proposta mantém componente global independente, limita a influência local e exclui referências inválidas.

## Tuning, momentum, trajetória e colisões

Power e Handling representam trade-offs de performance [R2]. Um carro mais potente não deve virar um carro de maior aderência apenas por estar atrás. O handicap pode atuar na retomada ou velocidade alcançável, mas a documentação não informa a divisão entre torque, aceleração e teto. Uma ultrapassagem não apaga a energia cinética adquirida. Proposta: ao assumir liderança, target do boost torna-se zero; a assistência de comando cai gradualmente e a velocidade real evolui pela física. Impactos reduzem velocidade naturalmente; uma penalidade temporária da assistência é opção de design, não prova de regra interna. O guia comunitário associa pilotagem limpa e perda de recuperação após contato [R5].

## Tipo de pista

| Traçado | O que valoriza | Como o auxílio se manifesta |
|---|---|---|
| Wangan Line/rodovia | Velocidade sustentada | Diferença pequena de velocidade acumula metros |
| Circuito urbano C1 | Saída de curva, linha e retomada | Assistência mais visível na retomada |
| Hakone/montanha | Curvas sucessivas e controle | Teto extra pouco aproveitável; aderência limita |

Isso descreve consequências do traçado, não evidência de uma função de boost por mapa.

## Modos

| Modo | Referência para projeto |
|---|---|
| VS Boost ON | Catch-up para perseguidores, inclusive humanos |
| VS Boost OFF | Handicap desligado, base natural |
| Story | Dificuldade de capítulo e tuning; eventos narrativos separados de catch-up |
| Ghost Battle | Rivais interativos; política exata de handicap não confirmada; adaptar somente com intenção explícita |
| Time Attack | Sem assistência; comparação temporal justa |

## Distinções essenciais

- Catch-up automático ≠ nitro, gauge visual de pressão do turbo ou reserva de energia.
- Tuning acumulado ≠ configuração de HP escolhida para a pista.
- Perda física de velocidade ≠ perda de multiplicador interno.
- Script narrativo ≠ rubberbanding, se disparado independentemente da diferença relativa.
- Corrida próxima ≠ vitória garantida.

## Direção adotada

BATTLE: boost positivo, corrente híbrida, limite de recuperação e momentum físico. CLASSIC_AI: assistência bilateral opcional centrada no humano. Story Director: política independente, limitada. Pursuit: assimétrico; nunca acelerar fugitivo só porque jogador está perto de capturar. Todos são modelos originais propostos para o jogo do usuário.
