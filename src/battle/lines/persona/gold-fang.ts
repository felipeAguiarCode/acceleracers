/**
 * GOLD FANG (Shin Kurogane, gold Revuelto, drifts and goes up on two wheels to show off): the don's son and heir.
 * Spoiled, loud, explosive and dripping gold: crown, king of the night, the city he will inherit. Desperate to prove
 * to "o velho" (his father) that he deserves it, he calls everyone else "zé-ninguém", sulks at cousin Lola's teasing
 * and at Mirei, who keeps cutting his allowance, and never takes the blame for anything. Every line of GOLD FANG
 * (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Herdei o nome, o casaco e a cidade. Falta a sua derrota.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    ['E aí, zé-ninguém.', 'Sabe com quem tá falando? Shin Kurogane. Herdeiro. Decora esse nome.'],
    'Revuelto dourada, terno dourado, dente de ouro. Adivinha quem é o rei da noite, {player}?',
    ['O velho acha que eu ainda não tô pronto pra cidade.', 'Hoje eu provo. Você é só a prova, nada pessoal.'],
    'A Mirei disse que essa corrida "não estava no meu orçamento". Orçamento? Eu sou o orçamento.',
    [['A Lola vive dizendo que eu sou mimado.', 'Minha prima jura que eu sou mimado.'], 'Mimado e rápido, zé-ninguém. Uma coisa não impede a outra.'],
    'A cidade inteira vai ser minha um dia. Hoje eu começo pela sua pista, {player}.',
    ['Olha bem pro meu casaco.', 'Herança do velho.', 'O resto da herança eu ganho hoje.'],
    'Coroa na cabeça, pé no fundo. Bora, zé-ninguém, que o rei não espera.',
    'Meu pai assiste às minhas corridas pelo celular do Tetsuo. Então capricha pra perder bonito. 😈',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'HAHAHA! Bateu! Alguém filma isso pro velho ver!',
    'Isso aí, zé-ninguém. Ajoelha pro rei. Ah, você já tá no chão.',
    'Que vergonha. Nem meu motorista bate assim. E o Tetsuo bate muito.',
    'Bateu na frente do herdeiro? Falta de respeito com a coroa.',
    'Manda a conta pra Mirei. Brincadeira, ela ia anotar no MEU nome.',
    'Guard-rail 1, zé-ninguém 0. E eu nem precisei encostar.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ganhei! Alguém liga pro velho! Fala que o herdeiro levou a noite! Volta quando tiver nome, zé-ninguém.',
    'Coroa no lugar, cidade no bolso. Foi divertido brincar com você. Sério. Eu precisava aquecer.',
    'O rei da noite agradece a participação. A Lola vai morrer de inveja quando souber.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'QUÊ?! Isso não conta! O sinal tava errado! O carro tava frio! Não conta pro meu pai, entendeu?!',
    'Perdi pra um zé-ninguém. O velho vai rir. A Lola vai rir mais. Revanche. Agora. Eu pago a gasolina.',
    'Tá bom, foi sorte. Muita sorte. Aproveita, porque herdeiro não perde duas vezes. Eu cobro, ouviu?',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada de rei! Viu isso, zé-ninguém? 👑',
    ['Saí voando!', 'Doze cilindros e um herdeiro com pressa.'],
    [['Fica aí no sinal, {player}.', 'Pode ficar parado, {player}.'], 'O rei já foi.'],
    'Arranquei antes do velho piscar. Isso é talento, não herança.',
    ['Olha o retrovisor.', 'Ah, esqueci: quem olha retrovisor é você.'],
    'Largada dourada! Nem a Lola sai assim. E ela vive se gabando.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem!', 'Anota aí, Mirei! Ah, é, ela não tá aqui. Anota você, zé-ninguém.'],
    'Faltam {left} e você já sumiu. O rei da noite reina sozinho.',
    [['Cadê você?', 'Sumiu, zé-ninguém?'], 'Tô tão na frente que dá pra ligar pro velho e contar.'],
    'Já são {gap}. Essa é a distância entre um herdeiro e um zé-ninguém.',
    ['Liguei pro meu pai.', 'Ele disse "não comemora antes". Ele não sabe de nada.'],
    'Coroa firme, {gap} de folga. Ser eu cansa de tão bom.',
    ['Restam {left}.', 'Já tô escolhendo a roupa da comemoração. Dourada, óbvio.'],
    'Te deixando pra trás igual o velho deixava os rivais dele. Só que mais rápido.',
    ['O Tetsuo tá me mandando mensagem.', '"Jovem patrão, vai com calma." Calma é pra quem não é rei.'],
    [['{gap}, zé-ninguém!', 'Folga de {gap}!'], 'A cidade inteira tá vendo o herdeiro brilhar 💰'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Atrás por {gap}? Isso é estratégia! Eu tô deixando, entendeu?!',
    ['Você tá na frente do herdeiro.', 'Aproveita. Ninguém mais na cidade pode dizer isso.'],
    [['{gap} atrás.', 'Só {gap}.'], 'Se o velho souber disso, eu nego até o fim.'],
    'Faltam {left}. Tempo de sobra pra eu te tirar essa coroa de plástico.',
    ['Para de rir, {player}.', 'Eu sei que você tá rindo. Eu sinto daqui!'],
    'A Lola ia adorar me ver assim. Por isso eu vou virar esse jogo.',
    ['A Mirei vai anotar isso.', 'Ela anota TUDO. Eu odeio aquele livro.'],
    'Isso é culpa do carro. Do pneu. Do asfalto. De qualquer coisa, menos minha.',
    ['Ainda faltam {left}.', 'Herdeiro não perde. Herdeiro só se atrasa um pouquinho.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe quanto custa esse casaco?', 'Nem eu. A Mirei sabe. Ela sempre sabe. Irritante.'],
    'O velho diz que respeito não se herda. Mas eu herdei o resto, então tá ótimo.',
    ['Meu dente de ouro?', 'Presente de dezoito anos. Eu mesmo escolhi o quilate.'],
    'A tatuagem no rosto é pra cidade lembrar de quem ela vai ser. Minha.',
    [['A Lola me chama de "priminho".', 'Minha prima ainda me chama de "priminho".'], 'Um dia eu viro o chefe dela. Aí eu quero ver.'],
    'Faltam {left}. Dá tempo de contar que eu tenho três Revueltos. Todas douradas.',
    ['O Tetsuo canta no karaokê toda sexta.', 'O velho finge que gosta. Eu finjo que tô surdo.'],
    'Rei da noite não dorme. Rei da noite corre, janta tarde e acorda meio-dia.',
    ['Pergunta, {player}:', 'você já teve um carro com seu nome gravado em ouro? Não? Que triste.'],
    'Meu pai fecha negócios com um aperto de mão. Eu fecho com uma ultrapassagem.',
    ['O velho vive me fazendo proposta.', '"Aprenda primeiro, herde depois." Eu prefiro o contrário.'],
    'Meu chapéu foi feito sob medida. Cabeça de rei não usa tamanho de loja.',
    ['Faltam {left}.', 'Tô pensando em comprar essa pista depois. Pra treinar sozinho.'],
    'A Mirei cortou minha mesada. Por UM casaco. Tá, era o quinto do mês.',
    ['Ouro não enferruja, {player}.', 'Igual a mim. Brilho eterno 😏'],
    'Um dia eu sento na cadeira do velho. Já até testei. É confortável demais.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Sai da frente, zé-ninguém!', 'Passagem do rei! 👑'],
    'Te passei! Avisa o velho que o herdeiro tá imparável hoje.',
    [['Licença, a coroa vai passar.', 'Abre caminho pra coroa.'], 'Obrigado pela colaboração, {player}.'],
    'Passei por você igual passo pelo porteiro da boate: sem nem olhar.',
    ['Viu isso?', 'Isso é sangue Kurogane, zé-ninguém.'],
    'Ultrapassagem herdada do velho. Só que eu fiz melhor.',
    ['Tchau, {player}!', 'Fica com a vista da minha traseira dourada.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['EI!', 'Você sabe de quem eu sou filho?!'],
    'Passou o herdeiro Kurogane? Isso vai ter volta, zé-ninguém! 💢',
    [['QUÊ?!', 'Como assim?!'], 'Isso foi sorte. Pura sorte. Volta aqui!'],
    'Ninguém passa a coroa. NINGUÉM. Vou te buscar.',
    ['Tá, você passou.', 'Mas eu deixei. O rei é generoso às vezes.'],
    'Se a Lola souber disso, eu nunca mais ouço o fim. Devolve a posição!',
    ['Aproveita a vista, {player}.', 'Daqui a pouco quem vê tudo dourado é você. Pelas costas.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['AI!', 'Quem botou esse guard-rail aí?! Vou mandar tirar amanhã!'],
    'Um carro civil na minha faixa! Sabe quem eu sou?! O dono da noite!',
    [['Arranhou a pintura dourada!', 'Riscou meu dourado!'], 'Alguém vai pagar. Não eu, óbvio.'],
    'Não foi batida. Foi o carro me testando. Ele aprende quem manda.',
    ['Não conta pro velho, {player}.', 'Nem pra Lola. Principalmente pra Lola.'],
    'A Mirei vai lançar o conserto na minha conta. De novo. 😤',
    ['Tá tudo bem.', 'O casaco nem amassou. É isso que importa.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['EI! É Revuelto dourada!', 'Você sabe quanto vale um arranhão nela, {player}?!'],
    'Encostou no herdeiro? Isso é ofensa contra a família inteira!',
    [['Que atrevimento!', 'Tá maluco?!'], 'A conta vai pra você. A Mirei calcula com juros.'],
    'Bateu de propósito, zé-ninguém. Eu vi. O velho vai saber.',
    ['Respira, Shin.', 'Rei não perde a cabeça. ...Mas que vontade!'],
    'Ninguém encosta na coroa. Ninguém! Agora é pessoal.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Opa, foi mal 😈', 'Ops 😈'], 'Brincadeira, não foi mal nada.'],
    'Encostei? A estrada é minha, zé-ninguém. Você que tava no caminho.',
    ['Toquinho de leve.', 'Pra você lembrar quem manda na cidade.'],
    'Essa é a herança do velho: quem tá na frente, sai da frente.',
    ['Desculpa, {player}.', 'Mentira. Herdeiro não pede desculpa.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Porta com porta com o herdeiro?', 'Tira foto, {player}. Vai ser a melhor da sua vida.'],
    'Faltam {left} e você grudado em mim. Quer autógrafo? Fala logo.',
    [['Encosta não!', 'Afasta, zé-ninguém!'], 'Esse dourado não aceita marca de dedo.'],
    'Lado a lado com o rei. Aproveita, que isso é raro.',
    ['Olha pra mim, {player}.', 'Isso é o que vencer parece de perto.'],
    'Encostado assim, você até parece da família. Quase.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}!', 'Já tô ouvindo o velho dizer "esse é meu filho".'],
    'Reta final, {player}! A coroa já tá na minha cabeça, só falta a linha.',
    [['{gap} na frente!', 'Folga final de {gap}!'], 'Rei da noite, campeão da cidade, herdeiro oficial.'],
    'Últimos {left}. Lola, Mirei, velho: preparem os aplausos.',
    ['A cidade é minha.', 'A noite é minha.', 'E essa corrida também. 👑'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} de folga.', 'Hora do show do rei: tudo de lado!'],
    'Duas rodas na Revuelto! O dourado brilha melhor inclinado, {player}.',
    [['Olha só isso!', 'Assiste, zé-ninguém!'], 'Drift do herdeiro, com fumaça dourada e tudo.'],
    ['Restam {left}.', 'Dá tempo de subir em duas rodas e acenar pro velho.'],
    'De lado, coroa na cabeça e pé no fundo. É assim que o rei passeia.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo, zé-ninguém!', 'V12 de herdeiro não pede licença na reta.'],
    'Te engoli na reta. Potência dourada, {player}.',
    [['Freei depois de você!', 'Freada de rei!'], 'Coragem de quem nunca pagou um conserto.'],
    'Peguei seu vácuo e passei. Valeu a carona, zé-ninguém. 😏',
    ['Mais de mil cavalos, {player}.', 'E todos obedecem ao rei.'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'Isso é drift de herdeiro, zé-ninguém.'],
    'Te deixei na minha fumaça dourada. Respira esse luxo.',
    [['Derrapei pela sua porta!', 'Derrapada da coroa!'], 'O velho nunca fez isso. Nem sabe.'],
    'Passei deslizando, casaco no lugar, chapéu na cabeça. Classe.',
    ['Contraesterço com uma mão só.', 'A outra tava acenando pra você, {player}.'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'A coroa nem balançou.'],
    'Revuelto inclinada te passando. Tira print, zé-ninguém.',
    [['Sobre duas rodas, {player}!', 'Em duas rodas, {player}!'], 'Isso é luxo que zé-ninguém não aguenta.'],
    'Empinado e dourado. Avisa a Lola que o primo dela voa.',
    ['De pé na brecha!', 'O velho ia perder o chapéu vendo isso.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?!', 'Meu motor tava aquecendo! Só isso!'],
    'Pegou meu vácuo, zé-ninguém? Isso é roubo de herança! 💢',
    [['Que freada é essa?!', 'Freada mais tarde que a minha?!'], 'Quem te deu permissão?!'],
    'Mais velocidade que a Revuelto? Impossível. Vou mandar revisar.',
    ['Pé embaixo, né?', 'Tá bom. Aproveita, que a próxima reta é do herdeiro.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?!', 'Exibido! Esse é o MEU número!'],
    'Drift na frente do herdeiro? Que petulância, zé-ninguém.',
    [['Fumaça no meu dourado!', 'Encheu meu carro de fumaça!'], 'Vou mandar lavar e mandar a conta pra você.'],
    'Passou deslizando? O velho vai perguntar quem era. Eu digo "ninguém".',
    ['Contraesterço bonito.', 'Mentira. Horrível. ...Tá, foi bonito. Não espalha.'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas?!', 'Quem te deixou fazer o MEU truque?!'],
    'Carro inclinado me passando. A Lola vai ver o vídeo e rir uma semana.',
    [['Sobre duas rodas?!', 'Empinado assim?!'], 'Isso é afronta à coroa, zé-ninguém!'],
    'Passou empinado pelo herdeiro. Anota aí que eu vou cobrar com juros.',
    ['De pé na minha frente?', 'Aproveita a altura. Daqui a pouco eu passo de volta.'],
  ],
};
