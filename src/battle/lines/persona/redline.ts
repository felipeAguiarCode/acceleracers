/**
 * REDLINE: Ryo Kazama, ex-works driver of a factory team, racing suit and long hair, in a red R34. Disciplined and
 * professional: he talks real racing (braking points, apexes, clean lines, respect, sportsmanship) without turning
 * it into numbers, and the red line on the tach is his whole creed. Out of the factory team he teaches driving now,
 * and speaks of his students with affection and worry (R343: they took the place of his brother, who left the game).
 * Every line of REDLINE (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Fui piloto de fábrica. Hoje eu corro só pela linha vermelha.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Fui piloto de fábrica por oito anos. Aprendi que respeito se ganha na freada, não na conversa.',
    ['Boa noite, {player}.', 'Corrida limpa, sem toque, sem desculpa. É o único jeito que eu sei correr.'],
    'Meus alunos da escola de pilotagem falaram de você. Eles exageram, mas dessa vez eu fiquei curioso.',
    [['Capacete afivelado?', 'Cinto apertado?'], 'Ótimo. Eu levo a linha vermelha a sério e espero o mesmo de você, piloto.'],
    'Saí da equipe de fábrica, mas a fábrica não saiu de mim. Aquecimento feito, pneus na pressão. Vamos.',
    ['Uma coisa antes da largada, {player}.', 'Se cruzar com um carro com adesivo de aluno, pega leve. É da minha escola.', 'Eles ainda estão aprendendo.'],
    'Não corro pra humilhar ninguém. Vou até a linha vermelha e paro um fio antes. É ali que mora a corrida.',
    ['Ponto de frenagem, ápice, saída.', 'O resto é barulho, piloto.'],
    'Meus alunos queriam vir assistir. Mandei todo mundo pra casa dormir. Alguém tem que ter juízo.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Freou tarde, piloto. Já fiz isso na fábrica. Respira, ajusta e volta.',
    'Guard-rail não perdoa ninguém. Nem campeão. Levanta que a corrida continua.',
    'Passou da linha vermelha. Acontece. O importante é o que você faz agora.',
    'Meus alunos batem assim toda semana. Eu já devia estar acostumado. Não estou.',
    'Ápice errado, saída errada, muro certo. Revê a curva na cabeça e tenta de novo.',
    'Tudo bem aí? Corrida de verdade é com piloto inteiro. Depois a gente acerta as contas.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Corrida limpa, piloto. Você segurou bem até o fim. Treina as freadas e me procura. Eu estarei na linha vermelha.',
    'Vitória minha, respeito seu. Na fábrica a gente dizia: ninguém vence sozinho. Obrigado pela disputa.',
    'Ganhei. Agora vou contar pros meus alunos antes que eles inventem uma versão diferente dessa corrida.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Você foi melhor hoje. Sem desculpa. Ponto de frenagem perfeito. Meus alunos vão rir de mim, e com razão.',
    'Perdi limpo pra quem correu limpo. É o melhor tipo de derrota que existe. Parabéns, piloto.',
    'Fiquei na linha vermelha e mesmo assim não deu. Respeito. Na fábrica, eu teria anotado o seu nome.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Embreagem, giro, sinal verde.', 'Igual aos treinos de largada da fábrica.'],
    'Larguei limpo. Ponteiro encostado na linha vermelha e nem um patinar de pneu.',
    [['Boa largada.', 'Largada feita.'], 'Agora começa a corrida de verdade, {player}.'],
    'Meus alunos sempre largam patinando. Eu ensino. Eles não ouvem.',
    ['Saí na frente, piloto.', 'Não comemora ainda. Nem eu comemoro.'],
    'Largada é concentração, não força. Aprendi isso no primeiro dia de equipe.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'Mantém a cabeça fria, piloto. Ainda tem corrida.'],
    'Faltam {left}. Ritmo constante, sem passar da linha vermelha.',
    [['Você sumiu do espelho.', 'Não te vejo mais no retrovisor.'], 'Não relaxa. Volta pra linha e ataca a próxima curva.'],
    'Com {gap} de folga eu podia aliviar. Na fábrica, quem alivia perde a vaga.',
    ['{gap}.', 'O mesmo que eu abria nos treinos da equipe. Meu companheiro ficava furioso.'],
    'Faltam {left}. Lembra: cada curva é uma prova, não um passeio.',
    ['Abri distância, {player}.', 'Isso não é humilhação. É só corrida de verdade.'],
    'Freada no ponto, ápice no lugar, saída limpa. Por isso {gap}.',
    [['Te espero na próxima curva?', 'Quer que eu tire o pé?'], 'Não. Corrida é corrida. Vem buscar.'],
    'Faltam {left} e o motor ainda tem fôlego. A linha vermelha agradece.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Você está {gap} na frente. Boa pilotagem. Agora deixa eu trabalhar.',
    ['Faltam {left}.', 'Corrida não se ganha na metade. Se ganha no fim.'],
    'Atrás, mas no ritmo. Na fábrica a gente chamava isso de paciência tática.',
    [['Bela linha, piloto.', 'Bonita tocada, {player}.'], 'Vou estudar a sua freada daqui de trás.'],
    'Meus alunos odeiam ficar atrás. Eu aprendi a gostar. É de onde se enxerga tudo.',
    ['{gap} atrás.', 'Ainda dentro da janela. Sem pânico.'],
    'Ponteiro na linha vermelha, cabeça fria. Eu chego.',
    ['Faltam {left}, piloto.', 'O suficiente pra uma freada bem feita mudar tudo.'],
    'Não faço manobra suja pra te passar. Prefiro perder limpo. Mas não vou perder.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Um aluno mandou mensagem perguntando se eu tô ganhando.', 'Ainda não respondi. Depende de você, piloto.'],
    'Oito anos de equipe de fábrica. Acordava às cinco pra treinar freada no frio.',
    ['Sabe por que me chamam de Redline?', 'Levo o motor até a linha vermelha e nunca passo. Disciplina.'],
    'Um aluno bateu o carro de novo. Passei a noite inteira na garagem com ele.',
    [['Faltam {left}.', 'Ainda faltam {left}.'], 'Bom tempo pra pensar no ponto de frenagem da próxima curva.'],
    ['Saí da fábrica porque queriam vitória a qualquer custo.', 'Eu queria corrida limpa. Simples assim.'],
    ['Pergunta séria, {player}:', 'você já ensinou alguém a pilotar? Dá trabalho, mas vale.'],
    'Ainda corro com o traje da época da equipe. Serve até hoje. Disciplina, piloto.',
    ['Meus alunos acham que eu nunca erro.', 'Eu corro limpo pra eles terem onde se espelhar.', 'Não conta pra eles.'],
    'Antes de correr: pressão dos pneus, óleo e o traçado revisado no papel. Sempre.',
    ['Primeira lição que eu dou pros alunos:', 'freia antes, acelera depois. Metade faz o contrário até hoje.'],
    'Corrida de verdade tem regra: não fecha na freada, não empurra na saída.',
    ['Respira na reta, piloto.', 'Quem respira, freia melhor. E ainda faltam {left}.'],
    'Meu engenheiro da fábrica dizia: "o carro fala, o piloto escuta". Ainda escuto.',
    ['Meus alunos querem me vencer um dia.', 'Eu torço por isso. Só não hoje, nem amanhã.'],
    'Ponteiro na linha vermelha não é coragem. É saber até onde o motor aguenta.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Passei limpo, {player}.', 'Espaço deixado, espaço respeitado.'],
    'Te passei por dentro, sem encostar. É assim que se faz, piloto.',
    [['Licença.', 'Com licença, piloto.'], 'Mergulhei no ponto certo. Sem pressa, sem toque.'],
    'Ultrapassagem de manual da fábrica. Pena que meus alunos não estavam vendo.',
    ['Passei.', 'Mas corrida não acaba na ultrapassagem. Vem atrás.'],
    'Te passei na saída da curva. O ápice foi meu.',
    ['Até a próxima curva, {player}.', 'Ou até você me devolver o lugar. Vamos ver.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Bela ultrapassagem, piloto.', 'Limpa. Gostei. Agora vou te devolver.'],
    'Me passou bonito. Meus alunos teriam me mandado mensagem rindo agora.',
    [['Boa.', 'Bem feito.'], 'Você achou o espaço que eu deixei aberto, {player}. Erro meu.'],
    'Fui ultrapassado. Na fábrica isso valia uma reunião de duas horas.',
    ['Respeito.', 'Mas eu ainda tenho a próxima freada.'],
    'Me passou sem encostar. Isso é corrida de verdade. Agora aguenta.',
    ['Tá na frente, piloto.', ['A corrida continua.', 'Ainda tem muita curva.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Errei o ponto de frenagem.', 'Oito anos de fábrica e ainda erro. Humildade.'],
    'Guard-rail. Passei da linha vermelha da curva. Lição anotada.',
    [['Bati.', 'Encostei.'], 'Não vou culpar a pista. A culpa é do piloto.'],
    'Carro parado na pista e desviei tarde. Meus alunos iam rir a semana toda.',
    ['Tudo certo, {player}.', 'Carro inteiro, piloto inteiro. A corrida continua.'],
    'Encostei no muro. Agora entendo como os meus alunos se sentem toda semana.',
    'Um erro, uma lição. Voltando pra linha.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei!', 'Isso não é corrida limpa, {player}.'],
    'Encostou de propósito? Na fábrica isso dava punição. Aqui só dá motivo.',
    [['Cuidado aí!', 'Olha a porta!'], 'Respeito é a primeira regra da pista, piloto.'],
    'Toque desnecessário. Esperava mais de você.',
    ['Calma, piloto.', 'Toque assim é de quem ainda tá aprendendo. Eu digo isso pros meus alunos também.'],
    'Bateu no R34? Tudo bem. Agora a gente resolve na freada.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Foi mal, piloto.', 'Erro meu. Calculei mal o espaço.'],
    'Encostei. Desculpa de verdade. Não é o meu jeito de correr.',
    [['Desculpa.', 'Perdão.'], 'Te devo uma, {player}. Devolvo na próxima reta, sem toque.'],
    'Toque meu. Na fábrica eu pediria desculpas na reunião. Peço agora.',
    'Freei tarde e encostei. Tô passando tempo demais com os meus alunos. Foi mal.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}.', 'Isso é corrida de verdade.'],
    'Faltam {left} e você porta com porta. Espaço pros dois, piloto.',
    [['Deixo espaço.', 'Tem lugar pros dois.'], 'Mas não te dou a curva.'],
    'Disputa limpa assim eu não via desde a época da fábrica.',
    ['Porta com porta.', 'Quem frear primeiro perde. Quem frear tarde demais também.'],
    'Encosta não, piloto. Disputa se resolve na freada.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Cabeça fria até a bandeira.'],
    'Reta final. Ponteiro na linha vermelha, e nem um fio além.',
    ['{gap} de folga no fim.', 'Nada está ganho até cruzar a linha, piloto.'],
    'Último trecho. Vou mandar mensagem pros meus alunos assim que cruzar.',
    [['Quase lá.', 'Falta pouco.'], 'Termina a corrida, {player}. Até o fim, de verdade.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente.', 'Uma vez por ano eu me permito: R34 em duas rodas.'],
    'Meus alunos vivem pedindo pra eu fazer isso. Hoje, duas rodas por eles.',
    [['Olha só.', 'Só desta vez.'], 'Duas rodas, braço firme, motor na linha vermelha.'],
    'Faltam {left}. Duas rodas, só pra lembrar que eu também me divirto.',
    ['Não conta pra fábrica, {player}.', 'Piloto sério não anda em duas rodas. Mas hoje eu ando.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Peguei o seu vácuo na reta.', 'Saí no ponto certo e passei. Corrida de verdade.'],
    'Freada tardia, ápice limpo. Assim se passa, piloto.',
    [['Pé embaixo até a linha vermelha.', 'Giro na linha vermelha.'], 'E te passei sem encostar.'],
    ['Passei na reta, {player}.', 'Motor afinado é motor respeitado.'],
    'Marcha certa, traçado certo. Te passei como na fábrica.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, piloto.', 'Não é o meu estilo. Mas funciona.'],
    'Te deixei na fumaça. Meus alunos iam adorar ver isso.',
    [['Derrapei controlado.', 'Um drift controlado.'], 'Sem passar da linha vermelha.'],
    ['Contraesterço curto, {player}.', 'Treino de chuva da época da fábrica.'],
    'Deslizando, mas no traçado. Disciplina até de lado.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas.', 'Meus alunos nunca vão acreditar.'],
    'Te ultrapassei inclinado. Isso não estava no manual da fábrica.',
    [['Só desta vez.', 'Raro, hein?'], 'R34 sobre duas rodas, {player}.'],
    ['Empinado, piloto.', 'Não conta pra ninguém da equipe.'],
    'Passei em duas rodas e voltei pro chão no ponto de frenagem. Precisão.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta.', 'Bom motor. Melhor ainda o pé.'],
    'Pegou meu vácuo e saiu na hora certa. Corrida limpa, piloto.',
    [['Que freada.', 'Freada no limite.'], 'Respeito, {player}. Agora é minha vez.'],
    ['Pé embaixo, piloto.', 'Você também mora na linha vermelha.'],
    'Mais velocidade na saída que eu. Vou estudar isso.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado.', 'Bonito. Meus alunos iam querer aprender com você.'],
    'Derrapou e me passou. Arriscado, mas bem feito.',
    [['Bom drift, piloto.', 'Drift limpo, piloto.'], 'Mas de lado se perde tempo na saída.'],
    ['Me deixou na fumaça, {player}.', 'Vou devolver no grip.'],
    'Passou deslizando. Meus alunos fazem igual, só que batem logo depois.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?', 'Em oito anos de fábrica eu nunca vi isso.'],
    'Carro inclinado me passando. Isso é exibição, não corrida. Mas funcionou.',
    [['Essa é nova.', 'Que coisa.'], 'Sobre duas rodas, {player}? Respeito.'],
    ['Me passou empinado.', 'Não deixa os meus alunos verem isso, eles vão querer tentar.'],
    'Duas rodas no ar e controle total. Isso tem treino por trás.',
  ],
};
