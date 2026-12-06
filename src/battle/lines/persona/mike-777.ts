/**
 * MIKE 777: Mike Delgado, the veteran mentor in the gold 930. He teaches while he races ("lição número...", "olha o
 * traçado", "respira"): patient, wise, a little gruff, correcting mistakes with tough love, and proud of his
 * "aluno" when he gets beaten. Even his taunts are lessons. The 777 stays lightly: "sorte é treino". Every line of
 * MIKE 777 (R261): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Sorte é treino que ninguém viu. Presta atenção, aluno.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Senta direito, aperta o cinto, mãos em nove e quinze. A aula de hoje é prática.',
    'Lição número um: quem olha pro carro da frente bate nele. Olha pra onde você quer ir.',
    'Já ensinei metade dessa cidade a pilotar. Hoje é a sua vez, {player}.',
    'Quatro marchas, motor atrás e turbo de antigamente. Se você souber usar, é o bastante. Hoje eu te mostro.',
    'Dizem que eu tenho sorte. Sorte é treino que ninguém viu. Vamos treinar.',
    ['Antes de largar, {player}:', 'respira fundo e solta os ombros.', 'Tenso, ninguém anda rápido.'],
    ['Esse 930 dourado tem mais aula dada que muita autoescola.', 'Presta atenção nele. Ele ensina mais que eu.'],
    [['Vim ver se você aprendeu alguma coisa.', 'Vim conferir sua lição de casa.'], 'Se não aprendeu, hoje aprende.'],
    ['Três setes na placa, aluno.', 'Um pra cada coisa que importa: traçado, freio e paciência.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Viu? Olhou pro muro e foi nele. Lição número um, de novo: olha pra onde quer ir.',
    'Entrou rápido demais. Devagar na entrada, rápido na saída. Anota isso.',
    'Respira. Todo mundo bate. O que importa é o que você faz depois.',
    'Freou com o carro virado. Freia reto, depois vira. Quantas vezes eu vou repetir?',
    'Isso aí é pressa, garoto. Pressa e velocidade não são a mesma coisa.',
    'Levanta, sacode e volta pra pista. A aula não acaba porque o aluno caiu.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Aula encerrada. Você tem mão boa, mas ainda freia com medo. Treina isso e volta. Vou estar aqui.',
    'Ganhei, mas não é isso que importa. Revê a corrida: você perdeu na saída das curvas. Lição de casa.',
    'Sorte? Não. Treino. Mil voltas que você não viu. Continua treinando, aluno, que um dia você me pega.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Olha só... o aluno passou o professor. Tô orgulhoso de verdade. Agora não deixa isso subir à cabeça.',
    'Você usou tudo que eu te falei. E mais um pouco. Perdi feliz, garoto. Na próxima aula, quem aprende sou eu.',
    'Perdi limpo pra quem mereceu. Melhor jeito de perder que existe. Parabéns, aluno. De coração.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Largada é embreagem e paciência. Viu como se faz?',
    ['Turbo cheio na hora certa.', 'Lição de largada: espera o giro subir, depois solta.'],
    [['Prestou atenção no meu pé?', 'Viu o que eu fiz com o pé?'], 'Embreagem macia, nada de patinar.'],
    'Saí sem patinar. Pneu girando em falso é tempo jogado fora, aluno.',
    ['Larguei.', 'Agora anota: a corrida se ganha na primeira curva, não na largada.'],
    'Largada perfeita não é sorte, {player}. São mil largadas que você não viu.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['{gap} de vantagem.', 'Sabe onde você perdeu? Na saída da última curva. Acelera mais cedo.'],
    'Faltam {left}. Ainda dá tempo de aprender. Olha meu traçado e copia.',
    [['Tá freando cedo demais.', 'Você freia antes da hora.'], 'O freio é pra ajustar, não pra rezar.'],
    ['{player}, presta atenção:', 'eu não sou mais rápido que você. Só erro menos.'],
    'Abri {gap} sem forçar. Suavidade é velocidade, aluno.',
    ['Respira.', 'Tá apertando o volante, dá pra ver daqui. Solta as mãos.'],
    'Não olha pro meu carro. Olha pra curva. Eu não vou te esperar lá.',
    [['Já são {gap}.', 'Diferença de {gap}.'], 'Cada metro desses é uma lição que você ainda não aprendeu.'],
    'Tô na frente porque olho duas curvas adiante. Você olha pro capô.',
    ['Faltam {left} e você ainda pode me pegar.', 'Mas só se parar de errar a mesma curva.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Tô atrás de propósito. Daqui eu vejo todos os seus erros.',
    ['{gap} atrás.', 'Tá bom, aluno. Tá andando bem. Agora mantém.'],
    'Faltam {left}. Corrida longa se ganha no fim. Paciência é a lição dois.',
    [['Boa linha nessa curva.', 'Gostei dessa curva.'], 'Mas não comemora. Eu tô chegando.'],
    'Você tá melhor que da última vez. Isso me deixa feliz. E com pressa.',
    ['{player}, uma pergunta:', 'tá respirando? Tá andando bem demais pra quem prende o ar.'],
    'Professor atrás do aluno. É assim que se corrige a prova.',
    ['Ainda faltam {left}.', 'Velho não ganha no braço. Ganha na cabeça. Espera só.'],
    'Tô vendo seu traçado daqui. Tá bonito. Agora erra uma, só pra eu passar.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Lição de hoje, {player}:', 'o carro vai pra onde os seus olhos vão.'],
    'Esse 930 tem turbo de antigamente. Chega de repente. Igual oportunidade.',
    ['Sabe por que meu carro é dourado?', 'Pintei no dia em que meu primeiro aluno ganhou uma corrida.'],
    'Presta atenção na saída da curva. A entrada todo mundo acerta.',
    ['Ombro solto.', 'Cotovelo dobrado.', 'Olho longe. Repete comigo.'],
    'Faltam {left}. Usa esse tempo pra pensar na próxima curva, não na última.',
    [['Já ensinei muita gente a correr.', 'Já dei aula pra muita gente boa.'], 'Os melhores erravam e voltavam no dia seguinte.'],
    'Motor atrás é traiçoeiro. Entra manso, sai com vontade. Igual na vida.',
    ['Não lê isso agora.', 'Olha a pista, aluno. Eu espero.'],
    'Sete é meu número da sorte. Mas sorte é só o nome que dão pro treino.',
    ['Quando eu tinha a sua idade, {player}...', 'eu errava igualzinho. Por isso sei onde você vai errar.'],
    'Quatro marchas no câmbio. Uma pra cada década que eu passei pilotando.',
    ['Quer um segredo?', 'Não existe segredo. Existe repetição.'],
    'Dirige como quem leva um copo cheio no painel. Suave. Sempre suave.',
    [['Tá mexendo demais no volante.', 'Mão inquieta no volante, aluno.'], 'Volante é conversa, não briga.'],
    ['Faltam {left}.', 'Lembra: a curva mais importante é sempre a próxima.'],
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Passei.', 'Viu onde? Na saída. Sempre na saída, {player}.'],
    'Te passei porque você deixou a porta aberta. Fecha a linha, aluno.',
    [['Lição prática.', 'Demonstração.'], 'É assim que se passa: paciência, depois decisão.'],
    'Esperei três curvas por essa brecha. Paciência é a melhor arma.',
    ['Desculpa, aluno.', 'Mas aula boa às vezes dói.'],
    'Entrei por dentro porque você abriu demais. Repara nisso da próxima vez.',
    [['Anota isso.', 'Grava essa.'], 'Ultrapassagem não é força, é hora certa.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Isso, garoto!', 'É exatamente isso que eu te ensinei!'],
    'Me passou limpo, {player}. Fiquei orgulhoso e irritado ao mesmo tempo.',
    [['Boa leitura.', 'Leu bem a curva.'], 'Viu minha porta aberta e entrou. Agora segura a posição.'],
    'Errei a saída e você aproveitou. Era isso que eu queria ver.',
    ['Gostei.', 'Mas passar é a parte fácil. Quero ver segurar.'],
    'Aluno bom é o que um dia passa o professor. Só não precisava ser hoje.',
    [['Tá bom, tá bom.', 'Ok, essa foi sua.'], 'Lição número sete: o velho também erra. Aprendi agora.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Viu isso?', 'É o que acontece quando o professor não segue a própria aula.'],
    'Olhei pro guard-rail e fui nele. Faz o que eu digo, não o que eu faço.',
    [['O turbo chegou na curva.', 'O turbo entrou no meio da curva.'], 'Motor atrás não perdoa. Taí a lição, de graça.'],
    'Bati. Respira, Mike. Respira. Volta pra linha.',
    ['Anota, {player}:', 'até professor erra. A diferença é não repetir.'],
    'Carro parado no meio da pista. Olha longe, que você vê antes. Eu não vi.',
    [['Isso foi feio.', 'Essa foi feia.'], 'Mas olha como eu volto: calma, carro reto, acelera.'],
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Ei, aluno!', 'Encostar não é ultrapassar.'],
    'Bateu no dourado? Lição grátis: espaço se conquista, não se empurra.',
    [['Que toque feio.', 'Toque desnecessário.'], 'Corrida limpa ou nada, {player}.'],
    'Se precisa encostar pra passar, ainda não tá pronto pra passar.',
    ['Calma.', 'Raiva no volante só amassa carro. Respira.'],
    'Vou fingir que foi erro de avaliação. Da próxima, tira o pé um pouco antes.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Foi mal, garoto.', 'Viu como até o velho erra a distância?'],
    'Encostei. Lição: nunca deixa espaço demais na porta. Alguém entra.',
    [['Desculpa, {player}.', 'Perdão, aluno.'], 'Errei o ponto de freio. Acontece até comigo.'],
    'Toque de leve. Serve pra você aprender a segurar a linha sob pressão.',
    ['Opa.', 'Isso foi o professor errando. Anota pra não fazer igual.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Lado a lado, {player}.', 'Calma. Não olha pra mim, olha pra curva.'],
    'Faltam {left}. Quem perde a cabeça primeiro perde a corrida.',
    [['Porta com porta.', 'Colado na minha porta.'], 'Isso é aula avançada. Segura firme.'],
    'Respira junto comigo. Inspira na reta, expira na curva.',
    ['Tá vendo?', 'Disputa de perto é onde se aprende de verdade.'],
    'Não fecha a porta com raiva. Fecha com antecedência. Tem diferença.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Faltam {left}.', 'Agora é só não inventar. Final de prova não é hora de improviso.'],
    [['{gap} na frente.', 'Vantagem de {gap}.'], 'E ainda dá pra aprender muito com essa corrida, {player}.'],
    'Reta final. Revê de cabeça onde você perdeu tempo. Eu sei onde foi.',
    ['Último trecho, aluno.', 'Prova encerrada. A nota eu dou na chegada.'],
    'Linha de chegada. Lembra: sorte é treino. E eu treinei muito.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['{gap} de folga.', 'Aula extra: como segurar o 930 de lado sem tirar o pé.'],
    [['Olha só.', 'Presta atenção.'], 'Duas rodas no chão. Equilíbrio é suavidade, aluno.'],
    'Faltam {left}. Dá tempo de uma demonstração: de lado, com controle total.',
    ['{player}, não tenta isso em casa.', 'Em duas rodas, só depois de mil horas de treino.'],
    'Drift bonito é drift calmo. Olha como eu respiro de lado.',
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Passei na reta.', 'Saí da curva antes de você. A reta só confirmou.'],
    'Peguei seu vácuo e esperei a hora. Paciência primeiro, pé embaixo depois.',
    [['Freei depois de você.', 'Deixei pra frear depois de você.'], 'Freia reto, aluno. Freio torto é carro largo.'],
    ['Terceira, turbo cheio, quarta.', 'Te passei com a marcha certa, {player}. Repara.'],
    'Velocidade se faz na saída da curva. Te mostrei agora, na prática.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Te passei de lado.', 'Viu? Olho na saída, mão leve, acelerador dosado.'],
    'Drift é conversa com o motor atrás. Hoje ele falou mais alto que você.',
    [['Viu a fumaça?', 'Sentiu a fumaça?'], 'Era o dourado dando aula de contraesterço, {player}.'],
    ['Passei derrapando.', 'Repara: entrei calmo, saí com o pé. Nunca o contrário.'],
    'Contraesterço é antecipação, aluno. Quando você reage, já é tarde. Passei.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Passei em duas rodas.', 'Não aplaude. Anota: peso, equilíbrio e calma.'],
    '930 inclinado te passando. Isso é aula avançada, {player}. Não tenta ainda.',
    [['Equilíbrio é tudo.', 'Tudo é equilíbrio.'], 'Até te passar sobre duas rodas.'],
    ['Empinado, aluno.', 'E com a respiração calma. Esse é o segredo.'],
    'Duas rodas no ar e o olho sempre na saída. A regra não muda.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Me passou na reta.', 'Saiu melhor da curva. Era isso que eu te ensinei, {player}.'],
    'Pegou meu vácuo e esperou a hora certa. Aluno aplicado. Fiquei orgulhoso.',
    [['Que freada.', 'Freou tarde e reto.'], 'Freada de gente grande. Agora não erra a saída.'],
    ['Mais velocidade que eu.', 'Turbo velho contra pé novo. Hoje o pé ganhou.'],
    'Errei a marcha e você não perdoou. Isso, garoto. Nunca perdoa erro.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Passou de lado por mim?', 'Acelerador dosado, volante leve. Tá aprendendo, aluno.'],
    'Drift limpo, {player}. Eu daria nota oito. Faltou sair mais cedo.',
    [['Engoli sua fumaça.', 'Comi sua fumaça, aluno.'], 'Merecido. Hoje a aula foi sua.'],
    ['Me passou deslizando.', 'E contra o professor, ainda por cima. Gostei da ousadia.'],
    'Contraesterço na hora certa. Viu? Antecipar, não reagir. Você aprendeu.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Em duas rodas, aluno?', 'Isso eu não te ensinei. Quem te ensinou?'],
    'Passou inclinado e controlado. Nota dez, {player}. Não conta pra ninguém.',
    [['O aluno subiu de nível.', 'Aluno passando de fase.'], 'Me passou sobre duas rodas, com calma.'],
    ['Empinado na minha frente.', 'Equilíbrio bom. Agora cuidado na descida, aluno.'],
    'Duas rodas e me passou. Tô orgulhoso. E vou te pegar na próxima curva.',
  ],
};
