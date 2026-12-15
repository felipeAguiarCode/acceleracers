# Balanceamento adaptativo dos duelos

OUTRUN, Point-to-Point, corridas de voltas e corridas da campanha usam a mesma regra de balanceamento. O perfil fixo de cada carro o coloca entre 310 e 324 km/h no duelo. A aceleração combina a potência original com um pouco mais de retomada nos carros de menor final. As marchas mantêm seu espaçamento relativo. A direção, a aderência, a massa e as características de cada carro continuam vindo da sua ficha. No OUTRUN, os dois carros largam com 100 SP.

O rival usa uma habilidade fixa para planejar curvas, frear, desviar do trânsito, acelerar e escolher o ponto de troca. A personalidade continua influenciando as decisões. O elenco de rivais está disponível desde a primeira corrida do Arcade. O histórico de vitórias e os capítulos da campanha ficam no save. Os campos antigos de tuning e XP são lidos para carregar saves anteriores.

## Assistência durante o duelo

**CATCH-UP BOOST** começa ligado. A assistência fica neutra nos três primeiros segundos e entra gradualmente. O perseguidor ativa o boost aos 50 m de diferença. O efeito diminui quando ele já está fechando o vão e desarma aos 30 m. A curva de demanda parte de 40 m e satura a 500 m. Os comandos de aceleração usam constantes de 1,5 s na subida e 2 s na descida.

| Âncora de habilidade do rival | Aceleração extra do jogador | Aceleração extra do rival |
| --- | ---: | ---: |
| 0 | 25% | 5% |
| 25 | 20% | 8% |
| 50 | 12% | 12% |
| 75 | 8% | 15% |
| 100 | 5% | 20% |

Os limites são interpolados pela habilidade fixa do rival. A velocidade final extra da assistência fica limitada a 3%. Impactos do jogador e manobras completas em duas rodas continuam alimentando as reservas acumulativas do rival. As reservas se somam à assistência na aceleração quando há tração e o rival está acelerando. O vácuo usa o sistema de slipstream existente.

Um contato reduz temporariamente a assistência disponível ao carro afetado. Uma raspada leve mantém 100%, um contato deixa 80%, uma colisão moderada deixa 60%, uma grave deixa 25% e uma crítica interrompe o boost até recuperar o controle. A velocidade perdida vem da física de colisão. Os dois carros passam pela mesma recuperação de assistência.

O tempo restante é estimado pela velocidade longitudinal suavizada do líder. Aos 20 s estimados, a assistência começa a cair. Aos 5 s estimados, o bloqueio vale para os dois carros até a chegada, incluindo as reservas de impacto. O diagnóstico do duelo expõe a demanda, as reservas, os limites, a disponibilidade após colisões e o estado da reta final. O preset do Rosso usa o princípio de recuperação descrito pela Namco. [FAQ de Maximum Tune 5DX Plus](https://wanganmaxi-official.com/wanganmaxi5dxplus/na/faq/)
