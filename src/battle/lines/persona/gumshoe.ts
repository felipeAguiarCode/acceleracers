/**
 * GUMSHOE: Danny Koga, ex-cop turned private eye, camel trench coat, a scar and three days of beard, in a 300ZX the
 * colour of the coat. He narrates his own life like a noir novel in the first person ("a noite cheirava a..."):
 * tired, dry, ironic, living on cold coffee, case files, suspects and rain. The player is "garoto" or "o suspeito",
 * and every duel is one more case for the drawer. Every line of GUMSHOE (R340): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Café frio, pista molhada e um suspeito no retrovisor. Você.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'A noite cheirava a asfalto molhado e café requentado. Aí você apareceu, garoto. Todo caso começa assim.',
    ['Nome: {player}. Ficha: limpa demais.', 'Vinte anos de polícia me ensinaram, garoto: ficha limpa é só ficha mal investigada.'],
    'Meu café esfriou enquanto eu te esperava. Não é a primeira vez que um suspeito me faz isso.',
    ['Abri um arquivo novo hoje.', 'Na etiqueta está escrito {player}. A última página ainda está em branco. Por pouco tempo.'],
    'Saí da polícia com uma cicatriz, um sobretudo e um Z cor de camelo. Só o Z ainda me obedece.',
    [['Chovia na cidade.', 'Chovia, como sempre chove nas minhas histórias.'], 'E no retrovisor, um suspeito com cara de quem acha que vai escapar.'],
    'Já segui gente pior que você por essa estrada, garoto. Todos acabaram numa pasta da minha gaveta.',
    ['Uma pergunta, {player}.', 'Onde você estava hoje às onze da noite?', 'Não responde. Eu já sei: prestes a perder pra mim.'],
    'Um detetive cansado, um café frio e uma pista comprida. Pode vir, suspeito. Eu tenho a noite inteira.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'O suspeito encontrou o guard-rail. Anotei no relatório: "acidente". Por enquanto.',
    'Garoto, já vi cena de crime mais organizada que essa batida.',
    'A noite cheirava a pneu queimado e orgulho ferido. O seu, garoto.',
    'Caso encerrado? Ainda não. Mas a sua corrida, quase.',
    'Derrubei meu café de susto. E olha que eu já vi de tudo nessa cidade.',
    'Isso aí vai pra pasta das provas, suspeito. Com foto e tudo.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Caso encerrado. O suspeito ficou pra trás e o café continua frio. Guarda o arquivo, garoto: tem seu nome na capa.',
    'Vinte anos de polícia e muita chuva me ensinaram: todo suspeito cansa antes do detetive. Até a próxima, garoto.',
    'Mais uma pasta fechada na gaveta. Volta quando quiser, garoto. Eu e meu café frio não saímos daqui.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'O suspeito escapou. Vou escrever no relatório que choveu demais. Ninguém lê relatório mesmo, garoto.',
    'Perdi a pista, o caso e o café. Bom trabalho, garoto. Mas essa pasta continua aberta na minha mesa.',
    'Vinte anos de polícia e um garoto me passa a perna na chuva. A noite tem senso de humor. Eu não.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Saí antes do sinal terminar de piscar.', 'Hábito de quem já correu atrás de muito suspeito.'],
    'Largada limpa. Igual a um flagrante bem dado, garoto.',
    [['A noite começou rápido.', 'O caso começou rápido.'], 'E o suspeito ficou na largada, olhando pro sinal.'],
    'Pisei e o café caiu no banco. Pelo menos agora ele esquentou o estofado.',
    ['Arranquei, {player}.', 'Igual nos velhos tempos de viatura. Só que sem sirene.'],
    'Um bom detetive sai na frente da pista. Literalmente, garoto.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'O suspeito sumiu na neblina. Típico de quem tem algo a esconder.'],
    'Faltam {left}. Já comecei a datilografar o relatório final, garoto.',
    ['Te perdi de vista, garoto.', 'Normalmente é o contrário: eu acho quem some.'],
    'A estrada estava vazia. Só eu, o motor e {gap} de silêncio atrás de mim.',
    [['Daqui de longe, suspeito,', 'Daqui da frente, garoto,'], 'você parece um borrão numa foto de vigilância.'],
    'Faltam {left} e o caso está praticamente resolvido. Só falta a sua assinatura.',
    ['Parei pra pensar na vida.', 'Mesmo assim continuo {gap} na frente. A vida é estranha, garoto.'],
    'Já vi testemunha fugir mais rápido que você, {player}.',
    ['{gap}.', 'Anotei no bloquinho. Vai pra pasta junto com o resto das provas.'],
    'Tô tão na frente que deu tempo de lembrar onde larguei o café. No teto do carro.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'O suspeito está {gap} na frente. Calma, garoto: já segui gente por três estados.',
    ['Faltam {left}.', 'Paciência é a única arma que a polícia me deixou levar.'],
    'Ficar atrás é só vigilância, garoto. Eu chamo isso de trabalho de campo.',
    [['Você corre como quem deve.', 'Você foge como quem deve.'], 'E quem deve, {player}, sempre olha pro retrovisor.'],
    'A chuva embaçou o para-brisa. Desculpa esfarrapada? Talvez. Mas é a minha.',
    ['{gap} atrás.', 'Já resolvi caso com distância maior que essa entre mim e a verdade.'],
    'Todo suspeito acha que escapou. Até a hora em que eu bato na porta.',
    ['Faltam {left}, garoto.', 'Eu sigo o rastro. É o que sobrou de mim.'],
    'Meu Z não é o mais novo da cidade. Igual ao dono. Mas os dois não desistem.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    'A noite cheirava a chuva e gasolina barata. Eu cheirava a café de ontem.',
    ['Uma vez segui um suspeito por seis horas.', 'Ele só tinha esquecido de devolver um livro na biblioteca. Mas eu segui.'],
    'Sabe por que meu café vive frio, garoto? O caso chega antes do primeiro gole.',
    ['Essa cicatriz?', 'Longa história. Envolve uma porta, um gato e um mal-entendido.', 'Não conta pra ninguém.'],
    'Faltam {left}. Dá pra contar por que saí da polícia. Não dá. Fica pra outra vez.',
    [['Meu sobretudo é da cor do carro.', 'O Z é da cor do meu sobretudo.'], 'Ou o contrário. Faz tanto tempo que eu nem lembro mais.'],
    'Minha secretária pediu demissão. Era eu. Agora atendo o telefone com outra voz.',
    ['O escritório fica em cima de uma lavanderia, garoto.', 'Todo caso meu termina com cheiro de amaciante.'],
    ['Todo detetive tem um caso que nunca fechou.', 'O meu é a tampa da garrafa térmica. Vaza há dez anos.'],
    'A chuva parou. Não confio nela. Ela sempre volta quando eu baixo a guarda.',
    ['Pergunta de rotina, {player}:', 'você toma café? Não? Suspeito.'],
    'Gosto de dirigir à noite. De dia, a cidade finge que é inocente.',
    ['Faltam {left}.', 'O suficiente pra um suspeito confessar. Fica à vontade, garoto.'],
    'Ex-polícia, ex-parceiro, ex-dono de um gato. Só o café continua comigo, garoto.',
    ['Meu antigo delegado dizia:', '"Koga, você ainda vai viver de café frio."', 'Ele acertou. Como sempre.'],
    'Tenho uma gaveta só pra quem me ultrapassou. Está vazia, garoto. Por enquanto.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com licença, suspeito.', 'A lei pode ter me aposentado, mas eu ainda te alcanço.'],
    'Passei. Anota aí, garoto: o detetive sempre chega antes do fim do caso.',
    [['Te alcancei.', 'Te peguei.'], 'Vinte anos de perseguição não se esquecem, {player}.'],
    'Ultrapassei como quem entra num escritório sem bater. Educação de ex-polícia.',
    ['Passei, garoto.', 'Agora é você que vai ter que me seguir na chuva.'],
    'Mais uma pista resolvida. A de asfalto, eu digo.',
    ['Tchau, {player}.', 'Te espero na próxima esquina, com um café frio e umas perguntas.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['O suspeito passou.', 'Clássico. Eles sempre fogem quando eu chego perto da verdade.'],
    'Me passou, garoto? Anotei a placa. Anotei tudo.',
    [['Tá certo.', 'Muito bem.'], 'Uma fuga bem planejada. Mas toda fuga deixa rastro, {player}.'],
    'Fui ultrapassado. Vou pôr no relatório como "deixei passar pra observar".',
    ['Me deixou pra trás.', 'Igual minha ex, meu distintivo e meu café quente.'],
    'Pode ir na frente, suspeito. É assim que eu sigo alguém sem levantar suspeita.',
    ['Escapou, garoto.', ['Mas a cidade é pequena.', 'Mas a noite é comprida.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Bati.', 'A noite cheirava a para-choque amassado e vergonha. A minha.'],
    'Guard-rail. Velho conhecido. Me pega toda vez que eu penso demais.',
    [['O café voou no painel.', 'Derrubei o café no painel.'], 'Agora sim o Z ficou com cheiro de escritório.'],
    'Encostei. Nada que um relatório bem escrito não explique.',
    ['Não viu nada, {player}.', 'Testemunha boa é testemunha que esquece.'],
    'Bati num carro parado. Ninguém para no meio da pista sem ter algo a esconder.',
    'Sobretudo amassado, carro amassado. Pelo menos agora combinam de novo.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei!', 'Agressão a detetive particular, {player}. Vou anotar.'],
    'Bateu no meu Z? Isso é prova, garoto. Tem tinta sua na minha porta.',
    [['Opa.', 'Ora, ora.'], 'O suspeito ficou nervoso. Bom sinal. Culpado sempre fica.'],
    'Encostou no carro cor de camelo? Esse amassado vai pra pasta das provas.',
    ['Quer briga, garoto?', 'Já levei trombada de gente maior. Tenho a cicatriz pra provar.'],
    'Isso foi uma confissão, {player}? Porque pareceu uma.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Foi mal, garoto.', 'O pé escorregou. Ou foi o café. Ainda estou investigando.'],
    'Encostei. Velho hábito de fechar suspeito no meio-fio.',
    [['Desculpa.', 'Perdão, suspeito.'], 'A chuva deixa a pista lisa. A minha consciência também.'],
    'Considera isso uma abordagem de rotina, {player}. Documentos, por favor.',
    'Toquei no seu carro? Não lembro. Na delegacia a gente chamava isso de lapso.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Igual numa acareação. Vamos ver quem pisca primeiro.'],
    'Faltam {left} e você colado em mim. Já fiz campana com menos gente perto.',
    [['Olha o retrovisor, garoto.', 'Cuidado com a porta, garoto.'], 'Meu Z não tem seguro desde o divórcio.'],
    'Dá pra sentir o cheiro de nervoso daqui, suspeito.',
    ['Porta com porta.', 'Lembra o meu tempo de viatura. Só falta o rádio chiando.'],
    'Encosta mais um pouco e eu leio os seus direitos, garoto.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Hora de fechar o caso e esquentar esse café.'],
    'Reta final, garoto. O suspeito sempre confessa no último capítulo.',
    ['{gap} de vantagem e o fim chegando.', 'Já escrevi a última linha do relatório.'],
    'Último trecho. A noite cheirava a vitória. E a café frio, claro.',
    [['Quase lá.', 'Falta pouco.'], 'Mais uma pasta pra gaveta, {player}. Com o seu nome na etiqueta.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente.', 'Dá pra subir o Z em duas rodas e ler o jornal lá de cima.'],
    'Velho truque de perseguição: duas rodas e nervo de aço. Olha só, garoto.',
    [['Segura o café.', 'Segura meu café, garoto.'], 'O Z vai ficar em duas rodas.'],
    'Faltam {left}. Tempo de sobra pra um detetive cansado andar em duas rodas.',
    ['Olha, {player}.', 'Ex-polícia empinado em duas rodas. Isso não sai no relatório.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Peguei seu vácuo, garoto.', 'Igual seguir suspeito: colado e sem ele perceber.'],
    'Pé embaixo na reta. O café voou, mas o suspeito ficou pra trás.',
    [['Freei lá no fim.', 'Freada tardia, suspeito.'], 'Coragem de quem já não tem nada a perder.'],
    ['Passei na reta, {player}.', 'O motor é velho, mas tem faro de detetive.'],
    'Marcha reduzida, giro lá em cima e um suspeito no retrovisor. Rotina.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, garoto.', 'Como um detetive entrando pela janela.'],
    'Te deixei na fumaça, suspeito. Agora procura as pistas no meio dela.',
    [['Derrapei e passei.', 'Joguei a traseira e passei.'], 'Na chuva, todo bom detetive anda de lado.'],
    ['Contraesterço, {player}.', 'Aprendi numa perseguição antiga. O outro carro não aprendeu.'],
    'Deslizando no molhado, igual caso arquivado escorregando pra gaveta.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, garoto.', 'Não conta pro meu antigo delegado.'],
    'Te ultrapassei inclinado. O café ficou de pé no porta-copos. Milagre.',
    [['Olha pra cima, suspeito.', 'Olha o meu Z, suspeito.'], 'Isso é um detetive passando sobre duas rodas.'],
    ['Z cor de camelo empinado, {player}.', 'Isso não estava no meu currículo da polícia.'],
    'Passei sobre duas rodas. Ainda dá pra surpreender, mesmo cansado.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, garoto?', 'Anotei a velocidade. Vai pro relatório.'],
    'Pegou meu vácuo e fugiu. Clássico de suspeito.',
    [['Que freada.', 'Freada tardia, hein?'], 'Quem freia tarde assim tem pressa de sumir.'],
    ['Pé embaixo e sumiu, {player}.', 'Mas eu ainda tenho a sua placa.'],
    'Motor mais novo que o meu. E um dono bem mais descansado também.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado pelo detetive?', 'Que audácia, garoto. Gostei. Vai pra ficha.'],
    'Derrapando no meu nariz. A noite cheirava a pneu e insolência.',
    [['Belo drift, suspeito.', 'Bonito drift, suspeito.'], 'Deixou marca no asfalto. Prova pra mim.'],
    ['Me deixou na fumaça, {player}.', 'Igual o último informante que me prometeu um nome.'],
    'Passou deslizando, como suspeito que escorrega da pergunta.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?', 'Vinte anos de polícia e nunca vi um suspeito fugir assim.'],
    'Carro inclinado me passando. Vou precisar de um café mais forte.',
    [['Ora, ora.', 'Essa é nova.'], 'Fuga sobre duas rodas, garoto. Vai pra pasta das esquisitices.'],
    ['Me passou empinado, {player}.', 'Ninguém vai acreditar no meu relatório.'],
    'Duas rodas no chão, duas no ar e uma testemunha cansada. Eu.',
  ],
};
