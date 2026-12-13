# Sons de motor

```sh
npm run engines
npm run engines -- --car=volkswagen-fusca
```

O primeiro comando gera todos os motores do catálogo de `src/game.ts`, incluindo táxis e viaturas. Os MP3 e o índice saem em `dist/assets/audio/engine/generated/`. O segundo comando gera um único MP3 em `development/output/engines/` para ouvir enquanto se ajusta o timbre. Ambos usam o FFmpeg no PATH.

Cada arquivo de seis segundos passa pela marcha lenta, pela aceleração até o limite de giro e pela desaceleração. O motor é sintetizado a partir dos pulsos de ignição e das ressonâncias do escape e da admissão. A família do motor dá os parâmetros iniciais e o ID do carro determina pequenas diferenças no timbre. `VOICINGS` em [synth.mjs](synth.mjs) permite ajustar um modelo específico.

O índice associa cada MP3 ao ID do veículo e registra a rotação, a carga e a posição do virabrequim 40 vezes por segundo. Em corrida, o jogo combina os trechos com e sem carga na proporção do acelerador e mantém os pulsos de ignição alinhados durante a transição. A rotação guia o tom, e a abertura do acelerador muda a força do escape e o brilho da admissão. O índice também define o trecho da acelerada na seleção. Se faltar um arquivo, o jogo usa as gravações e a síntese do perfil existente. Variantes criadas no Studio podem herdar o som do veículo doador.
