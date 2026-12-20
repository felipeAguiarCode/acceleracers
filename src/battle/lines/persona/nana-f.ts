/** NANA F.: a doctor and mad scientist who treats the race as an experiment and the player as her cobaia. Excited, eccentric, clinical and a little alarming. Every line of NANA F. (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts. */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Hipótese: você é rápido. Vamos testar, minha cobaia favorita! 🧪';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    ['Experimento nº 47, dia 1.', 'Cobaia: {player}. Hipótese: vai perder. Vamos coletar os dados! 🧪'],
    'Jaleco passado, eletrodos no volante e um acerto experimental no Alpine. Que comece o experimento!',
    ['Olá, cobaia!', 'Suas pupilas já estão dilatadas daqui. Fascinante! Fufufu 🔬'],
    'Diagnóstico pré-corrida: ansiedade leve e excesso de confiança. Prescrição: uma derrota rápida!',
    ['{player}, relaxa o braço.', 'Preciso medir sua frequência cardíaca em repouso antes de disparar ela. Fufufu'],
    'Montei um laboratório no porta-malas do Alpine. Cabos, gráficos e um pouco de fumaça. Tudo normal!',
    'O protótipo está pronto! Se o motor explodir, foi por amor à ciência. Não vai explodir. Provavelmente!',
    ['Prancheta na mão.', 'Cronômetro zerado.', 'Cobaia na largada. Perfeito! 📋'],
    'Assine aqui o termo de consentimento, cobaia. Letras miúdas? Detalhe científico! Fufufu',
    'Sou médica, posso afirmar com propriedade: essa corrida vai acelerar seu coração. Fufufu!',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'EUREKA! Impacto lateral registrado! Dados fascinantes, cobaia! Faz de novo?',
    'Fufufu! Anotado: guard-rail 1, cobaia 0. Hipótese confirmada!',
    'Diagnóstico: excesso de pressa e falta de freio. Prescrição: repouso no acostamento!',
    'Que pico de adrenalina! Queria tanto ter os eletrodos em você agora!',
    'Fascinante! Você reproduziu o erro exatamente como no meu modelo! Fufufu!',
    'Calma, sou médica! Respira, conta até três e acelera. Pronto, receita aviada!',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Experimento concluído com sucesso! Hipótese confirmada: a cobaia perde. Volte semana que vem pro retorno! Fufufu!',
    'Eureka! O turbo experimental funcionou e a cobaia sobreviveu! Dupla vitória da ciência! Obrigada pelos dados! 🧪',
    'Laudo final: ótima cobaia. Prescrição: duas voltas e um rail a cada 8 horas. Retorno em uma semana!',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Hipótese refutada?! FASCINANTE! Perder pra você é o dado mais interessante do ano! Preciso repetir o experimento!',
    'Fufufu... a cobaia superou a cientista. Vou refazer o protótipo inteiro hoje à noite. Que delícia de problema!',
    'Resultado inesperado! Anotei tudo. Na próxima, o Alpine volta com um acerto ainda mais experimental. Avisada está! 🧪',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Tempo de reação: 0,12 s. Excelente! O protótipo largou perfeito! 🧪',
    ['Largada registrada!', 'Seu atraso também, cobaia. Anotado com carinho 📋'],
    [['Eureka!', 'Funcionou!'], 'O turbo experimental não explodiu na largada! Fufufu'],
    ['{player}, você hesitou.', 'Suas pupilas dilataram 0,3 segundo atrasadas. Fascinante!'],
    'Aceleração inicial dentro da curva prevista. A cobaia, fora dela!',
    'Largada nº 47 do experimento: perfeita. As outras 46... sem comentários. Fufufu',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Distância da cobaia: {gap}.', 'Anotando no gráfico... a curva só sobe! Fufufu 📈'],
    'Faltam {left} e o grupo controle já está perdendo. O grupo controle é você!',
    [['Resultado parcial:', 'Dado preliminar:'], 'cobaia {gap} atrás e nenhum sinal de reação'],
    ['{player}, está tudo bem aí?', 'Seu pulso parece fraco daqui. Quer um soro de glicose? 🧪'],
    'Hipótese: a cobaia freia cedo demais. Confirmada pela 12ª vez seguida. Fufufu',
    ['Tanta vantagem...', 'já posso começar a escrever o artigo científico!'],
    'Abri {gap}! O turbo experimental está fazendo um barulhinho estranho. Lindo!',
    ['Nota de laboratório:', 'cobaia se afastando do retrovisor em ritmo constante', 'fascinante 🔬'],
    'Daqui eu vejo seu traçado em câmera lenta. Excelente amostra de erros!',
    ['Diagnóstico à distância:', 'cansaço no pé direito. Prescrição: mais acelerador! Fufufu'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Interessante! A cobaia fugiu do laboratório! Calma, vou recapturar!',
    ['{gap} de desvantagem?', 'Variável inesperada! Anotando tudo! 📋'],
    [['Faltam {left}.', 'Restam {left}.'], 'Tempo de sobra pra fase dois do experimento! Fufufu'],
    ['Atenção, cobaia:', 'ativando o acerto experimental', 'se sair fumaça roxa, é normal'],
    'Estou atrás de propósito. Preciso observar seu traçado de perto. Pela ciência!',
    ['Hipótese refutada?', 'Não! Só estou ajustando a dosagem do turbo! Fufufu'],
    'Seu escapamento faz um ruído fascinante. Freia um pouquinho pra eu medir?',
    ['{player}, sua frequência deve estar alta', 'Aproveita. A fase dois vai subir ela mais ainda!'],
    'Atrás por {gap}... Que reviravolta deliciosa pro meu relatório! 🔬',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Curiosidade médica:', 'seu coração deve bater uns 160 agora', 'o meu, 72. Fufufu 🩺'],
    'Esqueci o jaleco. Estou de avental de churrasco. A ciência não liga!',
    ['{player}, pergunta rápida:', 'você doaria seu volante pra ciência? Depois da corrida, claro!'],
    'Os eletrodos no volante registram nervosismo. Ah, não, são os meus! Fufufu',
    ['Faltam {left}.', 'O soro de glicose está pendurado no retrovisor. Hidratação primeiro!'],
    'Meu gato se chama Cobaia nº 1. Você é a Cobaia nº 2. É uma honra, viu?',
    ['Anotação 112:', 'o Alpine azul absorve calor', 'o acerto experimental também. Hmm 🔥'],
    'Plantão de madrugada, corrida de noite. Dormir? Hipótese ainda não testada!',
    ['Hipótese do dia:', 'quem corre de jaleco é 4% mais rápido', 'ainda estou coletando dados'],
    'Instalei um protótipo de buzina que toca "eureka". Ainda não testei. Quer ouvir?',
    ['Pergunta clínica:', 'quando foi a última vez que você dormiu oito horas, {player}?', 'Imaginei. Fufufu'],
    'Uma geladeira pra amostras, outra pra pudim. Quase nunca confundo! Fufufu',
    ['Momento eureka!', 'E se eu puser eletrodos nos pneus...', '...não. Anota pra depois. 📋'],
    'Seu estilo de pilotagem daria uma tese de doutorado. Sobre erros, mas daria!',
    ['{player}, pisca duas vezes', 'se estiver sentindo a adrenalina', 'brincadeira, olha pra pista! Fufufu'],
    'Fufufu... eu rio sozinha no laboratório. Hoje rio sozinha no Alpine. Progresso!',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    [['Ultrapassagem registrada!', 'Passagem confirmada!'], 'Cobaia, agora você é o grupo de trás! 📋'],
    'Passei! Exatamente onde o meu modelo previu. A ciência é linda, né?',
    ['{player}, você piscou.', 'Na ciência, piscar custa uma posição. Fufufu'],
    'Eureka! A cobaia saiu da frente igual ratinho de laboratório assustado! Fufufu',
    ['Teste de ultrapassagem nº 3:', 'sucesso!', 'os nº 1 e 2 não existem oficialmente'],
    'Passei por você e medi seu susto. Pico de adrenalina lindo! Obrigada!',
    ['Fase dois do experimento:', 'deixar a cobaia olhando o Alpine azul pela frente 🔬'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Oh!', 'A cobaia reagiu!', 'Fascinante! Preciso anotar isso agora! 📋'],
    'Você passou?! Variável não prevista! Que delícia de dado novo!',
    [['Hm...', 'Hmmm...'], 'desvio no modelo. Nada que um ajuste no protótipo não resolva'],
    ['{player}, cuidado', 'sua adrenalina tá tão alta que dá pra medir daqui!'],
    'Interessante... a cobaia aprendeu! Comportamento adaptativo ao vivo! Fufufu',
    ['Me passou?', 'Ótimo! Agora observo sua linha de perto. Pela ciência!'],
    'Aproveita, cobaia. Euforia de liderança passa rápido. Clinicamente comprovado!',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Ai!', 'Colisão registrada!', 'Pelo menos o para-choque experimental aguentou! 🧪'],
    [['Erro de calibração!', 'Falha de calibração!'], 'o guard-rail não estava no meu modelo matemático!'],
    'Teste de resistência do chassi! Resultado: aguentou. Mais ou menos. Fufufu',
    ['{player}, não ria!', 'É ciência!', 'A ciência às vezes bate no guard-rail 🧪'],
    'Autodiagnóstico: pupilas ok, pulso ok, Alpine amassadinho. Segue o experimento!',
    ['Eita!', 'Esse carro do trânsito não assinou o termo de consentimento!'],
    'Nota mental: não anotar e dirigir ao mesmo tempo. Anotado. Opa...',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei!', 'Você bateu no meu laboratório móvel!', 'Os tubos de ensaio! 😱'],
    [['Contato registrado!', 'Impacto registrado!'], 'Cobaia agressiva. Vou aumentar a dosagem de turbo!'],
    '{player}! Falta de coordenação motora. Quer que eu examine seus reflexos?',
    ['Hmmm.', 'Comportamento hostil da cobaia.', 'Fascinante! E irritante. Mas fascinante! 📋'],
    'Você amassou o Alpine! Esse protótipo vale mais que três anos de pesquisa!',
    ['Batida anotada no prontuário.', 'No seu prontuário, cobaia. O meu tá limpinho.'],
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Ops!', 'Teste de colisão não autorizado... por você. Por mim, autorizado! Fufufu'],
    'Desculpa, cobaia! Precisava medir seu reflexo de susto. Medi: lindo!',
    [['Perdão, {player}!', 'Foi mal, {player}!'], 'O turbo experimental puxou pro lado sozinho. Dado novo!'],
    ['Encostei?', 'Toque leve. Coleta de amostra de tinta. Pela ciência! 🧪'],
    'Isso foi um teste de impacto controlado. Controlado por mim, claro. Fufufu!',
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado!', 'Que frequência cardíaca deliciosa você deve ter agora! 🩺'],
    [['Faltam {left}.', 'Restam {left}.'], 'Condições perfeitas pro teste final de pressão!'],
    'Tão perto que dá pra ver suas pupilas dilatadas, {player}. Fascinante!',
    ['Não se mexe!', 'Estou tentando medir seu pulso pela janela! Fufufu'],
    'Porta com porta! Duas cobaias sob estresse máximo, eu incluída! Que dados!',
    ['Anotação rápida:', 'cobaia colada, tremendo no volante, 100% interessante 📋'],
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Conclusão do experimento se aproximando! Fufufu 🧪'],
    '{gap} de vantagem na reta final. Hipótese praticamente confirmada!',
    [['Preparando o laudo...', 'Redigindo o laudo...'], 'Paciente {player}: derrota confirmada.'],
    'Últimos metros! Já estou escolhendo a capa do meu artigo científico!',
    ['Eureka iminente!', 'Chegada em {left}. Sem efeitos colaterais pra mim!'],
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Demonstração prática!', 'Drift com ângulo calculado a 37 graus! 🔬'],
    'Com {gap} de folga, posso testar o protótipo de lado. Fufufu!',
    [['Experimento paralelo:', 'Teste extra:'], 'derrapagem com o acerto experimental ligado!'],
    'Faltam {left}. Tempo de sobra pra coletar dados de fumaça de pneu!',
    ['{player}, observe e anote:', 'contraesterço, fumaça, eureka! Fufufu'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta!', 'Potência do acerto experimental: confirmada! 🧪'],
    'Seu vácuo foi útil, cobaia! Aerodinâmica aplicada. Obrigada pelos dados!',
    [['Freei 12 metros depois!', 'Freei mais tarde que você!'], 'Medido e registrado. Fufufu'],
    ['{player}, curiosidade:', 'você trocou de marcha 0,2 s atrasado. Eu não. Por isso passei!'],
    'Pé embaixo e giro no limite! O protótipo aguentou! Eureka! 🔬',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Passei de lado!', 'Ângulo de derrapagem perfeito. Anotado! 📋'],
    'Drift de laboratório: calculado, executado, passei! Fufufu',
    [['Fumaça!', 'Quanta fumaça!'], 'Não inale, cobaia. Recomendação médica! 🧪'],
    ['{player}, observou?', 'Te passei deslizando e medindo seu espanto!'],
    'Contraesterço calculado em milissegundos! A cobaia ficou pra trás! Eureka!',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas!', 'Teste de equilíbrio do protótipo: aprovado! 🧪'],
    'Alpine inclinado passando a cobaia! Física aplicada, fufufu!',
    [['Experimento inédito!', 'Teste inédito!'], 'Ultrapassagem sobre duas rodas! Anotando!'],
    ['{player}, viu o carro de pé?', 'Centro de gravidade calculado à mão! 📋'],
    'Duas rodas no chão e minha frequência cardíaca em 72! Isso é controle!',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta?!', 'Seu motor tem mais cavalos do que meus cálculos previam!'],
    'Usou meu vácuo! A aerodinâmica trabalhando contra a cientista! Fascinante!',
    [['Que freada!', 'Freada tardia!'], 'Coragem clínica ou falta de juízo? Preciso de mais dados!'],
    ['{player}, sua aceleração', 'acabou de refutar minha hipótese! 📋'],
    'Pé embaixo, sem medo! Diagnóstico: excesso de adrenalina. Invejável!',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado!', 'Que ângulo! Posso medir com transferidor depois?'],
    'Você derrapou e me passou! Dado tão bom que dá vontade de chorar! Fufufu',
    [['Que drift!', 'Drift lindo!'], 'Vou estudar a fumaça desse pneu no microscópio!'],
    ['{player}, passou deslizando', 'e eu esqueci de anotar! Repete?!'],
    'Contraesterço desses merece estudo clínico! Se voluntaria, cobaia?',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Duas rodas?!', 'Isso desafia três leis da física e uma da medicina!'],
    'Carro inclinado me passando! Preciso refazer meus cálculos de gravidade!',
    [['Eureka!', 'Fascinante!'], 'A cobaia passou sobre duas rodas!'],
    ['Passou empinado?', 'Diagnóstico: coragem crônica. Sem cura conhecida! 🩺'],
    ['{player}, em duas rodas', 'sua adrenalina deve estar no teto. Que inveja científica!'],
  ],
};
