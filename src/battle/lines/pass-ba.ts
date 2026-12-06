/** Pass lines of the B and A rivals by style (R259): see src/battle/lines.ts. */
import type { PassLines } from '../lines';

export const PASS_BA: Record<string, PassLines> = {
  // The glam baddie: "amor", "fofo", nails, gloss and sunglasses at night, twelve cylinders; the slipstream is hers.
  'baddie-annie': {
    passSpeed: [
      ['Obrigada pelo vácuo, amor.', 'Saí dele com doze cilindros e um beijo. 😘'],
      'Pé embaixo, cabelo no lugar, você no retrovisor. Ordem natural, amor. 💅',
      [['Te passei na reta, fofo.', 'Passei na reta, fofo.'], 'Nem precisei tirar os óculos.'],
      ['{player}, sabe o que são doze cilindros?', 'É o motor que acabou de te passar.'],
      'Oitocentos cavalos e um gloss novo. Você nunca teve chance, amor.',
    ],
    passDrift: [
      ['Passei de lado, amor.', 'Igual eu entro numa festa: atravessada e chamando atenção.'],
      'Drift de salto doze. Nem a maquiagem saiu do lugar. 💅',
      [['Gostou da fumaça?', 'Curtiu a fumaça?'], 'É meu perfume de pneu, fofo. 😘'],
      ['Você viu, fofo?', 'Te passei derrapando e retocando o gloss ao mesmo tempo.'],
      'Deslizando na sua frente, amor. É o mais perto que você vai chegar de mim.',
    ],
    passTwo: [
      ['Passei em duas rodas, amor.', 'Passarela é passarela.'],
      'Carro inclinado, óculos no rosto, você pra trás. Foto de capa. ✨',
      [['Segura essa, fofo.', 'Olha só, fofo.'], 'Duas rodas no chão e as outras mandando tchauzinho.'],
      'Equilíbrio de quem vive em cima do salto. Te passei empinada, amor. 💅',
      ['Ops, {player}.', 'Passei sobre duas rodas e nem derramei o gloss.'],
    ],
    passedSpeed: [
      ['Me passou na reta?', 'Amor, eu tava ajeitando o delineado.'],
      'Saiu do meu vácuo? Que audácia. Esse truque é MEU, fofo.',
      [['Hm.', 'Aff.'], 'Pé embaixo e passou. Rápido, admito. Elegante, nunca.'],
      ['{player}, seu motor é tão fofinho...', 'como foi que ele me passou?'],
      'Freada tardia pra cima de mim? Corajoso. Agora eu fico no seu vácuo, amor. 😘',
    ],
    passedDrift: [
      ['Passou de lado por mim?', 'Amor, sua fumaça grudou no meu cabelo.'],
      'Drift na minha frente pra me impressionar? Fofo. Quase funcionou.',
      [['Aff.', 'Sério?'], 'Passou derrapando e sujou meu para-brisa de borracha.'],
      ['Passou deslizando, {player}.', 'Até que ficou bonito. Eu ficaria mais.'],
      'Tanta fumaça que precisei tirar os óculos. Você me fez tirar os óculos, amor.',
    ],
    passedTwo: [
      ['Duas rodas?', 'Amor, quem desfila aqui sou eu.'],
      'Me passou inclinado e ainda fez pose? Tá aprendendo comigo, fofo.',
      [['Que petulância.', 'Que ousadia.'], 'Passar em duas rodas na minha frente. Esse desfile é meu.'],
      ['Você empinado do meu lado, fofo.', 'Confesso, fiquei sem palavras. Por dois segundos.'],
      'Sobre duas rodas e ainda me passou. Lasquei uma unha de raiva. 💅',
    ],
  },
  // The suited brawler: polite, office hours, rounds and gloves; a light car with little power and all skill.
  'taichi-suzuki': {
    passSpeed: [
      ['Freei depois de você.', 'No boxe, isso se chama entrar no tempo certo.'],
      'Pouca potência, freada tardia, traçado limpo. Até mais, {player}.',
      [['Usei seu vácuo.', 'Peguei seu vácuo.'], 'Carro leve gosta de carona. Obrigado.'],
      ['Saí mais rápido da curva.', 'Grip e paciência. O motor nem precisou ajudar.'],
      'Passei no braço. Sem cavalo sobrando, só técnica. Como um jab bem medido.',
    ],
    passDrift: [
      ['Passei de lado.', 'Não é meu estilo. Mas a abertura pedia.'],
      'Uma derrapada controlada. Esquiva lateral, no tempo certo.',
      [['Pneu gasto desliza fácil.', 'Pneu gasto ajuda a escorregar.'], 'Te passei de lado, {player}. Sem esforço.'],
      ['Drift curto.', 'Igual gingado de cintura antes do cruzado.'],
      'Pouca fumaça, ângulo pequeno. Passei. Economia de movimento.',
    ],
    passTwo: [
      ['Passei em duas rodas.', 'Gravata no lugar, guarda alta.'],
      'Carro inclinado, passagem estreita. Como esquivar de um gancho por baixo.',
      [['Espaço curto.', 'Brecha curta.'], 'Coube sobre duas rodas. Com licença, {player}.'],
      ['O chefe não acreditaria.', 'Funcionário de terno passando em duas rodas.'],
      'Empinado por um segundo. O suficiente pra te passar. Técnica, não sorte.',
    ],
    passedSpeed: [
      ['Me passou na reta.', 'Seu motor bateu mais forte que o meu. Aceito.'],
      'Potência venceu técnica nessa reta. Na curva a gente conversa.',
      [['Freada boa.', 'Bela freada.'], 'Entrou mais fundo que eu. Senti esse golpe.'],
      ['{player}, usou meu vácuo.', 'Golpe esperto. Vou fechar essa guarda.'],
      'Mais cavalos que eu e a coragem de usar. Respeito. Agora aguenta a curva.',
    ],
    passedDrift: [
      ['Passou de lado.', 'Bonito. Mas gasta energia, como golpe largo.'],
      'Drift pra cima de mim? Estilo de rua. Funcionou, admito.',
      [['Hm.', 'Certo.'], 'Me passou derrapando. Golpe de efeito. Eu prefiro o direto.'],
      ['Sua fumaça entrou pela minha janela.', 'O terno vai precisar de lavanderia.'],
      'Passou deslizando por fora. Boa leitura da curva. Registro o golpe.',
    ],
    passedTwo: [
      ['Duas rodas?', 'Nunca vi esquiva assim em quinze anos de luta.'],
      'Passou inclinado pela brecha. Esquiva perfeita. Senti o vento do golpe.',
      [['Ousado.', 'Arriscado.'], 'Sobre duas rodas, por dentro da minha guarda. Mereceu.'],
      ['{player}, isso é número meu.', 'Duas rodas é o meu jogo de pernas.'],
      'Me passou empinado. Respeito o golpe. Mas a luta não acabou.',
    ],
  },
  // The one-eyed mad dog: giggles, prey, bones, collars and shut doors; cocky to the bone.
  'silver-eye': {
    passSpeed: [
      ['Pé embaixo, boca aberta.', 'Passei, filhote! Hehehe 🐺'],
      'Saí do seu vácuo igual cachorro escapando do portão. Corre, presa!',
      [['Freei depois de você.', 'Deixei pra frear depois.'], 'Cachorro louco não usa freio. Hehehe.'],
      ['{player}, ouviu esse motor rosnando?', 'Era eu passando na reta.'],
      'Velocidade de cachorro atrás de carro. Só que o carro era você. Hehe.',
    ],
    passDrift: [
      ['Passei de lado!', 'Abanando o rabo! Hehehe 🐺'],
      'Drift por fora e porta fechada por dentro. Toc toc, filhote.',
      [['Viu a fumaça?', 'Cheirou a fumaça?'], 'É meu cheiro. Marquei território na sua frente.'],
      ['Passei derrapando e nem pisquei.', 'Também, só tenho um pra piscar. Hehehe.'],
      'Deslizando de boca aberta. A presa nem viu o dente passar. 🐺',
    ],
    passTwo: [
      ['Em duas rodas!', 'Cachorro de pé nas patas de trás! AU! 🐺'],
      'Passei inclinado pela brecha. Brecha que você deixou. Hehehe.',
      [['Hehe.', 'Hehehe.'], 'Duas rodas no chão, dentes à mostra. Passei, presa.'],
      ['{player}!', 'Te passei sobre duas rodas!', 'Filhote nunca viu cachorro fazer isso, né?'],
      'Carro empinado, igual cachorro pulando muro. Caí na sua frente. Hehe.',
    ],
    passedSpeed: [
      ['GRRR.', 'Me passou na reta?', 'Ninguém foge do cachorro na reta.'],
      'Usou meu vácuo? Ladrão de osso! Grrr.',
      [['Freada tardia, hein?', 'Que freada, filhote.'], 'Gostei. Agora fiquei com mais fome. Hehe.'],
      ['Esse motor aí late alto.', 'Mas quem morde sou eu.'],
      'Velocidade de presa assustada. A melhor de caçar. Hehehe 🐺',
    ],
    passedDrift: [
      ['Passou de lado?', 'Na frente do cachorro louco? Corajoso. Burro, mas corajoso.'],
      'Drift pelo meu lado cego. Covardia bonita. Grrr.',
      [['GRRRR.', 'Grrrr.'], 'Sua fumaça entrou no meu focinho. Agora eu sei seu cheiro.'],
      ['{player}, passou deslizando?', 'Hehe. Presa que dança é presa que cansa.'],
      'Derrapou na minha frente e abriu a porta que eu fechei. Atrevido. Hehehe.',
    ],
    passedTwo: [
      ['Duas rodas?!', 'Hehehe! Que presa engraçada!'],
      'Passou inclinado pela minha porta fechada? Pulou a cerca, filhote. Grrr.',
      [['AU?!', 'Hein?!'], 'Carro empinado me passando. Até meu olho bom piscou.'],
      ['{player}...', 'Passou sobre duas rodas.', 'Agora eu quero muito te morder. Hehehe.'],
      'Em duas rodas, igual cachorro de circo. Fofo. Agora corre, que eu vou atrás. 🐺',
    ],
  },
};
