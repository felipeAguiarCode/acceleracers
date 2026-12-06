# Orçamento medido: medidor da GPU e censo de vazamentos

> **Área:** medição · memória · **Pedido:** R294 · **Código:** `src/render/gpuMeter.ts`, `debugLeaks` em `src/renderer.ts`, `leaks()` em `src/main.ts`

## O problema

O `renderer.info.memory` do three.js só conta quantas geometrias e texturas existem, não quantos bytes ocupam nem de quem são. Com isso, não dava para saber o que enchia a GPU, nem para achar uma geometria que ficou na GPU depois de sair de cena. Os números do Windows (memória privada do processo da GPU) mostravam o crescimento, mas não diziam o quê.

## A técnica

Os jogos de console trabalham com um **orçamento de memória** por tipo (vídeo, áudio, cenário, carros), medido nas versões de desenvolvimento, e com ferramentas que apontam o que passou do orçamento ou ficou para trás. Aqui são duas peças, ligadas só no modo de desenvolvimento (`?debug&meter`):

- **Medidor:** conta os bytes que o WebGL recebeu, por tipo.
- **Censo:** lista o que continua na GPU sem que nada no jogo use.

## Como está no jogo

**Medidor** (`meterContext(gl)`, em `src/render/gpuMeter.ts`):

- **O que embrulha:** as chamadas WebGL que alocam (`bufferData`, `texImage2D`/`3D`, `texStorage2D`/`3D`, `texSubImage2D`, `compressedTexImage2D`, `generateMipmap`, `renderbufferStorage` e a versão multisample) e as que liberam (`deleteBuffer`, `deleteTexture`, `deleteRenderbuffer`). Os bytes de cada objeto vivo ficam guardados.
- **Por tipo:**
  - `buffers`: vértices, índices e instâncias;
  - `images`: texturas enviadas a partir de uma imagem, bitmap ou canvas, com os mipmaps;
  - `targets`: texturas alocadas vazias (render targets do pós-processamento, mapa de sombra);
  - `renderbuffers`: alvos com multisample e profundidade.
- **Relatório:** `report()` devolve o total, as contagens e o pico.
- **Instalação:** o medidor é instalado logo depois de criar o `WebGLRenderer`, antes de qualquer upload, e só quando `main.ts` passa `meter` (URL com `?debug&meter`). O jogo de quem joga nunca embrulha o contexto.
- **Precisão:** os tamanhos são o que o WebGL pediu. O driver pode arredondar para cima (RGB guardado como RGBA conta 4 bytes por pixel), nunca para baixo. O canvas não é um objeto WebGL e não entra na conta.

**Cópias na memória da página:** `cpuCopies()` (`src/renderer.ts`) soma os arrays de vértices e as imagens decodificadas que ainda estão em JS, da cena e dos modelos carregados.

**Censo** (`debugLeaks()`):

- **Marcação:** com `?debug&meter`, toda geometria que o three.js envia à GPU registra um ouvinte de `dispose` na primeira vez em que é desenhada, e essa chamada a marca num conjunto `uploaded`. O `dispose()` a tira do conjunto.
- **Censo:** as geometrias marcadas que não são alcançáveis a partir da cena, dos modelos detalhados, dos carros preparados nem dos modelos leves são as "esquecidas". Elas saem agrupadas por tipo, número de vértices, atributos e `geometry.name`.
- **Nomes:** por isso as geometrias criadas pelo jogo devem ter nome. As sombras em proxy levam `shadow-proxy <modelo>`, e foi assim que o vazamento da sombra do rival apareceu como "7× BufferGeometry v13332 [position] indexed "shadow-proxy Toyota Sprinter Trueno GT-APEX"".

## Números

O que as duas peças acharam numa sessão de 18 corridas (cenário `memory`):

- **Título, antes de qualquer corrida:** 208 MB pedidos ao WebGL (buffers 29,5 MB, imagens 61,2 MB, alvos 69,1 MB, renderbuffers 48,4 MB) em 5.009 buffers e 319 texturas. As imagens decodificadas em JS somavam de 30 a 82 MB, conforme o circuito.
- **Antes da correção:** os buffers cresciam a cada corrida, de 5.009 para 31.541 (87 MB), e o censo ganhava uma sombra de rival por corrida. As duas pistas levaram aos dois vazamentos do R294 (veja `release-on-unload.md`).
- **Depois da correção:** os buffers ficam iguais de uma volta para a outra (8.271 a 10.543, conforme o circuito), e o censo fica em 2 geometrias fixas, que não são vazamento.
- **Custo:** a cada alocação, o medidor consulta a ligação atual (`gl.getParameter`), e o censo marca cada geometria uma vez. Isso só acontece no modo de desenvolvimento; no jogo normal, o custo é zero.

## Como verificar

- `tests/memory.test.ts`: com um contexto WebGL falso, o medidor conta por tipo o que foi alocado (buffers, imagem com mipmap, alvo RGBA16F, renderbuffer com multisample) e esquece o que foi apagado; o pico fica.
- No navegador, com `?debug&meter`:
  - `__rossoCoast.getState().renderer.memory.bytes` traz `gpu` (o relatório), `cpuCopies` e `images`;
  - `__rossoDebug.leaks()` traz `{ tracked, reachable, leaked, groups }`.
- `node development/headless/run.mjs memory --serve`: usa as duas peças a cada medição (`--meter=false` mede o jogo exatamente como quem joga).

## Limites

- **O censo só vê geometrias.** Texturas e materiais esquecidos aparecem no medidor (bytes que não voltam), mas sem nome.
- **Cenas próprias:** uma geometria desenhada numa cena separada (as linhas de velocidade, o triângulo de tela cheia do pós-processamento) aparece como "esquecida" porque o censo parte da cena principal. São as 2 fixas da sessão.
- **Patch de protótipo:** o censo embrulha `BufferGeometry.prototype.addEventListener`. É só para desenvolvimento e não roda no jogo normal.
