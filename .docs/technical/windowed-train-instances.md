# Trens do elevado numa janela de instâncias e vagões leves no pátio

> **Área:** GPU · CPU do quadro · **Pedido:** R357 (Ghost Line) · **Código:** `src/world/ghostline.ts` (`createTrains`, `TRAINS`, `trainCarAt`, `YARD_CARS`), `development/models/optimize-props.mjs`

## O problema

- A Ghost Line tem **nove trens** correndo no elevado ao longo dos 14 km do cenário (de −290 m a 780 m depois da chegada), com **47 vagões** no total. Cada vagão usa o modelo leve do vagão do metrô, com 8.220 triângulos e várias malhas (uma por material).
- Desenhar todos sempre seria cerca de 386 mil triângulos (47 × 8.220, calculado) e, se cada vagão fosse um objeto, uma chamada por vagão e por material, quase todas de vagões a quilômetros do carro.
- Os trens andam: não dá para pô-los nos trechos de 300 m do cenário (`scenery-chunks.md`), que são montados uma vez e não se movem.
- O pátio de cargas do trecho 2 tem filas de vagões parados em quatro linhas, e o modelo completo de cada tipo tem de 9,7 mil a 18,4 mil triângulos.

## A técnica

- **Uma `InstancedMesh` por material do vagão**, com capacidade fixa para `TRAINS.maxCars` (36) vagões, criada uma vez quando o modelo carrega.
- **A cada quadro, só os vagões numa janela em volta do carro** entram nas instâncias: de `TRAINS.behind` (260 m) atrás a `TRAINS.ahead` (1.300 m) à frente. O resto não existe para a GPU: `mesh.count` é o número de vagões na janela.
- A posição de cada vagão é uma **função pura do tempo** (`trainCarAt(trem, vagão, tempo)`): fase e velocidade de cada trem vêm de um hash fixo, então nada é guardado por vagão e nenhum objeto é criado por quadro além das matrizes escritas.
- As janelas acesas (duas faixas por vagão) e os faróis e lanternas são outras duas `InstancedMesh` de caixas com o mesmo limite.
- **Pátio:** os vagões parados longe da pista usam a versão leve `-lod` de cada modelo (2,2 mil, 6 mil e 8,2 mil triângulos) e só quatro das sete linhas têm vagões, com filas separadas por 120 a 360 m. Os modelos completos ficam só para os 24 vagões na pista, que o carro vê de perto.

## Como está no jogo

- `createTrains(root, materials)` carrega `ghost_subway_car-lod.glb` com `sceneryLoader()` (Draco), junta a malha de cada material numa geometria centrada e cria `bodies` (uma `InstancedMesh` por material, `frustumCulled = false`, `count = 0`).
- `update(elapsed, distance)` (chamado pelo `update` do fundo do tema) percorre os 9 trens e os seus vagões, pula os que caem fora da janela ou do cenário e escreve a matriz no elevado (`elLateral`, `EL.deck`), virada no sentido do trem. Depois põe `count` e `instanceMatrix.needsUpdate` em cada malha.
- A promessa do carregamento entra no `ready` do fundo (`BackgroundHooks.ready`), e o mundo só fica pronto com os trens no lugar.
- Pátio: `YARD_CARS` monta as filas uma vez; o tema põe cada vagão em `chunk.placements['<modelo>-lod']`, e o `loadScenery` instancia por trecho, no grupo de detalhe.

## Números

Medidos no Node com o próprio código (`trainCarAt` e a janela do jogo), em 4.000 momentos e posições espalhados pela pista (R357):

| | Vagões |
| --- | --- |
| Total dos nove trens | 47 |
| Desenhados por quadro, média | 5,1 |
| Mediana | 5 |
| 99% dos quadros até | 17 |
| Máximo | 22 (capacidade: 36) |

- Em média, cerca de 42 mil triângulos de trem por quadro (5,1 × 8.220), contra os cerca de 386 mil de desenhar todos (calculado a partir das contagens acima).
- No headless (R357), a Ghost Line ficou entre 33 e 57 FPS e a costa, medida intercalada na mesma hora, entre 46 e 58 FPS (média de 47 contra 52; detalhes em `docs/verification.md`).

## Como verificar

- `tests/ghostline.test.ts`: os trens correm nos dois sentidos, os vagões ficam acoplados no passo certo e andam no sentido do trem; o pátio tem de 60 a 400 vagões, todos fora da pista e longe das passagens de nível.
- `node development/headless/run.mjs tour --serve --circuit=ghostline --at=300,2650,4300,7500,10650 --fps` mostra FPS, chamadas e triângulos em cada ponto.

## Limites

- Um vagão fora da janela some de uma vez. Ele entra a 1.300 m à frente, pouco antes do fim da distância de desenho da ALTA (1.350 m), onde a névoa da noite já apaga quase tudo; na LEVE (900 m), a troca fica fora da vista.
- Num ponto com muitos trens juntos a janela chega a 22 vagões. Acima de 36, os excedentes não seriam desenhados (nunca aconteceu na medição).
- A capacidade fixa ocupa a memória de 36 matrizes por material o tempo todo, o que é desprezível.
