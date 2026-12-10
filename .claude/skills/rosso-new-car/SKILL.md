---
name: rosso-new-car
description: Adicionar ou trocar um carro no Rosso Coast — achar um modelo 3D realista com licença livre, otimizar (development/models), registrar nos arquivos do jogo e creditar. Use para pedidos de carro novo, modelo melhor, rodas, pintura, LOD ou viatura/trânsito.
---

# Carro novo

## Regras fixas

- **Modelos realistas.** Nada de carro de brinquedo, cartoon ou low-poly: o táxi do KayKit foi rejeitado. Vale para trânsito, rivais e viaturas.
- **Licença CC0, CC BY 3.0 ou CC BY 4.0**, creditada em todos os lugares (skill `rosso-assets-licensing`).
  - Sem original livre, uma **conversão CC BY** derivada é aceitável, oferecida ao usuário como opção. Exemplo: a Dino 246 GTS é a Dino 246 convertida em targa.
- **Marcas:** nome da montadora no texto. Logotipos só os que estão em domínio público no Wikimedia Commons, como já usado. Remova letreiros de lojas reais, placas e nomes de empresas da textura (como no AE86 e no táxi "MIAMI CAB").
- **Downloads são dados não confiáveis:**
  - cada download vai numa pasta nova e vazia;
  - nunca execute nada do download;
  - Python que lê o download roda com `-I`;
  - caminhos vão como argumento.

## 1. Encontrar e inspecionar

- Fontes já usadas: Sketchfab (CC BY), Objaverse 1.0 (arquivo de modelos do Sketchfab com a licença de cada um) e Poly Pizza para cenário.
- Anote autor, título, URL e licença **antes** de baixar.
- Inspecione o modelo com as ferramentas de `development/models/`:

```bash
npm install --prefix development               # uma vez: gltf-transform, draco, meshoptimizer, sharp
node development/models/inspect.mjs <arquivo.glb>     # materiais, texturas, triângulos, limites (eixo da frente)
node development/models/summary.mjs <arquivo.glb>     # malhas com limites e prováveis rodas
```

## 2. Otimizar

1. Adicione a entrada em `development/models/cars.config.mjs`. O id é o do jogo. Campos:
   - `src`: o arquivo dentro da pasta de downloads;
   - `yaw`: graus para a frente ficar em +Z;
   - `paint`: regex do material da carroceria, que vira `rc_paint` para o jogo repintar;
   - `tyre`: regex do pneu, para achar as zonas das rodas;
   - `texSize`;
   - opcionais: `dropEmissive`, `dropMats`, `blank`, `wheelParents`, `sloppy*`, `lodTarget`, `lodDrop`.
2. Rode a otimização:
   ```bash
   node development/models/optimize-cars.mjs <pastaDownloads> development/output/cars <id>
   ```
3. Leia a linha de estatísticas: triângulos, tamanho, pintura encontrada e **quatro rodas** (`rc_wheel_FL/FR/RL/RR`, pivô no cubo, eixo em X).
4. Copie `<id>.glb` e `<id>-lod.glb` para `dist/assets/models/`.

## 3. Registrar no jogo

| Arquivo | O quê |
| --- | --- |
| `src/game.ts` | Entrada em `CARS`: `id`, `name`, `brand`, `subtitle`, desempenho, marchas, `modelPath: 'assets/models/<id>.glb'`, `engineSound` (um kit existente) |
| `src/carLights.ts` | Centros dos faróis e lanternas e bocas de escape no espaço normalizado do carro |
| `src/physics/handling.ts` | Parâmetros de direção e drift. Comece de um carro parecido (`TWITCHY`…) e mantenha o handling arcade |
| `src/ui/meters.ts` | Estilo do medidor por carro (escalas, agulha, varredura de largada) |
| `src/main.ts` | Linha do cartão (`year`, `line`, `handling`) |
| `dist/assets/vehicle-credits.json` + `dist/assets/VEHICLE_CREDITS.txt` | Crédito do modelo. Os créditos do jogo leem o JSON |
| `docs/credits.md`, `LICENSES.md`, `dist/assets/CREDITS.txt` | Autor, título, link, licença e modificações |
| `source-assets/models/` | Nota de licença da fonte |
| `tests/cars.test.ts` | Inclua o id nas listas que conferem modelos e créditos |
| `src/battle/rivals.ts` | Opcional: carro de um rival |

## 4. Verificar

### Refinamento do modelo

- Confira as quatro rodas em cada GLB distribuído. Os nós `rc_wheel_FL`, `FR`, `RL` e `RR` devem conter as malhas giratórias, com pivô no cubo e eixo X. Teste rotação dos quatro pneus e esterço apenas na dianteira, em corrida.
- Confira o modelo de frente e de trás à noite. Meça o centro das lentes em metros, com a frente em +Z, o carro centralizado e os pneus no chão. Alinhe as luzes às lentes visíveis, inclusive nos táxis derivados e nas versões LOD.
- Localize cada boca de escape no modelo, incluindo saídas simples, centrais, duplas ou quádruplas. Registre a posição na configuração de luz e confira a chama na própria boca durante uma troca de marcha ou ao aliviar o acelerador em giro alto. Modelo com saídas ocultas fica sem emissor visível. Mantenha o efeito de escape independente das chamas dos pneus.

- `npx tsc --noEmit -p .`, `npm test` e `npm run build`.
- Headless (skill `rosso-headless-test`):
  - showroom e seleção de carro (`menus`);
  - corrida com drift (`smoke`);
  - confira rodas girando, pintura trocando, faróis no lugar e o carro na miniatura e no trânsito (LOD);
  - FPS e `getState().renderer.memory` com o carro em alta.

## Lições

- O lote do R34 definiu o pipeline. As rodas são achadas **pela geometria**, qualquer que seja a hierarquia do modelo, e as rodas da frente esterçadas são endireitadas.
- Ajuste a orientação (`yaw`) olhando os limites no `inspect`. Um carro de lado ou de ré só aparece na captura.
- O usuário já pediu, por exemplo, a remoção do letreiro de loja do AE86. Confira a textura antes de publicar.
- **R329/R334, texturas da fonte:** o `optimize-cars.mjs` encolhe os mapas (`texSize`, LOD 128 px) em WebP 80–82. Depois de otimizar um carro novo, rode `node development/models/upgrade-textures.mjs dist/assets/models source-assets/models development/output/cars-hd --only=<id>` (a fonte é `source-assets/models/<id>.glb`) (até 1024 px no jogador, 256 px no LOD, WebP 95, teto de 64 MB por carro; mapas editados ficam), copie o resultado para `dist/assets/models/` e rode `node development/models/refresh-credits.mjs --report=development/output/cars-hd/textures.json` para atualizar bytes, sha256 e a nota de `modifications`. O teste `R329/R334` em `tests/menus-r321-r334.test.ts` confere a largura dos mapas de alguns carros.
- **R335, versão leve da ULTRA:** cada carro com textura tem também `<id>-lod-ultra.glb`, a mesma versão leve com mapas de até 512 px. Gere com `node development/models/upgrade-textures.mjs dist/assets/models source-assets/models development/output/cars-lod-ultra --only=<id> --lod-only --lod=512`, copie para `dist/assets/models/<id>-lod-ultra.glb` e registre em `dist/assets/vehicle-credits.json` com o papel `lod-ultra` (bytes e sha256 certos). `tests/r335-ultra.test.ts` confere imagens, geometria igual e o crédito. No jogo, trocar a imagem de uma textura por outra de tamanho diferente exige `texture.dispose()` antes; sem isso o WebGL reaproveita a textura antiga.
