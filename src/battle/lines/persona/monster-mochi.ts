/**
 * MONSTER MOCHI: Daichi Mochizuki, the sweetest kid at Colégio Hamakaze, glasses and a knitted monster beanie his
 * grandma made (he calls it o Bocão and talks to it). He drives his mom's mint Levin very carefully, terrified of a
 * scratch, apologises for everything, cheers every little thing that goes right and never stops talking about snacks
 * (onigiri, melonpan, pudim). Calls the player "senpai". Never a joke about anyone's body. Every line of
 * MONSTER MOCHI (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Trouxe onigiri pra dois. Se eu perder, pelo menos a gente lancha.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Oi, senpai! Trouxe onigiri pra dois, tá no banco do carona. Um de atum, um de ameixa. Você escolhe primeiro.',
    ['O-oi, {player}-senpai!', 'Desculpa, eu gaguejo quando fico nervoso. E eu tô muito nervoso.', 'O Bocão tá calmo, pelo menos.'],
    'O Levin é da minha mãe. Se eu arranhar, fico sem melonpan até o fim do ano. Pega leve, senpai, por favor?',
    ['O Bocão mandou eu ser corajoso hoje.', 'Ele é meu gorro. Minha avó que tricotou. Ele tem dente e tudo!'],
    'Passei na loja de conveniência antes. Comprei salgadinho de camarão pra comemorar. Ou pra chorar. Vamos ver.',
    [['Desculpa te fazer esperar, senpai!', 'Foi mal a demora, senpai!'], 'Eu tava conferindo os retrovisores. Três vezes. Quatro, na verdade.'],
    'A Kiara disse que eu tinha que vir. O Shun disse que eu ia perder. Eu vim mesmo assim. Isso já é coragem, né?',
    ['Promete uma coisa, {player}?', 'Se eu ganhar, você não fica bravo. Se eu perder, a gente divide o pudim.'],
    'Treinei no estacionamento do mercado. Bem devagar. Com cone e tudo. Hoje vai ser a primeira vez rápido!',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Senpai! Você tá bem?! Ai, desculpa! Nem fui eu, mas desculpa mesmo assim!',
    'O Bocão fechou os olhos! Quer dizer, ele não tem olho que fecha. Mas ele fecharia!',
    'Para tudo! Tem onigiri no banco do carona se você precisar se recuperar, senpai!',
    'Ai, ai, ai! Se fosse o carro da minha mãe, eu tava chorando agora. Tá tudo bem aí?',
    'Senpai, respira! Minha avó diz que um melonpan quentinho conserta qualquer susto.',
    'Eu vi! Eu vi tudo! Desculpa, não era pra rir, eu tô rindo de nervoso, juro!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'E-eu ganhei? Eu ganhei! Bocão, a gente ganhou! Desculpa, senpai, não sei comemorar. Quer metade do meu onigiri?',
    'Ganhei sem nenhum arranhão no carro da mamãe! Isso é melhor que pudim de padaria. Obrigado pela corrida, senpai!',
    'Eu nem acredito. Vou contar pro Tayo e pra Kiara amanhã no intervalo. Vem lanchar com a gente, senpai!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi, mas o carro da minha mãe tá inteirinho! Isso conta como meia vitória, né? Bora lanchar, senpai, eu prometi!',
    'Você é muito rápido, senpai. O Bocão tá de boca aberta. Bom, ele sempre tá. Mas hoje é de admiração!',
    'Desculpa ter sido tão lento. Na próxima eu treino mais. E trago melonpan pra dois, que o onigiri acabou rápido.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['E-eu larguei bem?', 'Eu larguei bem! Bocão, você viu isso?!'],
    'Saí na frente! Não acredito! Desculpa, senpai, foi sem querer!',
    [['Larguei!', 'Fui!'], 'Calma, Daichi. Mãos nas dez e dez. Igual a autoescola ensinou.'],
    'Larguei tão rápido que o onigiri caiu do banco. Tudo bem, ele tem plástico.',
    ['Desculpa a largada, {player}-senpai.', 'Quer dizer, desculpa nada! Foi boa! Né?'],
    'O Bocão gritou "vai!" e eu fui. Ele nunca grita. Foi um sinal!',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Senpai, você tá bem lá atrás?', 'Eu tô {gap} na frente e tô morrendo de medo disso.'],
    'Faltam {left}. Bocão, segura firme que a gente tá ganhando!',
    [['{gap} de vantagem?!', 'Já são {gap}?!'], 'Isso nunca aconteceu nem no estacionamento do mercado!'],
    'Tô tão na frente que dava pra abrir o salgadinho. Mas não vou. Mãos no volante.',
    ['Mãe, se você tá vendo isso:', 'o Levin tá inteiro e eu tô ganhando! As duas coisas!'],
    'Desculpa estar na frente, senpai. Eu não sei o que fazer agora. Continuo, né?',
    ['{gap}... Bocão, isso é muito?', 'O Bocão acha que é muito. Eu acho que é muito também.'],
    'Faltam {left} e eu já tô pensando no pudim de comemoração. Isso dá azar?',
    ['{player}-senpai, tá tudo bem?', 'Não quero que você pense que eu tô me achando. Eu tô só feliz!'],
    'Retrovisor vazio. Isso é bom ou ruim? Pra mim é bom. Pra você, desculpa!',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Tudo bem, senpai. A vovó sempre diz: devagar também se chega. E inteiro.',
    ['{gap} atrás...', 'Tudo bem, Bocão. A gente sabia que ia ser difícil.'],
    'Faltam {left}. Se eu não alcançar, pelo menos o lanche continua garantido.',
    ['Desculpa, senpai!', 'Eu tô freando antes de toda curva. É o carro da minha mãe!'],
    'Calma, Daichi. Respira. Quatro pra dentro, quatro pra fora. Agora acelera.',
    [['Você é rápido demais, {player}!', 'Senpai, você é muito rápido!'], 'Espera só um pouquinho? Brincadeira. Eu vou tentar alcançar!'],
    'O Bocão tá me olhando com aquela boca. Ele acha que eu consigo. Então eu vou!',
    ['Faltam {left}, senpai.', 'Dá tempo de eu ficar corajoso. Eu acho. Talvez.'],
    'Tô {gap} atrás, mas sem nenhum arranhão. Minha mãe ia ficar orgulhosa disso.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Senpai, pergunta séria:', 'onigiri de atum ou de ameixa? Eu não consigo decidir há três anos.'],
    'O Bocão é verde-menta igual o Levin. A vovó tricotou combinando. Pensa em tudo.',
    ['Olha o para-choque do Levin, senpai. Parece um sorriso!', 'É igualzinho ao do Bocão. Por isso a gente combina.'],
    'O melonpan da padaria sai quentinho às sete. Eu chego às seis e cinquenta.',
    ['Desculpa mandar mensagem correndo.', 'A autoescola disse pra nunca fazer isso. Desculpa de novo.'],
    'Faltam {left}. Dá pra contar do pudim da cantina? É o melhor da cidade, sério.',
    ['O Shun corrigiu minha lição ontem.', 'Ele é bravo, mas me empresta o caderno. É um bom amigo.'],
    'O Tayo me ensinou a andar de skate. Eu caí sete vezes. Ele caiu oito, mostrando.',
    [['A Kiara diz que eu sou o mascote da turma.', 'A Kiara me chama de mascote da turma.'], 'Eu acho que é elogio. O Bocão também acha.'],
    'O Ryuji me protege dos garotos do outro colégio. Em troca eu divido meu lanche.',
    ['Bocão, você tá vendo a estrada?', 'Ele disse que sim. Ele enxerga pela boca, eu acho.'],
    'Tem salgadinho de alga edição limitada na loja de conveniência. Comprei cinco.',
    ['Minha mãe me emprestou o Levin com uma condição:', 'voltar antes das onze. E com ele limpinho.'],
    'Passei cera no carro ontem. Duas horas. Se der um arranhão, eu desmaio, senpai.',
    ['{player}-senpai, você gosta de pudim?', 'Se gostar, depois eu te levo na cantina. É por minha conta!'],
    ['Faltam {left}.', 'Bocão, me lembra de respirar. E de não frear no meio da reta.'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Desculpa, senpai!', 'Eu passei! Eu passei mesmo! Desculpa!'],
    'Com licença, senpai! Pisca ligado e tudo, como manda a autoescola.',
    [['Ai, passei!', 'Opa, passei!'], 'O Bocão tá comemorando. Eu tô só tremendo.'],
    'Te passei, {player}! Isso foi corajoso? Acho que foi corajoso!',
    ['Foi mal, senpai.', 'Vou guardar o melhor onigiri pra você, prometo.'],
    'Passei! Bocão, abre a boca de alegria! Ah, já tá aberta.',
    'Desculpa passar tão de perto. Eu tava olhando o retrovisor, juro.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ai, senpai!', 'Você passou tão perto que meu coração foi parar na boca do Bocão.'],
    'Tudo bem, senpai. Pode ir. Eu tô indo no meu ritmo de tartaruga.',
    [['Uaaau!', 'Nossa!'], 'Que ultrapassagem bonita, {player}! Desculpa, eu tinha que dizer.'],
    'Me passou... Tudo bem. A vovó diz que quem vai devagar enxerga a paisagem.',
    ['Passou!', 'Bocão, não faz essa cara. A gente ainda tem lanche.'],
    'Eu deixei. Mentira, eu não deixei. Mas finge que eu deixei, senpai?',
    'Cuidado com o carro da minha mãe, senpai! Ele tem nome: Menta.',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai, não, não, não!', 'Mãe, desculpa! Foi só um raspãozinho! Eu acho!'],
    'Bati! O onigiri voou pro banco de trás! O Bocão tá torto! Tudo tá torto!',
    [['Desculpa, guard-rail!', 'Perdão, guard-rail!'], 'Eu nem te vi. Quer dizer, eu te vi. Mas tarde.'],
    'Tô bem, tô bem! O carro... vou olhar depois. De olho fechado.',
    ['Senpai, não conta pra minha mãe.', 'Eu vou passar cera três vezes. Ninguém vai saber.'],
    'Bocão, segura minha mão. Ah, você não tem mão. Segura minha cabeça, então.',
    'Tremi no volante e o carro tremeu junto. Me espera um pouquinho, {player}?',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ai! Senpai!', 'Esse carro é da minha mãe! Cuidado, por favor!'],
    'Você bateu em mim e eu pedi desculpa. Espera. Por que eu pedi desculpa?',
    [['Ei!', 'Ai, ai!'], 'O pudim caiu, {player}! O pudim!'],
    'Se ficar marca, vou ter que contar pra minha mãe. E ela vai perguntar quem foi.',
    ['O Bocão ficou bravo.', 'Ele não fica bravo nunca. Você conseguiu, senpai.'],
    'Senpai, isso doeu no meu coração. E na porta da minha mãe.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Desculpa! Desculpa! Desculpa!', 'Foi sem querer, senpai! Eu juro pelo Bocão!'],
    'Ai, encostei em você! Tá tudo bem? Quer um onigiri de desculpas?',
    [['Perdão, {player}!', 'Foi mal mesmo, senpai!'], 'Minhas mãos escorregaram. Eu tô suando de nervoso.'],
    'Foi o carro, não fui eu! Mentira, fui eu. Desculpa, senpai.',
    'Desculpa o toque! Eu fecho os olhos quando fico nervoso. Isso é ruim, né?',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Senpai, tá muito perto!', 'Eu fico nervoso lado a lado. Desculpa se eu tremer.'],
    'Faltam {left} e você do meu lado. O Bocão tá suando. Lã sua?',
    [['Porta com porta!', 'Lado a lado!'], 'Cuidado com o retrovisor da minha mãe, senpai!'],
    'Abaixa o vidro que eu te passo um onigiri. Brincadeira. Mãos no volante!',
    ['{player}-senpai, a gente tá tão perto...', 'que dá pra ver se você tá com fome. Tá?'],
    'Isso é tipo correr junto no intervalo! Só que mais rápido e eu mais nervoso.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}!', 'Bocão, segura, que a gente vai chegar primeiro!'],
    'Reta final, senpai! Desculpa, mas eu acho que vou ganhar!',
    ['{gap} de vantagem e a linha ali...', 'Minha mãe nunca vai acreditar. Vou levar pudim pra provar.'],
    'Último trecho e o carro sem um arranhão. Hoje é o melhor dia do ano!',
    [['Quase lá!', 'Tá chegando!'], 'Já tô sentindo o cheiro do melonpan de comemoração, {player}!'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Senpai! O carro levantou sozinho!', 'Eu tô em duas rodas! Mãe, desculpa! Mas que legal!'],
    ['{gap} na frente e...', 'Ai! Duas rodas! Bocão, segura meus óculos!'],
    'Só virei um pouquinho e o Levin empinou de um lado! Duas rodas! Isso é normal?',
    ['Faltam {left}.', 'E eu tô sobre duas rodas sem querer! Desculpa, carro da mamãe!'],
    [['Uaaaah!', 'Socorro, que legal!'], 'O onigiri tá rolando e eu tô em duas rodas, {player}-senpai!'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta, senpai!', 'Pé embaixo pela primeira vez na vida! Desculpa!'],
    'Peguei seu vácuo igual o Shun explicou no caderno. Funcionou! Desculpa!',
    [['Freei bem no fim!', 'Freei lá no fundo!'], 'O Bocão fechou a boca de susto, senpai.'],
    ['Te passei no motor, {player}!', 'O motor da mamãe nunca girou tanto. Ela vai notar?'],
    'Acelerei tudo na reta. Tudo! O pudim tá colado no teto agora.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, senpai!', 'Eu não queria! O carro escorregou e deu certo!'],
    'Derrapei sem querer e te passei. Bocão, isso conta?',
    [['Que fumaça é essa?!', 'Isso é fumaça do meu pneu?!'], 'Desculpa, senpai, eu tô de lado e passando você!'],
    ['{player}-senpai, eu fiz um drift!', 'O primeiro da minha vida! E foi te passando! Desculpa e obrigado!'],
    'Contraesterço, igual o Tayo ensinou no estacionamento. Funcionou de verdade!',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Mãe, me perdoa! Mas foi lindo!'],
    'O Levin ficou empinado de um lado e eu te passei. O onigiri tá no teto!',
    [['Socorro!', 'Ai, ai, ai!'], 'Te passei sobre duas rodas, senpai! Desculpa!'],
    ['Fiquei inclinado, senpai...', 'E te passei! O Bocão quase caiu da minha cabeça!'],
    'Duas rodas no chão e duas no ar. Eu sou um monstro de verdade agora, {player}!',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, senpai...', 'Eu tava a oitenta. Minha mãe disse no máximo oitenta.'],
    'Pegou meu vácuo? O Shun disse que isso ia acontecer. Ele sempre tem razão.',
    [['Que freada, senpai!', 'Que freada tardia, senpai!'], 'Eu teria fechado os olhos. Fecho sempre.'],
    ['Seu motor faz um barulho muito bonito, {player}.', 'O da mamãe só faz "vrum" baixinho. É fofo, mas não ganha.'],
    'Pé embaixo e sumiu. Bocão, você viu pra onde ele foi?',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado do meu lado!', 'Que bonito! Desculpa, eu sou fã agora.'],
    'Derrapou na minha frente, senpai! O Bocão aplaudiu. Com a boca.',
    [['Uau, que drift!', 'Que drift lindo!'], 'Me ensina depois? Eu pago com melonpan.'],
    ['Quanta fumaça, {player}!', 'Não enxergo nada! Desculpa se eu buzinar!'],
    'Me passou deslizando e eu só consegui gritar. Desculpa o grito, senpai.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Senpai, isso pode? O Shun vai querer ver o regulamento!'],
    'Carro inclinado me passando! Bocão, tira uma foto mental!',
    [['Uaaaau!', 'O quêêê?!'], 'Você me passou sobre duas rodas, senpai! Eu derrubei o salgadinho!'],
    ['Senpai, seu carro tava de pé?!', 'Eu nem sabia que carro ficava de pé!'],
    'Me passou empinado. Vou contar pro Tayo amanhã e ele vai pirar, {player}.',
  ],
};
