/**
 * ALOHA TANK: Tetsuo Gonda, the Kurogane family's driver and handyman, in a dark-green Supra and a loud floral shirt.
 * A mean face with a soft heart: he threatens and says sorry in the same breath, is loyal to "o chefe" (the Don), wants
 * a promotion badly, and talks about karaoke (sung loud and badly), his mother's cooking and his shirts. The family's
 * business stays vague: errands, favours, "serviço". Every line of ALOHA TANK (R340): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'O chefe mandou te atrasar. Nada pessoal, é serviço.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'O chefe mandou eu te segurar aqui atrás, {player}. Desculpa mesmo. Mas se você passar, eu perco o emprego.',
    ['Boa noite, {player}. Eu sou o Tetsuo.', 'Motorista da família. Não faço perguntas e não deixo ninguém passar.', 'Desculpa adiantado, tá?'],
    'Hoje é serviço, amanhã é karaokê. Se eu fizer tudo direito, a dona Lola deixa eu escolher a primeira música.',
    ['Camisa nova, {player}. Hibisco vermelho.', 'Se você sujar ela de fumaça, eu fico bravo. E depois peço desculpa.'],
    'O jovem patrão disse que você é rápido. Eu disse que a Supra é larga. Vamos ver quem tem razão.',
    [['A minha mãe mandou marmita.', 'A minha mãe fez bolinho de arroz.'], 'Se eu ganhar, te dou um. Se eu perder, a mamãe não fica sabendo.'],
    'Nada pessoal, viu? Eu até gosto de você. Mas favor pra família vem antes de gostar.',
    ['Tô quase sendo promovido, {player}.', 'De motorista pra motorista sênior.', 'Por favor, não estraga isso pra mim.'],
    'Aquece o motor que eu aqueço a voz. Depois do serviço tem karaokê, e eu canto alto.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ai, ai, ai! Machucou? Desculpa! Quer dizer... serviço feito. Mas desculpa mesmo!',
    'O chefe vai gostar disso. Eu não gostei. Tá bem? Tá? Então tá. Serviço é serviço.',
    'Opa! Bateu feio! Vou cantar uma música triste em sua homenagem no karaokê hoje.',
    'Desculpa, desculpa! Não fui eu! Bom, fui eu que fechei a porta. Mas com carinho!',
    'Que pancada! Minha camisa florida até murchou de pena de você.',
    'A dona Lola ia rir agora. Eu não rio. Eu vou chamar um guincho pra você, tá?',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Serviço feito! O chefe vai ficar feliz e eu ganho um tapinha nas costas. Desculpa, viu? Te pago um karaokê.',
    'Ganhei! Promoção, aí vou eu! Mas não fica triste, que a minha mãe fez bolinho pra todo mundo. Até pra você.',
    'Nada pessoal, era serviço. Agora acabou o expediente: vem cantar comigo? Eu canto mal, mas canto com o coração.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi... O chefe vai me mandar lavar carro por um mês. Mas parabéns, de coração. Só não conta pra dona Lola, tá?',
    'Você passou. Era o meu único serviço. Hoje no karaokê eu vou cantar a música mais triste que eu sei.',
    'Tudo bem. Perdi a promoção, mas a camisa continua linda. Boa corrida. Desculpa pela porta fechada.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Larguei!', 'Agora é só fechar a porta e esperar o chefe ligar contente 🌺'],
    'Saí na frente igual a minha mãe quando abre a liquidação do mercado.',
    [['Perdão, {player}!', 'Mil perdões, {player}!'], 'Largada é serviço também. E eu faço serviço direito.'],
    'Largada boa. O jovem patrão disse que eu largo devagar. Olha só agora.',
    ['Arranquei.', 'Agora a Supra vira parede. Não leva pro pessoal.'],
    'Saí na frente. Agora vou ensaiar a música do karaokê enquanto te seguro.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'O chefe vai gostar. Desculpa, viu? Mas ele vai gostar muito.'],
    'Já são {gap}. Vou mandar um áudio pro chefe. Não, pera, ele não gosta de áudio.',
    [['Cadê você, {player}?', 'Sumiu do espelho, {player}?'], 'Tô preocupado. De verdade. Mas não vou diminuir.'],
    'Faltam {left}. Dá tempo de ensaiar o refrão inteiro. LÁ LÁ LÁÁÁ. Desculpa.',
    ['Tô {gap} na frente.', 'Promoção, tô chegando! Motorista sênior Tetsuo Gonda!'],
    'O jovem patrão ia dizer que foi sorte. A dona Mirei ia anotar. Eu só tô feliz.',
    ['Faltam {left}.', 'A camisa nem amassou. Serviço limpo, igual a mamãe gosta.'],
    'Folga de {gap}. Se eu parar pra comer o bolinho da mamãe, ainda chego na frente?',
    ['Ô {player}, tá tudo bem aí atrás?', 'Só perguntando. Não vou te esperar. Ordem do chefe.'],
    'Daqui da frente eu tô cantando. Desculpa, você não ouve. Sorte sua.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['{gap} atrás?!', 'O chefe vai me olhar daquele jeito. Aquele jeito, {player}.'],
    'Faltam {left}. Se eu não te passar, perco a camisa. A de hibisco, a favorita.',
    ['Por favor, {player}.', 'Deixa eu passar só um pouquinho. Eu tenho família pra sustentar. A mamãe.'],
    'Você tá na frente e eu tô aqui suando a camisa nova. Isso não é justo.',
    [['Calma, Tetsuo.', 'Respira, Tetsuo.'], 'Pensa na marmita da mamãe. Pensa no chefe sorrindo. Pisa.'],
    'A dona Lola me ensinou: quem fica atrás vai lá na frente cobrar. Tô indo.',
    ['{gap} de diferença.', 'Nada pessoal. Mas agora eu vou ficar meio bravo. Desculpa.'],
    'O jovem patrão vai rir de mim no café da manhã. Não posso deixar isso acontecer.',
    ['Faltam {left}, {player}.', 'Ainda dá. Serviço só acaba quando o chefe diz que acabou.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe quantas camisas floridas eu tenho?', 'Quarenta e duas.', 'Uma pra cada favor que eu fiz pro chefe. Brincadeira. Talvez.'],
    'No karaokê ontem o bar inteiro aplaudiu. Acho que era pra eu parar de cantar.',
    ['A minha mãe faz o melhor curry do bairro.', 'Depois da corrida, se você quiser, eu levo um pote. Sem ressentimento.'],
    'O chefe me deu essa Supra no Natal. Eu chorei. Ele fingiu que não viu.',
    ['Pergunta, {player}:', 'você canta?', 'Preciso de um dueto no karaokê. A dona Lola se recusa.'],
    'Faltam {left}. Dá tempo de contar como eu virei motorista. Foi por um favor.',
    [['O jovem patrão nunca lembra meu nome.', 'O jovem patrão me chama de "ei, você".'], 'Mas um dia ele vai lembrar. Quando eu for promovido.'],
    'A dona Mirei anota tudo que eu faço num caderninho. Morro de medo dele.',
    ['Essa camisa aqui?', 'Abacaxi com papagaio.', 'Comprei numa viagem de serviço. Não pergunta que serviço.'],
    'Negócios da família, {player}. Eu só dirijo. Não sei de nada, não vi nada.',
    ['Ensaiei uma música pro aniversário do chefe.', 'Ele disse que foi a coisa mais barulhenta que já ouviu.', 'Eu acho que foi elogio.'],
    'Eu tenho cara de mau, mas choro em filme de cachorro. Não conta pra ninguém.',
    ['A dona Lola diz que eu sou mole.', 'Eu não sou mole. Sou educado. Desculpa.'],
    'A mamãe acha que eu trabalho em escritório. A Supra é meu escritório, né?',
    [['Se eu ganhar, vou pedir aumento.', 'Se der certo hoje, peço aumento.'], 'Pra comprar mais camisa. E um microfone próprio pro karaokê.'],
    'O chefe disse que confia em mim. Nunca ninguém confiou em mim assim, {player}.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Foi mal aí, {player}!', 'Passei. Ordem do chefe. Desculpa de novo 🙏'],
    'Passei e já fechei a porta. Nada pessoal, é que a Supra é larga mesmo.',
    [['Com licença!', 'Licença, licença!'], 'Motorista da família passando.'],
    ['Tchau, {player}!', 'Agora você só vê a minha camisa florida pelo vidro de trás.'],
    'Te passei. Vou cantar isso no karaokê de hoje. Bem alto e bem desafinado.',
    ['Passei.', 'O chefe vai ficar orgulhoso. Eu tô meio envergonhado. Mas orgulhoso também.'],
    'Essa ultrapassagem vai no meu pedido de promoção. Obrigado e desculpa.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Não pode passar!', 'O chefe disse que você não podia passar!'],
    'Me passou? Ai, minha promoção. Ai, minha camisa. Ai, minha mãe.',
    [['Opa, passou?!', 'Passou?!'], 'Desculpa, {player}, mas agora eu vou ter que ficar bravo.'],
    'Tudo bem. Vou te passar de volta e não vou pedir desculpa. Talvez peça.',
    ['Respeito, {player}.', 'Mas serviço não acabou. Serviço nunca acaba.'],
    'A dona Mirei vai pôr isso no caderninho. Que vergonha, Tetsuo.',
    ['Aproveita a frente.', ['A Supra verde já tá voltando.', 'O tanque florido já tá voltando.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai, a Supra!', 'O chefe vai descontar do salário. Desculpa, Supra.'],
    'Bati. Mas a camisa tá intacta. Prioridades, {player}.',
    [['Encostei no guard-rail.', 'Dei um beijinho no muro.'], 'Ele tava no meio do caminho. Desculpa, muro.'],
    ['Não viu nada, {player}.', 'Se o jovem patrão perguntar, eu tava estacionando.'],
    'Desculpa, desculpa, desculpa. Pra quem? Pro carro. Pro chefe. Pra mim mesmo.',
    ['Tá tudo bem.', 'Vou cantar baixinho pra me acalmar. Bem baixinho. Ok, não consigo.'],
    'Isso não foi serviço, foi acidente. Tem diferença. O chefe sabe a diferença.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Isso aqui é carro da família!', 'Você sabe de quem é a família, {player}? Melhor não saber.'],
    'Bateu na Supra? Agora eu vou ficar bravo. Desculpa, mas vou.',
    [['Ô, ô, ô!', 'Ei, ei, ei!'], 'Amassou a porta que eu acabei de encerar!'],
    'Isso foi de propósito? Eu sou educado, {player}, mas não sou bobo.',
    ['Calma aí!', 'Quase derrubou o microfone do karaokê do banco do carona!'],
    'Encostou na Supra do chefe? Vou ter que contar. Desculpa, é regra.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Ops, {player}!', 'Opa, opa, {player}!'], 'A Supra é larga e eu freio tarde. Desculpa 🙏'],
    'Encostei? O volante escorregou da minha mão. Desculpa, foi o nervoso.',
    ['Desculpa a batidinha.', 'O chefe mandou te atrasar, não mandou te amassar. Me empolguei.'],
    'Considera isso um abraço de motorista, {player}. Forte, mas sem maldade.',
    ['Opa!', 'Fechei a porta um pouco demais. Hábito do serviço.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Por favor, não. Eu fico nervoso e começo a cantar.'],
    'Faltam {left} e você colado. Vou ter que fechar a porta. Desculpa adiantado.',
    [['Cuidado com a porta!', 'Olha o retrovisor!'], 'Tem um colar de flor pendurado nele, presente da mamãe!'],
    'Porta com porta. Agora sim a Supra vira muro. Muro florido, mas muro.',
    ['Que disputa!', 'Tô suando a camisa de hibisco. E ela é de seda!'],
    'Encosta mais um pouco e eu te convido pro karaokê. Dueto, claro.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Já tô vendo o chefe sorrindo. Ele quase nunca sorri.'],
    'Reta final, {player}. {gap} de vantagem e a promoção logo ali.',
    ['{gap} na frente.', 'Serviço quase feito. Desculpa, viu? Mas tá quase.'],
    'Último trecho. Hoje o karaokê vai ter música de comemoração. E vai ser alto.',
    [['Quase lá!', 'Tá acabando!'], 'Motorista sênior Tetsuo Gonda. Soa bonito, né?'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só, {player}!', 'Supra em duas rodas! A camisa voando pela janela!'],
    ['{gap} de folga.', 'Dá pra subir em duas rodas igual no clipe do karaokê.'],
    [['Segura, colar de flor!', 'Segura, microfone!'], 'A Supra vai ficar sobre duas rodas!'],
    'Faltam {left}. O jovem patrão faz isso. Eu também sei. Duas rodas, lá vou eu!',
    ['Inclinado!', 'Desculpa a exibição em duas rodas. O chefe não tá vendo, né?'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta!', 'Pé embaixo, igual o chefe manda. Desculpa, {player}.'],
    'Peguei teu vácuo e passei. Obrigado pelo vento. E desculpa pelo resto.',
    [['Freei depois de você!', 'Freada de motorista profissional!'], 'Vinte anos levando o chefe pra lá e pra cá.'],
    ['Passei na velocidade.', 'O motor da Supra canta mais afinado que eu no karaokê.'],
    'Marcha certa e motor no talo. É serviço, {player}. Nada pessoal.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'A camisa florida balançou toda. Linda.'],
    'Supra derrapando e eu pedindo desculpa ao mesmo tempo. Desculpa!',
    [['Toma essa fumaça, {player}!', 'Fumaça verde pra você, {player}!'], 'Desculpa o cheiro de pneu.'],
    ['Contraesterço!', 'O chefe me mandou fazer curso de direção. Valeu a pena.'],
    'Drift de motorista: suave, seguro e com o chefe cochilando no banco de trás.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'O colar de flor do retrovisor voou longe!'],
    'Supra empinada te passando. Ninguém vai acreditar lá na família.',
    [['Segura, mamãe!', 'Fecha o olho, chefe!'], 'Te passei sobre duas rodas, {player}. Desculpa!'],
    ['Inclinado e passando!', 'Isso vai no meu relatório de promoção, viu?'],
    'Te passei em duas rodas e com a camisa abotoada. Profissional.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?!', 'O chefe vai perguntar como. Eu vou dizer: motor.'],
    'Pegou meu vácuo, {player}? Isso é falta de educação. Mas foi bonito.',
    [['Que freada!', 'Que freada tardia, hein?'], 'Até eu fiquei com medo. E eu tenho cara de mau.'],
    ['Passou na velocidade.', 'Desculpa, Supra. A culpa é minha, não sua.'],
    'Pé embaixo e me deixou pra trás. Lá se vai a promoção.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado em mim?!', 'Cuidado com a pintura! É do chefe!'],
    'Derrapou na minha frente? Que bonito. E que triste pra mim.',
    [['Que drift!', 'Que derrapada!'], 'Eu ia aplaudir, mas tô dirigindo.'],
    ['Passou deslizando, {player}.', 'A dona Lola ia rir de mim agora. Muito.'],
    'Me deixou na fumaça. A camisa vai cheirar a pneu no karaokê.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Nem o jovem patrão faz tão bonito! Não conta pra ele!'],
    'Carro inclinado me passando. Vou ter que explicar isso pro chefe. Como?',
    [['Eita!', 'Minha nossa!'], 'Duas rodas no ar e me passou. Que vergonha, Tetsuo.'],
    ['Você passou empinado.', 'Desculpa ficar olhando, mas foi lindo.'],
    'Me passou sobre duas rodas. Vou cantar isso no karaokê como música triste.',
  ],
};
