/** Pass lines of the D and C rivals by style (R259): see src/battle/lines.ts. */
import type { PassLines } from '../lines';

export const PASS_DC: Record<string, PassLines> = {
  // The old ramen man: one finger on the phone, broth, his wife, his knees, his grandson and the old green car.
  'mercant-man': {
    passSpeed: [
      ['Passei na reta, garoto!', 'Motor velho também tem fôlego, igual panela de ferro 🍜'],
      'Freei depois de você. Anos segurando carrinho de lámen na ladeira, filho 😅',
      [['Pé embaixo e passei!', 'Pé embaixo, garoto!', 'Passei no pé embaixo!'], 'Nem precisei de curva. Foi só na velocidade do velhinho verde'],
      ['Peguei seu vácuo igual freguês pega carona na fila.', 'Obrigado pelo empurrãozinho, {player} 😅'],
      ['Viu a marcha que eu engatei?', 'Mais firme que meu joelho. E bem mais rápida 🍜'],
    ],
    passDrift: [
      ['Passei de lado, garoto!', 'Igual eu escorrego no chão da cozinha depois de lavar 😅'],
      'Derrapei bonitinho e passei. Meu médico não pode saber disso 🤔',
      [['Sentiu o cheiro da fumaça?', 'Viu a fumaça, filho?'], 'É pneu, não é caldo queimado. Passei 🍜'],
      ['Esse velhinho verde passa de lado igual concha no caldeirão', 'Mexendo devagar e sem derramar nada 🍜'],
      ['Contraesterço, garoto!', 'Esse volante de madeira já fazia isso no tempo do meu pai'],
    ],
    passTwo: [
      ['Passei em duas rodas, garoto!', 'Equilíbrio de quem sobe escada com panela quente 🍜'],
      'O velhinho verde ficou de pé em duas rodas e passou. Minha coluna reclamou 😅',
      [['Ai, minha coluna!', 'Ai, meu joelho!'], 'Mas passei sobre duas rodas, {player}. Valeu a dor'],
      ['Carro inclinado e eu passando.', 'Se minha esposa vê, eu durmo na barraca 🤔'],
      ['Passei por você com o carro empinado, garoto.', 'Não conta pro meu mecânico, ele chora pela suspensão'],
    ],
    passedSpeed: [
      ['Ei! Me passou na reta?', 'Seu motor é novinho, o meu já tem aposentadoria 😅'],
      'Que velocidade é essa, filho? Tá com pressa pra pegar lugar na fila do lámen?',
      ['Que freada tardia, garoto!', 'Na minha idade a gente freia cedo. Por precaução 🤔'],
      [['Passou no vácuo do velho, é?', 'Usou meu vácuo, é?'], 'Eu abro caminho e você aproveita. Igual meu neto com a sobremesa 😅'],
      ['Ai, ai...', 'Pisou fundo e me passou com esse motor barulhento.', 'Vou cobrar o caldo em dobro, {player}'],
    ],
    passedDrift: [
      ['Me passou de lado?!', 'Garoto, isso é jeito de tratar pneu? Parece meu neto de patinete 😅'],
      'Quanta fumaça! Meus óculos embaçaram igual quando eu abro a panela 🍜',
      [['Passou derrapando, é?', 'Derrapou e passou, é?'], 'Bonito, filho. Quase digno de foto no mural da barraca'],
      ['Que drift, {player}!', 'Meu neto me ensinou essa palavra ontem. Hoje vi ao vivo 😅'],
      ['Passou deslizando do meu lado', 'e eu aqui segurando o volante com as duas mãos e a dentadura 😅'],
    ],
    passedTwo: [
      ['Garoto!! Em duas rodas?!', 'Quase engasguei com o caldo da garrafa térmica'],
      'Me passou com o carro inclinado. Isso nem circo faz, {player} 😅',
      [['Ai, meu coração!', 'Ai, minha pressão!'], 'Você passou sobre duas rodas do meu lado. Não faz isso com um idoso'],
      ['Duas rodas no chão e duas no ar.', 'Igual meu banquinho da cozinha, que tem uma perna curta 😅'],
      ['Passou empinado, é?', 'Tá bom, foi bonito. Ganhou uma tigela grátis... pequena 🍜'],
    ],
  },
  // The sleepy delivery boy: lowercase, few words, yawns, deliveries at dawn, his white 86 sliding by itself.
  mafuni: {
    passSpeed: [
      ['passei na reta', '...nem precisei acordar direito'],
      'hm. pé embaixo. foi o 86 que quis, eu só deixei',
      [['peguei seu vácuo', 'vácuo bom'], 'quentinho. dá sono'],
      ['freei depois de vc', 'sei onde cada curva aperta. faço essa rota todo dia às cinco'],
      ['o motorzinho do 86 subiu de giro', 'e eu passei. desculpa o barulho, {player}'],
    ],
    passDrift: [
      ['passei de lado', 'foi sem querer. ele vai sozinho'],
      'hm. passei deslizando. vc tava olhando pro outro lado',
      [['drift', 'drift 💤'], '...e passei. vou voltar a cochilar'],
      ['desculpa a fumaça', 'o 86 solta um pouco quando tá com sono'],
      ['{player}', 'passei derrapando de olho meio fechado', 'nem lembro direito como foi'],
    ],
    passTwo: [
      ['passei em duas rodas', 'acho. tava bocejando'],
      'o 86 ficou inclinado e eu quase escorreguei do banco. passei',
      [['hm', 'hmm'], 'passei sobre duas rodas. a caixa térmica escorregou pro canto'],
      ['empinado é desconfortável', 'mas passei. agora volto pras quatro'],
      ['{player}', 'o carro ficou de pé do seu lado', 'eu também. acordei de susto'],
    ],
    passedSpeed: [
      ['hm', 'vc passou na reta. tá com pressa?'],
      'que velocidade. parece que vc tem entrega atrasada',
      [['passou no vácuo', 'usou meu vácuo'], '...tudo bem. empresto. depois devolve'],
      ['freada boa', 'acordei um pouco com essa'],
      ['seu motor é mais forte', 'o meu é mais leve. a gente se encontra na curva, {player}'],
    ],
    passedDrift: [
      ['passou de lado', 'igual eu faço. quase'],
      'hm. drift bonito. me acordou mais que o despertador',
      [['quanta fumaça', 'fumaça na minha cara'], 'agora não consigo nem cochilar'],
      ['{player}', 'vc passou deslizando', 'tá treinando pra fazer entrega também?'],
      ['contraesterço certinho', 'tá. isso eu respeito'],
    ],
    passedTwo: [
      ['hm?', 'vc passou em duas rodas?', 'achei que tava sonhando'],
      'carro inclinado do meu lado às cinco da manhã. acho que preciso dormir mais',
      [['ah', 'oh'], 'passou sobre duas rodas. dá trabalho, isso'],
      ['empinado?', '...isso cansa só de ver. vou deitar no banco'],
      ['duas rodas', 'o pedido no banco ia virar todo se fosse eu'],
    ],
  },
};
