/**
 * ANGEL REVENGE: Ayame Kurono, the goth girl who is chronically online, in a purple Temerario. Lowercase texting, dry,
 * ironic and dramatic: kkkkk, real, socorro, tô morta, surtei, cringe, mood, aesthetic, lore, arco de vilã, red flag,
 * main character, npc, ratio, printei, vou postar, meu algoritmo, the feed at 3 a.m.; black, moon, coffins, bats,
 * cemeteries, smudged eyeliner, candles, a dark playlist, "minha alma já é preta". Never a real platform: o feed, os
 * stories, minha live, o fórum, o grupo. The old notebook of names survives as part of her lore. Every line of
 * ANGEL REVENGE (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'arco de vilã ativado. você é só um npc na minha lore.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'oi. sou a ayame. 3 da manhã, lua cheia, delineado borrado. o mood perfeito pra te deixar pra trás 🖤',
    ['{player}... já vi seu nome no fórum.', 'ninguém lembra de você lá. vou mudar isso. do pior jeito possível 🦇'],
    'meu algoritmo só me mostra gente perdendo pra mim. hoje ele vai te recomendar 🖤',
    ['entrei no meu arco de vilã.', 'você é o npc que aparece no episódio 1 e some no 2.'],
    'minha alma já é preta. meu carro é roxo só pra não ficar redundante.',
    'rolando o feed às 3 da manhã achei um vídeo seu. cringe. vou fazer um melhor, com você atrás.',
    ['abri meu caderno de nomes.', 'é lore antiga, longa história.', 'só sei que tem uma página em branco esperando {player} 🖤'],
    'acendi as velas, coloquei a playlist dark. agora é só você cooperar e perder.',
    'vou fazer live da corrida. título: "npc tenta vencer a vampira". spoiler: não vence.',
    ['real, {player}, sem ofensa', 'mas você tem energia de personagem que morre antes da abertura kkkkk'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'socorro kkkkk printei. vai pro meu mural de vergonha alheia 🖤',
    'tô morta. não, pera, quem bateu foi você kkkkk',
    'o guard-rail deu ratio em você. eu só assisto 🦇',
    'cringe demais. até os morcegos viraram a cara.',
    'isso foi tão npc que meu algoritmo travou kkkkk',
    'caixão aberto pra sua dignidade. descansa em paz, main character de araque ⚰️',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'venci. vou postar com filtro preto e legenda "mais um npc pra lore". seu nome vai pro caderno, em tinta prata 🖤',
    'gg. 3 da manhã, lua cheia, vitória. minha estética tá completa. volta quando tiver um arco de redenção kkkkk',
    'printei o placar e vou deixar de papel de parede. aesthetic demais pra apagar. tchau, npc 🦇',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'surtei. sério. vou ficar no escuro ouvindo minha playlist dark até amanhecer. isso entrou pra lore como trauma 🖤',
    'você ganhou. red flag pra mim, mas respeito. seu nome subiu de página no caderno. agora é pessoal 🦇',
    'não vou postar isso. ninguém vai saber. se vazar print, eu assombro seu feed pra sempre.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'largada perfeita. aesthetic. 🖤',
    ['saí voando.', 'igual morcego fugindo do sol 🦇'],
    [['decolei kkkkk', 'fui.', 'tchau, npc.'], 'você ficou parado igual loading infinito'],
    ['{player}, você piscou?', 'eu não pisco. vampira não precisa 🖤'],
    'a luz ficou verde e eu já era sombra. vou postar isso como edit',
    'socorro, que largada. tô morta. de novo. já tô acostumada 🖤',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['cadê você?', 'meu retrovisor tá mais vazio que meu coração 🖤'],
    'você virou um pontinho de luz. tipo vela no fundo do cemitério kkkkk',
    ['{gap} de vantagem.', 'daqui você parece um npc preso na parede kkkkk'],
    [['faltam {left}.', 'restam {left}.'], 'dava até pra cochilar no caixão e acordar na chegada'],
    'o silêncio aqui na frente é tão aesthetic. obrigada por não atrapalhar.',
    ['ei, {player}.', 'abri seu perfil no fórum.', 'zero vitórias contra vampira. real.'],
    'tô rolando o feed aqui na frente e mesmo assim você não chega. mood 🦇',
    ['{gap} na frente', 'vou abrir uma live só pra ter companhia kkkkk'],
    ['os morcegos tão rindo de você.', 'eu só dou um sorrisinho de canto. é mais aesthetic.'],
    ['você ainda tá correndo ou já virou lore?', ['tanto faz.', 'pergunta retórica.']],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'tô atrás de você. sempre estive. isso é lore, procura.',
    'sente essa sombra no retrovisor? sou eu. 🖤',
    'atrás de você é meu lugar preferido. pra stalkear de perto kkkkk',
    [['só {gap}.', '{gap}? isso não é nada.'], 'já recuperei mais que isso às 3 da manhã, com sono'],
    ['tá usando meu vácuo?', 'não, pera, sou eu usando o seu. obrigada, npc'],
    'você na frente não combina com a minha estética. vou corrigir.',
    ['não comemora ainda, {player}.', 'faltam {left}. e eu tô no meu arco de vilã.'],
    ['a estrada tá contra mim hoje.', ['a lua também.', 'até os morcegos.'], 'tudo bem. eu guardo rancor de todo mundo.'],
    'aproveita a dianteira. é temporária, tipo story kkkkk',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['já sentiu o silêncio de uma estrada vazia às 3 da manhã?', 'é meu horário de pico. no feed e na pista 🖤'],
    'meu delineado borrou e mesmo assim tô mais arrumada que a sua pilotagem',
    'lua cheia hoje. o horóscopo dark disse "destrói o npc" 🌙',
    ['acendi sete velas antes de sair.', 'uma pra cada curva em que eu vou te passar. é estética, não é magia'],
    ['trabalho num sebo, só no turno da noite.', 'de dia eu não existo.', 'literalmente. nem no feed'],
    ['pintei as unhas de preto de novo.', 'combina com a minha alma. e com o seu futuro kkkkk'],
    'faltam {left}. vou narrar cada metro na minha live. já tem 3 mil assistindo.',
    ['{player}, você acredita em vampira?', 'devia. tem uma te dando ratio agora.'],
    ['escrevi um poema sobre essa estrada.', 'termina com um npc chorando no acostamento.', 'adivinha quem.'],
    'o roxo do carro fica preto sem lua. igual meu humor quando cai o wi-fi',
    ['meu gato preto não gosta de você.', 'ele nunca erra. ele é tipo meu algoritmo'],
    [['minha playlist dark tá no talo.', 'tô ouvindo minha playlist de cemitério.'], 'ajuda a ouvir seu motor sofrendo 🖤'],
    'odeio sol, odeio gente animada e odeio quem passa na minha frente. mood.',
    ['coleciono penas pretas.', 'e prints.', 'os seus tão numa pastinha chamada "npcs" kkkkk'],
    ['o que você faz quando não tá perdendo corrida?', 'pergunto por educação. não ligo. real.'],
    ['tá frio hoje, né?', 'pra mim tá perfeito. clima de cripta 🦇'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['licença, npc.', 'com licença.'], 'vampira passando 🖤'],
    ['saí da sua sombra.', 'obrigada pela carona, {player}. vou te marcar kkkkk'],
    'agora você vê minha traseira roxa. é a única parte da lore que você vai ver.',
    ['lembra quando você tava na frente?', 'eu lembro. durou menos que um story.'],
    ['sentiu esse arrepio?', 'era eu passando. normal, sou meio fantasma'],
    'tchau. vou printar seu farol ficando pequenininho 🦇',
    ['você me deixou chegar perto.', ['red flag.', 'erro de npc.', 'clássico.']],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['...', 'você passou na minha frente.', 'surtei. calma. tô calma. não tô.'],
    [['anotado.', 'printei.'], 'hora, lugar e placa. vai pro caderno de nomes.'],
    'aproveita. vou ficar no seu retrovisor igual notificação que não some.',
    ['foi sorte.', 'ou bug. vou abrir tópico no fórum pra investigar.'],
    ['{player}, {player}...', 'parabéns, desbloqueou meu arco de vilã.'],
    'ok. agora você virou personagem da minha lore. isso não é elogio.',
    ['meu delineado borrou.', 'de raiva. só de raiva 🖤'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['isso não foi erro.', 'foi uma escolha estética.'],
    [['esse carro apareceu do nada.', 'esse carro surgiu do escuro.'], 'igual eu. só que sem aesthetic nenhuma.'],
    'arranhei o roxo. alguém vai pagar. ainda não sei quem. talvez o universo.',
    ['o guard-rail me puxou.', 'juro.', 'essa estrada tem fantasma. e dessa vez não sou eu'],
    'tropecei na própria capa. acontece com as melhores vampiras 🦇',
    ['não ri, {player}.', 'se rir eu printo sua risada. dá pra printar, confia'],
    ['tudo bem.', 'carro arranhado é mais gótico. é o que eu digo pra mim mesma'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['você encostou em mim.', 'ninguém encosta em mim. nem a luz do sol.'],
    [['ficou tinta roxa no seu para-choque?', 'levou um pouco do meu roxo, foi?'], 'printei. é prova.'],
    'essa batida foi pro caderno. com três pontos de exclamação e um morcego.',
    ['isso doeu, {player}.', 'no meu carro e na minha estética.'],
    ['amassou meu carro.', 'red flag. agora tenho um motivo. antes era só tédio.'],
    'encosta de novo e eu te assombro até a linha de chegada. e depois no feed 🖤',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['ops.', 'foi sem querer. 😇', 'mentira kkkkk'],
    'te dei um toque pra você não esquecer de mim. tipo lembrete de 3 da manhã',
    [['desculpa.', 'perdão.'], 'vampira com pressa às vezes esbarra nos npcs.'],
    ['sentiu o tranco, {player}?', 'foi só o trailer. o filme é pior.'],
    'marquei seu carro de roxo. pra te achar fácil no escuro depois.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['tô tão perto que dá pra ler seu medo.', 'em fonte gótica.'],
    'ouço seu motor gemendo, {player}. vai virar faixa da minha playlist dark.',
    [['faltam {left}.', 'restam {left}.'], 'vou passar cada metro colada em você. tipo sombra'],
    ['olha pro lado.', 'não, não olha. dirige.', 'eu tô aqui. sempre tô.'],
    'porta com porta. main character contra npc. adivinha quem é quem.',
    ['seu vácuo é quentinho.', 'parece caixão forrado. vou morar nele um pouco.'],
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['{left} pro fim.', 'já tô ouvindo os sinos do cemitério tocando pra você'],
    [['{gap} de vantagem na reta final.', 'reta final e {gap} de folga.'], 'pode ir escrevendo seu post de despedida.'],
    'a linha de chegada é minha. a noite também. você fica com o print.',
    ['ei, {player}.', 'fecha os olhos.', 'quando abrir, eu já cruzei a linha e postei.'],
    'já sinto o gosto da vingança. doce. tipo chá preto às 3 da manhã.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['olha só isso.', 'uma vampira dançando de lado na lua cheia 🌙'],
    ['tenho {gap} de folga.', 'dá tempo de desenhar um morcego no asfalto. de lado.'],
    'vou deslizar de ponta a ponta da pista. você só assiste, tipo minha live',
    [['{gap} na frente.', 'com {gap} de folga.'], 'posso fazer drift pro feed e você ainda não me alcança.'],
    ['esse zigue-zague, {player}?', 'é minha assinatura gótica no asfalto. aesthetic.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['saí do seu vácuo.', 'valeu pelo ar, npc. vou deixar um like kkkkk'],
    'pé embaixo na reta. você virou um farol sumindo no meu retrovisor. mood',
    [['freei depois de você.', 'deixei pra frear depois.'], 'vampira não tem medo do escuro, quem dirá de curva.'],
    ['{player}...', 'sentiu o vento? era minha velocidade levando seu nome pro caderno.'],
    'motor gritando na reta às 3 da manhã. trilha sonora perfeita pra postar 🦇',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['passei de lado.', 'desenhei um morcego no asfalto pra você 🦇'],
    'drift à meia-noite. seu farol sumiu na minha fumaça. aesthetic total.',
    [['a fumaça era minha.', 'aquela fumaça fui eu.'], 'o cringe, seu kkkkk'],
    ['viu uma vampira deslizando, {player}?', 'não? ela acabou de te passar. real.'],
    'derrapei pela sua sombra e saí na frente. lore de fantasma, procura.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['passei em duas rodas.', 'tipo morcego dando rasante. aesthetic'],
    'te passei inclinada, tipo anjo de pedra torto em cemitério antigo 🖤',
    [['duas rodas.', 'só duas rodas.'], 'vampira não precisa do chão inteiro. nem de reflexo.'],
    ['{player}...', 'viu meu carro de pé, quase voando?', 'printa, que é raro.'],
    'passei sobre duas rodas. o roxo brilhou na lua. vira papel de parede.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['você me passou na reta.', 'printei. anotei. caderno de nomes, página vermelha.'],
    'usou meu vácuo pra passar. roubou meu ar. red flag gigante.',
    [['freada tardia...', 'deixou pra frear tarde...'], 'ok, main character. aproveita seus dois minutos de fama.'],
    ['{player}.', 'velocidade não te salva de mim.', 'só adia o post.'],
    'seu motor gritou mais que o meu. vou ouvir isso às 3 da manhã, pra sempre',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['você passou de lado por mim.', 'como se a noite fosse sua.', 'não é. nunca foi.'],
    'drift na minha frente? socorro. sua fumaça tá carregando meu rancor agora.',
    [['que petulância.', 'que ousadia.'], 'deslizando no meu caminho... seu nome subiu na lista.'],
    ['guardei um pouco da sua fumaça, {player}.', 'num potinho. do lado das velas. normal.'],
    'derrapou bonito. odeio admitir. vou postar e apagar em 5 minutos.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['em duas rodas...', 'você deu ratio na gravidade. e em mim.'],
    'passou inclinado do meu lado. até os morcegos pararam pra olhar. surtei.',
    [['hm.', '...'], 'carro empinado me passando à meia-noite.', 'vai pro caderno. com caneta prata e um caixãozinho.'],
    ['{player}, você voou baixo.', 'sobre duas rodas, na minha noite. imperdoável. e meio aesthetic.'],
    'duas rodas e mesmo assim passou. a lua viu. eu printei.',
  ],
};
