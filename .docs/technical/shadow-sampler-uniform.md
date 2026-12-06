# Sampler da sombra sem o segundo upload de uniform

> **Área:** GPU · **Pedido:** R293 · **Código:** `src/renderer.ts` (`quietShadowSamplers`, chamado em `prepareRace` e a cada segundo em `render`)

## O problema

- O three.js r182, antes de cada desenho com luz (`setProgram`), liga os mapas de sombra primeiro, para eles ficarem com as primeiras unidades de textura (`p_uniforms.setValue(_gl, 'directionalShadowMap', …)`).
- Logo depois, na troca de material, ele envia os uniforms do material (`WebGLUniforms.upload`). Ali está de novo `directionalShadowMap`, sem flag de atualização. O upload só pula um uniform quando `needsUpdate === false`.
- Resultado: o mesmo sampler é enviado de novo, numa unidade nova, a cada troca de material. São duas chamadas de uniform e um bind de textura a mais, sem efeito: o shader continua lendo a primeira ligação.
- Eram cerca de 170 chamadas WebGL por quadro, no processo da GPU, que é o gargalo do jogo.

## A técnica

- Marcar o uniform do sampler de sombra de cada material como "não precisa de upload" (`needsUpdate = false`).
- A ligação feita no começo do `setProgram` continua valendo. O segundo upload some.
- É uma correção pontual de comportamento da biblioteca, feita por fora, sem alterar o three.js.

## Como está no jogo

**`quietShadowSamplers()`** (`src/renderer.ts`):

1. Percorre a cena (`scene.traverse`).
2. Para cada material, lê os uniforms do programa em `renderer.properties.get(material).uniforms`.
3. Em `directionalShadowMap`, `spotShadowMap` e `pointShadowMap`, se o uniform existe e `needsUpdate` ainda é `undefined`, grava `needsUpdate = false`.
4. Guarda o conjunto de uniforms num `WeakSet` (`quietUniforms`) para não visitar de novo. Um material que ganha programa novo ganha conjunto novo e é marcado outra vez.

**Quando roda:**

- Em `prepareRace`, sob a tela de carregamento, logo depois de `compileAsync` e de `primePrograms`: aí todos os programas da corrida já existem.
- A cada segundo, no `render` (`quietClock`), para os materiais criados depois: efeitos e objetos que chegam tarde num circuito.

## Números

- Cerca de 170 chamadas WebGL a menos por quadro (R293, `docs/verification.md`).
- O ganho em FPS **não foi medido isoladamente**. Junto com as outras técnicas de "quadros mais baratos" do R293, o custo bruto da qualidade alta caiu cerca de 60% em tempo de quadro: de 17–24 para 28,5–36,8 FPS no benchmark sem governador.

## Como verificar

- Não há teste automático.
- Com `?debug`, `__rossoDebug.three()` devolve o renderer, a cena e a câmera. Para um material com sombra `m`, `renderer.properties.get(m).uniforms.directionalShadowMap.needsUpdate` deve ser `false` depois da largada.
- As chamadas WebGL não aparecem em `getState().renderer.calls`, que conta chamadas de desenho. O R293 mediu o efeito no perfil de CPU (`node development/headless/run.mjs profile --serve`).
- O smoke do R293 mostra a sombra normal: a imagem não muda.

## Limites

- **Depende do three.js r182:** a técnica mexe num detalhe interno (`renderer.properties`, a ordem do `setProgram`). Ao atualizar o three.js, vale conferir se a ligação antecipada dos mapas de sombra continua lá. Se ela sair, o sampler marcado deixaria de ser enviado.
- **Até um segundo de atraso:** um material criado no meio da corrida faz o upload duplicado até a próxima passada de `quietShadowSamplers`.
- **Só materiais da cena:** cenas separadas (o palco das miniaturas, a cena de aquecimento da garagem) não são percorridas.
