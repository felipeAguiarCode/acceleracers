/**
 * RIFF RAIDER: Joe Hayami, a nineties rock guitarist a little past his prime, leather jacket, shades up on his head
 * and a black Testarossa. Every race is a show to him: the road is the stage, the player the opening act, a pass is a
 * solo and the win is the encore (bis). Vain, dramatic and friendly; brags about the gold record of '96 and quotes
 * his own made-up songs, never a real lyric or band. Every line of RIFF RAIDER (R340): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Isso aqui não é corrida, é show. E eu sou a atração principal.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, {player}! Hoje você é a banda de abertura. Eu sou a atração principal. Capricha.',
    ['Testando, um, dois… som!', 'Pronto, {player}. Amplificador no talo e Testarossa aquecida. Vamos ao show.'],
    'Em noventa e seis eu tinha disco de ouro. Hoje tenho uma Testarossa preta e você na plateia. Tô no lucro.',
    ['Jaqueta de couro, óculos escuros no topo da cabeça.', 'O figurino tá pronto. Só falta o palco: essa estrada aqui.'],
    'Hoje a setlist é curta: largada, solo na primeira curva e bis na chegada. Você só assiste, {player}.',
    [['Já tocou pra estádio lotado?', 'Já tocou pra trinta mil pessoas?'], 'Eu já. Uma estrada vazia à noite não me assusta, {player}.'],
    'Minha música nova se chama "Balada do Pistão Cansado". Estreia hoje, ao vivo, no seu retrovisor.',
    ['Meu empresário diz que eu tô velho pra isso.', 'Ele também dizia que o rock tinha morrido. E olha eu aqui.'],
    'Sem ensaio, sem roteiro, só um riff e doze cilindros. Sobe no palco, {player}, que o show vai começar.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Microfonia! Que barulho feio. Alguém desliga esse amplificador, pelo amor do rock!',
    'Caiu do palco! Já fiz isso em noventa e oito. Doeu no orgulho e na guitarra.',
    'Isso não tava no roteiro! A plateia adorou, mas não tava no roteiro.',
    'Corda arrebentada no meio do solo! Acontece com os melhores. Com você acontece mais.',
    'Uuuh! A plateia pediu bis, mas não desse jeito. Levanta e afina esse carro!',
    'Até o meu baterista freava melhor que isso. E ele tocava de olho fechado.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Fim de show! Obrigado, obrigado! A banda de abertura foi ótima, de verdade. Volta amanhã, que eu toco de novo.',
    'Vitória com direito a bis! Vou botar essa corrida no disco ao vivo. Seu nome sai nos créditos, letra pequenininha.',
    'Plateia de pé! Fiz o solo, fiz o bis, fiz a pose. Valeu por abrir meu show. Autógrafo depois, no camarim.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Fui vaiado no meu próprio show. Que noite! Mas respeito: hoje você foi a atração principal. Só hoje.',
    'Perdi. Acontece: em noventa e nove o disco encalhou e eu continuei tocando. Revanche é turnê de volta, me espera.',
    'Você roubou meu palco e minha plateia. Isso merece uma música. Vai se chamar "A Abertura que Virou Atração".',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Primeiro acorde!', 'Largada é igual entrada de show: forte, alta e sem pedir licença 🎸'],
    'Saí que nem riff de abertura: no talo e sem aviso.',
    [['Luzes acesas, cortina aberta!', 'Cortina aberta, luzes no palco!'], 'E a banda de abertura ainda tá afinando, {player}.'],
    'Doze cilindros no primeiro acorde. Isso é que é entrada de atração principal.',
    ['Ouviu isso, {player}?', 'É o público gritando meu nome. Ou o motor. Dá no mesmo.'],
    'Larguei como em noventa e quatro: pulando do amplificador direto pro palco.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} na frente!', 'É a distância entre o palco e a última fileira da plateia.'],
    'Faltam {left} e o show tá só começando. Pega uma água, {player}, senta e curte.',
    [['Cadê a banda de abertura?', 'Sumiu a banda de abertura?'], 'Já foi pro camarim? Ainda tem muito show, {player}.'],
    'Solo de guitarra de {gap}. Nos anos noventa eu fazia solo de dez minutos.',
    ['Essa é a parte do show', 'em que a plateia acende as lanterninhas e canta comigo.'],
    'Já são {gap}. Dá pra fazer uma pausa dramática e voltar pro refrão.',
    ['Faltam {left}.', 'Tempo de sobra pra tocar "Meia-Noite em Quinta Marcha" inteira.'],
    'Meu retrovisor tá igual estádio depois do show: vazio e cheio de lembrança.',
    [['Alô, som! {gap} de vantagem!', 'Microfone ligado: {gap} de folga!'], 'Isso é rock de arena, {player}.'],
    'Vou autografar o asfalto aqui, {player}. Você passa depois e lê.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['Tá, a banda de abertura se empolgou.', 'Acontece. Mas o palco ainda é meu, {player}.'],
    '{gap} atrás? É a parte do show em que eu deixo a plateia sentir saudade.',
    'Faltam {left}. Todo grande show guarda o melhor riff pro final.',
    ['Meu roadie esqueceu de ligar o pedal de distorção.', 'Desculpa esfarrapada? Talvez. Mas tô chegando.'],
    'Calma, Joe. Respira. Lembra de noventa e seis. Agora sobe o volume.',
    [['Você tá roubando meu holofote!', 'Devolve meu holofote!'], 'Isso é coisa de banda de abertura atrevida, {player}.'],
    'Em noventa e sete eu entrei atrasado e fiz o melhor show da turnê. Aguarda.',
    ['Ainda faltam {left}.', 'O bis é sempre maior que o show, {player}.'],
    'Tô atrás de propósito. Entrada triunfal precisa de suspense.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Pergunta séria, {player}:', 'guitarra com distorção ou limpa? Errado. Com distorção.'],
    'Minha Testarossa preta parece capa de disco. Escolhi pela foto, não pelo motor.',
    ['Em noventa e seis a gente ganhou disco de ouro.', 'Tá pendurado na garagem, do lado da jaqueta.', 'Ainda serve. A jaqueta, digo.'],
    'Faltam {left}. Dá tempo de contar da turnê em que o ônibus quebrou três vezes.',
    [['Sabe qual o segredo do rock?', 'Quer saber o segredo do rock?'], 'Volume. Só isso. O resto é detalhe.'],
    'Meu fã-clube ainda se reúne. Somos sete. Seis e a minha tia, mas ela conta.',
    ['Tô compondo uma música agora.', 'Chama "Rainha do Retrovisor".', 'Por enquanto só tem o refrão: "uuuh, retrovisor".'],
    'Regra do meu camarim: toalha preta e água com gás. Rock também é disciplina.',
    ['Sabe por que eu uso óculos escuros à noite?', 'Porque o holofote nunca apaga pra mim, {player}.'],
    'O rádio da Testarossa só toca fita. Minhas fitas. É questão de princípio.',
    [['Meu primeiro amplificador era de segunda mão.', 'Comprei meu primeiro amplificador usado.'], 'Hoje, olha só: doze cilindros de amplificador.'],
    'Uma vez caí do palco e segui tocando deitado. A plateia achou que era ensaiado.',
    ['Ei, {player}, você toca alguma coisa?', 'Não? Então só acelera. Também é música.'],
    'Meu técnico de som diz que meu ouvido já era. Por isso eu acelero mais alto.',
    ['Faltam {left}.', 'Já tô pensando na pose de capa de revista na chegada.'],
    'Guitarra afinada em mi menor e motor afinado no capricho. O resto é improviso.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Licença, banda de abertura!', 'Com licença, abertura!'], 'A atração principal vai passar 🎸'],
    'Passei! Isso foi o solo, {player}. Pode aplaudir.',
    ['Ultrapassagem com pose de capa de disco.', 'Tirei até os óculos da cabeça pra você ver meu olhar.'],
    'Te passei no tempo exato do refrão. Ninguém sincroniza como eu.',
    ['Tchau, {player}!', 'Agora você vê o show do jeito que a plateia vê: de longe.'],
    'Riff aplicado, ultrapassagem feita. Isso aqui é rock, não é corrida.',
    ['Uuuh!', 'Essa vai pro clipe novo, {player}.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Quem deixou a abertura subir no palco principal?', 'Segurança!'],
    'Tá bom, {player}. Toca seu solinho. Depois o palco volta pro dono.',
    [['Roubou meu solo!', 'Isso era o meu solo!'], 'Vou te processar pelos direitos autorais, {player}.'],
    'Meu roadie disse que um dia eu ia ser ultrapassado. Demiti ele. Hoje ele ri.',
    ['Bonito, garoto.', 'Mas uma nota só não faz música. Quero ver o bis.'],
    'Isso doeu igual crítica ruim de revista. Vou transformar em música triste.',
    ['Aproveita o holofote, {player}.', ['O dono do palco já tá voltando.', 'A atração principal volta já.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai! Caí do palco!', 'Tudo bem, plateia, tudo bem! Faz parte do show!'],
    'Bati de leve. Quem viu achou que era coreografia. Era coreografia.',
    [['Corda arrebentada!', 'Estourou uma corda!'], 'Segura aí, {player}, que eu troco e volto pro solo.'],
    'A Testarossa riscada fica com cara de guitarra de turnê. Tem charme.',
    ['Não grava isso, {player}.', 'Meu empresário não pode ver isso de jeito nenhum.'],
    'Microfonia no guard-rail. Que som horrível. Que vergonha de mim mesmo.',
    'Já caí de palco mais alto que esse. Levanto, arrumo o cabelo e sigo o show.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Isso é o meu instrumento!', 'Ninguém encosta na guitarra do artista, {player}!'],
    'Bateu na Testarossa? Ela tem mais história que você, garoto!',
    [['Opa, opa!', 'Ôôô!'], 'Riscou a pintura preta! Era a capa do disco novo!'],
    'Fã que invade o palco eu respeito. Fã que bate no carro, não, {player}.',
    ['Quer briga de bar?', 'Eu tô velho pra isso. Mas a Testarossa não tá.'],
    'Isso foi desafinado, {player}. Totalmente fora do tempo.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Foi mal, {player}!', 'Ops, foi mal!'], 'Roda punk no palco. Faz parte do show 🤘'],
    'Desculpa! Me empolguei no solo e esbarrei na abertura.',
    ['Encostei?', 'Considera um autógrafo de lata. Vale dinheiro, {player}.'],
    'Foi o pedal de distorção. Pisei achando que era o freio. Brincadeira. Quase.',
    ['Opa! Entrei de cotovelo no refrão.', 'Rock de verdade tem contato, {player}.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Dueto, {player}?', 'Tá, mas a primeira voz é minha.'],
    'Faltam {left} e você colado no meu palco. Quer subir? Pede pro segurança.',
    [['Olha a pintura!', 'Cuidado com a Testarossa!'], 'Essa porta já foi capa de revista!'],
    'Lado a lado parece duelo de guitarras. E duelo de guitarra eu sempre ganho.',
    ['Que disputa!', 'Isso vai ser o clímax do disco ao vivo.'],
    'Já dividi palco com banda que tocava mais alto que você. Não assustou.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Hora do último refrão. Todo mundo junto!'],
    'Reta final, {player}. Já tô ouvindo a plateia pedindo bis.',
    ['{gap} de vantagem e a cortina descendo.', 'Obrigado, boa noite, até a próxima turnê!'],
    'Acorde final chegando. Vou ajoelhar no palco igual em noventa e seis.',
    [['Último refrão!', 'Final apoteótico!'], 'Guitarra pra cima, Testarossa na frente, fim de show.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só, {player}!', 'Solo de lado! A Testarossa vai deslizar no ritmo do riff!'],
    '{gap} de folga? Hora do número especial: Testarossa em duas rodas!',
    [['Holofote aqui!', 'Luz no palco!'], 'Vou de lado igual guitarrista deslizando de joelho!'],
    'Faltam {left}. Dá pra fazer o bis em duas rodas. A plateia merece.',
    ['Isso é o que eu chamo de bis:', 'de lado na curva e depois sobre duas rodas! 🤘'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta, {player}!', 'É o refrão: alto, rápido e sem pausa.'],
    'Peguei seu vácuo e passei. Obrigado pela abertura, de verdade.',
    [['Freada tardia de roqueiro!', 'Freei lá no fim, igual nota segurada!'], 'Eu nunca saio do palco antes da hora.'],
    ['Passei na velocidade, {player}.', 'Doze cilindros tocando junto. Uma orquestra.'],
    'Motor no talo, igual amplificador em festival. Te passei no grave.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, {player}!', 'Igual deslizar de joelho no palco 🎸'],
    'Ultrapassagem derrapando. Isso aqui é solo com distorção.',
    [['Soltei a traseira no riff.', 'Joguei a traseira no tempo do riff.'], 'Drift com trilha sonora própria.'],
    ['Viu a fumaça, {player}?', 'Efeito especial de show. Sai caro, mas vale.'],
    'Contraesterço no tempo da bateria. Isso é música, não é corrida.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'A Testarossa ergueu igual guitarra no fim do solo.'],
    'Te passei inclinado, igual guitarrista posando pra capa do disco.',
    [['Plateia, de pé!', 'Todo mundo de pé!'], 'Igual a Testarossa: sobre duas rodas!'],
    ['Ultrapassagem sobre duas rodas, {player}.', 'Isso não tem nem no DVD da turnê.'],
    'Carro empinado, pose de roqueiro e você assistindo. Show completo.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Desafinou meu solo, garoto.'],
    'Pegou meu vácuo e passou. Isso é plágio, {player}.',
    [['Que freada!', 'Que freada atrasada!'], 'Freou depois da atração principal? Atrevido.'],
    ['Passou na velocidade, {player}.', 'Tá bom. Mas velocidade sem estilo é só barulho.'],
    'Pé embaixo e me deixou falando sozinho. Igual show sem plateia.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado pela minha Testarossa?', 'Isso era o meu número, {player}!'],
    'Derrapando na minha frente? Isso é roubar a coreografia do artista.',
    [['Bonito drift, garoto.', 'Bela derrapada, garoto.'], 'Vou te chamar pra abrir a próxima turnê.'],
    ['Saiu deslizando na minha frente, {player}?', 'Quem te ensinou? Foi com o meu disco?'],
    'Me deixou na fumaça. Agora parece show com gelo seco. Sem mim.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Esse era o meu bis, {player}!'],
    'Carro inclinado me passando. Meu empresário vai querer te contratar.',
    [['Uuuh!', 'Opa, opa!'], 'Duas rodas no ar e me passou. A plateia virou a casaca.'],
    ['A plateia gritou mais alto pra você.', 'Em duas rodas, ainda. Isso dói no ego.'],
    'Me passou empinado. Isso é truque de quem quer o meu palco, {player}.',
  ],
};
