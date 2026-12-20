/**
 * TROUBLE & DOUBLE: Kai and Jin, two in one lime Mitsubishi Eclipse GS-T, expelled from school for bullying. They treat the
 * player like the kid they always picked on: nicknames (lanterninha, café com leite, bebê chorão, novato, o lerdo da
 * turma), laughing at every slip, filming it for the class group, fake kindness then laughter, the player's car a toy.
 * They talk over each other (KAI: / JIN:). The sting is condescension about the race, never hate: no slurs, nothing
 * about who the player is or looks like. Every line of TROUBLE & DOUBLE (R261): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'KAI: Chegou o lanterninha! JIN: Pega o lanche dele!';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'KAI: olha, chegou o novato! JIN: pega o lanche dele, Kai, que hoje ele não vai precisar kkkk',
    ['JIN: e aí, {player}, lembra da gente?', 'KAI: a gente foi expulso por zoar gente igual você', 'JIN: e hoje a aula é de graça kkkk'],
    'KAI: tu é o último escolhido na educação física. JIN: e hoje nem a gente te escolheu kkk',
    ['KAI: tá tremendo, {player}?', 'JIN: deixa ele, Kai, daqui a pouco ele vai chorar pra mamãe', 'KAI: KKKKKK já tô gravando'],
    'JIN: que carrinho fofo, {player}. veio de brinde no lanche? KAI: com pilha e tudo kkkk',
    ['KAI: atenção, turma!', 'JIN: o café com leite vai correr com os grandes hoje', 'KAI: palmas pra ele kkkkk'],
    'KAI: a diretora expulsou a gente. JIN: e agora quem leva bronca é você, lanterninha!',
    ['JIN: sério, boa sorte, {player}', 'KAI: de coração mesmo', 'JIN: ...KKKKKKK mentira'],
    'KAI: criei um grupo novo: "{player} perdendo". JIN: a sala inteira já entrou kkkk',
    'JIN: chega mais, bebê chorão. KAI: trouxe a chupeta? a gente segura pra você kkkk',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'KAI: GRAVEI! JIN: manda pro grupo da sala! KAI: já mandei, o lerdo da turma bateu kkkk',
    'JIN: bateu sozinho, bebê chorão? KAI: vai chorar pra mamãe agora? KKKKK',
    'KAI: acabou a pilha do carrinho! JIN: KKKKKK alguém dá corda nele!',
    'JIN: ai, coitadinho, se machucou? KAI: ...KKKKKK mentira, foi lindo!',
    'KAI: nota zero, lanterninha! JIN: repetiu de ano na pista também kkkk',
    'KAI: até o guard-rail tá rindo de você! JIN: põe no grupo com música triste kkkk',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'KAI: GANHAMOS! JIN: claro, né. KAI: volta pro parquinho, café com leite, que aqui é coisa de gente grande kkkk',
    'JIN: a gente foi expulso e mesmo assim te deu aula. KAI: e a sala inteira viu no grupo kkkkk',
    'KAI: tadinho, quer um abraço? JIN: não dá abraço não, ele vai chorar! KAI: KKKKKK último de novo, lanterninha!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'KAI: foi sorte! JIN: foi culpa do Kai! KAI: tanto faz, ganhou de um Eclipse barato. quer medalha de papelão? kkk',
    'JIN: ninguém vai ficar sabendo disso. KAI: apaga o vídeo do grupo, apaga! JIN: revanche amanhã, novato!',
    'KAI: tá, ganhou. JIN: mas continua sendo o último escolhido. KAI: amanhã a gente zoa de novo, viu? kkk',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['KAI: LARGAMOS!', 'JIN: e o lerdo da turma ainda tá esperando o sinal kkkk'],
    'JIN: largada perfeita. aprende, café com leite 😎',
    [['KAI: FUIIII', 'KAI: TCHAUUU', 'KAI: VAZAMOS'], 'JIN: o {player} travou igual em apresentação de trabalho kkkk'],
    'KAI: tô filmando tua largada, {player}. vai pro grupo da sala com zoom kkkk',
    ['JIN: saiu atrás de novo, novato?', 'KAI: ele sempre sai atrás', 'JIN: na fila da cantina também kkkk'],
    ['KAI: pisa, Jin!', 'JIN: já pisei!', 'KAI: olha o bebê chorão lá atrás, tadinho kkkk'],
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['KAI: cadê o lanterninha?', 'JIN: sumiu, Kai', 'KAI: deve tá chorando no acostamento KKKKK', 'JIN: KKKKKKK'],
    ['JIN: {gap} de vantagem', 'KAI: é a distância entre a gente e o café com leite kkkk'],
    'KAI: gravei o retrovisor vazio pro grupo. legenda: "cadê o novato?" kkk',
    [['KAI: alô, {player}?', 'KAI: ô {player}, tá aí?'], 'JIN: deve ter ido chorar pra mamãe kkkk', 'KAI: KKKKKKK'],
    ['JIN: faltam {left}', 'KAI: e o bebê chorão nem apareceu no espelho', 'JIN: a chupeta caiu no tapete, só pode kkkk'],
    'JIN: dá pra parar, comer teu lanche e voltar, {player}. tu nem chega kkkk',
    ['KAI: ei, quer que a gente espere?', 'JIN: espera nada', 'KAI: KKKKK ele achou que era sério'],
    'JIN: {gap} na frente. tu é o lerdo da turma até de carro, hein?',
    ['JIN: Kai, conta pra ele', 'KAI: conta o quê?', 'JIN: que ninguém escolhia ele nem pra goleiro', 'KAI: KKKKKKK'],
    'KAI: vou mandar áudio pro {player} só rindo. trinta segundos de risada kkkk',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['KAI: o lanterninha tá na FRENTE?', 'JIN: deixa ele brincar um pouquinho', 'KAI: é, deixa o neném se divertir kkk'],
    'JIN: aproveita, {player}. é a única vez que tu vai ser escolhido primeiro',
    ['KAI: {gap}?? para de se achar, novato', 'JIN: a gente tá deixando. dó de criança 😇'],
    'KAI: filmando o antes, {player}. depois que a gente passar, vira meme kkk',
    [['KAI: relaxa, Jin', 'KAI: calma, Jin'], 'JIN: faltam {left}. dá tempo de humilhar com calma 😤'],
    ['JIN: o café com leite tá na frente', 'KAI: café com leite não conta ponto', 'JIN: então a gente tá ganhando kkk'],
    'KAI: bebê chorão na frente é fofo. pena que dura pouco kkkk',
    ['JIN: ele tá olhando o retrovisor', 'KAI: tá tremendo, coitado', 'JIN: chegando, {player}... chegandooo'],
    'JIN: segura teu lanche, novato, que a gente tá chegando 😤',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['KAI: ei, {player}, sabe por que a gente foi expulso?', 'JIN: por zoar gente igual você', 'KAI: e não aprendemos nada kkkk'],
    'JIN: o grupo da sala já tem 40 figurinhas tuas. o Kai faz uma por curva',
    ['KAI: pergunta séria', 'JIN: lá vem', 'KAI: tu já foi escolhido primeiro pra alguma coisa?', 'JIN: KKKKKK'],
    'KAI: tua mãe sabe que tu saiu sem casaquinho, {player}?',
    ['JIN: o Kai quer saber teu apelido', 'KAI: já dei um', 'JIN: qual?', 'KAI: lanterninha kkkkk'],
    'JIN: que gracinha teu carrinho. dá corda ou é de pilha? kkk',
    ['KAI: lembra do recreio, Jin?', 'JIN: a gente pegava o lanche dos novatos', 'KAI: e hoje pegamos a corrida do {player} kkk'],
    'KAI: faltam {left} e tu ainda não chorou. tô até orgulhoso, neném 😇',
    ['JIN: ei, {player}, tu tá indo muito bem', 'KAI: muito bem mesmo, sério', 'JIN: ...pra um café com leite KKKKK'],
    'JIN: a mãe do Kai ainda acha que ele estuda. nem a escola quer ele de volta kkk',
    ['KAI: aposta?', 'JIN: quem perder lava o Eclipse', 'KAI: com a escova de dente do {player} kkkk'],
    'KAI: tô editando teu vídeo com trilha de novela triste. ficou lindo kkkk',
    ['JIN: lembra a educação física?', 'KAI: o {player} era o último escolhido', 'JIN: e ainda ficava no banco kkkk'],
    'JIN: o rádio só toca música infantil. o Kai botou pra tu se sentir em casa kkk',
    ['KAI: {player} responde aí', 'KAI: tá digitando?', 'JIN: deixa, ele tá ocupado perdendo kkkk'],
    'KAI: trabalho novo no grupo: "como perder pra dois expulsos", por {player}',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['KAI: PASSAMOS', 'KAI: FUIII', 'KAI: LICENÇAAA'], 'JIN: tchau, lanterninha! volta pro teu lugar, lá no fundo kkk'],
    'JIN: passamos e o Kai deu tchauzinho pela janela. tu viu, neném? 👋',
    ['KAI: gravei!', 'JIN: manda pro grupo da sala', 'KAI: legenda: "o novato levou chapéu" kkkk'],
    'KAI: com licença, café com leite. adulto passando 😎',
    ['JIN: ei, {player}', 'KAI: tua vaga na frente', 'JIN: a gente pegou. igual teu lanche kkkk'],
    'JIN: foi mal, {player}... MENTIRA, foi ótimo KKKKK',
    ['KAI: viu como é fácil?', 'JIN: pra gente é', 'KAI: pro bebê chorão nem tanto kkk'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['KAI: EI', 'JIN: o novato passou??', 'KAI: deixei, foi dó de criança 😇'],
    'JIN: o Kai tava gravando e esqueceu de avisar. não conta, lanterninha!',
    [['KAI: não vale!', 'KAI: falta!', 'KAI: roubou!'], 'JIN: vou contar pra professora, {player} kkk'],
    'KAI: aproveita a frente, bebê. vai durar menos que teu lanche no recreio kkk',
    ['JIN: tá, foi bonitinho', 'KAI: não elogia o café com leite!', 'JIN: foi BONITINHO, tipo desenho de criança'],
    'JIN: passou? que fofo. vou colar uma estrelinha no teu caderno ⭐',
    ['KAI: VOLTA AQUI', 'JIN: deixa, Kai, a gente pega ele já já', 'KAI: igual no pega-pega do recreio kkk'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['KAI: AI', 'JIN: foi o guard-rail!', 'KAI: se rir, {player}, vai pro grupo da sala!'],
    'JIN: batemos de propósito. era pra tu achar que tinha chance kkk',
    [['KAI: tá tudo bem', 'KAI: tudo sob controle'], 'JIN: menos o para-choque', 'KAI: apaga o vídeo, Jin. APAGA'],
    ['JIN: Kai', 'KAI: oi', 'JIN: tu puxou o freio de mão pra gravar?', 'KAI: ...talvez'],
    'KAI: relaxa, café com leite. a gente bate e ainda é melhor que você kkk',
    ['JIN: ninguém fala nada', 'KAI: principalmente o lanterninha', 'JIN: é, lanterninha, fica quietinho'],
    'KAI: era manobra ensaiada. o bebê chorão nunca vai entender kkk',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['KAI: EI!!', 'JIN: o neném bateu na gente??', 'KAI: vou contar pra tua mãe, {player}!!'],
    'JIN: bateu no Eclipse? ai, que medo, o café com leite ficou bravinho kkk',
    [['KAI: vai ter troco', 'KAI: isso vai ter volta'], 'JIN: em dobro, lanterninha 😤'],
    ['JIN: o Kai derrubou o celular', 'KAI: PERDI O VÍDEO DO {player} TREMENDO', 'JIN: agora é guerra, novato'],
    'KAI: bateu igual criança no carrinho de bate-bate. que gracinha kkk',
    ['JIN: tá nervosinho, {player}?', 'KAI: respira, neném. respira kkkk'],
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['KAI: foi mal 😇', 'KAI: ops 😇', 'KAI: sem querer 😇'], 'JIN: foi querendo sim, novato kkkk'],
    'JIN: só um toquinho pra tu lembrar quem manda na sala, {player} 😎',
    ['KAI: encostamos?', 'JIN: encostamos', 'KAI: o carrinho de brinquedo amassou?', 'JIN: KKKKKK'],
    'KAI: deixei um autógrafo amarelo no teu brinquedo. guarda de lembrança kkk',
    ['JIN: desculpa, {player}', 'KAI: não pede desculpa pro café com leite!', 'JIN: retiro, retiro kkkk'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['KAI: tá grudado, {player}?', 'JIN: quer ser nosso amigo? KKKK não dá'],
    'JIN: porta com porta com a gente? o novato tá corajoso hoje, hein',
    [['KAI: sorri pro vídeo!', 'KAI: olha pra câmera!'], 'JIN: a sala inteira quer ver o medinho de perto kkk'],
    'KAI: faltam {left} e tu não larga a gente. carente, né, lanterninha?',
    ['JIN: Kai, ele tá do lado', 'KAI: tô vendo', 'JIN: faz careta pra ele', 'KAI: já fiz, ele quase chorou kkkk'],
    'JIN: colado assim parece que tá pedindo cola na prova kkk',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['KAI: faltam {left}!!', 'JIN: já pode ensaiar o choro, bebê kkkk'],
    'JIN: {gap} na frente na reta final. o lanterninha honrando o apelido kkk',
    [['KAI: ACABOU', 'KAI: JÁ ERA', 'KAI: É NOSSA'], 'JIN: calma, ainda não cruzamos', 'KAI: o {player} já desistiu, olha ele kkk'],
    ['JIN: {player}, sorri', 'KAI: vou tirar foto da chegada com o lerdo no fundo kkk'],
    'KAI: passa teu lanche, novato. quem perde paga o nosso 🍔',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['KAI: olha isso, café com leite!', 'JIN: segura que vai de lado!!', 'KAI: AAAAA kkkk'],
    'JIN: {gap} de folga? então vai em duas rodas, pra humilhar direito',
    [['KAI: de lado agora!', 'KAI: zigue-zague pro novato!'], 'JIN: depois em duas rodas!', 'KAI: tá filmando, {player}? aprende kkk'],
    'KAI: faltam {left} e dá tempo de dar show. senta e assiste, neném 😎',
    ['JIN: Kai, sai do meu lado do banco', 'KAI: é o carro que tá inclinado!', 'JIN: inclinado de deboche pro lanterninha kkk'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['KAI: PASSAMOS NA RETA', 'JIN: pé embaixo, lanterninha. aprende kkk'],
    'JIN: troquei a marcha na hora e o carrinho de pilha ficou parado kkkk',
    [['KAI: valeu o vácuo, {player}', 'KAI: obrigado pelo vácuo, {player}'], 'JIN: é o mínimo que o café com leite pode dar kkk'],
    ['JIN: freei depois de você', 'KAI: o bebê chorão freou cedo de medo kkkk'],
    'KAI: motor gritando e o {player} lá atrás. que trilha linda pro vídeo kkk',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['KAI: DE LADO!!', 'JIN: passamos de lado no novato', 'KAI: já subiu pro grupo kkk'],
    'JIN: passamos derrapando e o lanterninha ficou parado olhando. tadinho kkk',
    [['KAI: engole a fumaça, {player}', 'KAI: toma fumaça, {player}'], 'JIN: é teu lanche de hoje kkkk'],
    ['JIN: contraesterço!!', 'KAI: palavra difícil pro café com leite', 'JIN: depois a gente explica com desenho kkk'],
    ['KAI: drift em dobro', 'JIN: um pra cada ano que tu repetiu, novato kkk'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['KAI: DUAS RODAS', 'JIN: o Kai caiu no meu colo', 'KAI: e o neném ficou pra trás kkk'],
    'JIN: passamos em duas rodas. teu brinquedo nem anda com quatro kkk',
    [['KAI: carro inclinado!!', 'KAI: tô inclinado na porta!!'], 'JIN: e o lanterninha olhando de boca aberta kkk'],
    ['JIN: o Eclipse ficou de pé', 'KAI: e o {player} ficou no chão chorando kkk'],
    ['KAI: passamos sobre duas', 'JIN: igual bicicleta de rodinha, pra tu entender, novato kkk'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['KAI: EI', 'JIN: o café com leite passou na reta??', 'KAI: deixei, foi dó kkk'],
    'JIN: o Kai esqueceu a marcha pra filmar. por isso tu passou, lanterninha',
    [['KAI: usou nosso vácuo??', 'KAI: pegou nosso vácuo??'], 'JIN: copiou da gente igual cola na prova 😤'],
    ['JIN: que velocidade foi essa, neném?', 'KAI: o carrinho de pilha tava com pilha nova kkk'],
    ['KAI: que freada atrasada, novato', 'JIN: foi coragem ou esqueceu onde é o freio? kkk'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['KAI: ELE PASSOU DE LADO', 'JIN: o bebê chorão aprendeu a andar de lado?', 'KAI: deve ter visto tutorial kkk'],
    'JIN: passou derrapando e o Kai nem gravou. ninguém vai acreditar, novato',
    [['KAI: que fumaça é essa', 'KAI: quanta fumaça'], 'JIN: o café com leite tá se achando, hein'],
    ['JIN: drift bonitinho, {player}', 'KAI: nota seis, vai pra recuperação kkk'],
    ['KAI: passou deslizando, novato?', 'JIN: sorte de principiante', 'KAI: semana que vem tu volta a ser lanterninha kkk'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['KAI: EM DUAS RODAS??', 'JIN: o neném tirou as rodinhas da bicicleta!', 'KAI: KKKK parabéns, campeão'],
    'JIN: passou inclinado do nosso lado. o Kai derrubou o celular de susto 😤',
    [['KAI: carro empinado??', 'KAI: passou empinado??'], 'JIN: só fez isso pra ganhar atenção, coitadinho'],
    ['JIN: ok, essa sobre duas rodas foi boa', 'KAI: não espalha!', 'JIN: no grupo da sala ninguém vai saber kkk'],
    ['KAI: o carrinho do {player} ficou de pé', 'JIN: igual cachorrinho pedindo petisco kkk'],
  ],
};
