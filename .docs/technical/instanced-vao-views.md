# Um VAO por malha instanciada (vistas de geometria)

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/render/instanceGeometry.ts` (`geometryForInstances`); uso em `src/renderer.ts` (`buildTraffic`), `src/world.ts` e `src/world/common.ts` (`addInstances`)

## O problema

- O three.js guarda um estado de vértices (VAO) por **geometria e programa de shader** (`WebGLBindingStates`, chave `geometry.id` → `program.id`).
- Numa `InstancedMesh`, as matrizes por instância (`instanceMatrix`) fazem parte desse estado, mas pertencem à malha, não à geometria.
- Quando várias malhas instanciadas dividem a mesma geometria (a mesma palmeira em cada trecho do cenário, as rodas de um modelo do trânsito), elas caem no mesmo VAO. A cada desenho o three.js vê que o atributo mudou e descreve o layout de vértices de novo: `vertexAttribPointer`, `bindBuffer` e companhia.
- Eram cerca de 200 chamadas WebGL a mais por quadro, no processo da GPU, que é o gargalo do jogo.

## A técnica

- Dar a cada malha instanciada **uma geometria própria que aponta para os mesmos buffers**: uma "vista".
- A vista tem os mesmos objetos de atributo e de índice da original. Na GPU, são os mesmos buffers, sem cópia.
- Como a vista é outra geometria, ganha outro `id` e, com ele, um VAO próprio. Cada VAO é montado uma vez e só religado nos quadros seguintes.

## Como está no jogo

**`geometryForInstances(source)`:**

- Na **primeira** chamada para uma geometria, devolve a própria `source` (um `WeakSet` lembra que ela já foi entregue).
- Nas seguintes, cria uma `BufferGeometry` nova com:
  - os mesmos atributos (`setAttribute` com os objetos da original) e o mesmo índice;
  - os mesmos `morphAttributes` e `morphTargetsRelative`;
  - os mesmos grupos e o mesmo draw range;
  - cópias da caixa e da esfera envolventes;
  - `userData.viewOf = source.id` (`isInstanceView` usa isso).
- O `dispose` da vista é trocado: ele apaga índice e atributos da vista antes de chamar o `dispose` original. Assim o evento só solta o estado de vértices da vista, e os buffers continuam com a original.

**Onde é usada:**

- **Trânsito** (`buildTraffic`, `src/renderer.ts`): cada peça de cada modelo vira uma `InstancedMesh(geometryForInstances(part.geometry), …)`. As rodas de um modelo dividem uma geometria, e cada lote de roda recebe uma vista.
- **Objetos GLB do cenário** (`src/world.ts`): cada trecho, e cada variante de janela acesa, ganha uma malha com uma vista da geometria assada do objeto.
- **Instâncias genéricas do cenário** (`addInstances`, `src/world/common.ts`).

**Liberação** (R294): na troca de circuito, `collectResources` acha cada `InstancedMesh` e `disposeResources` chama o `dispose` de cada uma (os buffers de matrizes). A geometria compartilhada é liberada uma vez, e as vistas só soltam o VAO.

## Números

- Cerca de 200 chamadas WebGL a menos por quadro numa corrida (R293, `docs/verification.md`).
- O ganho em FPS **não foi medido isoladamente**. Junto com as outras técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- `tests/memory.test.ts`, primeiro teste: três malhas instanciadas sobre uma geometria (duas delas com vistas). O `dispose` alcança as três malhas, e a geometria compartilhada é liberada uma vez só.
- `isInstanceView(geometry)` diz se uma geometria é vista.
- As chamadas WebGL não aparecem em `getState().renderer.calls`, que conta chamadas de desenho. A medição do R293 veio do perfil de CPU (`node development/headless/run.mjs profile --serve`).

## Limites

- **A original manda nos buffers:** liberar a geometria original libera os buffers de todas as vistas. Funciona porque o cenário de um circuito sai inteiro de uma vez.
- **Caixa envolvente congelada:** a vista copia a caixa e a esfera da original no momento em que nasce. Se a original mudar depois, a vista não acompanha.
- **Mudanças nos atributos valem para todas:** é o mesmo objeto de atributo.
- **Um VAO por malha:** é um objeto a mais na GPU por malha instanciada. É pequeno perto das chamadas economizadas.
- **Só ajuda malhas instanciadas** que dividem geometria e programa. Malhas comuns não precisam disso, porque não têm atributo da própria malha no VAO.
