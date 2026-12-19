/**
 * BANCHO BLAZE: Ryuji Kanzaki, the old-school yankee who leads the back row of Colégio Hamakaze, in a purple Silvia
 * S14. A huge pompadour (o topete), a plaster on the cheek, an embroidered uniform and a code of honour: theatrical,
 * dramatic, protects the weak, never strikes from behind, lives for the launch at the red light and respects a strong
 * rival. Talks honra, orgulho, topete, a turma and the uniform, and drops his classmates in now and then. Every line of
 * BANCHO BLAZE (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Yankee de verdade não foge. Nem do sinal, nem de você.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Penteei o topete por quarenta minutos pra esse duelo. Se você desmanchar ele, {player}, é questão de honra.',
    ['Osu, {player}!', 'Eu sou Ryuji Kanzaki, o bancho do fundão do Colégio Hamakaze.', 'Guarda esse nome. Vai ver ele na tua frente a noite toda.'],
    'O sinal vermelho é meu altar. Quando ele apagar, você vai entender o que é largada de yankee.',
    ['A turma do fundão veio toda pra ver.', ['Até o representante largou a lição de casa pra assistir.', 'Até a Kiara tirou os óculos da cabeça pra assistir.']],
    'Bordei teu nome do lado de dentro do uniforme, {player}. Bancho só borda nome de rival que respeita.',
    ['Regra número um do yankee:', 'nunca atacar pelas costas.', 'Então eu vou te vencer de frente, olhando no olho.'],
    'Topete em pé, Silvia roxo aquecido e honra no peito. Bora, {player}. Hoje não tem recreio.',
    'Ninguém mexe com os mais fracos dessa cidade sem passar por mim. Você não é fraco, então vem com tudo.',
    ['O Mochi trouxe lanche pra torcida.', 'O Tayo tá filmando de cima do skate.', 'Não me faz passar vergonha na frente da turma, {player}.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Levanta, rival! Yankee não comemora com ninguém no chão. Eu espero você sair do guard-rail.',
    'Que pancada! Meu topete até murchou de susto. Respira e volta, que a honra pede revanche.',
    'Ei! Isso aí não conta. Bancho nenhum comemora batida de rival. Arruma esse carro e vem!',
    'Ai, essa doeu até no meu orgulho. Levanta logo, que yankee não ganha de quem tá parado!',
    'Batida feia! Até o Mochi deixou cair o lanche. Tá inteiro? Então engata e volta pro duelo.',
    'Calma! Até eu já deixei o topete no muro do colégio. Honra é levantar, não cair.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Vitória do bancho! Mas você correu com honra, e isso eu respeito. Amanhã, no mesmo sinal vermelho, revanche. Osu!',
    'Ganhei, e o topete nem desmanchou. A turma vai cantar meu nome no pátio. Volta quando quiser, rival. Yankee não foge.',
    'Largada, curva e chegada: tudo meu. Mas não abaixa a cabeça. Quem encara um yankee de frente já tem meu respeito.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi. E perdi de frente, sem desculpa. Isso é honra. Você ganhou o respeito do bancho, rival. Guarda isso no peito.',
    'Meu topete caiu junto com o meu orgulho. Mas yankee não chora em público. Revanche amanhã, mesmo sinal, mesma hora.',
    'Você me venceu limpo. Vou bordar essa derrota no uniforme pra nunca esquecer. Osu, rival. Até a próxima.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Sinal apagou, bancho voou!', 'Largada de yankee, {player}. Isso aqui eu treino desde o primário.'],
    'Larguei no sinal como manda o código. Nem um fio do topete saiu do lugar 👊',
    [['Saí na frente!', 'Larguei primeiro!'], 'Ninguém foge do sinal vermelho, e ninguém sai antes do bancho.'],
    'O Silvia roxo pulou igual a turma quando bate o sinal do recreio.',
    ['Viu essa largada, {player}?', 'Honra de yankee se prova no primeiro metro.'],
    'Vivo pelo sinal vermelho, rival. Quando ele apaga, eu acordo.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, {player}.', 'Não é humilhação. É lição de yankee.'],
    'Já são {gap}. A turma do fundão tá batendo na carteira e gritando meu nome.',
    [['Cadê você, rival?', 'Sumiu do retrovisor, rival?'], 'Yankee não deixa ninguém pra trás. Mas corrida é corrida.'],
    'Faltam {left} e meu topete continua em pé. Sinal de vitória.',
    ['Tô {gap} na frente.', 'Se quiser, eu diminuo. ...Não. O código não deixa entregar corrida.'],
    'O representante de turma ia dar dez com louvor pra essa vantagem.',
    ['{gap}. Isso é orgulho de bancho.', 'Mas não desiste, que yankee gosta de rival teimoso.'],
    'Daqui eu vejo a reta inteira e nenhum farol seu. Volta pra briga, {player}!',
    ['Faltam {left}.', 'Dá até tempo de ajeitar o topete no retrovisor.', 'Pronto. Perfeito.'],
    'Folga de {gap}. Até a Kiara ia baixar os óculos pra ver isso.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['{gap} atrás?', 'Tudo bem. Yankee de verdade gosta de começar por baixo.'],
    'Faltam {left}. Bancho não desiste nem quando toca o sinal da última aula.',
    ['Calma, Ryuji.', 'Respira, ajeita o topete e pisa.'],
    'Tá na frente, {player}? Aproveita. Eu nunca ataco por trás, eu chego do lado.',
    [['Isso não acabou!', 'Ainda não acabou!'], 'O orgulho do fundão tá todo no meu para-choque.'],
    'Meu uniforme bordado não foi feito pra ficar atrás de ninguém. Tô chegando.',
    ['{gap} de diferença.', 'Já tirei nota pior que isso e recuperei no fim do ano.'],
    'A turma tá vendo, rival. Um bancho cai sete vezes e levanta oito.',
    ['Faltam {left}, {player}.', 'Distância de sobra pra virar o jogo com honra.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe quanto gel vai nesse topete?', 'Segredo de yankee. Só digo que é meio pote.'],
    'Meu uniforme tem um dragão bordado nas costas. Três semanas de agulha, sozinho.',
    ['O Mochi me perguntou se eu tava com medo.', 'Eu disse que bancho não sente medo. Sente frio na barriga com honra.'],
    'Ontem defendi um primeiranista no pátio. Hoje defendo o orgulho do Silvia roxo.',
    ['Pergunta séria, {player}:', 'você respeita sinal vermelho?', 'Eu respeito. Fico esperando ele apagar pra voar.'],
    'A diretora já me mandou cortar o topete onze vezes. Onze vezes eu disse não.',
    [['O representante disse que corrida não é coisa de aluno.', 'O Shun disse que corrida não tá no regulamento da escola.'], 'Mas tá lá no muro, assistindo de óculos e tudo.'],
    'Faltam {left}. O fundão inteiro apostou lanche em mim. Não posso decepcionar.',
    ['O Tayo quer que eu aprenda skate.', 'Eu disse que yankee só anda de Silvia.', 'Ele riu. Eu ri também. Honra não tira o bom humor.'],
    'Código do bancho: proteger os fracos, encarar os fortes, nunca fugir de largada.',
    ['A Kiara diz que meu topete é dos anos 80.', 'Eu digo que estilo não tem ano.'],
    'Comprei o Silvia entregando jornal. Cada risco nele é suor de yankee.',
    ['Ei, {player}.', 'Se alguém te perturbar nessa estrada, me avisa.', 'Rival meu ninguém incomoda. Só eu.'],
    'Esse curativo? Caí da escada salvando a pipa de um primeiranista. Valeu a pena.',
    ['Minha mãe passou o uniforme pra hoje.', ['Disse que bancho amassado não impõe respeito.', 'Falou que yankee desarrumado perde a honra.']],
    'O sinal vermelho é o único professor que eu escuto de verdade.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Licença, rival!', 'Te passei pela lateral, olhando no olho. Assim manda o código.'],
    'Passei! E o topete atravessou o vento primeiro.',
    [['Com licença!', 'Abre caminho!'], 'O bancho do Hamakaze tá passando.'],
    ['Tchau, {player}!', 'Agora você só vê o roxo do Silvia e o brilho do meu orgulho.'],
    'Ultrapassagem limpa, sem encostar. Yankee de verdade não empurra ninguém.',
    ['Passei.', 'Não leva pro lado pessoal. É questão de honra.'],
    'Essa vai pro mural do fundão: o dia em que o bancho passou o {player}.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Essa foi bonita, rival.', 'Bancho reconhece talento. Mas não aceita.'],
    'Me passou? Tá bom. Agora eu tenho um motivo de honra pra te caçar.',
    [['Passou?!', 'Opa, passou?!'], 'Meu topete tremeu, {player}. Mas não caiu.'],
    'Respeito, rival. Mas yankee que é yankee devolve em dobro.',
    ['Aproveita a vista.', 'Daqui a pouco o roxo do Silvia volta pro teu retrovisor.'],
    'Essa doeu no orgulho. A turma tá vendo, e eu não vou ficar quieto.',
    ['Você me passou de frente, sem truque.', 'Isso é honra. Agora aguenta a minha.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai! Meu topete!', 'Tá tudo bem, tá tudo bem. O topete tá inteiro.'],
    'Bati de frente, pelo menos. Yankee nunca dá as costas pra nada. Nem pro muro.',
    [['Encostei no muro.', 'Beijei o guard-rail.'], 'A diretora diria que é castigo pelo topete.'],
    'Se alguém da turma perguntar, eu desviei de um gatinho na pista. Com honra.',
    ['Não ri, {player}.', 'Yankee caído ainda é yankee.'],
    'O curativo da bochecha agora tem companhia. Faz parte do uniforme.',
    ['Levantando!', 'Um bancho cai e levanta com o topete mais alto.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Por trás não!', 'Yankee nenhum aceita golpe pelas costas, {player}!'],
    'Bateu no Silvia? Ele é roxo de orgulho, não de pancada!',
    [['Que isso, rival?!', 'Qual é, rival?!'], 'Isso foi sem honra nenhuma.'],
    'Encostou de propósito? Agora é pessoal. O código permite resposta.',
    ['Meu topete balançou.', 'Ninguém balança o topete do bancho e sai sorrindo.'],
    'Amassou o para-choque que a turma pintou pra mim! Vai ter troco, {player}!',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Foi mal, rival!', 'Desculpa, rival!'], 'Não foi pelas costas, juro pela minha honra 🙇'],
    'Encostei? Foi sem querer. Bancho que é bancho pede desculpa olhando no olho.',
    ['Opa.', 'O topete tapou a minha visão por um segundo.'],
    'Considera isso um aperto de mão de yankee, {player}. Forte, mas honesto.',
    ['Desculpa a lataria.', 'Depois a turma do fundão te ajuda a desamassar.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'É assim que yankee gosta: de frente e olho no olho.'],
    'Faltam {left} e você colado na porta. Isso sim é duelo com honra.',
    [['Que disputa!', 'Que briga boa!'], 'Meu coração tá batendo igual tambor de festival.'],
    'Porta com porta. Nenhum dos dois foge. Isso é código de bancho.',
    ['Encosta não, rival.', 'Disputa limpa, que eu respeito quem respeita.'],
    'Tá vendo meu topete pela janela? Ele tá olhando pra você também.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Já tô ouvindo a turma do fundão batendo na carteira.'],
    'Reta final, {player}. {gap} de vantagem e o orgulho intacto.',
    ['{gap} na frente.', 'Bancho não comemora antes da linha, mas já tá quase.'],
    'Último trecho. Ajeita o topete, Ryuji. A chegada merece estilo.',
    [['Quase lá!', 'Tá acabando!'], 'Honra, largada e chegada. Tudo do Hamakaze hoje.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, {player}!', 'Silvia em duas rodas! Topete pro céu!'],
    ['{gap} de folga.', 'Dá pra subir em duas rodas e saudar a turma.'],
    [['Segura, topete!', 'Firme, Silvia!'], 'O roxinho vai ficar sobre duas rodas!'],
    'Faltam {left}. Hora do número que eu ensaiei no pátio da escola: duas rodas!',
    ['Inclinado e com honra!', 'Yankee em duas rodas é tradição do fundão.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta, rival!', 'Igual a largada de sinal vermelho, só que mais longa.'],
    'Peguei teu vácuo e passei. Até o topete agradeceu o vento.',
    [['Freada tardia, {player}!', 'Freei lá no fim, {player}!'], 'Coragem de bancho não freia cedo.'],
    ['Passei na velocidade.', 'Motor gritando igual a turma no pátio.'],
    'Marcha certa, giro no alto e honra no peito. Assim se passa na reta.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, rival!', 'O topete nem se mexeu.'],
    'Silvia derrapando e o bancho sorrindo. Que ultrapassagem bonita, hein?',
    [['Fica com a fumaça, {player}!', 'Leva a fumaça de lembrança, {player}!'], 'É fumaça de orgulho de yankee.'],
    ['Contraesterço na medida!', 'Aprendi no estacionamento do colégio depois da aula.'],
    'Drift com honra: passei do teu lado, olhando no olho.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'O topete raspou no teto, rival!'],
    'Silvia empinado te passando. A turma do fundão vai surtar.',
    [['Segura, dragão bordado!', 'Aguenta, uniforme!'], 'Te passei sobre duas rodas, {player}.'],
    ['Inclinado e passando!', 'Isso é estilo bancho, rival.'],
    'Duas rodas no chão, duas no céu. Honra no ângulo certo, {player}.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Tá bom. Mas a largada foi minha.'],
    'Pegou meu vácuo, {player}? Esperto. Yankee respeita esperteza limpa.',
    [['Que freada!', 'Que freada tardia!'], 'Coragem de yankee. Será que você é do fundão também?'],
    ['Passou na velocidade.', 'O motor do Silvia tá com vergonha de mim.'],
    'Pé embaixo e me deixou pra trás. Meu orgulho ficou parado no acostamento.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado, {player}?', 'Até o meu topete balançou de inveja.'],
    'Derrapou bonito na minha frente. Isso é estilo, rival. Reconheço.',
    [['Que drift!', 'Que derrapada!'], 'A turma do fundão vai querer teu autógrafo.'],
    ['Passou deslizando.', 'Bancho não chora, mas a fumaça arde no olho.'],
    'Me deixou na fumaça. O uniforme vai cheirar a pneu a semana inteira.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Esse era o meu número, rival!'],
    'Carro inclinado me passando. Isso é ousadia de yankee, e eu respeito.',
    [['Opa, opa!', 'Que isso?!'], 'Duas rodas no ar e me passou. Meu topete ficou em pé de susto.'],
    ['Você passou empinado.', 'A turma vai dizer que eu inventei. Mas eu vi.'],
    'Me passou sobre duas rodas. O código manda aplaudir, então: palmas.',
  ],
};
