# Nivelamento e assistência de retomada

**CATCH-UP BOOST** começa ligado nos duelos do Arcade e do Story. A opção fica em **OPTIONS → GAME SETTINGS** e a escolha vale a partir da próxima corrida. Time Attack e os demais modos solo ficam fora do sistema de assistência dos duelos.

## Desempenho na largada

No Fácil e no Normal, o jogo aproxima a velocidade final e a aceleração de fábrica do rival às do jogador. A dificuldade limita quanto da diferença original entra no cálculo. O Difícil usa os valores de fábrica. O rival mantém o modelo, a transmissão e a proporção entre marchas. Cada carro recebe seu tuning depois desse acerto inicial.

Os rivais da campanha ganham barras nos marcos esperados da história. O estilo distribui essas barras entre Power e Handling. O Arcade usa carros de fábrica, e a campanha lê o P/H instalado no save do jogador. O coeficiente de assistência interpola quatro pontos entre P0/H0 e P10/H10. Acima de 20 barras, usa o total até o patamar de 30. A relação entre os dois coeficientes modula o bônus disponível para quem estiver atrás. Os valores dos pontos são do Rosso Coast.

## Retomada durante o duelo

O perseguidor ganha capacidade de aceleração conforme a distância longitudinal ao líder. O efeito começa a partir de 30, 35 ou 60 metros conforme a dificuldade. No Normal, a curva chega à intensidade máxima aos 275 m, o filtro de subida tem constante de 1,15 s e o bônus de referência é de 42%. A assistência considera a velocidade de aproximação, a fase da corrida e o tuning dos carros. Colisões e perda de controle suspendem o efeito, e depois a potência extra volta gradualmente. Na ultrapassagem, o novo líder para de acumular auxílio e o comando restante decai. O bônus dinâmico atua no motor e tem teto global de 48% sobre a aceleração natural. Os perfis ficam em `src/battle/rubberBandPresets.json`.

O adaptador usa os dois competidores da sessão atual e o progresso acumulado da pista. Uma volta inteira de diferença suspende o auxílio em circuitos. O regulador roda no passo fixo da simulação. Posição, velocidade, aderência, freios e chegada continuam sob as regras e a física dos carros. O diagnóstico `window.__rossoDebug.battleState()` mostra a política, a demanda e a intensidade de cada competidor. `?debug&boostShadow` calcula os mesmos pedidos de potência com aplicação física desligada.

## Verificação

- `npm test` verifica a curva por distância, a simetria, o teto, a ultrapassagem, os gates de colisão e fim de corrida, os marcos de tuning e o caminho OFF.
- No ensaio de 16 segundos com Rapier, a distância média passou de 250,0 m para 237,9 m. A diferença no fim do ensaio caiu de 250,0 m para 204,3 m. Shadow e OFF tiveram a mesma trajetória e as mesmas velocidades nesse cenário.
- `node development/headless/run.mjs balance --serve --mute` verifica a opção persistida e duelos em Wangan West. `node development/headless/run.mjs story --serve --mute` percorre o primeiro duelo e a retomada do perfil. A calibração em diferentes pistas com jogadores ainda depende de playtest.
