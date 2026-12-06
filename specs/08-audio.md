# Spec 08 · Áudio: motor, efeitos, menus e rádio

Pedidos do usuário com o texto original, a data, o status e como foram atendidos. Índice e processo em [README.md](README.md).

## R008 · 2026-12-02 18:31 · ✅ Feito

> as radios devem ser todas musicas estilo eurobeats

**Como ficou:** A rádio adiada saiu no R165: rádio eurobeat procedural com quatro músicas originais no barramento de música (substitui a Coast FM).

## R020 · 2026-12-02 19:36 · ✅ Feito

> quero os sons de efeitos e barulhos de menus, vitórias e derrotas mais ao estilo outrun e jogos initial D

**Como ficou:** Sons de menu, vitória e derrota estilo arcade. `src/audio/arcade.ts`.

## R114 · 2026-12-03 02:03 · ✅ Feito

> ao apertar start na tela inicial deve fazer barulho de moeda inserida

**Como ficou:** Som de moeda ao apertar start.

## R128 · 2026-12-03 03:01 · ✅ Feito

> Deixe barulhos e efeitos sonoros de bater e até ao arrastar nos guardrails

**Critérios de aceite:**
- [x] Batida no guardrail: som de impacto metálico pela força do impacto (leve, médio, forte), diferente da batida no tráfego.
- [x] Raspar no guardrail: loop de metal arrastando enquanto houver contato, com volume e tom pela velocidade, e um chiado agudo de faísca por cima.
- [x] Entrada e saída do contato suaves, sem estalos; silencia na pausa.

**Como ficou:** Batida no guardrail com seis parciais inarmônicos de viga de aço, estalo e baque, pela força do impacto e no lado do trilho (`railHit` em `src/audio/sfx.ts`), sobre um crash mais baixo. Raspada: loop de metal, chiado de faíscas e uma pancada por poste (5 m), tudo pelo lado do trilho; entrada e saída com rampa; silencia na pausa.

## R132 · 2026-12-03 03:06 · ✅ Feito

> Implemente melhorias de efeitos sonoros para deixar o jogo ainda melhor de acordo com a tabela abaixo 
>
> Efeito Finalidade
> Wind Rush Som do vento proporcional à velocidade.
> Doppler Effect Alteração sonora ao ultrapassar veículos.
> Turbo Whistle Assobio progressivo da turbina.
> Turbo Flutter Descarga de pressão ao soltar o acelerador.
> Transmission Whine Som agudo da transmissão em alta rotação.
> Tunnel Reverb Reverberação dinâmica dentro de túneis.
> Bass Rumble Vibração sonora grave em velocidades extremas.
> Nitro Whoosh Explosão sonora de ar durante o boost

**Critérios de aceite:**
- [x] Wind Rush: vento proporcional à velocidade (já existe; manter e reforçar em alta).
- [x] Doppler Effect: ao ultrapassar ou cruzar com carros do tráfego, o som de passagem muda de tom (agudo chegando, grave indo embora) e de lado.
- [x] Turbo Whistle: assobio progressivo da turbina nos carros turbo (já existe; manter progressivo com o boost).
- [x] Turbo Flutter: ao soltar o acelerador com pressão alta, a descarga em "flutter" (chiado com batidas rápidas), não só um sopro.
- [x] Transmission Whine: chiado agudo do câmbio em alta rotação, subindo com a velocidade de cada marcha.
- [x] Tunnel Reverb: reverberação dinâmica dentro de túneis (o jogo precisa ter túneis: adicionar túneis às pistas).
- [x] Bass Rumble: vibração grave em velocidades extremas (a partir de ~280 km/h).
- [x] Nitro Whoosh: explosão de ar quando um boost é ativado (no jogo: o empurrão da troca perfeita).

**Como ficou:** Wind rush com rajadas; Doppler nas passagens pelo tráfego; assobio do turbo com oitava e ar da turbina; flutter de 5–10 pulsos ao soltar; whine do câmbio e do diferencial; reverb de túnel por convolução (túneis novos nas três pistas); grave acima de ~265 km/h; whoosh no empurrão da troca perfeita. Tudo sintetizado, sem arquivos novos.

## R165 · 2026-12-03 20:00 · ✅ Feito

> Crie algumas músicas estilo eurobeats de maneira artificial para tocar durante as corridas

**Critérios de aceite:**
- [x] Algumas músicas originais no estilo eurobeat (cerca de 150–160 BPM, bumbo em todos os tempos, baixo em oitavas, chimbal no contratempo, acordes e melodia de sintetizador em serra, arpejos), geradas por síntese no próprio jogo, sem samples nem músicas de terceiros.
- [x] Tocam durante as corridas, uma por corrida (ou em sequência), no barramento de música com o volume de música das opções; respeitam o liga/desliga de música.

**Como ficou:** Rádio eurobeat procedural (`src/audio/eurobeat.ts` compõe e sintetiza, `src/audio/music.ts` toca), com quatro músicas originais: NEON APEX, COUNTER STEER, COASTLINE RUSH e MIDNIGHT REDLINE, de 154 a 160 BPM. A síntese é própria (serras polyBLEP, filtro SVF, ADSR, ruído), sem samples. Cada música tem bumbo nos quatro tempos, palmas no 2 e no 4, chimbal aberto no contratempo, baixo em oitavas, supersaw, arpejo, riff e melodia com eco, sidechain e master normalizado. A estrutura é intro, riff, verso, pré-refrão, refrão de 16 compassos e riff. A geração roda num worker (`dist/eurobeat-worker.js`), com fallback em fatias. A música toca, repete do riff e passa para a próxima; cada corrida começa na seguinte, e a pausa retoma. NOW PLAYING no HUD. Vem ligada (opção MÚSICA). 5 testes em `tests/eurobeat.test.ts`.

## R168 · 2026-12-03 23:00 · ✅ Feito

> Nós main menus quero leve sons de aceleração rápida e curto ao selecionar algo

**Critérios de aceite:**
- [x] Nos menus principais, selecionar algo toca um som leve, rápido e curto de aceleração de motor (uma acelerada), sem ficar cansativo ao navegar depressa.

**Como ficou:** Nos menus principais, mover a seleção toca uma acelerada curta e leve de motor (0,4 s, volume baixo, intervalo mínimo de 0,14 s, para não cansar ao navegar depressa), e confirmar toca uma acelerada um pouco mais cheia (0,68 s). São cinco cortes das gravações CC0 de motor do jogo (V8 da AMG, Lamborghini, Ferrari 360, superesportivo), feitos por `scripts/make-menu-revs.mjs` (`dist/assets/audio/ui/ui-rev-a…e.mp3`, normalizados, com fade, mono). Toca um de cada vez, nunca o mesmo duas vezes seguidas, com ±4% de pitch. Cues `rev`/`rev-move` em `src/audio/arcade.ts`, ligados no host do menu em `src/main.ts`. A pausa não usa esses sons, e a acelerada do carro escolhido corta a do menu. Conferido no navegador: o cursor cria a voz extra e os cinco arquivos carregam sem falha. Créditos em CREDITS.txt, docs/audio-assets.md e docs/credits.md.

## R169 · 2026-12-03 23:00 · ✅ Feito

> Deixe faixas de músicas já pré geradas. Não gere na hora

**Critérios de aceite:**
- [x] As músicas eurobeat vêm prontas como arquivos de áudio no jogo (geradas antes, por um script do projeto); o jogo só carrega e toca, sem sintetizar música durante a execução.
- [x] A sequência, a repetição a partir do riff, o NOW PLAYING e o liga/desliga continuam funcionando.

**Como ficou:** As quatro músicas eurobeat são renderizadas uma vez por `npm run music` (`scripts/render-music.mjs`, a partir do compositor `src/audio/eurobeat.ts`) em `dist/assets/audio/music/<id>.mp3` (192 kbps, cerca de 1,75 MB cada), com o manifesto `eurobeat.json` (duração, amostras e ponto de loop). `src/audio/music.ts` só baixa, decodifica e toca. Saíram o worker e a síntese em tempo de execução, e o build apaga `dist/eurobeat-worker.js`. O cabeçalho gapless do MP3 garante comprimento exato e o loop no compasso (medido no Chrome). Sequência, repetição a partir do riff, NOW PLAYING, pausa e liga/desliga continuam iguais. Teste novo: o manifesto bate com o compositor e os arquivos existem. No navegador, a corrida toca NEON APEX dos arquivos, com 4 faixas.

## R177 · 2026-12-04 00:30 · ✅ Feito

> Na tela inicial, quando a pessoa apertar Start, Enter, seja lá qual for o botão, ele deve fazer um barulhinho de ficha caindo tipo Arcade

**Critérios de aceite:**
- [x] Na tela de título, qualquer botão (Enter, Start, A, qualquer tecla ou botão do controle) insere a ficha e toca um som de ficha caindo de fliperama, curto e claro, já no primeiro toque (mesmo quando o áudio ainda não tinha começado).

**Como ficou:** Na tela inicial, qualquer tecla ou botão do controle (Enter, Start, A, uma letra, um gatilho) aciona a ficha: a ação de borda nova `anyButton` em `src/input.ts`, ligada no título em `src/main.ts`. O som é uma gravação real CC0 de moeda entrando numa máquina e caindo, Krokulator, Freesound #696745 (`ui/coin-drop.mp3`, cortada em 1,55 s e normalizada), seguida de dois bipes de crédito. Toca já no primeiro toque: o arquivo é pré-carregado no boot e decodificado com uma espera de até 0,7 s, com a síntese antiga como reserva. O primeiro toque insere a ficha (CREDIT 03) e o seguinte, com o mesmo som, começa. Os créditos estão em CREDITS.txt, docs/audio-assets.md e docs/credits.md. No navegador, a tecla `k` toca a ficha (vozes 0 → 3).

## R226 · 2026-12-03 23:00 · ✅ Feito

> Como em Yu-Gi-Oh! GX Tag Force, dependendo da expressão deve tocar um efeito sonoro tipo anime, só para algumas expressões.

**Critérios de aceite:**
- [x] Algumas expressões do rival tocam um efeito sonoro curto estilo anime: susto, choque, raiva, deboche/brilho, nervoso/gota de suor, risada, derrota, vitória.
- [x] Só algumas expressões, com intervalo para não virar barulho, no volume dos efeitos.
- [x] Sons originais (gerados) ou de licença livre.

**Como ficou:** Efeitos sonoros de anime em algumas expressões (`EXPRESSION_STING`): surpresa, choque, raiva, gota de suor, pânico, brilho de convencido, risada e desânimo. Cada um é sintetizado no Web Audio (`ArcadeSounds.anime`, `RaceAudio.playAnime`), sem gravações. Junto, aparece uma marca de mangá desenhada no canto do retrato (veia, gota, gotas tremendo, "!!" com linhas, brilho, notas e linhas de tristeza). Só nessas expressões, nunca numa troca parada, com pelo menos 1,4 s entre um efeito e outro e 3,5 s antes de repetir o mesmo; o resultado sempre toca. Testes em `tests/mood-contact.test.ts`.

## R265 · 2026-12-04 13:00 · ✅ Feito

> Hoje o volume da música quase some: deixe no menu de pause um menu de sons, que abre um submenu com som ativado ou não, volume da música, volume dos carros e volume dos efeitos (textos e outras coisas que aparecem na tela).

**Critérios de aceite:**
- [x] O menu de pausa ganha um item SONS que abre um submenu com: SOM (ligado/desligado), MÚSICA, CARROS e EFEITOS (sons dos textos, gritos, celular e outras coisas da tela), cada volume ajustável.
- [x] Os ajustes valem na hora, ficam salvos (chaves rosso-*) e também valem nas OPÇÕES do menu principal.
- [x] A música não some mais por baixo dos carros.
- [x] Testado (testes puros e navegador em segundo plano e sem som); README e specs atualizados.

**Como ficou:** Na pausa, a placa SONS abre um submenu com SOM (ligado/desligado), MÚSICA, CARROS (motor e pneus) e EFEITOS (chamadas, GO!, fanfarras, vozes, bipes, mensagens). Cada volume tem uma barra de dez passos, e subir a música religa a rádio. A aba da pausa virou SONS. As OPÇÕES do menu principal ganharam as mesmas três barras. Os canais vêm de `SOUND_GROUPS`, `groupLevel` e `groupVolumes` em `src/audio/mixer.ts`, e as fanfarras foram para o canal de efeitos (`mixer.jingles`). Tudo fica salvo em `rosso-volumes` (v2). Testado em `tests/sound-menu.test.ts` e no navegador headless e sem som (página SONS e o save ao subir a música).

## R266 · 2026-12-04 13:00 · ✅ Feito

> Deixe a música levemente mais alta que os sons de carros para ouvir mais dela.

**Critérios de aceite:**
- [x] Por padrão, a música fica levemente acima do som dos carros (motor, pneus, vento), audível durante a corrida.
- [x] Quem já ajustou os volumes mantém o que escolheu.
- [x] Testado; README e specs atualizados.

**Como ficou:** Por padrão a música fica um pouco acima dos carros. Medido numa corrida em alta:
- **Antes:** motor 0,095, pneus 0,056 e música 0,042 de RMS, com a música cerca de 8 dB abaixo.
- **Agora:** motor 0,067, pneus 0,040 e música 0,087, com a música cerca de 1 dB acima do motor e dos pneus somados e o total igual.
Os padrões são música 0,9 e carros 0,8, com novos ajustes de canal. Saves antigos mantêm a proporção da escolha (`migrateVolumes`). Testado em `tests/sound-menu.test.ts`.

## R288 · 2026-12-04 21:52 · ✅ Feito

> Vamos melhorar a ferramenta que gera músicas de eurobeats, para gerar muitas mais ao estilo initial D, em questão de BPMs e estilo. Refine mais a ferramenta geradora e ao final vamos substituir as músicas do jogo por novas quando eu mandar

**Critérios de aceite:**
- [x] development/music gera quantas músicas novas se pedir a partir de seeds (lote com --generate=N), cada uma com nome original, katakana, BPM, tom e estilo próprios, reproduzível pela seed
- [x] BPMs e estilo do eurobeat de Initial D (Super Eurobeat): faixas de BPM por estilo (anos 90, anos 2000, hyper, maior/uplift) dentro de cerca de 145–170, com a maioria entre 150 e 165
- [x] forma de música completa de eurobeat: intro com o riff, A-melo, B-melo subindo, refrão, riff instrumental, segunda volta, ponte/break e refrão final com modulação de tom, loop sem emenda
- [x] progressões típicas do gênero (VI–VII–i, i–VI–VII, royal road IV–V–iii–vi, iv–v–i…), baixo de oitavas com variações, riff de semicolcheias sincopado, melodia de voz sintetizada (formantes) no lugar do vocal, metais, orchestra hit, piano, cordas, sinos, arpejos
- [x] bateria do gênero com viradas de caixa e tom, crash e orchestra hit no refrão, pandeiro, reverse cymbal; mix com reverb, eco, sidechain e master com compressor e limitador
- [x] nada de melodias, letras, títulos ou samples de músicas existentes: títulos conferidos contra uma lista de títulos conhecidos de Initial D/Super Eurobeat
- [x] catálogo do lote (catalog.md/json) com título, BPM, tom, estilo, duração e loop, e prévias em WAV/MP3 fora do jogo
- [x] as quatro músicas atuais do jogo continuam idênticas (byte a byte) até o usuário mandar substituir; a troca fica pronta para ser feita escolhendo seeds do lote
- [x] testes do gerador novo, README/development README, skill rosso-music e specs atualizados

**Como ficou:** O gerador de eurobeat foi refinado e as músicas do jogo continuam as mesmas: a troca fica para quando o usuário mandar (será um pedido novo).

- **Arquivos novos em `development/music`:** `styles.ts`, `titles.ts`, `compose.ts`, `synth.ts` e `playlist.ts` (vazio). Em `render-music.mjs` entram `--generate=N`, `--seed`, `--seeds`, `--style`, `--form=radio`, `--jobs`, `--dry` e `--list-styles`.
- **Estilos e BPM:**
  - `classic` 146–154, `millennium` 154–160 (peso 4), `hyper` 160–168 e `uplift` 152–160 (tom maior, royal road);
  - em 2.000 seeds, 83,6% ficam entre 150 e 165 BPM.
- **Forma:** 124 compassos, cerca de 3 minutos:
  - intro com o filtro do riff abrindo, riff, A-melo, B-melo com rulo e parada, refrão, segunda volta;
  - ponte com breakdown ou solo;
  - último refrão +1 ou +2 semitons, outro;
  - loop no riff.
- **Arranjo:**
  - bateria: bumbo em todo tempo, palmas no 2 e no 4, chimbal aberto, rulos de fusa, viradas de tom, pandeiro, crash, orchestra hit e prato invertido;
  - baixo em oitavas, empurrado, galopando ou no contratempo, com aproximação diatônica;
  - stabs, pads, cordas, piano, harpa Karplus-Strong afinada, sinos FM e arpejos;
  - riff 3-3-2 com som de metais, supersaw ou quadrado;
  - metais respondendo à voz.
- **Voz e títulos:**
  - voz por formantes nas vogais a, o, e, i, u, com portamento, vibrato e voz dobrada; notas fortes caem em notas do acorde, e o hook se repete;
  - títulos originais com katakana, conferidos contra cerca de 150 títulos conhecidos de Initial D e Super Eurobeat e contra nomes de carros e lugares.
- **Mix e master:**
  - sidechain, eco ping-pong e reverb Freeverb;
  - compressor, loudness BS.1770 até −11,3 LUFS (o nível das quatro atuais; o medidor bate com o `ebur128`) e limitador em −1 dBFS.
- **Lote `--seed=2026`** em `development/output/music/batch-2026/`:
  - 12 músicas, 151–167 BPM, 2:58–3:17, −11,3 a −11,45 LUFS, em 69 s com 6 processos;
  - catálogo md e json, WAV, MP3 e prévia de 30 s do refrão.
- **As quatro atuais saíram idênticas byte a byte:** WAV, MP3 e `eurobeat.json`.
- **A troca já foi testada numa pasta de prévia:**
  - copiar as linhas do `catalog.md` para `playlist.ts` e rodar `npm run music`;
  - o manifesto recebe `passes: 1`, que `src/audio/music.ts` agora respeita (padrão 2).
- **Testes:** `tests/eurobeat-generator.test.ts` (13) e `tests/music-radio.test.ts` (2). `npm test` 383/383, tsc ok, build ok.
- **Documentação:** README (seção de som e tabela de comandos), `development/README.md`, skill `rosso-music` (com as lições) e `docs/verification.md`.

## R289 · 2026-12-04 22:26 · ✅ Feito

> Crie uma documentação própria da ferramenta dentro da pasta dela, Substitua as músicas que tem hoje no jogo por novas, crie uma de cada estilo

**Critérios de aceite:**
- [x] development/music/README.md: documentação própria do gerador de eurobeat (o que é, uso rápido, todas as opções da linha de comando, estilos, forma, instrumentos, mix e master, catálogo, determinismo, como trocar as músicas do jogo, como criar um estilo, testes, arquivos), com link no development/README.md e no README
- [x] as quatro músicas antigas (NEON APEX, COUNTER STEER, COASTLINE RUSH, MIDNIGHT REDLINE) saem do jogo e entram quatro músicas novas geradas, uma de cada estilo (classic, millennium, hyper, uplift), com títulos, BPMs e tons diferentes entre si
- [x] development/music/playlist.ts lista as quatro novas (seed e título fixados); npm run music grava os WAV em source-assets/audio/music e os MP3 e o eurobeat.json em dist/assets/audio/music, com passes 1 (cada música inteira uma vez antes da próxima)
- [x] as antigas continuam reproduzíveis byte a byte por uma opção da ferramenta (--legacy), e os arquivos antigos saem do jogo
- [x] a rádio do jogo toca as novas: NOW PLAYING com o nome, loop no riff, sem erros de console no headless sem som; o volume fica no mesmo nível das antigas (cerca de -11,3 LUFS)
- [x] créditos (dist/assets/CREDITS.txt, docs/credits.md, créditos do jogo), README, skill rosso-music, testes (eurobeat.test.ts, eurobeat-generator.test.ts) e verificação atualizados

**Como ficou:** A rádio do jogo agora toca quatro músicas novas do gerador, uma de cada estilo, e a ferramenta tem documentação própria.

- **Documentação:** `development/music/README.md` cobre:
  - uso rápido;
  - as músicas do jogo;
  - todas as opções da linha de comando;
  - os arquivos de um lote;
  - estilos, forma, composição, síntese, mix e master;
  - títulos e seeds;
  - como trocar as músicas, como criar um estilo e como conferir uma música;
  - testes, arquivos e limites.
  O `development/README.md` e o README apontam para ela.
- **Músicas novas:**

  | Música | Estilo | BPM | Tom |
  | --- | --- | --- | --- |
  | MIDNIGHT DRAGON | classic | 151 | Eb menor, com solo |
  | BLAZING CORNER | millennium | 158 | D menor |
  | ROLLING VOLTAGE | hyper | 164 | E menor, com baixo galopando |
  | TWILIGHT CITY | uplift | 154 | A maior |

  Foram escolhidas em quatro lotes de 8, pela melodia do refrão (de 7 a 8 notas diferentes, de 19% a 38% de notas repetidas) e pela variedade. Ficam em `playlist.ts`, com WAV em `source-assets/audio/music/` e MP3 com o manifesto em `dist/assets/audio/music/` (`passes: 1`).
- **Músicas antigas:** saíram do jogo. `npm run music -- --legacy --out=<pasta>` as reproduz byte a byte, conferido com `cmp` antes de apagar.
- **Loudness:**
  - MP3 de −11,3 a −11,4 LUFS, igual às antigas;
  - o alvo do WAV passou a −11, porque o MP3 perde cerca de 0,3 LU;
  - o limitador agora vigia os picos entre amostras.
- **Rádio:**
  - a próxima música é carregada só nos últimos 45 s, para guardar cerca de 70 MB e não cerca de 150 MB;
  - o NOW PLAYING de uma música que começou embaixo do NOW LOADING aparece quando a tela sai.
- **Headless sem som:**
  - cenário novo `music --races=4`: as quatro tocam, cada uma com o NOW PLAYING, 0 erros;
  - `smoke`: 0 erros.
- **Créditos e documentação:**
  - créditos atualizados em `CREDITS.txt`, `docs/credits.md` e na tela de créditos do jogo;
  - README, skills `rosso-music` e `rosso-headless-test` e `docs/verification.md` atualizados.
- **Testes:** `npm test` 384/384, tsc ok, build ok.

## R290 · 2026-12-04 23:01 · ✅ Feito

> Vamos criar um outro gerador de músicas, será focado em músicas de jazz neo noir, mais calmas, vamos usar em outros menus no futuro, por enquanto quero outro gerador dentro da developement, deixe em uma subpasta separada do anterior , capture bem a vibe do neo noir

**Critérios de aceite:**
- [x] gerador novo em development/noir-jazz/, separado do gerador de eurobeat (development/music), com comando próprio (npm run noir) e documentação própria (development/noir-jazz/README.md)
- [x] músicas calmas de jazz neo noir, compostas e sintetizadas pelo projeto, sem samples e sem melodias, títulos ou letras de terceiros: andamentos lentos (cerca de 50 a 92 BPM), tons menores, acordes estendidos (m9, m11, menor com sétima maior, ø7, 7b9, maj7#11) com voicings encadeados, baixo acústico (walking ou longo), bateria de vassourinha e ride sem bumbo em todo tempo, swing nas músicas com swing
- [x] vários estilos (moods) de neo noir com instrumentos e andamentos diferentes, por exemplo sax tenor com Rhodes no doom jazz lento, trompete com surdina na balada de chuva, pad de sintetizador anos 80 no neo noir sintético e vibrafone no lounge da madrugada
- [x] atmosfera noir: reverb longo de sala, saturação de fita, chiado de vinil e chuva ou cidade ao fundo, sirene distante rara; tudo sintetizado
- [x] lote determinístico com catálogo (catalog.md/json), WAV, MP3 e prévia de 30 s, títulos noir originais com katakana e uma lista de bloqueio de títulos conhecidos de jazz e noir
- [x] loop sem emenda para menus (ponto de loop no manifesto), loudness mais baixo que o eurobeat (cerca de -16 LUFS)
- [x] nada entra no jogo por enquanto: o gerador só grava em development/output/noir-jazz
- [x] testes (tests/noir-jazz.test.ts), README do projeto, development/README.md, skill e verificação atualizados

**Como ficou:** Gerador novo de jazz neo noir em development/noir-jazz/, separado do eurobeat (development/music não mudou; só os filtros e o medidor de loudness são importados de lá). Comando: npm run noir (sem opções, a vitrine com uma música de cada clima; --generate, --seed, --seeds, --mood, --form=short, --jobs, --dry, --out, --list-moods). Nada entra no jogo: tudo sai em development/output/noir-jazz/.

Vibe:
- Quatro climas: smoke (doom jazz, 50–62 BPM), rain (balada com swing, 62–76), neon (sintético, 68–86) e velvet (lounge, 78–92).
- Sempre em tom menor, com acordes estendidos (m9, m11, m(maj9), m6/9, ø7, 7♭9, 7alt, maj7♯11) e voicings sem fundamental com condução de vozes.
- Forma AABA com solo de 16 compassos. O tema de suspiro é o mesmo em todo A, e as notas fortes e longas caem em notas do acorde.
- Swing por clima, walking bass, vassourinhas, ride, bateria eletrônica em meio tempo.
- Instrumentos sintetizados: tenor, trompete com surdina, vibrafone, sintetizador, Rhodes, piano, contrabaixo, arco, baixo sintético, pad e cordas.
- Cidade ao fundo: chuva, vinil, trânsito, sirene, trovão e carro.
- Master de fita: saturação, EQ leve, wow e flutter, sala longa, −16 LUFS.

Medidas, nas 12 músicas renderizadas (vitrine e lote 2900):
- loudness: −16,0 LUFS no WAV e −16,3 no MP3;
- pico: de −2,4 a −4,8 dBFS;
- emenda do loop: do tamanho dos passos normais da música;
- espectro escuro: de −4 a −11 dB em 4 kHz em relação a 1 kHz;
- melodia da vitrine: de 7 a 9 notas diferentes no tema e de 4% a 12% de notas repetidas.

Vitrine: LOBBY CONFESSION, EMPTY HARBOR, LAST LETTER e BROKEN SUBWAY. AFTER THE RAIN, um standard famoso, foi sorteado e entrou em KNOWN_TITLES.

Arquivos:
- development/noir-jazz/: moods.ts, harmony.ts, titles.ts, compose.ts, instruments.ts, synth.ts, render-noir.mjs e README.md;
- package.json (script noir);
- tests/noir-jazz.test.ts (12 testes);
- README, development/README.md e docs/verification.md;
- skill nova .claude/skills/rosso-noir-jazz, com a rosso-music apontando para ela.

Verificações:
- npm test 396/396, tsc ok, build ok;
- headless smoke sem som, 0 erros de console.

## R291 · 2026-12-04 23:54 · ✅ Feito

> Deixe os dois geradores de músicas em subpastas em development/áudio-studio e uma para eurobeat e uma para o noir jazz

**Critérios de aceite:**
- [x] os dois geradores de música ficam juntos numa pasta de estúdio de áudio dentro de development/, com uma subpasta para o eurobeat e outra para o jazz neo noir (development/audio-studio/eurobeat e development/audio-studio/noir-jazz)
- [x] as pastas antigas development/music e development/noir-jazz deixam de existir; nada fica duplicado
- [x] npm run music e npm run noir continuam funcionando com as mesmas opções; imports, testes, caminhos internos (raiz do projeto, saídas, manifesto) atualizados
- [x] nada muda no som: as músicas do jogo, as quatro antigas (--legacy) e a vitrine do noir saem idênticas byte a byte depois da mudança
- [x] README próprio da pasta de estúdio apontando para os dois geradores; README, development/README.md, READMEs dos geradores, skills e verificação atualizados
- [x] npm test, tsc e build passam

**Como ficou:** Os dois geradores de música foram para o estúdio de áudio, cada um numa subpasta:
- development/music → development/audio-studio/eurobeat;
- development/noir-jazz → development/audio-studio/noir-jazz;
- development/audio-studio/README.md, novo: índice dos dois, o que é compartilhado, os testes e a receita de um gerador novo.

As pastas antigas não existem mais. O nome ficou audio-studio, sem acento, porque acento costuma quebrar scripts, terminal, git e URLs; o README do estúdio explica como renomear para áudio-studio.

Código ajustado:
- a raiz do projeto nos dois render-*.mjs, que agora sobe três pastas;
- o texto generated do manifesto e do catálogo;
- os imports do noir (../eurobeat/);
- os scripts npm run music e npm run noir (mesmas opções);
- os imports dos 3 arquivos de teste;
- comentários em src/audio, créditos.
As saídas continuam em development/output/music e development/output/noir-jazz.

O som não mudou. Com cmp, 34 arquivos saíram iguais byte a byte aos de antes da mudança:
- os 10 MP3 de dist/assets/audio/music;
- os 4 WAV de source-assets/audio/music;
- as 4 músicas antigas do --legacy (WAV e MP3);
- a vitrine do noir (WAV, MP3 e prévia).
No eurobeat.json, só a linha generated mudou.

Documentação: README, development/README.md, os READMEs dos dois geradores, as skills rosso-music e rosso-noir-jazz (caminhos e lição), docs/verification.md.

Verificações: npm test 396/396, tsc ok, build ok, headless smoke sem som com 0 erros de console.

## R347 · 2026-12-06 17:59 · ✅ Feito

> Quero que você gere uma música eurobeat nova, num ritmo bem animado ao estilo a música da tela de seleção de marvel vs Capcom 2, essa música é a que vai tocar nos menus

**Critérios de aceite:**
- [x] Uma música eurobeat nova, original, composta e sintetizada pelo gerador do projeto (sem samples, sem melodia, letra ou título de terceiros): a tela de seleção de MvC2 é só o clima (jazzy, funk, animada, com piano, metais e um refrão de cantar junto), com teste que prova que é do gerador e não copia a referência
- [x] Um estilo novo no gerador (fora do sorteio dos lotes; as quatro músicas da rádio e as quatro antigas não mudam, conferido byte a byte)
- [x] A música toca nos menus (do título ao setup), em loop sem emenda, no canal MÚSICA (respeita SOM e o volume MÚSICA), e não toca na corrida, no resultado nem no CONTINUE?
- [x] Arquivo leve, pré-renderizado (MP3 com cabeçalho gapless), −11,3 LUFS como as outras; créditos e documentação atualizados
- [x] tsc, npm test, build e headless (a música tocando nos menus, parando na corrida e voltando nos menus)

**Como ficou:** **Feito.** Os menus, do título ao setup, agora tocam uma música eurobeat nova e original: **RISING DREAM AGAIN** (ライジング・ドリーム・アゲイン).

- **Origem:** saiu do gerador do projeto num estilo novo, `select`, com o clima animado de tela de seleção de jogo de luta. A tela de seleção de Marvel vs. Capcom 2 foi só a referência de clima: nenhuma melodia, letra, título ou som dela.
- **A música:**
  - 156 BPM, dó maior; o último refrão sobe para ré bemol;
  - riff de metais, baixo funk em semicolcheias, acordes com sétima e piano de jazz-funk marcando contratempos em todas as partes;
  - orchestra hits, sinos, pandeiro e um breakdown na ponte;
  - 3:11, com o loop no riff.
- **A escolha:** num lote planejado de 40 (`--generate=40 --style=select --seed=3472 --dry`) foi a #39. Tem o refrão mais variado entre as de baixo funk e riff de metais: 10 notas diferentes, 18% repetidas, extensão de 13 semitons.
- **Loudness:** −11,14 LUFS no WAV e −11,4 LUFS no MP3, o nível da rádio (−11,3). A renderização levou 58,6 s.
- **Arquivos:**
  - MP3 de 4,58 MB, 16 blocos de streaming (4,96 MB) e o manifesto `menu.json`;
  - master em `source-assets/audio/music/rising-dream-again.wav`.
- **No jogo** (`src/audio/menuMusic.ts`): um segundo rádio, só dos menus, faz o streaming dos blocos no barramento de música, onde valem SOM e MÚSICA.
  - Começa no primeiro toque do título.
  - Fora dos menus é desmontado: a corrida não guarda os blocos dele.
  - De volta aos menus, recomeça do começo.
- **As músicas da rádio não mudaram:** as quatro, renderizadas de novo em `--out`, saíram iguais byte a byte (4 WAV e 4 MP3). A NEON APEX do `--legacy` também.
- **Headless `menu-music`** (com som, 1280×720, 1024×768 e 1920×1080): sem problemas e 0 erros.
  - A música toca depois da primeira tecla, com a posição andando (0,34 → 3,39 s em 3,5 s).
  - O nível do barramento de música ficou entre 0,02 e 0,07.
  - É a mesma na tela seguinte: `starts` 1, 4 blocos e 19,8 MB decodificados.
  - Na corrida não há música dos menus: a rádio toca MIDNIGHT DRAGON.
  - De volta aos menus, recomeça: `starts` 2.
- **Arquivos do código:**
  - `development/audio-studio/eurobeat/styles.ts` (estilo `select`, baixo `funk`, `sevenths`, `comp`, `ALL_STYLE_IDS`);
  - `development/audio-studio/eurobeat/compose.ts`, `render-music.mjs` (`--menu`) e `playlist.ts` (`MENU_SONG`);
  - `src/audio/menuMusic.ts`, `src/audio.ts` e `src/main.ts`.
- **Testes:** `tests/r347-menu-music.test.ts` (6 testes): o estilo só forçado, a música (tom, sétimas, piano, baixo, todas as notas no tom), a rádio intacta, os arquivos, o ciclo do rádio dos menus e a ligação no jogo.
- **Créditos:** `dist/assets/CREDITS.txt`, `docs/credits.md` e os créditos do jogo.
- **Não verificado:** como a música soa aos ouvidos e se lembra o clima pedido. A escolha foi por métricas do refrão.

## R348 · 2026-12-06 17:59 · ✅ Feito

> Quando aparecer o lets race deve fazer um barulho bem arcade e parar a música

**Critérios de aceite:**
- [x] Quando o LET'S RACE aparece, a música do menu para na batida da porta (corte de fliperama, sem fade longo), e nada da música continua embaixo do NOW LOADING
- [x] Um barulho bem arcade no LET'S RACE, original e sintetizado no jogo, no canal EFEITOS, além do que já existia (R328)
- [x] A música do menu volta quando o jogador retorna aos menus
- [x] Teste de unidade e headless (música tocando antes, parada logo depois do LET'S RACE, vozes do som novo)

**Como ficou:** **Feito.** Quando o LET'S RACE aparece, a música dos menus para como numa máquina de fliperama, e a chamada ganha um som mais arcade.

- **O corte da música:** ela mergulha num passa-baixa (de 18 kHz para 120 Hz) e cai a zero em 0,2 s, até a pancada das portas (`MENU_CUT`). O rádio dela é solto 0,35 s depois.
- **O som novo da chamada:**
  - um zap de fliperama: onda quadrada e dente-de-serra desafinadas despencando de 1.760 para 70 Hz em 0,2 s, com chiado (`LETS_RACE_ZAP`);
  - o sting de antes;
  - no fim, uma fanfarra de chip de cinco notas subindo (`LETS_RACE_CHIPS`).
- **Headless `menu-music`** (nas três resoluções):
  - o corte vale logo depois do START (`cut` em 14 ms);
  - aos 790 ms o rádio dos menus já não existe;
  - `cuts` 1; na corrida, só a rádio dela;
  - de volta aos menus, a música recomeça.
- **Arquivos:** `src/audio/arcade.ts` (`lets-race`), `src/audio/menuMusic.ts` (`cut`) e `src/main.ts` (`cutMenuMusic` antes do `playUi('lets-race')` em `startRace`).
- **Testes:**
  - em `tests/r347-menu-music.test.ts`: o mergulho, a trava até sair dos menus, a soltura e a ligação;
  - `tests/r337-continue.test.ts` aceita a linha nova.
- **Não verificado:** como o zap soa aos ouvidos. O teste mede as vozes de áudio agendadas e o nível de saída.
