/**
 * THUNDER LILY: Yuri Kudo, blonde ponytail and an embroidered jacket, leader of a biker girl gang who left the whole
 * pack in the mirror to race on her own in a purple Fairlady Z. Rebellious, proud and explosive, loud on purpose: she
 * loves the roar of an exhaust, defends her gang (o bando) to the end and can't stand rich kids. Wild at the wheel, she
 * overcooks it and shouts about it. Her secret is the romance manga she reads and denies. Every line of THUNDER LILY
 * (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Meu bando inteiro ficou no retrovisor. Só eu vim correr de verdade.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Meu bando tá todo na mureta, {player}. Se eu perder, elas me zoam o ano inteiro. Então eu não perco.',
    ['ESCUTA ESSE RONCO, {player}!', 'Escapamento aberto, sem miolo, do jeito que a vizinhança odeia.', 'É assim que eu dou boa noite.'],
    'Larguei a moto hoje pra correr de Z. Não se acostuma: o bando me espera na saída da cidade.',
    ['Você não é riquinho, né?', 'Se for, já pode pedir pro papai um carro novo. Esse vai voltar riscado.'],
    'Jaqueta bordada, rabo de cavalo apertado e escapamento gritando. Tô pronta, {player}. E você?',
    [['As meninas do bando mandaram um recado.', 'O bando mandou um recado.'], 'Disseram: "mostra quem manda, Yuri". Nem precisava pedir.'],
    'Eu corro igual eu vivo: passando do limite, gritando e sem pedir desculpa.',
    ['Ô, {player}.', 'Vê se não freia antes da curva, que eu odeio corrida silenciosa.'],
    'O Z é roxo, a jaqueta é roxa e o ronco é meu. Bora fazer barulho nessa estrada!',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'HAHAHA! Esse barulho foi bonito! Pena que foi de lata, não de escapamento!',
    'Bateu? Levanta! No meu bando quem cai levanta sozinha e ainda dá bronca no asfalto.',
    'Que pancada! As meninas do bando iam dar nota dez pro estrondo!',
    'Isso aí foi o ronco da derrota, sabia? Liga esse carro e volta!',
    'Ai, coitado do guard-rail! Ele não fez nada pra você!',
    'Freou tarde, né? Eu também faço isso. A diferença é que eu saio rindo.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'GANHEI! Escuta o bando buzinando lá na mureta! Melhor barulho do mundo. Volta quando tiver coragem.',
    'Vitória do bando! Meu escapamento vai roncar até o sol nascer. Valeu pela briga, foi barulhenta do jeito que eu gosto.',
    'Ganhei com o Z de lado e o coração na boca. Respeito você ter vindo. Agora some do meu retrovisor!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi?! Ninguém do bando vai saber disso. NINGUÉM. ...Tá, você foi bem. Revanche amanhã, e eu escolho a estrada.',
    'Passei do limite e o limite me cobrou. Você ganhou limpo. Mas o meu ronco ainda é mais bonito que o seu.',
    'Tá, perdi. Vou chorar? Não. Vou pra casa ler um... um manual de motor. Isso. Manual. Revanche, ouviu?',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['SAÍ!', 'Ouviu esse ronco, {player}?', 'Escapamento aberto e pé no fundo ⚡'],
    'Larguei igual moto quando o sinal abre: sem pensar e fazendo barulho.',
    [['Fuiii!', 'VAZEI!'], 'Fica aí cheirando a fumaça do meu escapamento.'],
    'Largada roxa! As meninas do bando tão batendo capacete lá na mureta.',
    ['Viu essa saída?', 'É assim que líder de bando larga. Na frente e gritando.'],
    'Arranquei e quase perdi a traseira. Do jeito que eu gosto.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem!', 'Tá ouvindo meu ronco daí? Não? Tá longe demais, né?'],
    'Já são {gap}. O bando já tá apostando quanto tempo você leva pra desistir.',
    [['Cadê você, {player}?', 'Ô {player}, se perdeu?'], 'Daqui só escuto meu escapamento. E é lindo.'],
    'Faltam {left} e eu ainda nem passei do limite. Imagina quando eu passar.',
    ['Tô {gap} na frente.', 'Se fosse riquinho atrás de mim, eu tava rindo. Você eu só tô vencendo.'],
    'Folga de {gap}. Vou baixar o vidro pra estrada ouvir esse ronco direito.',
    ['Faltam {left}.', 'Já tô pensando na zoeira que o bando vai fazer com você.'],
    'Vantagem de {gap}. Isso é o que dá desafiar a líder do bando.',
    ['Ei, {player}!', 'Acorda aí! Corrida silenciosa me dá sono!'],
    'Liderando e cantando junto com o escapamento. Melhor dueto da noite.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    ['{gap} atrás?!', 'Ah, não! Isso não vai ficar assim!'],
    'Faltam {left} e você na frente? Meu bando tá vendo, sabia? TÁ VENDO!',
    ['Calma, Yuri.', 'Não, calma nada! Pé no fundo e grita!'],
    'Aproveita, {player}. Eu passo do limite pra te pegar. Sempre passo.',
    [['Isso não acabou!', 'Volta aqui!'], 'Meu escapamento tá gritando seu nome. E não é elogio.'],
    'Você tá na frente e eu tô fervendo de raiva. Isso deixa o Z mais rápido.',
    ['{gap} de diferença.', 'Já tirei mais que isso de riquinho em moto importada.'],
    'Se eu perder, as meninas me fazem lavar todas as motos do bando. Não vou perder!',
    ['Faltam {left}, {player}.', 'Dá e sobra pra eu fazer muito barulho e te passar.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe por que eu amo ronco de escapamento?', 'Porque ninguém consegue me mandar calar a boca com ele ligado.'],
    'Fundei o bando com duas amigas e uma moto emprestada. Hoje somos vinte e três.',
    ['Pergunta séria, {player}:', 'você é riquinho?', 'Pensa bem antes de responder.'],
    'A jaqueta? Cada flor foi bordada por uma menina do bando. Ninguém toca nela.',
    ['Minha mãe queria que eu fosse bailarina.', 'Eu virei líder de bando.', 'As duas coisas giram muito, então tá certo.'],
    'Faltam {left}. Tempo de sobra pra eu passar do limite pelo menos três vezes.',
    [['Tem um livrinho no porta-luvas.', 'Esquece o que tem no porta-luvas.'], 'É manual de motor. MANUAL. Não pergunta.'],
    'Riquinho de importado com escapamento original? Isso é crime contra o barulho.',
    ['O bando tem três regras:', 'ninguém fica pra trás, ninguém mexe com as meninas', 'e ninguém abaixa o volume.'],
    'Meu despertador é o ronco do Z. Os vizinhos odeiam. Eu amo.',
    ['Ei, {player}.', 'Você já leu... não, nada. Esquece.', 'NÃO É NADA!'],
    'O Z é mais velho que eu e mais barulhento que eu. Somos almas gêmeas.',
    [['A vice do bando mandou oi.', 'A caçula do bando mandou oi.'], 'Disse que você dirige bonitinho. Eu disse que não.'],
    'Romance? Eu? Nunca. Romance é pra quem não tem escapamento.',
    ['Sabe o que me irrita?', 'Carro em silêncio.', 'Parece que a estrada tá de castigo.'],
    'Quando o Z quebrou, o bando vendeu salgado na oficina pra pagar o conserto.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['SAI DA FRENTE!', 'Passei, {player}! Escuta o ronco indo embora ⚡'],
    'Passei gritando dentro do carro. Você ouviu? Claro que ouviu.',
    [['Licença nenhuma!', 'Sem licença!'], 'Líder de bando não pede, passa.'],
    ['Tchau, {player}!', 'Agora aproveita a melhor vista: meu escapamento cuspindo fogo.'],
    'Essa ultrapassagem vai ser contada no bando por um mês. Aos gritos.',
    ['Passei.', 'E nem passei do limite. Ainda.'],
    'Te passei por fora, no grito. O Z não sabe andar de outro jeito.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['EI!', 'Quem deixou você passar?! Eu não deixei!'],
    'Me passou? Tá. Agora sim a briga ficou interessante.',
    [['Que isso?!', 'Passou?!'], 'O bando vai rir de mim, {player}. Isso não fica barato.'],
    'Aproveita, que daqui a pouco meu ronco tá no seu cangote de novo.',
    ['Respeito, {player}.', 'Mas respeito não ganha corrida. Barulho ganha.'],
    'Essa doeu. Vou descontar tudo no acelerador.',
    ['Aproveita a vista.', ['O Z roxo já tá voltando.', 'Já, já tô grudada no seu para-choque.']],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['AAAI!', 'Passei do limite. De novo. Valeu a pena? Valeu.'],
    'Bati, mas o escapamento continua roncando. Isso que importa.',
    [['Encostei na mureta.', 'Beijei o guard-rail.'], 'Ele que tava no lugar errado!'],
    ['Não ri, {player}!', 'Se o bando souber disso, a culpa é sua. Entendeu?'],
    'Isso foi de propósito. Eu queria ouvir o barulho. Ficou bonito.',
    ['Tô bem, tô bem!', 'O rabo de cavalo continua apertado. Tá tudo sob controle.'],
    'Arranhei o Z que o bando ajudou a pintar. Isso doeu mais que a batida.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['EI, EI!', 'Bateu no meu Z?! Ninguém encosta no meu Z!'],
    'Encostou de propósito? Ótimo. Agora eu tô animada.',
    [['Qual é?!', 'Tá querendo briga?!'], 'Essa pintura foi feita pelo bando inteiro!'],
    'Bateu igual riquinho que nunca pagou um conserto. Vai pagar o meu, {player}.',
    ['Que pancada!', 'Até o escapamento soltou um grito de susto.'],
    'Tocou no Z, tocou no bando. E o bando inteiro tá vendo, {player}.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Ops!', 'Opa!'], 'Foi mal. Mentira, foi ótimo 😜'],
    'Encostei? Eu avisei que passava do limite. Avisei, sim.',
    ['Desculpa, {player}.', 'O Z é velho e eu sou estabanada. Combinação perigosa.'],
    'Considera isso um cumprimento de motoqueira. A gente cumprimenta forte.',
    ['Foi sem querer!', 'Tá, foi meio querendo. Mas foi bonito.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}?', 'Abaixa o vidro e escuta meu escapamento de perto!'],
    'Faltam {left} e você grudado em mim. Agora sim, isso é briga de verdade!',
    [['Encosta, vai!', 'Chega mais!'], 'Quero ver você aguentar o barulho de perto.'],
    'Porta com porta e o ronco do Z batendo na sua janela. Lindo.',
    ['Que disputa!', 'O bando vai pedir pra eu contar essa umas dez vezes.'],
    'Você tá perto demais, {player}. Eu gosto disso. Mas não vou deixar barato.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}!', 'Já tô ouvindo o bando buzinando na chegada!'],
    'Reta final, {player}. {gap} de vantagem e o escapamento cantando.',
    ['{gap} na frente.', 'Pé no fundo, grito na garganta e vitória do bando.'],
    'Último trecho! Vou chegar com o Z roncando tão alto que a cidade acorda.',
    [['Quase lá!', 'TÁ ACABANDO!'], 'Prepara os ouvidos, que a chegada vai ser barulhenta.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha isso, {player}!', 'Z de lado, rabo de cavalo voando e ronco no talo!'],
    ['{gap} de folga.', 'Dá pra jogar o Z em duas rodas igual empinada de moto!'],
    [['Segura, jaqueta!', 'Segura, bando!'], 'Vou de lado agora, depois em duas rodas!'],
    'Faltam {left}. Hora do número do bando: drift com fumaça roxa!',
    ['Inclinado, vai!', 'Isso aqui eu fazia de moto. De carro é mais divertido ainda.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta!', 'Pé embaixo e escapamento berrando, do jeito certo.'],
    'Peguei teu vácuo e saí gritando. Obrigada pelo vento, {player}.',
    [['Freei lá no fim!', 'Freada no limite!'], 'Quase passei da curva. Quase.'],
    ['Passei na velocidade.', 'Motor velho com alma de moto. Imbatível.'],
    'Marcha no limite e giro no talo. Assim que líder de bando passa na reta.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'O bando ia gritar tanto agora!'],
    'Z derrapando e eu gritando junto. Melhor sensação do mundo.',
    [['Engole fumaça roxa, {player}!', 'Fumaça na sua cara, {player}!'], 'Presente do bando.'],
    ['Contraesterço no grito!', 'Aprendi a deslizar de moto. De carro é moleza.'],
    'Drift selvagem: passei do limite, voltei e ainda te passei.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Igual empinada de moto, só que com mais lata!'],
    'Z empinado te passando. O bando vai fazer até camiseta disso.',
    [['Segura, rabo de cavalo!', 'Segura, jaqueta bordada!'], 'Te passei sobre duas rodas, {player}!'],
    ['Inclinado e gritando!', 'Isso é passar do limite com estilo.'],
    'Te passei com o Z de pé na lateral. Melhor que qualquer moto.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?!', 'Isso é motor de riquinho, aposto!'],
    'Pegou meu vácuo, {player}? Tá usando meu barulho de carona!',
    [['Que freada!', 'Que freada atrasada!'], 'Essa foi mais ousada que as minhas.'],
    ['Passou na velocidade.', 'Meu escapamento ficou até sem voz.'],
    'Pé embaixo e me deixou pra trás. O bando vai me zoar a semana toda.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado em mim?!', 'Tá querendo entrar pro bando, é?'],
    'Derrapou na minha frente. Tá, foi lindo. Não espalha que eu disse.',
    [['Que drift!', 'Que derrapada!'], 'O bando ia aplaudir. Eu não vou.'],
    ['Passou deslizando, {player}.', 'Isso é coisa de moto, sabia? Roubou meu estilo!'],
    'Me deixou na fumaça. Logo eu, que vivo de fumaça e barulho.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Passou em duas rodas?!', 'Isso é número de motoqueira! É MEU número!'],
    'Carro inclinado me passando. Até que foi bonito. Até.',
    [['O quê?!', 'Sério?!'], 'Duas rodas no ar e me passou. O bando vai pirar.'],
    ['Você passou empinado.', 'Igual a gente faz no encontro do bando. Respeito.'],
    'Me passou sobre duas rodas. Tá, você pode visitar o bando. Uma vez.',
  ],
};
