# Pipeline dos modelos de carro: simplificação, Draco, WebP e LOD

> **Área:** carregamento · GPU · **Pedido:** R70, R112 e os lotes seguintes (R125, R133, R246) · **Código:** `development/models/optimize-cars.mjs`, `development/models/cars.config.mjs`

## O problema

- Os carros vêm de downloads (Sketchfab, Objaverse) feitos para vitrine: hierarquias fundas, materiais PBR, texturas grandes e malhas pesadas.
- O cel-shading do jogo não lê metal/rugosidade, oclusão, clearcoat nem transmissão. Esses dados só pesam no download e na memória.
- A garagem tem 49 carros. Todas as versões leves são baixadas no início (veja `hires-on-demand.md`), então cada KB de LOD conta 49 vezes.
- No trânsito, um carro ocupa poucos pixels. Desenhar 70 mil triângulos ali é desperdício.

## A técnica

- Preparar os modelos **fora do jogo**, uma vez, numa ferramenta de apoio. O jogo só recebe arquivos prontos.
- Limpar o que o visual não usa, juntar o que dá para juntar, simplificar a malha até uma meta de triângulos e comprimir geometria e texturas.
- Gerar **duas versões por carro**: a detalhada (jogador e vitrine) e uma leve (LOD) para o trânsito, as miniaturas e a espera. É o LOD discreto, comum nos jogos de corrida de console.

## Como está no jogo

**Configuração:** uma entrada por carro em `CARS` de `cars.config.mjs`: `id`, `src`, `yaw`, `paint` (regex do material que vira `rc_paint`), `tyre`, `texSize` e ajustes opcionais (`dropEmissive`, `dropMats`, `blank`, `wheelParents`, `sloppyWheels`, `sloppyError`, `sloppyMats`, `lodTarget`, `lodDrop`).

**Constantes** (`optimize-cars.mjs`):

| Constante | Valor | Uso |
| --- | --- | --- |
| `HI_TARGET` | 70000 | meta de triângulos da versão detalhada |
| `LOD_TARGET` | 9000 | meta do LOD (ou `lodTarget` do carro) |
| `HIDDEN_IN_LOD` | `/interior\|seat\|belt\|steering\|chair\|clocks\|caliper\|brake_disc\|dash/i` | nós e materiais que saem do LOD |
| `DROP_EXTENSIONS` | transmission, specular, clearcoat, ior, volume, sheen, iridescence, pbrSpecularGlossiness, `EXT_meshopt_compression`, `KHR_mesh_quantization`, `KHR_texture_transform` | extensões descartadas |

**Ordem de `build(car, lod)`**, rodada duas vezes por carro (`lod` falso e verdadeiro):

1. `dequantize()` e descarte das `DROP_EXTENSIONS`.
2. `prepareMaterials`: vidro com transmissão > 0,2 vira `BLEND` (alfa até 0,4); `BLEND` opaco vira `MASK`; saem os mapas de metal/rugosidade e de oclusão; no LOD sai também o mapa de normais; a pintura vira `rc_paint`.
3. Só no LOD, `dropHidden`: nós e primitivas que casam com `HIDDEN_IN_LOD` (ou `lodDrop`) somem.
4. `bakeSkins` (malhas com ossos viram geometria fixa; animações saem), `flatten()` e `bake` (transformações e o giro `yaw` gravados nos vértices, frente em +Z).
5. `extractWheels`: as quatro rodas viram nós `rc_wheel_FL/FR/RL/RR`, com o pivô no cubo.
6. `dedup` (mantendo nomes únicos), `join` por material (menos as rodas), `weld()` e `prune()`.
7. Só no LOD: `sloppyWheels` e `sloppyMaterials`, o simplificador "sloppy" do meshoptimizer, para pneus feitos de milhares de blocos fechados.
8. `reduce`: `simplify` do meshoptimizer até a meta, com tolerância de 12%. O erro começa em 0,0008 e cresce ×2,2 a cada tentativa, no máximo 11.
9. Texturas em WebP com `sharp`: qualidade 82, reduzidas a `texSize` (512 ou 1024) na detalhada e a 128 px no LOD; mapas de normais (só na detalhada) em qualidade 80 e 256 px. Desde o R329/R334, `upgrade-textures.mjs` refaz esses mapas a partir da fonte nos arquivos prontos: até 1024 px no jogador e 256 px no LOD, em qualidade 95 (veja `high-quality-sharpness.md`).
10. `draco` (`edgebreaker`, `quantizePosition` 14, `quantizeNormal` 10, `quantizeTexcoord` 12).

**Saída:** `<id>.glb` e `<id>-lod.glb`, uma linha de estatísticas por arquivo (triângulos antes → depois, KB, tamanho, pintura, rodas) e `stats.json`.

```bash
npm install --prefix development
node development/models/optimize-cars.mjs <pastaDownloads> development/output/cars <id>
```

Depois, copiar os dois arquivos para `dist/assets/models/` e registrar o carro (skill `rosso-new-car`). No jogo, `src/renderer.ts` lê os dois com `GLTFLoader` e `DRACOLoader` (`./assets/draco/`, `setWorkerLimit(2)`).

## Números

Medidos nos arquivos de `dist/assets/models/` (`ls -l`) e em `dist/assets/vehicle-credits.json`, que batem byte a byte:

| | 49 versões detalhadas | 49 LODs |
| --- | ---: | ---: |
| Bytes | 28.312.440 | 5.376.796 |
| Triângulos | 2.528.895 | 556.853 |

- Mediana dos LODs: 9.679 triângulos.
- Exemplos (detalhada → LOD):
  - Skyline R34: 62.468 → 9.014 triângulos, 384.912 → 89.828 bytes;
  - Crown Victoria da polícia: 71.211 → 9.339 triângulos, 483.536 → 73.248 bytes;
  - MX-5 NA: 51.316 → 9.087 triângulos, 188.376 → 67.076 bytes.
- Dino 246: o LOD caiu de 65 mil para 12,5 mil triângulos com `sloppyWheels` (`docs/assets.md`).

## Como verificar

- `tests/cars.test.ts`:
  - "every car model (player and LOD) has exactly one node per wheel": os quatro nós de roda, nos dois arquivos de cada carro;
  - "every car has its own handling, an engine sound and both model files": os dois GLB existem e são glTF binário;
  - R246: versão detalhada entre 40 mil e 90 mil triângulos, LOD com menos de 12 mil triângulos e 120 mil bytes (MX-5 NA e RX-7 de rua).
- `node development/models/inspect.mjs <arquivo.glb>` e `node development/models/summary.mjs <arquivo.glb>`: extensões, materiais, texturas, triângulos e rodas prováveis.
- No navegador, a skill `rosso-new-car` pede o carro na vitrine, na miniatura e no trânsito (LOD) e `getState().renderer.memory` com o carro em alta.

## Limites

- **Algumas malhas não descem até a meta**, porque as costuras ou as peças fechadas bloqueiam o colapso:
  - entre os carros de `cars.config.mjs`, o LOD do 288 GTO ficou com 26.157 triângulos e o da Testarossa com 18.481;
  - entre os de scripts anteriores, Huracán EVO com 35.344, Temerario com 27.593 e 488 Pista com 18.699.

  Nenhum deles está em `TRAFFIC_CARS` (`src/game.ts`), então esses LODs não vão para o trânsito.
- **Só os carros de `cars.config.mjs`** passam por este script. A F40, a 458, o Aventador e os doze superesportivos do R70 vieram de scripts anteriores, que não estão no repositório. O Aventador detalhado tem 4.704.500 bytes e 16 texturas.
- **LOD de perto:** sem mapa de normais e com texturas de 128 px (256 px desde o R329/R334). Por isso a versão detalhada existe.
- **Sloppy:** o simplificador ignora a topologia. Só é usado no LOD, nas rodas e nos materiais listados por carro.
- **Draco:** custa CPU para decodificar no carregamento, em até dois workers.
