/**
 * BLUE CHIP: Reiji Saionji, the blond heir in a pinstripe suit whose father runs a whole business group, in a dark-blue
 * Soarer he bought this morning. He thinks everything has a price: talks shares, investments, profit, meetings
 * and contracts, calls the player "estagiário" and treats the race like a takeover. Under pressure he falls apart and
 * screams for his lawyer, who rides in the passenger seat. Comic, never cruel. Every line of BLUE CHIP (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Comprei o Soarer hoje cedo. A vitória eu compro depois do almoço.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Estagiário, comprei o Soarer às oito e a pista às nove. Você eu compro depois do café. Quanto custa?',
    ['Saionji, Reiji. Herdeiro do Grupo Saionji.', 'Minha secretária encaixou esse duelo entre duas reuniões, {player}. Seja breve.'],
    'Investi mais nesse Soarer do que você vai ganhar a vida inteira. E ele ainda tem cheiro de concessionária.',
    ['Proposta, {player}:', 'você perde, eu compro seu carro pelo dobro e todo mundo sai no lucro.', 'Não? Que falta de visão de mercado.'],
    'O mercado abriu em alta, minhas ações subiram e o terno risca-de-giz tá impecável. Dia perfeito pra ganhar.',
    ['Meu pai disse pra eu não comprar outro Soarer.', 'Comprei dois. O outro tá na garagem, de reserva, estagiário.'],
    'Contratei três mecânicos, um coach e um advogado. Só pra garantir. O advogado é o mais importante.',
    [['Assina aqui, estagiário.', 'Rubrica aqui, estagiário.'], 'É um contrato dizendo que você aceita perder. Tem cláusula de lucro pra mim.'],
    'Vamos ser rápidos, {player}. Às dez tenho reunião com o conselho e quero levar a vitória como pauta.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Hahaha! Isso aí desvaloriza o carro em quarenta por cento, estagiário. Péssimo investimento!',
    'Bateu? Quer que eu compre o guard-rail pra você? Mando a nota pro meu pai.',
    'Que prejuízo! Se você fosse ação, eu já tinha vendido há três curvas.',
    'Estagiário, isso é demissão por justa causa. Pode passar no RH amanhã cedo.',
    'Ai, que dó. Eu tenho seguro pra isso. Você tem? Imaginei que não.',
    'Isso entra no relatório trimestral como perda total. A sua, não a minha.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Vitória comprada e entregue! Meu pai vai ver isso na reunião de segunda. Obrigado pela participação, estagiário.',
    'Lucro limpo. Investi no Soarer de manhã e já tive retorno à noite. Aprende com o mercado, estagiário.',
    'Ganhei, claro. Se quiser revanche, fala com a minha secretária. A agenda abre no ano que vem.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi?! Isso é inaceitável! Liga pro meu advogado! Quero recontagem, quero auditoria, quero a minha mãe!',
    'Tá, você ganhou. Quanto quer pra dizer que fui eu? Pago bem. Em ações. Ações de verdade, estagiário.',
    'O Soarer veio com defeito. Devolvo na loja amanhã cedo e compro um mais rápido. Revanche, estagiário!',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Largada de primeira classe!', 'O mercado reage bem quando eu piso, estagiário 📈'],
    'Saí na frente. Igual as minhas ações na abertura do pregão.',
    [['Viu isso, estagiário?', 'Prestou atenção, estagiário?'], 'Isso se chama largada com investimento pesado.'],
    'Arranquei antes de você terminar de ler o contrato, {player}.',
    ['Largada perfeita.', 'Vou colocar no meu currículo. Logo abaixo de "herdeiro".'],
    'Comprei a melhor largada que o dinheiro paga. Funcionou, estagiário.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'Isso é o que eu chamo de margem de lucro, estagiário.'],
    'Já são {gap}. Minhas ações sobem mais devagar que isso. E olha que sobem rápido.',
    [['Cadê você, estagiário?', 'Saiu do retrovisor, estagiário?'], 'Vou pedir pra minha secretária te procurar.'],
    'Faltam {left}. Dá tempo de fechar dois contratos no viva-voz.',
    ['{player}, já pensou em investir?', 'Começa investindo em velocidade. Você tá precisando.'],
    'Tô {gap} na frente. Meu pai vai admitir que o Soarer foi um ótimo investimento.',
    ['Pausa pra reunião.', 'Sim, conselho, tô ganhando. Não, ele nem chegou perto.', 'Ok, tchau.'],
    'Folga de {gap}. Se fosse dividendo, eu já tinha comprado outro Soarer.',
    ['Faltam {left}.', 'Já mandei imprimir a foto da vitória pro saguão da empresa.'],
    'Liderança absoluta, estagiário. Igual o Grupo Saionji no mercado.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['{gap} atrás?!', 'Calma, Reiji. É só uma correção de mercado.'],
    'Faltam {left} e você na frente? Isso não tava no plano de negócios!',
    ['Alô, doutor?', 'Dá pra processar alguém por ultrapassagem?', 'Não? Então pra que eu te pago?'],
    'Tá na frente, estagiário? Aproveita. Ação que sobe demais sempre cai.',
    [['Isso é temporário!', 'É só volatilidade!'], 'Investidor de verdade não vende na baixa.'],
    'Paguei caro nesse Soarer. Ele tem a obrigação contratual de te passar.',
    ['{gap} de diferença.', 'Ok, ok. Respira. Pensa no lucro. Pensa no lucro.'],
    'Vou ligar pro meu pai. Não, pera. Ele não pode saber disso. Ninguém pode.',
    ['Faltam {left}, {player}.', 'Tempo de sobra pra uma aquisição hostil da liderança.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe quanto custou esse terno?', 'Mais que o seu carro. E esse terno nem tem motor.'],
    'Minhas ações subiram três por cento enquanto você lia isso. Pronto, quatro.',
    ['Pergunta de negócios, {player}:', 'quanto você quer pra largar a corrida?', 'Pago à vista. Em dinheiro, ações ou um Soarer usado.'],
    'Meu pai me deu uma diretoria de presente de formatura. Eu só queria um relógio.',
    ['Hoje de manhã comprei o Soarer.', 'À tarde comprei um iate.', 'À noite compro essa vitória. Dia produtivo.'],
    'Faltam {left}. Dá tempo de te explicar o que é dividendo. Não? Pobre estagiário.',
    [['Minha secretária mandou um abraço.', 'Minha secretária mandou lembranças.'], 'Mentira. Ela nem sabe quem você é.'],
    'Reunião às sete, almoço com investidores e corrida à meia-noite. Agenda cheia.',
    ['Você trabalha com o quê, {player}?', 'Ah, nem precisa responder. Pela sua largada eu já sei: estagiário.'],
    'O cheiro de Soarer novo é o segundo melhor cheiro do mundo. O primeiro é lucro.',
    ['Meu advogado tá no banco do carona.', 'Sério. Ele tá aqui. Diz oi, doutor.', 'Ele disse oi.'],
    'Comprei um cavalo de corrida só pra ter assunto no clube. Ele perde sempre.',
    ['Dica de investimento grátis:', 'nunca aposte contra um Saionji.', 'Essa dica vale milhões e eu te dei de graça. Agradece.'],
    'Meu terno risca-de-giz tem um bolso secreto. Sabe o que tem nele? Outro cartão.',
    [['O conselho tá assistindo por vídeo.', 'Os acionistas tão assistindo ao vivo.'], 'Não me faz passar vergonha, estagiário.'],
    'O Soarer tem doze quilômetros rodados. Dez foram da concessionária até aqui.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com licença, estagiário!', 'Diretoria passando 💼'],
    'Passei. Considere isso uma promoção. Agora você é o estagiário de trás.',
    [['Ultrapassagem aprovada!', 'Aquisição concluída!'], 'Assinado, carimbado e no seu retrovisor.'],
    ['Tchau, {player}!', 'Me manda um currículo depois. Quem sabe uma vaga de manobrista.'],
    'Essa ultrapassagem valorizou minhas ações. Obrigado pela contribuição.',
    ['Passei.', 'Não leve a mal. É o mercado, estagiário.'],
    'Te passei sem afrouxar a gravata. Isso é classe, {player}.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ei! Isso foi uma aquisição hostil!', 'Liga pro meu advogado!'],
    'Me passou?! Estagiário, isso vai pro seu relatório de desempenho.',
    [['Como assim?!', 'Que absurdo!'], 'Paguei caro pra ficar na frente, {player}!'],
    'Tá bom, fica na frente. É estratégia de longo prazo. Muito longo prazo.',
    ['Respira, Reiji.', 'Ação boa também cai. Depois sobe. Sempre sobe. Né?'],
    'Isso derrubou minhas ações. Literalmente. Tô vendo o gráfico ao vivo 📉',
    ['Você me passou, estagiário.', ['Quanto quer pra devolver a posição?', 'Faço uma oferta pela minha posição de volta.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['AI! A ROMA!', 'Liga pro seguro! Liga pro doutor! Liga pra minha mãe!'],
    'Bati. Tudo bem. Tenho mais uma na garagem. Mas essa era a azul.',
    [['Foi um toque no guard-rail.', 'Foi só uma raspadinha.'], 'Já mandei comprar o guard-rail pra processar ele.'],
    ['Ninguém viu nada, {player}.', 'Se alguém perguntar, foi uma correção técnica do mercado.'],
    'Meu Soarer de doze horas de vida já tem amassado. Péssimo dia pro investimento.',
    ['Doutor?', 'Doutor, acorda! Bati!', 'Ele disse que a culpa é da pista. Ótimo advogado.'],
    'O terno amassou. O TERNO, estagiário! Isso é pior que o para-choque!',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei! Isso aqui é patrimônio!', 'Vai pagar com que salário, {player}?'],
    'Bateu no Soarer? Meu advogado já anotou sua placa, estagiário!',
    [['Que isso?!', 'Sério isso?!'], 'Esse carro ainda tá na primeira hora de garantia!'],
    'Isso foi de propósito? Vou comprar a pista só pra te banir dela!',
    ['Estagiário!', 'Encostar no chefe é demissão na hora!'],
    'Arranhou a pintura que eu escolhi por três horas! Vai custar caro, {player}.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Ops, foi mal.', 'Opa, desculpa.'], 'Eu pago o conserto. Na verdade, o meu pai paga 💸'],
    'Encostei? Considere isso um investimento na sua lataria, estagiário.',
    ['Desculpa, {player}.', 'O volante do Soarer é sensível. Igual eu sob pressão.'],
    'Toque de executivo. Firme, rápido e com nota fiscal.',
    ['Calma!', 'Meu advogado disse que não foi culpa minha. Ele nem viu, mas disse.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, estagiário?', 'Isso é concorrência desleal!'],
    'Faltam {left} e você grudado no meu Soarer. Cuidado com a pintura, ele é novo!',
    [['Afasta!', 'Dá espaço!'], 'Essa porta custa mais que o seu carro inteiro, {player}!'],
    'Porta com porta. Tô suando no terno risca-de-giz. Isso não é bom sinal.',
    ['Calma, Reiji.', 'Inspira. Pensa no lucro. Expira.'],
    'Você tá perto demais. Vou mandar uma notificação extrajudicial pra sua porta.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Já tô redigindo o comunicado à imprensa da vitória.'],
    'Reta final, estagiário. {gap} de vantagem e as ações em alta.',
    ['{gap} na frente.', 'Isso vai no balanço do trimestre como lucro recorde.'],
    'Último trecho. A diretoria já tá aplaudindo de pé na sede da empresa.',
    [['Quase lá!', 'Fechando o negócio!'], 'Assinatura na linha de chegada, {player}.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, estagiário.', 'Soarer em duas rodas! Valoriza ou desvaloriza? Sei lá, compro outro.'],
    ['{gap} de folga.', 'Dá pra subir em duas rodas e ainda responder um e-mail.'],
    [['Segura, doutor!', 'Segura o terno!'], 'O Soarer vai ficar em duas rodas!'],
    'Faltam {left}. Número exclusivo pros acionistas: Soarer sobre duas rodas!',
    ['Inclinado, mas com classe.', 'Duas rodas é luxo. Quatro é pra estagiário.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta, estagiário!', 'Seiscentos cavalos. Comprei todos eles hoje cedo.'],
    'Peguei seu vácuo e passei. Usar recurso alheio é estratégia de mercado.',
    [['Freei depois de você, {player}!', 'Freada de executivo, {player}!'], 'Meu advogado disse que eu podia.'],
    ['Passei na velocidade.', 'Velocidade é dinheiro, estagiário. E dinheiro eu tenho.'],
    'Pé embaixo e conta bancária cheia. Essa é a combinação que te passou.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'Meu instrutor particular cobrou caro por essa aula.'],
    'Soarer derrapando e eu de terno. Isso é elegância corporativa.',
    [['Respira minha fumaça, estagiário!', 'Fumaça de Soarer, estagiário!'], 'É o único bônus que você vai ganhar hoje.'],
    ['Contraesterço!', 'Aprendi ontem num curso particular. Investimento rendendo.'],
    'Drift de executivo: caro, rápido e com seguro.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Meu terno nem amassou, estagiário.'],
    'Soarer empinado te passando. Isso não tem preço. Mas eu pagaria.',
    [['Segura a pasta, doutor!', 'Segura os contratos, doutor!'], 'Te passei sobre duas rodas, {player}!'],
    ['Inclinado e no lucro.', 'Assim que se ultrapassa, estagiário.'],
    'Te passei de pé na lateral. Vou cobrar ingresso dessa.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?!', 'Mas eu tenho mais cavalos! Paguei por eles!'],
    'Usou meu vácuo, {player}? Isso é uso indevido de propriedade privada!',
    [['Que freada!', 'Que freada tardia!'], 'Isso é negligência, estagiário. Vou processar.'],
    ['Passou na velocidade.', 'Meu motor é zero quilômetro. Como isso é possível?'],
    'Pé embaixo e me deixou pra trás. Doutor, faz alguma coisa!',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado no meu Soarer?!', 'Cuidado com a pintura, estagiário!'],
    'Derrapando na minha frente? Isso é exibicionismo sem patrocínio.',
    [['Que drift!', 'Que derrapada!'], 'Quanto você cobra pra me ensinar? Pago em ações.'],
    ['Passou deslizando, {player}.', 'Vou comprar um curso disso amanhã cedo.'],
    'Me deixou na fumaça. O terno vai pra lavanderia com cheiro de pneu.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Isso nem tá no manual do Soarer!'],
    'Carro inclinado me passando. Quanto custa um truque desses? Eu compro.',
    [['O quê?!', 'Como?!'], 'Duas rodas no ar e me passou. Doutor, isso é permitido?!'],
    ['Você passou empinado, estagiário.', 'Isso foi um insulto ao meu patrimônio.'],
    'Me passou sobre duas rodas. Os acionistas viram. Tô arruinado.',
  ],
};
