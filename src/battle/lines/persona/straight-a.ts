/**
 * STRAIGHT A: Shun Kagami, class representative and top student at Colégio Hamakaze, navy Trueno the colour of his
 * blazer. Polite, formal and a little smug: grades, report card, rules and regulations, homework, the hour he must be
 * home and the mother who checks his planner. Pushes his glasses up with one finger, panics the moment anything leaves
 * the plan and secretly loves the rush. Calls the player "colega". Every line of STRAIGHT A (R340): see
 * src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Tirei dez em todas as provas. Você é só mais uma.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Boa noite, colega. Tirei dez em todas as provas deste bimestre. Esta corrida é só mais uma avaliação.',
    ['Antes de começar, {player}:', 'li o regulamento inteiro. Duas vezes. Sugiro que você faça o mesmo.', '*empurra os óculos com o dedo*'],
    'Minha mãe confere minha agenda às onze. Hoje está escrito "estudo em grupo". Tecnicamente, não é mentira.',
    ['Sou o representante de turma.', 'Represento a ordem, a pontualidade e, em alguns minutos, a sua derrota.'],
    'Terminei a lição de casa de amanhã e a de depois de amanhã. Tenho a noite livre para te ensinar, colega.',
    [['Colega, regra número um:', 'Primeira regra, colega:'], 'não se chega atrasado. Regra número dois: não se chega em segundo.'],
    'O Ryuji disse que vinha torcer. Pedi que não viesse. Torcida desorganizada me tira a concentração.',
    ['Meu boletim não tem nota abaixo de nove e meio.', 'Não vai ser você, {player}, que vai estragar essa média.'],
    'Planejei esta corrida em três etapas, com margem de erro. Por favor, colega, não saia do planejado.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Colega! Isso é falta grave. Está no regulamento, página doze, terceiro parágrafo.',
    'Nota zero em controle de veículo. Sinto muito, mas eu não arredondo notas.',
    'Isso não estava no planejamento... Você está bem? Responda de forma objetiva, por favor.',
    '*empurra os óculos* Previsível. Eu anotei esse risco na minha agenda ontem à noite.',
    'Reprovado em curva. Recuperação na semana que vem, colega. Traga caderno.',
    'Se fosse prova, eu daria meio ponto pela coragem. Só meio. Regras são regras.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Vitória conforme o planejado. No meu boletim particular: dez. O seu, colega? Sete e meio. Boa tentativa.',
    'Ganhei e ainda chego em casa antes das onze. Minha mãe nunca vai saber. Obrigado pela aula prática, colega.',
    '*empurra os óculos* Como previsto. Mas confesso: meu coração ainda está acelerado. Não conte isso pra turma.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Perdi? Isso não estava em nenhum dos três planos. Preciso revisar a matéria. Parabéns, colega. Foi uma aula.',
    'Primeiro nove da minha vida. Minha mãe não pode saber. Mas admito, colega: foi a noite mais divertida do bimestre.',
    'Você quebrou várias regras não escritas e mesmo assim ganhou. Vou estudar isso. Revanche na sexta, depois da prova.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    ['Largada dentro do tempo regulamentar.', 'Anoto na agenda: largada, dez com louvor.'],
    'Saí primeiro. Exatamente como estava escrito no meu planejamento, colega.',
    [['*empurra os óculos*', '*ajeita os óculos*'], 'Largada perfeita. Pode copiar, colega. Desta vez eu deixo.'],
    'Largar bem é como chegar cedo na aula: o resto do dia fica mais fácil.',
    ['Primeira etapa concluída, {player}.', 'Faltam duas. E você ainda nem começou a primeira.'],
    'Que largada! Quer dizer... largada adequada. Nada de mais. Tudo sob controle.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem, colega.', 'Isso equivale a um dez. Talvez um dez e meio, se existisse.'],
    'Faltam {left}. Já posso começar a revisar a matéria de amanhã de cabeça.',
    [['Retrovisor vazio.', 'Ninguém no retrovisor.'], 'Igual à sala quando eu chego: sempre o primeiro.'],
    'Representante de turma lidera. É literalmente a descrição do cargo, {player}.',
    ['Colega, uma dica de estudo:', 'revise as curvas em casa. Você está {gap} atrás de onde deveria.'],
    'Faltam {left}. Assim eu chego em casa vinte minutos antes das onze.',
    ['{gap}...', 'Uma margem confortável. Eu gosto de margens confortáveis.'],
    'Daria pra ditar a matéria daqui. Você ia anotar tudo, colega, de tão longe.',
    ['A Kiara me perguntou se eu ia pegar leve.', 'Eu disse que não está no regulamento. E não está.'],
    'Estou tão à frente que dá pra corrigir sua prova antes do fim, {player}.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Isso não estava no planejamento. Calma, Shun. Plano B. Sempre há um plano B.',
    ['{gap} atrás?', '*empurra os óculos* Só um desvio temporário na média.'],
    'Faltam {left}. Dá para uma recuperação. Eu nunca fiquei de recuperação, aliás.',
    ['Colega, você está passando do limite do razoável.', 'Mas não do regulamento. Infelizmente.'],
    'Uma nota baixa não define um boletim. Repito isso pra mim mesmo. Agora.',
    [['Plano A falhou.', 'Esquece o plano A.'], 'Plano B: te alcançar em silêncio e fingir que estava previsto.'],
    ['Faltam {left}, {player}.', 'Meu coração está batendo forte. Isso é... estranho. E bom?'],
    'Minha mãe diria que estou fora do horário. Eu digo que estou fora do plano.',
    'Tô {gap} atrás. Quer dizer, estou. Até a gramática treme quando perco, colega.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Curiosidade, colega:', 'sou representante de turma desde o primeiro ano. Sem nenhuma eleição contestada.'],
    'Minha mãe confere a agenda toda noite. Hoje escrevi "biblioteca". De curvas.',
    ['O Daichi trouxe onigiri pra mim hoje.', 'Eu corrigi a lição dele em troca. Acordo justo.'],
    'O Tayo entregou o trabalho com marca de pneu na capa. Inaceitável. E criativo.',
    ['Regra que eu sigo sempre:', 'lição de casa antes de qualquer coisa. Até antes de corrida.'],
    'Faltam {left}. Dá tempo de explicar a regra do uniforme. Não quer? Ok.',
    ['A Kiara diz que eu levo tudo a sério demais.', 'Eu discordo. Formalmente. Por escrito.'],
    'O Ryuji grita no corredor e eu anoto. Ele grita mais. Eu anoto mais. Funciona.',
    [['Pergunta, {player}:', 'Uma pergunta, colega:'], 'você faz a lição na hora ou deixa pra última hora? Seja honesto.'],
    'Meu Trueno é azul-marinho para combinar com o blazer. Organização é estética.',
    ['Confissão:', 'eu gosto disso. Da velocidade. Não conta pra ninguém. Muito menos pra minha mãe.'],
    'Tenho prova de química amanhã. Já estudei. Revisei. E revisei a revisão.',
    ['Hoje no colégio teve simulado.', 'Fui o primeiro a entregar. Nota máxima. Só pra você saber.'],
    'Passo a limpo minhas anotações de corrida toda noite. Com caneta de três cores.',
    ['Ainda faltam {left}.', 'Se você estudasse as curvas como eu estudo, seria um oponente. Quase.'],
    '*empurra os óculos* Desculpe, é um tique. Aparece quando ganho. Ou nervoso.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Com licença, colega.', 'Ultrapassagem pela esquerda, conforme o regulamento.'],
    'Passei. Anote na sua agenda: hoje, aula com o representante.',
    [['Com licença, {player}.', 'Licença, {player}.'], 'Você estava ocupando o meu lugar. O primeiro.'],
    'Passei de forma limpa. Sem toque, sem pressa, sem erro. Nota dez.',
    ['Desculpe, colega.', 'Mas a regra diz que o mais rápido vai na frente. Não fui eu que fiz a regra.'],
    'Te passei, {player}. Agora o boletim volta ao normal.',
    'Ultrapassagem executada. Planejamento retomado. Respira, Shun.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Isso... não estava no plano.', 'Colega, você me tirou do roteiro.'],
    'Você me passou? Tudo bem. Vou considerar como a questão difícil da prova.',
    [['Inaceitável.', 'Não admito.'], 'Quer dizer: bela ultrapassagem. Mas inaceitável.'],
    ['{player}, isso é contra as regras?', 'Eu checaria o regulamento, mas estou ocupado dirigindo.'],
    'Calma. Uma nota baixa no meio do bimestre. Ainda dá pra fechar com nove.',
    'Fui ultrapassado. Vou escrever isso cem vezes no caderno para aprender.',
    ['Que ousadia, colega.', 'Meu coração disparou. De raiva. Só de raiva. Talvez.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Isso não estava no planejamento!', 'Plano C. Existe plano C? Agora existe.'],
    'Bati. Vou ter que explicar o arranhão como "acidente na biblioteca". Péssimo.',
    [['Erro meu.', 'Falha minha.'], 'Meu primeiro erro do ano. Vou anotar com caneta vermelha.'],
    '*óculos tortos* Ninguém viu isso. Principalmente você, colega.',
    ['Colega, não conta pra turma.', 'Se a Kiara souber, eu vou ouvir disso até a formatura.'],
    'Infração minha. Eu mesmo me dou advertência. E uma suspensão de dez segundos.',
    'Meu histórico estava limpo, {player}. Estava. Até agora.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Colega! Isso é contato proibido!', 'Regulamento, artigo quinto. Você leu? Claramente não.'],
    'Bateu em mim? Vou registrar isso por escrito. Em três vias.',
    [['Inadmissível!', 'Isso é inadmissível!'], 'O Trueno estava limpo. Encerado. Organizado. E agora?'],
    'Se ficar marca, minha mãe vai perguntar. E eu não sei mentir bem, {player}.',
    ['Que falta de educação!', 'No colégio isso dava ocorrência na secretaria.'],
    'Advertência verbal, colega. Na próxima, vai para a diretoria.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Peço desculpas, colega.', 'Foi um desvio de trajetória. Não vai se repetir.'],
    'Encostei em você? Isso não está no meu planejamento. Revisando agora.',
    [['Perdão, {player}.', 'Desculpe, {player}.'], 'Considere um lembrete: o representante passa primeiro.'],
    'Foi um toque técnico. Juridicamente, quase um carinho, colega.',
    'Desculpe! Minha mão tremeu. É a adrenalina. Eu nunca senti isso estudando.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Colega, mantenha a distância regulamentar.', 'Ou não. Isso também é... interessante.'],
    'Faltam {left} e você colado em mim. Você colava nas provas também?',
    [['Lado a lado.', 'Porta com porta.'], 'Igual na chamada. E eu sempre respondo primeiro.'],
    'Tão perto que eu poderia corrigir sua postura no volante, {player}.',
    ['Faltam {left}.', 'Coração acelerado. Isso não é proibido, é? Verifiquei. Não é.'],
    'Disputa apertada. Gosto. Quer dizer, tolero. Tolero muito.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}, colega.', 'A prova está quase no fim. E eu já sei a minha nota.'],
    'Reta final. Vou chegar em casa antes das onze, com vitória na agenda.',
    ['{gap} de vantagem.', 'Prova entregue antes do sinal tocar, {player}.'],
    'Último trecho. Aprovado com louvor. Sem recuperação.',
    [['Quase lá.', 'Última etapa.'], 'Já estou escrevendo "vitória" na agenda. Com letra caprichada.'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} na frente.', 'Margem para um teste prático: duas rodas. Para fins didáticos.'],
    'Não está proibido no regulamento. Verifiquei. Então: duas rodas, colega.',
    [['Só uma vez.', 'Só desta vez.'], 'Duas rodas. Pela ciência. Minha mãe não precisa saber.'],
    ['Faltam {left}.', 'Tempo para um crédito extra: o Trueno sobre duas rodas!'],
    'Duas rodas no ar e eu... rindo? Representante não ri. Mas eu tô rindo, {player}!',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta, colega.', 'Freada no ponto exato, como estudei no caderno.'],
    'Seu vácuo foi muito útil. Obrigado pela colaboração no trabalho em grupo.',
    [['Freei no último ponto permitido.', 'Freada no limite do regulamento.'], 'Nem um metro além.'],
    ['Traçado limpo, {player}.', 'Igual à minha letra: sem rasura.'],
    'Mais velocidade na saída da curva. Estudei isso a semana inteira. Funcionou.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado, colega.', 'Controlado. Tudo controlado. Mais ou menos.'],
    'Derrapada calculada. Não sei se o regulamento permite, mas foi lindo.',
    [['Contraesterço na medida.', 'Contraesterço preciso.'], 'Nota dez em técnica, {player}.'],
    ['Fumaça no seu para-brisa, colega.', 'Peço desculpas pela visibilidade reduzida.'],
    'Um drift fora do planejado. E eu adorei. Não conta pra minha mãe.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas, colega.', 'Não está no regulamento. Também não está proibido.'],
    'Inclinado, porém organizado. Assim que se passa, {player}.',
    [['Em duas rodas.', 'Sobre duas rodas.'], 'Isso vale nota extra? Deveria valer.'],
    ['O Trueno empinado e eu passando.', 'Meu coração está em duas rodas também.'],
    'Duas rodas, ultrapassagem limpa, óculos no lugar. Tudo em ordem.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?', 'Seu motor é mais forte. Isso não é mérito, é ficha técnica.'],
    'Pegou meu vácuo, colega. Isso é colar na prova, sabia?',
    [['Que freada tardia.', 'Freada tardia demais, colega.'], 'Arriscado. Irresponsável. Eficiente. Odeio admitir.'],
    ['Pisou no acelerador antes da hora, {player}.', 'Ousado. Vou estudar isso em casa.'],
    'Velocidade superior na reta. Anotado. Corrigido na próxima.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Isso é exibicionismo. Bem executado, mas exibicionismo.'],
    'Derrapando na minha frente, colega? Vou anotar como desordem.',
    [['Que fumaça!', 'Quanta fumaça!'], 'Meus óculos embaçaram. Isso é falta, {player}.'],
    ['Me passou deslizando.', 'Não tem isso no caderno. Vou ter que acrescentar.'],
    'Um drift desses na frente do representante. Que audácia.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Duas rodas?!', 'Colega, isso não está em nenhum regulamento que eu conheço!'],
    'Me passou inclinado. Vou consultar as regras quando chegar em casa.',
    [['Empinado?!', 'Carro empinado?!'], 'Isso não cai na prova, {player}! Não é justo!'],
    ['Você passou sobre duas rodas.', 'E eu, que estudei tanto, só com quatro.'],
    'Carro de pé me ultrapassando. Ninguém da turma vai acreditar.',
  ],
};
