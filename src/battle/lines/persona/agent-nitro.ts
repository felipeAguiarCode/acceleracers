/**
 * AGENT NITRO (Naomi Kirishima, black RX-7 VeilSide Fortune, drifts to show off): a tsundere. Proud, prickly, denies caring
 * ("n-não é que eu...", "hmpf", "idiota!"), stammers when the player does well or gets close, lets a softer side
 * slip and covers it up at once. Still an elite S-level agent and a great driver. Every line of AGENT NITRO (R261):
 * see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'N-não é que eu quisesse correr com você! Só estava livre. Hmpf.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'N-não é que eu estivesse te esperando! Só passei por aqui. Por acaso. Hmpf.',
    ['Hmpf. Você de novo, {player}?', 'N-não fiquei contente! Só tô aquecendo o motor.'],
    ['Lavei o RX-7 hoje.', 'N-não foi por sua causa! Ele estava sujo, só isso.'],
    'Não se acha. Aceitei a corrida porque não tinha ninguém melhor. Só por isso.',
    ['Escuta aqui, {player}.', 'Se eu perder, foi porque deixei. Se eu ganhar, é óbvio.', 'Entendeu? Idiota.'],
    'Agente de elite, nível S. Devia se sentir honrado. N-não que eu ligue pro que você sente!',
    ['Treinei a semana inteira pra hoje.', 'N-não pra te enfrentar! Treino é treino!'],
    'Vou de lado em cada curva. Acompanha, se tiver coragem. Não que eu vá te esperar.',
    [['Hmpf.', 'Tsc.'], 'Pelo menos você apareceu. ...E-eu não disse nada!'],
    'Já que insiste tanto, eu corro. M-mas não pense que isso é um encontro!',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Hmpf! Bem feito. ...V-você tá bem? Não que eu me importe!',
    'Quem bate assim, idiota? ...Levanta logo, não tem graça sem você.',
    'Tsc. Eu avisei. Não avisei? Bom, devia ter avisado. Idiota.',
    'Viu? É isso que dá tentar me impressionar. N-não que tenha funcionado!',
    'Ah, que ótimo. Agora vou ter que te esperar. Não que eu vá esperar!',
    'Não vou rir. ...Tá, ri um pouquinho. Só um pouco! Levanta!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Ganhei, óbvio. N-não fica triste! Quer dizer, fica, sei lá. ...Amanhã de novo? Só se você insistir.',
    'Hmpf. Vitória fácil. Você até que... não, nada. Treina mais, idiota. Eu espero. Q-quer dizer, talvez.',
    'Era óbvio que eu ia ganhar. Mas você não foi tão mal. ...Esquece que eu disse isso!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'N-não conta isso pra ninguém! Eu tava de pneu frio. ...Tá, você foi bem. Satisfeito? Idiota.',
    'Hmpf! Deixei você ganhar. Óbvio. ...Revanche amanhã. Não é convite, é ordem!',
    'Você... me venceu de verdade. N-não é que eu esteja impressionada! Só... de novo. Agora.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada perfeita. Não precisa aplaudir. ...Pode aplaudir, se quiser.',
    ['Viu essa largada?', 'N-não fiz pra você ver! Saiu assim.'],
    'Hmpf. Ficou parado no sinal, {player}? Que lerdo.',
    [['Rotativo cantando.', 'Motor rotativo gritando.'], 'Lindo, né? N-não que eu queira sua opinião.'],
    'Saí na frente. Óbvio. Tenta me alcançar... se conseguir. Não que eu queira.',
    ['Largada limpa.', 'Pode ficar olhando minhas lanternas. Já tá acostumado, né?'],
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Cadê você, {player}?', 'N-não tô procurando! Só olhei o retrovisor.'],
    'Já são {gap} de vantagem. Fácil demais. ...Anda logo, assim não tem graça.',
    [['Hmpf. {gap}.', 'Tsc. {gap} de folga.'], 'Você tá me deixando sozinha aqui. Não que eu ligue!'],
    'Faltam {left} e você nem aparece no retrovisor. Que tédio. N-não é saudade!',
    ['Vou tirar um pouquinho o pé.', 'N-não por você! O pneu precisa esfriar.'],
    'Tão na frente que dava pra parar num café. N-não pra te esperar, claro!',
    ['Diferença: {gap}.', 'Isso é tudo que você tem? Eu esperava... n-nada! Não esperava nada!'],
    'Seu farol virou um pontinho. Fofo. Q-quer dizer, patético!',
    ['Restam {left}.', 'Tenta pelo menos me deixar nervosa. Um pouquinho. Por favor.', '...Esquece o "por favor".'],
    'Hmpf. Eu sabia que era melhor que você. Só queria que fosse mais difícil.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'N-não comemora! Tô te deixando na frente de propósito.',
    ['Hmpf.', 'Você tá só {gap} na frente. Não se acha.'],
    'Quem te ensinou a andar assim, idiota? ...Não responde.',
    ['Restam {left}.', 'Tempo de sobra. N-não tô preocupada!'],
    [['Tsc.', 'Grr.'], 'Para de ser bom nisso, {player}. É irritante.'],
    'Tô atrás porque quero estudar seu traçado. Pra estudar! Não é admiração!',
    ['Até que você é rápido...', 'N-não foi elogio! Foi uma observação técnica!'],
    'Não olha pra trás, bobo. Eu chego. Eu sempre chego.',
    ['Só {gap} entre a gente.', 'Me espera na curva. N-não, não espera! Eu te pego sozinha!'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Ei, {player}.', 'Nada. Só... nada. Dirige.'],
    'Comprei dois cafés hoje. Errei o pedido. N-não era pra você!',
    ['Meu RX-7 tá com a pintura nova.', 'Você reparou? Não que eu queira que você repare.'],
    'A central perguntou por que eu sorrio no rádio. Eu não sorrio. Idiota.',
    ['Faltam {left}.', 'Aproveita enquanto eu deixo você me acompanhar.'],
    'Não é que eu goste de falar com você. O trânsito tá chato, só isso.',
    ['Pergunta séria:', 'você treina com mais alguém?', 'N-não é ciúme! É curiosidade técnica!'],
    'Hmpf. Meu chefe acha que eu falo demais de você. Ele tá errado. Totalmente.',
    [['Missão encerrada às seis.', 'Saí da missão às seis.'], 'Vim direto pra cá. Não por sua causa! Era caminho.'],
    'O rotativo gira a nove mil. Meu coração... e-esquece. O motor que gira.',
    ['Você comeu antes de correr?', 'N-não tô cuidando de você! Fome atrapalha o reflexo.'],
    'Faltam {left}. Não termina rápido demais, tá? Q-quer dizer, termina! Logo!',
    ['Sabe o que é irritante?', 'Você.', 'E eu ainda vim. Mais irritante ainda.'],
    'Guardei a foto da nossa primeira corrida. Pra análise! Arquivo de missão!',
    ['Treinei drift até as três da manhã.', 'Não pra te vencer. Pra... treinar. Óbvio.'],
    'Para de ler minhas mensagens com essa cara, {player}. Eu sei que você tá rindo.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    'Passei. Óbvio. Não fica com essa cara, idiota.',
    ['Com licença!', 'Ah, ficou pra trás? Que pena. N-não sinto pena nenhuma!'],
    [['Hmpf. Atrás de mim.', 'Atrás, que é o seu lugar.'], 'Pode me admirar daí. N-não que eu queira!'],
    'Tchauzinho, {player}. Tenta não chorar.',
    ['Viu como se faz?', 'Não vou ensinar de novo. ...Talvez uma vez.'],
    'Passei sem nem suar. Tá, suei um pouco. Mas não por sua causa!',
    ['Fica aí atrás e presta atenção.', 'Não é aula. É exibição. Diferente!'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Q-quê?!', 'Volta aqui, {player}! Eu não autorizei isso!'],
    'Hmpf. Deixei passar. Pra ver se você aguenta. Só isso!',
    ['Idiota!', 'Idiota, idiota!', '...Foi bonito. Mas idiota!'],
    [['N-não pensa que ganhou!', 'Nem pensa que acabou!'], 'Eu só pisquei.'],
    'Tá bom, você passou. Não precisa se achar. Eu tô vendo você se achar.',
    ['Hmpf.', 'Pelo menos agora tenho o que olhar. Seu carro! Seu carro, bobo!'],
    'Isso foi sorte. Sorte pura. ...Tá, foi bom. Mas foi sorte!',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['N-não olha!', 'Eu não bati. O guard-rail que veio pra cima de mim!'],
    'Hmpf! Foi de propósito. Teste de resistência. Não ri!',
    [['Esse civil freou do nada!', 'Quem para no meio da pista?!'], 'Não foi culpa minha, {player}! Não foi!'],
    'Se contar isso pra alguém, eu nego. Até o fim. Ouviu?',
    ['Arranhei o RX-7...', 'N-não tô chorando! É poeira!'],
    'Tsc. Me distraí. Pensando em... nada! Em nada!',
    ['Pode passar.', 'Mas só porque eu deixei. Ouviu bem?'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei!', 'Encostou no meu RX-7, idiota!'],
    [['Que é isso, {player}?!', 'Tá maluco, {player}?!'], 'Se queria chegar perto, era só pedir! N-não, não pede!'],
    'Hmpf! Grosso. Nem pra pedir desculpa.',
    ['Amassou meu para-choque.', 'Vai pagar com uma revanche. Amanhã, às oito. N-não é encontro!'],
    'Pintura nova! Eu tinha acabado de... esquece. Seu bruto!',
    ['Tá querendo atenção?', 'Conseguiu. Agora aguenta.'],
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Ops.', 'N-não foi de propósito! ...Tá, foi um pouquinho.'],
    'Você tava no meu caminho! A culpa é sua por estar lá, {player}!',
    [['Desculpa!', 'Foi mal!'], '...Não, retiro. Você mereceu.'],
    'Hmpf. Encostei de leve. Não faz drama.',
    ['Machucou?', 'N-não tô preocupada! Só perguntei por educação!'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Perto demais, {player}!', 'S-se afasta! Tá me desconcentrando!'],
    'Para de me encarar pela janela! ...Eu não tava te encarando também!',
    ['Restam {left}.', 'Lado a lado com você. Isso não significa nada, entendeu?'],
    'Ninguém aguenta colado em mim assim. Você é teimoso. Gosto dis... não gosto!',
    [['Porta com porta.', 'Lado a lado.'], 'Meu rosto tá vermelho por causa do calor do motor, tá?'],
    'Não vou ceder um centímetro. Nem pra você. Principalmente pra você!',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Últimos {left}.', 'Eu ganho. Mas... foi divertido. N-não conta pra ninguém!'],
    [['Vantagem: {gap}.', 'Folga de {gap}.'], 'Hmpf. Fácil. Quer dizer, mais ou menos.'],
    'Linha de chegada ali. Não fica triste, {player}. Eu deixo você tentar amanhã.',
    ['Faltam {left}.', 'Depois da linha você vai pedir revanche, né?', 'N-não que eu queira!'],
    'Ganho com {gap} de folga. Você podia ter me dado mais trabalho, bobo.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} de folga.', 'Agora vou de lado. N-não é pra te impressionar!'],
    'Olha meu drift, {player}. Quer dizer, não olha! ...Tá, olha.',
    [['Traseira solta.', 'Rotativo no corte.'], 'Que lindo. O carro! Tô falando do carro!'],
    ['Restam {left}.', 'Sobra tempo pra dançar de lado. Não vou te convidar.'],
    'Hmpf. Zigue-zague por pura alegria. Não tem nada a ver com você aí atrás.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Pé embaixo e passei.', 'N-não precisa ficar impressionado!'],
    'Saí do seu vácuo e te deixei pra trás. Obrigada... n-não, obrigada nada!',
    [['Freei depois de você.', 'Freada mais tarde que a sua.'], 'Isso se chama coragem, {player}. Hmpf.'],
    'Rotativo no giro máximo na reta. Tchau, seu lerdo!',
    ['Na reta, meu motor canta.', 'E você fica olhando. Como sempre.'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado.', 'Bonito, né? N-não precisa responder!'],
    'Drift por fora e você ficou na minha fumaça. Hmpf. Bem feito.',
    [['Contraesterço perfeito.', 'Ângulo perfeito.'], 'Te passei derrapando, {player}. Admite que foi lindo.'],
    ['Derrapei bem na sua frente.', 'Pode tossir a fumaça. Eu espero. N-não espero!'],
    'De lado, colada na sua porta. Não chega tão perto! ...Fui eu que cheguei? Hmpf.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Em duas rodas!', 'Viu isso? Eu sou incrível. N-não precisa dizer.'],
    'Passei inclinada na sua porta. Sua cara deve tá ótima agora. Hmpf.',
    [['Sobre duas rodas, {player}!', 'Duas rodas no ar, {player}!'], 'Isso é técnica. Não é exibição! ...Um pouco é.'],
    ['O RX-7 empinado...', 'e você embaixo, olhando. Combinou.'],
    'De pé numa fresta mínima. N-não fiz pra impressionar ninguém. Muito menos você!',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Q-quê? Na reta?!', 'Meu motor tava frio! Só isso!'],
    'Usou meu vácuo, idiota! Isso é meu! ...O vácuo! Não eu!',
    [['Freada depois da minha?!', 'Freada mais tarde que a minha?!'], 'Doido. N-não é admiração, é diagnóstico.'],
    'Hmpf. Mais potência e já se acha piloto. Volta aqui, {player}!',
    ['Pé embaixo e me passou...', 'Tá. Foi rápido. Não que eu tenha reparado.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['De lado?! Na minha frente?!', 'Isso é especialidade MINHA!'],
    'Seu drift... até que foi bonito. N-não! Foi horrível! Horrível!',
    [['Fumaça na minha cara!', 'Fumaça no meu vidro!'], 'Idiota! Eu acabei de lavar o carro!'],
    ['Me passou derrapando.', 'Hmpf. Aprendeu comigo, né? Admite.'],
    ['Contraesterço no meu estilo, {player}?', 'Copiou. Eu sei que copiou.', 'Fico lisonjeada. Q-quer dizer, NÃO fico!'],
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas?!', 'Exibido! ...Tá, foi legal. Mas exibido!'],
    'Passou inclinado do meu lado. N-não fiquei impressionada. Fiquei irritada!',
    [['Sobre duas rodas, sério?!', 'Duas rodas, {player}? Sério?!'], 'Desce daí, bobo! Vai se machucar! ...Não que eu ligue.'],
    ['Empinado e passou.', 'Hmpf. Quem te ensinou isso? Fala! Não, não fala.'],
    'Me passou em duas rodas. Tá se achando, né? Pode. Só hoje.',
  ],
};
