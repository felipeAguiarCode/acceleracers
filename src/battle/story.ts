import type { Difficulty } from './rubberBand';
import type { CourseConfig } from '../courses';

export interface StoryEpisode {
  chapter: string;
  title: string;
  circuit: string;
  rival: string;
  difficulty: Difficulty;
  traffic: CourseConfig['id'];
  message: string;
  radio: readonly [string, string];
}

export const EPISODES: readonly StoryEpisode[] = [
  { chapter: 'Última entrega', title: 'O pedido da madrugada', circuit: 'c1-inner', rival: 'mercant-man', difficulty: 'easy', traffic: 'easy', message: 'O caldo é pra oficina da baía. Se chegar comigo, te apresento ao pessoal.',
    radio: ['Olha a janela acesa no viaduto. Até hoje o mecânico espera minha última panela.', 'Se vir um 86 na porta da oficina, lembra do número. O menino conhece Yokohane de cor.'] },
  { chapter: 'Última entrega', title: 'Oito e seis', circuit: 'yokohane-down', rival: 'mafuni', difficulty: 'easy', traffic: 'normal', message: 'O Goro disse que você veio pela entrega. Veio mesmo foi atrás daquela Ferrari rosa, né?',
    radio: ['O Goro contou da noite em que fiz essa entrega com um farol só? Melhor deixar quieto.', 'Viu o clarão rosa na saída? Ela esperou a gente a noite inteira.'] },
  { chapter: 'Última entrega', title: 'Rosa no retrovisor', circuit: 'wangan-west', rival: 'rose-rivalz', difficulty: 'normal', traffic: 'easy', message: 'Fui eu que deixei o convite na oficina. A turma de Osaka quer conhecer quem vencer aqui.',
    radio: ['Quando eu era pequena, achava que as lanternas dos carros acendiam a baía. Ainda acho.', 'Avisa ao Joe que fui eu que te mandei. Ele atende pelo barulho do baixo.'] },
  { chapter: 'Frequência pirata', title: 'Na frequência do baixo', circuit: 'hanshin-run', rival: 'riff-raider', difficulty: 'normal', traffic: 'normal', message: 'O rádio da oficina chega até Osaka! Vou anunciar quem cruzar a linha primeiro.',
    radio: ['Tá ouvindo os pedidos no rádio? Tem gente ouvindo a gente até na C1.', 'Acabaram de cortar o sinal. Procura o FD do Sora. Ele sabe de quem é a antena.'] },
  { chapter: 'Frequência pirata', title: 'Canal fechado', circuit: 'c1-inner', rival: 'hush', difficulty: 'normal', traffic: 'hard', message: 'Ouvi seu nome no rádio. Alguém mais ouviu. Cuidado na volta.',
    radio: ['Desliguei o transmissor. Tem uma 812 seguindo o sinal.', 'É o contador da família. Ele vai te esperar na descida de Yokohane.'] },
  { chapter: 'Frequência pirata', title: 'Contas da noite', circuit: 'yokohane-down', rival: 'black-ledger', difficulty: 'normal', traffic: 'normal', message: 'O rádio é da família Kurogane. Ganhe de mim e o canal volta pra oficina.',
    radio: ['Minha família comprou a antena, mas ninguém conseguiu comprar uma volta dessas.', 'A chave da cabine fica debaixo do banco. Quero ver se você merece levar.'] },
  { chapter: 'Ao primeiro sinal', title: 'Um nome no ar', circuit: 'hanshin-run', rival: 'racer-v', difficulty: 'hard', traffic: 'normal', message: 'O canal voltou! Ouvi minha antiga equipe na escuta. Me dá uma corrida que eles vão lembrar.',
    radio: ['Anos atrás eu voltava por aqui de caminhão, com meu carro quebrado na caçamba.', 'Ouvi meu chefe de equipe no rádio. Foi a primeira vez em anos. Valeu pela corrida.'] },
  { chapter: 'Ao primeiro sinal', title: 'Dente de ouro', circuit: 'wangan-west', rival: 'gold-fang', difficulty: 'hard', traffic: 'hard', message: 'Meu pai ouviu a transmissão inteira. Quer o respeito dele? Passa por mim primeiro.',
    radio: ['Toda vez que passo pelo cais, o rádio chama pelo meu sobrenome. Queria ouvir meu primeiro nome uma vez.', 'Meu pai ligou o rádio. A próxima voz que você vai ouvir é a dele.'] },
  { chapter: 'Ao primeiro sinal', title: 'A primeira luz da baía', circuit: 'c1-inner', rival: 'ivory-don', difficulty: 'hard', traffic: 'hard', message: 'Da barraca de lámen até a minha porta. Hoje toda a cidade vai ouvir o seu motor ao meu lado.',
    radio: ['Eu entregava peças na mesma oficina, antes de existir essa torre. O Goro ainda lembra.', 'Quando amanhecer, vou até a barraca a pé. O primeiro lámen é pra quem cruzar a faixa na frente.'] },
];

export function clearedEpisodes(saved: string): number {
  const n = Number(saved);
  return Number.isInteger(n) ? Math.min(EPISODES.length, Math.max(0, n)) : 0;
}
