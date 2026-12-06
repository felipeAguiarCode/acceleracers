/** Pass lines of the S and X rivals by style (R259): see src/battle/lines.ts. */
import type { PassLines } from '../lines';

export const PASS_SX: Record<string, PassLines> = {
  // The theorist: physics for every pass, calm lessons; two wheels are his own experiment.
  'akira-akimoto': {
    passSpeed: [
      ['Arrasto menor no seu vácuo, saída antes da sua.', 'Aerodinâmica básica. Primeira lição.'],
      'Freada 4 metros depois da sua, traçado mais curto. Geometria, {player}.',
      [['Potência dividida por massa.', 'Relação peso-potência.'], 'Na reta, a física decide. Decidiu.'],
      ['Troquei de marcha no giro exato.', 'Você trocou no giro da esperança.'],
      'Passei no grip, sem escorregar um grau. Aderência é teoria aplicada.',
    ],
    passDrift: [
      ['Ângulo de deriva constante.', 'Passei de lado sem mudar a trajetória. Elegante.'],
      'Drift, para os leigos. Transferência de carga, para quem estudou.',
      [['Derrapagem controlada.', 'Derrapagem sob controle.'], 'O atrito é dinâmico, {player}. Sua posição também: atrás.'],
      ['Contraesterço proporcional ao ângulo.', 'Fórmula simples. Resultado: ultrapassagem.'],
      'Te passei deslizando. Atrito cinético a meu favor, como previsto.',
    ],
    passTwo: [
      ['Centro de massa deslocado.', 'Duas rodas no ar, duas no asfalto, e você atrás.'],
      'Em duas rodas, a fresta virou passagem. Questão de momento angular.',
      [['Equilíbrio dinâmico.', 'Equilíbrio instável, mas controlado.'], 'Passei inclinado, {player}. Anote o ângulo: 31 graus.'],
      ['Lição prática de estabilidade lateral:', 'como passar alguém sobre duas rodas.'],
      'Carro empinado, torque compensado. Experimento repetível. Por mim.',
    ],
    passedSpeed: [
      ['Você usou meu vácuo com eficiência.', 'Arrasto reduzido, saída limpa. Eu teria feito igual.'],
      'Freada mais tarde que a minha. Hipótese: coragem. Contra-hipótese: sorte.',
      [['Potência bem aplicada.', 'Aceleração bem aplicada.'], 'Mas a reta acaba, {player}. E a curva vem.'],
      ['Anotando:', 'velocidade de saída superior à minha.', 'Fascinante. Irritante, mas fascinante.'],
      'Na reta, massa e potência mandam. Seu carro venceu. Seu cérebro, veremos.',
    ],
    passedDrift: [
      ['Você passou de lado.', 'Ângulo excessivo, energia desperdiçada. E, ainda assim, funcionou.'],
      'Drift na minha frente. Transferência de carga mal feita e eficaz. Paradoxo.',
      [['Fumaça demais.', 'Fumaça desnecessária.'], 'Atrito convertido em calor e espetáculo. Pouca ciência, {player}.'],
      ['Derrapagem com contraesterço tardio.', 'Na teoria, você rodava.', 'Na prática, me passou.'],
      'Passou deslizando. Vou ter que revisar o capítulo sobre atrito cinético.',
    ],
    passedTwo: [
      ['Duas rodas?', 'Esse experimento é meu. Você copiou sem citar a fonte.'],
      'Carro inclinado, centro de massa no limite. Você não calculou nada, {player}.',
      [['Interessante.', 'Notável.'], 'Ultrapassagem sobre duas rodas. Vou exigir sua telemetria.'],
      ['Empinado na minha frente.', 'Equilíbrio sem teoria nenhuma.', 'A física às vezes favorece os ousados.'],
      'Em duas rodas, pela minha fresta. Estou tomando notas. Muitas.',
    ],
  },
  // The nameless one: lowercase, terse, cold; names, masks, silence and the line. Never shows off, even on two wheels.
  'no-name': {
    passSpeed: [
      'reta. motor. silêncio. você atrás.',
      ['freei depois de você.', 'nomes freiam cedo.'],
      [['seu vácuo me trouxe.', 'seu vácuo me puxou.'], 'agora carregue o meu.'],
      'pé embaixo. sem pensamento. passei.',
      'na reta não há onde esconder um nome, {player}.',
    ],
    passDrift: [
      'de lado. uma vez só. não se acostume.',
      ['fumaça.', 'é o que fica de quem passa.'],
      'derrapagem curta. o suficiente para você sumir.',
      [['drift?', 'ela chamaria de drift.'], 'eu chamo de linha.'],
      'deslizando, sem som. você só ouviu depois, {player}.',
    ],
    passTwo: [
      'duas rodas. só o necessário.',
      ['a fresta era estreita.', 'passei em duas rodas.', 'não foi exibição.'],
      'inclinado, em silêncio. você nem viu o rosto.',
      [['sobre duas rodas.', 'em duas rodas.'], 'e nenhum nome no caminho.'],
      'ela gosta disso. duas rodas. eu só uso.',
    ],
    passedSpeed: [
      'hm. a reta foi sua.',
      ['você freou mais tarde.', 'freada tarde também cobra.'],
      [['meu vácuo te serviu.', 'usou meu vácuo.'], 'não serve duas vezes.'],
      'motor contra motor, você venceu uma reta. só uma.',
      'pé embaixo, {player}. a pressa tem nome. o seu.',
    ],
    passedDrift: [
      'de lado. barulhento. como um nome.',
      ['fumaça na minha frente.', 'eu enxergo melhor no escuro.'],
      [['derrapou.', 'derrapando...'], 'e passou. hm.'],
      'drift. ela vai gostar de saber. eu não.',
      'você passou deslizando, {player}. a linha não desliza.',
    ],
    passedTwo: [
      'duas rodas. teatro.',
      ['inclinado.', 'você precisa que te vejam.', 'eu não.'],
      [['em duas rodas.', 'sobre duas rodas.'], 'a máscara não ri. quase.'],
      'ela anda em duas rodas. você aprendeu com quem?',
      'empinado na minha frente, {player}. o asfalto vai cobrar.',
    ],
  },
  // The cat girl: lowercase, purrs and hisses, plays with the "ratinho"; bursts of bubbles, cat emoji.
  'unknown-girl': {
    passSpeed: [
      ['pé embaixo, bigodes pra trás 😼', 'te passei na reta, ratinho'],
      'hoje foi no grip mesmo. pulo reto na presa 🐾',
      [['vruuum', 'vrum vrum'], 'saí do seu vácuo igual gata saindo da caixa 📦'],
      ['freei depois de você', 'gata não tem medo de curva 😸', 'só de pepino. já te contei 🥒'],
      'motor ronronando alto e você ficou pra trás, {player} 😹',
    ],
    passDrift: [
      ['de lado, de lado', 'igualzinho gata escorregando no piso encerado 😹', 'só que de propósito'],
      'drift de gata: rabinho pra fora, garras pra dentro 🐾 passei!',
      [['fumaça!', 'olha a fumaça!'], 'é pra você não ver minhas pegadas 😼'],
      'derrapei bem no seu focinho, ratinho. espirrou? 😸',
      ['hihi', 'passei deslizando de ladinho', 'gato faz isso no sofá o tempo todo 🐾'],
    ],
    passTwo: [
      ['em duas patinhas pelo cantinho', 'equilíbrio de gata no muro 😼'],
      'inclinada, ronronando e passando 😸 três coisas que gata faz muito bem',
      [['miau!', 'miau miau!'], 'duas rodas no chão, duas no céu 🌙 tchau, ratinho'],
      'sobre duas rodas, sem esforço nenhum. gata tem equilíbrio de sobra 🐾',
      ['empinadinha 😼', 'passei por cima da sua cautela, ratinho'],
    ],
    passedSpeed: [
      ['EI!', 'me passou na reta? que rato mais apressadinho 😾'],
      'usou meu vácuo?? isso é coisa de cachorro farejando rabo 😾',
      [['ah é?', 'ah, é assim?'], 'meu motor tava cochilando. não conta 😾'],
      ['freada tardia, ratinho?', 'atrevido. adoro presa atrevida 😼'],
      'pé embaixo bem no meu bigode, {player}. tá. agora eu caço de verdade 🐾',
    ],
    passedDrift: [
      ['de lado na minha frente??', 'quem te ensinou a andar igual gato?? 😾'],
      'fumaça no meu focinho! atchim! 😾 isso foi golpe baixo, ratinho',
      [['ronron?', 'ronronron?'], 'não. isso é rosnado. você derrapou no MEU território'],
      'drift bonitinho. pra um rato 😼 vou te seguir pelo cheiro da borracha',
      ['deslizando na frente da gata...', 'tá pedindo patada, {player} 🐾'],
    ],
    passedTwo: [
      ['em duas rodas??', 'ratinho equilibrista? agora quero brincar MAIS 😸'],
      'inclinado na minha frente? isso é truque meu! copiou a gata 😾',
      [['fssss', 'fsssss!'], 'você passou sobre duas rodas e eu nem pisquei. hmpf'],
      'empinado igual rabo de gato assustado 😹 tá, foi bonito. não conta pro chefe',
      ['duas rodas, ratinho?', 'o NO NAME ia odiar isso', 'eu amei. vou te caçar mesmo assim 🐾'],
    ],
  },
  // The last boss: solemn, grand, the night obeys him; "os meus dois", the last light, a dry jab now and then.
  'nameless-leader': {
    passSpeed: [
      'Uma reta. Um motor. E a noite inteira à minha frente outra vez.',
      ['Freei depois de você.', 'Não por coragem. Por hábito.'],
      [['O seu vácuo me conduziu.', 'O seu vácuo me trouxe até aqui.'], 'Obrigado. Daqui em diante, sigo sozinho.'],
      'Não precisei de curva, {player}. A velocidade basta, quando é a minha.',
      ['Pé embaixo, sem pressa no coração.', 'É assim que a última luz passa.'],
    ],
    passDrift: [
      'De lado, como quem assina um nome. Um nome que eu não tenho.',
      ['Os meus dois aprenderam esse drift comigo.', 'Você acaba de ver o original.'],
      [['A traseira cedeu porque eu permiti.', 'A traseira obedeceu.'], 'Você ficou com a fumaça. Guarde-a.'],
      'Derrapagem lenta, ultrapassagem inevitável. A noite gosta de cerimônia.',
      ['Contraesterço.', 'Palavra técnica para algo antigo: a estrada me abrindo passagem.'],
    ],
    passTwo: [
      ['Duas rodas bastam.', 'As outras duas eram cortesia.'],
      'Inclinado sobre a noite, passei pela fresta que você esqueceu aberta.',
      [['Sobre duas rodas.', 'Em duas rodas.'], 'Nem a gravidade me contraria esta noite.'],
      ['Equilíbrio sobre duas rodas.', 'Não é truque. É autoridade sobre o peso.'],
      'Empinado, {player}, e ainda assim mais firme que a sua liderança.',
    ],
    passedSpeed: [
      ['Na reta.', 'Então você tem motor. Eu me perguntava.'],
      'Uma freada mais tarde que a minha. Coragem ou ignorância. A curva dirá.',
      [['O meu vácuo te serviu.', 'Usou o meu vácuo.'], 'Muitos usaram. Nenhum saiu ileso.'],
      'Velocidade pura, {player}. Admirável. A velocidade também cansa.',
      ['Faz anos que ninguém me passa no pé embaixo.', 'Aproveite o vento. Ele é meu.'],
    ],
    passedDrift: [
      'De lado diante de mim. Ousado. Os meus dois apostariam contra você.',
      ['A sua fumaça cobriu a minha luz.', 'Por um instante.'],
      ['Um drift digno.', 'Quase digno, {player}.'],
      'Derrapando diante da última luz. Uma bela forma de chamar atenção.',
      ['Contraesterço tardio.', 'E mesmo assim passou.', 'A noite está generosa com você.'],
    ],
    passedTwo: [
      ['Em duas rodas.', 'Há muito tempo ninguém me desafia com tanta insolência.'],
      'Inclinado, à minha frente. A noite parou para olhar. Eu não.',
      [['Sobre duas rodas, {player}?', 'Em duas rodas, {player}?'], 'Teatral. Mas eficaz. Guarde o equilíbrio. Vai precisar dele.'],
      'Duas rodas no asfalto, como um dos meus dois. Aprendeu com ela?',
      'Empinado na minha frente. Ousado. Quanto mais alto, mais longa a queda.',
    ],
  },
};
