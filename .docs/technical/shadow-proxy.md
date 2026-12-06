# Sombra do carro por uma malha substituta

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/render/shadowProxy.ts`; uso em `src/renderer.ts` (`prepareCar`, `ensureRival`, `buildDuelRival`, `clearRivalBody`)

## O problema

- Os carros realistas são feitos de dezenas de malhas: painéis, vidros, lanternas, emblemas, rodas, discos de freio.
- Cada malha projetava a própria sombra. No passe de sombra, eram cerca de 50 chamadas de desenho só para o carro do jogador, e outras tantas para o rival.
- O gargalo deste jogo é o processo da GPU do navegador, que traduz cada chamada WebGL. Não são os pixels. Cada chamada a menos conta.

## A técnica

- Uma **malha substituta só para a sombra** (*shadow proxy*): a geometria das peças é fundida uma vez numa malha simples, que só o passe de sombra desenha.
- As peças originais param de projetar sombra. A silhueta é a mesma.
- A malha guarda só posições (sem normais, UV ou materiais), porque o passe de sombra só escreve profundidade.

## Como está no jogo

**`attachShadowProxy(model)`:**

1. Percorre as malhas do modelo que projetam sombra. Pula `InstancedMesh`, `SkinnedMesh`, malhas com morph targets e geometrias sem `position` de 3 componentes.
2. Uma peça cortada por textura no passe de sombra (alpha test com `map` ou `alphaMap`, `alphaToCoverage`, deslocamento) **fica de fora** e continua projetando a própria sombra (`cutByTexture`).
3. Cada faixa de material entra num balde pelo lado que o passe de sombra desenharia (`shadowSideOf`): peças opacas `FrontSide` viram `BackSide`; vidro `DoubleSide` fica `DoubleSide`. Respeita `material.shadowSide` quando existe.
4. Os vértices são levados ao espaço do modelo uma vez por peça e por balde. Peças espelhadas (determinante negativo) têm a ordem dos triângulos invertida, porque o passe de sombra descarta faces pela ordem.
5. Para cada balde nasce uma malha `shadow-proxy`:
   - índice `Uint16`, ou `Uint32` acima de 65535 vértices;
   - `MeshBasicMaterial` com `colorWrite: false` e `depthWrite: false`, e `shadowSide` do balde;
   - `castShadow = true`, `receiveShadow = false`, `userData.shadowProxy = true`;
   - `onBeforeShadow` abre o draw range inteiro; `onBeforeRender` o zera, então o passe principal não desenha nada dela.
6. As peças fundidas recebem `castShadow = false`. Uma segunda chamada no mesmo modelo não faz nada (um `WeakMap` guarda o resultado fora do `userData`, que o three.js copia ao clonar).

Na prática são um ou dois baldes: opaco e vidro. Daí "uma ou duas chamadas".

**Onde é usada** (`src/renderer.ts`):

- **Carro do jogador:** `prepareCar` chama `attachShadowProxy(model)` depois de achar as rodas. O modelo preparado fica em cache por template (veja `preload-and-warmup.md`).
- **Rival do menu:** `ensureRival`. **Rival do duelo:** `buildDuelRival`.
- **Nome:** a geometria se chama `shadow-proxy <nome do modelo>`, para o censo de vazamentos do R294 (`__rossoDebug.leaks()`) dizer de quem ela é.

**Liberação:**

- `disposeShadowProxy(model)` libera só a geometria e o material da substituta. As peças pertencem ao template.
- Os modelos do rival chamam isso por `clearRivalBody()`, antes de montar um rival novo e em `setRival(null)`.
- No R294 foi corrigido um vazamento: o `setRival(null)` limpava o corpo do rival sem liberar a substituta, que ficava na GPU depois de cada duelo ou corrida. Hoje o `clearRivalBody()` cuida disso. O documento do R294 traz os detalhes.
- O carro do jogador sai junto com o modelo preparado em `releaseHiRes`, que junta e libera as geometrias dele (a substituta é filha do modelo).

## Números

- Antes: cerca de 50 chamadas no passe de sombra só para o carro do jogador (R293, `docs/verification.md`). Depois: uma ou duas.
- O ganho em FPS **não foi medido isoladamente**. Junto com as outras técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- Não há teste unitário dedicado.
- `npm run bench` (depois de `npm run build`): a coluna "draw calls" do `bench.md` mostra as chamadas do quadro inteiro, todos os passes somados (`renderer.info.autoReset = false`).
- `window.__rossoCoast.getState().renderer.calls` mostra o mesmo número no jogo.
- Com `?debug&meter`, `__rossoDebug.leaks()` lista geometrias vivas que nada mais usa. Uma `shadow-proxy` ali é sinal de substituta não liberada.

## Limites

- **Rodas paradas na sombra:** a substituta guarda a pose de repouso. Uma roda girando projeta a mesma sombra, mas o esterço das rodas dianteiras não aparece nela.
- **Peças com recorte por textura** (grades, telas) ficam fora da fusão e continuam custando uma chamada cada.
- **Memória:** a substituta duplica as posições das peças fundidas.
- **Passe principal:** a substituta ainda é submetida nele. O `onBeforeRender` zera o draw range, e o three.js r182 emite a chamada com contagem 0: não desenha pixels, mas não é de graça.
- **Animação:** peças com morph target ou esqueleto não entram.
