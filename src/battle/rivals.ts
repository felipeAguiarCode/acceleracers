/**
 * The OUTRUN roster (R211, R213, R217, R218): the project owner's own characters (source-assets/rivals, one
 * expression sheet each) in five levels (D rookies, C, B, A, S), each with its own difficulty rating and kind of
 * driving, all free from the start, and three masked drivers (X) who show up once every one of them has been beaten:
 * two first, then their leader, the last boss. Nicknames come from the sheets;
 * real names, cars, colours and lines are the project's own (no car-and-colour pairing from the games the mode is
 * inspired by). Each rival has a temper that drives its faces in the duel (src/battle/mood.ts).
 * DOM-free: the menu, the session and the tests share it.
 */
import { CARS, type CarConfig } from '../game';

export type RivalLevel = 'D' | 'C' | 'B' | 'A' | 'S' | 'X';
export const RIVAL_LEVELS: readonly RivalLevel[] = ['D', 'C', 'B', 'A', 'S', 'X'];

/**
 * Difficulty (R218): every rival has its own rating, 0 (a rookie who barely knows the road) to 100 (the boss), in
 * smooth steps along the roster. The level letter is the band the rating falls in; the AI's skill, the SP and the
 * launch are read off the rating between the bands' anchors, so no two rivals of a level drive the same.
 */
export const LEVEL_BANDS: Record<RivalLevel, readonly [number, number]> = { D: [0, 15], C: [15, 35], B: [35, 55], A: [55, 75], S: [75, 92], X: [92, 100] };
/** Where each level's table value sits on the rating scale. */
export const LEVEL_ANCHOR: Record<RivalLevel, number> = { D: 6, C: 25, B: 45, A: 65, S: 84, X: 97 };
/** A per-level table read at a rating: linear between the anchors, flat past the ends. */
export function byRating(table: Record<RivalLevel, number>, rating: number): number {
  const levels = RIVAL_LEVELS;
  if (rating <= LEVEL_ANCHOR[levels[0]]) return table[levels[0]];
  for (let i = 1; i < levels.length; i++) {
    const [a, b] = [levels[i - 1], levels[i]];
    if (rating <= LEVEL_ANCHOR[b]) {
      const t = (rating - LEVEL_ANCHOR[a]) / (LEVEL_ANCHOR[b] - LEVEL_ANCHOR[a]);
      return table[a] + (table[b] - table[a]) * t;
    }
  }
  return table[levels[levels.length - 1]];
}

/**
 * Kinds of rival (R218), spread over every level: how it races besides how well.
 * - drift: throws the car sideways in every bend it can;
 * - grip: clean lines on the tyres, a touch faster through the bends;
 * - block: shuts the door on the player and leaves little room;
 * - slip: hunts the slipstream, sits in it and slingshots past;
 * - launch: nails the start;
 * - wild: pushes past its limits, quick but erratic, errs a lot more;
 * - clean: surgical, almost never errs, a little safe.
 */
export type RivalStyle = 'drift' | 'grip' | 'block' | 'slip' | 'launch' | 'wild' | 'clean';
export const RIVAL_STYLES: readonly RivalStyle[] = ['drift', 'grip', 'block', 'slip', 'launch', 'wild', 'clean'];
export const STYLE_LABEL: Record<RivalStyle, { label: string; jp: string }> = {
  drift: { label: 'DRIFTER', jp: 'ドリフト' },
  grip: { label: 'GRIP', jp: 'グリップ' },
  block: { label: 'FECHA A PORTA', jp: 'ブロック' },
  slip: { label: 'CAÇADOR DE VÁCUO', jp: 'スリップ' },
  launch: { label: 'LARGADOR', jp: 'ロケットスタート' },
  wild: { label: 'IRREGULAR', jp: '暴走' },
  clean: { label: 'CIRÚRGICO', jp: '精密' },
};

/** How a rival reacts (0..1 each). */
export interface Temper {
  /** Gloats when ahead, smirks when the player struggles. */
  cocky: number;
  /** Gets angry when hit, passed or left behind. */
  fuse: number;
  /** Sweats and panics under pressure. */
  nerves: number;
  /** Keeps a poker face: changes face less often, holds a focused look. */
  cool: number;
  /** Laughs, grins and poses. */
  playful: number;
}

export interface RivalProfile {
  id: string;
  /** Driver name, nickname (latin, the sheet's name) and nickname (Japanese). */
  name: string;
  nick: string;
  nickJp: string;
  level: RivalLevel;
  /** Difficulty 0..100 (R218), inside the level's band. */
  rating: number;
  /** The kind of rival (R218). */
  style: RivalStyle;
  /** The garage car that suits the character best (R217). */
  carId: string;
  /** Paint (null: the car's factory colour, the only choice on a fixed-paint car). */
  paint: string | null;
  /** The line on the card and in the challenge cut-in. */
  quote: string;
  /** 0..1: how often the rival throws the car sideways in a bend. */
  drift: number;
  /** 0..1: how hard the rival defends its line and pushes past. */
  aggression: number;
  /** Manual gearbox (shifts at the shift light) or automatic. */
  transmission: 'manual' | 'auto';
  temper: Temper;
}

const temper = (cocky: number, fuse: number, nerves: number, cool: number, playful: number): Temper => ({ cocky, fuse, nerves, cool, playful });

/**
 * The regulars, easiest first (R217, R218). Each car chosen for the character on the sheet: the old ramen man in the
 * oldest barchetta of the garage, in the green of his apron; the rich daddy's girl in the pink open-top Dino papa gave
 * her; the two school bullies in a cheap drift Silvia; the sleepy delivery boy in his white 86; the cabbie and family
 * man in the yellow cab; the carioca in a yellow Huracán; the Hollywood actress in a white 488; the glam baddie in the
 * 812; the mentor in a gold 930; the chronically online goth in the purple Temerario; the mad doctor-scientist in a
 * black NSX; the suited brawler in a gunmetal AE86 (R223: light car, all skill; never the white-and-black panda); the
 * one-eyed mad dog in the Diablo; the agent who measures everything in a black Aventador; Naomi, the tsundere agent,
 * in a black FD; the fallen pro fighting his way back in the SF90 XX; the theorist in the F40. The voices (R261, R262)
 * are in src/battle/lines/persona/.
 *
 * R339: MERCANT MAN II, GAMER GT123, RYU DRAGON, RYAN MARTINEZ, ROYAL CLOWN and AGENT NITRO II left the game for good
 * (their portraits and sheets are in source-assets/rivals/unused/); a save that names one falls back (`rivalById`).
 *
 * R340: twenty-two more from the owner's second batch of sheets, spread so every level holds seven or eight and no step
 * is wider than 4 points; the five in school uniform are all rookies (D). The schoolkids: the shy snack boy in his
 * beanie in a mint MX-5 (its grille smiles like the beanie), the top student in a navy 180SX, the school queen in a
 * gold FC, the scraped-up skater in an orange Sileighty he built from two wrecks, the pompadour leader in a purple
 * S14. C: the CEO's son in a Roma bought this morning, the family's driver in a green Supra, the girl gang leader in a
 * purple Z, the old rocker in a black Testarossa, the silent one in a charcoal street FD, the air-cooled tuner in the
 * white 911 RS (R343: the younger Kazama brother left the game). B: the noir detective in a camel Z32, the number-one
 * host in a champagne 512 TR, the gothic singer in a near-black Countach QV. A: the ex-works driver who now teaches
 * driving, in a red R34; the stunt rider in an amber 570S; the family's enforcer in a brass 288 GTO; the county
 * sheriff (rivals never drive a police car) in a red F430. S: the family's ledger keeper in an oxblood 458, the
 * heir in a gold Revuelto and the old don of the Kurogane family in an ivory 12Cilindri. Their voices are in
 * src/battle/lines/persona/ too.
 */
export const RIVALS: readonly RivalProfile[] = [
  // D: rookies (R340: the five schoolkids are all here)
  { id: 'monster-mochi', name: 'DAICHI MOCHIZUKI', nick: 'MONSTER MOCHI', nickJp: 'モンスター・モチ', level: 'D', rating: 2, style: 'grip', carId: 'mazda-mx5-na', paint: '#8fd3c1', quote: 'Trouxe onigiri pra dois. Se eu perder, pelo menos a gente lancha.', drift: 0.25, aggression: 0.15, transmission: 'auto', temper: temper(0.1, 0.2, 0.9, 0.1, 0.8) },
  { id: 'mercant-man', name: 'GORO SAKAMOTO', nick: 'MERCANT MAN', nickJp: 'マーカントマン', level: 'D', rating: 4, style: 'grip', carId: 'ferrari-166mm', paint: '#2f6b3a', quote: 'Fechei a barraca de lámen mais cedo só pra isso.', drift: 0.3, aggression: 0.2, transmission: 'manual', temper: temper(0.3, 0.2, 0.5, 0.2, 0.9) },
  { id: 'straight-a', name: 'SHUN KAGAMI', nick: 'STRAIGHT A', nickJp: 'ストレート・エー', level: 'D', rating: 6, style: 'clean', carId: 'nissan-180sx', paint: '#27365e', quote: 'Tirei dez em todas as provas. Você é só mais uma.', drift: 0.4, aggression: 0.3, transmission: 'manual', temper: temper(0.6, 0.3, 0.6, 0.6, 0.2) },
  { id: 'rose-rivalz', name: 'RISA HANAZONO', nick: 'ROSE RIVALZ', nickJp: 'ローズ・ライバルズ', level: 'D', rating: 8, style: 'wild', carId: 'ferrari-dino-gts', paint: '#f06aa6', quote: 'A Ferrari foi presente do papai. A vitória vem junto.', drift: 0.55, aggression: 0.35, transmission: 'auto', temper: temper(0.7, 0.4, 0.5, 0.2, 0.9) },
  { id: 'golden-hour', name: 'KIARA MIYASHIRO', nick: 'GOLDEN HOUR', nickJp: 'ゴールデン・アワー', level: 'D', rating: 10, style: 'slip', carId: 'mazda-rx7-fc', paint: '#c9a13b', quote: 'Óculos na cabeça e juízo também. Bora, novato.', drift: 0.5, aggression: 0.5, transmission: 'auto', temper: temper(0.8, 0.5, 0.3, 0.5, 0.8) },
  { id: 'trouble-double', name: 'KAI & JIN', nick: 'TROUBLE & DOUBLE', nickJp: 'トラブル＆ダブル', level: 'D', rating: 11, style: 'block', carId: 'nissan-silvia-s13', paint: '#d9a21b', quote: 'KAI: Chegou o lanterninha! JIN: Pega o lanche dele!', drift: 0.65, aggression: 0.85, transmission: 'manual', temper: temper(0.8, 0.6, 0.5, 0.1, 1) },
  { id: 'kid-scratch', name: 'TAYO ISHIKAWA', nick: 'KID SCRATCH', nickJp: 'キッド・スクラッチ', level: 'D', rating: 13, style: 'drift', carId: 'nissan-sileighty', paint: '#e8742a', quote: 'Curativo novo, pneu velho. Bora ralar o asfalto!', drift: 0.85, aggression: 0.6, transmission: 'manual', temper: temper(0.6, 0.6, 0.3, 0.2, 0.9) },
  { id: 'bancho-blaze', name: 'RYUJI KANZAKI', nick: 'BANCHO BLAZE', nickJp: '番長ブレイズ', level: 'D', rating: 14, style: 'launch', carId: 'nissan-silvia-s14', paint: '#5b2a86', quote: 'Yankee de verdade não foge. Nem do sinal, nem de você.', drift: 0.5, aggression: 0.75, transmission: 'manual', temper: temper(0.8, 0.8, 0.2, 0.3, 0.6) },
  // C
  { id: 'blue-chip', name: 'REIJI SAIONJI', nick: 'BLUE CHIP', nickJp: 'ブルーチップ', level: 'C', rating: 16, style: 'grip', carId: 'ferrari-roma', paint: '#24427a', quote: 'Comprei a Roma hoje cedo. A vitória eu compro depois do almoço.', drift: 0.3, aggression: 0.4, transmission: 'auto', temper: temper(0.9, 0.5, 0.7, 0.3, 0.4) },
  { id: 'aloha-tank', name: 'TETSUO GONDA', nick: 'ALOHA TANK', nickJp: 'アロハ・タンク', level: 'C', rating: 18, style: 'block', carId: 'toyota-supra', paint: '#2e6b4f', quote: 'O chefe mandou te atrasar. Nada pessoal, é serviço.', drift: 0.4, aggression: 0.85, transmission: 'manual', temper: temper(0.5, 0.7, 0.4, 0.3, 0.7) },
  { id: 'thunder-lily', name: 'YURI KUDO', nick: 'THUNDER LILY', nickJp: 'サンダー・リリー', level: 'C', rating: 20, style: 'wild', carId: 'nissan-fairlady-240z', paint: '#6a2c91', quote: 'Meu bando inteiro ficou no retrovisor. Só eu vim correr de verdade.', drift: 0.6, aggression: 0.7, transmission: 'manual', temper: temper(0.8, 0.9, 0.2, 0.2, 0.6) },
  { id: 'riff-raider', name: 'JOE HAYAMI', nick: 'RIFF RAIDER', nickJp: 'リフ・レイダー', level: 'C', rating: 22, style: 'launch', carId: 'ferrari-testarossa', paint: '#16161a', quote: 'Isso aqui não é corrida, é show. E eu sou a atração principal.', drift: 0.55, aggression: 0.6, transmission: 'manual', temper: temper(0.8, 0.5, 0.3, 0.5, 0.7) },
  { id: 'mafuni', name: 'KENTA MAFUNE', nick: 'MAFUNI', nickJp: 'マフニ', level: 'C', rating: 25, style: 'drift', carId: 'toyota-ae86', paint: '#f3f3ef', quote: 'Acabei de acordar. A estrada eu conheço de olho fechado.', drift: 0.85, aggression: 0.3, transmission: 'manual', temper: temper(0.3, 0.3, 0.3, 0.8, 0.3) },
  { id: 'hush', name: 'SORA KUJO', nick: 'HUSH', nickJp: 'ハッシュ', level: 'C', rating: 29, style: 'clean', carId: 'mazda-rx7-street', paint: '#2a2d34', quote: '…Fala menos. Corre mais.', drift: 0.6, aggression: 0.5, transmission: 'manual', temper: temper(0.2, 0.2, 0.1, 1, 0.1) },
  { id: 'slow-burn', name: 'KOJI ARAKAWA', nick: 'SLOW BURN', nickJp: 'スロウ・バーン', level: 'C', rating: 33, style: 'drift', carId: 'porsche-911', paint: null, quote: 'Sem pressa, irmão. A curva espera, o pneu canta e você fica.', drift: 0.85, aggression: 0.45, transmission: 'manual', temper: temper(0.5, 0.2, 0.1, 0.9, 0.5) },
  // B
  { id: 'nash-rash', name: 'NASH COLEMAN', nick: 'NASH RASH', nickJp: 'ナッシュ・ラッシュ', level: 'B', rating: 37, style: 'block', carId: 'miami-cab', paint: null, quote: 'Trinta anos de táxi, e a melhor coisa que eu fiz se chama Mel.', drift: 0.35, aggression: 0.85, transmission: 'auto', temper: temper(0.6, 0.7, 0.2, 0.5, 0.6) },
  { id: 'gumshoe', name: 'DANNY KOGA', nick: 'GUMSHOE', nickJp: 'ガムシュー', level: 'B', rating: 39, style: 'grip', carId: 'nissan-300zx', paint: '#9a7b55', quote: 'Café frio, pista molhada e um suspeito no retrovisor. Você.', drift: 0.35, aggression: 0.6, transmission: 'manual', temper: temper(0.5, 0.4, 0.3, 0.8, 0.4) },
  { id: 'miss-brah', name: 'BRUNA ALVES', nick: 'MISS BRAH', nickJp: 'ミス・ブラー', level: 'B', rating: 41, style: 'drift', carId: 'lamborghini-huracan', paint: '#f5c400', quote: 'Coé, mermão! Saí de Copacabana direto pra tua frente.', drift: 0.8, aggression: 0.55, transmission: 'auto', temper: temper(0.7, 0.6, 0.3, 0.2, 0.9) },
  { id: 'paty-swan', name: 'PATRICIA SWAN', nick: 'PATY SWAN', nickJp: 'パティ・スワン', level: 'B', rating: 45, style: 'clean', carId: 'ferrari-488', paint: null, quote: 'Luz, câmera, adrenalina. E sem dublê, querido.', drift: 0.45, aggression: 0.45, transmission: 'auto', temper: temper(0.6, 0.5, 0.3, 0.5, 0.6) },
  { id: 'champagne', name: 'KYOYA HIMURO', nick: 'CHAMPAGNE', nickJp: 'シャンパン', level: 'B', rating: 47, style: 'launch', carId: 'ferrari-512tr', paint: '#d8c08a', quote: 'A primeira rodada é por minha conta. A vitória também.', drift: 0.5, aggression: 0.55, transmission: 'manual', temper: temper(0.8, 0.4, 0.3, 0.6, 0.8) },
  { id: 'baddie-annie', name: 'ANNIE VALENTINE', nick: 'BADDIE ANNIE', nickJp: 'バディ・アニー', level: 'B', rating: 49, style: 'slip', carId: 'ferrari-812', paint: null, quote: 'Óculos escuros à noite? Pra não te ver no retrovisor.', drift: 0.5, aggression: 0.6, transmission: 'auto', temper: temper(0.9, 0.5, 0.2, 0.6, 0.5) },
  { id: 'requiem', name: 'ELENA KUROSAWA', nick: 'REQUIEM', nickJp: 'レクイエム', level: 'B', rating: 51, style: 'drift', carId: 'lamborghini-countach-qv', paint: '#2b1a2e', quote: 'Cada curva é um verso. A sua derrota vai ser o refrão.', drift: 0.85, aggression: 0.55, transmission: 'manual', temper: temper(0.6, 0.4, 0.2, 0.7, 0.4) },
  { id: 'mike-777', name: 'MIKE DELGADO', nick: 'MIKE 777', nickJp: 'マイク777', level: 'B', rating: 53, style: 'wild', carId: 'porsche-930', paint: '#c9a227', quote: 'Sorte é treino que ninguém viu. Presta atenção, aluno.', drift: 0.65, aggression: 0.7, transmission: 'manual', temper: temper(0.7, 0.6, 0.2, 0.6, 0.6) },
  // A
  { id: 'angel-revenge', name: 'AYAME KURONO', nick: 'ANGEL REVENGE', nickJp: 'エンジェル・リベンジ', level: 'A', rating: 57, style: 'slip', carId: 'lamborghini-temerario', paint: null, quote: 'arco de vilã ativado. você é só um npc na minha lore.', drift: 0.65, aggression: 0.7, transmission: 'auto', temper: temper(0.6, 0.7, 0.4, 0.3, 0.6) },
  { id: 'redline', name: 'RYO KAZAMA', nick: 'REDLINE', nickJp: 'レッドライン', level: 'A', rating: 59, style: 'grip', carId: 'nissan-skyline-r34', paint: '#c21f2b', quote: 'Fui piloto de fábrica. Hoje eu corro só pela linha vermelha.', drift: 0.3, aggression: 0.6, transmission: 'manual', temper: temper(0.4, 0.3, 0.2, 0.8, 0.4) },
  { id: 'hornet', name: 'GIGI LANGE', nick: 'HORNET', nickJp: 'ホーネット', level: 'A', rating: 61, style: 'wild', carId: 'mclaren-570s', paint: '#f5b800', quote: 'Zumbido no retrovisor? Sou eu. E eu ferroo.', drift: 0.6, aggression: 0.75, transmission: 'auto', temper: temper(0.7, 0.7, 0.2, 0.4, 0.7) },
  { id: 'lady-knuckles', name: 'LOLA KUROGANE', nick: 'LADY KNUCKLES', nickJp: 'レディ・ナックルズ', level: 'A', rating: 63, style: 'block', carId: 'ferrari-288gto', paint: '#a07a3c', quote: 'Eu não fecho a porta, querido. Eu arranco ela.', drift: 0.45, aggression: 0.95, transmission: 'manual', temper: temper(0.8, 0.8, 0.1, 0.5, 0.6) },
  { id: 'nana-f', name: 'NANA FUJIMORI', nick: 'NANA F.', nickJp: 'ナナ・F', level: 'A', rating: 65, style: 'clean', carId: 'honda-nsx', paint: '#1c1c22', quote: 'Hipótese: você é rápido. Vamos testar, minha cobaia favorita! 🧪', drift: 0.55, aggression: 0.55, transmission: 'manual', temper: temper(0.4, 0.5, 0.5, 0.7, 0.3) },
  { id: 'taichi-suzuki', name: 'TAICHI SUZUKI', nick: 'TAICHI SUZUKI', nickJp: 'タイチ・スズキ', level: 'A', rating: 69, style: 'grip', carId: 'toyota-ae86', paint: '#565b64', quote: 'Terno passado, pneu gasto. A gente resolve na estrada.', drift: 0.35, aggression: 0.65, transmission: 'manual', temper: temper(0.5, 0.6, 0.1, 0.8, 0.4) },
  { id: 'tin-star', name: 'COLE BRANNIGAN', nick: 'TIN STAR', nickJp: 'ティン・スター', level: 'A', rating: 71, style: 'launch', carId: 'ferrari-f430', paint: null, quote: 'Nesta estrada o limite de velocidade sou eu. E você passou.', drift: 0.5, aggression: 0.7, transmission: 'auto', temper: temper(0.7, 0.4, 0.1, 0.9, 0.5) },
  { id: 'silver-eye', name: 'GINJI KAGEYAMA', nick: 'SILVER EYE', nickJp: 'シルバー・アイ', level: 'A', rating: 73, style: 'block', carId: 'lamborghini-diablo', paint: null, quote: 'Com um olho só eu já te vejo perdendo.', drift: 0.7, aggression: 0.9, transmission: 'manual', temper: temper(0.9, 0.6, 0.1, 0.5, 0.8) },
  // S
  { id: 'agent-wheel', name: 'MARCUS WHEELER', nick: 'AGENT WHEEL', nickJp: 'エージェント・ホイール', level: 'S', rating: 77, style: 'block', carId: 'aventador', paint: '#1b1d22', quote: 'Margem de erro: zero. A sua, eu ainda estou medindo.', drift: 0.5, aggression: 0.85, transmission: 'auto', temper: temper(0.4, 0.3, 0.1, 1, 0.2) },
  { id: 'black-ledger', name: 'MIREI TODOROKI', nick: 'BLACK LEDGER', nickJp: 'ブラック・レジャー', level: 'S', rating: 79, style: 'slip', carId: '458', paint: '#5c0f14', quote: 'Tudo tem preço. O seu eu já anotei.', drift: 0.5, aggression: 0.7, transmission: 'auto', temper: temper(0.5, 0.3, 0.1, 1, 0.2) },
  { id: 'agent-nitro', name: 'NAOMI KIRISHIMA', nick: 'AGENT NITRO', nickJp: 'エージェント・ニトロ', level: 'S', rating: 81, style: 'drift', carId: 'mazda-rx7-fd', paint: '#17191d', quote: 'N-não é que eu quisesse correr com você! Só estava livre. Hmpf.', drift: 0.9, aggression: 0.7, transmission: 'manual', temper: temper(0.6, 0.5, 0.2, 0.8, 0.3) },
  { id: 'racer-v', name: 'VICTOR REYES', nick: 'RACER V', nickJp: 'レーサーV', level: 'S', rating: 84, style: 'launch', carId: 'ferrari-sf90', paint: null, quote: 'Perdi equipe, grana e nome. Tô voltando, um degrau por vez.', drift: 0.6, aggression: 0.8, transmission: 'auto', temper: temper(0.8, 0.5, 0.1, 0.6, 0.5) },
  { id: 'gold-fang', name: 'SHIN KUROGANE', nick: 'GOLD FANG', nickJp: 'ゴールド・ファング', level: 'S', rating: 86, style: 'wild', carId: 'lamborghini-revuelto', paint: '#d4a017', quote: 'Herdei o nome, o casaco e a cidade. Falta a sua derrota.', drift: 0.65, aggression: 0.85, transmission: 'auto', temper: temper(0.9, 0.8, 0.2, 0.3, 0.7) },
  { id: 'ivory-don', name: 'GENZO KUROGANE', nick: 'IVORY DON', nickJp: 'アイボリー・ドン', level: 'S', rating: 88, style: 'grip', carId: 'ferrari-12cilindri', paint: '#efe6d2', quote: 'Na minha idade ninguém me ultrapassa. No máximo, me acompanha.', drift: 0.35, aggression: 0.8, transmission: 'auto', temper: temper(0.6, 0.3, 0, 1, 0.3) },
  { id: 'akira-akimoto', name: 'AKIRA AKIMOTO', nick: 'AKIRA AKIMOTO', nickJp: 'アキラ・アキモト', level: 'S', rating: 90, style: 'clean', carId: 'f40', paint: null, quote: 'A teoria eu já tenho. Hoje é a prática.', drift: 0.6, aggression: 0.7, transmission: 'manual', temper: temper(0.5, 0.4, 0.1, 0.9, 0.3) },
];

/** The masked drivers (X): these two appear once every rival above carries a WIN stamp. */
export const MASKED: readonly RivalProfile[] = [
  { id: 'no-name', name: '???', nick: 'NO NAME', nickJp: 'ノーネーム', level: 'X', rating: 93, style: 'grip', carId: 'lamborghini-countach', paint: null, quote: 'Nome não importa. Só a linha de chegada.', drift: 0.35, aggression: 0.85, transmission: 'manual', temper: temper(0.5, 0.4, 0.1, 0.9, 0.2) },
  { id: 'unknown-girl', name: '???', nick: 'UNKNOWN GIRL', nickJp: 'アンノウン・ガール', level: 'X', rating: 96, style: 'drift', carId: 'mclaren-elva', paint: null, quote: 'Miau. Tchau.', drift: 0.9, aggression: 0.8, transmission: 'auto', temper: temper(0.8, 0.5, 0.2, 0.5, 0.9) },
];

/** The last boss, leader of the masked drivers: appears after both of them are beaten. */
export const BOSS: RivalProfile = {
  id: 'nameless-leader', name: '???', nick: 'NAMELESS LEADER', nickJp: 'ネームレス・リーダー', level: 'X', rating: 100, style: 'clean', carId: 'mclaren-f1lm', paint: null,
  quote: 'Eles correm por mim. Eu corro pela última luz da estrada.', drift: 0.75, aggression: 0.9, transmission: 'manual', temper: temper(0.6, 0.5, 0, 1, 0.3),
};

export const ALL_RIVALS: readonly RivalProfile[] = [...RIVALS, ...MASKED, BOSS];

/** SP at each level's anchor (the player always has 100); a rival's own SP is read at its rating. */
export const RIVAL_SP: Record<RivalLevel, number> = { D: 70, C: 80, B: 100, A: 115, S: 130, X: 150 };
export const PLAYER_SP = 100;
/** The rival's SP: its rating on the level table, to the nearest 5. */
export function rivalSp(rival: Pick<RivalProfile, 'rating'>): number {
  return Math.round(byRating(RIVAL_SP, rival.rating) / 5) * 5;
}

/** The first roster's ids (R211) and who took their place (R213), by car: a saved choice or WIN stamp carries over. */
const RENAMED: Record<string, string> = {
  'paper-lantern': 'trouble-double', domenica: 'mercant-man', 'rush-hour': 'mafuni',
  'riviera-blade': 'miss-brah', 'moon-pass': 'nana-f', 'twelve-hearts': 'baddie-annie',
  'neon-viper': 'angel-revenge', 'black-rotor': 'agent-nitro', contromano: 'agent-wheel', 'pearl-storm': 'silver-eye', 'last-light': 'nameless-leader',
};
export function migrateRivalId(id: string): string {
  return RENAMED[id] ?? id;
}

/** R339: the regulars removed from the game for good (never bring them back; their art is in source-assets/rivals/unused/). */
export const REMOVED_RIVALS: readonly string[] = ['mercant-man-ii', 'gamer-gt123', 'ryu-dragon', 'ryan-martinez', 'royal-clown', 'agent-nitro-ii', 'backfire'];

/** R339: whether an id (after migration) is a rival still in the game (saved WIN stamps of removed ones are dropped). */
export function isRival(id: string): boolean {
  const wanted = migrateRivalId(id);
  return ALL_RIVALS.some(rival => rival.id === wanted);
}

export function rivalById(id: string | null | undefined): RivalProfile {
  const wanted = id ? migrateRivalId(id) : id;
  return ALL_RIVALS.find(rival => rival.id === wanted) ?? RIVALS[0];
}

export function rivalCar(rival: RivalProfile): CarConfig {
  return CARS.find(car => car.id === rival.carId) ?? CARS[0];
}

/** Rivals on the RIVAL SELECT: the regulars; the masked pair once all of them are beaten; the boss after the pair. */
export function selectableRivals(wins: ReadonlySet<string>): RivalProfile[] {
  if (!RIVALS.every(rival => wins.has(rival.id))) return [...RIVALS];
  return MASKED.every(rival => wins.has(rival.id)) ? [...RIVALS, ...MASKED, BOSS] : [...RIVALS, ...MASKED];
}

/** What a new WIN stamp opened on the RIVAL SELECT (null: nothing new). */
export function unlockedBy(before: ReadonlySet<string>, after: ReadonlySet<string>): 'masked' | 'boss' | null {
  const had = selectableRivals(before).length;
  const now = selectableRivals(after);
  if (now.length <= had) return null;
  return now.includes(BOSS) ? 'boss' : 'masked';
}

/** The rival's paint: its own colour if the car can be repainted, else the factory colour. */
export function rivalPaint(rival: RivalProfile): string {
  const car = rivalCar(rival);
  return car.fixedPaint || !rival.paint ? car.color : rival.paint;
}

/** The rival's colour on the screens (HUD bar, plates, map dot): its paint, or the duel green when that is too dark to read. */
export const RIVAL_GREEN = '#3ddc6a';
export function rivalAccent(rival: RivalProfile): string {
  const paint = rivalPaint(rival);
  const hex = /^#?([0-9a-f]{6})$/i.exec(paint)?.[1];
  if (!hex) return RIVAL_GREEN;
  const value = parseInt(hex, 16);
  const luma = (0.2126 * ((value >> 16) & 255) + 0.7152 * ((value >> 8) & 255) + 0.0722 * (value & 255)) / 255;
  return luma >= 0.2 ? paint : RIVAL_GREEN;
}
