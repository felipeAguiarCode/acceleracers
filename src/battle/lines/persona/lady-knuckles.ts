/**
 * LADY KNUCKLES: Lola Kurogane, the Don's niece and the Kurogane family's debt collector, in a fur coat, gold chains,
 * hoops and a golden knuckle-duster, behind the wheel of a brass 288 GTO. She threatens sweetly ("querido", "meu
 * bem"), laughs out loud, and turns everything into a collection: debts with interest, settling accounts, her ring,
 * a punch she never quite throws. The family's business stays vague (negócios, cobrança, acertos); she keeps the
 * family close and never misses a chance to tease cousin Shin. Every line of LADY KNUCKLES (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Eu não fecho a porta, querido. Eu arranco ela.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, querido. Vim fazer uma cobrança e você tá na lista. Relaxa, eu sou carinhosa... no começo!',
    ['Oi, {player}, meu bem.', 'O tio mandou eu ser educada hoje.', 'Eu vou tentar. Juro de dedinho. HAHAHA!'],
    'Esse anel de ouro? Herança da família. Já resolveu muito acerto de contas sem eu precisar abrir a boca!',
    ['Sabe o que eu faço na família, querido?', 'Eu cobro. Com juros, com um sorriso e com o soco-inglês dourado só de enfeite.'],
    'Meu primo Shin disse que você era fácil. Ele também disse que sabia cozinhar. Vamos ver quem mentiu, meu bem.',
    [['Eu não fecho a porta, querido.', 'Porta fechada é coisa de amador, querido.'], 'Eu arranco ela, embrulho pra presente e mando a conta pra você.'],
    'A família tem uma regra: quem deve, paga. Você me deve uma corrida, {player}. Hoje eu vim cobrar.',
    ['Ai, que gracinha. Veio mesmo?', 'Coragem assim merece um beijinho na testa. E depois uma cobrança.'],
    'Casaco de pele, correntes de ouro e um 288 GTO cor de latão. Eu me arrumei pra te cobrar, querido.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'HAHAHA! Ai, meu bem, o guard-rail te cobrou antes de mim. Que falta de educação!',
    'Ui! Essa batida vai pra sua conta, querido. Com juros, claro.',
    'Tadinho! Quer que eu chame o Tetsuo pra te rebocar? Ele cobra baratinho. HAHAHA!',
    'Ai, que dó! Mentira. Eu adoro quando a dívida se paga sozinha, querido.',
    'Viu? Nem precisei encostar o anel. A estrada fez o acerto por mim.',
    'HAHAHA! Até o meu primo Shin bate mais bonito que isso. E olha que ele é um desastre!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Dívida quitada, querido! Foi um prazer fazer negócios com você. Volta quando quiser outra lição. HAHAHA!',
    'Ganhei, meu bem. Vou contar pro tio que a cobrança saiu limpinha, sem nem amassar o casaco.',
    'HAHAHA! A família agradece a contribuição, querido. O recibo eu deixo no seu para-brisa.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi? Eu, a cobradora da família? Ai, querido... anota aí que agora quem tá devendo sou eu. E eu sempre pago.',
    'Tá bom, meu bem, você ganhou. Só não conta pro Shin, senão eu tenho que te cobrar por fofoca.',
    'Que corrida! Fazia tempo que ninguém me deixava devendo. Gostei de você, querido. Isso é perigoso. HAHAHA!',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Larguei, querido!', 'Fica aí atrás, que é o seu lugar na fila da cobrança.'],
    'Saí na frente como quem chega pra cobrar: sem bater na porta 👊',
    [['Largada perfeita, meu bem.', 'Viu essa saída, meu bem?'], 'Aprendi com o tio: quem chega primeiro escolhe a cadeira.'],
    'Arranquei que nem eu arranco porta. Com carinho e sem pedir licença.',
    ['Ops, saí antes de você piscar.', 'Os negócios da família não esperam, {player}.'],
    'O sinal ficou verde e a sua dívida ficou maior. HAHAHA!',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} na frente, querido.', 'É a distância entre quem cobra e quem deve'],
    'Faltam {left} e eu já tô contando o troco. Você vem ou eu vou buscar?',
    ['Ai, {player}, cadê você?', 'Odeio ter que procurar devedor. Estraga a unha.'],
    'Já são {gap}. Dá tempo de retocar o batom e ainda te esperar na chegada.',
    [['Tão quietinho aí atrás.', 'Sumiu, meu bem?'], 'Devedor quieto é devedor que sabe que vai pagar.'],
    'Liguei pro tio. Ele tá orgulhoso. E mandou dizer que você deve {gap}.',
    ['Isso tá muito fácil, querido.', 'Quase fico com pena. Quase. HAHAHA!'],
    'Faltam {left}. Prepara a carteira, o orgulho e o sorriso amarelo, meu bem!',
    ['{gap} de vantagem.', 'O Shin nunca abriu tanto em cima de ninguém. Vou contar pra ele.'],
    [['Daqui eu vejo a chegada.', 'Já tô vendo a linha de chegada.'], 'E vejo você chegando atrasado pro acerto de contas.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma, querido. Cobradora boa deixa o devedor achar que escapou.',
    ['{gap} atrás.', 'Tá bom, meu bem. Isso só aumenta os juros!'],
    'Faltam {left}. Eu já cobrei dívida mais difícil em menos tempo.',
    ['Fugindo de mim, {player}?', 'Ninguém foge de uma cobrança da família, meu bem.'],
    'Fica na frente, fica. Eu adoro uma perseguição antes do acerto.',
    [['Tô chegando, querido.', 'Olha no retrovisor, meu bem.'], 'Tá vendo o brilho dourado? Sou eu.'],
    'Se o Shin me vir atrás de você, eu nunca mais escuto o fim disso.',
    ['Faltam {left}, {player}.', 'Torce pra estrada acabar antes de eu te alcançar. HAHAHA!'],
    'Tô anotando cada metro que você me deve. A Mirei vai adorar fazer a conta.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe o anel que eu uso?', 'Era da minha avó.', 'Ela também cobrava. Coisa de família, querido.'],
    'O primo Shin acha que vai herdar a cidade. Eu acho que não herda nem o casaco',
    ['Pergunta séria, {player}:', 'você paga suas contas em dia? Pergunto por hábito.'],
    'O tio diz que eu sou a mais doce da família. Ele tá certo. Eu cobro com açúcar.',
    [['A Mirei anota tudo num caderninho preto.', 'A Mirei tem um caderninho preto.'], 'Seu nome já tá lá, querido. Letra linda.'],
    'Faltam {left}. Dá pra contar da minha última cobrança. Ninguém chorou. Muito.',
    ['O Tetsuo canta karaokê toda sexta.', 'Desafinado, alto e chorando. Eu amo aquele grandão.'],
    'Esse casaco de pele é falso, tá? Eu cobro gente, não bicho. HAHAHA!',
    ['Sabe por que o meu carro é cor de latão?', 'Combina com o soco-inglês dourado. Pura vaidade, querido.'],
    'Os negócios da família? Ai, meu bem, se eu contar, vou ter que cobrar a escuta!',
    [['Faltam {left}.', 'Ainda faltam {left}.'], 'Aproveita a corrida, querido. Depois vem a cobrança.'],
    'Minhas unhas custam mais que o seu para-choque. Não me faz quebrar uma.',
    ['Já cobrei um sujeito que pagou em pato de borracha.', 'Mil patinhos. A família aceitou. Tô com eles até hoje.'],
    'Ganhei o 288 GTO do tio. Ele diz que cobradora tem que chegar com estilo!',
    ['Eu sou um doce, sabia, {player}?', 'Pergunta pra quem me deve. Todo mundo responde "sim, senhora".'],
    'Acerto de contas é igual dança, meu bem. Eu conduzo, você paga.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Licença, querido!', 'Com licença, meu bem!'], 'Passagem de cobradora.'],
    'Passei raspando na sua porta. Por enquanto ela continua aí. HAHAHA!',
    ['Te passei, {player}.', 'Põe na conta.'],
    'Ultrapassagem com juros e correção, meu bem 💅',
    ['Tchauzinho!', 'Manda um beijo pro seu retrovisor.'],
    'Arranquei a porta e passei. Pode buscar depois no escritório da família!',
    ['Ai, desculpa, meu bem.', 'Na fila da cobrança eu sempre fico na frente.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ai, que ousadia, querido!', 'Isso vai pra conta. Com juros dobrados.'],
    'Me passou? Que gracinha. Agora a cobrança é pessoal.',
    [['Hmm. Passou mesmo.', 'Ah, passou, é?'], 'Anota aí, {player}: você acabou de pegar um empréstimo comigo!'],
    'Ninguém passa a Lola e dorme tranquilo, meu bem.',
    ['HAHAHA!', 'Que coragem. Eu adoro gente corajosa. Rende mais na cobrança.'],
    'O Shin vai saber disso? Não vai. Né, querido? Né?',
    ['Aproveita a frente, meu bem.', 'É o último lugar que você vai ter de graça.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai, meu casaco!', 'Tudo bem, tudo bem. O guard-rail vai receber a conta!'],
    'Bati! Alguém aí vai pagar por isso, e não sou eu.',
    [['Encostei no muro, querido.', 'Dei um beijinho no muro.'], 'Ele tava me devendo.'],
    'Quebrei uma unha. Agora sim alguém vai pagar caro, {player}.',
    ['Não viu nada, meu bem.', 'Se o Shin perguntar, eu tava estacionando.'],
    'Que vergonha. A cobradora da família batendo sozinha. Não conta pro tio.',
    ['Tô bem!', 'Só o orgulho amassou. E orgulho a gente acerta depois.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Encostou em mim, querido?', 'Isso é dívida nova. E eu não perdoo dívida.'],
    'Bateu num carro da família? Ai, meu bem, você não sabe com quem tá mexendo.',
    [['Ô, ô, ô!', 'Ai, ai, ai!'], 'Amassou o latão! Isso vai custar caro, {player}.'],
    'Isso foi de propósito? Que fofo. Agora eu vou cobrar de propósito também.',
    ['Quer contato?', 'Tudo bem. Eu tenho contatos. Muitos. HAHAHA!'],
    'Encostou no meu 288? O tio vai querer conversar com você. Sorrindo.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Opa, foi mal 😘', 'Ops, meu bem 😘'], 'Meu carro tem a mão pesada igual a dona.'],
    'Encostei? Foi só um lembrete amigável da dívida.',
    ['Desculpa, querido!', 'Mentira. Mas fica bonito pedir.'],
    'Considera isso um abraço da família, {player}. A gente abraça apertado.',
    ['Oops.', 'Às vezes a porta não abre e eu tenho que arrancar.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Abre o vidro que eu te entrego a fatura.'],
    'Faltam {left} e você colado em mim. Que pressa pra pagar, querido.',
    [['Olha a porta, meu bem!', 'Cuidado com a minha porta!'], 'Eu não fecho. Eu arranco.'],
    'Encosta mais e eu cobro aluguel do espaço, querido.',
    ['Que delícia de disputa!', 'Tô até tirando o casaco. HAHAHA!'],
    'Já encurralei carro bem maior que o seu, meu bem. Você não me aperta.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Já tô preparando o recibo, querido.'],
    'Reta final e {gap} de vantagem. Cobrança quase quitada, meu bem.',
    ['Último trecho, {player}.', 'Sorri pro acerto de contas.'],
    'Faltam {left}. A família inteira vai brindar essa cobrança hoje.',
    [['Quase lá.', 'Tá acabando, meu bem.'], 'O tio vai me dar um anel novo por essa.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, {player}.', 'Cobradora de lado, casaco voando. Drift com classe!'],
    ['Abri {gap}, querido.', 'Vou subir em duas rodas só pra você ver o ouro brilhar.'],
    'Pra comemorar a cobrança: duas rodas no ar e um tchauzinho, meu bem.',
    [['Segura o casaco!', 'Segura as correntes!'], 'O latão vai deslizar de lado agora.'],
    ['Faltam {left}.', 'Dá tempo de um drift bem lento pra você assistir sentado.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta, querido!', 'Cobrança expressa.'],
    'Peguei seu vácuo e passei. Obrigada pelo empréstimo, meu bem.',
    [['Freada tardia!', 'Freei no último segundo!'], 'Coragem é o que não falta na família.'],
    ['Passei na velocidade, {player}.', 'Motor bravo e juros compostos.'],
    'Potência pura, meu bem. Igual a mão do tio na mesa de negócios.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, querido!', 'Com o casaco balançando e tudo.'],
    'Derrapando do seu lado e cobrando juros ao mesmo tempo. Multitarefa 💅',
    [['Soltei a traseira e passei.', 'Joguei a traseira pra cima de você.'], 'Drift de cobradora: elegante e caro.'],
    ['Viu a fumaça, {player}?', 'É o perfume da cobrança.'],
    'Contraesterço de unha feita. Isso é talento, meu bem.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'O ouro tilintou inteiro, querido.'],
    'Te passei empinada. Até as correntes levaram susto. HAHAHA!',
    [['Olha pra cima, meu bem!', 'Ergue os olhos, meu bem!'], 'Cobradora sobre duas rodas!'],
    'Carro inclinado e sorriso no rosto. A família me ensinou a cobrar com estilo.',
    ['Ultrapassagem em duas rodas, {player}.', 'Fica de recibo.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, querido?', 'Que motor mais atrevido.'],
    'Pegou meu vácuo? Isso é roubo, meu bem. E roubo a família cobra.',
    [['Que freada!', 'Que freada tardia, hein?'], 'Corajoso. Mas coragem não quita dívida, {player}.'],
    'Pé embaixo e me deixou pra trás. Vou cobrar cada cavalo, querido.',
    ['Passou na velocidade.', 'Que pena, eu ia ser boazinha.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Ai, que ousado. Gostei, mas vou cobrar.'],
    'Derrapada bonita, meu bem. Vai pra conta com taxa de exibição.',
    [['Que drift!', 'Bonito drift, querido!'], 'Pena que exibido paga o dobro.'],
    ['Me deixou na fumaça?', 'Fumaça no meu casaco? Agora é pessoal, {player}.'],
    'Passou deslizando como se não devesse nada. Que gracinha.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Que atrevimento lindo, querido.'],
    'Carro empinado me passando? O Shin vai rir de mim por um mês.',
    [['Ei, ei, ei!', 'Ah, não!'], 'Duas rodas no ar? Isso tem taxa extra, {player}.'],
    ['Tá inclinado por quê, meu bem?', 'Pra fugir da cobrança? Não adianta.'],
    'Me passou de pé em duas rodas. Vou anotar isso com caneta dourada.',
  ],
};
