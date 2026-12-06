/**
 * RACER V: Victor Reyes, the former pro who had it all (team, sponsors, podiums, fans) and lost it: team, money,
 * name. Now he climbs back from zero in street duels, in the SF90 he bought back, gritty, proud, a bit bitter and
 * hungry: every win is "mais um degrau", every loss hurts like the old days. He respects a rival who fights and
 * despises one who takes it easy. Every line of RACER V (R261): see src/battle/lines.ts and
 * src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Perdi equipe, grana e nome. Tô voltando, um degrau por vez.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Já tive box com quarenta mecânicos. Hoje tenho uma chave de roda e você pela frente. Serve.',
    'Meus patrocinadores pararam de ligar. Ainda bem que você aceitou o desafio, {player}.',
    'Pódio, champanhe, capa de revista. Perdi tudo. Hoje eu começo do zero, e o zero é você.',
    'Vendi os troféus pra pagar a equipe. A SF90 eu comprei de volta. Ela e eu temos contas a acertar.',
    'Não me chama de ex-piloto. Eu só tô entre equipes. Faz tempo, mas tô.',
    ['Me tiraram do grid sem aviso, {player}.', 'Agora eu largo onde der. Hoje, aqui.', 'Não pega leve. Eu odeio quem pega leve.'],
    ['Cada corrida é um degrau.', 'Você é o degrau de hoje. Nada pessoal.'],
    [['Meu antigo chefe de equipe jura que eu acabei.', 'O paddock inteiro jura que eu acabei.'], 'Hoje eu começo a provar o contrário. Com você.'],
    ['Racer V. O V é de volta.', 'Liga o motor e corre de verdade, que eu não vim aqui passear.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Erro de quem pega leve. Eu já paguei caro por um desses. Agora é a sua vez.',
    'Já perdi um campeonato num erro assim. Aprende de graça, que eu aprendi pagando.',
    'No paddock, isso te custava o contrato. Aqui custa só a corrida. Sorte sua.',
    'Levanta. Eu levantei de coisa muito pior, e ninguém me esperou.',
    'Uma batida assim acabou com a minha carreira. Cuida bem da sua.',
    'Bandeira amarela pra você. Pra mim, mais um degrau livre.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Mais um degrau. Ainda falta muito pro topo, mas hoje eu subi. Obrigado pela briga: você me fez correr de verdade.',
    'Vitória de rua não paga dívida, mas lembra quem eu sou. Volta mais forte: degrau bom é degrau difícil.',
    'Venci. Nenhum patrocinador viu, nenhuma câmera gravou. Não importa. Eu sei. E agora você também sabe.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Dói igual aos velhos tempos. Perdi pra alguém melhor hoje. Respeito. Amanhã eu volto pro primeiro degrau e subo.',
    'Já perdi equipe, grana e nome. Uma corrida não me derruba. Mas essa doeu. Boa pilotagem, de verdade.',
    'Você correu como gente de pódio. Eu perdi como gente que ainda não voltou. Ainda. Revanche quando quiser.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada de grid. Isso ninguém me tirou.',
    ['Reflexo de pole position.', 'Perdi a equipe, não perdi a mão.'],
    [['Tiraram meu carro, meu box, meu nome.', 'Me tiraram o box, o contrato e o nome.'], 'A largada eles não conseguiram tirar.'],
    'Saí como saía na fila da frente. Primeiro degrau do dia: feito.',
    ['Luz verde.', 'Igual aos velhos tempos. Só que sem ninguém no rádio.'],
    'Mil cavalos e uma conta pra acertar com o passado. Larguei, {player}.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'É assim que eu andava quando tinha equipe atrás de mim.'],
    'Abri {gap} sozinho. Sem engenheiro, sem telemetria. Só fome.',
    ['Ninguém no rádio me passando tempo de volta.', 'Não preciso. Sinto pelo retrovisor vazio.'],
    'Faltam {left}. Cada metro me leva um degrau mais perto de onde eu estava.',
    [['Tô pegando ritmo de campeonato.', 'O ritmo antigo tá voltando.'], 'Pena que o paddock não tá vendo.'],
    'Não some do retrovisor, {player}. Eu preciso de alguém pra vencer.',
    ['{gap}.', 'Meus ex-patrocinadores deviam ver isso. Iam ligar correndo.'],
    'Corre, {player}! Não aceito vitória dada. Quero vitória brigada.',
    ['Já liderei corrida de duas horas com o pneu no fim.', 'Isso aqui é aquecimento pra quem tá voltando.'],
    [['Diferença de {gap} e subindo.', 'Já são {gap} e contando.'], 'Degrau por degrau, metro por metro.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Já larguei em último e terminei no pódio. Isso aqui não me assusta.',
    ['{gap} atrás.', 'Já tirei diferença maior com o câmbio quebrado.'],
    'Faltam {left}. Eu já voltei de mais longe. Pergunta pra minha conta bancária.',
    ['Tá bom, {player}. Você tá andando de verdade.', 'Gosto disso. Vitória fácil não vale degrau.'],
    'Sem equipe pra culpar. Se eu tô atrás, é comigo. E comigo eu resolvo.',
    [['Me largaram uma vez.', 'Já me deixaram pra trás uma vez.'], 'Não vai acontecer de novo. Nem na pista, nem aqui.'],
    'Respira, Victor. Igual nos tempos de grid. Um carro de cada vez.',
    ['Ainda faltam {left}.', 'No paddock ninguém acreditava em mim também. Erraram.'],
    'Tô atrás, não tô fora. Tem diferença, e eu vivo nela há dois anos.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Meu telefone já tocou o dia inteiro.', 'Hoje só toca cobrança. Por isso eu mando mensagem.'],
    'Tive fã-clube. Hoje tenho um frentista que me reconhece. Já é um começo.',
    ['Sabe o que dói, {player}?', 'Ver meu antigo carro na TV com outro piloto dentro.'],
    'Vendi os troféus um por um. Guardei só a primeira medalha de kart.',
    [['A equipe me dispensou por telefone.', 'Me demitiram por mensagem de texto.'], 'Nem olharam na minha cara. Agora vão ter que olhar.'],
    'Faltam {left}. Contei os dias assim no hospital, depois da batida.',
    ['A SF90 é a única coisa que sobrou.', 'Vendi o apartamento pra comprar ela de volta. Valeu cada centavo.'],
    'Treino às cinco da manhã, sem preparador e sem equipe. Só eu e o asfalto.',
    ['Meu ex-engenheiro me ligou ontem.', 'Engano. Ele queria falar com o piloto novo.'],
    'Os jornais dizem que eu acabei. Eu guardo os recortes. Combustível.',
    ['Dica de quem já subiu e caiu, {player}:', 'nunca acredite que o topo é seu. Ele é emprestado.'],
    'Pega leve comigo e eu nunca mais respondo uma mensagem sua. Corre sério.',
    [['Já tive três assessores.', 'Já tive assessor, motorista e cozinheiro.'], 'Hoje eu mesmo respondo, eu mesmo dirijo, eu mesmo lavo a louça.'],
    'O troféu mais bonito que eu tive tá numa loja de penhores. Vou buscar.',
    ['Faltam {left}.', 'Cada quilômetro de rua me lembra por que eu comecei.'],
    'Respeito quem corre pra ganhar. Desprezo quem corre pra não perder.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Passei.', 'Mais um degrau, {player}.'],
    'Ultrapassagem de quem já brigou com campeões. Ainda sei fazer.',
    [['Licença.', 'Com licença.'], 'Tenho um topo pra reconquistar.'],
    'Te passei sem pressa e sem dó. Igual me passaram quando eu caí.',
    ['Desculpa, {player}.', 'Não posso deixar ninguém na minha frente agora. Nem você.'],
    'Isso era rotina na minha época de pódio. Tá voltando a ser.',
    [['Por dentro, no limite.', 'Por fora, no limite.'], 'Igual nos tempos de equipe grande.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Boa, {player}.', 'Me passou limpo. Agora segura, que eu vou cobrar.'],
    'Já me ultrapassaram campeões. Você entrou numa lista boa. Não se acostuma.',
    [['Isso doeu.', 'Essa doeu.'], 'Igual ver o contrato rasgado. Mas eu levantei daquilo também.'],
    'Me passou? Ótimo. Eu corro melhor com raiva.',
    ['Respeito.', 'Mas eu não voltei de tão baixo pra ficar atrás de ninguém.'],
    'É assim que se faz. Odiaria perder pra quem pega leve. Agora me deixa devolver.',
    [['Dormi na curva.', 'Abri a porta na curva.'], 'Erro de quem ficou dois anos fora. Não repito.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Guard-rail.', 'Igual o dia em que perdi tudo. Só que dessa vez eu saio andando.'],
    'Erro meu. Sem equipe pra culpar, sem desculpa pra dar. Bora.',
    [['Carro parado no meio da linha!', 'Trânsito bem na minha trajetória!'], 'Na pista não tinha isso. Aqui eu me viro.'],
    'Arranhei a SF90. A única coisa que sobrou. Isso me tira do sério.',
    ['Não filma isso, {player}.', 'Já vi minha batida na TV vezes demais.'],
    'Caí de novo. Já caí mais feio. Sempre levanto. Me espera.',
    [['Ferrugem de quem ficou fora.', 'Isso foi falta de ritmo.'], 'Dois anos sem grid cobram o preço.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei!', 'Essa SF90 é tudo que eu tenho, {player}!'],
    'Já me tiraram o contrato. O para-choque você não vai tirar.',
    [['Toque sujo.', 'Isso foi sujo.'], 'No paddock, isso era punição. Aqui vira motivo.'],
    'Encosta de novo e eu esqueço que te respeitava.',
    ['Sabe quanto custa uma carenagem dessa?', 'Eu sei. Paguei com o que restou da carreira.'],
    'Briga dura eu respeito. Batida eu cobro.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Foi mal, {player}.', 'Fome demais, freio de menos.'],
    'Toque de corrida. No grid isso era terça-feira.',
    [['Encostei.', 'Te toquei.'], 'Não vou pedir desculpa por querer muito.'],
    'Desculpa. Quem perdeu tudo às vezes esquece de frear a vontade.',
    ['Disputa de posição.', 'Os comissários antigos iam deixar passar. Eu acho.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Roda com roda, {player}.', 'Isso eu não sentia desde o meu último campeonato.'],
    'Faltam {left}. Ninguém tira o pé. É disso que eu senti falta.',
    [['Colado em mim.', 'Grudado na minha porta.'], 'Ótimo. Vencer de longe não me ensina nada.'],
    'Pressão eu conheço. Já larguei com o mundo inteiro olhando.',
    ['Tá sentindo?', 'Isso é corrida de verdade. Não larga agora.'],
    'Lado a lado com alguém que não pega leve. Respeito. Mas não cedo.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Mais um degrau logo ali. Consigo ver.'],
    [['{gap} na frente.', 'Vantagem de {gap}.'], 'Não comemoro antes da linha. Aprendi isso perdendo.'],
    'Reta final. Já subi em pódio maior, mas nenhum valeu tanto.',
    ['Últimos metros, {player}.', 'Isso aqui é pra todo mundo que disse que eu acabei.'],
    'Linha de chegada à vista. O topo ainda tá longe, mas tá mais perto.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} de folga.', 'Uma de lado, pra lembrar da época em que eu tinha câmera.'],
    [['Duas rodas pro alto.', 'Subindo em duas rodas.'], 'Patrocinador pagava fortuna por isso. Hoje é de graça.'],
    'De lado, depois em duas rodas. O paddock nunca me deixou fazer isso.',
    ['Faltam {left}.', 'Dá tempo de um número de exibição, igual aos velhos tempos.'],
    'Hoje ninguém me proíbe de nada, {player}. Olha a SF90 dançando.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Freada no limite, saída de pé embaixo.', 'Escola de grid. Isso não se esquece.'],
    'Saí do seu vácuo igual saía nos tempos de equipe. Mais um degrau.',
    [['Mil cavalos.', 'Mil cavalos híbridos.'], 'E a fome de quem perdeu tudo. Te passei na reta.'],
    ['Te passei na velocidade, {player}.', 'Ninguém me deu esse motor de presente. Comprei de volta.'],
    'Freei depois de você. Quem já perdeu tudo não tem medo de frear tarde.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado.', 'A equipe me proibia disso. Não tenho mais equipe.'],
    'Drift de exibição em cima de você. Meus ex-patrocinadores pagariam caro.',
    [['Te deixei na fumaça, {player}.', 'Fumaça pra você, {player}.'], 'Cheiro de pneu queimado é cheiro de recomeço.'],
    ['Contraesterço de quem treinou anos em pista molhada.', 'Te passei sem tirar o pé.'],
    'Derrapei por fora e passei. Isso eu fazia na frente de cem mil pessoas.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas.', 'Na pista isso dava desclassificação. Aqui dá degrau.'],
    'SF90 inclinada, te passando. Coisa que eu nunca pude fazer com equipe.',
    [['Equilíbrio de quem já perdeu o chão.', 'Quem já perdeu o chão aprende a se equilibrar.'], 'Te passei sobre duas rodas.'],
    ['Empinado e passando, {player}.', 'Quero ver o paddock rir agora.'],
    'Duas rodas no chão e todo o resto em jogo. Assim eu vivo agora.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta, {player}.', 'Motor bom e coragem. Respeito, mas eu cobro na curva.'],
    'Pegou meu vácuo. Truque que eu ensinava pros pilotos novos da equipe.',
    [['Que freada.', 'Freada tardia, hein?'], 'Igual a minha nos tempos de pódio. Gostei. Odiei.'],
    ['Mais velocidade que eu nessa reta.', 'Ninguém fazia isso comigo quando eu tinha equipe.'],
    'Pé embaixo e me deixou parado. Isso não acontece de novo, {player}.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Você passou de lado por mim?', 'Bonito. Agora eu tô com raiva e inspirado.'],
    'Drift limpo na minha frente. Nem meu ex-companheiro de equipe fazia assim.',
    [['Fumaça no meu para-brisa.', 'Fumaça na minha cara.'], 'Já engoli coisa pior no paddock, {player}.'],
    ['Passou derrapando.', 'Respeito quem arrisca. Desprezo quem pega leve. Você arriscou.'],
    'Contraesterço perfeito. Dói perder posição assim. Mas é bonito de ver.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Duas rodas?!', 'Nem nos meus dias de pódio alguém me passou assim.'],
    'Passou inclinado por mim. Isso vai pro meu caderno de revanche, {player}.',
    [['O paddock ia surtar.', 'Meu ex-chefe de equipe ia surtar.'], 'Me passaram sobre duas rodas e eu deixei.'],
    ['Empinado, na minha frente.', 'Corajoso. Gosto de rival assim. Agora eu devolvo.'],
    'Em duas rodas e ainda me passou. Isso arde igual derrota de campeonato.',
  ],
};
