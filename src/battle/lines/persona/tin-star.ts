/**
 * TIN STAR: Cole Brannigan, the county sheriff, star on the hat and aviators on at midnight, racing off duty in a Gulf
 * Ford GT bought at the county auction. Laconic and dry, with a western drawl in Portuguese: "forasteiro", "parceiro",
 * "nesta cidade", the radar, the county. He has never arrested anybody: he just writes the ticket ("multa"), and he
 * leaves the line like a speed trap springing out from behind the billboard. Every line of TIN STAR (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Nesta estrada o limite de velocidade sou eu. E você passou.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, forasteiro. Eu tô de folga. Mas o bloco de multas nunca tira folga.',
    ['Xerife Brannigan.', 'Nesta estrada eu sou o condado inteiro, {player}.'],
    'Comprei esse Ford GT no leilão do condado. Era de um sujeito que corria demais. Ironia, né, parceiro?',
    ['Documento, {player}.', 'Brincadeira. Hoje eu não tô de serviço. Hoje eu só corro.'],
    'Vinte anos atrás do radar. Eu sei a sua velocidade só de ouvir o motor, forasteiro.',
    [['Nunca prendi ninguém, forasteiro.', 'Em vinte anos, nunca algemei ninguém.'], 'Pra que prender? A multa dói mais e dura mais.'],
    'Óculos escuros à meia-noite? É pra não ver o seu desespero no retrovisor, parceiro.',
    ['O sol se pôs faz tempo.', 'Mas nesta cidade quem marca a hora do duelo sou eu.', 'E a hora é agora.'],
    'Escuta, forasteiro: aqui tem duas leis. A do condado e a minha. A segunda é mais rápida.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Hm. Batida na pista do condado. Anotado como "excesso de confiança". Multa grave, forasteiro.',
    'Avisei que essa curva tinha placa. Ninguém lê placa nesta cidade.',
    'Essa sai caro, parceiro. Guard-rail é patrimônio do condado.',
    'Calma. Ninguém vai preso. Só vai levar uma multa do tamanho do seu orgulho.',
    'Vinte anos de serviço e ainda me impressiono com o que um forasteiro faz num muro.',
    'Tsc. Nem precisei do radar. O muro mediu sua velocidade por mim.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Duelo encerrado. Vitória do xerife. A multa fica no seu para-brisa, forasteiro. Paga até sexta.',
    'Nada pessoal, parceiro. Nesta estrada a lei chega primeiro. Sempre chegou.',
    'Hm. Boa tentativa. Mas o condado tem um único xerife, e ele acabou de cruzar a linha antes de você.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi. Tiro o chapéu pra você, forasteiro. Literalmente. Mas a multa por excesso de velocidade continua valendo.',
    'Bom duelo, parceiro. Faz tempo que ninguém deixava esse velho xerife comendo poeira.',
    'Você venceu. Não vou te prender. Nunca prendi ninguém. Mas vou lembrar dessa placa por muito tempo.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Saí do esconderijo.', 'Igual na blitz, forasteiro. Você nem viu de onde eu vim.'],
    'Vinte anos de tocaia atrás do outdoor. Ensina a sair rápido, parceiro.',
    [['Sinal verde.', 'Verde.'], 'A perseguição começou. Só que dessa vez quem foge sou eu.'],
    'Arrancada de blitz, carro de leilão. Dá certo toda vez 🤠',
    ['Viu essa largada, {player}?', 'O radar marcou. Pena que a multa é pra você.'],
    'Pisei. Na minha estrada ninguém sai na frente do xerife.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'Daqui eu já não vejo a sua placa, forasteiro.'],
    'Faltam {left}. Tempo de sobra pra preencher sua multa com letra caprichada.',
    ['Silêncio no rádio, {player}?', 'Normal. Forasteiro fica quieto quando o xerife some.'],
    'Já são {gap}. No meu condado isso é distância de vizinho.',
    [['Calmaria.', 'Estrada tranquila.'], 'Do jeito que o xerife gosta.'],
    'Tô tão na frente que dá pra montar uma blitz e esperar você passar',
    ['Radar marcando {gap}.', 'Tudo dentro da lei. A minha lei.'],
    'Faltam {left}, parceiro. Aproveita a paisagem. É de graça. A multa, não.',
    ['Ei, forasteiro.', 'Você tá devagar demais. Isso também dá multa no condado.'],
    [['{gap} de folga.', 'Folga de {gap}.'], 'Dá pra tomar um café na lanchonete do posto e voltar na frente.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma. Xerife bom não corre atrás. Espera na curva.',
    ['{gap} atrás.', 'Tô só confirmando sua velocidade, forasteiro. Pro relatório.'],
    'Faltam {left}. Já alcancei motorista apressado com muito menos estrada.',
    ['Andando rápido, {player}?', 'Tô vendo tudo. O radar tá ligado.'],
    'Pode ir na frente, parceiro. Quanto mais rápido, maior a multa.',
    [['Tô no seu rastro.', 'Tô na sua cola.'], 'A sirene tá só na minha cabeça. Por enquanto.'],
    'Nesta cidade ninguém fica na frente da lei por muito tempo, forasteiro.',
    ['Faltam {left}, {player}.', 'Dá tempo de sobra pra lei te alcançar.'],
    'Vinte anos de perseguição na estrada do condado. Paciência não me falta.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe por que eu nunca prendo ninguém?', 'Papelada demais.', 'Multa é uma folha só.'],
    'Esse chapéu já viu três prefeitos passarem. Nenhum ficou mais que eu.',
    ['Pergunta de rotina, {player}:', 'sabe a que velocidade estava? Não? Eu sei.'],
    'O pessoal do condado acha que eu tô pescando. Hm. De certa forma, tô.',
    [['Meu cavalo se chamava Pimenta.', 'Na fazenda do meu pai tinha uma égua, a Pimenta.'], 'Hoje a Pimenta é vermelha e tem oito cilindros.'],
    'Faltam {left}. Dá tempo de contar da vez que multei um trator a cento e dez.',
    ['Os óculos escuros de piloto?', 'Presente do primeiro forasteiro que eu multei. Mentira. Comprei no posto.'],
    'Nesta cidade todo mundo me conhece. Ninguém para de correr. Mas todo mundo paga.',
    ['A lanchonete do posto fecha às duas.', 'Torta de maçã e café preto.', 'Ganho de você e ainda chego antes.'],
    'Já multei até o prefeito. Ele me deu uma medalha. Depois pagou a multa.',
    [['Faltam {left}.', 'Ainda faltam {left}.'], 'Fica tranquilo, forasteiro. O xerife é paciente.'],
    'Minha estrela é de lata. A caneta das multas é de ouro. Prioridades, parceiro.',
    ['Sabe o que eu mais gosto na noite de folga?', 'Estrada vazia, motor quente e um forasteiro pra ensinar.'],
    'A lei do condado diz que não pode correr. Não diz nada sobre xerife de folga.',
    ['Ei, {player}.', 'Você dirige como quem estaciona em fila dupla.', 'Palpite de xerife.'],
    'Radar, chapéu e um bloco de multas novinho. Noite de folga perfeita.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Licença, forasteiro.', 'Com licença, parceiro.'], 'A lei tá passando.'],
    'Te passei. Anotado no relatório',
    ['Ultrapassagem autorizada, {player}.', 'Pelo xerife. Que sou eu.'],
    'Passei de seta ligada. Exemplo pro condado inteiro ⭐',
    ['Até mais, forasteiro.', 'Agora você só vê as minhas lanternas.'],
    'Nesta estrada quem dá passagem é você. Obrigado pela colaboração.',
    ['Hm.', 'Fácil demais. Isso devia ser ilegal.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Me passou, forasteiro?', 'Anotado. Placa, cor e hora'],
    'Ultrapassar o xerife. Isso é multa gravíssima nesta cidade.',
    [['Hm. Passou.', 'Ora, ora.'], 'Você tem coragem, {player}. Coragem também paga multa.'],
    'Pode ir. A estrada do condado é comprida e o xerife não tem pressa.',
    ['Tá bom, parceiro.', 'Vou deixar você achar que escapou.'],
    'Faz tempo que ninguém me passava. Bom. Eu tava ficando enferrujado.',
    ['Aproveita, forasteiro.', 'A lei sempre alcança. Às vezes demora um pouquinho.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Hm.', 'Patrimônio do condado danificado. Vou ter que me multar'],
    'Bati. Ninguém viu. Se viu, não conta pro condado.',
    [['Encostei no guard-rail.', 'Raspei no muro.'], 'Vinte anos sem um arranhão. Até hoje.'],
    'O chapéu caiu no banco do carona. Isso nunca acontece, {player}.',
    ['Tô bem.', 'Só o orgulho de xerife amassou um pouco.'],
    'Bati porque tava anotando uma multa. Vício de profissão.',
    ['Ora essa.', 'Até o xerife tem noite ruim, parceiro.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Encostou no xerife, forasteiro?', 'Isso é desacato com para-choque.'],
    'Batida intencional. Multa dobrada, {player}.',
    [['Ei, ei.', 'Opa.'], 'Carro de leilão público. Respeita o dinheiro do contribuinte.'],
    'Encostou de propósito, parceiro? Vou anotar como agressão à lataria',
    ['Quer contato?', 'Nesta cidade isso termina em multa. Sempre termina.'],
    'Hm. Amassou meu para-lama. A multa vai ter três páginas.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Foi mal, forasteiro.', 'Desculpa, parceiro.'], 'Abordagem um pouco firme demais.'],
    'Encostei? Considera uma advertência verbal. Com para-choque.',
    ['Foi sem querer.', 'Ou foi uma blitz. Você decide, {player}'],
    'Toque de leve. No condado a gente chama isso de "conversa".',
    ['Opa.', 'Vício de abordagem. Esqueci que eu tô de folga.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Abaixa o vidro. Documento e habilitação. Brincadeira.'],
    'Faltam {left} e você colado em mim. Distância mínima, forasteiro. É lei.',
    [['Cuidado com a porta.', 'Olha o retrovisor.'], 'Propriedade do xerife.'],
    'Encosta mais um pouco e eu te multo por perseguição.',
    ['Duelo de verdade.', 'Faz tempo que essa estrada não via um.'],
    'Já fiz escolta de carreta em ponte estreita. Você não me aperta, parceiro.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'O bloco de multas já tá na mão, forasteiro.'],
    'Reta final e {gap} de vantagem. A lei chega primeiro.',
    ['Último trecho, {player}.', 'Prepara a carteira.'],
    'Faltam {left}. Fim de duelo nesta cidade. Do jeito de sempre.',
    [['Quase lá.', 'Tá acabando.'], 'O xerife vai tirar o chapéu na chegada.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só, {player}.', 'Xerife de lado, chapéu firme. Drift de folga.'],
    ['{gap} na frente.', 'Dá pra deslizar de lado a curva inteira.'],
    'Carro de leilão, traseira solta. Drift do condado, forasteiro.',
    [['Segura o chapéu.', 'Segura a estrela.'], 'O Ford GT vai de lado agora.'],
    ['Faltam {left}.', 'Tempo de sobra pra deixar fumaça na estrada do condado.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta.', 'O radar marcou o dobro do limite, forasteiro.'],
    'Peguei seu vácuo e passei. Coisa de quem passa a noite atrás de outdoor.',
    [['Freada tardia.', 'Freei bem no fim.'], 'Vinte anos de perseguição ensinam onde frear.'],
    ['Passei na velocidade, {player}.', 'A multa por excesso fica comigo. Eu me perdoo.'],
    'Potência de leilão na reta. Comprei barato, corre caro.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, forasteiro.', 'Dentro da lei. Da física, pelo menos.'],
    'Derrapando na sua frente. No condado isso é infração. Pra você.',
    [['Soltei a traseira e passei.', 'Joguei a traseira.'], 'Drift de xerife: devagar, firme, inevitável.'],
    ['Viu a fumaça, {player}?', 'É a cortina da blitz.'],
    'Contraesterço com uma mão. A outra segura o chapéu',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas.', 'Nem eu sabia que esse carro fazia isso.'],
    'Te passei empinado. O chapéu quase saiu pela janela, forasteiro.',
    [['Hm.', 'Ora.'], 'Xerife sobre duas rodas. Isso não tá no regulamento.'],
    'Carro inclinado, estrela no peito. Te passei, parceiro.',
    ['Ultrapassagem em duas rodas, {player}.', 'Não conta pro condado.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, forasteiro?', 'Radar pegou. Multa por excesso de velocidade.'],
    'Pegou meu vácuo. Isso é carona sem autorização, parceiro.',
    [['Que freada.', 'Que freada tardia.'], 'Corajoso, {player}. A multa vem com elogio.'],
    'Pé embaixo na frente do xerife. Você gosta de perigo.',
    ['Passou na velocidade.', 'Anotei os números. Todos.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Direção perigosa, forasteiro. Anotado.'],
    'Derrapada bonita, {player}. Multa por exibicionismo mesmo assim.',
    [['Bonito drift.', 'Que drift.'], 'Mas não é permitido no condado. Pra você.'],
    ['Me deixou na fumaça?', 'Poluição visual. Mais uma multa, parceiro.'],
    'Passou deslizando debaixo do nariz da lei. Ousado',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Nem no rodeio eu vi isso, forasteiro.'],
    'Carro empinado na estrada do condado. Isso tem multa especial.',
    [['Ora, ora.', 'Hm, essa é nova.'], 'Duas rodas no ar. Vou ter que inventar um artigo novo pra isso.'],
    ['Tá inclinado por quê, {player}?', 'Pra fugir do radar? Não funciona.'],
    'Me passou de pé em duas rodas. Vou ter que reler o regulamento',
  ],
};
