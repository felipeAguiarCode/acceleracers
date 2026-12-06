# Orçamento de vozes do áudio (VoicePool)

> **Área:** áudio · **Pedido:** anterior às specs · **Código:** `src/audio/core.ts` (`VoicePool`), usado em `src/audio.ts`, `src/audio/engine.ts`, `src/audio/sfx.ts` e `src/audio/arcade.ts`

## O problema

- No Web Audio, cada som curto é um nó de fonte novo (`AudioBufferSourceNode` ou oscilador) com filtros e ganhos próprios.
- Algumas situações disparam muitos de uma vez: uma batida (vários tons e ruídos), a raspada no guard rail, o motor granular (um grão a cada salto), a navegação rápida nos menus.
- Sem limite, as vozes se empilham: a thread de áudio pesa, o volume soma e o som pode estalar.

## A técnica

- **Teto de polifonia**, como nos motores de som de jogos: um número máximo de vozes curtas tocando juntas.
- **Pool cheio, som novo descartado.** Nada é interrompido para dar lugar: o som que chegou por último simplesmente não toca.
- **Cada voz se libera sozinha** quando termina.
- Os sons contínuos (osciladores do motor, pneus, vento, música) ficam fora do pool: são criados uma vez e só mudam de ganho.

## Como está no jogo

**`VoicePool`** (`src/audio/core.ts`):

- `voices: Set<AudioScheduledSourceNode>` e `limit`, fixado no construtor.
- `full`: `voices.size >= limit`.
- `track(source, nodes, end)`: registra a fonte, agenda `source.stop(end)` e, em `onended`, tira do conjunto e desconecta a fonte e os nós da cadeia.
- `stopAll()`: para todas as fontes e esvazia o conjunto.

**Os pools:**

| Pool | Limite | Criado em | Quem usa |
| --- | ---: | --- | --- |
| `kit.pool` | 56 | `build()` em `src/audio.ts` | `playTone`, `playNoise`, `playFm` e `playBrass` (todos os sons sintetizados: efeitos, flutter e estalos do motor, interface, fanfarras) e os clipes gravados da interface em `src/audio/arcade.ts` |
| motor | 14 | `createEngineSound` em `src/audio/engine.ts` | os grãos do motor granular; o motor do jogador e o do rival têm um pool cada |
| efeitos | 24 | `createSfx` em `src/audio/sfx.ts` | as amostras gravadas (`playSample`) e as passagens com Doppler |

**O que acontece com o pool cheio:**

- `playTone`, `playNoise` e `playFm`: `if (kit.pool.full) return;`.
- `playBrass` usa dois osciladores e pede duas vagas: `voices.size + 2 > limit` desiste.
- `playSample` (efeitos) devolve `false`. Quem chamou costuma ter um sintetizado de reserva (`playSample(...) || playNoise(kit, ...)`), que tenta o `kit.pool`.
- Passagem com Doppler: não toca.
- Grão do motor: é pulado; os osciladores do motor continuam soando.
- Interface (`layer`, aceleradas curtas): não toca. A ficha do título cai na versão sintetizada (`synthCoin`), que também respeita o pool.

**`stopAll()`** é chamado no `dispose()` do motor, dos efeitos e do áudio inteiro (`createRaceAudio`). `dropRivalVoice` descarta o motor do rival e, com ele, o pool de grãos dele. Pausa e fim de corrida não chamam `stopAll()`: `silenceDriving()` leva os ganhos a zero em cerca de 0,04 s, e as vozes curtas já agendadas terminam sozinhas.

## Números

- `audio().voices` conta só o `kit.pool` (limite 56).
- Medições em `docs/verification.md`:
  - R168, menus: mover o cursor sobe `audio().voices` de 7 para 10 (o tique, a camada do cursor e a acelerada);
  - R177, título: a ficha leva `audio().voices` de 0 para 3.
- Nenhuma medição registra o pool cheio numa corrida. O ganho isolado não foi medido.

## Como verificar

- `window.__rossoCoast.audio()` devolve `voices`, além do estado do contexto, dos níveis dos barramentos e das amostras decodificadas.
- Não há teste unitário do `VoicePool`. `tests/speed-effects.test.ts` cobre os sons sintetizados (Doppler, grave, whine e o guard rail) no Node.
- Os testes no navegador rodavam sem som (`--mute-audio`) até o R350; desde então tocam no PC, mas o timbre e o empilhamento ainda não são medidos pelo teste: precisam ser ouvidos.

## Limites

- **Sem roubo de voz:** num pico, o som novo é o que se perde, mesmo que seja mais importante que um antigo.
- **Contagem por fonte, não por custo:** uma voz de um oscilador e uma de três nós valem o mesmo. Só `playBrass` reserva duas vagas.
- **Pools separados não se enxergam:** o motor (14) e as amostras de efeitos (24) não entram em `audio().voices`.
- **O limite vale por pool,** não por tipo de som: uma rajada de tons de interface pode ocupar as vagas que um efeito sintetizado usaria no mesmo instante.
