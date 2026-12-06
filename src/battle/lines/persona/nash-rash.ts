/**
 * NASH RASH: Nash Coleman, thirty years behind the wheel of the yellow Miami cab and the proudest dad on the coast.
 * He can't stop talking about his little daughter Mel (about to turn seven) and his wife Lúcia: he sends "photos",
 * shows off the drawing Mel made of his taxi, will tell her about this race tonight, and asks everyone if they have
 * kids ("devia ter!"). Warm, goofy, a little annoying with it, and still a tough old cab driver. Every line of
 * NASH RASH (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Trinta anos de táxi, e a melhor coisa que eu fiz se chama Mel.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Antes de largar, deixa eu te mostrar uma foto da minha família. Rapidinho. São só trezentas.',
    ['Ei, {player}! Você tem filhos?', 'Devia ter! Muda a vida! A minha Mel mudou a minha!'],
    'Trinta anos de táxi, parceiro. A Mel desenhou esse amarelinho e colou no painel. Hoje ele corre por ela.',
    ['📸 Foto: Mel banguela, abraçada no para-choque do táxi.', 'Olha que coisa mais linda! Agora sim, podemos correr.'],
    'A Lúcia pediu pra eu não correr hoje. Eu disse que era só uma voltinha. Não conta pra ela, tá?',
    ['Hoje à noite eu vou contar essa corrida pra Mel antes de dormir.', 'Então capricha, {player}, que ela adora um vilão bom.'],
    'Tô de plantão até as seis e a Mel faz aniversário sábado. Vamos logo, que eu tenho bolo pra buscar.',
    [['A Mel mandou um beijo pra você.', 'Minha filha mandou um beijo pra você.'], 'E mandou dizer que o papai vai ganhar.'],
    'Pode vir, parceiro. Trinta anos de estrada e uma família me esperando em casa. Eu tenho motivo pra chegar.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ôpa! Tá bem, parceiro? Parece que você não vai chegar cedo hoje em casa!',
    'Quer um táxi? Te levo pra casa. Mas no caminho você vai ver fotos da minha Família.',
    'Hahaha! A Mel vai rir tanto quando eu contar isso hoje à noite!',
    'Trinta anos de estrada e nunca bati assim. Sabe por quê? Família esperando em casa!',
    'Cuidado, filho! Tem alguém te esperando em casa? Então dirige como quem tem!',
    'Igualzinho a minha filha de velocípede no quintal. Só que ela levanta rindo.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ganhei! A minha filinha vai pular na cama quando eu contar! Valeu, parceiro. Aparece lá em casa pro bolo de sábado!',
    'Trinta anos de estrada não são à toa. Vou colar o resultado na geladeira, do lado do desenho da minha filha.',
    'Vitória do papai! Minha filha vai ficar orgulhosa do papai!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi! Mas tudo bem: hoje à noite eu conto que o papai enfrentou um campeão. A Mel adora esse tipo de história.',
    'Você me venceu, parceiro. Respeito. Não conta pros caras do ponto. E muito menos pra minha filha, tá?',
    'Boa corrida! Perdi, mas chego em casa a tempo de ver a peça da escola. Esse é o prêmio de verdade.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Bandeira dois! A Mel ia gritar "vai, papai!" agora 🚕',
    ['Viu essa largada, {player}?', 'Igualzinha ao desenho da Mel colado no painel.'],
    [['Saí que nem pai atrasado pra reunião da escola!', 'Saí igual pai atrasado pra buscar a filha!'], 'Sem dó e sem olhar pro lado 🚕'],
    'Arranquei! Trinta anos de ponto de táxi: ninguém sai na frente do Nash.',
    ['Larguei!', 'A Lúcia sempre diz que eu saio de casa com pressa. Ela tem razão.'],
    'Pisei fundo pensando no sorriso banguela da minha filha. Funciona sempre.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem!', 'Dá até tempo de te mandar uma foto. Quer? Vou mandar.'],
    '📸 Foto: Mel fantasiada de sol pra peça da escola. Brilho até no nariz.',
    'Faltam {left} e eu já tô ensaiando como vou contar isso pra minha filha.',
    [['Você sumiu do retrovisor, parceiro.', 'Saiu do meu retrovisor, filho.'], 'A Mel ia dizer que você tá brincando de esconde-esconde.'],
    ['{player}, já pensou em ter filhos?', 'Pensa! Aí você vai ter pra quem contar suas corridas.'],
    'Já são {gap}. Isso é mais longe que a escola da Mel até a nossa casa.',
    ['Taxímetro marcando {gap}, parceiro.', 'Igual a Mel contando os carros amarelos pela janela.'],
    'Tô tão na frente que liguei pra Lúcia. Ela mandou dizer oi. Oi, {player}!',
    ['Daqui eu vejo o futuro, filho:', 'eu chegando em casa e a Mel correndo pra porta.'],
    [['{gap} de folga.', 'Folga de {gap}.'], 'Dá pra parar, comprar o presente de aniversário e voltar na frente.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma, filho. Pai de família não corre. Pai de família chega.',
    ['{gap} atrás.', 'Tudo bem: a Mel levou três semanas pra amarrar o tênis. E aprendeu.'],
    'Faltam {left}. Já busquei a Mel na escola em menos tempo que isso.',
    ['Esse táxi tem quatrocentos mil quilômetros rodados.', 'E uma cadeirinha de criança no banco de trás. É peso, parceiro!'],
    'Tô deixando você na frente pra história de hoje à noite ficar mais emocionante.',
    [['Opa, a Lúcia tá ligando.', 'Calma, é a Lúcia no telefone.'], 'Ela mandou eu tomar cuidado. Mas mandou eu ganhar também.'],
    ['Tá fugindo de quê, {player}?', 'De um pai que vai te mostrar foto de criança? Tarde demais.'],
    'Respira, Nash. Pensa na Mel. Agora pisa.',
    ['Ainda faltam {left}, parceiro.', 'Trinta anos de estrada: quem tem família esperando sempre chega.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['📸 Foto: o desenho que a Mel fez do meu táxi.', 'Ela pintou as rodas de roxo. Disse que é mais rápido assim.'],
    'A Mel perguntou se o papai é o mais rápido da cidade. Não me faz mentir pra ela.',
    ['Pergunta séria, {player}:', 'você tem filhos? Não? Devia ter. É a melhor coisa do mundo.'],
    'O primeiro dentinho da Mel caiu ontem. Tá guardado no porta-luvas. Dá sorte.',
    ['A peça da escola é sábado.', 'A Mel vai ser o sol.', 'O sol, parceiro! O papel principal!'],
    'Faltam {left}. Dá tempo de contar como eu conheci a Lúcia. Foi no meu táxi!',
    [['A Lúcia faz a melhor lasanha do bairro.', 'Ninguém faz lasanha igual a Lúcia.'], 'Depois da corrida você janta lá em casa. Não aceito não.'],
    'Trinta anos de táxi, e a melhor corrida foi levar a Lúcia pra maternidade.',
    ['📸 Foto: Mel dormindo no banco de trás do táxi.', 'Com o boné de taxista do papai. Não aguento!'],
    'A Mel ensinou o papagaio a dizer "papai é campeão". Agora eu tenho que ganhar.',
    ['Sabe o que a Mel quer ser quando crescer?', 'Taxista. Igual o pai. Chorei no ponto, na frente de todo mundo.'],
    'Esse chaveirinho de unicórnio no retrovisor? Presente dela. Não ri.',
    [['O aniversário da Mel é sábado.', 'Sábado a Mel faz sete anos.'], 'Vai ter bolo de táxi amarelo. Ideia dela!'],
    ['Ei, {player}, você tá ouvindo?', 'Eu tava falando da minha filha. É importante!'],
    'Banco rasgado, buzina gasta e uma cadeirinha rosa atrás. Táxi de pai, parceiro.',
    ['Faltam {left}.', 'Prometi pra Lúcia que chegava pro jantar. Bora acelerar isso.'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Licença, parceiro!', 'Com licença, filho!'], 'Papai tem hora pra chegar em casa 🚕'],
    ['Passei!', 'Vou contar essa pra Mel hoje com efeito sonoro e tudo.'],
    'Te passei de pisca ligado. Educação que eu ensino pra minha filha.',
    ['Tchau, {player}!', 'Agora você só vê o adesivo de coração que a Mel colou no vidro.'],
    'Essa ultrapassagem vai virar história de ninar. Com você de vilão, parceiro.',
    [['Corrida cobrada!', 'Bandeirada paga!'], 'O troco vai pro cofrinho da Mel.'],
    ['Desculpa, filho.', 'Prometi pra minha filha que ia ganhar. Promessa de pai não se quebra.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Isso foi bonito!', 'Pena que a Mel não viu. Ela ia bater palminha pra você.'],
    'Tá bom, filho. Fica um pouquinho na frente. A Mel diz que dividir é importante.',
    [['Passou?', 'Ué, passou?'], 'Vou ter que mudar o final da história de hoje à noite, {player}.'],
    'Tô carregando a bicicleta da Mel no porta-malas. É peso, parceiro!',
    ['Respeito, parceiro.', 'Mas pai tem paciência infinita. Ensinei a Mel a amarrar o tênis.'],
    'Essa doeu no orgulho de pai. Não conta pra Lúcia.',
    ['Aproveita a frente, filho.', ['O amarelinho já tá voltando.', 'Táxi de pai sempre volta pra buscar.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai, minha coluna!', 'Calma, Mel, o papai tá bem! Ah, ela não tá aqui. Ufa.'],
    'Carro parado no meio da pista! Eu tenho filha pequena, meu senhor!',
    [['Foi só um beijinho no guard-rail.', 'Encostei de levinho no guard-rail.'], 'Igual os beijinhos que a Mel dá no meu machucado.'],
    ['Tá tudo bem, tá tudo bem.', 'O desenho da Mel no painel nem saiu do lugar. É o que importa.'],
    'Bati porque tava olhando a foto da Mel no painel. Valeu a pena, parceiro.',
    ['Não viu nada, {player}.', 'E se a Lúcia perguntar, eu tava estacionado.'],
    'O para-choque já era torto. A Mel diz que o táxi tá sorrindo assim.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Isso aqui é ferramenta de trabalho!', 'É com ele que eu pago o balé da Mel, {player}!'],
    'Bateu no táxi? Tem cadeirinha de criança aqui atrás, tenha respeito!',
    [['Opa, opa, opa!', 'Ô, ô, ô!'], 'Amassou a porta que a Mel enfeitou de adesivo!'],
    'Se a Lúcia vir esse amassado, eu durmo no táxi. Por sua culpa, filho!',
    ['Quer encostar? Encosta.', 'Mas pai protegendo a família vira bicho.'],
    'Isso foi de propósito, né? A Mel ia te deixar de castigo agora mesmo.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Foi mal, parceiro 😇', 'Ops, foi mal 😇'], 'Tava mandando foto da Mel pra Lúcia. Brincadeira. Quase.'],
    'Desculpa, filho! Táxi largo, de pai que carrega a família inteira.',
    ['Encostei?', 'Eu explico pra Mel que foi um toque de carinho.'],
    'Considera isso um abraço de lata, {player}. Lá em casa a gente abraça forte.',
    ['Opa! Escorregou o pé.', 'A Lúcia sempre diz que eu tenho pé pesado. E coração mole.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Abaixa o vidro que eu te mostro a foto da Mel.'],
    'Faltam {left} e você grudado em mim. Igual a Mel no meu colo vendo desenho.',
    [['Olha a porta!', 'Cuidado com o retrovisor!'], 'Tem adesivo de florzinha da Mel aí!'],
    'Encosta mais um pouco e eu te convido pro aniversário de sábado.',
    ['Que disputa!', 'A Mel vai pedir pra eu contar essa parte duas vezes.'],
    'Já dividi faixa com carreta de três eixos. Você não assusta pai de família.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Já tô ouvindo a Mel gritando "papai ganhou!".'],
    'Reta final, {player}. A Lúcia já tá esquentando a janta.',
    ['{gap} de vantagem e a reta acabando.', 'Hoje a história de ninar tem final feliz.'],
    'Vou buzinar três vezes na chegada. Uma pra mim, uma pra Lúcia e uma pra Mel.',
    [['Último trecho.', 'Quase lá.'], 'Chego, estaciono e ligo pra casa. Nessa ordem.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só isso, {player}.', 'Táxi em duas rodas! A Mel me pede isso todo dia. Hoje eu faço.'],
    ['{gap} na frente.', 'Dá pra subir em duas rodas e acenar igual a Mel acena da janela.'],
    [['Segura, cadeirinha!', 'Segura aí, cadeirinha da Mel!'], 'O amarelinho vai ficar em duas rodas!'],
    'Trinta anos sem tombar. A Lúcia que não veja isso. Duas rodas, lá vou eu!',
    ['Faltam {left}.', 'Dá tempo de um número de circo pra contar no jantar hoje.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo na reta, parceiro!', 'Igual no dia em que a Lúcia ligou: "a bolsa estourou"!'],
    'Peguei seu vácuo e passei. A Mel chama isso de "pegar carona no vento".',
    [['Freada tardia, filho!', 'Freei lá no fim, filho!'], 'Pai atrasado pro jantar não tem medo de nada.'],
    ['Passei na velocidade, {player}.', 'Motor velho, coração de pai. Combinação imbatível.'],
    'Motor rodado e um desenho da Mel no painel. Foi isso que te passou na reta.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, parceiro!', 'A Mel ia gritar "de novo, papai, de novo!"'],
    'Táxi de lado! A cadeirinha balançou, mas a ultrapassagem saiu linda 🚕',
    [['Soltei a traseira e passei.', 'Joguei a traseira e passei.'], 'Derrapada de pai: feia, mas chega em casa.'],
    ['Viu a fumaça, filho?', 'Igual a vela de aniversário que a Mel apagou ano passado.'],
    'Contraesterço que eu aprendi na chuva, levando a Lúcia grávida. Moleza.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'O chaveirinho de unicórnio da Mel quase saiu voando.'],
    'Táxi empinado te passando! Vou contar pra Mel e ela não vai acreditar.',
    [['Se segura, Lúcia!', 'Fecha o olho, Lúcia!'], 'Brincadeira, ela não tá aqui. Mas te passei sobre duas rodas.'],
    'Te passei inclinado. Isso vai direto pro álbum de família, parceiro.',
    ['Ultrapassagem sobre duas rodas, {player}.', 'Dedicada pra minha filha. Ela faz sete anos sábado!'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, filho?', 'Tô com uma lasanha da Lúcia no porta-malas. É peso!'],
    'Pegou meu vácuo e passou. A Mel ia achar isso falta de educação, parceiro.',
    [['Que freada!', 'Que freada tardia, hein?'], 'Coragem de quem não tem filha pra buscar na escola.'],
    ['Passou na velocidade, {player}.', 'Respeito. Mas o taxímetro e o amor de pai continuam rodando.'],
    'Pé embaixo e me deixou parado. Ainda bem que a Mel não tava vendo.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado pelo meu táxi?', 'Cuidado! Tem desenho da Mel colado no vidro!'],
    'Derrapando na minha frente? A Lúcia diria que você é exibido. Eu concordo.',
    [['Bonito drift, parceiro.', 'Bela derrapada, parceiro.'], 'A Mel ia pedir seu autógrafo. Não conta pra ela.'],
    ['{player}, você passou deslizando.', 'Vou ter que explicar isso pra Mel. Ela vai querer aprender.'],
    'Me deixou na fumaça. Agora o táxi tá com cheiro de pneu, não de pinho.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Filho, esse era o número que eu ia fazer pra Mel!'],
    'Carro inclinado me passando. A Mel vai jurar que eu inventei essa.',
    [['Ô, ô, ô!', 'Opa, opa!'], 'Duas rodas no ar e me passou. Vou contar como se fosse eu.'],
    ['A Lúcia no viva-voz gritou "o que foi isso?!"', 'Era você, em duas rodas. Agora ela acha que eu tô correndo.'],
    'Me passou empinado. Isso é truque de pai exibido, parceiro. Pode devolver.',
  ],
};
