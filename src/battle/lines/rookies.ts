/** Lines of the D and C rivals (R228–R233): see src/battle/lines.ts. */
import type { BaseLines } from '../lines';

export const LINES_DC: Record<string, BaseLines> = {
  // The old ramen man: broth, noodles and a grandpa's laugh.
  'mercant-man': {
    intro: [
      'Fechei a barraca mais cedo. Se eu perder, pelo menos o caldo não esfria.',
      'Meu macarrão fica pronto em três minutos. Essa corrida, em menos.',
      'Na minha idade, cada curva é uma aventura. Vamos ver a sua.',
      'Esse carro é mais velho que você, garoto. E ainda anda.',
      'Se você ganhar, a próxima tigela é por minha conta. Se perder, lava as panelas.',
      'Já servi lámen pra muito piloto convencido. Todos voltaram com fome.',
    ],
    crash: [
      'Ih, rapaz! Até meu macarrão fica mais firme que esse seu volante!',
      'Calma, filho. O guard-rail não vai a lugar nenhum; você é que tem que ir.',
      'Hahaha! Essa eu vou contar pros fregueses amanhã!',
      'Bateu? Passa lá na barraca depois. Um caldo quente cura tudo.',
      'Na minha época, quem batia assim descia do carro e ia a pé.',
      'Cuidado com o trânsito, garoto! Ninguém ali pediu lámen pra viagem.',
    ],
    dominant: [
      ['Tô tão na frente que deu tempo de cortar a cebolinha 🍜'],
      'Garoto, quer que eu guarde uma tigela pra quando você chegar?',
    ],
    launch: ['Saí na frente igual fila de barraca na sexta!', ['Viu essa largada?', 'Nem eu acreditei 😅']],
    chat: [
      ['Esqueci o fogo aceso?', 'Não, não... acho que não 🤔'],
      'Corre com calma. Caldo bom é o que ferve devagar.',
      'Minha esposa acha que eu tô no mercado comprando alga.',
    ],
    behind: [['Espera o velho aí!', 'Meu joelho também tá correndo, viu'], 'Tô chegando... devagar e sempre 🐢'],
    won: [
      'Hahaha! Não foi dessa vez, garoto. Passa na barraca que o lámen é por minha conta.',
      'Venci! Vou pôr sua foto no mural dos fregueses derrotados.',
      'Boa corrida. Volte quando tiver mais tempero no pé direito.',
    ],
    lost: [
      'Que velocidade... Você mereceu uma tigela grande, com ovo extra.',
      'Perdi, mas me diverti. Volta amanhã que eu abro a barraca só pra revanche.',
      'Ai, esse joelho... Brincadeira. Você foi melhor mesmo. Até a próxima!',
    ],
  },
  // The sleepy one: yawns, short words, wants his bed.
  mafuni: {
    intro: [
      'Acabei de acordar. Vamos logo, quero voltar pra cama.',
      'Hm? Ah, é você. Tá. Pode ser rápido?',
      'Não dormi direito. Então vou correr direito, pra acabar logo.',
      'Essa estrada eu faço meio dormindo. Literalmente.',
      '*bocejo* ...Desculpa. Pode largar quando quiser.',
      'Eu não ligo muito pra vencer. Mas também não gosto de perder.',
    ],
    crash: [
      '...Tudo bem aí? Isso pareceu doer.',
      'Hm. Até eu, com sono, não bati ali.',
      'Ah. Bateu. Vou esperar... ou não.',
      'Acorda. Quem devia estar com sono sou eu.',
      'Esse guard-rail tá aí desde sempre, sabia?',
      'Pfff... Desculpa. Não deu pra segurar a risada.',
    ],
    dominant: [['tô na frente', 'vou tirar um cochilo enquanto vc chega 💤'], 'demorou'],
    launch: ['saí na frente sem querer', ['foi bom esse arranque.', 'agora deixa eu bocejar']],
    chat: [['que horas são?', '...tá, deixa'], 'essa curva aqui é boa de fazer de lado', 'tô com fome'],
    behind: [['hm. tá rápido hoje', 'vou acordar então'], 'ok. agora eu acordei'],
    won: [
      'Pronto. Posso voltar pra cama agora? ...Foi uma boa corrida, sério.',
      'Hm. Ganhei. Corre de novo comigo outro dia. Mas não tão cedo.',
      'Valeu pela corrida. Da próxima vez vem mais tarde, que eu estou mais acordado. Ou não.',
    ],
    lost: [
      'Ah... Perdi. Tudo bem. Agora eu acordei de verdade. Outra hora?',
      'Você foi bem rápido. Vou ficar pensando nisso em vez de dormir.',
      'Hm. Na próxima eu tomo café antes.',
    ],
  },
};
