/** Lines of the S rivals, the masked pair and the boss (R228–R233): see src/battle/lines.ts. */
import type { BaseLines } from '../lines';

export const LINES_SX: Record<string, BaseLines> = {
  // The theorist: hypotheses, physics and lessons.
  'akira-akimoto': {
    intro: [
      'A teoria eu já tenho. Hoje é a prática.',
      'Hipótese: você vai frear cedo demais na terceira curva. Vamos testar.',
      'Escrevi uma tese sobre traçado. Você vai ser o estudo de caso.',
      'A física não perdoa. Eu também não.',
      'Tudo o que acontece na estrada tem explicação. Inclusive a sua derrota.',
      'Observe com atenção. Isto é uma aula prática.',
    ],
    crash: [
      'Inércia, atrito, ego. Nessa ordem.',
      'Hipótese confirmada: você freou tarde.',
      'Interessante. A teoria dizia que você aguentaria mais.',
      'Aula número um: o guard-rail tem massa praticamente infinita.',
      'Hm. Vou usar isso como exemplo do que não fazer.',
      'Conservação de energia: toda a sua acabou de ir pro guard-rail.',
    ],
    dominant: ['Experimento concluído antes do previsto.', 'Você está a uma distância que a física chama de irrelevante.'],
    launch: ['Coeficiente de atrito ideal. Obrigado, asfalto.', 'Teoria aplicada com sucesso.'],
    chat: [
      ['Sabia que o vácuo reduz o arrasto em até 30%?', 'Pode tentar. Não vai adiantar.'],
      ['Anotando seu ponto de frenagem.', 'Fascinante. Errado, mas fascinante.'],
      'Pergunta: você já leu algo sobre transferência de carga?',
    ],
    behind: ['Dados insuficientes. Ainda.', 'A curva da sua vantagem já começou a cair.'],
    won: [
      'Teoria e prática alinhadas. Obrigado pela participação no experimento. Volte quando quiser repetir.',
      'Resultado esperado. Mas você tem potencial. Estude e volte; eu reviso sua próxima tentativa.',
      'Conclusão: sua linha precisa de ajuste. Recomendo um retorno para nova amostra.',
    ],
    lost: [
      'Fascinante... A teoria estava errada. Vou reescrevê-la, com você como referência.',
      'Você foi uma variável que eu não previ. Isso é raro. Revanche, para confirmar.',
      'Hm. Na prática, a teoria é outra. Parabéns. Até o próximo experimento.',
    ],
  },
  // The first mask: cryptic and bare.
  'no-name': {
    intro: [
      'Nome não importa. Só a linha de chegada.',
      'Você venceu todos. Agora vem o que não tem nome.',
      'Não pergunte quem eu sou. Pergunte se você aguenta.',
      'Uma máscara não tem medo.',
      'Silêncio. A estrada fala por mim.',
      'Corra. É só o que existe.',
    ],
    crash: [
      'Esqueça seu nome também.',
      '...Ruído.',
      'A estrada não perdoa quem tem nome.',
      'Levante. Ou não. Tanto faz.',
      'O silêncio seria melhor que isso.',
      'É assim que se esquece alguém.',
    ],
    dominant: ['...', 'sem nome. sem rival.'],
    launch: ['sem pressa. só rápido.', '...'],
    chat: ['você ainda lembra do seu nome?', 'a máscara não sua.', 'siga a linha.'],
    behind: ['deixe.', 'eu vejo você.'],
    won: [
      'Sem nome, sem rosto, sem derrota. Volte quando souber por que corre.',
      'Fim. Você correu bem. A máscara lembra.',
      'Você chegou longe. Mas a última luz não é sua. Ainda.',
    ],
    lost: [
      '...Interessante. Talvez você mereça um nome. Vá. Ela está esperando.',
      'A máscara caiu um pouco. Não por muito tempo.',
      'Você venceu o que não tem nome. O resto não vai ser tão gentil.',
    ],
  },
  // The second mask: a cat that plays with its prey.
  'unknown-girl': {
    intro: [
      'Miau. Tchau.',
      'Sete vidas. Você só tem uma. Hihi.',
      'Gato preto cruzou seu caminho? Era eu, a duzentos por hora.',
      'Vou brincar com você igual novelo de lã.',
      'Minhas garras estão afiadas. Meus pneus também.',
      'Ronronando de felicidade. Você parece uma presa divertida.',
    ],
    crash: [
      'Miau! Caiu de pé? Não... caiu de lado. Hihi.',
      'Gatos sempre caem de pé. Você não é gato, né?',
      'Ops! Gastou uma vida. Só tinha uma, coitado.',
      'Hihihi! Que barulhão! Me assustei... brincadeira.',
      'Vou lamber as patinhas enquanto você se recupera.',
      'Que pena. Eu queria brincar mais.',
    ],
    dominant: [['miau 🐾', 'cadê o ratinho? 🐭'], 'tô tão longe que já tirei um cochilo de gato 😼'],
    launch: ['pulo de gato 🐈', 'miaaau 😼'],
    chat: [['hihi', 'hihihi', 'nada não 😸'], 'você tem cheirinho de medo. ou de peixe.', ['vou te deixar ganhar um pouquinho', 'mentira 😹']],
    behind: ['deixo você na frente pra eu poder caçar 🐾', ['olha pra trás 👀', 'miau']],
    won: [
      'Miau! Você foi um brinquedo ótimo. Volta pra brincar de novo, tá? Tchau!',
      'Hihi. Sete vidas e eu só precisei de uma. Até a próxima, ratinho.',
      'Ronron... Que corrida gostosa. Me procura numa noite sem lua.',
    ],
    lost: [
      'Miau?! Perdi? Hmpf. Gato não gosta de perder. Revanche, já!',
      'Hihi... Você é mais rápido que um rato. Interessante. O chefe vai querer te ver.',
      'Gastei uma vida com você. Ainda tenho seis. Volta, que eu te espero.',
    ],
  },
  // The last boss: slow, grave, the last light of the road.
  'nameless-leader': {
    intro: [
      'Eles correm por mim. Eu corro pela última luz da estrada.',
      'Você derrotou os meus dois. Agora entende por que eu não tenho nome.',
      'Toda estrada tem um fim. Eu sou o fim desta.',
      'Muitos chegaram até aqui. Nenhum passou da última luz.',
      'Não vim correr com você. Vim ver se você merece a estrada.',
      'A noite inteira esperou por esta corrida. Não a decepcione.',
    ],
    crash: [
      'Então este é o piloto que venceu todos? Decepcionante.',
      'A última luz não espera por quem tropeça.',
      'Levante-se. A noite ainda não acabou para você.',
      'Os meus dois ririam disso. Eu apenas observo.',
      'Hm. Talvez eu tenha superestimado você.',
      'A estrada está falando. Ela diz que você não pertence a ela.',
    ],
    dominant: ['A última luz se afasta de você.', ['Está vendo as minhas lanternas?', 'Guarde essa imagem.']],
    launch: ['Começou.', 'A noite me obedece.'],
    chat: [['Por que você corre?', 'Pense na resposta. Você vai precisar dela.'], 'Os meus dois estão assistindo.', 'A estrada está quieta esta noite. Só nós dois.'],
    behind: ['Paciência também é luz.', 'Aproveite a vista. Ela não dura.'],
    won: [
      'A última luz continua minha. Mas você chegou mais perto que todos. Volte. Estarei esperando.',
      'A estrada me escolheu mais uma vez. Treine. A noite tem paciência.',
      'Você correu como alguém que merece um nome. Ainda não o meu.',
    ],
    lost: [
      '...Então é você. A última luz da estrada agora é sua. Cuide bem dela.',
      'Depois de tantas noites... alguém passou. Corra outra vez comigo, quando quiser.',
      'Você mereceu. Os mascarados agora correm por você. Até a próxima noite.',
    ],
  },
};
