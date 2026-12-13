/**
 * PATY SWAN (Patricia Swan): a Hollywood movie star who races for sport and the adrenaline rush, in a white open-top 360 Spider
 * in factory colours; shows off on two wheels. Glamorous, dramatic, charming and a little vain, she talks like she is on
 * a film set (ação, corta, tomada, close, roteiro, estreia, paparazzi) and does her own stunts: real danger beats any
 * set. Every line of PATY SWAN (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Luz, câmera, adrenalina. E sem dublê, querido.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Luz, câmera, adrenalina. Sem dublê, querido: na pista eu mesma faço as minhas cenas.',
    ['Boa noite, {player}. Fugi do set entre uma tomada e outra.', 'O diretor acha que estou no camarim. Não conte a ele 😉'],
    ['Os paparazzi me seguiram até aqui, querido.', 'Sorria. Amanhã você sai na foto... atrás de mim.', 'Ação!'],
    'A seguradora do estúdio me proíbe de correr. Por isso mesmo eu vim. ✨',
    ['Já pulei de helicóptero e já rolei escada abaixo em cena.', 'Nada disso dá o frio na barriga de um duelo de verdade.'],
    'Capota aberta, cabelo ao vento e um branco de fábrica impecável. Meu melhor ângulo, querido.',
    ['Li o seu roteiro, {player}.', 'Você é o coadjuvante simpático que perde no terceiro ato.'],
    'Sem ensaio, sem roteiro, sem rede de proteção. É por isso que eu amo correr, querido.',
    ['Autógrafo? Só depois da chegada, querido.', 'Se você me alcançar, eu assino até o seu para-choque.'],
    ['Troquei as colinas de Hollywood por uma noite de estrada.', 'Prometa que vai me dar trabalho, {player}. Odeio cena fácil.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Corta! Que cena horrível, querido. Ninguém vai querer ver isso na estreia.',
    'Oh, céus! Essa vai direto para os erros de gravação.',
    'Querido, nem figurante de filme-catástrofe bate tão feio.',
    'Mais uma tomada? Ah, não. Na estrada não existe segunda tomada, querido.',
    'Que pena. Os paparazzi pegaram tudo, e o seu melhor ângulo não era esse.',
    'Bravo! Uma cena de ação digna de prêmio... de pior do ano, querido.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Corta! Ficou perfeito na primeira tomada. Foi um prazer contracenar com você, querido.',
    'Final feliz, como eu gosto. E sem dublê. Pode pedir um autógrafo, querido, você mereceu.',
    'Que adrenalina deliciosa! Melhor que qualquer estreia. Volte para a continuação, querido.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Corta! Esse não era o final do roteiro... Eu exijo uma continuação, querido. Revanche!',
    'Perdi? Que reviravolta! Você roubou a cena, querido. Admito: foi digno de estatueta.',
    'Meu coração está a mil. Perder assim é melhor que vencer num set. Até a próxima tomada.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'AÇÃO! 🎬',
    ['Saída de cinema, querido.', 'Os paparazzi nem conseguiram focar ✨'],
    'Largada perfeita na primeira tomada. O diretor choraria de emoção.',
    [['Viu isso, {player}?', 'Sentiu isso, {player}?'], 'Isso, sim, é uma cena de abertura.'],
    'Meu coração disparou! Nenhum set me dá isso, querido 🔥',
    ['0 a 100 sem dublê.', 'E sem despentear. Bom, quase. A capota está aberta 💨'],
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, querido.', 'Você virou figurante no meu filme 🎬'],
    'Querido, você ainda está em cena? Achei que já tinham rolado os créditos.',
    ['Close no meu retrovisor:', 'nada. Só estrada. Que plano lindo.'],
    'Faltam {left}. Já estou ensaiando o discurso de agradecimento.',
    [['Querido, está tudo bem aí atrás?', 'Querido, perdeu a sua deixa?'], 'Seu farol virou um pontinho, como figurante no fundo da cena.'],
    ['Já são {gap}, querido.', 'Nesse ritmo, você só aparece na cena pós-créditos.'],
    'Plano aberto, estrada vazia e eu na frente. A fotografia deste filme é divina.',
    ['Uma dica de quem já fez cinco filmes de ação, {player}:', 'acelere na saída da curva, não no meio dela.'],
    'Se esta corrida fosse um trailer, você nem apareceria nele. ✨',
    ['Vantagem de {gap}.', ['Bilheteria garantida.', 'Sucesso de público e de crítica.']],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Calma. Toda boa história tem uma virada no segundo ato.',
    'Estou só deixando você brilhar um pouquinho, querido. Sou generosa com o elenco.',
    ['{gap}. Anotado.', 'A protagonista sempre chega no final. É regra de roteiro.'],
    'Você está atuando acima do seu nível, querido. Isso não vai durar.',
    ['Ainda faltam {left}.', 'Tempo de sobra para a minha cena de perseguição.'],
    [['Hm.', 'Interessante.'], 'Você está roubando a cena. Eu odeio quando roubam a minha cena.'],
    'Estou guardando o pneu para o clímax. Você vai entender na última curva.',
    ['Não se iluda com {gap}, {player}.', 'Toda heroína passa um aperto antes do final feliz.'],
    'Isso é irritante. Glamourosa, eu continuo. Mas irritada.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Sabe por que eu corro, querido?', 'No set tem colchão. Aqui, não. 🔥'],
    ['Pausa para retocar o batom.', 'Uma estrela nunca perde a pose. 💄'],
    'Meu agente acha que estou num jantar beneficente. Que jantar delicioso, este.',
    'Curiosidade: eu mesma gravo todas as minhas perseguições. Esta é a melhor.',
    ['Recebi um roteiro hoje à tarde.', 'Uma piloto de corrida. Vou dizer que já estou pesquisando.'],
    'Faltam {left}. Já pensei em três finais possíveis. Gosto de todos.',
    [['Querido, sua luz de freio está piscando.', 'Querido, seu farol esquerdo está desalinhado.'], 'No cinema, chamamos isso de erro de continuidade.'],
    ['Lavei o carro hoje à tarde.', 'Branco de fábrica exige disciplina. E bons refletores.'],
    'Comecei como figurante num filme de corrida. Hoje eu corro de verdade.',
    ['{player}, posso te dar uma direção?', 'Menos tensão nos ombros. A câmera percebe tudo.'],
    'Nota mental: pedir ao figurino luvas que combinem com a noite.',
    ['Sabe a diferença entre um set e uma estrada?', 'No set, a explosão é falsa. Aqui, o medo é de verdade. Eu adoro.'],
    'Nota da crítica para a sua última curva: seis vírgula dois. Fui generosa.',
    ['Não costumo mandar mensagem durante uma corrida.', 'Mas você me parece precisar de atenção.'],
    ['Estou ouvindo a trilha do meu último filme.', 'Você deveria correr com trilha sonora. Ajuda no drama.'],
    'Faltam {left}, querido. Use bem cada metro. Eu estou usando cada quadro.',
    ['A capota está aberta.', 'Se chover, eu chamo de cena dramática e continuo.'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Com licença, querido.', 'Licença, querido.', 'Dá passagem à estrela, querido.'], 'Ultrapassagem no ponto exato que o roteiro mandou.'],
    'Passei por fora. Mais bonito para a câmera e, para mim, igualmente seguro. ✨',
    ['Previsto para a curva sete.', 'Aconteceu na curva sete. Corta, ficou ótimo.'],
    ['Até mais, {player}.', 'Siga o branco do meu carro enquanto ainda consegue vê-lo.'],
    'Você deixou um metro e meio de espaço. Para uma dublê, é uma avenida.',
    ['Obrigada pela gentileza.', 'Ah, não foi gentileza? Então foi falta de presença de cena.'],
    'Ordem natural restabelecida: a estrela na frente, o elenco atrás. 🦢',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Corta!', 'Isso não estava no roteiro.'],
    'Você freou dez metros depois do razoável, querido. Ousadia de dublê. Gostei.',
    [['Interessante.', 'Curioso.', 'Ousado.'], 'A partir de agora você é meu antagonista oficial, {player}.'],
    'Deixei a porta aberta por um segundo. Estrela não erra a marcação duas vezes.',
    ['Parabéns pela ultrapassagem.', 'Aproveite os seus quinze segundos de fama.'],
    'Você entrou na minha cena sem ser chamado. Imperdoável, querido.',
    ['Respire, Patricia.', 'Toda heroína perde a dianteira antes da grande virada.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Isso não aconteceu.', 'Foi um efeito especial mal calculado pela produção.'],
    'Aquele guard-rail não estava no ensaio. Vou falar com o diretor de arte.',
    [['Oh, não.', 'Ah, não.'], 'Um arranhão no meu branco. O estúdio vai surtar.'],
    'Motorista sem seta no meio da minha cena. Figurante mal dirigido.',
    ['Compostura.', 'Uma estrela cai, levanta e ajeita o cabelo.'],
    'Que adrenalina! Meu coração bate como na estreia do meu primeiro filme.',
    ['Não comente, {player}.', 'E nada de vazar isso para os paparazzi.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Querido.', 'Você acaba de encostar no carro de uma estrela.', 'Meu advogado vai adorar.'],
    'Toque registrado, {player}. Meu assessor de imprensa já está redigindo a nota.',
    [['Que deselegante.', 'Que grosseria.'], 'Isso é cena de vilão de segunda categoria.'],
    'Se queria um autógrafo, bastava pedir, querido. Não precisava bater.',
    ['Isso vai custar caro.', 'Não em dinheiro. Em tempo de tela, na próxima curva.'],
    'Cuidado com a pintura! Esse branco já teve mais close que muito ator.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    [['Desculpe, querido 😇', 'Perdão, querido 😇'], 'A cena pedia um pouco de contato. Eu só sigo o roteiro.'],
    'Um toque cinematográfico, {player}. Faço minhas próprias cenas de batida.',
    ['Ops.', 'Isso foi um lembrete educado de quem é a protagonista.'],
    'Não se preocupe, querido. Meu carro saiu ileso. Ah, perguntou do seu?',
    ['Foi mal.', 'Na verdade, foi ótimo. Ficou lindo em câmera lenta.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}.', 'Que proximidade. Os paparazzi vão inventar um romance.'],
    'Você está perto demais, querido. Minha equipe de segurança detesta isso.',
    ['Faltam {left}.', 'Quero ver quanto tempo você aguenta contracenar comigo.'],
    [['Vejo seu farol no meu retrovisor.', 'Vejo seu reflexo na minha porta.'], 'Confesso: essa tensão daria um ótimo trailer.'],
    'Pressão não me afeta, querido. Já gravei pendurada num helicóptero.',
    'Porta com porta e meu coração a mil. Isso, sim, é cinema de verdade. 🔥',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Podem estender o tapete vermelho na linha de chegada.'],
    '{gap} de vantagem na reta final. Exatamente como no roteiro. ✨',
    [['Já estou ensaiando o sorriso para a foto.', 'Já escolhi o ângulo para a foto da chegada.'], 'Até já, {player}.'],
    'Querido, foi uma ótima participação especial. Obrigada.',
    ['Reta final.', 'Sobe a música, entram os créditos. Eu adoro esta parte.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Olha só isso, {player}.', 'Duas rodas, sem dublê, sem cabo de segurança. 🎬'],
    'Com {gap} de vantagem, posso me dar ao luxo de uma cena de ação.',
    [['Câmera lenta, por favor.', 'Close, por favor.'], 'Carro inclinado, cabelo ao vento, pose impecável.'],
    ['{gap} de folga e {left} até o fim.', 'Tempo suficiente para a cena mais perigosa do filme.'],
    'Tirei duas rodas do chão. Os produtores teriam um infarto. Eu adoro.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Freei doze metros depois de você.', 'Cena de perseguição sem efeito especial, querido. ✨'],
    'Saí do seu vácuo no ponto exato, como ensaiamos. Ah, você não ensaiou?',
    [['Ultrapassagem na reta.', 'Passei na reta.'], 'Pé embaixo e cabelo ao vento. Que plano!'],
    ['{player}, seu traçado deixou meio carro de espaço.', 'Para uma estrela de ação, sobrou.'],
    'Puro motor na saída da curva e você virou figurante. Corta! 🎬',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, querido.', 'Uma derrapagem que nenhum dublê faria melhor.'],
    'Um drift sem dublê, sem cabo, sem rede. Só eu e o asfalto. Delícia. 🔥',
    [['Contornei por fora.', 'Entrei por fora.'], 'Deslizando de lado, como numa cena de abertura. 🦢'],
    ['Contraesterço suave, querido.', 'O diretor de fotografia pediria mais uma tomada só pelo prazer.'],
    'Entrei de lado, saí na frente, e a fumaça ficou para o seu close.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, querido.', 'Sem dublê. A seguradora do estúdio que não saiba.'],
    'Duas rodas no ar, duas no chão e você atrás. Que enquadramento! 🎬',
    [['Centro de gravidade calculado.', 'Equilíbrio de dublê.'], 'Te passei inclinada, {player}, e nem borrei o batom.'],
    'Ultrapassagem sobre duas rodas: nota dez da crítica, nota dez do público.',
    ['Desculpe a exibição.', 'Passar empinada era a única forma de caber naquele quadro.'],
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Você me passou na reta.', 'Mais potência, querido, mas nenhum carisma.'],
    'Freada tardia, querido. Arriscado. Funcionou. Quase uma cena minha.',
    [['Hm.', 'Curioso.'], 'Você saiu do meu vácuo no ponto exato.', 'Quem dirigiu essa cena?'],
    ['{player}, sua velocidade foi superior à minha.', 'Aproveite. Não vai ter continuação.'],
    'Passou no grip, limpinho. Eu daria o papel para você. De coadjuvante.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Você me passou de lado.', 'Agora meu branco de fábrica tem cheiro de pneu. Vou cobrar do estúdio.'],
    'Um drift na minha frente? Teatral. Exagerado. Eu teria escalado você.',
    [['Ângulo exagerado.', 'Ângulo excessivo.'], 'Derrapada bonita, querido, mas a câmera prefere o meu perfil.'],
    ['{player}, você passou deslizando.', 'Roubou a cena na minha própria estreia.'],
    'Contraesterço tardio e ainda assim me passou. Que cena! Odiei. Amei.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Você me passou em duas rodas.', 'Essa cena era minha, querido. Estava no meu contrato.'],
    'Inclinado daquele jeito? Imprudente, querido. E cinematográfico.',
    [['Oh, céus.', 'Céus.'], 'Duas rodas no chão e você ainda achou espaço. Quem é o seu dublê?'],
    ['Querido, você roubou meu número.', 'Passar empinado é a minha cena assinada.'],
    'Sobre duas rodas, por dentro, a dez centímetros. Insolente. Digno de estatueta.',
  ],
};
