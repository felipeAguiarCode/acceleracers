/**
 * SLOW BURN: Koji Arakawa, a garage tuner in a cap, curly hair and a thin beard, with a white 911 Carrera RS still in
 * its factory paint. Speaks slowly and philosophises about curves, singing tyres and old cars kept well; nothing
 * rattles him. Loves air-cooled engines and hand-widened arches, calls everybody "irmão" and never hurries ("sem
 * pressa", "calma"). No smoking talk and no real tuning shops. Every line of SLOW BURN (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Sem pressa, irmão. A curva espera, o pneu canta e você fica.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Sem pressa, {player}. Senta, respira. O motor tá esquentando o óleo e eu tô esquentando a paciência.',
    ['E aí, irmão.', 'Ouve esse chiado? É o motor refrigerado a ar respirando. Ele gosta de noite fria.'],
    'Pintura de fábrica, irmão. Nunca retoquei. Carro velho bem cuidado não precisa de maquiagem.',
    ['Calma, {player}.', 'A curva não sai do lugar. Ela espera a gente. Sempre esperou.'],
    'Passei a tarde na garagem ajustando a ventoinha. Agora o boxer canta. Bora ouvir junto, irmão.',
    [['Já ouviu um boxer refrigerado a ar de madrugada?', 'Conhece o som de um seis-cilindros refrigerado a ar?'], 'Então presta atenção, irmão. É a melhor música da noite.'],
    'Todo mundo tem pressa hoje em dia. Eu tenho um 911 velho e uma noite inteira. Tô no lucro, irmão.',
    ['Uma regra da minha garagem, {player}:', 'quem corre com raiva quebra o carro. Quem corre com calma volta pra casa.'],
    'Sem pressa, irmão. Vou de lado em toda curva e vou chegar. Do jeito que tem que ser.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Calma, irmão. Respira. O guard-rail não tem culpa. A pressa tem.',
    'Viu? A curva esperou. Você é que não esperou ela.',
    'Ih, irmão. Isso aí é uma semana de garagem, no mínimo. Sem pressa pra consertar.',
    'Carro também sente, irmão. Esse aí vai ficar chateado com você um tempo.',
    'Devagar se vai longe, irmão. Rápido demais se vai pro muro.',
    'Tudo bem, irmão. Todo mundo bate um dia. O segredo é bater pouco e aprender muito.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Sem pressa, irmão, e ainda assim cheguei primeiro. Aparece na garagem amanhã: tem café e um motor pra abrir.',
    'Foi bonito, irmão. A curva esperou, o pneu cantou e você ficou. Como eu disse. Sem mágoa, viu?',
    'Ganhei, mas quem ganhou mesmo foi a noite. Ar fresco, motor respirando e um bom rival. Valeu, irmão.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Você foi mais rápido, irmão. Tudo bem. Eu volto pra garagem, abro o motor e aprendo. Sem pressa.',
    'Perdi com calma, irmão. Melhor que ganhar com raiva. Revanche quando quiser, a garagem tá sempre aberta.',
    'Belo braço, irmão. O 911 gostou de você. Ele não gosta de muita gente. Volta mais vezes.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Saí na frente, irmão.', 'Sem pressa. Só aconteceu 😌'],
    'Largada macia. Motor refrigerado a ar não gosta de tranco.',
    [['Calma, {player}.', 'Devagar, {player}.'], 'Largar bem não é largar com raiva. É largar com cabeça.'],
    'O boxer acordou bem-humorado hoje, irmão. Dá pra sentir.',
    ['Viu essa saída?', 'Trinta anos de carro, irmão. O pé já sabe sozinho.'],
    'Saí na frente sem pisar fundo. Paciência também empurra, irmão.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, irmão.', 'Nem precisei correr. Só não parei.'],
    'Faltam {left}. Dá tempo de ouvir o motor respirar em cada curva.',
    [['Cadê você, irmão?', 'Sumiu, irmão?'], 'Sem pressa. A estrada é comprida. Te espero na chegada.'],
    'Já são {gap}. Isso é o que dá cuidar bem de carro velho, {player}.',
    ['Faltam {left}.', 'Vou devagarinho de lado aqui. A curva merece carinho.'],
    'O ar frio da noite tá entrando no motor. Refrigerado a ar adora madrugada.',
    ['Calma, {player}.', 'Ninguém chega antes da hora. Eu só cheguei antes de você.'],
    '{gap} de folga. Dá pra baixar o vidro e sentir o cheiro de pneu quente.',
    [['Tá tranquilo aqui, irmão.', 'Tá sossegado aqui na frente.'], 'Só eu, o boxer e a lua.'],
    'Na garagem eu digo: carro bom não corre, flui. Hoje ele tá fluindo, irmão.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['{gap} atrás, irmão.', 'Tudo bem. Quem tem pressa é você.'],
    'Faltam {left}. Muita estrada ainda. Calma.',
    'Tô atrás, irmão. Daqui eu vejo melhor seu traçado. E aprendo.',
    [['Sem pressa, Koji.', 'Calma, Koji.'], 'O pneu ainda nem esquentou direito.'],
    'Você tá andando bem, irmão. Aproveita. A curva lá na frente vai cobrar.',
    ['Faltam {left}.', 'Carro velho é igual tartaruga, irmão: não para.'],
    'Deixa o motor respirar, {player}. Daqui a pouco ele te alcança.',
    ['Ei, irmão.', 'Não olha muito o retrovisor. Faz mal pro pescoço e pra corrida.'],
    'Estar atrás também é estar na estrada, irmão. Já é bom.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe por que eu gosto de motor refrigerado a ar?', 'Porque ele respira igual gente. Sente o frio, sente o calor.'],
    'Esse 911 tem a pintura de fábrica, irmão. Branquinha. Trinta anos sem retoque.',
    ['Pergunta, {player}:', 'você já abriu um motor?', 'Devia. Aprende mais que em mil corridas.'],
    'Faltam {left}. Dá tempo de contar do dia em que achei esse carro num celeiro.',
    [['Para-lamas alargados, irmão.', 'Viu os para-lamas alargados?'], 'Fui eu que fiz, na mão, numa garagem sem pressa.'],
    'Na minha garagem tem um rádio velho que só pega uma estação. Nunca troquei.',
    ['Sabe qual é o segredo, irmão?', 'Óleo trocado na hora, pneu calibrado e cabeça fria.'],
    'Tem gente que lava o carro todo dia. Eu converso com o meu. Funciona melhor.',
    ['Calma, {player}.', 'Você tá apertando o volante. Solta um pouco. O carro sente.'],
    'Café de garrafa térmica e motor esfriando de madrugada. Felicidade, irmão.',
    [['Carro velho tem alma, irmão.', 'Todo carro velho tem alma.'], 'Os novos têm computador. É diferente.'],
    'Minha garagem não tem relógio. Lá dentro, o tempo anda de lado também.',
    ['Ei, irmão.', 'Ouve esse ronco grave quando eu tiro o pé.', 'Lindo, né? Ventoinha cantando.'],
    'Uma vez passei três meses ajustando um carburador. Valeu cada dia, irmão.',
    ['Faltam {left}.', 'Não conta os metros, irmão. Sente as curvas.'],
    'O pneu canta, a curva escuta. A gente só faz a ponte entre os dois, irmão.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Com licença, irmão.', 'Licença, irmão.'], 'Sem pressa, mas passando 😌'],
    'Passei, {player}. Devagarinho, do jeito certo.',
    ['Viu?', 'Não precisa ter raiva pra passar. Só precisa ter calma.'],
    'Te passei sem pressa. Carro velho chega, irmão. Sempre chega.',
    ['Tchau, irmão.', 'O 911 mandou lembranças.'],
    'Ultrapassagem tranquila. O boxer nem levantou a voz.',
    ['Fica de boa, {player}.', 'É só uma curva. Tem várias ainda.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Boa, irmão.', 'Bonito. Sem raiva nenhuma, só admiração.'],
    'Passou? Tudo bem, {player}. A estrada é comprida e eu não tenho pressa.',
    [['Ih, passou.', 'Opa, passou.'], 'Vai lá, irmão. Te vejo na próxima curva.'],
    'Calma, Koji. O carro mais rápido nem sempre é o que chega bem.',
    ['Belo braço, irmão.', 'Na garagem eu te ensino o resto.'],
    'Você passou com pressa, irmão. Pressa cansa pneu. Eu espero.',
    ['Aproveita a frente, {player}.', ['O 911 vem vindo, devagar e sempre.', 'Carro velho não desiste, irmão.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Opa.', 'Tudo bem, irmão. Foi só um beijo no guard-rail.'],
    'Bati. Calma. Respira. O carro tá bem. Eu tô bem. Seguimos.',
    [['Ih, raspei.', 'Ih, encostei.'], 'Amanhã a garagem conserta, {player}. Sem pressa.'],
    ['Não foi nada, irmão.', 'Para-lama alargado serve pra isso também.'],
    'A curva me cobrou pela pressa. Justo. Eu tava com um pouco hoje.',
    ['Calma, {player}.', 'Carro velho já bateu mais vezes que eu. Ele entende.'],
    'O 911 reclamou, mas perdoa. Trinta anos juntos, irmão.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei, irmão.', 'Calma. Esse carro tem pintura de fábrica.'],
    'Bateu? Tudo bem, {player}. Mas agora me deve uma tarde de garagem.',
    [['Opa, opa.', 'Ô, irmão.'], 'Sem pressa, que a estrada é larga.'],
    'Trinta anos sem retoque e você amassou numa noite. Sem mágoa. Pouca mágoa.',
    ['Respira, {player}.', 'Batida com raiva não ganha corrida.'],
    'Encostou no para-lama que eu alarguei na mão, irmão. Isso dói.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Foi mal, irmão.', 'Desculpa, irmão.'], 'O carro escorregou um pouco. Calma 😅'],
    'Encostei, {player}. Não foi de propósito. Nunca tenho pressa pra isso.',
    ['Ops.', 'Esse para-choque é antigo. Ele já viu coisa pior, irmão.'],
    'Desculpa, irmão. A traseira tem vontade própria de vez em quando.',
    ['Calma, {player}.', 'Foi só um toque. Ninguém se machucou. Nem a pintura.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, irmão?', 'Bonito. Duas máquinas conversando.'],
    'Faltam {left} e você do meu lado. Calma. Tem espaço pros dois.',
    [['Cuidado com o para-lama.', 'Olha o para-lama, irmão.'], 'Esse aí tem trinta anos de história.'],
    'Porta com porta, {player}. Respira junto comigo. Isso.',
    ['Que disputa, irmão.', 'Assim que eu gosto. Sem raiva, só curva.'],
    'Já andei colado com caminhão de mudança. Você é tranquilo, irmão.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}, irmão.', 'Sem pressa. A chegada não vai fugir.'],
    'Reta final, {player}. Vou chegar do jeito que vim: calmo.',
    ['{gap} na frente e a chegada ali.', 'O boxer já tá sonhando com a garagem.'],
    'Última parte, irmão. O pneu cantou a noite inteira. Agora é o fim da música.',
    [['Quase lá.', 'Tá acabando, irmão.'], 'Respira fundo. Aproveita os últimos metros.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, irmão.', 'De lado, bem devagarinho. Sem pressa nenhuma.'],
    '{gap} de folga. Dá pra deixar a traseira deslizar com carinho.',
    [['Escuta o pneu, {player}.', 'Ouve o pneu cantando, {player}.'], 'Vou de lado nessa curva pra ele cantar mais.'],
    'Faltam {left}. Vou de lado em cada curva. Elas merecem.',
    ['Calma, irmão.', 'Drift bom é igual café: devagar, quente e sem pressa 😌'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Peguei seu vácuo, irmão.', 'Sem pressa. Ele me trouxe até aqui.'],
    'Pé embaixo na reta, mas com calma no coração, {player}.',
    [['Freei depois, irmão.', 'Freada no tempo certo, irmão.'], 'Sem pressa no pé, só na hora exata.'],
    ['Passei na reta, {player}.', 'O boxer refrigerado a ar respirou fundo e foi.'],
    'Motor velho com giro novo. Te passei no traçado de sempre.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, irmão.', 'Bem devagar. Do jeito que a curva gosta.'],
    'Derrapei com calma e passei. Ninguém se assustou. Nem o pneu.',
    [['Traseira solta, irmão.', 'Soltei a traseira, irmão.'], 'Drift sem pressa é o que mais chega.'],
    ['Sente a fumaça, {player}?', 'É o pneu cantando a música dele.'],
    'Contraesterço macio, mão leve. A curva espera e eu passo.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, irmão.', 'Sem querer. O 911 tem dessas.'],
    'Te passei inclinado, {player}. Calma, foi só um pouquinho.',
    [['Opa, inclinou.', 'Ih, empinou.'], 'Passei sobre duas rodas. Carro velho tem suas manias.'],
    ['Ultrapassagem em duas rodas.', 'Não conta pra ninguém da garagem, irmão.'],
    'O 911 ficou de pé e passou. Até ele perdeu a calma hoje.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, irmão.', 'Potência é bom. Paciência é melhor. Veremos.'],
    'Pegou meu vácuo e foi. Justo, {player}. O vento é de todo mundo.',
    [['Que freada, irmão.', 'Freada tardia, hein, irmão.'], 'Cuidado. A curva cobra quem tem pressa.'],
    ['Passou na velocidade, {player}.', 'Tudo bem. Meu motor gosta de chegar inteiro.'],
    'Muitos cavalos, irmão. Os meus são poucos, mas são velhos amigos.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado, irmão?', 'Bonito. Bem bonito mesmo.'],
    'Derrapou na minha frente com estilo. Respeito, {player}.',
    [['Belo drift, irmão.', 'Que drift bonito, irmão.'], 'Faltou só um pouco mais de calma na saída.'],
    ['Saiu deslizando, {player}.', 'O pneu cantou alto. Eu gostei da música.'],
    'Me deixou na fumaça, irmão. Tudo bem. Fumaça passa, curva fica.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas, irmão?', 'Calma. Assim você assusta o carro.'],
    'Carro inclinado me passando. Bonito, mas cansa a suspensão, {player}.',
    [['Ih, inclinou.', 'Opa, empinou.'], 'Duas rodas no ar e passou. Respeito, irmão.'],
    ['Me passou empinado, {player}.', 'Sem pressa. O chão sempre volta.'],
    'Sobre duas rodas, irmão? Carro de garagem nenhuma aguenta isso muito tempo.',
  ],
};
