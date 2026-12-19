/**
 * BLACK LEDGER (Mirei Todoroki, oxblood Enzo Superfast, lives in the slipstream, never shows off): the Kurogane family's
 * bookkeeper and counsellor. Ice-cold, exact and impeccably polite, she never raises her voice and threatens with
 * courtesy: every pass, gap and bump goes into her ledger as debt, interest, balance or deadline, reported to "o
 * senhor Kurogane". She trims the young heir Shin's allowance, writes down what Lola collects and corrects Tetsuo.
 * Every line of BLACK LEDGER (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Tudo tem preço. O seu eu já anotei.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite. Mirei Todoroki, contabilidade da família Kurogane. Esta corrida já tem uma página no meu livro.',
    ['Boa noite, {player}.', 'Seu nome já está anotado. A lápis, por ora. Depois da chegada eu passo a tinta.'],
    'O senhor Kurogane pediu um relatório sobre você. Serei breve: alguns quilômetros de estrada e uma conclusão.',
    ['Tudo tem preço.', 'Esta corrida também. Eu cobro no fim, com juros e sem pressa.'],
    [['Não costumo levantar a voz.', 'Nunca levanto a voz.'], 'Não preciso. Quem me deve sempre acaba me ouvindo.'],
    'A Enzo foi paga à vista, sangue de boi, sem parcela. Saldos limpos, {player}. É assim que eu corro.',
    ['O jovem senhor Shin queria esta corrida.', 'Eu disse que não estava no orçamento dele. Então vim eu.'],
    'Vou ficar no seu vácuo até a hora certa. Prazo é tudo. Não se preocupe: eu aviso quando vencer.',
    ['Antes da largada, uma formalidade.', 'Assine aqui, {player}: perdas por sua conta, vitória pela minha.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Prejuízo registrado. Guard-rail, para-choque e orgulho. Nessa ordem.',
    'Anotei o horário da batida. O senhor Kurogane gosta de detalhes.',
    'Que pena. Isso entra na coluna das perdas. A sua coluna, claro.',
    'Batidas não são acidentes. São dívidas que chegaram antes do prazo.',
    'Calma. Respire. Depois some o conserto. Eu já somei: o saldo é alto.',
    'Sinto muito. Não, não sinto. Mas é educado dizer.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Saldo final a meu favor. Obrigada pela corrida. O recibo segue por mensagem, e os juros começam a correr amanhã.',
    'Conta encerrada. Seu nome continua no livro, agora na página dos que perderam. É uma página bem frequentada.',
    'Vitória lançada. O senhor Kurogane recebe o relatório ainda hoje. Resumo: você deve. Boa noite.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi. Anotei isso também: sou honesta com os números. Sua vitória tem prazo de validade. Aproveite.',
    'Dívida minha, e eu pago o que devo. A revanche será cobrada no dia certo, com juros. Boa noite.',
    'Resultado fora da previsão. Vou explicar ao senhor Kurogane sem desculpas. Crédito assim não se renova.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada lançada no livro. Primeira linha: eu na frente.',
    ['Saída limpa.', 'Sem atraso, sem juros. Bem diferente de você, {player}.'],
    [['Pontualidade é cortesia.', 'Chegar na hora é educação.'], 'Por isso saí antes de você.'],
    'Primeiro lançamento da noite: a sua desvantagem. Já está anotada.',
    ['A Enzo não gosta de esperar.', 'Eu também não. Por isso nunca deixo prazo vencer.'],
    'Ficou no sinal? Sem problemas. Eu cobro a espera depois.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Saldo atual: {gap} a meu favor.', 'Crescendo em ritmo de juros compostos.'],
    'Faltam {left}. O balanço desta corrida já fecha no azul. Para mim.',
    [['{gap} de diferença.', 'Diferença de {gap}.'], 'Anotado com caneta, {player}. Não apaga.'],
    'Seu farol sumiu do retrovisor. Registrei como ativo perdido.',
    ['O senhor Kurogane pediu atualização.', 'Mandei uma palavra: confortável.'],
    'Já são {gap}. Isso não é desvantagem, é inadimplência sua.',
    ['Restam {left}.', 'Tempo para revisar duas contas da Lola. Estou revisando.'],
    'Distância de {gap}. Os juros de mora você paga em segundos.',
    ['Liderança estável.', 'Gosto de números estáveis. Raramente encontro isso em gente.'],
    'Faltam {left} e o seu saldo está negativo. Cobrança agendada para a chegada.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Atrás por {gap}. É só um empréstimo do seu vácuo. Eu devolvo com juros.',
    ['Você está na frente.', 'Anotei. Liderança não é saldo. Saldo se confere na chegada.'],
    [['{gap} contra mim.', '{gap} contra mim, por ora.'], 'Débito temporário. Eu sempre quito.'],
    'Faltam {left}. Prazo mais que suficiente para recuperar o que é meu.',
    ['Não confunda crédito com vitória, {player}.', 'Crédito sempre volta para quem emprestou.'],
    'Estou exatamente onde quero: no seu vácuo, a custo zero.',
    ['Paciência é um investimento.', 'Os juros dela pagam no último quilômetro.'],
    'O jovem senhor Shin riria de mim agora. Depois eu cortaria a mesada dele.',
    ['Ainda faltam {left}.', 'Nenhuma dívida minha passou do vencimento. Esta não será a primeira.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Uma curiosidade, {player}:', 'escrevo o livro-caixa a mão. Caneta-tinteiro. Computador esquece.'],
    'O senhor Kurogane nunca pergunta quanto alguém deve. Pergunta só se já anotei.',
    ['A Lola cobra.', 'Eu anoto.', 'Ninguém na cidade sabe dizer qual das duas é pior.'],
    'O Tetsuo me chama de dona Mirei. Gentil. Ainda assim, desconto as multas dele.',
    ['O jovem senhor Shin comprou outro casaco de pele.', 'Lancei como despesa pessoal. Ele ficou furioso.'],
    'Faltam {left}. Tempo para conferir três contratos. Já conferi dois.',
    [['Minha gravata é vermelha por um motivo.', 'Terno preto, gravata vermelha.'], 'Como no livro-caixa: preto é saldo, vermelho é quem me deve.'],
    'Não tenho passatempos. Tenho planilhas que ninguém mais entende.',
    ['Você sabe como funcionam juros compostos?', 'É o que acontece com quem me deve e demora a pagar.'],
    'Já recusei três propostas de bancos. Bancos são amadores.',
    ['O senhor Kurogane me contratou há doze anos.', 'Desde então, nenhum centavo da família se perdeu.', 'Nenhum.'],
    'Prendo o coque com um lápis. Assim nunca fico sem ter onde anotar.',
    ['Faltam {left}.', 'Silêncio, por favor. Estou fazendo contas de cabeça.'],
    'Uns colecionam carros. Eu coleciono promissórias. Ocupam menos espaço.',
    ['Pergunta de rotina, {player}:', 'você paga suas contas em dia? Vou conferir de qualquer forma.'],
    'Educação não custa nada. Por isso é a única coisa que eu dou de graça.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com licença.', 'Ultrapassagem lançada a crédito. Seu débito aumentou.'],
    'Passei. Anote também, {player}: vai precisar lembrar disso.',
    [['Obrigada pelo espaço.', 'Agradeço a passagem.'], 'Não estava no seu orçamento, mas estava no meu.'],
    'Posição transferida para a minha conta. Sem taxas.',
    ['Agora você me vê por trás.', 'É a vista de quem está devendo.'],
    'Ultrapassagem educada. Não buzinei. Cobro em silêncio.',
    ['Troca de titularidade.', 'A primeira posição agora está no meu nome.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Que ousadia.', 'Anotado, {player}. Com a data e a hora.'],
    'Você passou. Abri uma conta no seu nome. A taxa é salgada.',
    [['Interessante.', 'Curioso.'], 'Crédito concedido. Eu decido quando cobrar.'],
    'Não fique feliz. Toda liderança emprestada vence um dia.',
    ['Liderança sua, por ora.', 'Juros correndo desde agora.'],
    'O senhor Kurogane não vai gostar disso. Eu também não. Mas eu anoto.',
    ['Você me passou, {player}.', 'Fico atrás de você. Exatamente onde quem cobra costuma ficar.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Contato com o guard-rail.', 'Prejuízo meu. Raro. Já lancei no livro.'],
    'Um civil fechou minha faixa. Placa anotada. A Lola fará uma visita.',
    [['Pequeno desvio contábil.', 'Pequeno lançamento negativo.'], 'Nada que a próxima reta não cubra.'],
    'Arranhão na Enzo. Vou descontar de quem estiver mais perto. Você está perto.',
    ['Não viu nada, {player}.', 'Nos meus livros, isso nunca aconteceu.'],
    'Conserto lançado na conta da família. O senhor Kurogane nem vai notar.',
    'Erro meu. Anotei com a mesma letra que uso para os erros dos outros.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Você encostou na Enzo.', 'Pintura sangue de boi, {player}. O orçamento do reparo é seu.'],
    'Contato registrado. Este valor eu não parcelo.',
    [['Que descortesia.', 'Que falta de modos.'], 'Vou acrescentar uma taxa de grosseria.'],
    'Isso foi de propósito. Seu saldo comigo acabou de piorar.',
    ['Calma.', 'Eu não grito. Eu só somo.'],
    ['Encostar em mim custa caro.', 'Pergunte ao jovem senhor Shin. Ele ainda está pagando.'],
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Desculpe o toque.', 'Considere um aviso de cobrança, {player}.'],
    'Encostei de leve. Lembrete amigável de que o prazo está correndo.',
    [['Perdão.', 'Com licença.'], 'Sua faixa estava em atraso. Eu a retomei.'],
    'Foi um toque educado. Os que não são educados ficam com a Lola.',
    ['Um esbarrão contábil.', 'Ajustei a sua posição ao valor real.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Porta com porta, {player}.', 'Daqui consigo ler o seu nervosismo. Já anotei.'],
    'Faltam {left}. Você está perto demais para alguém que me deve tanto.',
    [['Lado a lado.', 'Tão perto.'], 'Mantenha distância. Proximidade aumenta os juros.'],
    'Respire, {player}. Eu não tenho pressa. A pressa costuma sair cara.',
    ['Vejo suas mãos no volante.', 'Tremem como as de quem assina sem ler.'],
    'Encostados assim, parece que estamos negociando. Minha oferta: recue.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Preparando o recibo.'],
    'Reta final, {player}. Hora de fechar o balanço.',
    [['Margem final: {gap}.', 'Saldo final: {gap}.'], 'Conta conferida duas vezes.'],
    'Últimos {left}. O prazo vence na linha. O seu, não o meu.',
    ['{gap} de vantagem.', 'O senhor Kurogane vai receber boas notícias. Você, uma cobrança.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    'Exibição não está no orçamento. Sigo em linha reta, {player}.',
    ['Folga de {gap}.', 'Uma exibição seria desperdício. Eu não desperdiço.'],
    [['Duas rodas?', 'Empinar o carro?'], 'Isso é coisa do jovem senhor Shin. E ele ainda me manda a conta.'],
    ['Restam {left}.', 'Duas rodas por um instante. Lançado como despesa de representação.'],
    'Não me exibo. Quem me deve já sabe do que eu sou capaz.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Seu vácuo me rendeu um belo empréstimo.', 'Devolvi em forma de ultrapassagem. Sem juros.'],
    'Saí do seu vácuo na hora exata. Prazo é tudo, {player}.',
    [['Freada tardia, conta em dia.', 'Freei depois de você. Calculado.'], 'Anotado no livro.'],
    'Oito cilindros e uma reta comprida. Saldo positivo para mim.',
    ['Velocidade de cobrança:', 'imediata. Te passei na reta.'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado.', 'Raro para mim. Despesa extraordinária, anotada.'],
    'Um drift elegante, sem excesso. Como uma boa auditoria.',
    [['A fumaça foi cortesia.', 'Deixei fumaça de presente.'], 'Pneus lançados como investimento.'],
    'Passei deslizando rente à sua porta. Educadamente, {player}.',
    ['Contraesterço medido.', 'Eu não desperdiço ângulo nem dinheiro.'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas.', 'Não conte ao senhor Kurogane. Ele acharia exibição.'],
    'Carro inclinado, postura impecável. Ultrapassagem lançada.',
    [['Sobre duas rodas, {player}.', 'Em duas rodas, {player}.'], 'Uma única vez. Não vai constar no relatório.'],
    'Empinada por necessidade, não por vaidade. Anote a diferença.',
    ['A brecha era estreita.', 'Passei de pé. A Lola faria com mais barulho.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Você me passou na reta.', 'Potência anotada. Ousadia também.'],
    'Usou o meu vácuo. Isso não é de graça, {player}.',
    [['Que freada tardia.', 'Freada corajosa.'], 'Coragem costuma sair cara.'],
    'Pé embaixo e passou. Abri uma conta só para essa reta.',
    ['Mais velocidade que eu.', 'Por enquanto. Cavalos também se cobram.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Você me passou de lado.', 'Vistoso. Também caro. Pneus não se pagam sozinhos.'],
    'Drift na minha frente. Anotei a ousadia e o ângulo.',
    [['Fumaça no meu para-brisa.', 'Muita fumaça, {player}.'], 'Vou cobrar a limpeza.'],
    'Passou deslizando. Bonito. Bonito não paga dívida.',
    ['Contraesterço tardio.', 'E ainda assim passou. Lançado como exceção.'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Você passou em duas rodas?', 'Exibição tem custo. Já calculei o seu.'],
    'Carro inclinado me ultrapassando. Anotado como imprudência.',
    [['Sobre duas rodas.', 'Empinado assim?'], 'O jovem senhor Shin adoraria. Eu só anoto.'],
    'Passou empinado. O seguro não cobre vaidade, {player}.',
    ['De pé, na minha frente.', 'Equilíbrio é bom. Saldo é melhor.'],
  ],
};
