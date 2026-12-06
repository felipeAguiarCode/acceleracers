# Um material por tipo de malha (sem troca de programa no quadro)

> **Área:** CPU do quadro · memória · **Pedido:** R294 · **Código:** `src/world.ts` (`materials.whiteMeshes`, `materials.metalMeshes`), `src/world/shiosai.ts` (lanterna do farol)

## O problema

O three.js escolhe o programa de shader de um material pelas variantes de quem o desenha: malha comum ou instanciada, instâncias com ou sem cor, face da frente ou de trás e outras. Quando o mesmo material é desenhado por uma malha comum e logo depois por uma instanciada, o three.js:

- reavalia o programa (`getProgram`), montando um objeto com uns cem parâmetros e uma chave de texto;
- refaz a lista de uniforms do material;
- reenvia todos os uniforms ao WebGL, mesmo os que não mudaram.

Com o material compartilhado, isso acontece **a cada troca de tipo**, várias vezes por quadro, porque os objetos opacos são desenhados por distância e os dois tipos se intercalam.

O cenário `alloc` do R294 mostrou o efeito: as funções de uniform e de programa do three.js (`setValueV3f`, `setValueM4`, `setValue`, `getParameters`, `getProgramCacheKeyParameters`, `setProgram` e o `join` das chaves) eram 44% do lixo de um quadro de corrida (`allocation-rate.md`). Uma sonda contou as reavaliações por quadro, de 12 a 52 conforme o circuito.

## A técnica

Cada material atende um tipo de malha só. Quando o mesmo visual serve a malhas comuns e instanciadas, as comuns recebem uma cópia do material: mesmo visual, um programa para cada cópia, nenhuma troca. É o equivalente, no three.js, a ordenar os desenhos por estado nos jogos de console: o que muda o estado da GPU no meio do quadro custa caro, então se evita a troca.

## Como está no jogo

- **Branco das faixas** (`materials.white`): desenhado pelas instâncias das faixas tracejadas, das zebras e das pedras. As linhas de borda (`getRibbon`) e o quadriculado da largada são malhas comuns e agora usam `materials.whiteMeshes`, uma cópia feita logo depois de montar os materiais do circuito.
- **Metal** (`materials.metal`): os postes do guard rail são instâncias; os postes dos pórticos de largada e checkpoint (`addCheckpoint`) são malhas comuns e usam `materials.metalMeshes`.
- **Pérolas da Shiosai** (`materials.pearl`): as luzes dos cabos são instâncias, e a lanterna do farol, uma malha comum, ganhou uma cópia.
- **Cópias como recursos do circuito:** as cópias vão embora com o circuito, porque `world.dispose()` recolhe os materiais de tudo o que está na cena (`release-on-unload.md`).

**Como achar outro caso:** com `?debug`, percorra `__rossoDebug.three().scene` e junte, por material, os tipos de quem o desenha (`isInstancedMesh`, `instanceColor`). Um material com mais de um tipo e `renderer.properties.get(material).programs.size > 1` troca de programa. O script de sonda usado no R294 embrulhava `material.customProgramCacheKey`, que o three.js chama a cada reavaliação, e contava as chamadas por quadro.

## Números

Reavaliações de programa por quadro, guiando a 200 km/h em cada circuito com o F40 (mesma sonda, antes e depois de todas as cópias):

| circuito | antes | depois |
| --- | --- | --- |
| costa | 44,7 | 34,3 |
| Tsukimi | 11,8 | 10,0 |
| Hanafubuki | 27,0 | 16,0 |
| Shiosai | 26,2 | 14,0 |
| Miami | 49,3 | 38,7 |
| highway | 52,4 | 36,0 |

Depois das cópias, nenhum material que troca de programa é desenhado pelos dois tipos de malha. O que sobra varia com o trânsito à vista, porque cada vidro de carro visível soma 2: numa rodada anterior, sem a cópia da lanterna, a costa deu 32,6, Miami 29,7 e o highway 32,0.

- **Lixo** (cenário `alloc`, cruzeiro na costa): o das chaves de programa (`getParameters`, `getProgramCacheKeyParameters` e `join`) caiu de 2,80 para 2,25 MB/s (−20%), e o total, de 18,06 para 17,17 MB/s (−5%). O de `setValueV3f` não mudou (3,36 → 3,28 MB/s): ele não vinha das trocas.
- **Antes**, no perfil de CPU do highway: `getProgram` custava 12 ms por segundo de jogo (cerca de 0,3 ms por quadro), fora o reenvio dos uniforms.
- **Coleta de lixo:** 0,1% do tempo de CPU nesse perfil. O ganho é tempo de CPU do quadro, não menos coletas. O tempo de CPU depois da mudança não foi medido.
- **O que sobra** (de 10 a 39 por quadro) são os materiais transparentes de dois lados, quase todos vidros. Veja os limites.

## Como verificar

- `node development/headless/run.mjs alloc --serve --scene=cruise`: taxa de alocação e as funções que mais alocam (compile antes com `node scripts/build.mjs --profile` para ver os nomes, e depois compile normal).
- `node development/headless/run.mjs profile --serve --circuit=highway --at=4000`: tempo próprio de `getProgram`, `setProgram` e dos `setValue*`.
- Visual: as cópias têm os mesmos parâmetros do original e passam pela mesma conversão de cel-shading, e o número de programas não muda (212 na costa, no `bench`). As capturas do `smoke` do R294 (largada sob o pórtico e drift na costa) ficam iguais às do R295.

## Limites

- **Vidros de dois lados:** o three.js desenha um material transparente com `side = DoubleSide` em duas passadas, primeiro a face de trás e depois a da frente. Para isso, troca `material.side` e marca `needsUpdate` duas vezes por objeto e por quadro. São 2 reavaliações por material de vidro: 10 por quadro no F40 do jogador e o resto no trânsito.
  - `forceSinglePass` evitaria as trocas, mas desenha frente e trás numa passada só e pode mudar a mistura do vidro. Por isso não foi usado.
  - A correção exata seria dividir cada vidro em duas malhas (uma com o material só de trás, outra só de frente, na mesma ordem). Fica como próximo passo, se o tempo do quadro voltar a ser problema.
- **Materiais que mudam em tempo real:** uma cópia não acompanha mudanças feitas depois no original. As três cópias são de materiais que nunca mudam durante a corrida. Os que mudam com a hora do dia (lâmpadas, refletores, poças de luz) não foram copiados.
