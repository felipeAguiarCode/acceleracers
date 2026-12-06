# Pool de corpos e bolha do trânsito

> **Área:** física · **Pedido:** R295 · **Código:** `src/physics/trafficPool.ts`, ligado ao mundo em `createCarWorld` (`src/physics/vehicle.ts`)

## O problema

O trânsito sempre teve dois lados:

- **Carros lógicos** (`src/traffic.ts`, `TrafficCar`): quem é cada carro, em que ponto do percurso está, em que faixa, a que velocidade e em que sentido. É uma esteira com seed, que recicla para a frente os carros deixados para trás. O desenho, os sons, as ultrapassagens, os quase-acidentes, o vácuo e a IA do rival leem estes carros.
- **Corpos físicos:** um corpo cinemático do Rapier com collider para cada carro lógico, que o carro do jogador pode tocar.

Antes do R295, cada carro lógico tinha um corpo vivo a corrida inteira, movido a cada passo de física, mesmo a um quilômetro do jogador, onde nada pode tocá-lo. No percurso expert eram 36 corpos, a maior parte do custo do passo de física.

## A técnica

Duas técnicas clássicas de jogos com muitos NPCs:

- **Object pooling:** os objetos caros são criados uma vez, no carregamento, e reaproveitados. Um corpo físico representa muitos carros ao longo da corrida e nunca é criado nem destruído no meio dela.
- **Bolha de simulação** (*simulation bubble*): só o que está perto do jogador tem simulação completa. Longe, o carro existe só como dado lógico.

## Como está no jogo

**Pool** (`createTrafficPool`, ligado ao mundo pelo `TrafficPoolHost`):

- `TRAFFIC_POOL.initialCapacity` = 20 corpos, nunca mais que os carros do percurso (12 no mais fácil) e nenhum numa estrada sem trânsito. São criados no preparo da corrida, sob a tela de carregamento, **depois** dos carros pilotados (veja "Armadilha" abaixo).
- Um corpo livre fica estacionado (y −40, longe no eixo z), desligado e sem grupos de colisão.
- Ciclo de vida: `available` → `reserved` (preso a um carro e posto sobre ele, ainda sem contato) → `active` (contato ligado um passo depois, já andando com a velocidade real do carro) → `releasing` (solto, desligado, estacionado e limpo) → `available`.
- Esgotado, o pool cresce de `expansionSize` = 4. Cada crescimento é contado e registrado (`logSize` = 16), e nenhum carro que precisa de corpo fica sem.

**Bolha**, medida a partir de cada carro pilotado (o jogador e, no duelo, o rival):

- A distância é medida **ao longo da pista**, não em linha reta: os laços da Shiosai passam perto de trechos que estão a quilômetros de distância pelo percurso.
- **Zona ativa:** de `rearRetention` = 40 m atrás a `activationDistance` = 40 m à frente.
- **Zona de preparação:** até `preparationDistance` = 80 m.
- **Distância dinâmica** (`dynamicDistance`): as bordas se afastam pela velocidade de aproximação entre o carro e quem pilota, mais `accelerationAllowance` = 15 m/s, projetada em `leadTime` = 1,5 s. Sem velocidade conhecida, vale `topClosingSpeed` = 145 m/s.
- **Retenção:** `deactivationMargin` = 30 m além da borda antes de soltar (histerese: nenhum carro é preso e solto sem parar numa borda).
- **Zona inativa:** além disso, o carro é só lógico.
- Um carro mantém o corpo por `hitHold` = 2,5 s depois de uma batida e enquanto toca qualquer coisa.
- A bolha é julgada a cada `managementInterval` = 6 passos (a 120 Hz, 20 vezes por segundo); os corpos ativos seguem os seus carros a cada passo.

`TRAFFIC_POOL.enabled = false` volta ao caminho antigo (um corpo por carro), para comparar.

**Armadilha encontrada:** o Rapier orienta cada par de contato pela ordem dos handles dos colliders. Na primeira versão, o pool era criado antes do carro do jogador e 9 de 13 situações mudavam de resultado nas batidas. Criado depois dos carros pilotados, a ordem fica a mesma de antes e as corridas ficam idênticas.

## Números

Medidos no Node com o Rapier de verdade (`development/perf/traffic.ts --seconds=60 --repeat=3`, melhor de 3; mesmas seeds e mesmos comandos, com o pool ligado e desligado):

| situação | passo de física antes → depois | corpos |
| --- | --- | --- |
| cruzeiro (costa, normal) | 0,0469 → 0,0247 ms (−47%) | 27 → 21 |
| pé no fundo (highway) | 0,0440 → 0,0276 ms (−37%) | 35 → 21 |
| parado | 0,0522 → 0,0200 ms (−62%) | 37 → 21 |
| zigue-zague no trânsito denso (Miami) | 0,0888 → 0,0349 ms (−61%) | 37 → 21 |
| duelo (dois carros, Miami) | 0,0989 → 0,0478 ms (−52%) | 38 → 22 |
| serra sem trânsito | 0,0137 → 0,0144 ms (ruído) | 1 → 1 |

- **Resultado igual:** em 12 de 13 situações, a assinatura de tudo o que o jogador sente (posição, velocidade, guinada, batidas, quase-acidentes, ultrapassagens, pontos, respawns, trânsito) é igual amostra por amostra, a cada meio segundo de 60 s. A exceção é o duelo, que se separa aos 6,5 s porque o Rapier resolve dois contatos simultâneos na ordem do broad phase. O controle prova que não é o pool: o jogo sem pool, com uma caixa a 9 km de distância, se separa do mesmo jeito.
- **Pico do pool:** 16 corpos (no duelo), para uma capacidade de 20, sem nenhum crescimento.
- **Sessão longa** (10 min com recomeços a cada 12 s): 650 vínculos, 643 reaproveitando corpos, 21 corpos no máximo.
- **No jogo** (cenário headless `traffic`, costa expert, 36 carros lógicos): 3,1 corpos presos em média, com pico de 8. O pool custa de 0,002 a 0,045 ms por passo.

A tabela completa está em `docs/verification.md`, R295.

## Como verificar

- `tests/traffic-pool.test.ts`: zonas, ciclo de vida, histerese, batidas, crescimento registrado, troca de percurso e a mesma corrida, bit a bit, com o pool ligado e desligado.
- `node --import tsx development/perf/traffic.ts` (`--seconds=60 --repeat=3 --runs=nome,nome --pool=on|off`): benchmark e equivalência no Node; falha se a corrida mudar.
- `node --import tsx development/perf/traffic-diverge.ts`: mostra o passo e os contatos onde duas corridas se separam.
- `node development/headless/run.mjs traffic --serve`: o pool no jogo de verdade, ligado e desligado, sem som.
- Com `?debug`, o painel mostra os carros lógicos, os corpos presos (com o pico), os livres, os crescimentos e uma faixa da pista de −300 m a +900 m com a zona de cada carro (`A`, `P`, `R`, `·`). `getState().trafficPool` traz os mesmos números; `__rossoDebug.trafficPool(ligado, faixa)` desliga o pool e `__rossoDebug.trafficCars()` lista os carros lógicos.

## Limites

- **Replay passo a passo de um duelo:** pode se separar depois de dois contatos simultâneos, pela ordem do broad phase. No jogo, nenhuma corrida é repetida passo a passo.
- **Capacidade:** não diminui durante a corrida. Um crescimento vale até a troca de circuito, que cria um mundo e um pool novos.
- **Modelo `?model=legacy`:** não tem corpos, e o pool fica nulo.
- **Desenho:** o pool só decide quem tem corpo físico. O desenho do trânsito é outro pool, o das vagas instanciadas (`traffic-instancing.md`).
