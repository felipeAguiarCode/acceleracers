# Gerador de jazz neo noir

Ferramenta que compõe e sintetiza músicas calmas de **jazz neo noir**: jazz lento de madrugada, com cidade chuvosa ao fundo, para os menus do jogo no futuro. Fica em `development/audio-studio/noir-jazz/`, no estúdio de áudio, separada do gerador de eurobeat (`development/audio-studio/eurobeat/`); o índice dos dois é [`../README.md`](../README.md) (R291). Cada música nasce de uma **seed**, que define o clima, o BPM, o swing, o tom, o título, os instrumentos, a harmonia, a melodia, o arranjo, os sons da cidade e a mixagem. A mesma seed gera sempre o mesmo áudio.

As músicas são **originais**:

- sem samples nem gravações: todo som sai de osciladores, filtros, ruído e síntese aditiva ou FM, calculados amostra a amostra;
- sem melodias, letras ou títulos de músicas existentes;
- os títulos são conferidos contra uma lista de standards de jazz, temas de filmes noir e neo noir e as músicas do próprio jogo.

**Nada entra no jogo por enquanto (R290).** A ferramenta só grava em `development/output/noir-jazz/`, pasta ignorada pelo git. Quando os menus forem usar estas músicas, veja [Levar para o jogo, no futuro](#levar-para-o-jogo-no-futuro).

## Uso rápido

Precisa do Node e do **ffmpeg** no PATH. Rode da raiz do projeto:

```bash
npm run noir                                  # a vitrine: uma música de cada clima, sempre as mesmas
npm run noir -- --generate=8                  # 8 músicas novas
npm run noir -- --generate=8 --seed=2900      # o mesmo lote de novo, igual
```

Abra o `catalog.md` da pasta de saída. Ele lista as músicas com links para o MP3 inteiro e para uma prévia de 30 s do primeiro tema. Também traz os acordes do A e da ponte, os instrumentos e os sons da cidade de cada música.

## O que é "neo noir" aqui

O som de filme policial noturno: cidade molhada, neon refletido no asfalto, fumaça, um detetive cansado. Nas músicas, isso vira:

- **andamento lento**, entre 50 e 92 BPM, com muito espaço e pausas;
- **tom menor** sempre, com acordes estendidos:
  - m9 e m11;
  - o "acorde noir", menor com sétima maior (m(maj9));
  - m6/9, meio-diminuto (m7♭5);
  - dominantes alterados (7♭9, 7alt, 7sus4♭9);
  - maj7♯11 no sexto e no segundo graus abaixados;
- **progressões do gênero:** clichê de linha (i, i com sétima maior, i7, i6), ii–V–i menor, o balanço frígio para o ♭II, a descida i–♭VII–♭VI–V e o ciclo de quartas menor;
- **melodia de suspiro:** salto para cima e descida em graus; notas longas em tensões (nona, sétima maior, ♯11); a melodia vem atrasada em relação ao tempo, com escorregões de entrada e caídas no fim das frases;
- **instrumentos:**
  - sax tenor com muito ar;
  - trompete com surdina Harmon;
  - vibrafone com o motor ligado;
  - Rhodes e piano macio;
  - contrabaixo pizzicato ou com arco;
  - vassourinhas;
  - pad de sintetizador anos 80;
- **atmosfera:** sala grande e escura, eco de fita, saturação, wow e flutter, chuva, chiado de vinil, trânsito distante e, às vezes, uma sirene, um trovão ou um carro passando no asfalto molhado.

## Climas (`moods.ts`)

| Clima | BPM | Swing | Peso | Instrumentos e caráter |
| --- | --- | --- | --- | --- |
| `smoke` | 50–62 | quase reto (0,50–0,54) | 2 | doom jazz: sax tenor (às vezes trompete) sobre Rhodes, baixo longo pizzicato ou com arco, vassourinhas arrastadas, vibrafone e pad em parte das músicas, chuva forte |
| `rain` | 62–76 | balada (0,60–0,66) | 3 | balada noir: trompete com surdina (ou sax), piano, baixo em dois na melodia e walking no solo, vassourinhas no tempo, cordas, segunda voz respondendo, chuva e trovão |
| `neon` | 68–86 | reto | 2 | neo noir sintético: pad anos 80 sempre, sax ou sintetizador com eco de fita, baixo sintético, bateria eletrônica macia em meio tempo (caixa no 3), shaker, trânsito e sirene |
| `velvet` | 78–92 | leve (0,60–0,65) | 2 | lounge da madrugada: vibrafone (ou sax, ou trompete), piano ou Rhodes, walking bass, ride em swing, chimbal no 2 e no 4, estalos de dedo, vinil |

Cada clima define:

- as faixas de BPM e de swing;
- os tons (sempre menores);
- os instrumentos sorteados, com pesos;
- o estilo do baixo na melodia e no solo;
- a bateria;
- as progressões do A e da ponte;
- a chance de cada cor: contracanto de vibrafone, cordas, pad e segunda voz respondendo;
- as faixas de chuva, vinil e cidade, e a chance de sirene, trovão e carro;
- a sala: tamanho e abafamento do reverb, tempo do eco de fita e quanto de wow;
- quanto a melodia vem atrás do tempo (`laidBack`);
- a densidade de notas da melodia e dos solos.

**Swing:** a colcheia do contratempo cai em `swing` do tempo. Com 0,5 ela é reta; com 0,62 o swing é de balada. As semicolcheias acompanham, e as tercinas não são deslocadas.

## Forma (`compose.ts`)

A forma `full` tem 64 compassos, entre 2,8 e 5 minutos conforme o BPM. É a forma AABA dos standards, com solo:

| Seção | Compassos | O que acontece |
| --- | --- | --- |
| intro | 4 | O teclado sozinho (na balada de piano, arpejos), o baixo em notas longas, a chuva entrando aos poucos. Sem melodia, a não ser o vibrafone solitário quando a música tem essa cor |
| A (head 1) | 8 | O tema. O oitavo compasso faz a volta (iiø–V7alt) |
| A (head 2) | 8 | O tema de novo. O oitavo compasso fica em casa (i m9 ou i m(maj9)) |
| B (ponte) | 8 | Longe da tônica, numa região mais aguda. Termina no dominante |
| A (head 3) | 8 | O tema, com a volta |
| solo | 16 | Improviso sobre a harmonia do A: do próprio solista, do teclado ou do vibrafone. Na balada, o baixo passa a walking e entra o ride |
| A (head out) | 8 | O tema, em casa |
| tag | 4 | Uma volta i–♭VI–iiø–V7alt, com um eco das primeiras notas do tema |

A forma `short` (36 compassos) é só a intro e o AABA. Num lote, 20% das músicas saem curtas; `--form=` força uma das duas.

**O loop** volta ao primeiro A (compasso 4). A tag e o terceiro A terminam no dominante, então a volta resolve no tema. Caudas de notas, eco, reverb e os sons contínuos da cidade que passariam do fim entram no começo do loop, e o loop fica sem emenda.

## Harmonia (`harmony.ts`)

- **Acordes:** cada acorde é um grau, em semitons acima da tônica menor, mais uma qualidade. Cada qualidade define:
  - as notas do acorde, com as tensões: são as notas onde uma nota longa da melodia pode pousar;
  - a escala do acorde (dórico, menor melódico, lócrio, frígio dominante, alterada, lídio, diminuta…), usada nas notas de passagem, no walking e nos solos;
  - a prioridade do voicing.
- **Progressões do A** (sete compassos; o oitavo é a volta ou o repouso): `cliche`, `twofive`, `phrygian`, `andalusian`, `plagal` e `dorian`.
- **Progressões da ponte** (oito compassos): `lydian`, `cycle`, `fourth` e `descent` (baixo descendo cromático sob a tônica).
- **Voicings:** sem a fundamental (o baixo a toca). Primeiro as notas-guia (terça e sétima), depois as tensões. Entre as formas fechadas e drop-2 de todas as inversões, fica a que menos move as vozes em relação ao acorde anterior, sem segundas embolando no grave. O piano ou Rhodes toca na região D3–E5, o pad em F3–G5 e as cordas em três vozes no agudo.

## Composição

- **O tema:** um motivo de dois compassos (o chamado), a resposta (o contorno do chamado invertido, ou um novo), o chamado de novo sobre os acordes seguintes e a cadência com uma nota longa. Cada A repete as mesmas notas: o tema é reconhecível. Os ritmos vêm de uma lista de células esparsas (notas longas e pausas); os climas mais lentos preferem as células com menos notas.
- **O contorno** da melodia segue o suspiro noir: muitas vezes um salto de quarta a sexta para cima e depois descida em graus, com o salto compensado na direção oposta.
- **Notas do acorde:** a primeira nota do motivo, as notas nos tempos 1 e 3, as notas longas (1,5 tempo ou mais) e a última nota de cada frase caem em notas do acorde, com as tensões incluídas. As outras andam pela escala do acorde. Uma nota longa que atravessa a troca de acorde fica numa nota comum aos dois acordes; se não houver, ela para na troca.
- **Registro:** cada instrumento tem sua extensão:

  | Instrumento | Extensão |
  | --- | --- |
  | tenor | C3–E♭5 |
  | trompete | B♭3–B♭5 |
  | vibrafone | C4–D6 |
  | sintetizador | A3–C6 |

  A ponte sobe de três a seis semitons em relação ao centro, e nenhum salto dentro de uma frase passa de uma sexta maior.
- **Articulação:**
  - sax e trompete escorregam para dentro das notas longas, vindo de um ou dois semitons abaixo;
  - às vezes caem de um a três semitons no fim da frase;
  - o vibrato do sax entra atrasado;
  - o sintetizador faz portamento entre notas próximas;
  - a melodia vem 18 a 35 ms atrás do tempo, conforme o clima;
  - há variação humana de tempo e de intensidade.
- **Solo:** frases de dois compassos, com:
  - uma pausa no começo;
  - colcheias, tercinas e semínimas que correm pela escala e viram de direção a cada três a cinco notas;
  - uma nota longa no fim;
  - às vezes, a blue note (a quinta diminuta da tônica) de passagem.
  O solo sobe na segunda metade. Nos climas esparsos, o solo usa as células do tema.
- **Respostas:** onde a melodia segura uma nota ou descansa por três tempos ou mais, a segunda voz (trompete com surdina, ou tenor quando o solista é o trompete) ou o vibrafone responde com duas a quatro notas descendo pelo acorde.
- **Comping:**
  - `smoke`: acordes longos de Rhodes;
  - `rain`: piano com o acorde arpejado (rolado), arpejos na intro;
  - `neon`: toques sincopados curtos sobre o pad;
  - `velvet`: o ritmo Charleston e antecipações, com swing.
  - O pad e as cordas seguram o acorde inteiro; as cordas entram na ponte, no terceiro A, no solo e no tema final.
- **Baixo:**
  - `long`: semibreves, às vezes com a quinta;
  - `two`: mínimas, a fundamental e depois a quinta ou uma aproximação cromática do próximo acorde;
  - `walk`: semínimas. A fundamental no 1, notas do acorde no 2 e no 3, e no 4 uma aproximação do próximo acorde: meio tom acima ou abaixo, a quinta ou um grau da escala. Às vezes entra uma nota fantasma em swing;
  - `pulse`: a fundamental no 1 e no 3, a oitava ou a quinta no "e" do 2 e uma vizinha no "e" do 4, com portamento.
- **Bateria:**
  - `brush`: dois giros de vassourinha por compasso, toque no 3, chimbal com o pé no 2 e no 4, bumbo de leve a cada dois compassos, às vezes um surdo de baqueta macia;
  - `ballad`: giros em cada tempo, toque no 2 e no 4, ride no solo;
  - `machine`: bumbo redondo, caixa grande no 3 (meio tempo) com reverb longo, shaker em colcheias e aro;
  - `ride`: o padrão de ride do swing (1, 2, 2a, 3, 4, 4a), chimbal no 2 e no 4, estalos de dedo no tema, bumbo leve no 1 e às vezes no 3, notas fantasma de caixa.
  - Nunca há bumbo em todos os tempos.
  - Antes da ponte e do solo, uma virada curta e um prato crescendo até o tempo forte.
- **A cidade:**
  - os sons contínuos (chuva, vinil e trânsito) têm a quantidade sorteada dentro da faixa do clima;
  - uma sirene distante, um trovão e um ou dois carros na rua molhada aparecem só dentro do loop, para voltar com ele.

## Síntese (`instruments.ts`)

| Instrumento | Como é feito |
| --- | --- |
| Sax tenor | Dente de serra sem aliasing (BLEP), passa-baixas que abre com a intensidade, dois formantes do corpo (560 e 1600 Hz) e sopro filtrado modulado pela própria onda, mais forte nas notas suaves |
| Trompete com surdina | Dente de serra brilhante, graves cortados e ressonância nasal em 1,8 kHz e 3,3 kHz, quase sem vibrato |
| Vibrafone | Três modos de barra (1 : 3,93 : 9,2), baqueta de lã macia, tremolo do motor no tempo da música e pedal que deixa soar |
| Sintetizador | Dois dentes de serra desafinados e um sub quadrado, filtro que abre lento, portamento |
| Rhodes | FM de dois operadores com ataque brilhante que amacia, mais o "tique" metálico da lâmina; o tremolo estéreo fica na mixagem |
| Piano | Aditivo: parciais inarmônicas com decaimento em dois estágios, duas cordas levemente desafinadas nos graves das parciais e martelo de feltro |
| Contrabaixo | Aditivo: parciais tocadas perto do fim do espelho, as agudas morrendo antes, e a batida do dedo |
| Baixo com arco | Dente de serra num passa-baixas amadeirado, arco lento, vibrato e ruído do arco |
| Baixo sintético | Seno com um pouco de serra, filtro que fecha depois da nota, portamento |
| Pad | Dois dentes de serra desafinados, filtro e volume crescendo devagar, release longo, no estilo dos pads de sintetizador dos anos 80 |
| Cordas | Três dentes de serra com vibratos próprios, arco lento, escuras |
| Vassourinha (giro) | Faixa de ruído que cresce e some ao longo do giro, com as cerdas tremulando e o som passando de um lado para o outro |
| Vassourinha (toque), caixa, aro, estalo, shaker | Ruído filtrado e corpos senoidais curtos |
| Ride, chimbal, prato | Seis ondas quadradas desafinadas (a fonte metálica clássica), filtradas, com o "ping" da baqueta, a lavagem longa e um toque do sino |
| Bumbo | Seno caindo de altura: suave e curto no jazz, redondo e saturado na bateria eletrônica |
| Sirene | Lamento lento de duas notas atrás dos prédios, caindo com o efeito Doppler |
| Trovão | Estalo e um ronco longo e irregular |
| Carro | Chiado de pneu molhado e motor grave, crescendo e cruzando o estéreo |
| Chuva | Chiado com rajadas, gotas em três alturas e uma calha pingando |
| Vinil | Chiado, estalinhos agudos e estalos maiores e abafados |
| Trânsito | Ronco grave e faixa média que vai e volta |

## Mixagem e master (`synth.ts`)

- **Níveis:** `MIX` define o volume e os envios de reverb e eco de cada parte. `LEVEL` iguala os instrumentos, porque um sax tenor soa bem mais alto que um trompete com surdina, para que qualquer solista fique no mesmo lugar. Os níveis foram medidos renderizando cada grupo sozinho (veja [Conferir uma música](#conferir-uma-música)). A tabela dá o loudness de cada grupo sozinho, em LUFS, antes do master:

  | Grupo | LUFS |
  | --- | --- |
  | melodia | cerca de −17 |
  | teclado | cerca de −24 |
  | baixo | cerca de −21 |
  | bumbo no jazz | cerca de −31 |
  | bumbo na bateria eletrônica | cerca de −24 |
  | toques de vassourinha, caixa e estalos | cerca de −33 |
  | giros de vassourinha e shaker | −33 a −37 |
  | ride | cerca de −30 |
  | cidade (sirene, trovão, carro) | cerca de −37 |
  | sons contínuos (chuva, vinil, trânsito) | −32 a −38 |
- **Rhodes:** tremolo estéreo no tempo da música, com todas as notas balançando juntas.
- **Eco de fita:** repetições filtradas, com um pouco de wow; o lado direito vem meio atraso depois. O tempo é de semínima no `smoke` e de colcheia pontuada nos outros climas.
- **Sala:** Freeverb maior e mais abafado que o do eurobeat, com predelay de 30 ms e cauda de vários segundos.
- **Master:**
  1. corte de DC;
  2. fita: saturação suave com um pouco de assimetria (harmônicos pares), 1,5 dB a menos de "caixa" em 330 Hz, 1,5 dB a mais de ar acima de 6,5 kHz e o agudo descendo suave a partir de 14 kHz;
  3. wow e flutter: um atraso de fração de milissegundo que oscila devagar, mais forte no `neon`;
  4. compressor leve (1,8:1, só nos picos);
  5. ganho até **−16 LUFS**: calmo, bem abaixo dos −11 do eurobeat;
  6. limitador em −1,5 dBFS, que também vigia os picos entre amostras.
- **Loop sem emenda:**
  - as frequências do tremolo, do wow e do eco são ajustadas para caber um número inteiro de ciclos no loop;
  - os sons contínuos da cidade fazem os seus dois últimos segundos se misturarem aos dois primeiros do loop;
  - a intro ouve o fim do loop, como acontece quando a música dá a volta, e entra em fade.

## Títulos (`titles.ts`)

Títulos em inglês com a leitura em katakana, montados a partir de palavras do noir: chuva, neon, fumaça, beco, motel, álibi, testemunha, confissão, lanchonete, cais, cigarro, bourbon, persianas, 3 da manhã… Os padrões são, por exemplo:

- `VIOLET ASHTRAY` (adjetivo + nome);
- `ALIBI OF THE STRANGER`;
- `RAIN AT 3 AM`;
- `AFTER THE ALIBI`;
- `DINER NOCTURNE`;
- `4 AM AT THE HARBOR`;
- `ROOM 309`.

Um título é recusado quando:

- é igual a um título da lista `KNOWN_TITLES` ou contém um título dela de mais de uma palavra. A lista reúne standards de jazz (Round Midnight, Blue in Green, After the Rain, Harlem Nocturne…), temas e filmes noir e neo noir (Peter Gunn, Chinatown, Tears in Rain, Taxi Driver, Drive…), algumas canções famosas de chuva e de noite, e as músicas do próprio jogo;
- tem nomes de lugares reais ou de personagens (`AVOID`).

Num lote, nenhum título se repete.

## Seeds e determinismo

A seed sorteia tudo, sempre na mesma ordem:

- **Escolhas forçadas** (`--mood`, `--form`, o BPM) ainda sorteiam o número. Assim, forçar o que a seed já escolheria não muda nada.
- **O título** tem um sorteio próprio. Fixar um título, ou sortear de novo um título repetido no lote, não muda a música.
- **Cada camada** tem seu gerador de números: plano, composição, humanização e cidade.
- **Cada evento** usa uma seed própria na síntese, tirada da seed da música e da posição do evento.

A seed de cada música de um lote vem da seed do lote (`batchSeed`). O catálogo traz as duas, e a linha `{ seed, title, jp }` de cada música refaz exatamente aquela música.

## Linha de comando

```bash
npm run noir -- [opções]
```

| Opção | O que faz |
| --- | --- |
| (nenhuma) | A vitrine: uma música de cada clima, sempre as mesmas, em `development/output/noir-jazz/showcase/` |
| `--generate=N` | N músicas novas em `development/output/noir-jazz/batch-<seed>/` |
| `--seed=S` | A seed do lote. Sem ela, vem do relógio e é impressa, para refazer o lote |
| `--seeds=a,b` | Exatamente estas músicas |
| `--mood=id` | Força um clima (`smoke`, `rain`, `neon`, `velvet`) |
| `--form=short` | A forma curta (36 compassos); `--form=full` força a completa |
| `--jobs=N` | Quantas músicas renderizam ao mesmo tempo, em processos separados. O padrão é metade dos núcleos, no máximo 4: cada música ocupa cerca de 300 MB durante a renderização |
| `--dry` | Só o catálogo, sem áudio (em segundos) |
| `--out=<pasta>` | Grava em outro lugar |
| `--list-moods` | Lista os climas |
| `--help` | Resumo das opções |

Cada música leva de 25 a 60 s para renderizar, conforme a duração. Com 4 ao mesmo tempo, a vitrine sai em cerca de 1 minuto e um lote de 8 em menos de 2.

## O que sai

Cada execução grava, na pasta de saída:

- **`NN-titulo.wav`:** o master em 44,1 kHz, 16 bits, estéreo;
- **`NN-titulo.mp3`:** 192 kbps, com cabeçalho gapless, para o loop cair exato;
- **`NN-titulo.head.mp3`:** prévia de 30 s a partir do primeiro tema;
- **`catalog.md`:**
  - a tabela das músicas: título, katakana, clima, BPM, swing, tom, instrumentos, duração, loop, LUFS e seed, com links;
  - os acordes do A e da ponte;
  - a bateria, as cores e o solista;
  - os sons da cidade;
  - as linhas para refazer cada música;
- **`catalog.json`:** o mesmo, para ferramentas.

## Vitrine

`npm run noir` sem opções renderiza estas quatro, uma de cada clima:

| Música | Clima | BPM | Tom | Melodia · teclado · baixo | Duração | Seed |
| --- | --- | --- | --- | --- | --- | --- |
| LOBBY CONFESSION (ロビー・コンフェッション) | smoke | 56 | F menor | tenor · Rhodes · contrabaixo | 2:34 (forma curta) | 414516040 |
| EMPTY HARBOR (エンプティ・ハーバー) | rain | 72 | G menor | trompete com surdina · piano · contrabaixo | 3:33 | 3068951801 |
| LAST LETTER (ラスト・レター) | neon | 75 | C♯ menor | sintetizador · Rhodes · baixo sintético | 3:25 | 1428420266 |
| BROKEN SUBWAY (ブロークン・サブウェイ) | velvet | 88 | G♯ menor | tenor · piano · contrabaixo (walking) | 2:55 | 4082856027 |

As quatro saem em −16,0 LUFS no WAV e −16,3 LUFS no MP3, com pico de −2,4 a −4,0 dBFS (o limitador quase não trabalha). Na emenda do loop, o salto entre a última amostra e a do ponto de loop fica do tamanho dos passos normais da música (0,004 a 0,013, contra até 0,02 a 0,04 nos últimos 0,1 s).

## Levar para o jogo, no futuro

Hoje nada disso entra no jogo. Quando um menu for tocar estas músicas:

1. Escolha as músicas pelo catálogo e fixe a seed e o título de cada uma, como no `playlist.ts` do eurobeat.
2. Renderize em `dist/assets/audio/<pasta>/`, com um manifesto parecido com o `eurobeat.json`: id, arquivo, título, duração, `loopStart` e amostras.
3. Toque do começo e, a cada fim, volte ao `loopStart`. A rádio do eurobeat (`src/audio/music.ts`) já faz isso e pode servir de base.
4. Credite as músicas em `dist/assets/CREDITS.txt`, em `docs/credits.md` e nos créditos do jogo. Elas são originais do projeto, sem licença de terceiros.
5. Ajuste o volume: as músicas saem em −16 LUFS, 5 LU abaixo do eurobeat; o mixer do jogo define quanto tocam nos menus.

## Conferir uma música

O usuário costuma estar usando o PC: as prévias são arquivos, e nada é tocado em voz alta.

- **Loudness:** `ffmpeg -i x.wav -af ebur128=peak=true -f null -`. O resultado deve dar −16 LUFS.
- **Espectrograma:** `ffmpeg -i x.wav -lavfi showspectrumpic=s=1400x500:scale=log:fscale=log x.png`. As quatro da vitrine ficam escuras, como pede o noir: em relação a 1 kHz, de −4 a −11 dB em 4 kHz e de −11 a −17 dB em 8 kHz.
- **Equilíbrio das partes:** renderize um grupo sozinho e meça o `loudness()` contra a mistura inteira:

  ```ts
  renderTuneSync(tune, 22050, { master: false, parts: ['lead'] })
  ```

  `'beds'` traz os sons contínuos da cidade.
- **Melodia:** confira no plano (`generateTune`):
  - as notas do primeiro tema, compasso a compasso, com os acordes;
  - quantas notas diferentes tem (6 ou mais);
  - quantas se repetem;
  - a extensão.

## Criar ou ajustar um clima

1. Acrescente o clima em `MOODS` (`moods.ts`), com:
   - BPM e swing;
   - tons;
   - instrumentos;
   - baixo e bateria;
   - progressões;
   - cores;
   - cidade;
   - sala;
   - `laidBack` e densidade.
2. Se precisar de uma progressão nova, acrescente-a em `HEAD_A` (sete compassos) ou `HEAD_B` (oito, terminando no dominante) em `harmony.ts`, com acordes de `QUALITIES`.
3. Um comping ou uma bateria nova entram nos `switch` de `comp()` e de `drums()` em `compose.ts`.
4. Rode `npm run noir -- --generate=6 --mood=<id>` e confira o catálogo, o loudness e o equilíbrio. Depois rode `npm test`.

## Testes

`tests/noir-jazz.test.ts` confere:

- **lote:** BPMs por clima entre 50 e 92, tons menores, títulos livres com katakana, determinismo e escolhas forçadas que não mudam o resto;
- **títulos:** os conhecidos recusados, e 400 títulos sorteados todos livres;
- **forma:** 64 ou 36 compassos, o loop no primeiro A, a mesma harmonia em todo A, o fim no dominante;
- **harmonia:** acordes estendidos, voicings só com notas do acorde, vozes que se movem pouco, todo acorde do teclado, do pad e das cordas dentro do acorde que soa;
- **melodia:** notas nos tempos fortes e notas longas sobre notas do acorde, extensão do instrumento, o mesmo tema em todo A;
- **swing:** os contratempos do ride no swing do clima, e o neon reto;
- **baixo:** extensão, fundamental em todo tempo 1, walking em semínimas que leva ao próximo acorde;
- **bateria:** vassourinhas, ride, bateria eletrônica com a caixa no 3, nunca bumbo em todos os tempos;
- **cidade:** quantidades dentro da faixa do clima, sirene, trovão e carro dentro do loop;
- **render:** −16 LUFS, picos abaixo do teto, loop sem emenda e sem fade no fim;
- **linha de comando:** o catálogo de `--dry` e `--list-moods`.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `moods.ts` | Os climas: BPM, swing, tons, instrumentos, baixo, bateria, progressões, cores, cidade, sala |
| `harmony.ts` | Qualidades de acorde (notas, escala, voicing), progressões do A e da ponte, intro, volta e tag, voicings com condução de vozes |
| `titles.ts` | Dicionário com katakana, padrões de título, `KNOWN_TITLES` e `AVOID` |
| `compose.ts` | `planTune`, `composeTune`, `generateTune`, `batchSeed`, `SHOWCASE`: forma, tema, solo, respostas, comping, baixo, bateria e cidade |
| `instruments.ts` | Os instrumentos sintetizados |
| `synth.ts` | Mixagem, sons contínuos da cidade, eco de fita, sala, master (`renderTune`, `renderTuneSync`; opções `master`, `parts`, `seconds`) |
| `render-noir.mjs` | Linha de comando (processos filhos, catálogo, prévias) |

Os filtros, osciladores e o medidor de loudness (BS.1770) vêm do gerador de eurobeat, `../eurobeat/` (`eurobeat.ts` e `synth.ts`). O gerador de jazz só os importa e não muda nada no eurobeat.

## Limites conhecidos

- O tema é composto por regras e motivos, não por um ouvido. Gere um lote e escolha pelo catálogo e pelas prévias.
- Os instrumentos são sintetizados: o sax e o trompete lembram os instrumentos reais, mas não os imitam de perto.
- Não há ainda nenhum menu que toque estas músicas.
