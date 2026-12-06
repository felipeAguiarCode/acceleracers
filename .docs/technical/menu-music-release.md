# Música dos menus: um rádio só deles, solto fora dos menus

> **Área:** memória (áudio decodificado) · **Pedido:** R347, R348 · **Código:** `src/audio/menuMusic.ts` (`createMenuMusic`, `MENU_CUT`), `src/audio.ts` (`updateMenuMusic`, `cutMenuMusic`), `src/main.ts` (a chamada por quadro e o corte em `startRace`), `src/audio/music.ts` (o rádio de streaming do R294)

## O problema

- **O pedido:** uma música eurobeat nova tocando nos menus, do título ao setup. O LET'S RACE a corta.
- **O risco:** uma música de 3 minutos decodificada inteira ocupa de 61 a 72 MB (R294).
  - Tocá-la com um `AudioBuffer` inteiro e mantê-la viva durante a corrida somaria esse peso ao da rádio da corrida, que já faz streaming.
  - Na volta aos menus, outra música inteira seria decodificada.

## A técnica

- **O mesmo streaming da rádio (R294).** O rádio dos menus é um segundo `createEurobeatRadio`, com o manifesto próprio `menu.json`. Ele decodifica só o bloco de 12 s que toca e os seguintes, e funde os blocos no meio da sobreposição. A música tem 16 blocos.
- **Montado sob demanda, solto fora dos menus.** A cada quadro, `audio.updateMenuMusic(mode === 'garage' && !letsRace.active && !raceLoading)` diz se os menus querem música.
  - Quando querem e não há rádio, ele é montado: rádio → passa-baixa → ganho → barramento de música.
  - Quando deixam de querer, o rádio faz o próprio fade. Depois de `MENU_CUT.idle` (0,6 s) sem música, `dispose()` para as fontes e solta os blocos decodificados.
- **O corte do LET'S RACE** (`cut()`):
  - o filtro desce de 18 kHz para 120 Hz e o ganho vai a zero em 0,2 s (`MENU_CUT.dive`), até a pancada das portas;
  - o rádio é solto 0,35 s depois (`MENU_CUT.release`);
  - uma trava impede que ele volte antes de os menus saírem e pedirem de novo, então o NOW LOADING e a corrida ficam sem ele.
- **Na volta aos menus,** a música recomeça do começo, com um rádio novo. Essa é a intenção (o clima de "voltou ao gabinete"), e também evita guardar a posição e os blocos dela.

## Como está no jogo

```ts
// src/audio/menuMusic.ts
update(playing) {
  const now = context.currentTime;
  if (releaseAt >= 0 && now >= releaseAt) release();
  if (!playing) {
    latched = false;
    if (chain && releaseAt < 0) {
      chain.radio.update(false);
      if (stoppedAt < 0) stoppedAt = now;
      if (now - stoppedAt >= MENU_CUT.idle) release();
    }
    return;
  }
  if (latched) return;
  if (chain && releaseAt >= 0) return; // still diving after a cut
  stoppedAt = -1;
  chain ??= build();
  chain.radio.update(true);
},
```

## Números medidos

Cenário `menu-music`, com som, em 1280×720, 1024×768 e 1920×1080:

| Momento | Rádio dos menus | Blocos decodificados |
| --- | --- | --- |
| Título, depois da primeira tecla | tocando, posição andando | 3 |
| Tela seguinte, 14–19 s de música | tocando, `starts` 1 | 4 (19,8 MB) |
| LET'S RACE, 14 ms | `cut` | — |
| LET'S RACE, 790 ms | solto (`alive` false) | 0 |
| Corrida (rádio da corrida tocando) | solto | 0 |
| De volta aos menus | tocando do começo, `starts` 2 | 3 (14,8 MB) |

Uma música inteira decodificada custaria de 61 a 72 MB nos menus, e continuaria na memória durante a corrida se não fosse solta.

## Verificar

- `node --import tsx --test tests/r347-menu-music.test.ts`. Com um grafo falso e um rádio falso, confere a montagem ao pedir, o fade e a soltura depois de `idle`, o mergulho do corte (as rampas e o `releaseAt`), a trava até `update(false)` e a soltura no `dispose`.
- `node development/headless/run.mjs menu-music --serve`. Lê `__rossoCoast.audio().menu` (`alive`, `playing`, `cut`, `pieces`, `bytes`, `starts`, `cuts`) em cada etapa.

## Limites

- **Recomeço:** cada volta aos menus baixa e decodifica de novo os primeiros blocos. O cache HTTP do navegador evita baixar de novo, mas a decodificação se repete (3 blocos).
- **Pausa:** não entra aqui. O modo `paused` não é `garage`, então a música dos menus não toca na pausa.
- **Chave da rádio:** RÁDIO EUROBEAT (`musicEnabled`) é a chave da rádio da corrida e não desliga a música dos menus. SOM e o volume de MÚSICA, sim.
