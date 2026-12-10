# Gerador de eurobeat

Ferramenta que compõe e sintetiza as músicas da rádio do jogo no estilo dos discos Super Eurobeat de Initial D. Cada música nasce de uma **seed**, que define estilo, BPM, tom, título, harmonia, melodias, arranjo e mixagem. A mesma seed gera sempre o mesmo áudio, byte a byte.

As músicas são **originais**:

- sem samples nem gravações: todo som sai de osciladores, filtros e ruído, calculados amostra a amostra;
- sem melodias, letras ou títulos de músicas existentes. A "voz" canta só vogais;
- os títulos são conferidos contra uma lista de títulos conhecidos.

Fica em `development/audio-studio/eurobeat/`, no estúdio de áudio, ao lado do gerador de jazz neo noir (`../noir-jazz/`); o índice dos dois é [`../README.md`](../README.md) (R291).

O jogo **não gera nada enquanto roda**. A ferramenta renderiza as músicas uma vez em MP3, e a rádio (`src/audio/music.ts`) só baixa e toca esses arquivos.

Histórico: R169 (as quatro primeiras músicas, em `eurobeat.ts`), R288 (o gerador em lote), R289 (a troca das músicas do jogo e esta documentação) e R347 (o estilo `select` e a música dos menus).

## Uso rápido

Precisa do Node e do **ffmpeg** no PATH. Rode da raiz do projeto:

```bash
npm run music -- --generate=12                # 12 músicas novas, para ouvir (não mexe no jogo)
npm run music -- --generate=12 --seed=2026    # o mesmo lote de novo, igual
npm run music                                 # renderiza de novo as músicas do jogo (playlist.ts)
npm run music -- --menu                       # renderiza de novo só a música dos menus (MENU_SONG, R347)
```

O lote sai em `development/output/music/batch-<seed>/` (pasta ignorada pelo git). Abra o `catalog.md` dessa pasta: ele lista as músicas com links para o MP3 inteiro e para uma prévia de 30 s do refrão.

## As músicas do jogo

A rádio toca 30 faixas originais, de 149 a 167 BPM. A ordem alterna os quatro estilos e intercala as quatro faixas de estreia com 26 composições novas.

| # | Música | カタカナ | Estilo | BPM | Tom | Riff e baixo | Seed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | MIDNIGHT DRAGON | ミッドナイト・ドラゴン | Anos 90 | 151 | Eb menor | metais, oitavas | 1710082760 |
| 2 | APEX AFTERGLOW | エイペックス・アフターグロー | Melódico | 155 | G menor | supersaw, sincopado | 3580652150 |
| 3 | REARVIEW THUNDER | リアビュー・サンダー | Hyper | 165 | F# menor | supersaw, sincopado | 2045212897 |
| 4 | SUNRISE OVER ASPHALT | サンライズ・オーバー・アスファルト | Tom maior | 160 | F maior | metais, contratempo | 4273143440 |
| 5 | RUBY AFTER HOURS | ルビー・アフター・アワーズ | Anos 90 | 149 | F menor | metais, sincopado | 847205844 |
| 6 | DIAMOND REDLINE | ダイヤモンド・レッドライン | Melódico | 154 | A menor | supersaw, oitavas | 620400317 |
| 7 | SHOOTING STAR PARADE | シューティング・スター・パレード | Tom maior | 155 | Bb maior | supersaw, sincopado | 2514193760 |
| 8 | FULL THROTTLE FEVER | フル・スロットル・フィーバー | Hyper | 166 | F menor | onda quadrada, oitavas | 715836480 |
| 9 | CHROME HEARTBEAT | クローム・ハートビート | Anos 90 | 150 | G# menor | onda quadrada, sincopado | 496643126 |
| 10 | BLAZING CORNER | ブレイジング・コーナー | Melódico | 158 | D menor | supersaw, oitavas | 1919018296 |
| 11 | BRAKE LIGHT RIOT | ブレーキ・ライト・ライオット | Hyper | 167 | E menor | supersaw, sincopado | 3024026596 |
| 12 | EVERY CURVE TOGETHER | エブリー・カーブ・トゥゲザー | Tom maior | 157 | A maior | metais, sincopado | 1658115279 |
| 13 | NEON PILOT | ネオン・パイロット | Melódico | 159 | G# menor | metais, galope | 904256380 |
| 14 | PARADISE IN MOTION | パラダイス・イン・モーション | Anos 90 | 153 | E menor | metais, oitavas | 1154043889 |
| 15 | HEARTS ON THE OVERPASS | ハーツ・オン・ジ・オーバーパス | Melódico | 157 | G menor | supersaw, sincopado | 2280425515 |
| 16 | ROLLING VOLTAGE | ローリング・ボルテージ | Hyper | 164 | E menor | supersaw, galope | 2326631550 |
| 17 | DANCE ABOVE THE CITY | ダンス・アバブ・ザ・シティ | Tom maior | 159 | C maior | supersaw, oitavas | 3247537023 |
| 18 | VELVET IGNITION | ベルベット・イグニッション | Anos 90 | 152 | F# menor | onda quadrada, oitavas | 1016733780 |
| 19 | STRIKE THE HORIZON | ストライク・ザ・ホライズン | Melódico | 156 | A menor | metais, sincopado | 2891033560 |
| 20 | BURNING THROUGH STATIC | バーニング・スルー・スタティック | Hyper | 162 | D menor | onda quadrada, oitavas | 2489361051 |
| 21 | TWILIGHT CITY | トワイライト・シティ | Tom maior | 154 | A maior | supersaw, oitavas | 2734244804 |
| 22 | NIGHTSHIFT COMET | ナイトシフト・コメット | Melódico | 154 | D menor | metais, galope | 4252627804 |
| 23 | RADIO ON FIRE | レディオ・オン・ファイヤー | Anos 90 | 150 | F menor | metais, contratempo | 2223374979 |
| 24 | HAIRPIN HERO | ヘアピン・ヒーロー | Hyper | 161 | A menor | supersaw, galope | 1127766807 |
| 25 | KEEP THE DAWN ALIVE | キープ・ザ・ドーン・アライブ | Tom maior | 153 | Ab maior | supersaw, sincopado | 924772016 |
| 26 | MIRROR AT MIDNIGHT | ミラー・アット・ミッドナイト | Melódico | 160 | F# menor | supersaw, oitavas | 658785944 |
| 27 | LIGHTSPEED PARADOX | ライトスピード・パラドックス | Hyper | 160 | F# menor | supersaw, galope | 1504722104 |
| 28 | VOLTAGE KISS | ボルテージ・キス | Melódico | 158 | Eb menor | supersaw, sincopado | 3595227041 |
| 29 | RAINBOW ON THE RADIO | レインボー・オン・ザ・レディオ | Tom maior | 156 | G maior | metais, contratempo | 4027673004 |
| 30 | TURBO AFTERIMAGE | ターボ・アフターイメージ | Melódico | 160 | G# menor | supersaw, oitavas | 2905608451 |

A seleção variou o tom, o BPM, o timbre do riff, a figura do baixo e o tipo de ponte. Os refrões das faixas novas têm de 8 a 11 notas diferentes. As melodias cantadas são sintetizadas em vogais.

Os masters das faixas novas foram renderizados em `development/output/music-30/`. As sementes em `playlist.ts` permitem renderizar de novo os WAVs. A pasta local de renderização guarda os masters do lote, e a distribuição do jogo leva o MP3 e os blocos de cada faixa.

**Onde ficam:**

- a lista: `playlist.ts` (`GAME_PLAYLIST`);
- os masters em WAV de 16 bits: `source-assets/audio/music/<id>.wav`;
- os MP3 a 192 kbit/s, com cabeçalho gapless, e o manifesto `eurobeat.json`: `dist/assets/audio/music/`;
- os blocos de streaming (R294): `dist/assets/audio/music/chunks/<id>-NN.mp3`, com `chunks` no manifesto.

**Na rádio:**

- cada música toca inteira uma vez (`passes: 1` no manifesto) e passa para a próxima no compasso;
- cada corrida começa na música seguinte;
- ao começar uma música aparece **NOW PLAYING** com o nome e o katakana. Se ela começou embaixo da tela NOW LOADING, o aviso vem quando a tela sai;
- a música chega em streaming (R294). A rádio decodifica só o bloco de 12 s que toca e os dois seguintes, e funde dois blocos com rampas lineares de 0,1 s no meio da sobreposição. Perto do fim, busca os primeiros blocos da próxima música (ou os do riff, para o loop). No jogo, isso ocupa de 14 a 21 MB, contra 61 a 72 MB da música inteira decodificada;
- uma música sem `chunks` no manifesto toca inteira, como antes: só ela fica decodificada, e a próxima é baixada nos últimos 45 s.

**Blocos de streaming.** `chunk-music.mjs` corta cada música do master WAV em blocos de 12 s, com 0,5 s de sobreposição de cada lado, na amostra exata (`atrim`). Cada bloco é codificado como a música inteira, então decodifica no comprimento exato. `npm run music` roda o corte depois de renderizar. Para refazer só os blocos:

```bash
node development/audio-studio/eurobeat/chunk-music.mjs            # todas as músicas do manifesto
node development/audio-studio/eurobeat/chunk-music.mjs --verify   # e confere cada bloco e a música remontada
```

O comando de corte procura o WAV em `source-assets/audio/music/`. Se o master da faixa ainda não estiver nessa pasta, `npm run music -- --only=<id>` recompõe a faixa e gera o WAV, o MP3 e os blocos.

Opções: `--only=id,id`, `--length=12`, `--overlap=0.5`, `--fade=0.1` e `--out=<pasta>`. O `--verify` decodifica com o ffmpeg e mostra:

- quantos blocos saíram com o comprimento errado (deve ser 0);
- o SNR da música remontada contra o master, comparado com o do MP3 inteiro, no todo e a ±0,1 s das fronteiras.

No R294, os blocos ficaram tão perto do master quanto o MP3 inteiro: 20,3–20,6 dB nos dois. O valor baixo é o corte de agudos do LAME a 192 kbps. Nas fronteiras, os blocos deram 20,1–21,4 dB, contra 19,9–21,0 dB do MP3 inteiro. O cenário headless `radio` confere a rádio de verdade, no motor de áudio do Chrome.

## A música dos menus (R347)

Do título ao setup, o jogo toca uma música só, fora da rádio: `MENU_SONG` em `playlist.ts`.

| Música | カタカナ | Estilo | BPM | Tom → último refrão | Duração | Riff · baixo · ponte · cores | Seed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RISING DREAM AGAIN | ライジング・ドリーム・アゲイン | select | 156 | C maior → Db maior | 3:11 | metais · funk · breakdown · orchestra hit, sinos, piano, pandeiro | 927876829 |

- **O pedido:** "um eurobeat bem animado, ao estilo da música da tela de seleção de Marvel vs. Capcom 2". A referência é só o clima (jazz-funk alegre de tela de seleção, metais, piano, um gancho para cantar junto). Nenhuma melodia, letra, título ou som dela foi usado: tudo saiu do gerador, a partir da seed.
- **A escolha:** num lote só planejado, `--generate=40 --style=select --seed=3472 --dry`, a #39 tinha o refrão mais variado entre as de baixo funk e riff de metais (10 notas diferentes, 18% de notas repetidas, extensão de 13 semitons) e o BPM mais alto do estilo. O primeiro lote renderizado, `--generate=8 --style=select --seed=3471`, serviu para ouvir o estilo.
- **Os arquivos:** `npm run music -- --menu` renderiza a música em `source-assets/audio/music/rising-dream-again.wav` (master), `dist/assets/audio/music/rising-dream-again.mp3`, os blocos de streaming em `chunks/` e o manifesto próprio `menu.json` (uma faixa, `passes: 1`, o loop no riff). Loudness: −11,14 LUFS no WAV e −11,4 LUFS no MP3, medido com o `ebur128` do ffmpeg. Não mexe em `eurobeat.json` nem nas músicas da rádio.
- **No jogo:** `src/audio/menuMusic.ts` cria um segundo rádio (`createEurobeatRadio` com `menu.json`) atrás de um passa-baixa e de um ganho, no barramento de música. Ele é montado quando os menus pedem música e desmontado fora deles, então a corrida não guarda os blocos decodificados dele. O LET'S RACE (R348) faz o filtro descer de 18 kHz para 120 Hz e o ganho ir a zero em 0,2 s (`MENU_CUT`), e solta o rádio 0,35 s depois.

As quatro anteriores (NEON APEX, COUNTER STEER, COASTLINE RUSH e MIDNIGHT REDLINE, de 154 a 160 BPM, 48 compassos) continuam em `eurobeat.ts`. `npm run music -- --legacy --out=<pasta>` as renderiza idênticas, byte a byte, às que o jogo tinha.

## Linha de comando

`npm run music -- <opções>`, que é o mesmo que `node --import tsx development/audio-studio/eurobeat/render-music.mjs <opções>`.

**Músicas do jogo:**

| Opção | O que faz |
| --- | --- |
| (nenhuma) | Renderiza as músicas de `playlist.ts` no jogo: WAV em `source-assets/audio/music/`, MP3 e `eurobeat.json` em `dist/assets/audio/music/`. Com a playlist vazia, renderiza as quatro antigas de `eurobeat.ts` |
| `--only=id,id` | Só estas músicas; o manifesto mantém as outras entradas |
| `--out=<pasta>` | Prévia: WAV, MP3 e manifesto vão para a pasta, e o jogo não é tocado |
| `--legacy` | As quatro músicas antigas. Com a playlist preenchida, só aceita `--out` (para devolvê-las ao jogo, esvazie a playlist) |
| `--menu` | Só a música dos menus (`MENU_SONG`, R347): WAV, MP3, blocos e `menu.json`. Aceita `--out` para uma prévia |
| `--jobs=N` | Quantas músicas renderizam ao mesmo tempo (padrão: metade dos núcleos, no máximo 6) |

**Lotes:**

| Opção | O que faz |
| --- | --- |
| `--generate=N` | N músicas novas a partir da seed do lote |
| `--seed=S` | Seed do lote. Sem ela, sai do relógio e fica impressa e no catálogo, para refazer o lote |
| `--seeds=a,b,c` | Exatamente estas músicas (as seeds de cada uma estão no catálogo) |
| `--style=<id>` | Força um estilo em todas: `classic`, `millennium`, `hyper`, `uplift` ou `select` (este só forçado, R347) |
| `--form=radio` | Corte de cerca de 2 minutos (padrão `full`, cerca de 3 minutos) |
| `--out=<pasta>` | Pasta do lote (padrão `development/output/music/batch-<seed>/`, ou `seeds-<primeira>/`) |
| `--jobs=N` | Processos em paralelo |
| `--dry` | Só planeja: catálogo com títulos, estilos, BPMs e tons, sem áudio (segundos para dezenas de músicas) |
| `--list-styles` | Lista os estilos com a faixa de BPM |

**Tempos:** uma música de 3 minutos leva de 15 a 40 s, e um lote de 12 leva cerca de 70 s com 6 processos. Cada processo usa algumas centenas de MB de memória.

## O que sai de um lote

Para cada música, com `NN` = posição no lote:

- `NN-<id>.wav`: master de 16 bits, 44,1 kHz;
- `NN-<id>.mp3`: 192 kbit/s, gapless;
- `NN-<id>.chorus.mp3`: 30 s a partir de um compasso antes do primeiro refrão, com fade.

Além disso, o lote grava:

- **`catalog.md`:** tabela com título, katakana, estilo, BPM, tom → tom do último refrão, duração, ponto de loop, sons, seed e links. No fim vêm as linhas prontas para colar em `playlist.ts`;
- **`catalog.json`:** os mesmos dados, mais o loudness medido, o pico, o número de eventos e o tempo de renderização. Também guarda o comando exato que gerou o lote.

## Estilos (`styles.ts`)

| Estilo | BPM | Peso no lote | Tom | Caráter |
| --- | --- | --- | --- | --- |
| `classic` | 146–154 | 2 | menor | anos 90: riff de metais e pulso ou quadrado, harpa, orchestra hit, piano house |
| `millennium` | 154–160 | 4 | menor | a era de Initial D: supersaw, arpejos densos, VI–VII–i |
| `hyper` | 160–168 | 2 | menor | baixo galopando, melodias em semicolcheias, mais solos |
| `uplift` | 152–160 | 2 | maior | J-Euro luminoso: royal road IV–V–iii–vi no refrão |
| `select` | 150–156 | 0 (só com `--style=select`) | maior | R347, a música dos menus: tela de seleção de jogo de luta como eurobeat. Acordes com sétima, baixo funk em semicolcheias, piano de jazz-funk marcando contratempos em todas as partes, metais no riff, orchestra hit, sinos e pandeiro frequentes |

O peso decide quantas músicas de cada estilo saem num lote sem `--style`: em média 40% `millennium` e 20% de cada um dos outros. O `select` tem peso 0 e nunca sai num lote sem `--style` (`STYLE_IDS` só lista os estilos de peso positivo; `ALL_STYLE_IDS`, todos). Em 2.000 seeds, cerca de 84% das músicas ficaram entre 150 e 165 BPM, com pico em 154–160.

Cada estilo define:

- a faixa de BPM;
- o tom: menor, ou o maior relativo (casa no III);
- as progressões de cada parte (riff, A-melo, B-melo, refrão, ponte), sorteadas por música;
- os sons possíveis do riff (`brass`, `saw`, `square`);
- os padrões de baixo (`octave`, `push`, `gallop`, `offbeat` e, desde o R347, `funk`: sete notas por compasso com oitavas e a quinta, fora do tempo também) e de arpejo (`up`, `updown`, `broken`, `octaves`);
- opcionais desde o R347: `sevenths` (os acordes ganham a sétima, do próprio tom) e `comp` (o piano marca contratempos também no riff, no B-melo, no refrão, na ponte com solo e no outro). Os dois só existem no `select` e não sorteiam nada, então as outras músicas não mudam: as quatro da rádio saíram iguais byte a byte depois da mudança;
- a densidade das melodias, de 0 a 1 (quantas semicolcheias) e a sincopa (notas fora do tempo);
- a chance de cada cor opcional: orchestra hit, harpa, sinos, piano, pandeiro e solo no lugar do breakdown;
- a modulação do último refrão: +1 ou +2 semitons.

**Acordes** são graus do menor natural do tom: 0 = i, 2 = III, 3 = iv, 4 = v, 5 = VI, 6 = VII e 7 = V maior (menor harmônico, com a sensível). Uma música em tom maior é escrita no menor relativo com a casa no III; assim a royal road IV–V–iii–vi é `[5, 6, 4, 0]`.

## Forma (`compose.ts`)

A forma `full` tem 124 compassos:

| Seção | Compassos | O que acontece |
| --- | --- | --- |
| intro | 4 | O riff entra com o filtro fechado e abre compasso a compasso. O bumbo entra no 3º compasso, com riser e rulo de caixa no fim |
| riff | 8 | O hook instrumental, com crash e orchestra hit. **O loop volta aqui** |
| A-melo | 16 | Verso: a voz entra, com pad, chimbal em colcheias e, se a música tiver, piano house |
| B-melo | 8 | Pré-refrão subindo: cordas, stabs na segunda metade e caixa em semínimas, colcheias, semicolcheias e fusas. A bateria para nos dois últimos tempos e a voz segura uma nota longa |
| refrão | 16 | Tudo junto: crash, arpejo, cordas uma oitava acima, metais respondendo nas respirações da voz e, se a música tiver, pandeiro |
| riff | 8 | Segunda volta do riff, agora com arpejo e, se a música tiver, pandeiro e sinos |
| A-melo | 8 | Verso mais curto |
| B-melo | 8 | |
| refrão | 16 | |
| ponte | 8 | Breakdown (quatro compassos sem bumbo, com pad, o riff abafado e, se a música tiver, piano e harpa; depois a bateria volta) ou solo de sintetizador "guitarra" |
| refrão | 16 | Um ou dois semitons acima, com uma segunda voz de sintetizador uma oitava abaixo |
| outro | 8 | O riff no tom novo, com virada e prato invertido no fim |

A forma `radio` (88 compassos) é intro, riff, A-melo, B-melo, refrão, riff, ponte, refrão modulado e um outro de 4 compassos.

O fim da música vai para o compasso 4, o do riff, no tom original. A virada e o prato invertido do último compasso fazem a volta soar como uma seção nova. As caudas que passam do fim (reverb, eco, notas longas) são somadas no começo do loop, então a emenda não tem corte.

## Composição

- **Harmonia:** um acorde por compasso. O refrão tem 8 acordes: a primeira metade pode virar para o V maior e a segunda sempre resolve na casa.
- **Melodia da voz:**
  - ritmos montados com células de um tempo (`x...`, `x.x.`, `x.xx`, `..x.` …), pesados pela densidade e pela sincopa do estilo;
  - frases de dois compassos que terminam em respiração, em nota longa ou em "push" (a última nota antecipa o próximo compasso, como nos refrões de eurobeat);
  - contornos em arco, descida, subida e cadência dentro de uma tessitura;
  - **notas em tempo forte, longas ou de fim de frase caem em nota do acorde.**
- **Formas das frases:**
  - **verso:** frases A, B, A' (A com deslocamento) e C, que fecha;
  - **B-melo:** três frases que sobem e uma nota longa no topo do acorde de dominante;
  - **refrão:** hook, hook deslocado, hook, meia cadência, depois hook, hook deslocado, hook mais alto e cadência final. O hook se repete, e é ele que fica na cabeça.
- **Registro:** a casa da voz fica entre D4 e G4, e a nota mais alta do último refrão chega no máximo a B5. Nos tons em que passaria disso, a voz desce uma oitava e fica num registro grave, masculino. Nenhuma frase tem salto acima de uma oitava.
- **Riff:** dois compassos de semicolcheias em grupos 3-3-2 e parentes. Cada grupo abre com uma nota acentuada do motivo; o resto repete a nota, salta para a fundamental grave (as oitavas típicas do eurobeat) ou segura. O segundo compasso responde ao primeiro e volta para a fundamental ou a quinta. O som pode ser:
  - `brass`: pulso e serra, dobrado por metais uma oitava abaixo;
  - `saw`: supersaw, dobrado pelo lead;
  - `square`: quadrado oco com sub.
- **Baixo:**
  - padrões:
    - `octave`: oitavas em colcheias;
    - `push`: a próxima fundamental entra uma colcheia antes;
    - `gallop`: grave, agudo, agudo, em cada tempo;
    - `offbeat`: fundamental no tempo e oitava no contratempo;
  - a cada quatro compassos há uma virada: a quinta e um passo pela escala até o próximo acorde, nunca cromático;
  - no último compasso do B-melo, colcheias em oitavas.
- **Bateria:**
  - **bumbo** em todo tempo, menos:
    - nos dois primeiros compassos da intro;
    - no último tempo da intro;
    - nos dois últimos tempos de cada B-melo;
    - nos quatro compassos do breakdown;
  - **palmas** no 2 e no 4, com uma caixa por baixo no refrão, no riff e no outro;
  - **chimbal aberto** no contratempo e **chimbal fechado** em semicolcheias (colcheias no verso);
  - **pandeiro** no refrão e na segunda volta do riff;
  - **viradas** de caixa ou de tom no fim de cada bloco de 8 compassos;
  - **crash** no começo das seções e no meio do refrão; **prato invertido** antes de cada refrão; **risers** na intro, no B-melo e na ponte.
- **Cores**, sorteadas pelo estilo:
  - harpa em glissando (intro, breakdown e entrada do refrão);
  - sinos nas notas longas da voz, no verso e na segunda volta do riff;
  - piano house no verso e no breakdown;
  - orchestra hit no começo do riff, do refrão e do outro.

## Síntese (`synth.ts`)

| Parte | Como é feita |
| --- | --- |
| `kick` | Seno com queda rápida de afinação, clique de ruído e saturação |
| `clap`, `snare` | Rajadas de ruído filtrado; a caixa tem dois tons de corpo e, nos rulos, decaimento curto |
| `hat`, `ohat`, `crash`, `tamb` | Ruído passa-alta; o pandeiro em três rajadas de guizo |
| `rcrash`, `riser` | Prato invertido (ruído crescendo até o tempo forte) e varredura de filtro em ruído |
| `tom` | Seno com queda de afinação e ataque de ruído |
| `bass` | Serra e quadrado com filtro que fecha, mais um sub em seno |
| `stab`, `pad`, `strings`, `lead` | Pilhas de serras desafinadas (de 5 a 7 vozes, abertas no estéreo) com filtro e ADSR; as cordas com ataque lento e vibrato |
| `brass` | Quatro serras com "scoop" de afinação, filtro que abre e leve saturação |
| `riff` | Pulso e serra, supersaw ou quadrado com sub, conforme o som da música |
| `arp` | Quadrado curto e filtrado |
| `piano` | Parciais um pouco inarmônicas, com decaimentos próprios, duas cordas por nota e martelo |
| `harp` | Karplus-Strong com allpass fracionário, para ficar afinada até nos agudos |
| `bell` | FM com razão inarmônica e uma parcial aguda |
| `orch` | Pilha de oitavas e quintas em serras, rajada de ruído e um baque grave |
| `vox` | Fonte glotal (serra, pulso estreito e sopro) por três formantes passa-banda nas vogais a, o, e, i, u, com portamento, vibrato atrasado e uma segunda tomada desafinada para o lado (voz dobrada) |
| `solo` | Duas serras saturadas com ressonância, bends e vibrato largo |

Os eventos carregam três campos para a síntese:

- `glide`: deslize de afinação na entrada (portamento, scoop e bend);
- `vowel`: a vogal da voz;
- `tone`: a abertura do filtro, que faz a varredura da intro.

## Mixagem e master

- **Por parte**, na tabela `MIX`: ganho, quanto abaixa sob o bumbo (sidechain "pump"), envio para o eco e envio para o reverb. `RIFF_LEVEL` iguala o volume dos três sons do riff.
- **Eco:** ping-pong em colcheia pontuada, com realimentação filtrada.
- **Reverb:** Freeverb (oito combs amortecidos e quatro allpasses por lado), com pré-delay de 18 ms e passa-alta no envio. Os retornos também pulsam com o bumbo.
- **Master**, nesta ordem:
  1. bloqueio de DC;
  2. compressor de cola (2,5:1, só nos momentos mais altos);
  3. ganho até **−11 LUFS** no WAV, medido pelo próprio gerador (`loudness()`, ITU-R BS.1770: ponderação K, blocos de 400 ms, gates absoluto e relativo). A medida bate com o `ebur128` do ffmpeg;
  4. limitador com antecipação de 5 ms e teto de 0,89 (−1 dBFS), que também vigia os picos entre amostras.
- **Nível final:** o MP3 perde cerca de 0,3 LU na codificação e fica em **−11,3 LUFS**, o nível das músicas que o jogo tinha. Assim a troca não mexe no equilíbrio entre música e carros.

**Equilíbrio de referência**, com cada grupo renderizado sozinho e medido em LU abaixo da mistura inteira:

| Grupo | LU abaixo da mistura |
| --- | --- |
| bumbo | cerca de −4 |
| palmas e caixa | cerca de −8 |
| baixo | cerca de −7 |
| riff | −6 a −7 |
| voz | −6 a −9 |
| acordes | cerca de −13 |
| chimbais | −14 a −16 |
| cores | cerca de −18 |

## Títulos (`titles.ts`)

- **Formação:** palavras de um dicionário próprio (adjetivos, substantivos, verbos e palavras curtas), cada uma com a leitura em katakana, combinadas em padrões como "ADJ NOUN", "NOUN OF NOUN", "VERB THE NOUN", "NOUN TONIGHT" e "NOUN ON THE ROAD". A leitura sai das palavras, unidas por `・`.
- **O que é recusado:**
  - um título igual a um dos cerca de 150 de `KNOWN_TITLES` (Initial D, Super Eurobeat, alguns sucessos de J-pop e eurodance e as quatro músicas antigas do jogo);
  - um título que contenha um desses quando ele tem mais de uma palavra;
  - um título com marca, carro ou lugar do anime (`AVOID`);
  - um título com palavra repetida;
  - num lote, um título que já saiu.
- **Título de música nova:** escreva um padrão novo ou palavras novas no dicionário, sempre com a leitura.

## Seeds e determinismo

- `planSong(request)` sorteia tudo a partir da seed. Escolhas forçadas (`style`, `bpm`) **sorteiam o número do mesmo jeito** e só trocam o resultado, então forçar o que a seed já escolheria não muda a música.
- O título tem **sorteio próprio**. Um título que se repete no lote é sorteado de novo sem mudar a música, e `title` fixado na playlist também não muda nada.
- `batchSeed(base, i)` dá a seed da i-ésima música do lote.
- `composeSong(plan)` escreve todas as notas a partir da seed. `renderGenerated` usa uma semente por evento, então o áudio é sempre o mesmo.

## Trocar as músicas do jogo

1. Gere lotes e ouça as prévias do refrão:
   - `npm run music -- --generate=12`;
   - ou um lote por estilo: `--style=hyper --generate=8 --seed=…`.
2. Copie as linhas escolhidas do fim do `catalog.md` para `GAME_PLAYLIST` em `playlist.ts`. Cada linha tem seed, título, katakana e, se o lote forçou, estilo e forma.
3. Rode `npm run music`, e depois `npm test` e `npm run build`.
4. Apague de `source-assets/audio/music/` e `dist/assets/audio/music/` os arquivos das músicas que saíram.
5. Atualize:
   - os nomes das músicas no README (seção "Velocidade, luz e som") e na tabela deste arquivo;
   - `dist/assets/CREDITS.txt` e `docs/credits.md`;
   - os créditos do jogo, em `showCredits` no `src/main.ts`.
   `tests/eurobeat-generator.test.ts` confere o manifesto e os arquivos contra a playlist.
6. **Para voltar às quatro antigas:** esvazie a playlist e rode `npm run music`. Os arquivos saem idênticos aos de antes do R289.

## Criar ou ajustar um estilo

1. Acrescente o id em `StyleId` e a entrada em `STYLES`, em `styles.ts`:
   - BPM, peso e tom;
   - progressões de cada parte, com refrões de 4 ou 8 acordes;
   - sons do riff, baixo e arpejo;
   - densidade, sincopa, cores e modulação.
2. Gere só ele, com `--generate=8 --style=<id>`, e confira:
   - o catálogo;
   - o espectrograma, com `ffmpeg -i x.wav -lavfi showspectrumpic=s=1600x500 x.png`;
   - o loudness, com `ffmpeg -i x.wav -af ebur128=peak=true -f null -`;
   - o equilíbrio das partes (abaixo).
3. Rode `npm test`. O teste do lote exige que todo estilo apareça em 40 seeds e que a maioria das músicas fique entre 150 e 165 BPM.

## Conferir uma música

```ts
import { generateSong } from './compose.ts';
import { renderGeneratedSong, loudness } from './synth.ts';
const song = generateSong({ seed: 1919018296, style: 'millennium' });
const full = renderGeneratedSong(song, 22050, { master: false });
const vox = renderGeneratedSong(song, 22050, { master: false, parts: ['vox'] });
console.log(loudness(vox.left, vox.right, 22050) - loudness(full.left, full.right, 22050)); // LU da voz contra a mistura
```

- `renderGeneratedSong(song, sampleRate, { master, parts, seconds })` renderiza sem o master, só algumas partes ou só o começo.
- Para medir a afinação de um instrumento, renderize uma nota sozinha e procure o período por autocorrelação.
- Depois de mexer em `eurobeat.ts`, `synth.ts` ou `render-music.mjs`, confira que as músicas antigas não mudaram: `npm run music -- --legacy --out=<pasta>`, e depois `cmp` dos WAV e MP3 contra os de antes.

## Testes

| Arquivo | O que confere |
| --- | --- |
| `tests/eurobeat-generator.test.ts` | BPMs por estilo e a maioria entre 150 e 165; títulos livres, únicos e com katakana; escolhas forçadas e título fixado sem mudar a música; forma e modulação; bateria do gênero; baixo; tom de cada compasso e notas do acorde nos tempos fortes; voz (vogais, tessitura, hook repetido, último refrão no tom novo); arranjo; títulos proibidos; medidor BS.1770; render no alvo e sob o teto; as músicas do jogo contra a playlist; o catálogo do `--dry` |
| `tests/eurobeat.test.ts` | As quatro antigas: composição, determinismo, e que saíram do jogo |
| `tests/music-radio.test.ts` | A ordem da rádio (`passes` 2 e 1), a busca da próxima música só no fim e, com os blocos (R294), o momento de cada crossfade, a volta ao riff, o pico de blocos decodificados, pausa e retomada |
| `tests/memory.test.ts` | O plano dos blocos: toda amostra coberta, sobreposição dos dois lados e o último bloco terminando com a música |
| `development/headless/scenarios/radio.mjs` | A rádio em streaming renderizada pelo Chrome num OfflineAudioContext e comparada amostra a amostra com os blocos somados com os ganhos exatos do crossfade; falha abaixo de 60 dB (`node development/headless/run.mjs radio --serve`) |
| `development/headless/scenarios/music.mjs` | No navegador, sem som: a música toca, o NOW PLAYING aparece depois do NOW LOADING e cada corrida passa para a próxima música (`node development/headless/run.mjs music --serve --races=4`) |

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `styles.ts` | Os estilos |
| `titles.ts` | Títulos, katakana e a lista de títulos proibidos |
| `compose.ts` | `planSong`, `composeSong`, `generateSong`, `batchSeed`, `snapToChord`, `chordDegrees` |
| `synth.ts` | Instrumentos, `MIX`, master, `loudness`, `renderGenerated`, `renderGeneratedSong` |
| `playlist.ts` | `GAME_PLAYLIST`, as músicas do jogo |
| `render-music.mjs` | A linha de comando (músicas do jogo, `--legacy`, lotes em processos paralelos, catálogo e prévias) |
| `chunk-music.mjs` | Os blocos de streaming da rádio (R294) e a conferência deles (`--verify`) |
| `eurobeat.ts` | As quatro músicas antigas e os helpers de síntese que o gerador reaproveita (`Svf`, `blep`, `midiHz`, `mulberry32`, `noiseSource`, `degreeSemitones`, `chordSemitones`) |

## Limites conhecidos

- A ferramenta não ouve. A escolha entre músicas de um lote é de quem ouve as prévias; as medidas (loudness, equilíbrio, tessitura, saltos, notas do acorde) só garantem que nada está quebrado.
- A voz canta vogais, sem consoantes nem palavras. É um instrumento, não um cantor.
- Na emenda do loop, a música cai do tom modulado do outro para o tom original do riff, como um disco que recomeça.
- Uma música decodificada ocupa cerca de 70 MB de memória no navegador (3 minutos em estéreo a 48 kHz). Por isso a rádio toca em blocos (R294). Os MP3 inteiros continuam em `dist` para as prévias e a documentação, e os blocos somam mais 20 MB em disco.
