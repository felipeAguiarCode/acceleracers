/**
 * GOLDEN HOUR: Kiara Miyashiro, queen of Colégio Hamakaze, long dark hair, gold hoops and sunglasses parked on her
 * head, gold RX-7 FC that hunts the slipstream. Confident and teasing, big sister to everyone: protects the younger
 * kids, needles the player with affection, talks looks, shine, the golden hour of the photos and her group of
 * friends (never an app). Calls the player "novato". Every line of GOLDEN HOUR (R340): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Óculos na cabeça e juízo também. Bora, novato.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Oi, novato. Óculos na cabeça, argola no lugar e o FC brilhando. Você até que veio arrumadinho também.',
    ['Então você é o {player}?', 'As meninas disseram que você era rápido.', 'Vamos ver se é rápido ou só bonitinho, novato.'],
    'A hora dourada já passou, novato. Agora é a hora do brilho. E quem brilha aqui sou eu.',
    ['Regra da casa:', 'ninguém mexe com o Daichi nem com o Tayo.', 'Com você eu mexo à vontade, novato.'],
    'Dizem que o Shun anotou seu nome na agenda dele. Isso é elogio, novato. Agora tenta comigo.',
    [['Relaxa, novato.', 'Respira, novato.'], 'Eu não mordo. Só passo na frente e deixo brilho no seu para-brisa.'],
    'Vou ficar no seu vácuo o tempo todo, novato. Você abre o caminho e eu saio bem na foto.',
    ['Ajeita esse cabelo, {player}.', 'Se é pra perder pra mim, pelo menos perde arrumado.'],
    'Trouxe as meninas pra assistir. Elas já escolheram: torcem pra mim, mas acham você fofo.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ai, novato! Tá vivo? Respira, ajeita o cabelo e volta. Ninguém viu. Quase ninguém.',
    'Nossa! Até meus óculos escorregaram da cabeça. Você tá bem? Diz que tá.',
    'Ah, não, novato. Batida sem brilho nenhum. Pelo menos cai com estilo da próxima vez.',
    'Eu riria, mas eu sou a irmã mais velha aqui. Levanta, sacode e volta, novato.',
    'Que look é esse, novato? Guard-rail na lateral não combina com nada.',
    'Opa! As meninas gritaram daqui. De susto, viu? Depois riram, mas foi de susto.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ganhei, novato. Óculos na cabeça, juízo também e troféu na mão. Não fica triste: você foi bem, pra um novato.',
    'Brilhei, né? Foi mal, novato. Vem tomar um sorvete com a gente depois, que eu pago. Irmã mais velha faz isso.',
    'Vitória dourada. As meninas vão comentar a semana inteira. E vão perguntar de você também, viu? Treina e volta.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi? Pra um novato? Tá bom, tá bom, você mereceu. Mas eu continuo sendo a mais bonita da largada.',
    'Você me deixou sem brilho, novato. Respeito. Só não conta pras meninas, que eu tenho uma reputação.',
    'Ganhou de mim e eu nem fiquei brava. Que estranho. Ah, fiquei sim. Revanche na hora dourada de amanhã, novato.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Largada limpa, novato.', 'Nem desarrumou meu cabelo.'],
    'Saí brilhando. Você saiu... bom, você saiu. Já é alguma coisa, novato.',
    [['Tchauzinho, novato!', 'Beijinho, novato!'], 'Te espero lá na frente, com os óculos no lugar.'],
    'Larguei na frente sem nem tirar os óculos da cabeça. Isso é talento.',
    ['Viu isso, {player}?', 'Eu chamo de largada dourada. Patenteada.'],
    'As meninas gritaram tanto na largada que ouvi daqui. Elas me amam, fazer o quê.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, novato.', 'Dá até pra retocar o brilho labial. Mas eu não preciso.'],
    'Faltam {left}. Vem com calma, novato. A irmã mais velha espera na chegada.',
    [['Cadê você, novato?', 'Novato, tá aí?'], 'Meu retrovisor só mostra a estrada e o meu reflexo. Ótima vista.'],
    'Tô tão na frente que já ajeitei os óculos três vezes. Sem pressa nenhuma.',
    ['{player}, uma dica de irmã:', 'quem corre olhando pra mim fica pra trás. Olha pra pista.'],
    'Faltam {left} e o FC brilha mais que as luzes da cidade. Tá vendo daí? Não, né.',
    ['{gap}...', 'É a distância entre um novato e uma rainha. Mais ou menos.'],
    'Se você chegar perto, eu até paro pra uma foto com você, novato. Mas não chega.',
    ['Juro que tô tentando não rir.', 'Tô {gap} na frente. Tá difícil, novato.'],
    'Brilho no capô, argola balançando e você sumido no retrovisor. Noite perfeita.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Que gracinha, o novato na frente. Aproveita, que eu tô no seu vácuo.',
    ['{gap} atrás, novato.', 'Tô só pegando seu vácuo. Você trabalha, eu brilho depois.'],
    'Faltam {left}. Tempo de sobra pra eu passar e ainda acenar.',
    ['Tá se achando, {player}?', 'Pode se achar. Daqui eu tô vendo tudo. E anotando.'],
    'Tá indo bem, novato. Não deixa subir pra cabeça. Lá em cima já tem meus óculos.',
    [['Não acredito.', 'Sério isso?'], 'Atrás de um novato. As meninas não podem saber disso.'],
    ['Faltam {left}.', 'Respira, Kiara. Cabelo no lugar. Agora pisa.'],
    'Tô colada no seu vácuo. Quando eu passar, você vai sentir o vento das argolas.',
    'Fica {gap} na frente mais um pouquinho, novato. É fofo. Depois eu resolvo.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Novato, conselho de irmã:', 'nunca saia sem óculos escuros. Nem de noite. Principalmente de noite.'],
    'Hora dourada é a luz que deixa todo mundo bonito. Eu nem preciso, mas ajuda.',
    ['O Daichi trouxe onigiri pra mim hoje.', 'Eu protejo ele, ele me alimenta. Amizade perfeita.'],
    'O Shun pediu pra eu não te dar dica. Então toma uma: freia menos. Ou não.',
    ['As meninas montaram um placar.', 'Eu tô ganhando de dez a zero. Você ainda nem pontuou, novato.'],
    'Faltam {left}. Meu FC é dourado de fábrica? Mentira. Pintei. Mas ficou lindo.',
    ['Pergunta séria, {player}:', 'argola grande ou argola pequena? Responde certo.'],
    'O Tayo ralou o joelho de novo no intervalo. Fiz o curativo. Enfermeira oficial.',
    [['O Ryuji acha que manda no fundão.', 'O Ryuji jura que manda no fundão.'], 'Quem manda no colégio inteiro sou eu, novato.'],
    'Meus óculos têm nome: Sol. Não é criativo, mas combina comigo.',
    ['Novato, você dorme direito?', 'Corrida de noite pede soninho depois. Fala de irmã mais velha.'],
    'Meu cabelo leva quarenta minutos pra ficar assim. Se ventar, a culpa é sua.',
    ['Contei pras meninas que ia correr com você.', 'Elas perguntaram se você é legal. Ainda tô decidindo.'],
    'Amanhã tem foto da turma. Eu vou no meio, claro. Brilho é questão de posição.',
    ['Novato, faltam {left}.', 'Se você ganhar, te deixo sentar com a gente no intervalo. Se.'],
    'Já defendi o Daichi de três valentões este ano. De você eu não defendo, novato.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Licença, novato.', 'A rainha vai passar.'],
    'Passei e nem desarrumou o cabelo. Anota isso, novato.',
    [['Tchau, novato!', 'Até mais, novato!'], 'Olha o brilho do FC indo embora.'],
    'Obrigada por abrir o caminho, {player}. Você é um amor.',
    ['Desculpa, novato.', 'Mentira, não peço desculpa. Mas foi bonito, né?'],
    'Passei. Argola balançando, óculos no lugar. Tudo dourado.',
    'Fica tranquilo, novato. Te espero na chegada pra te consolar.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei, novato!', 'Quem te deu permissão pra brilhar?'],
    'Me passou? Que atrevido. Gostei. Mas não repete.',
    [['Ah, não!', 'Sério?!'], 'Meus óculos quase caíram da cabeça, {player}!'],
    'Tudo bem, novato. Vai na frente. Eu gosto da vista daqui de trás.',
    ['Bonita ultrapassagem.', 'Não vou dizer isso duas vezes, então guarda bem.'],
    'Que ousadia, novato. As meninas vão adorar você. Eu não. Ainda.',
    'Passou e nem acenou? Devia ter acenado, novato. Fica mais charmoso.',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai! Meu FC!', 'Tá tudo bem. Ainda brilha. Um pouco torto, mas brilha.'],
    'Bati, mas com estilo. Repara que meu cabelo nem saiu do lugar.',
    [['Ninguém viu isso.', 'Isso nunca aconteceu.'], 'Combinado, novato? Combinado.'],
    'Meus óculos voaram pro banco de trás. Eu, batendo assim? Que vergonha.',
    ['Novato, se você contar pras meninas...', '...eu conto que você chorou na largada. Mesmo sem ter chorado.'],
    'Encostei no guard-rail pra ver se ele brilhava. Não brilha. Anotado.',
    'Ai, {player}. Só me dá um segundo. Arrumando argola, óculos e orgulho.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! O dourado é pintura nova!', 'Cuidado, novato!'],
    'Bateu em mim? Que coragem. Que falta de juízo, também.',
    [['Aí não, novato!', 'Na porta não, novato!'], 'Você quase derrubou meus óculos, {player}!'],
    'Encostou no meu FC sem pedir? A irmã mais velha não gostou nada disso.',
    ['Tá bravo, novato?', 'Respira. Ninguém fica bonito com raiva.'],
    'Vou te mandar a conta da pintura dourada, novato. Com juros de irmã.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Ops!', 'Foi carinho, novato. Carinho de irmã.'],
    'Encostei? Desculpa, eu tava olhando meu reflexo no seu vidro.',
    [['Foi mal, {player}.', 'Desculpinha, {player}.'], 'Mas você tava no caminho do meu brilho.'],
    'Foi só um toquinho dourado, novato. Considera um autógrafo.',
    'Ai, desculpa! Ajeitei os óculos e o volante foi junto.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Tão pertinho, novato?', 'Assim as meninas vão achar que a gente é amigo.'],
    'Faltam {left} e você colado em mim. Tá querendo foto, é?',
    [['Porta com porta!', 'Lado a lado, novato!'], 'Repara no brilho da minha argola. Bonita, né?'],
    'Daqui dá pra ver se você tá suando, {player}. Tá. Fofo.',
    ['Faltam {left}.', 'Ou você passa, ou volta pro meu retrovisor. Decide, novato.'],
    'Encosta mais e te empresto meus óculos. Mentira. Ninguém usa meus óculos.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}, novato.', 'Pode ir preparando o aplauso.'],
    'Reta final. As meninas já tão gritando meu nome daqui.',
    ['{gap} de vantagem.', 'Chego primeiro, ajeito o cabelo e ainda te espero, {player}.'],
    'Último trecho e o FC brilhando inteiro. Foto de capa, novato.',
    [['Quase lá.', 'Tá acabando, novato.'], 'Óculos na cabeça, juízo também e vitória no bolso.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente, novato.', 'Hora de deslizar. De lado, como numa foto de revista.'],
    'Olha o FC de lado, novato. Brilho dourado na fumaça. Lindo, né?',
    [['Segura, óculos!', 'Fica aí, óculos!'], 'Vou fazer um drift só pra você ver.'],
    ['Faltam {left}.', 'Dá tempo de ir de lado umas três vezes. Assiste, novato.'],
    'Hora dourada, versão noite: eu de lado e você aplaudindo, {player}.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Obrigada pelo vácuo, novato.', 'Você abriu o caminho e eu passei brilhando.'],
    'Fiquei no seu vácuo a reta inteira. Depois foi só sair e acenar.',
    [['Freei depois de você, novato.', 'Freei mais tarde, novato.'], 'E ainda deu tempo de ajeitar os óculos.'],
    ['Reta boa, {player}.', 'Pra mim, claro. Pé embaixo e tchau.'],
    'Motor rotativo, pé embaixo e argola balançando. Te passei com tudo.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, novato.', 'Repara na fumaça dourada. Eu que escolhi a cor.'],
    'Derrapei bonito e te passei. Nem uma mecha fora do lugar.',
    [['Drift com brilho.', 'Drift dourado.'], 'Te passei assim, {player}. Pode copiar.'],
    ['Fumaça no seu vidro, novato.', 'Desculpa. Na verdade, não.'],
    'Passei deslizando, óculos firmes na cabeça. Talento puro.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, novato.', 'Não é minha especialidade, mas fiquei linda.'],
    'O FC inclinado e eu te passando. As meninas vão pedir bis.',
    [['Em duas rodas!', 'Sobre duas rodas!'], 'Segura, óculos! Te passei, novato.'],
    ['De pé num lado só, {player}.', 'Igual eu na fila da cantina esperando as meninas.'],
    'Empinada, argola pendurada e você ficando pra trás. Que noite.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Eu deixei. É estratégia: agora eu pego o seu vácuo.'],
    'Que freada, novato. Arriscada. Charmosa. Irritante.',
    [['Pé embaixo, hein?', 'Acelerando tudo, hein?'], 'Assim você bagunça meu cabelo, {player}.'],
    ['Mais motor que eu, novato?', 'Aproveita, porque eu tô logo atrás, colada em você.'],
    'Passou na velocidade e nem me deu tchau. Mal-educado, novato.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim, novato?', 'Que exibido. Gostei.'],
    'Derrapando na minha frente? Meus óculos ficaram cheios de fumaça.',
    [['Que drift, novato!', 'Bonito esse drift!'], 'Quase tão bonito quanto os meus. Quase.'],
    ['Me passou deslizando, {player}.', 'As meninas gritaram. Pra você. Que traição.'],
    'Contraesterço bonito, novato. Não se acostuma com elogio.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Duas rodas, novato?', 'Exibido. Lindo, mas exibido.'],
    'Me passou inclinado e ainda roubou meu brilho. Que petulância.',
    [['Ei, empinado!', 'Olha o empinado!'], 'Volta aqui e me ensina isso, {player}.'],
    ['Você passou sobre duas rodas.', 'Vou ter que admitir isso pras meninas. Que vergonha.'],
    'Carro de pé me passando e eu de óculos na cabeça só olhando.',
  ],
};
