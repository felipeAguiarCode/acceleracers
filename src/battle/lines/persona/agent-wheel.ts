/**
 * AGENT WHEEL (Marcus Wheeler, black Aventador, never shows off): measures and calculates everything to the
 * millimetre and the hundredth of a second. Calm, exact, never wrong: being passed or crashing is a variable he had
 * already accounted for ("dado inesperado, recalculando" at most). Dryly funny. Every line of AGENT WHEEL (R261):
 * see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = 'Margem de erro: zero. A sua, eu ainda estou medindo.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    'Calibrei os pneus a 2,30 bar. Não 2,29. Não 2,31. Espero o mesmo rigor de você.',
    ['Boa noite, {player}.', 'Chegou com 4 segundos de atraso.', 'Já incluí isso na sua estimativa.'],
    'Medi esta estrada três vezes. Ela tem 14 curvas. Você vai errar em 9.',
    ['Vou bloquear o seu traçado com precisão de centímetros.', 'Margem de erro: zero.'],
    'Eu nunca erro. Isso não é arrogância. É estatística acumulada.',
    [['Temperatura do asfalto: 24 °C.', 'Umidade do ar: 61%.'], 'Condições ideais. Para mim.'],
    'Alinhamento conferido a laser. Ego conferido também. Ambos perfeitos.',
    ['Seu carro está 3 cm fora da marca de largada, {player}.', 'Não vou corrigir. A vantagem é minha.'],
    'Doze cilindros, troca de marcha em 50 milissegundos. Já fiz as contas por você.',
    ['Rodei 412 simulações desta corrida.', 'Em todas, eu cruzo a linha primeiro.', 'Diferença média: 1,84 s.'],
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    'Ângulo de entrada 6 graus acima do limite. Eu teria avisado. Se você perguntasse.',
    'Colisão a 182 km/h, curva 7. Exatamente onde eu marquei no mapa.',
    'Desaceleração de 0,9 g contra o guard-rail. Registro arquivado.',
    'Tempo de reação: 0,61 s. O ideal seria 0,25. Faltaram 0,36. Eu fiz a subtração.',
    'Batida dentro da previsão. Margem de erro da minha previsão: zero.',
    'Você freou 11 metros tarde. Não 10. Não 12. Onze.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    'Vitória por 2,47 s. Previsão: 2,45. Tolerância: 0,05. Tudo dentro do previsto. Como sempre.',
    'Resultado conforme o modelo. Seu traçado melhorou 3%. Faltam 97. Volte quando atualizar seus números.',
    'Linha cruzada no décimo exato que eu marquei. Obrigado pelos dados. Foram úteis e previsíveis.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    'Derrota registrada. Variável inesperada: você. Já está incluída no próximo cálculo. Isso não se repete.',
    'Resultado fora do modelo em 0,3 s. Não foi erro. Foi um dado novo. Agora eu tenho você medido.',
    'Você venceu dentro de uma probabilidade de 4%. Eu considerei os 4%. Só não esperava que você os usasse.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    'Tempo de reação: 0,18 s. Patinação: zero. Exatamente como planejado.',
    ['Largada executada.', 'Desvio em relação ao plano: 0,00.'],
    [['Troca de marcha a 8.450 rpm.', 'Primeira troca a 8.450 rpm.'], 'Nem 8.449, nem 8.451.'],
    'Primeiros 100 metros em 3,9 s. Os seus, eu estimo, em 4,4.',
    ['Liderança desde o metro zero.', 'Calculado, {player}.'],
    'Arrancada dentro da tolerância de 0,01 s. A sua ficou fora. Bastante.',
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    ['Vantagem: {gap}.', 'Crescendo 3,2 metros por segundo. Constante.'],
    'Faltam {left}. Chegada estimada: 1 min 12 s. Margem de erro: nenhuma.',
    [['Diferença atual: {gap}.', 'Distância medida: {gap}.'], 'Previ exatamente isso neste ponto. Acerto sempre.'],
    'Seu farol ocupa 0,4% do meu retrovisor. Diminuindo.',
    ['Atualizei o modelo.', 'Sua chance caiu de 3,1% para 0,7%.', 'Já arredondei a seu favor.'],
    'Mantendo 287 km/h. Nem 286, nem 288. Consistência é tudo.',
    ['Restam {left}.', 'Posso tirar 4% do ritmo e ainda chego antes. Não vou. Desperdício.'],
    'Seu traçado desvia em média 38 cm do ideal. Por curva. Contei todas, {player}.',
    ['{gap} à frente.', 'Exatamente onde o gráfico dizia que eu estaria.'],
    'Liderança estável. Variação da distância: dentro de 1,5%. Pode conferir.',
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    'Atrás por {gap}. Posição planejada. Estou economizando 2% de pneu.',
    ['Você está na frente.', 'Previsto para este trecho. O ponto da retomada já está calculado.'],
    [['Desvio de {gap} em relação ao plano.', 'Diferença provisória: {gap}.'], 'Corrigindo em 4 curvas. Nem 3, nem 5.'],
    'Restam {left}. Ponto de ultrapassagem: daqui a 1,2 km. Pode anotar.',
    ['Dado inesperado.', 'Recalculando.', 'Pronto. Continua dando eu.'],
    'No seu vácuo a 0,8 s. Distância ideal pra poupar 6% de combustível, {player}.',
    ['Não confunda posição com resultado.', 'Posição é momento. Resultado é cálculo.'],
    'Você está 4% acima da sua média. Médias voltam. Sempre. Já medi isso.',
    ['Faltam {left}.', 'Tempo de sobra. Eu cronometrei.'],
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    ['Curiosidade:', 'você corrige o volante 2,7 vezes por curva. Eu, uma.'],
    'Acordei às 5h58. Dois minutos de margem. Nunca precisei deles.',
    ['Meu terno tem 0,5 cm de folga no ombro.', 'Para dirigir. Tudo é calculado.'],
    'Restam {left}. Você vai trocar de faixa 6 vezes até lá. Já marquei.',
    [['Pergunta técnica, {player}:', 'Dúvida técnica, {player}:'], 'você calibra os pneus a frio ou no chute?'],
    'Meu relógio atrasou 0,3 s em 2019. Troquei de relógio.',
    ['Alinhei o retrovisor ao milímetro.', 'Pra ver você direitinho. Pequeno.'],
    'Nunca errei uma conta. Uma vez a calculadora errou. Devolvi.',
    ['Medi sua frequência de piscadas.', 'Aumenta 22% nas curvas fechadas.', 'Nervosismo detectado.'],
    'Faltam {left}. Margem suficiente pra eu escrever outra mensagem. Esta.',
    ['Fiz uma planilha da sua pilotagem.', 'Tem uma aba só pros erros. É a maior.'],
    'Meu carro pesa 1.575 kg. Distribuição 43/57. Sei de cor. E o seu?',
    ['Ruído na cabine: 58 decibéis.', 'Seu escapamento: 104.', 'Ouço daqui.'],
    'Estaciono sempre a 30 cm do meio-fio. Hoje te deixo a 30 metros. Mesma precisão.',
    ['Contei uma piada uma vez.', 'A risada veio 0,8 s depois. Dentro do previsto.'],
    'Corto o cabelo a cada 21 dias. Exatos. O barbeiro já nem pergunta.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    ['Ultrapassagem concluída.', 'No metro 1.842. Como planejado.'],
    'Passei a 40 cm da sua porta. Nem 39, nem 41. Calculado, {player}.',
    [['Troca de posição registrada.', 'Posição atualizada.'], 'Desvio do plano: zero.'],
    'Seu ponto de frenagem é previsível com 94% de precisão. Usei os 94.',
    ['Agora você me vê por trás.', 'Ângulo ideal pra estudar o jeito certo.'],
    'Ultrapassagem em 1,3 s. Eu tinha reservado 1,5. Sobrou tempo.',
    ['Com licença.', 'Faixa fechada atrás de mim. Na largura exata do seu carro.'],
  ],
  // Phone: the player passed it (no style known).
  passed: [
    ['Ultrapassagem sofrida.', 'Prevista com 6% de probabilidade. Os 6% aconteceram. Dentro do modelo.'],
    'Dado inesperado, {player}. Recalculando. Não é erro. É atualização.',
    [['Hm.', 'Anotado.'], 'Deixei 40 cm de espaço. Medida exata pra ver o que você faria.'],
    'Posição cedida conforme a variável 7 do plano B. Sim, existe um plano B.',
    ['Você está à frente.', 'Por enquanto. O "enquanto" eu já calculei: 3 curvas.'],
    'Não errei. Você acertou fora da curva estatística. São coisas diferentes.',
    ['Variável registrada.', 'Nome da variável: {player}.', 'Peso no modelo: aumentado.'],
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    ['Contato com o guard-rail a 0,8 g.', 'Dentro do limite de dano que eu aceito.'],
    [['Civil a 62 km/h na faixa rápida.', 'Civil fora da faixa por 1,2 m.'], 'Erro dele. Não meu. Já medi.'],
    'Colisão controlada. Perda estimada: 1,4 s. Já redistribuí no resto da prova.',
    ['Óleo na pista. Mancha de 40 cm.', 'Variável externa. Recalculando a partir daqui.'],
    'Amassado de 3 mm na lateral. Tolerância de dano: 5 mm. Sobraram 2.',
    ['Não foi batida, {player}.', 'Foi teste de rigidez do para-choque. Resultado: aprovado.'],
    'Batida prevista em 0,4% dos cenários. Hoje foi o cenário. Continua previsto.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    ['Contato no para-choque traseiro.', 'Força estimada: 2,1 kN. Desnecessária, {player}.'],
    'Você desalinhou minha carroceria em 2 mm. Isso vai entrar na conta.',
    [['Impacto registrado.', 'Toque registrado.'], 'Ângulo: 12 graus. Intenção: óbvia.'],
    'Pintura preta, polida ao mícron. E você encostou nela.',
    ['Interessante.', 'Encostar em mim reduziu sua velocidade em 4%. A minha, em 0.'],
    'Contato fora de qualquer protocolo racional. Ajustando a distância de segurança.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    ['Toque de 0,2 s.', 'Desviei sua linha em 35 cm. Exatamente o necessário.'],
    'Não foi acidente, {player}. Acidentes não existem. Existem cálculos.',
    [['Contato planejado.', 'Encostada calculada.'], 'Dano no seu carro: superficial. Medi antes.'],
    'Desculpe. Sua faixa tinha 12 cm a menos do que você achava.',
    ['Você ocupava 3,1 m de faixa.', 'Eu precisava de 3,2. Abri espaço.'],
  ],
  // Phone: door to door with the player for a while.
  close: [
    ['Distância lateral: 42 cm.', 'Estável. Do meu lado.'],
    'Restam {left}. Seu volante oscila 3 graus. O meu, zero.',
    [['Porta com porta, {player}.', 'Lado a lado, {player}.'], 'Minha frequência cardíaca: 61. A sua, estimo, 148.'],
    'Colado a 1,5 m. Cada movimento seu eu vejo 0,2 s antes.',
    ['Perto demais.', 'Mas dentro da margem que eu calculei pra você.'],
    'Você vai piscar daqui a 3 segundos. Dois. Um. Viu?',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    ['Últimos {left}.', 'Chegada prevista em 41,2 s. Pode cronometrar.'],
    [['Margem final: {gap}.', 'Vantagem final: {gap}.'], 'Variação em relação ao plano: zero.'],
    'Faltam {left}. Relatório fechado. Só falta a linha confirmar.',
    ['{gap} de vantagem.', 'Previsto na largada, {player}. Antes, na verdade. Ontem.'],
    'Nenhuma curva até a linha. Nenhuma variável restante. Nenhuma chance sua.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    ['Folga de {gap}.', 'Inclinação de 22 graus. Duas rodas. Calculado ao milímetro.'],
    'Em duas rodas por 3,4 s. Não é exibição. É verificação de suspensão.',
    [['Centro de gravidade no limite.', 'Peso no limite exato.'], 'Limite que eu mesmo calculei. Seguro.'],
    ['Restam {left}.', 'Margem suficiente pra uma demonstração de precisão, {player}.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    ['Velocidade de saída 7 km/h acima da sua.', 'Na reta, isso vira 2,1 s. Já virou.'],
    'Freei 14 metros depois de você. Ponto marcado com 0,5 m de tolerância.',
    [['Seu vácuo cortou 18% do meu arrasto.', 'Seu vácuo me deu 18% de arrasto a menos.'], 'Saí dele no metro exato, {player}.'],
    'V12 a 8.500 rpm numa reta de 900 m. A conta fecha em mim.',
    ['Potência aplicada no ponto calculado.', 'Resultado: você no retrovisor, 3 m atrás e aumentando.'],
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    ['Derrapagem de 18 graus. Nem 17, nem 19.', 'E você atrás.'],
    'Passei de lado a 30 cm da sua porta. Medidos, não estimados.',
    [['Contraesterço de um quarto de volta.', 'Contraesterço de 90 graus no volante.'], 'Exato. Te passei sem perder 1 km/h.'],
    'Drift não é estilo, {player}. É geometria. A minha está certa.',
    ['Fumaça calculada pra cobrir seu ponto de freada.', 'Funcionou com a eficiência prevista.'],
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    ['Duas rodas, inclinação de 24 graus.', 'Fresta de 1,9 m. Meu carro precisava de 1,85.'],
    'Passei inclinado com 5 cm de sobra. Excesso de margem, eu sei.',
    [['Em duas rodas por 2,6 s.', 'Sobre duas rodas por 2,6 s.'], 'Tempo exato da ultrapassagem, {player}.'],
    ['Centro de gravidade a 3 mm do capotamento.', 'Ultrapassagem empinada, porém segura.'],
    'De pé numa brecha do trânsito. Calculei antes de você ver a brecha.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    ['Você me passou na reta.', 'Sua potência estava na minha tabela. A sua coragem, agora também.'],
    'Freada 9 m depois da minha. Imprudente. Mas registrei o número, {player}.',
    [['Você usou meu vácuo.', 'Vácuo aproveitado por você.'], 'Previsto em 11% dos cenários. Este é um deles.'],
    '4 km/h a mais na reta. Anotado. Não é erro meu. É física sua.',
    ['Pé embaixo e passou.', 'Dado inesperado. Recalculando a próxima reta.'],
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    ['Você me passou de lado.', 'Ângulo de 37 graus, 9 acima do eficiente. Funcionou. Anotado.'],
    'Drift sem método, {player}. E ainda assim passou. Variável registrada.',
    [['Fumaça no para-brisa.', 'Visibilidade reduzida pela fumaça.'], 'Visibilidade: 12%. Previ 15%. Tolerância respeitada.'],
    ['Derrapagem dentro do meu ponto cego.', 'Ponto cego de 0,4 m. Você achou. Já foi eliminado.'],
    'Contraesterço tardio, e mesmo assim passou. Anomalia catalogada.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    ['Você passou em duas rodas.', 'Probabilidade disso: 2%. Eu tinha os 2% listados.'],
    'Carro inclinado numa fresta de 1,6 m. Previsto. Improvável, mas previsto.',
    [['Sobre duas rodas, {player}?', 'Em duas rodas, {player}?'], 'Ângulo de 26 graus. Medido. Arquivado.'],
    ['Empinado e na frente.', 'O equilíbrio dura em média 2,8 s. Contando.'],
    'De pé no meu ponto cego. Variável nova. Já calculei a resposta.',
  ],
};
