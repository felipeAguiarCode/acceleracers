/**
 * IVORY DON (Genzo Kurogane, ivory NSX Type S-Zero, perfect slow lines, a rare drift to show off): the patriarch of the
 * Kurogane family. Silver hair, ivory hat, old-world charm: he speaks slowly and with authority, in proverbs and
 * lessons ("no meu tempo"), respects talent and ends a good duel with a "proposta". He weighs his son Shin
 * ("meu filho"), trusts Mirei's books, admires Lola's temper and is fond of loyal Tetsuo. Every line of IVORY DON
 * (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Na minha idade ninguém me ultrapassa. No máximo, me acompanha.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, meu jovem. Na minha idade não se corre: se ensina. Hoje a aula é de graça. A próxima, não.',
    ['Então você é o tal {player}.', 'Meu filho falou de você. Mal, como fala de todo mundo. Vamos ver se ele tem razão.'],
    'No meu tempo, as corridas se decidiam na palavra. Hoje se decidem no asfalto. Eu prefiro as duas.',
    ['Tenho uma proposta.', 'Se você me acompanhar até o fim, eu escuto o que tem a dizer. Pouca gente consegue.'],
    'Este chapéu marfim tem quarenta anos e nunca saiu da cabeça numa curva. Hoje não vai ser diferente.',
    [['A Mirei me entregou o seu relatório.', 'A Mirei já me mostrou a sua ficha.'], 'Curto. Isso é bom. Os longos costumam ser de quem me deve.'],
    'O Tetsuo lavou o carro, a Lola cuidou dos acertos, e eu vim pessoalmente. Considere uma honra.',
    ['Doze cilindros, {player}.', 'E sessenta anos de estrada. Os dois sabem esperar.'],
    'Corra com calma, jovem. Pressa é coisa de quem herdou. Eu construí.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Calma, meu jovem. No meu tempo, quem batia ainda pedia desculpas ao guard-rail.',
    'Pressa. Sempre a pressa. É o que derruba os jovens e enriquece os velhos.',
    'Levante-se. Na estrada, como nos negócios, o que importa é como se volta.',
    'Já vi muita gente bater nesta curva. Poucos voltaram para tentar de novo.',
    'O Tetsuo pode te rebocar. Ele adora ser útil. Eu adoro observar.',
    'Uma lição grátis, jovem: a curva não perdoa. Eu, às vezes, perdoo.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Você me acompanhou bem. Na minha idade, isso já é um elogio. Volte quando quiser aprender a segunda lição.',
    'Ninguém me ultrapassa, meu jovem. Mas guardei o seu nome. Talvez um dia eu tenha uma proposta para você.',
    'No meu tempo, quem perdia pagava o jantar. Hoje eu dispenso. Mas a Mirei vai anotar mesmo assim.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Então alguém me ultrapassou. Faz muito tempo. Poucas vezes tirei o chapéu, meu jovem. Este eu tiro para você.',
    'Você venceu com respeito, e respeito eu pago. Venha jantar com a família. Tenho uma proposta.',
    'Hoje a idade pesou. Não conte ao meu filho: ele ia achar que já pode sentar na minha cadeira.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Larguei sem pressa e ainda assim cheguei primeiro. Isso se chama experiência.',
    ['Uma boa saída, meu jovem.', 'No meu tempo, a gente saía assim e ainda acenava.'],
    [['O velho ainda sai bem.', 'Este velho ainda sabe sair.'], 'Diga isso ao meu filho, se o encontrar.'],
    'Doze cilindros não gritam. Eles anunciam.',
    ['Calma, {player}.', 'Largada é cumprimento. A conversa de verdade vem depois.'],
    'Na minha idade, sair na frente é educação. Ninguém deixa um velho esperando.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap}, meu jovem.', 'Não se aflija. No meu tempo, quem chegava perto de mim já era respeitado.'],
    'Faltam {left}. Lição: quem acelera em toda parte não chega a lugar nenhum.',
    [['Já são {gap}.', 'Distância de {gap}.'], 'A estrada é como a família: recompensa quem tem paciência.'],
    'Seus faróis estão longe. Como a minha juventude. Nenhum dos dois volta.',
    ['O Tetsuo perguntou se eu precisava de algo.', 'Disse que não. Só de um adversário mais perto.'],
    'Mantenho {gap} de folga. Velho não corre mais. Velho administra.',
    ['Restam {left}.', 'Meu filho estaria buzinando agora. Eu prefiro o silêncio.'],
    'Na minha idade, ninguém me ultrapassa. Você nem me acompanha, {player}.',
    ['Paciência, meu jovem.', 'Levei cinquenta anos para chegar aqui. Você tem {left}.'],
    [['Uma vantagem de {gap}.', 'Folga de {gap}, jovem.'], 'Não é pressa. É costume.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Você está {gap} à frente. Aproveite. Os velhos gostam de ver os jovens tentando.',
    ['Atrás de você, meu jovem.', 'É daqui que se aprende como alguém pensa.'],
    [['{gap} de distância.', 'Só {gap}.'], 'No meu tempo, isso se recuperava numa curva só. E ainda é meu tempo.'],
    'Faltam {left}. Já vi a noite virar muitas vezes. Esta ainda vai virar.',
    ['Calma, {player}.', 'Quem vai na frente abre o caminho. Quem vem atrás escolhe a hora.'],
    'Estar atrás não me ofende, jovem. Me informa.',
    ['Meu filho já estaria gritando.', 'A Lola, reclamando. Eu só observo. É mais eficiente.'],
    'Aprendi a esperar antes de você nascer, jovem. Nunca me arrependi.',
    ['Ainda faltam {left}.', 'Velho não corre atrás de ninguém. Velho espera a estrada trazer.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe de onde vem este chapéu, {player}?', 'Da minha primeira vitória, contra um homem que nunca tinha perdido.'],
    'No meu tempo não havia celular. Recado vinha em pessoa, e era respeitado.',
    ['Meu filho, o Shin, quer a cidade.', 'Eu quero que ele aprenda a merecer.', 'Um de nós vai se decepcionar.'],
    'A Mirei nunca errou uma conta em doze anos. Por isso eu durmo tranquilo.',
    [['A Lola tem o meu gênio.', 'A Lola puxou a mim.'], 'O Shin tem o meu nome. Às vezes eu queria inverter.'],
    'Faltam {left}. Tempo de sobra para uma proposta. Ainda não. Primeiro, a estrada.',
    ['O Tetsuo cantou para mim no meu aniversário.', 'Desafinou do início ao fim. Foi o melhor presente.'],
    'Toda proposta boa começa com um aperto de mão e termina em silêncio.',
    ['Um conselho, {player}:', 'nunca deva favores a quem sorri demais. Eu sorrio pouco.'],
    'Este carro tem a cor do meu chapéu. Na minha idade, a gente combina tudo.',
    ['Sessenta anos nestas estradas.', 'Elas mudaram de asfalto. Eu não mudei de linha.'],
    'Meu filho diz que eu sou antiquado. Ele herdou tudo de mim, menos a paciência.',
    ['Faltam {left}.', 'Na minha época, a gente aproveitava o caminho. Aproveite, jovem.'],
    'Respeito não se compra, jovem. Mas é curioso quanta gente tenta me vender.',
    ['A cidade dorme.', 'A família Kurogane, não.', 'Nós cuidamos das noites.'],
    'Já ouvi mais propostas do que você já fez curvas. Aceitei três.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com sua licença, meu jovem.', 'Os mais velhos passam primeiro.'],
    'Passei sem pressa. Quem tem a linha certa não precisa correr.',
    [['Perdoe o velho.', 'Desculpe o velho, {player}.'], 'É o costume. Ninguém fica na minha frente por muito tempo.'],
    'Uma ultrapassagem educada. No meu tempo, era assim que se fazia.',
    ['Agora me acompanhe.', 'É o máximo que posso oferecer.'],
    'A curva escolheu o mais paciente. Ela escolhe sempre.',
    ['Você estava na frente.', 'Estava. Um belo tempo verbal para um jovem aprender.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ora, ora.', 'Faz tempo que alguém tenta isso, {player}.'],
    'Você passou o velho. Ousado. Vamos ver se aguenta o peso de estar na frente.',
    [['Interessante.', 'Muito bem.'], 'Na minha idade, a gente aprende a admirar antes de responder.'],
    'Deixei passar. Às vezes é preciso ver o adversário de costas para entendê-lo.',
    ['Talento.', 'Eu reconheço quando vejo. E sempre faço uma proposta depois.'],
    'Meu filho já teria jogado o carro em você. Eu prefiro esperar a curva.',
    ['Aproveite a frente, jovem.', 'O velho chega devagar, mas chega.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Toquei no guard-rail.', 'Até o velho erra. Raramente. Não conte a ninguém.'],
    'Um carro civil na minha frente. No meu tempo, as pessoas abriam caminho.',
    [['Um arranhão no marfim.', 'Marquei a pintura marfim.'], 'O Tetsuo vai ficar inconsolável.'],
    'A estrada me lembrou da idade. Agradeço, mas eu não pedi.',
    ['Está tudo bem, {player}.', 'O chapéu não saiu do lugar. Isso é o que conta.'],
    'A Mirei vai lançar o conserto no livro. Ela não poupa nem a mim.',
    'Sessenta anos sem um erro assim. O sexagésimo primeiro começou mal.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Você encostou no meu carro, jovem.', 'No meu tempo, isso exigia um pedido de desculpas formal.'],
    'Falta de modos. Vou perdoar uma vez. Só uma, {player}.',
    [['Cuidado com o marfim.', 'Olhe a pintura, jovem.'], 'Algumas cores não se repintam. Algumas dívidas também não.'],
    'Encostar num velho não é coragem. É pressa. E pressa custa caro.',
    ['Calma.', 'Eu não levanto a voz. Nunca precisei.'],
    'A Lola resolveria isso de outro jeito. Agradeça por ser eu.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Perdão, jovem.', 'A idade deixa a mão firme. Às vezes, firme demais.'],
    'Encostei? Considere um conselho de um velho. Sem palavras.',
    [['Um toque leve.', 'Só um toque.'], 'No meu tempo, era assim que se pedia passagem.'],
    'Foi o carro, {player}. Doze cilindros às vezes têm opinião própria.',
    ['Desculpe.', 'Mas você estava na linha que é minha há sessenta anos.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado com o velho.', 'Você tem coragem, {player}. Eu gosto disso.'],
    'Faltam {left} e você continua aqui. Isso merece uma conversa depois.',
    [['Bem perto, jovem.', 'Tão perto assim.'], 'No meu tempo, isso era sinal de respeito. Ou de briga.'],
    'Encostado assim, quase dá para apertar a sua mão. Quase.',
    ['Olhe pela janela, {player}.', 'Viu este chapéu? Ele não treme.'],
    'Quem corre ao meu lado aprende mais em um quilômetro que em um ano.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'A lição de hoje está quase no fim.'],
    'Reta final, meu jovem. Na minha idade, a gente aprecia cada metro.',
    [['{gap} de vantagem.', 'Ainda {gap}.'], 'Ninguém me ultrapassa. No máximo, me acompanha.'],
    'Últimos {left}. O Tetsuo já deve estar abrindo a porta do carro para mim.',
    ['A linha está perto.', 'Meu filho vai ouvir falar disso. Talvez aprenda alguma coisa.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} de folga.', 'Permita a um velho uma derrapagem. Só uma, pela memória.'],
    'No meu tempo, a curva de lado era para o público. Hoje o público é você.',
    [['Observe, meu jovem.', 'Preste atenção, jovem.'], 'Assim se desliza sem perder o chapéu.'],
    ['Restam {left}.', 'Tempo para lembrar a juventude: um drift lento e elegante.'],
    'Meu filho desliza para aparecer. Eu deslizo porque sei.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Freei depois de você, jovem.', 'Não por coragem. Por conhecer a curva há sessenta anos.'],
    'Doze cilindros na reta. Eles não têm pressa, mas chegam primeiro.',
    [['Peguei o seu vácuo.', 'Usei o seu vácuo.'], 'Um velho aceita o que a estrada oferece.'],
    'Traçado limpo, {player}. No meu tempo, isso bastava para passar qualquer um.',
    ['Velocidade é um dom.', 'Saber usá-la é que é herança.'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado.', 'Raramente faço isso. Considere um presente.'],
    'Uma derrapagem lenta e precisa. Assim se fazia no meu tempo.',
    [['Deixei um pouco de fumaça.', 'Um pouco de fumaça, jovem.'], 'Os velhos também sabem deixar lembranças.'],
    'Passei deslizando, sem tirar o chapéu. Prática, {player}.',
    ['Contraesterço suave.', 'A mão de um velho não hesita.'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Em duas rodas, na minha idade.', 'Não conte ao meu filho. Ele ia querer imitar.'],
    'Um velho inclinado numa brecha. Até eu me surpreendo às vezes.',
    [['Sobre duas rodas, jovem.', 'Em duas rodas, {player}.'], 'A última vez foi há trinta anos.'],
    'Passei empinado. O chapéu ficou. É isso que importa.',
    ['A fresta era apertada.', 'Passei de pé. No meu tempo, chamávamos isso de coragem.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Você me passou na reta.', 'Juventude e potência. Eu tive as duas um dia.'],
    'Usou o meu vácuo. Esperto. No meu tempo, isso também era permitido.',
    [['Freada corajosa, jovem.', 'Que freada, {player}.'], 'Coragem é bom. Juízo é melhor.'],
    'Mais velocidade que o velho. Vamos ver na curva.',
    ['Pé embaixo, não é?', 'A pressa ganha retas. A paciência ganha corridas.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado pelo velho.', 'Bonito. No meu tempo, a gente aplaudia.'],
    'Drift corajoso, {player}. O Shin teria inveja.',
    [['Muita fumaça, jovem.', 'Fumaça demais, {player}.'], 'O estilo é bom. A economia, nem tanto.'],
    'Passou deslizando. Eu reconheço talento, mesmo de lado.',
    ['Contraesterço firme.', 'Alguém te ensinou bem. Ou você aprendeu sozinho, o que é melhor.'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas, jovem?', 'No meu tempo, isso era coisa de circo. E o circo lotava.'],
    'Passou inclinado pelo velho. Ousadia se respeita.',
    [['Sobre duas rodas.', 'Empinado assim.'], 'A Lola vai querer conhecer você.'],
    'Passou empinado, {player}. Meu filho vai querer revanche por mim.',
    ['De pé na minha frente.', 'Equilíbrio é talento. Talento eu contrato.'],
  ],
};
