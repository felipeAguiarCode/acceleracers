/** Lines of the B and A rivals (R228–R233): see src/battle/lines.ts. */
import type { BaseLines } from '../lines';

export const LINES_BA: Record<string, BaseLines> = {
  // The glam baddie: sunglasses at night, "amor", nails done.
  'baddie-annie': {
    intro: [
      'Óculos escuros à noite? Pra não te ver no retrovisor.',
      'Amor, isso aqui não é um encontro. Mas vou te deixar esperando mesmo assim.',
      'Doze cilindros e zero paciência. Vamos logo.',
      'Fiz as unhas hoje. Nem vou precisar mexer muito no volante.',
      'Adoro ficar no vácuo dos outros. Depois eu passo e mando beijo.',
      'Você é fofo. Vai ser uma pena te deixar pra trás.',
    ],
    crash: [
      'Ai, amor. Nem eu sou tão dramática assim.',
      'Que cena! Tira uma foto, que eu quero lembrar disso pra sempre.',
      'Hm. Nem precisei tirar os óculos pra ver essa vergonha.',
      'Bateu? Que fofo. Tadinho.',
      'Querido, o guard-rail não tá a fim de você. Nem eu.',
      'Isso foi tão feio que meu esmalte trincou de vergonha. 💅',
    ],
    dominant: [['Amor, tô tão longe que já retoquei o gloss 💄', 'Me avisa quando chegar 😘'], 'Bye bye 💅'],
    launch: ['Saiu devagar, amor? Eu saí linda. ✨', 'Largada impecável, igual meu delineado.'],
    chat: [
      ['Gostei do seu carro.', 'Pena do piloto 😘'],
      ['Tô respondendo três conversas ao mesmo tempo.', 'Multitarefa, amor.'],
      'Esses óculos custaram mais que seu escapamento.',
    ],
    behind: ['Tô curtindo seu vácuo, obrigada 😘', 'Relaxa, amor. Eu gosto de fazer entrada triunfal.'],
    won: [
      'Óbvio, né, amor? Mas foi fofo ver você tentar. Me chama de novo quando melhorar.',
      'Ganhei sem borrar a maquiagem. Foi um prazer, querido. Tchauzinho.',
      'Você até que dá pro gasto. Vou guardar seu contato... pra próxima corrida, tá?',
    ],
    lost: [
      'Hm. Você me impressionou. Isso não acontece com qualquer um, amor.',
      'Perdi? Que absurdo. Revanche, e dessa vez eu tiro os óculos.',
      'Tá, você ganhou essa. Mas eu continuo mais bonita.',
    ],
  },
  // The suited brawler: polite, a boxer's words, the tie loosened.
  'taichi-suzuki': {
    intro: [
      'Terno passado, pneu gasto. A gente resolve na estrada.',
      'Afrouxei a gravata. É o único aviso que você vai ter.',
      'Carro leve, mão pesada. Prazer, Suzuki.',
      'Não preciso de cavalo de potência. Preciso que você erre uma vez.',
      'Saí do escritório às onze. Volto às sete. No meio, te venço.',
      'Respeito quem aceita o desafio. E venço mesmo assim.',
    ],
    crash: [
      'Primeiro round, nocaute. Levanta, ainda tem mais.',
      'Hm. Amarrou o cadarço no pedal?',
      'Eu nem precisei encostar. Que decepção.',
      'Na rua a gente diz: quem bate sozinho apanha duas vezes.',
      'Ajeita a gravata, respira e volta. Eu espero... pouco.',
      'Isso foi um jab da estrada. O meu vem depois.',
    ],
    dominant: ['A diferença é técnica, não motor.', 'Vou afrouxar a gravata mais um pouco. Ainda tá fácil.'],
    launch: ['Leve e rápido. Como um jab.', 'O primeiro golpe é meu.'],
    chat: [['Reunião amanhã às oito.', 'Então vamos resolver logo.'], 'Você entra nas curvas tenso. Dá pra ver daqui.', 'Meu carro tem pouca potência. Pensa no que isso diz sobre você.'],
    behind: ['Bom golpe. Agora é minha vez.', 'Tô só estudando sua guarda.'],
    won: [
      'Bom combate. Ajusta a guarda e volta. A estrada fica aberta toda noite.',
      'Vitória por pontos. Você é duro de derrubar. Respeito. Até o próximo round.',
      'Terno amassado, mas vencedor. Se quiser revanche, sabe onde me achar depois do expediente.',
    ],
    lost: [
      'Hm. Nocaute técnico. Você mereceu. Vou treinar e cobro essa.',
      'Perdi limpo. Isso eu aceito. A próxima, porém, é minha.',
      'Belo golpe. Vou passar o terno e voltar. Até breve.',
    ],
  },
  // The one-eyed mad dog: giggles, prey and teeth.
  'silver-eye': {
    intro: [
      'Com um olho só eu já te vejo perdendo.',
      'Sabe por que me chamam de cachorro louco? Porque eu não solto o osso.',
      'Perdi o olho numa aposta. E ganhei a aposta.',
      'Vou fechar todas as portas. Pode bater em qualquer uma.',
      'Gosto quando tentam me passar. É divertido ver a cara deles.',
      'Hehehe. Você tem cheiro de presa.',
    ],
    crash: [
      'HEHEHE! Eu vi tudo! Com um olho só, e vi tudo!',
      'Isso, isso! Se arrebenta! Adoro esse barulho!',
      'Cachorro louco latindo de felicidade aqui! AU AU!',
      'Bateu? Que pena. Pra você. Hehe.',
      'Nem precisei te morder. Você se mordeu sozinho.',
      'Olha só, a presa tropeçou. Hora do jantar.',
    ],
    dominant: [['hehehe', 'corre presa corre 🐺'], 'daqui nem preciso do olho pra te ver perdendo'],
    launch: ['SOLTARAM O CACHORRO 🐺', 'hehe. pegou.'],
    chat: [
      ['Sabe qual é o problema da presa?', 'Ela sempre olha pra trás. Hehehe.'],
      ['Meu tapa-olho tá torto?', 'Não importa, você tá pior'],
      'Gosto do seu medo. Dá pra sentir pelo celular.',
    ],
    behind: ['Tô mordendo seu para-choque 🐺', 'Corre mais. Assim é mais divertido de pegar.'],
    won: [
      'HEHEHE! Presa é sempre presa! Volta amanhã, eu adoro caçar a mesma de novo.',
      'Um olho só e mesmo assim você não me passou. Vai treinar, filhote.',
      'Divertido! Divertido demais! Volta, volta, volta!',
    ],
    lost: [
      'Hehe... Hehehe. Você me mordeu. Gostei. Agora é pessoal, presa.',
      'Hm. Escapou do cachorro louco. Poucos escapam duas vezes.',
      'Tá. Perdi. Mas eu tenho boa memória pra rostos. E um olho ótimo.',
    ],
  },
};
