/**
 * MISS BRAH (Bruna Alves): carioca da gema in a yellow Zonda C12, shows off in drift. Loud, funny, confident, with Rio
 * slang in every line (coé, mermão, caraca, papo reto, tá ligado, é nós...) and the city all over it: Copacabana,
 * Ipanema, Arpoador, Lapa, calçadão, mate com biscoito, açaí, funk and samba. Every line of MISS BRAH (R261):
 * see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Coé, mermão! Saí de Copacabana direto pra tua frente.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Coé, mermão! Saí de Copacabana direto pra tua frente. Partiu?',
    ['Coé, {player}! Brotei do Rio agora, ainda com areia no tênis.', 'Bora logo que o pôr do sol no Arpoador não espera ninguém 🌅'],
    ['Qual foi, tá olhando meu amarelo?', 'Brilha mais que o sol de Ipanema ao meio-dia, tá ligado?', 'Partiu ver quem chega primeiro!'],
    'Papo reto, {player}: vou de lado em toda curva e ainda chego na frente. Suave.',
    ['Já avisei geral no calçadão que hoje é nós.', 'Não me faz passar vergonha, hein? Corre direito, mermão 😎'],
    'Fala sério, tu acha que encara uma cria do Rio? Já fiz drift na saída do Rebouças com pista molhada.',
    ['Caraca, que carrinho maneiro!', 'Pena que tu só vai ver minha traseira amarela soltando fumaça.'],
    'Relaxa, mermão: no Rio a gente corre com samba no pé. Hoje é samba no acelerador!',
    ['Tô vindo direto de um baile na Lapa, sem dormir e de tanque cheio.', 'Vai dar ruim pra tu, {player}. Mas vai ser bonito 💛'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Caraca, mermão! Tu beijou o guard-rail?! Que vacilo sinistro!',
    'Hahaha! Qual foi?! Isso vira figurinha no grupo da praia em dois minutos!',
    'Ih, alá! Quer que eu chame o reboque lá da Avenida Brasil, vacilão?',
    'Pô, o carnaval já acabou! Não precisa sair rodando igual porta-bandeira!',
    'Papo reto? Tô com dó nenhuma, mermão! Kkkkk, que bagulho feio!',
    'Aí sim, hein! Deu mais volta que turista perdido em Copacabana!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'É nós! Valeu, mermão, foi irado. Brota no Arpoador que eu te ensino a correr de verdade!',
    'Ganhei, tá ligado? Agora tu me deve um açaí. Tigela grande, com granola e banana, sem caô!',
    'Foi maneiro, viu? Treina mais um pouquinho e volta. Tô sempre por aí, de Copacabana pro mundo 💛',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Fala sério... perdi?! Tô bolada, mermão! Revanche agora, sem caô, que carioca não aceita isso!',
    'Caraca, tu é brabo mesmo! Papo reto, respeito. Mas na próxima é nós, tá ligado?',
    'Pô, foi justo... O mate com biscoito de polvilho é por minha conta. Dessa vez, hein!',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'CARACAAA, mermão! que largada sinistra 🔥',
    ['É NÓS!!', ['partiu, fui 💛', 'tchau, beijo, me liga 💛']],
    'larguei igual carioca quando abre sol no domingo: direto pra praia 🏖️',
    [['coé {player}, viu isso??', 'qual foi {player}, piscou??'], 'o pneu cantou até pagode 🎶'],
    'arranquei tão forte que o mate voou do porta-copo kkkk',
    ['aí simmm 💛', 'larguei igual bateria entrando na Sapucaí: chão tremendo 🥁'],
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['coé, cadê tu, mermão?', 'abri tanto que dá pra montar uma roda de samba aqui na frente 🥁'],
    'partiu Arpoador pro pôr do sol. tu chega a tempo do nascer, kkkk 🌅',
    ['{gap} de vantagem, tá ligado?', 'dá pra parar no quiosque, pedir um açaí e ainda ganhar'],
    [['alô?? tem alguém aí atrás?', 'alô?? câmbio, vacilão??'], 'no retrovisor só tem estrada e saudade kkkk'],
    'faltam {left} e eu já tô escolhendo a roupa do baile da vitória 💃🏽',
    ['tu tá correndo ou dando rolé no calçadão?', 'ninguém vai te multar não, pode acelerar kkkk'],
    ['{player}, tu tá tão longe que já deve tá em Niterói', 'pega a barca que é mais rápido kkkk'],
    'tá mais fácil que achar mate gelado na praia num domingo de sol 🏖️',
    ['já são {gap}, mermão', 'quer que eu mande a localização? tu tá perdidão'],
    'papo reto: tô jogando de lado em toda curva só pra não morrer de tédio 💛',
    ['chapa quente aqui na frente', 'e tu aí atrás tomando sereno, coitado'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'qual foi? tá achando que vai ficar aí na frente? fala sério 😤',
    'segura a onda, que a carioca aqui vai brotar de lado no teu retrovisor 💛',
    ['tá de sacanagem que tu tá na frente', 'esse carro aí é alugado? tá andando demais, mermão'],
    ['{gap}? suave', 'no Rio isso é a distância de um quiosque pro outro, tá ligado'],
    'ainda faltam {left}, dá tempo de te passar de lado e mandar beijinho',
    [['ai, tô bolada', 'aff, tô bolada'], 'teu farol na minha cara parece sol do meio-dia no Leblon 😤'],
    'foi a areia no pedal, papo reto. trouxe meio Arpoador no chinelo',
    ['peraí que eu vou botar um funk', 'com o batidão no talo o bagulho anda o dobro 🎶'],
    ['{player}, aproveita enquanto dá', 'quando eu brotar aí vai ser de lado e sem pedir licença'],
    'vai dar ruim pra tu, mermão. carioca atrás é carioca bolada 😤',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['coé, tá ouvindo esse funk?', 'não? azar o teu, é o hino do baile 🎶'],
    ['bateu saudade de um mate gelado com biscoito de polvilho', 'depois da corrida tu paga, fechou?'],
    ['relaxa que eu dirijo e digito ao mesmo tempo', 'talento de cria, tá ligado 😎'],
    ['sabe do que eu tô com vontade?', 'de um açaí na tigela lá no Posto 9', 'e de te ver suando 😎'],
    ['minha mãe acha que eu tô no curso de inglês agora', 'não conta pra ninguém, na moral'],
    'meu carro combina com minha canga, sabia? amarelo de quem nasceu pra brilhar 💛',
    ['{player}, tu é de onde?', 'tem cara de quem nunca pegou onda no Arpoador kkkk'],
    ['minha vó corre melhor que muita gente', 'tem 82 anos e desce pro Leblon de chinelo, sem frear'],
    'faltam {left} e eu ainda nem suei, tá vendo? pele de carioca, mermão',
    [['quer um papo reto?', 'conto um segredo?'], 'eu quase nunca freio. o freio desse bagulho tá zerado'],
    ['amanhã tem altinha no Leme às 7', 'tu tá convidado, mas só pra buscar a bola no mar kkkk'],
    'esse motor grita mais alto que vendedor de sacolé na areia 🔥',
    ['tô com um samba preso na cabeça', 'diz que o amor é uma curva de lado', 'inventei agora, mas é brabo, né?'],
    ['tu sabe fazer drift, mermão?', 'nem responde, que eu já vi que não. sinistro de ruim kkkk'],
    ['{player}, papo reto', 'por que tu faz curva com tanto medo? a curva não morde, pô'],
    'esse vento aqui não chega nem perto da brisa do Arpoador, mas tá valendo',
    'tô amarradona nessa estrada, parece a Linha Amarela às 3 da manhã 💛',
    ['ontem fui num baile e voltei de manhã', 'dormi duas horas e tô voando, é nós 💃🏽'],
    ['qual foi a última vez que tu viu o Cristo de perto?', 'eu vejo todo dia da janela, tá ligado? ✨'],
    'se eu ganhar, partiu Lapa. se tu ganhar... impossível, mas partiu Lapa 💃🏽',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['passeeeei', 'fuuuui', 'licença, neném'], 'segue o amarelo, que é sucesso garantido 💛'],
    'ih, alá! passei e nem dei seta. aqui é Rio, mermão 🔥',
    ['tchau, {player}', 'beijinho de Copacabana, com gosto de sal 💛'],
    ['ai, que delícia', 'te passar é melhor que mergulho no Arpoador às duas da tarde'],
    'brotei, brotei, brotei! sai da frente que é nós 💛',
    ['coé, tu piscou?', 'piscou e dançou, vacilão kkkk'],
    'ultrapassagem carioca: com ginga, sem seta e sem pedir desculpa 💃🏽',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['NÃO', 'NÃO NÃO NÃO', 'volta aqui agora, mermão 😤'],
    'qual foi?! me passou no vacilo, tu é abusado, hein',
    [['ah, é assim?', 'ah, então é assim?'], 'tu não sabe com quem tá mexendo, {player}. sou cria do Rio'],
    ['eu deixei', 'papo reto, dei mole de propósito pra ficar emocionante'],
    'abusado! lá no calçadão ninguém faz isso comigo e sai ileso',
    ['tá bom, tá bom, mandou bem', 'mas agora a chapa esquentou, vou te buscar de lado'],
    'caraca, passou rente demais, quase arranhou meu amarelo, mané!',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['AI', 'o guard-rail brotou na minha frente', 'juro, sem caô'],
    'pô, quem botou esse carro no meio da curva?? aqui geral dirige mal, é?',
    [['foi o pneu frio', 'foi o asfalto liso'], 'no Rio isso não acontece, mermão, lá o asfalto me conhece'],
    'caraca, que susto! meu coração tá batendo igual tamborim 🥁',
    ['relaxa, foi de propósito', 'tava testando o para-choque, tá ligado'],
    'esse mané freou do nada, deve tá dirigindo de chinelo e bermuda',
    ['ninguém viu isso', 'né, {player}? papo reto?', 'NÉ, MERMÃO?'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['EI', 'tá maluco, mermão?? esse amarelo custou os olhos da cara'],
    'me bateu?? agora tu paga o lanterneiro e ainda me deve um açaí 😤',
    [['ah não', 'tá de sacanagem'], 'arranhou minha pintura, {player}! agora o bagulho ficou sério 😤'],
    'qual foi, mané? isso aqui não é bate-bate de parquinho',
    ['tu encostou de propósito', 'eu vi', 'vou lembrar disso na próxima curva, vacilão'],
    'encostou sem pedir? no Rio isso dá treta com o calçadão inteiro 😤',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['foi mal 😇', 'ops 😇'], 'a traseira veio sambando e tu tava no meio do bloco'],
    'desculpa, mermão, escapou... caô, foi querendo mesmo kkkk',
    ['encostei?', 'nem senti, tá suave aí?', 'pergunto por educação, tá ligado'],
    'isso é abraço carioca, {player}, não reclama',
    ['ui', 'foi só um beijinho de para-choque, estilo Copacabana 💛'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['{player}, tu tá colado demais', 'vai sair daqui fedendo a pneu queimado, mermão'],
    'lado a lado comigo? se liga que eu jogo a traseira e não aviso',
    ['tá apertado aqui, hein', 'parece ônibus lotado pra Copacabana no domingo de sol'],
    'faltam {left} e tu grudado em mim igual areia molhada na canela',
    [['sai daí!', 'chega pra lá!'], 'esse pedaço de pista é território carioca, mermão'],
    'coé, assim de perto dá até pra ver tu suando frio kkkk',
    'chapa quente, hein? porta com porta igual baile lotado 🔥',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['faltam {left}', 'já tô ouvindo a bateria da escola de samba na chegada 🥁'],
    '{gap} na frente e a linha logo ali. separa o açaí que tu me deve, {player}',
    ['acabou pra tu, mermão', 'vou cruzar de lado só pra foto sair brabíssima 💛'],
    'reta final e eu já tô sambando no banco, é nós 💃🏽',
    ['{gap} na frente', 'vai treinando o "parabéns, Bruna", tá ligado'],
    'partiu chegada! hoje o mate é por tua conta, vacilão 🏁',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['se liga, {player}', 'zigue-zague de lado, igual passista na avenida 💃🏽'],
    'faltam {left} e tenho {gap} de folga, então vou de lado até cansar 🔥',
    [['segura essa', 'se liga nessa'], 'uma curva pra cada lado, sem nem encostar no freio, mermão'],
    ['{gap}?', 'dá pra desenhar as ondinhas do calçadão no asfalto com fumaça'],
    'vou deixar uma cobra de fumaça pra tu seguir, que tal? é nós 💛',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['passei na reta, mermão', 'sem ginga dessa vez, só motor e marra 🔥'],
    'pé embaixo e partiu, nem precisei jogar a traseira 💛',
    [['peguei teu vácuo', 'usei teu vácuo'], 'e saí igual onda grande no Arpoador 🌊'],
    ['{player}, olha teu velocímetro', 'agora olha o meu indo embora kkkk', 'velocidade de carioca atrasada pra praia'],
    'freei depois de tu, neném. carioca só freia pra mate gelado',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['passei de lado 💛', 'do jeitinho que eu gosto, mermão'],
    'drift carioca na tua cara, com fumaça e samba no pé 💃🏽',
    [['viu a fumaça?', 'sentiu o cheiro de pneu?'], 'era eu passando de lado, vacilão'],
    ['tu piscou e eu já tava deslizando na tua frente', 'sinistro, né? kkkkk'],
    'contraesterço, sorriso e tchau. aprendi no Aterro, debaixo de toró 🌧️',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['caraca, passei em duas rodas', 'nem eu sabia que meu amarelo fazia isso, sinistro 😳'],
    'passei em duas rodas, mermão. se minha vó vê, me deixa de castigo kkkk',
    [['tá de sacanagem', 'caraca, mermão'], 'te passei inclinada igual prancha descendo onda em Ipanema 🌊'],
    ['olha pro lado, {player}', 'amarelo empinado te passando, tira foto pro grupo 📸'],
    'passei sobre duas rodas e ainda mandei beijinho pela janela, é nós 💛',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['me passou na reta??', 'qual foi, esse motor aí é de avião?'],
    'pegou meu vácuo e passou, abusado. na curva tu não faz isso, papo reto',
    [['NÃO', 'NÃÃÃO'], 'me passou no pé embaixo enquanto eu ajeitava o óculos 😤'],
    ['{player} deixou pra frear depois de mim??', 'tu é maluco ou o freio ficou na praia?'],
    'na velocidade tu ganha, mermão. espera a próxima curva pra ver o que é ginga',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['tu passou DE LADO??', 'na minha frente?? isso é crime aqui no Rio, mermão'],
    'drift em cima de mim? tá se achando carioca, é? 😤',
    [['ai, tô bolada', 'aff, que ódio'], 'me passou deslizando melhor que eu. não conta pra ninguém'],
    ['tua fumaça entrou no meu carro', 'tô fedendo a pneu queimado e derrota, que vacilo'],
    'tá bom, foi um drift sinistro. nota nove. o dez é só meu 💛',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['caraca', 'tu me passou em duas rodas??', 'tá de sacanagem, mermão'],
    'me passou inclinado igual skate no calçadão. respeito, mas volta aqui 😤',
    [['gente??', 'eita'], 'carro empinado me passando, nunca vi isso nem na Sapucaí'],
    ['{player}, isso é ilegal até no Rio', 'passar sobre duas rodas na cara de uma carioca'],
    'duas rodas no chão e tu ainda me passou? tô passada. literalmente kkkk',
  ],
};
