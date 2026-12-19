/**
 * ROSE RIVALZ: Risa Hanazono, the spoiled daddy's girl of the elite, in the pink vintage Ferrari Testarossa daddy gave her.
 * "O papai comprou", "o papai resolve": the card with no limit, the driver, the yacht, the club, the penthouse, Paris
 * and Monaco, designer labels (never a brand), a personal stylist, fresh nails; "ai, que brega", "isso é carro
 * alugado?", plebeu; drama over a broken nail or a loss. Snobbish and funny, aimed at the player, never at real
 * groups. Every line of ROSE RIVALZ (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'A Ferrari foi presente do papai. A vitória vem junto.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Oi, plebeu! Essa Ferrari rosa foi presente do papai. Pode olhar, só não encosta 💅',
    ['Ai, {player}, que gracinha seu carro.', 'É alugado? Pode falar, eu não conto pra ninguém 😇'],
    'Cheguei atrasada porque o motorista errou o caminho do clube. Mas pra te vencer dá tempo.',
    ['Gente, que brega essa largada sem tapete vermelho.', 'Vou pedir pro papai comprar a pista e reformar tudo ✨'],
    'Acabei de voltar de Mônaco, {player}. Lá até o trânsito anda mais rápido que você.',
    ['Fiz as unhas hoje, cor de Ferrari rosa.', 'Se eu quebrar uma por sua causa, o papai processa 💅'],
    'Papai disse: "filha, ganha ou eu compro o troféu". Ele odeia gastar à toa, então eu ganho.',
    ['Oi, querido! Prazer, Risa Hanazono.', 'Meu sobrenome tá na fachada de metade das coberturas da orla 🥂'],
    'Meu personal stylist escolheu esse look pra eu ganhar. Seria deselegante perder, né, plebeu?',
    ['Nossa, que cheiro de carro popular.', 'Ah, é o seu, {player}? Desculpa, amor. Nem sabia que isso corria 💅'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ai, que coisa de pobre, bater sozinho! Liga pro seguro... ah, você não tem, né? 💅',
    'Credo! Quer que eu mande o motorista do papai te buscar? Ele adora fazer caridade.',
    'Hahaha! Bateu! Vou postar com filtro rosa pra ficar menos triste 📸',
    'Nossa, amor, até o iate do papai faz curva melhor que isso. E ele tá ancorado!',
    'Que brega! Vou pedir pro papai mandar um guincho... cor-de-rosa, claro 💖',
    'Ui! Esse arranhão custa menos que a minha unha, né? Então nem chora.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ganhei, óbvio! Vou comemorar no iate do papai. Você? Ah, você pode olhar do píer, plebeu 🥂',
    'Ai, que fácil. Nem suei, e olha que a maquiagem é de grife. Volta quando tiver um carro de verdade, amor 💅',
    'Mais um troféu pra estante da cobertura. O papai vai ter que comprar outra estante, que chato 🙄',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'PAPAI! Perdi pra um plebeu! Quebrei uma unha, o dia tá arruinado e eu quero essa pista demolida AMANHÃ 😭',
    'Isso foi o carro. O papai vai comprar outro. E outro. Até você cansar de ganhar, amor 🙄',
    'Tá, você ganhou. Quanto você quer pra falar que fui eu? Pago no cartão sem limite, amor 💳',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada perfeita. O papai pagou aula particular com campeão, sabia? 💅',
    ['Saí voando!', 'Tchauzinho, plebeu 👋'],
    [['Largada de primeira classe!', 'Saí igual o jatinho do papai!', 'Decolei de executiva!'], 'Você ficou no portão de embarque, amor ✈️'],
    'Unha feita, cabelo feito, largada feita. Tudo pago pelo papai 🌹',
    ['Ai, gente, filmei!', 'Vou mandar pro grupo do clube. As meninas vão amar 📸'],
    'Tchau, {player}! Te vejo na chegada... se o seu carro alugado aguentar 💅',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Tô tão longe que já dá pra pedir champanhe 🥂', 'Sem álcool, tá? Tô dirigindo, querido.'],
    'Sumiu do retrovisor, {player}. Igual o limite do meu cartão: não existe 💳',
    ['Já são {gap} de vantagem, amor.', 'Quer que eu mande o motorista te buscar? 😂'],
    'Deu tempo de retocar o batom importado de Paris aqui na frente 💅',
    [['Gente, cadê o plebeu?', 'Alguém viu o {player}?'], 'Deve ter parado pra abastecer com moedinha 😂'],
    'Daqui já dá pra ver a casa de praia do papai. Você ainda nem saiu da garagem ✨',
    ['Faltam {left} e eu já escolhi o vestido da premiação.', 'De grife, óbvio. Você vai de quê? 🙄'],
    'Amor, se cansar, encosta. O papai manda um guincho e uma cesta de consolação 💐',
    ['Aff, que tédio aqui na frente.', 'Parece fila de banco. Nunca fui, mas imagino 🙄'],
    'Tão sozinha aqui na frente que liguei pra minha stylist só pra conversar ✨',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Tá, tá, você tá na frente. Aproveita, que isso não vem de herança 🙄',
    'Aproveita, plebeu. Já já a sua vista vira a traseira de uma Ferrari rosa 🌹',
    ['Aff, {gap} atrás.', 'Vou mandar o papai comprar essa pista. Aí você sai dela 🙄'],
    'Calma, que a rosa tem espinho e o papai tem advogado. Já tô chegando 🌹',
    [['Não acredito.', 'Sério isso?', 'Que vexame.'], 'Eu, atrás de um carro popular? Nem no meu pior dia de cabelo'],
    'Faltam {left}. Dá tempo de te passar, fazer pose e ainda ligar pro papai.',
    ['Para de olhar no retrovisor, {player}.', 'É falta de educação. Não te ensinaram isso no colégio? 😇'],
    'Isso era pra ser um passeio depois do clube, sabia? Você levou a sério demais 🙄',
    ['Tá bom, chega de brincadeira.', 'Vou tirar o salto de grife e dirigir descalça. Agora vai!'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Esse vento tá destruindo minha escova', 'Ela custou mais que o seu carro, amor 😭'],
    'Me passa seu @? Vou te marcar na foto do pódio. Lá no fundo, borradinho 📸',
    'Música alta, janela aberta, cartão sem limite. Noite perfeita ✨',
    ['Tô com saudade de Paris', 'Lá ninguém tenta me ultrapassar', 'Também, lá eu ando de motorista 🙄'],
    'As meninas do clube tão apostando em mim. Apostando a mesada, então é sério 💅',
    ['Ei, {player}, quanto custou seu carro?', 'Pergunto porque eu nem sei quanto custou o meu 💅'],
    'Ganhei essa Ferrari aos dezoito. Eu pedi um cavalo, mas o haras tava lotado',
    ['Que lua linda!', 'Parece a do iate do papai em Mônaco', 'Não, pera, lá a lua é mais bonita 🙄'],
    'Amanhã tenho tênis no clube. Se eu perder a hora, a culpa é sua, {player}',
    ['Sabe o que combina com rosa?', 'Primeiro lugar e cartão preto.', 'Sabe o que não combina? Você no meu pódio 💅'],
    'Meu DJ particular fez uma playlist pra hoje: "plebeus no retrovisor" ✨',
    ['Meu esmalte é da cor do carro, viu?', 'A manicure vem em casa. Detalhe faz diferença, amor 💅'],
    'Se eu ganhar, você lava minha Ferrari. Com água mineral importada, tá? 💧',
    ['Socorro, um mosquito entrou no carro', 'Capota aberta tem dessas 🙄', 'Vou mandar o papai dedetizar a estrada'],
    'Faltam {left}. Você olha a paisagem, eu olho a pista. O papai olha o extrato 💳',
    ['Pergunta séria, {player}:', 'Mônaco ou Paris pras minhas férias de três meses?', 'Errado. Os dois 😎'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Licencinha 💅', 'Com licença, plebeu 💅', 'Dá licença, querido 💅'], 'Ferrari do papai passando, abre alas! 🌹'],
    'Passei! E nem desarrumou a escova. Tá, um fiozinho. O papai paga outra 😂',
    ['Tchauzinho, {player}! 👋', 'Me segue... se o seu carro alugado deixar'],
    'Ops, passei. Você tava tão devagar que achei que era a fila do valet no clube.',
    ['Gravei a ultrapassagem!', 'Você saiu borrado, mas meu editor particular dá um jeito 📸'],
    'Rosa na frente, como manda o papai ✨',
    [['Bem-vindo à minha poeira!', 'Bem-vindo ao meu perfume francês!'], 'Respira fundo, é a coisa mais cara que você vai sentir hoje 😂'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei!! Eu tava passando batom!', 'Isso foi muito deselegante, {player} 🙄'],
    'Me passou? Aff. Eu tava respondendo o papai, tá? Ele odeia esperar 🙄',
    [['Que grosseria!', 'Que falta de berço!', 'Credo, nem buzinou!'], 'Passar uma dama assim, sem pedir licença 🙄'],
    'Tá, essa foi bonita. Mas não espalha, que eu tenho reputação no clube.',
    ['Aproveita enquanto dura, amor.', 'Igual promoção: dura pouco e eu nunca preciso 💅'],
    'Eu deixei! Você parecia tão desesperado... papai diz pra fazer caridade 💅',
    ['NÃO.', 'Não, não, não.', 'O papai vai saber disso, {player}! 😤'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['AIII, MINHA UNHA!', 'Quebrou, gente. Quebrou. Quero meu advogado 😭'],
    'Esse carro do trânsito freou do nada! Deve ser alugado também 🙄',
    [['Ops!', 'Ui!', 'Ai!'], 'Só um arranhãozinho. O papai manda consertar na Itália 💅'],
    'Tá tudo ótimo! Só caíram meus óculos de grife e um pouquinho do meu orgulho',
    ['Para de rir, {player}.', 'Foi o guard-rail. Que guard-rail brega, aliás'],
    'Isso foi a direção! Carro antigo tem personalidade. Igual eu, sabia? 💅',
    ['Ninguém viu isso, né?', 'Ótimo. O papai paga o silêncio de quem viu 😎'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ai! Minha Ferrari rosa!', 'Sabe quanto custa essa pintura, {player}? Nem eu, mas é muito 🙄'],
    'Encosta em mim de novo e o papai resolve. Ele sempre resolve, amor 🙄',
    [['Que grosso!', 'Credo, que bruto!', 'Que falta de modos!'], 'Quase derrubei meu celular cravejado 😤'],
    'Amor, isso aqui não é carrinho bate-bate de parquinho. Respeita a Ferrari.',
    ['Gravei tudo 📸', 'O papai vai ver. E o papai conhece o dono da pista.'],
    'Arranhou a Ferrari e meu humor. Vou ter que ir pra Paris me acalmar 🌹',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Ops, foi mal 😇', 'Ui, desculpa! 😇', 'Opa, sem querer 😇'], 'Pode mandar a conta pro papai. Ele nem olha 💅'],
    'Encostei? Considera um autógrafo rosa no seu carro, {player}. Valorizou 🌹',
    ['Desculpa, amor!', 'Eu não costumo dirigir. Normalmente o motorista faz isso 😂'],
    'Tá vendo essa marca rosa? É a coisa mais cara que já encostou no seu carro.',
    ['Opa!', 'Juro que não vi', 'Mentira, vi sim. É que eu tenho seguro e você não 😎'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Que grudento, {player}!', 'Distância, por favor. Isso aqui é área VIP 🙄'],
    'Tão perto que dá pra sentir meu perfume francês. Aproveita, hoje é de graça 🌹',
    [['Porta com porta, é?', 'Lado a lado, hein?'], 'Sorri, que o fotógrafo do papai tá filmando 📸'],
    'Faltam {left} e você não desgruda. Tá querendo pedir emprego pro papai?',
    ['Ei, olha a pintura!', 'Se encostar, você paga o polimento. Em doze vezes, imagino 🙄'],
    'Para de me seguir, {player}! Vou chamar o segurança do clube 😂',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}, plebeu.', 'O champanhe da chegada já tá gelando no balde de prata 🥂'],
    'Com {gap} de vantagem, já posso ligar pro papai e mandar preparar a festa ✨',
    [['Acabou, {player}!', 'Já era, amor!', 'Pode desistir, querido!'], 'O tapete vermelho da chegada é todo meu 🌹'],
    'Prepara o lenço: vou acenar na chegada com a unha feita. Tchauzinho 💅',
    ['As meninas do clube já tão na chegada?', 'Ótimo, porque eu tô chegando primeiro. Como sempre ✨'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só, {player}!', 'De ladinho, igual desfile de moda em Paris 💅'],
    'Com {gap} de folga, a Ferrari do papai vai desfilar de lado 🌹',
    [['Filma aí!', 'Grava isso!', 'Tira print!'], 'Drift rosa com unha feita, só pra você ver 😎'],
    'Faltam {left} e eu tô sobrando. Hora do desfile de lado, plebeu 💅',
    ['Ai, gente, que divertido!', 'Escorregar de lado é igual esquiar nos Alpes', 'Você nunca foi, né? Normal 😂'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    [['Passei na reta, amor 💅', 'Reta é passarela, amor 💅'], 'E nem precisei tirar os óculos de grife'],
    'Pé embaixo, plebeu. Gasolina é o de menos, quem paga é o papai 💳',
    ['Viu a velocidade da Ferrari do papai?', 'Nem deu tempo de você tirar foto, né? 📸'],
    ['Peguei seu vácuo, {player}', 'Primeira vez que algo seu me foi útil 😇'],
    ['Freei depois de você e passei sorrindo.', 'Unha intacta, ultrapassagem de grife 💅'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, amor 🌹', 'Igual entrada triunfal no baile de debutante'],
    'Viu a fumaça? É cheirosa. O papai manda pôr perfume no pneu 💅',
    [['Drift de capa de revista!', 'Drift com cabelo ao vento!'], 'Passei e você virou figurante na minha foto 🌹'],
    ['Passei derrapando, {player}.', 'Aula particular, querido. Você aprendeu onde? Na autoescola? 😂'],
    ['Gente, passei de lado pelo plebeu', 'Já mandei pro grupo do clube. Choveu coraçãozinho 💖'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, amor 💅', 'E a escova continua perfeita'],
    'Ferrari rosa inclinada do seu lado. O papai vai amar o vídeo ✨',
    [['Viu isso?', 'Filmou isso?', 'Gravou isso?'], 'Passei sobre duas rodas. Equilíbrio de aula de balé particular ✨'],
    ['As meninas não vão acreditar', 'Passei por você com a Ferrari empinada e de unha feita 💅'],
    ['Tchauzinho, {player} 👋', 'Duas rodas bastam. As outras duas são só luxo ✨'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Aff, me passou na reta.', 'É que meu cabelo tava no olho, tá? 🙄'],
    'Isso é motor ou é carro alugado com turbo, {player}? Que deselegante 🙄',
    [['Que velocidade, credo!', 'Nossa, que velocidade!'], 'Tanta pressa pra quê? Tem boleto vencendo? 😂'],
    ['Usou meu vácuo, né?', 'Respirou o ar de uma Ferrari. Guarda essa memória, plebeu 🌹'],
    ['Freada tardia, hein?', 'Tá, essa foi boa. Mas não conta pro papai'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Me passou de lado?!', 'Isso é coisa minha, amor! Paguei caro pra aprender 🙄'],
    'Sua fumaça entrou toda na Ferrari. Meu cabelo tá cheirando a pneu barato 😭',
    [['Que drift foi esse?', 'Aff, que drift!'], 'Tá, foi lindo. Mas não posta, que eu tenho nome a zelar 🙄'],
    ['Passou deslizando do meu lado', 'e sujou meu banco de couro italiano 😭'],
    ['Você passou derrapando, {player}', 'Quase quebrei uma unha de susto. O papai vai saber 💅'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Gente!!', 'Ele me passou em duas rodas!', 'Papai, eu quero um carro que faz isso 😭'],
    'Passou inclinado e eu nem filmei. Meu fotógrafo tá de folga, que ódio 📸',
    [['Que exibido!', 'Credo, que exibido!'], 'Passou sobre duas rodas só pra aparecer no meu feed? Brega 💅'],
    ['Carro empinado, {player}?', 'Ai, que brega, querer chamar atenção assim 💅'],
    ['Aff, duas rodas.', 'Tá, foi bonito. Mas meu equilíbrio na aula de equitação é melhor 🐴'],
  ],
};
