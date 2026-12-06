/**
 * REQUIEM: Elena Kurosawa, singer of a gothic metal band, long black hair, lace and a choker with a cross, in a
 * Countach so deep a purple it reads black. Poetic, theatrical and darkly romantic: she speaks in verses, candles and
 * choruses, turns the duel into a candlelit stage, quotes her own invented songs and calls the player "mortal".
 * Elegant and melancholic, in a more ornate Portuguese, and never internet slang. Every line of REQUIEM (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Cada curva é um verso. A sua derrota vai ser o refrão.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Acendi treze velas antes de sair. Uma para cada curva. A décima quarta, mortal, é para a sua derrota.',
    ['Boa noite, {player}.', 'Esta estrada é o meu palco, a lua é o meu holofote e você será o verso triste da canção.'],
    'Escrevi uma canção para esta noite: "Valsa das Velas Apagadas". Adivinha qual vela é a sua, mortal.',
    [['Ouve, mortal.', 'Silêncio, mortal.'], 'O motor afina, a noite respira. Cada curva será um verso que eu canto de lado.'],
    'Meu Countach não é preto. É roxo como o último minuto antes da aurora. Lembre disso quando ele sumir.',
    ['Toda canção precisa de um refrão.', 'Hoje, {player}, o refrão é o seu nome no meu retrovisor.', 'Cada vez mais baixo.'],
    'Não tenho pressa, mortal. A beleza de uma derrota está em senti-la verso a verso.',
    ['A plateia é a lua.', 'A orquestra, o escapamento.', 'E você, mortal, a nota fora do tom.'],
    'Vim de renda e de luto. O luto, naturalmente, é por você.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Que queda poética, mortal. Uma vela se apaga, e a canção continua sem você.',
    'Ah, o som do metal no guard-rail. Quase tão belo quanto o meu refrão.',
    'Vou compor um verso para esse acidente. Chama-se "Elegia em Lataria".',
    'Levanta, mortal. Nem a tragédia gosta de um ato tão curto.',
    'Silêncio na plateia. O mortal caiu antes do segundo verso.',
    'Faíscas, fumaça e um mortal atônito. Que capa de disco linda.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'A canção terminou e o último acorde é meu. Apaga a sua vela, mortal. Esta noite eu canto o refrão sozinha.',
    'Cada curva foi um verso, e a sua derrota foi o refrão que eu prometi. Volte quando aprender a melodia, mortal.',
    'Que bela tragédia em três atos, mortal. Vou gravá-la no próximo disco. Você aparece nos créditos, bem pequeno.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi. Até a mais bela canção tem um verso amargo. Você o escreveu esta noite, mortal. Guarde-o bem.',
    'As velas se apagaram antes do refrão. Não importa: há derrotas que soam melhor que muitas vitórias.',
    'Hoje a lua aplaudiu você, mortal. Vou transformar esta noite numa balada triste. E depois, na minha revanche.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Primeiro acorde.', 'A plateia ainda nem respirou, mortal, e eu já parti.'],
    'Larguei como quem abre um concerto: sem pedir licença ao silêncio.',
    [['A cortina subiu.', 'O véu se ergueu.'], 'E você ainda procura o seu lugar na plateia, {player}.'],
    'A largada é a introdução. Breve, intensa, inesquecível. Como eu.',
    ['Parti, mortal.', 'Deixei uma vela acesa na linha de largada. Para você se guiar.'],
    'O motor gritou o primeiro verso. Você ouviu? Era a sua deixa.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de distância.', 'É o espaço exato de um silêncio entre dois versos.'],
    'Faltam {left}, mortal. O refrão se aproxima e você não aprendeu a letra.',
    [['Daqui, a sua luz é tão pequena', 'Seus faróis, daqui, são tão pequenos'], 'que parecem velas de um altar esquecido.'],
    'Sozinha na frente, como deve ser no solo de uma canção.',
    ['{gap}.', 'Uma ária inteira cabe nessa distância, {player}.'],
    'Faltam {left}. Já compus o seu epitáfio. Por enquanto, rima com "devagar".',
    ['A noite está tão silenciosa aqui na frente.', 'Só ouço o meu motor e o eco distante da sua tentativa.'],
    'Com {gap} de vantagem, até as sombras correm mais perto de mim que você.',
    [['Volta, mortal.', 'Onde estás, mortal?'], 'A canção perde a graça sem um vilão para vencer.'],
    'Três versos desde que você sumiu do retrovisor. Todos tristes. Todos seus.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Você à frente, mortal? Toda tragédia começa com o herói confiante demais.',
    ['{gap} atrás.', 'É só o silêncio antes do refrão.'],
    'Faltam {left}. Uma canção inteira pode virar no último verso.',
    [['Sigo a sua luz traseira', 'Persigo as suas lanternas'], 'como mariposa atrás de uma vela, {player}.'],
    'Estou atrás porque o ato final sempre começa na sombra.',
    ['Faltam {left}, mortal.', 'Aproveite a frente. A plateia ama uma reviravolta.'],
    'Uma cantora nunca corre atrás da nota. Espera a nota vir até ela.',
    ['{gap} de vantagem para você.', 'Que doce. Que breve. Que melancólico.'],
    'A melodia ainda não chegou ao clímax, mortal. Respira enquanto pode.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    'Minha avó dizia que velas acesas atraem boas canções. Ela nunca mentiu.',
    ['Sabe por que uso uma cruz no pescoço?', 'Porque prata combina com a noite. Só isso, mortal.'],
    'Ensaio sempre à luz de velas. A luz elétrica não entende um refrão.',
    [['Faltam {left}.', 'Ainda faltam {left}.'], 'Tempo para um verso. Ouve: "o asfalto chora o que a lua esqueceu".'],
    ['Minha próxima canção chama-se "Catedral Sem Teto".', 'É sobre esta estrada. E, discretamente, sobre você perdendo.'],
    'A renda do meu vestido foi da minha bisavó. O Countach foi do meu orgulho.',
    ['Pergunta, {player}:', 'rosas negras ou lírios brancos? É para a cerimônia de chegada.'],
    'Não gosto do sol. Ele explica as coisas demais. A noite deixa tudo em verso.',
    ['Na banda me chamam de "a Viúva do Palco".', 'Nunca me casei. Mas o apelido tem um ar tão bonito.'],
    'Já cantei num teatro em ruínas, só velas e eco. Esta estrada me lembra dele.',
    ['Um verso para você, mortal:', '"teu farol é chama breve, teu destino é meu retrovisor".', 'Gostou? É de graça.'],
    'O baterista me acha dramática demais. Respondi com uma balada de nove minutos.',
    ['Ainda {left} de estrada.', 'Exatamente o tamanho do meu solo mais longo.'],
    'Coleciono castiçais antigos: quarenta e dois. O próximo será o troféu de hoje.',
    ['Minha cor favorita?', 'O roxo quase negro deste carro. A cor do último verso antes da aurora.'],
    'Nunca canto um refrão duas vezes igual. Nem faço a mesma curva do mesmo jeito.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com licença, mortal.', 'A protagonista precisa do centro do palco.'],
    'Passei por você como um verso passa por um silêncio: sem pedir permissão.',
    [['Adeus, {player}.', 'Até breve, {player}.'], 'Deixo-lhe o perfume de cera derretida.'],
    'Ultrapassagem em compasso de três tempos. Uma valsa. Nem viu o primeiro.',
    ['Passei.', 'Agora você vê só a minha silhueta contra a lua. Como num clipe triste.'],
    'Mais uma estrofe cantada às suas custas, mortal.',
    ['Fica atrás, {player}.', 'É lá que mora o coro.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ousadia, mortal.', 'Até a tragédia tem seus momentos de alívio cômico.'],
    'Você me passou. Que verso inesperado. Vou ter que reescrever o refrão.',
    [['Ah.', 'Oh.'], 'Uma vela atrevida tentando ofuscar a lua, {player}.'],
    'Pode ir. O vilão sempre lidera até o terceiro ato.',
    ['Me passou?', 'Que drama delicioso. A plateia vai adorar a minha volta.'],
    'Sua luz cruzou a minha janela como relâmpago num vitral. Bonito. Breve.',
    ['Aproveita, mortal.', ['O refrão ainda é meu.', 'A última estrofe ainda é minha.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ah, o guard-rail.', 'Ele também quis dançar comigo. Que inconveniente.'],
    'Bati. Até as grandes divas tropeçam no palco. Poucas com tanta elegância.',
    [['Minha vela apagou.', 'O castiçal voou do painel.'], 'Mau presságio, mortal. Para você.'],
    'Um carro parado no meio da canção. Que falta de respeito pela arte.',
    ['Não ria, {player}.', 'Isto não foi um acidente. Foi uma pausa dramática.'],
    'A renda prendeu no câmbio. Um detalhe gótico, uma batida trágica.',
    'Silêncio por um instante. Depois, o retorno mais belo do concerto.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Como ousa, mortal?', 'Isto é um Countach, não um tambor.'],
    'Bateu em mim? Até a minha cruz de prata estremeceu de indignação.',
    [['Que grosseria!', 'Que heresia!'], 'Você interrompeu o meu verso no meio, {player}.'],
    'Um toque desses merece uma canção de vingança. Já tenho a melodia.',
    ['Ah, então é assim?', 'Prepare-se para o refrão mais pesado da noite.'],
    'Encostou no roxo quase negro? Há manchas que nem a noite esconde.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Perdão, mortal.', 'O compasso pedia um acento mais forte.'],
    'Encostei? Considere uma reverência um pouco efusiva demais.',
    [['Ops.', 'Ah.'], 'Foi a nota mais grave da canção, {player}.'],
    'Não foi de propósito. A renda da manga escorregou no volante.',
    'Toquei em você como um arco toca uma corda. Um pouco forte, admito.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Um dueto. Que raro, que bonito.'],
    'Faltam {left} e você tão perto. Quase ouço o seu coração em compasso.',
    [['Cuidado com o meu Countach!', 'Olha a pintura, mortal!'], 'O roxo não perdoa arranhões.'],
    'Porta com porta, como duas vozes subindo para a mesma nota.',
    ['Que tensão, mortal.', 'É assim que nasce uma boa canção.'],
    'Encosta mais e eu transformo você em verso. Triste, claro.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'O último verso. Ouve com atenção, mortal.'],
    'Reta final. As velas tremulam, a canção sobe, e você fica.',
    ['{gap} de vantagem.', 'O refrão vai soar exatamente como eu prometi.'],
    'Último trecho, mortal. Preparo a reverência para a plateia.',
    [['Quase o fim.', 'Último acorde.'], 'E você, {player}, será a nota que ninguém lembra.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente.', 'Hora do solo: vou cantar esta curva de lado.'],
    'Um drift lento, como uma valsa fúnebre. Olha, mortal, e aprende.',
    [['Velas acesas!', 'Que se acendam as velas!'], 'O Countach vai deslizar como um véu ao vento.'],
    'Faltam {left}. Tempo para um drift dedicado à lua.',
    ['Assiste, {player}.', 'Fumaça e silêncio, de lado sob a lua. A minha cena favorita.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Peguei o seu vácuo, mortal.', 'Respirei o seu ar e o transformei em verso.'],
    'Pé embaixo na reta, doze cilindros em coro. Adeus.',
    [['Freei no último segundo.', 'Freada tardia, mortal.'], 'O drama exige coragem.'],
    ['Passei na reta, {player}.', 'O motor cantou mais alto que você.'],
    'Marcha reduzida, giro no alto, e a ópera do escapamento te deixou para trás.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, mortal.', 'Cada curva é um verso. Este rimou com você.'],
    'Te envolvi na fumaça como num véu de renda. Que figura bonita.',
    [['Derrapei com graça.', 'Um drift em compasso de valsa.'], 'E você ficou para trás, {player}.'],
    ['Contraesterço suave.', 'Nem a vela no painel se apagou.'],
    'Deslizando entre as sombras, passei por você como um fantasma.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, mortal.', 'Um gesto teatral que nem eu esperava.'],
    'Te ultrapassei inclinada, como uma diva em reverência.',
    [['Que cena!', 'Que ato inesperado!'], 'O Countach empinado, e você na plateia.'],
    ['Sobre duas rodas, {player}.', 'Dedico este verso à gravidade.'],
    'Passei em duas rodas e a cruz no meu pescoço nem balançou.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, mortal?', 'Força bruta. Sem poesia nenhuma.'],
    'Pegou o meu vácuo. Roubou o meu ar e o meu verso.',
    [['Que freada.', 'Freada atrevida.'], 'Ao menos teve coragem, {player}.'],
    ['Pé embaixo, mortal?', 'A pressa nunca escreveu uma boa canção.'],
    'Mais potência que alma. Hoje isso bastou para você.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Que heresia bela, mortal.'],
    'Derrapando no meu palco. Quem lhe deu o microfone?',
    [['Belo drift, mortal.', 'Que drift, mortal.'], 'Quase um verso. Quase.'],
    ['Me deixou na fumaça, {player}.', 'Ela cheira a cera queimada e ousadia.'],
    'Passou deslizando, como um eco que roubou a minha voz.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas, mortal?', 'Que espetáculo grotesco. Adorei.'],
    'Um carro inclinado roubando a minha cena. Que ousadia.',
    [['Ah!', 'Que audácia!'], 'Sobre duas rodas, {player}? Isso vai virar canção.'],
    ['Me passou empinado.', 'Até a lua levantou uma sobrancelha.'],
    'Duas rodas no ar e um verso a menos na minha noite.',
  ],
};
