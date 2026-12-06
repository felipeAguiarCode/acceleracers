# Trânsito instanciado, com vagas por quadro e peças pequenas só de perto

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/renderer.ts` (`buildTraffic`, `drawTraffic`, `TRAFFIC_DETAIL`, `trafficPartReach`)

## O problema

- O trânsito tem até `MAX_TRAFFIC` carros (o maior número entre os percursos), e cada modelo realista tem dezenas de peças.
- Desenhar carro por carro, peça por peça, seria uma chamada de desenho por peça de cada carro.
- Antes do R293, os lotes instanciados já existiam, mas todas as peças de todos os modelos entravam no passe de sombra a cada quadro. O comentário em `drawTraffic` registra cerca de 230 de cerca de 850 chamadas de desenho só nisso.
- Peças pequenas (emblemas, pinças de freio, retrovisores, ponteiras) custavam uma chamada cada, mesmo longe, onde viram um ou dois pixels em 1080p.

## A técnica

- **Instancing por peça:** uma `InstancedMesh` por peça de cada modelo. Uma chamada desenha aquela peça em todos os carros daquele modelo.
- **Vagas por quadro:** a cada quadro, só os carros no alcance ocupam vagas, juntas no começo do buffer. Um modelo sem carro por perto não custa chamada nenhuma.
- **Nível de detalhe por tamanho:** peças pequenas só são desenhadas perto do jogador. É uma forma simples de LOD, comum em jogos de corrida com muito trânsito.

## Como está no jogo

**Montagem** (`buildTraffic(TRAFFIC_INSTANCES)`, depois que os modelos carregam):

- `TRAFFIC_CARS` (`src/game.ts`) tem 7 modelos: `f40`, `458`, `aventador`, `ferrari-812`, `mclaren-f1lm`, `ferrari-roma`, `ferrari-sf90`. Usa a versão leve (LOD) de cada um.
- O carro de índice `i` usa o modelo `i % 7`.
- Para cada peça de cada modelo nasce um `TrafficBatch`:
  - `mesh`: `InstancedMesh` com uma vista da geometria (`geometryForInstances`, veja `instanced-vao-views.md`), `DynamicDrawUsage`, `frustumCulled = false`, `count = 0` e invisível até haver carro;
  - `vehicles`: os índices de carro que usam esse modelo;
  - `colors`: a pintura de cada carro (`TRAFFIC_COLORS`, 8 cores, por `instanceColor`) se a peça é pintada;
  - `reach`: até onde a peça é desenhada, por `trafficPartReach`;
  - `wheel`: nas rodas, a matriz do cubo, a peça em relação ao cubo e o raio, para a roda girar.

**`TRAFFIC_DETAIL = { size: 0.6, near: 110, midSize: 1.4, mid: 260 }`**, aplicado pela diagonal da caixa envolvente da peça no espaço do carro:

- abaixo de 0,6 m (emblemas, pinças, retrovisores, ponteiras): até 110 m;
- abaixo de 1,4 m (lanternas, rodas, aerofólios): até 260 m;
- o resto: sem limite próprio, até o alcance do trânsito.

**A cada quadro** (`drawTraffic`):

1. Alcance do trânsito: `(1050 na alta | 750 na leve) × load.reach` do governador.
2. Para cada carro lógico: `show` se está de 35 m atrás até o alcance; `shadowed` se está perto do quadrado da câmera de sombra (`SHADOW_EXTENT` = 37 m, com 10 m atrás e 40 m à frente de folga); `away` é a distância ao jogador.
3. Para cada lote, os carros visíveis dentro de `batch.reach × min(1, load.reach)` ocupam as vagas 0, 1, 2…, com a matriz da pose (e, nas rodas, pose × cubo × giro × peça) e a cor.
4. `mesh.count` vira o número de vagas, `mesh.visible` só se houver alguma, e `mesh.castShadow` só se algum desses carros estiver perto da câmera de sombra.
5. Só o trecho usado sobe para a GPU: `addUpdateRange(0, count × 16)` nas matrizes e `count × 3` nas cores.

**Outros detalhes:**

- As lanternas de todos os carros são um único `Points` (`trafficLights`), duas por carro, só quando as luzes da cena estão acesas (`atmosphereNow.lamps > 0.02`).
- Sob a tela de carregamento, `primePrograms` liga a sombra de todos os lotes uma vez, para os programas de sombra existirem antes da largada (veja `preload-and-warmup.md`).
- A física é outro pool: os corpos do Rapier seguem a bolha do R295 (`traffic-pool-bubble.md`). O desenho lê os carros lógicos e não depende dos corpos.

## Números

- Limiares do R293 (`docs/verification.md`): peças com menos de 0,6 m até 110 m, com menos de 1,4 m até 260 m.
- No R295, o cenário headless `traffic` (costa expert, 36 carros lógicos) contou 127,7 lotes desenhados com o pool de corpos ligado, contra 130,5 com ele desligado. A diferença vem do tempo real; os carros desenhados são os mesmos.
- O ganho em FPS **não foi medido isoladamente**. Junto com as outras técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- `window.__rossoCoast.getState().renderer.traffic` traz `{ parts, detail, drawn }`: lotes no total, lotes com alcance limitado por `TRAFFIC_DETAIL` e lotes desenhados neste quadro.
- `getState().renderer.calls`: chamadas de desenho do quadro, todos os passes somados.
- `node development/headless/run.mjs traffic --serve` imprime os lotes desenhados em cada fase.
- `npm run bench` (depois de `npm run build`): a coluna "draw calls" por cena.
- Não há teste unitário dedicado. `TRAFFIC_DETAIL` e `trafficPartReach` são exportados.

## Limites

- **Peças aparecem na distância:** emblemas a 110 m e lanternas e rodas a 260 m. Nos passos leves do governador, um pouco antes.
- **Tamanho no modelo, não na tela:** o corte usa a diagonal da peça em metros, não o tamanho em pixels.
- **Uma chamada por peça por modelo:** com um carro de um modelo no alcance, cada peça desse modelo ainda custa uma chamada.
- **Sem recorte por frustum:** `frustumCulled = false`. Os carros no alcance são desenhados mesmo fora da tela, inclusive até 35 m atrás.
