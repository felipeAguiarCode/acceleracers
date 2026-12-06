/**
 * KID SCRATCH: Tayo Ishikawa, skater and street dancer of Colégio Hamakaze, braids, a fresh bandage on his cheek and
 * a knee always scraped. He built his orange Sileighty out of two dead cars and throws it sideways at every corner.
 * Loud, fearless hype man in street slang (never a swear word): tricks, falls, bandages, the board, "bora ralar".
 * Respects anyone who beats him. Every line of KID SCRATCH (R340): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Curativo novo, pneu velho. Bora ralar o asfalto!';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Salve, {player}! Curativo novo na bochecha, pneu careca e zero medo. Bora ralar esse asfalto, mano!',
    ['E aí, mano!', 'Montei esse Sileighty com dois carros mortos do ferro-velho.', 'Hoje ele ressuscita, tá ligado?'],
    'Caí de skate três vezes hoje. Ralei o cotovelo, o joelho e o orgulho. Tô aquecido, bora!',
    ['Ó o curativo novo na bochecha!', 'Ganhei num corrimão ontem. Hoje é dia de ganhar troféu, não curativo!'],
    'Mano, eu faço curva de lado igual faço manobra no skate: sem freio e gritando. Se prepara!',
    [['Tá ligado o que é ralar?', 'Sabe o que é ralar, mano?'], 'É cair, levantar e cair de novo rindo. Hoje quem rala é você!'],
    'A Kiara fez meu curativo e mandou eu não fazer besteira. Mano, eu só faço besteira bonita!',
    ['Pneu careca, solda aparente, para-choque de outra cor.', 'É feio? É. É brabo? Muito!', 'Bora, {player}!'],
    'O Daichi trouxe onigiri e o Shun trouxe o regulamento. Eu trouxe barulho. Partiu!',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'IIIIH, ralou bonito, mano! Nota sete pela queda! Levanta que eu te empresto um curativo!',
    'Isso aí eu chamo de tombo de corrimão! Tá inteiro? Então bora que bora!',
    'Caiu, ralou, levanta! Lei da rua, mano! Eu caio todo dia e olha eu aqui!',
    'Uuuuh! Sinistro! Já vi skatista cair assim, mas carro é a primeira vez!',
    'Calma, mano! Tem curativo de dinossauro no porta-luvas! Te jogo um!',
    'Deu ruim, mano! Mas o tombo foi brabo, isso eu respeito! Levanta e volta!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'GANHEI, MANO! Dois carros mortos e um curativo novo contra você! Foi irado! Bora de novo amanhã?',
    'É nóis! Ralei a lateral, ralei o pneu e ralei você! Valeu pelo rolê, mano. Tu é brabo também, tá ligado?',
    'Vitória do ferro-velho! Vou pintar essa no shape do meu skate. Valeu pela corrida, mano, foi muito sinistro!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi! Mas foi irado, mano! Respeito total: quem ganha de mim ganha minha amizade. Me ensina aquela curva?',
    'Tu ralou o asfalto melhor que eu, mano. Respeito! Vou colar um curativo no orgulho e voltar amanhã.',
    'Caí feio dessa vez, mas skatista de verdade levanta rindo. Tu é brabo! Revanche amanhã, combinado?',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['PARTIUUU!', 'Larguei igual pulando escada de skate!'],
    'Saí cantando pneu, mano! Os dois carros mortos acordaram!',
    [['BORAAA!', 'VAMBORA!'], 'Larguei na frente, {player}! Segura essa!'],
    'Larguei rindo! Quando eu rio, dá certo. Ou dá muito errado. Hoje deu certo!',
    ['Viu essa largada, mano?', 'Ollie de quatro rodas! Tô inventando agora!'],
    'Arranquei tão forte que o curativo da bochecha descolou. Vale a pena!',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} na frente, mano!', 'Tô deslizando sozinho aqui, cadê a galera?'],
    'Faltam {left}! Bora que o Sileighty tá voando, mano!',
    [['Cadê tu, {player}?', 'Ô {player}, sumiu?'], 'Tô dançando no meio da pista aqui, mano! De lado!'],
    'Tô tão na frente que dava pra descer, dar um ollie e voltar pro carro!',
    ['Mano, olha o retrovisor:', 'só tem a fumaça do meu pneu e você lá longe!'],
    'Faltam {left} e eu ainda nem ralei nada hoje! Isso é recorde, mano!',
    ['{gap}!!', 'Isso é maior que o maior gap que eu já pulei de skate!'],
    'Pneu velho, curativo novo e liderança! Que noite, mano!',
    ['Ei, {player}!', 'Quer que eu te espere? Brincadeira, quem espera é ponto de ônibus!'],
    'Já tô fazendo coreografia no volante de tão na frente. Passinho de lado!',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma que eu tô chegando, mano! Skatista não desiste, levanta e vai!',
    ['{gap} atrás?', 'Suave! Já caí de lugar mais alto que isso!'],
    'Faltam {left}! Dá tempo de ralar, levantar e passar!',
    ['Tu tá voando, {player}!', 'Respeito, mano! Mas eu tô colando!'],
    'Esse Sileighty é feito de dois carros mortos. Às vezes um deles cochila, mano!',
    [['Deu ruim aqui!', 'Ih, tô atrás!'], 'Relaxa, eu adoro uma virada! Quanto pior a queda, melhor a volta!'],
    ['Faltam {left}, mano.', 'Curativo no lugar, pé no fundo e grito na garganta. Bora!'],
    'Tá na frente? Da hora! Vou aprender contigo e depois te passo, tá ligado?',
    'Tô {gap} atrás mas tô de lado em toda curva. Isso é estilo, mano!',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Mano, sabe quantos curativos eu uso por semana?', 'Vinte. Comprei uma caixa de cem. De dinossauro.'],
    'Meu carro é a frente de um e a traseira de outro. Tem duas personalidades, mano!',
    ['Ontem tentei um kickflip no corrimão da escola.', 'Ralei tudo. O Shun me deu advertência. Valeu a pena!'],
    'O Daichi tá aprendendo skate comigo. Ele cai e pede desculpa pro chão. Fofo!',
    ['Faltam {left}!', 'Dá tempo de eu te mostrar meu passinho novo? Não? Depois então!'],
    'A Kiara é a irmã mais velha da turma. Briga comigo e depois faz meu curativo.',
    [['O Ryuji e eu disputamos quem tem mais curativo.', 'Eu e o Ryuji temos um placar de curativos.'], 'Eu tô ganhando por três. Hoje pode virar quatro!'],
    'O pneu traseiro tá careca de tanto ralar. Pneu velho é pneu com história, mano!',
    ['Pergunta, {player}:', 'tu anda de skate? Não? Vou te ensinar. Primeira aula: cair.'],
    'Eu danço na praça toda sexta. Hoje a pista é minha pista de dança, mano!',
    ['Mano, ralei o joelho dançando ontem.', 'Dançando! Nem foi no skate! Eu sou um talento!'],
    'Achei o capô no ferro-velho, embaixo de uma geladeira. História real!',
    ['Sabe por que o carro é laranja?', 'Era a única tinta que sobrou na garagem do meu tio. Ficou brabo!'],
    'Meu skate tem mais adesivo que o carro. E o carro tem mais solda que o skate.',
    ['Ainda faltam {left}, mano.', 'Tô suando igual depois de três horas de pista de skate!'],
    'Na escola me chamam de Kid Scratch porque eu vivo arranhado. Tô honrando o nome!',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Licença, mano!', 'Passando com estilo!'],
    'Te passei, {player}! Isso foi melhor que acertar manobra de primeira!',
    [['UHUUUL!', 'IRADO!'], 'Passei, mano! Tô gritando sozinho aqui dentro!'],
    'Passei! Agora tu vê de perto meu para-choque de outra cor. Bonito, né?',
    ['Foi mal, mano!', 'Mentira, foi bom demais!'],
    'Passei raspando! Ralei só um pouquinho a lateral. Coisa nossa!',
    'Tchau, {player}! Te vejo na chegada pra fazer um toca-aqui!',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Uuuuh, que passada!', 'Respeito, mano! Respeito total!'],
    'Me passou? Da hora! Agora deixa eu tentar de volta!',
    [['Eita!', 'Caramba!'], 'Tu passou tão perto que meu curativo arrepiou, {player}!'],
    'Tudo bem, mano! Quem cai levanta e quem é passado passa de volta!',
    ['Passou bonito, mano.', 'Vou copiar esse movimento. Com crédito, claro!'],
    'Me passou, mas eu ainda tô de lado e com estilo. Empate moral!',
    'Ih, me passaram! Que vergonha! Brincadeira, eu não tenho vergonha, mano!',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['RALEI!', 'Tô bem! Tô bem! Só mais um curativo pra coleção!'],
    'Mano, beijei o guard-rail! O carro morto quase morreu de novo!',
    [['Caí!', 'Deu ruim!'], 'Mas olha, foi uma queda bonita, vai! Nota oito!'],
    'Bati de lado! Pelo menos tava fazendo drift, isso conta ponto!',
    ['Ai, {player}...', 'Ralei a lateral inteira. Vou chamar de pintura personalizada!'],
    'Tombo dos brabos! Mas eu levanto. Sempre levanto. Lei do skate, mano!',
    'O para-choque caiu? Tranquilo, ele já era de outro carro mesmo!',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei, mano!', 'Bateu no meu Sileighty! Ele já morreu duas vezes, tem dó!'],
    'Opa! Tu me ralou! Isso foi falta, mano! Mas foi falta estilosa!',
    [['Ô, ô, ô!', 'Ei, ei, ei!'], 'Cuidado aí, {player}! A solda dessa porta é nova!'],
    'Bateu de propósito? Tá querendo uma batalha de dança depois? Aceito!',
    ['Tá bom, mano.', 'Tu me deu um ralado. Eu vou te dar uma ultrapassagem!'],
    'Mano, meu carro é de ferro-velho, mas tem sentimento!',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Foi mal, mano!', 'Foi o carro! Ele tem personalidade dupla!'],
    'Encostei? Foi sem querer! Quer dizer, foi meio sem querer!',
    [['Ops, {player}!', 'Desculpa, {player}!'], 'Achei que dava pra passar de lado. Quase deu!'],
    'Toca-aqui de lata, mano! Isso é amizade de rua!',
    'Ralei você sem querer! Te devo um curativo, mano!',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, mano!', 'Isso é tipo batalha de dança! Bora!'],
    'Faltam {left} e tu grudado em mim! Que rolê sinistro!',
    [['Porta com porta!', 'Colado!'], 'Cuidado que meu retrovisor é preso com fita, {player}!'],
    'Tão perto que dá pra fazer toca-aqui pela janela! Bora?',
    ['Faltam {left}, mano!', 'Quem piscar primeiro rala!'],
    'Que disputa, mano! Meu coração tá igual quando eu desço ladeira de skate!',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}!', 'Tô sentindo o cheiro da vitória e de pneu queimado!'],
    'Reta final, mano! Os dois carros mortos tão vivíssimos!',
    ['{gap} de vantagem!', 'Já tô ensaiando a dança da vitória, {player}!'],
    'Último trecho! Se eu ganhar, faço um curativo comemorativo dourado!',
    [['Quase lá!', 'Tá acabando, mano!'], 'Bora que bora, Sileighty! Só mais um pouquinho!'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente!', 'Hora do show: de lado até o fim da curva!'],
    'Olha isso, mano! Sileighty em duas rodas! Tipo manual de skate!',
    [['Segura, curativo!', 'Firme, curativo!'], 'Vou deslizar de lado e acenar ao mesmo tempo!'],
    ['Faltam {left}.', 'Dá tempo de fazer drift, subir em duas rodas e ainda rir!'],
    'Mano, tô de lado, tô gritando e tô amando! Assiste aí, {player}!',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta, mano!', 'Pé embaixo igual descendo ladeira de skate!'],
    'Peguei teu vácuo e saí voando! Valeu pela carona, mano!',
    [['Freei no último segundo!', 'Freada de doido, mano!'], 'Quase ralei, mas passei!'],
    ['Motor de carro morto, {player}!', 'E mesmo assim te passou! Ressuscitou!'],
    'Acelerei tudo e passei rindo! O motor do ferro-velho tá feliz, mano!',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, mano!', 'Do jeito que eu gosto!'],
    'Derrapei, gritei e passei! Tudo ao mesmo tempo!',
    [['Fumaça na tua cara!', 'Engole essa fumaça, mano!'], 'Desculpa, é carinho de skatista!'],
    ['Drift de ferro-velho, {player}!', 'Feio, mas eficiente!'],
    'Passei deslizando, igual skate no corrimão!',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Manual de carro, mano!'],
    'Sileighty empinado te passando! Ninguém acredita!',
    [['Em duas rodas!', 'Sobre duas rodas!'], 'Te passei, {player}! Grita comigo!'],
    ['Inclinado e rindo, mano!', 'Isso foi manobra de campeonato!'],
    'Fiquei de pé num lado só e passei! Melhor que qualquer manobra!',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Respeito, mano! Que motor!'],
    'Pegou meu vácuo? Malandro! Da hora!',
    [['Que freada, mano!', 'Que freada tardia, mano!'], 'Coragem de quem nunca caiu de skate!'],
    ['Pé embaixo, hein, {player}?', 'Tu tá voando! Respeito total!'],
    'Passou na velocidade e eu fiquei aqui de lado. Cada um com seu estilo!',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado, mano?', 'Isso é meu estilo! Tu tá me copiando!'],
    'Derrapou na minha frente? Sinistro! Me ensina?',
    [['Que drift, mano!', 'Drift brabo, mano!'], 'Respeito, {player}!'],
    ['Me passou deslizando!', 'Mano, tu é dos meus!'],
    'Quanta fumaça! Agora tô dirigindo no nevoeiro, mano!',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Duas rodas, mano?!', 'Tu andou de manual com um carro! Irado!'],
    'Me passou empinado! Isso vai pro meu caderno de manobras!',
    [['Eita, inclinado!', 'Olha o inclinado!'], 'Tu é doido, {player}! Gostei!'],
    ['Passou sobre duas rodas!', 'Mano, eu ralaria o carro inteiro tentando isso!'],
    'Carro de pé me passando? Mano, eu tô arrepiado!',
  ],
};
