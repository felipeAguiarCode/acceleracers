/**
 * CHAMPAGNE: Kyoya Himuro, number one host of a night club, in a champagne-coloured 512 TR. Charming and gallant,
 * always in good taste and never sexual: florid compliments, roses, toasts, rounds on the house, the perfect hair.
 * He treats the duel as a gala night or a first date, calls the player "meu caro" or "estrela", loves a grand
 * entrance at the start and loses with a feigned elegance. Every line of CHAMPAGNE (R340): see src/battle/lines.ts
 * and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'A primeira rodada é por minha conta. A vitória também.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, estrela. A primeira rodada é sempre por minha conta. Hoje ela vem servida com escapamento.',
    ['{player}, que honra!', 'Reservei a melhor mesa da casa pra você: a que fica bem atrás de mim.'],
    'Penteei o cabelo três vezes pra essa corrida. O vento vai tentar estragar. Você também, meu caro.',
    [['Um brinde, meu caro!', 'Um brinde, estrela!'], 'A você, à noite e à minha vitória. Não necessariamente nessa ordem.'],
    'Mandei gelar o champanhe antes de sair. Ele já sabe quem vai abrir a garrafa no final.',
    ['Trouxe uma rosa pra você, {player}.', 'Vou deixar no retrovisor. É por lá que você vai me ver a noite toda.'],
    'Número um do clube cinco anos seguidos. Ninguém chega a número um sem saber fazer uma entrada.',
    ['Que noite linda pra um encontro, estrela.', 'Eu escolhi a pista. Você escolhe a sua desculpa.'],
    'Sorria, meu caro. Perder pra mim é a experiência mais elegante que essa cidade oferece.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ai, estrela! Até o tombo saiu com estilo. Quase. Quer uma rosa pra consolar?',
    'Meu caro, essa entrada no guard-rail foi dramática demais até pra mim.',
    'Que desperdício! Era pra gente brindar no final, não você brindar com o muro.',
    'Calma, estrela. Respira, ajeita o cabelo e volta. O show precisa de você.',
    'Nem no clube eu vi uma saída de cena tão desastrada. Mas tem charme, admito.',
    'Vou pedir uma rodada de consolo pra você. Água com gás, que você está precisando.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Vitória servida, meu caro. A primeira rodada foi minha, a última também. Volte sempre, a casa adora você.',
    'Um brinde a você, estrela: perdeu com uma elegância que quase me deu pena. Quase. Champanhe pra todos!',
    'Ganhei, mas a noite foi da sua companhia. Guarde a rosa, meu caro. Na próxima eu reservo a mesa de novo.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi? Que charme da sua parte. Eu finjo que deixei, você finge que acredita. Um brinde, estrela.',
    'Meu cabelo continua perfeito, então tecnicamente não perdi tudo. Parabéns, meu caro. A rodada é sua.',
    'Vencido por uma estrela. Há derrotas piores. Abre o champanhe, meu caro: hoje a taça é sua. Merecida.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Que entrada!', 'O clube inteiro ia aplaudir de pé agora 🥂'],
    'Saí como quem entra num salão de gala, meu caro: com todo mundo olhando.',
    [['A primeira rodada já foi servida.', 'Largada servida, estrela.'], 'E você ainda está lendo o cardápio.'],
    ['Larguei, {player}.', 'Sem desmanchar um fio de cabelo. Repara.'],
    'Uma boa noite começa com uma boa entrada. A minha sempre começa assim.',
    'Arranquei tão bonito que até o sinal ficou corado.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, estrela.', 'Distância elegante. Nem perto, nem longe demais. Quer dizer, longe.'],
    'Faltam {left} e eu já estou escolhendo a taça do brinde.',
    [['Sinto sua falta, meu caro.', 'Saudade de você, estrela.'], 'Você está tão longe que nem dá pra elogiar direito.'],
    'Daqui da frente a vista é linda. Só falta você nela, {player}.',
    ['{gap}.', 'É a distância entre um cliente e o número um da casa.'],
    'Faltam {left}. Já mandei separar uma rosa pro segundo lugar.',
    ['Ajeitei o cabelo no retrovisor.', 'Aproveitei e procurei você. Nada. Só a noite.'],
    'Com {gap} de folga dá até pra pedir uma segunda rodada.',
    [['Pode descansar, estrela.', 'Respira, meu caro.'], 'Eu mantenho a festa animada aqui na frente.'],
    'Champanhe gelando, {gap} de vantagem e uma lua dessas. Que noite, meu caro.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Você na frente, estrela? Cavalheiro deixa passar primeiro. Por pouco tempo.',
    ['{gap} atrás.', 'Um bom anfitrião deixa o convidado brilhar um pouco.'],
    'Faltam {left}. Tempo de sobra pra uma entrada triunfal, meu caro.',
    [['Gostei da vista daqui.', 'Que vista, estrela.'], 'Mas eu prefiro ver você pelo retrovisor, {player}.'],
    'O champanhe ainda não está gelado o bastante. Por isso estou atrás. Paciência.',
    ['Faltam {left}, estrela.', 'A melhor parte da noite sempre fica pro final.'],
    'Meu cabelo perdeu o volume com esse vento. É a única desculpa que eu aceito.',
    ['{gap} de você?', 'Isso é só a distância de um brinde. Eu atravesso já.'],
    'Corre bonito, meu caro. Mas o último brinde da noite é sempre meu.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe o segredo de um bom brinde, estrela?', 'Olhar nos olhos. Pena que você só aparece no retrovisor.'],
    'Meu cabelo leva quarenta minutos. A corrida, uns dez. Prioridades, meu caro.',
    ['No clube me chamam de "Majestade da Madrugada".', 'Exagero deles. Eu prefiro "o número um".'],
    'Ontem uma cliente chorou quando elogiei os sapatos dela. Hoje elogio seus pneus.',
    [['Faltam {left}.', 'Ainda faltam {left}.'], 'Tempo perfeito pra uma conversa agradável. Como foi seu dia, estrela?'],
    'Mandei pintar a 512 cor de champanhe depois da melhor noite da minha vida.',
    ['Pergunta sincera, {player}:', 'você prefere rosas vermelhas ou brancas? É pro pódio.'],
    'Um cavalheiro nunca conta quantas rosas deu numa noite. Mas foram sessenta.',
    ['A taça certa muda tudo.', 'Champanhe em copo de plástico é crime. Corrida sem estilo também.'],
    ['Hoje é noite de gala no clube.', 'Saí mais cedo só pra correr com você. Sinta-se especial, estrela.'],
    ['Meu espelho de bolso caiu no tapete.', 'Momento mais tenso da noite até agora. Desculpa, meu caro.'],
    'Já brindei com gente importante, estrela. Ninguém corria assim. Não espalha.',
    ['Faltam {left}, meu caro.', 'Daria tempo de dançar uma valsa inteira. Eu conduzo.'],
    'Rodada de elogios: carro lindo, linhas limpas e um retrovisor cheio de mim.',
    ['Minha regra de ouro:', 'nunca deixar uma taça vazia nem um rival sem elogio.', 'Você está ótimo, estrela.'],
    'O gelo do balde derrete em vinte minutos. Até lá, essa corrida está resolvida.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Com licença, estrela.', 'Perdão, meu caro.'], 'Prometo devolver o lugar. Mentira, mas foi charmoso.'],
    'Passei. Deixei uma rosa no seu para-brisa, meu caro. Figurativamente.',
    ['Te passei, {player}.', 'Como quem atravessa o salão até a pista de dança.'],
    'Ultrapassagem servida na taça certa, estrela. Saúde!',
    ['Até logo, estrela.', 'Te espero no pódio com duas taças. Uma é minha. A outra também.'],
    'Passei sem desmanchar o cabelo. O segredo é o fixador, meu caro.',
    ['Rodada por minha conta!', 'Pode pedir a sua lá atrás, {player}.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Que ousadia, estrela!', 'Adoro gente ousada. Mas só até certo ponto.'],
    'Me passou? Vou fingir que foi gentileza minha. O clube inteiro vai acreditar.',
    [['Ai!', 'Uh!'], 'Doeu mais que cliente indo embora sem se despedir, {player}.'],
    'Bela manobra, meu caro. Merece um brinde. Que eu faço quando te passar de novo.',
    ['Pode ir na frente.', 'Cavalheirismo. Ou foi o que eu disse pro meu orgulho.'],
    'Você brilha, estrela. Mas champanhe brilha mais. E já já volta pra frente.',
    ['Me passou, {player}?', ['Que noite surpreendente.', 'Que encontro inesquecível.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai, meu cabelo!', 'O carro tudo bem. Mas o cabelo, estrela!'],
    'Encostei no guard-rail. Ele pediu um autógrafo, eu não pude negar.',
    [['Derrubei as rosas.', 'As rosas voaram pelo banco.'], 'Uma tragédia em pétalas, meu caro.'],
    'Bati. Nada que um bom perfume e um sorriso não resolvam.',
    ['Não olha, {player}!', 'Um número um nunca é visto num momento deselegante.'],
    'Um carro parado no meio da pista? Que falta de etiqueta.',
    'Arranhei a pintura cor de champanhe. Vou ter que brindar com água hoje.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Que ousadia, meu caro!', 'Nem no clube alguém encosta em mim sem reserva.'],
    'Bateu na minha 512? Essa pintura custou mais que uma noite de gala, estrela.',
    [['Ei, ei, ei!', 'Ora essa!'], 'Assim você amassa a porta e o meu coração, {player}.'],
    'Um toque desses sem ser convidado? Que falta de modos.',
    ['Quer chamar minha atenção, estrela?', 'Manda uma rosa. Funciona melhor.'],
    'Encostou no meu carro? A rodada de cortesia acabou de ser cancelada.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Perdão, estrela!', 'Me inclinei pra te cumprimentar e exagerei.'],
    'Encostei? Considere um beijo na mão. De lata.',
    [['Ops.', 'Oh.'], 'O carro se empolgou com a sua presença, {player}.'],
    'Foi mal, meu caro. Estava ajeitando o cabelo no retrovisor.',
    'Um esbarrão elegante, não acha? No clube a gente chama isso de dança.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Parece até que a gente está entrando juntos no baile.'],
    'Faltam {left} e você ao meu lado. Que companhia agradável, estrela.',
    [['Cuidado com a pintura!', 'Olha o retrovisor, meu caro!'], 'É cor de champanhe, não cor de pancada.'],
    'Tão perto que dá pra brindar pela janela. Abaixa o vidro, estrela.',
    ['Porta com porta.', 'Igual dança lenta. Só que a duzentos e cinquenta por hora.'],
    'Encosta mais um pouco e eu te tiro pra dançar.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Alguém traz as taças, por favor.'],
    'Reta final, estrela. O champanhe já está suando no balde.',
    ['{gap} de vantagem.', 'A noite termina como começou: comigo na frente.'],
    'Último trecho, meu caro. Prepara o sorriso pra foto do brinde.',
    [['Quase lá.', 'Falta pouco.'], 'A última rodada também é minha, {player}.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente.', 'Hora da dança: vou deslizar de lado como numa valsa.'],
    'Um pouco de espetáculo, estrela. Olha essa 512 de lado, toda elegante.',
    [['Segura a taça!', 'Segura as rosas!'], 'Vou fazer um drift digno de gala.'],
    'Faltam {left}. Dá tempo de um drift pra plateia. Sorriam!',
    ['Repara, {player}.', 'Fumaça cor de champanhe. Brincadeira. Mas o drift é de verdade.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Peguei seu vácuo, estrela.', 'Obrigado pela gentileza. Eu agradeço passando.'],
    'Pé embaixo na reta e nem um fio de cabelo fora do lugar.',
    [['Freei lá no fim, meu caro.', 'Freada tardia, estrela.'], 'Uma boa entrada exige coragem.'],
    ['Te passei na reta, {player}.', 'Doze cilindros de pura cortesia.'],
    'Motor cantando e potência servida em taça. Te passei com classe.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, estrela.', 'Como quem gira no salão com o par certo.'],
    'Te deixei na fumaça. Considere um véu de gala, meu caro.',
    [['Derrapei com elegância.', 'Um drift de cortesia.'], 'E te passei sem perder a pose.'],
    ['Contraesterço suave, {player}.', 'Igual servir champanhe sem derramar.'],
    'Deslizando ao seu lado e indo embora. Saída à francesa, estrela.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, estrela!', 'Até eu me surpreendi. Que noite!'],
    'Te ultrapassei inclinado, como quem faz uma reverência. Boa noite, meu caro.',
    [['Segura minhas rosas!', 'Ai, a taça!'], 'A 512 subiu sobre duas rodas e te passou.'],
    ['Empinado, {player}.', 'Uma entrada inédita até pra mim.'],
    'Passei sobre duas rodas e o cabelo nem mexeu. Mentira, mexeu um pouco.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, estrela?', 'Gostei da potência. Odiei o resultado.'],
    'Pegou meu vácuo? Que intimidade, meu caro.',
    [['Que freada!', 'Freada corajosa!'], 'Admito: você sabe fazer uma entrada.'],
    ['Pé embaixo, {player}.', 'Tão rápido que nem deu tempo de te elogiar.'],
    'Me passou no motor. No charme, ainda estou na frente, estrela.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Que dança bonita, estrela. Devolvo já.'],
    'Derrapando ao meu lado. Pelo menos foi com estilo.',
    [['Que drift, meu caro!', 'Belo drift, estrela!'], 'Mereceu uma rosa. Uma pequena.'],
    ['Me deixou na fumaça, {player}.', 'Meu cabelo vai cheirar a pneu a noite inteira.'],
    'Passou deslizando. Um passo de dança que eu não ensinei.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas, estrela?', 'Que entrada! Quase tão boa quanto as minhas.'],
    'Um carro inclinado me passando. Isso o clube precisa ver.',
    [['Bravo!', 'Que ousadia!'], 'Sobre duas rodas e ainda com classe, {player}.'],
    ['Me passou empinado.', 'Vou contar no clube que foi uma homenagem a mim.'],
    'Duas rodas no ar e eu aqui, de queixo caído. Brinde a você, meu caro.',
  ],
};
