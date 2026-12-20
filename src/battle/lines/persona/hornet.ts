/**
 * HORNET: Gigi Lange, the motorcycle stunt rider who swapped two wheels for an orange Impreza WRX STI and still drives as
 * if the camera were rolling. Adrenaline junkie, quick on the trigger, sharp-tongued and cool: everything is a wasp to
 * her (the buzz in your mirror, the sting, the swarm, the hive), every pass a stunt, every crash one of her famous
 * falls, and the player her "abelhinha". She pops the car onto two wheels the moment she can. Every line of HORNET
 * (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Zumbido no retrovisor? Sou eu. E eu ferroo.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Zumbido no retrovisor hoje vai ser trilha sonora fixa, {player}. Acostuma, que eu não desligo.',
    ['Fui dublê de moto por oito anos.', 'Pulei ônibus, caí de ponte, atravessei vitrine. Uma corridinha não me assusta.'],
    ['Ei, {player}.', 'Ouviu esse zum-zum-zum?', 'É a colmeia inteira apostando em mim.'],
    'Troquei a moto por quatro rodas, mas não se anima: duas delas eu costumo deixar no ar.',
    [['Óculos vermelhos no rosto.', 'Óculos vermelhos, jaqueta listrada.'], 'Pode chamar de figurino. Hoje a cena é minha e o ferrão também.'],
    'No set, o diretor sempre gritava "corta!" antes de eu terminar. Aqui ninguém me corta, {player}.',
    ['Vespa não pede licença.', 'Ela chega, zumbe no seu ouvido e ferroa. Só um aviso amigável.'],
    'Quebrei a clavícula duas vezes e voltei pro set no dia seguinte. Perder pra você não tá no roteiro.',
    ['Três, dois, um...', 'Ação! Sempre quis dizer isso do lado de cá da câmera.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Corta! Essa tomada ficou horrível. Repete, mas sem abraçar o guard-rail desta vez!',
    'Já caí de moto de cima de uma ponte e levantei com mais estilo que isso. Ânimo, abelhinha!',
    'Bzzzz! Esse foi o som do seu carro perdendo a cena. Hahaha!',
    'Isso não foi acrobacia, foi tombo. Eu conheço a diferença: tenho os dois no currículo.',
    'Ui! Essa eu senti daqui. Mentira, tô rindo com o zumbido no máximo.',
    'Dica de dublê: a gente cai rolando. Você caiu de frente no muro, abelhinha.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ferroei e fui embora, como toda boa vespa. Valeu pela cena, abelhinha. Vai direto pro meu rolo de melhores momentos.',
    'Ganhei! Nem precisei de dublê pra isso. Quando quiser outra tomada, é só seguir o zumbido.',
    'Primeira a chegar, como sempre. Na colmeia a gente chama isso de terça-feira. Volta quando o ferrão crescer!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi. Doeu mais que a clavícula quebrada no set. Mas guarda esse zumbido na memória: eu volto.',
    'Você me ferroou primeiro. Respeito, de verdade. Nem o diretor mais chato me deixou assim sem fala.',
    'Corta, corta! Esse final não tava no roteiro. Exijo refilmagem amanhã à noite, mesma estrada.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Largada de dublê!', 'Sinal verde é que nem a claquete batendo: eu já saio voando.'],
    'Zuuum! Larguei antes do seu motor acordar, abelhinha 🐝',
    [['Ação!', 'Gravando!'], 'Saí que nem vespa de colmeia chutada.'],
    'Oito anos saindo de rampa de moto. Largar no sinal é o meu aquecimento.',
    ['Ouviu o zumbido passando?', 'Era eu indo embora, {player}.'],
    'Pneu cantando, adrenalina no talo. Que delícia de largada!',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem!', 'Daqui eu nem escuto seu motor, só o meu zumbido.'],
    'Faltam {left} e você tá longe demais pra eu te ferroar. Que tédio.',
    ['Ei, {player}, ainda tá aí?', 'Meu retrovisor só mostra estrada vazia.'],
    'Já são {gap}. No set isso dava tempo de trocar de figurino.',
    [['Tô tão na frente que dá pra ensaiar.', 'Na frente assim, dá até pra ensaiar.'], 'Próxima cena: a vespa cruza a chegada sozinha.'],
    'Colmeia avisada: a rainha tá {gap} na frente e nem suou.',
    ['Isso aqui tá fácil demais.', 'Cadê o perigo? Eu vim pela adrenalina, {player}!'],
    'Faltam {left}. Se você não chegar perto, vou ter que inventar um risco sozinha.',
    ['{gap} de folga.', 'Já pulei distância maior que essa de moto. Duas vezes.'],
    [['Zum, zum, zum...', 'Bzzz...'], 'É o som da vitória se afastando de você.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma, abelhinha. Vespa voa atrás pra escolher onde ferroar.',
    ['{gap} atrás.', 'Perfeito. Assim eu tenho espaço pra pegar embalo.'],
    'Faltam {left}. Já fiz cena inteira em menos tempo, com explosão e tudo.',
    ['Tá ouvindo esse zumbido crescendo, {player}?', 'Não é o rádio.'],
    'Ficar atrás me dá raiva. E raiva me dá coragem. Cuidado.',
    [['Tô no seu cangote.', 'Tô colando.'], 'Já sinto o ferrão coçando.'],
    'Vespa irritada é pior que vespa calma. Você acabou de irritar uma.',
    ['Faltam {left}, {player}.', 'Dá tempo de sobra pra uma virada de roteiro.'],
    'Sabe quantas vezes eu caí e levantei no set? Perder terreno é só mais um tombo.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe minha pior queda?', 'Moto pegando fogo, rampa errada, lago gelado.', 'Fiz de novo no mesmo dia.'],
    'A jaqueta listrada foi presente da equipe. Disseram que eu parecia uma vespa.',
    ['Pergunta séria, {player}:', 'você já pulou de um carro andando? Recomendo. Uma vez.'],
    'Óculos vermelhos não são estilo. Tá, são um pouco estilo. Mas filtram o farol.',
    ['Na moto eu sentia o vento na cara.', 'Aqui eu sinto o seu medo no retrovisor. Também serve.'],
    'Faltam {left}. Dá pra contar da vez que atravessei uma vitrine de vidro falso.',
    [['O diretor me chamava de "a doida da moto".', 'No set me chamavam de "a doida da moto".'], 'Hoje eu sou "a doida da Impreza". Evolução.'],
    'Minha seguradora desistiu de mim faz anos. Desde então eu corro mais leve.',
    ['Vespa tem uma vantagem sobre abelha:', 'ferroa quantas vezes quiser.', 'Pensa nisso, {player}.'],
    'Fui dublê de uma atriz com medo de bicicleta. Até o patinete era eu.',
    ['Sabe o que eu mais sinto falta da moto?', 'Empinar no farol vermelho. Aqui eu tento com o carro mesmo.'],
    'Coleciono capacetes rachados. Cada um tem uma história e um "quase".',
    [['A colmeia tá assistindo, {player}.', 'O enxame inteiro tá de olho.'], 'Meus amigos dublês apostaram contra você. Todos.'],
    'Adrenalina é meu café da manhã. Hoje você é a sobremesa.',
    ['Faltam {left}.', 'Promete que vai me dar trabalho? Eu fico entediada fácil.'],
    'Saltei um rio de moto uma vez. Eu cheguei do outro lado. O capacete, não.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Zuuum! Licença!', 'Bzzz! Com licença!'], 'A vespa tá passando.'],
    'Ferroei e já fui. Nem deu tempo de você sentir, né?',
    ['Te passei, {player}!', 'Essa cena eu faço de olho fechado.'],
    'Passei raspando. Sempre raspando. É o meu charme de dublê 🐝',
    ['Viu passar?', 'Nem eu vi. Foi rápido assim.'],
    'Um, dois, ferroada. Tchau!',
    ['Adeus, abelhinha.', 'Agora sou só um zumbido sumindo na sua frente.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Isso foi uma ferroada?', 'Tá aprendendo comigo, é?'],
    'Passou? Tudo bem. Vespa gosta de caçar.',
    [['Ok, essa foi boa.', 'Tá, essa foi bonita.'], 'Mas agora eu tô com raiva, {player}. Corre.'],
    'Me passou e ainda acha que escapou do zumbido. Fofo.',
    ['Que audácia!', 'Eu gosto de audácia. Gosto mais ainda de ferroar audácia.'],
    'Me deixou pra trás? A colmeia vai rir de mim. Isso vai custar caro.',
    ['Aproveita a vista, {player}.', 'Daqui a pouco é você ouvindo o zum-zum no retrovisor.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai!', 'Tranquilo, tranquilo. Já caí de lugar muito mais alto.'],
    'Bati! Na moto eu teria rolado bonito. Carro não rola com estilo.',
    [['Encostei no guard-rail.', 'Beijei o guard-rail.'], 'Nem conta como tombo no meu currículo.'],
    'Corta! Essa tomada não vale. Ninguém viu nada, {player}.',
    ['Ugh, o ferrão entortou.', 'Mas ainda ferroa. Me aguarde.'],
    'Tombo número trezentos e alguma coisa. Nem dói mais.',
    ['Tô bem!', 'Vespa machucada fica mais brava, só isso.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Quer briga com a vespa?', 'Você acabou de chutar a colmeia, {player}.'],
    'Encostou em mim? Agora eu vou ferroar de propósito.',
    [['Ô! Olha a pintura!', 'Ô! Cuidado com o âmbar!'], 'Isso aqui não é carro de cena pra amassar.'],
    'Bateu de propósito, né? Que bom. Eu também sei bater.',
    ['Isso foi um ataque?', 'Fofo. O enxame inteiro anotou sua placa.'],
    'Pancada de amador. Na gravação a gente ensaia antes, sabia?',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Opa, foi mal 😜', 'Ops 😜'], 'Ferrão escorregou.'],
    'Encostei? Considera um carinho de vespa.',
    ['Foi sem querer.', 'Tá, foi meio querendo. Adrenalina, {player}.'],
    'Vício de dublê: sempre acho que a cena precisa de um impacto.',
    ['Desculpa!', 'Mentira. Mas fica parecendo educado.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Isso sim é cena de ação.'],
    'Faltam {left} e você grudado em mim. Tá sentindo o zumbido no ouvido?',
    [['Que pertinho!', 'Porta com porta!'], 'Meu coração tá a mil. Adoro!'],
    'Encosta mais um pouco e eu te ferroo de presente.',
    ['Isso! Assim!', 'Finalmente alguém que dá adrenalina de verdade.'],
    'Já fiz cena entre dois caminhões. Você não me aperta, abelhinha.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'A colmeia já tá preparando a festa.'],
    'Reta final e {gap} de vantagem. Hora de bater a claquete.',
    ['Último trecho, {player}.', 'Zumbido ligado até a chegada.'],
    'Faltam {left}. Cena final: a vespa vence e sai sem olhar pra trás.',
    [['Quase lá.', 'Tá acabando.'], 'Guardei o ferrão pro final da cena.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, {player}.', 'Empinei igual nos tempos da moto. Duas rodas!'],
    ['{gap} na frente.', 'Hora do número de dublê: subindo em duas rodas!'],
    'Velhos hábitos de motoqueira: duas rodas no chão, duas no ar.',
    [['Segura a câmera!', 'Grava isso!'], 'A Impreza vai sobre duas rodas agora.'],
    ['Faltam {left}.', 'Dá tempo de equilibrar o carro inteiro em duas rodas.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta!', 'Zuuum! Nem deu tempo de você ouvir o zumbido.'],
    'Peguei seu vácuo e ferroei. Clássico de vespa.',
    [['Freada tardia de dublê!', 'Freei lá no fim, sem medo!'], 'Isso é coragem de quem já caiu de moto.'],
    ['Passei na velocidade, {player}.', 'Motor gritando e eu rindo.'],
    'Potência pura no meio da reta. Vespa também sabe voar reto.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'Vespa voa torto e ferroa certo.'],
    'Derrapando debaixo do seu nariz! Isso foi uma ferroada de lado.',
    [['Joguei a traseira e passei.', 'Soltei a traseira e fui.'], 'Drift de dublê: feio de planejar, lindo de ver.'],
    ['Viu a fumaça, {player}?', 'É o rastro da vespa.'],
    'Contraesterço é só equilíbrio. Oito anos de moto me ensinaram isso.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Igualzinho aos velhos tempos da moto.'],
    'Te passei empinada! Agora sim estou em casa 🏍️',
    [['Olha pro lado!', 'Olha a janela!'], 'Te passei sobre duas rodas, abelhinha.'],
    'Carro inclinado, adrenalina no máximo e você ficando pra trás. Perfeito.',
    ['Ultrapassagem em duas rodas, {player}.', 'Isso é currículo de dublê.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Que motor atrevido.'],
    'Pegou meu vácuo e ferroou primeiro. Tá aprendendo, hein?',
    [['Que freada!', 'Que freada tardia, hein?'], 'Ok, eu respeito coragem, {player}.'],
    'Pé embaixo e me deixou no zumbido. Isso não vai ficar assim.',
    ['Passou na velocidade.', 'Eu ia te dar parabéns, mas prefiro te caçar.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Pegou a técnica da vespa sem pedir.'],
    'Derrapada bonita, {player}. Queria ter gravado. Pra estudar, claro.',
    [['Bonito drift!', 'Que drift lindo!'], 'Agora eu tô brava e inspirada.'],
    ['Me deixou na fumaça?', 'Fumaça espanta abelha, não vespa.'],
    'Passou deslizando como dublê. Quase te ofereço um contrato.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Esse é o MEU número, {player}!'],
    'Carro empinado me passando? Tá roubando minha cena.',
    [['Ei, ei, ei!', 'Como é que é?!'], 'Duas rodas no ar e me passou. Eu exijo direitos autorais.'],
    ['Tá inclinado assim por quê?', 'Pra me humilhar? Funcionou.'],
    'Me passou de pé em duas rodas. A colmeia vai comentar isso por semanas.',
  ],
};
