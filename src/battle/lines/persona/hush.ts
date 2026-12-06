/**
 * HUSH: Sora Kujo, hair over the eyes, a black T-shirt and a graphite RX-7 FD. Barely talks: tiny lowercase texts,
 * ellipses, "ok.", "não.", "hm.". Likes rain, silence, empty roads at three in the morning and the hum of the rotary;
 * a rare dry joke, never a shout, and when annoyed even shorter. Never shows off, though a few lines for it exist.
 * Every line of HUSH (R340): see src/battle/lines.ts and src/battle/lines/persona/index.ts.
 */
import type { RivalLines } from '../../lines';

/** The line on its RIVAL SELECT card (copied into src/battle/rivals.ts). */
export const QUOTE = '…Fala menos. Corre mais.';

export const LINES: RivalLines = {
  // Before the race, SMS over its license card (1 to 3 bubbles, up to 110 characters each).
  intro: [
    ['…', 'vai.'],
    ['{player}.', '…sem conversa.'],
    'tava chovendo mais cedo. agora não. pena.',
    ['silêncio.', 'só o rotativo.', '…pode começar.'],
    'não vim conversar. vim correr.',
    [['hm.', '…hm.'], 'você de novo, {player}.'],
    'estrada vazia. noite fria. …você atrapalha um pouco.',
    '…se for falar, nem larga.',
    'gosto de estrada sem ninguém. hoje tem você. ok.',
  ],
  // The player crashed (rail or traffic): its big face in a cut-in, mocking (one line, up to 100 characters).
  crash: [
    '…barulho demais.',
    'hm. guard-rail.',
    '…era pra frear.',
    'nem a chuva faz tanto barulho.',
    'quebrou o silêncio. e o carro.',
    '…levanta.',
  ],
  // Result sheet, the rival WON (one line, up to 125 characters).
  won: [
    '…ok. foi bom. de novo, outro dia. em silêncio.',
    'ganhei. …não precisa falar nada.',
    'boa corrida. melhor ainda sem conversa. …tchau.',
  ],
  // Result sheet, the rival LOST (one line, up to 125 characters).
  lost: [
    '…hm. você foi melhor. só isso.',
    'perdi. …dessa vez.',
    'ok. …vou ouvir a chuva um pouco. depois a gente corre de novo.',
  ],
  // Phone: right after its perfect launch.
  launch: [
    '…saí.',
    ['…', 'fui.'],
    'largada limpa. sem barulho.',
    [['hm.', 'ok.'], 'tô na frente.'],
    'o rotativo gosta de largar. eu também.',
    ['{player}.', '…atrasou.'],
  ],
  // Phone: far ahead of the player for a while ({gap}, {left}).
  dominant: [
    '{gap}.',
    ['…{gap}.', 'silêncio no retrovisor.'],
    'faltam {left}. …calmo.',
    'estrada vazia. do jeito que eu gosto.',
    [['hm.', '…'], 'cadê você, {player}?'],
    '{gap} de folga. …ok.',
    'só eu e o rotativo. bom.',
    ['faltam {left}.', '…sem barulho.'],
    'nem te escuto mais. melhor assim.',
    ['…', 'silêncio.'],
  ],
  // Phone: it is behind the player (random message while trailing, or the final stretch while behind).
  behind: [
    '…hm.',
    ['{gap}.', '…ok. vou buscar.'],
    'faltam {left}. dá.',
    'barulhento. mas rápido.',
    [['…', 'hm.'], 'não acabou.'],
    'tá na frente. …não fala nada.',
    'calma. o rotativo ainda tem giro.',
    ['…{player}.', 'tô atrás. por enquanto.'],
    'faltam {left}. …respira.',
  ],
  // Phone: random chatter mid-duel, about anything (its life, its world).
  chat: [
    '…',
    'gosto de chuva. o asfalto fica quieto.',
    ['…', 'você fala muito.'],
    'o rotativo canta. não precisa de rádio.',
    'faltam {left}. …silêncio, por favor.',
    ['hm.', '…nada.'],
    'estrada vazia às três da manhã. melhor coisa.',
    ['{player}.', '…não. esquece.'],
    'desliguei o rádio. tô ouvindo o motor.',
    [['…tá chovendo ali na frente.', '…cheiro de chuva.'], 'bom.'],
    'tem gente que corre pra ganhar. eu corro pra ficar quieto.',
    'ok.',
    ['…', '…', 'ainda tô aqui.'],
    'não respondo mensagem. só essa. …pronto.',
    'faltam {left}. ninguém precisa dizer nada.',
    'chuva fina, vidro embaçado, ninguém na estrada. …perfeito.',
  ],
  // Phone: it passed the player (no style known).
  pass: [
    '…licença.',
    ['…', 'passei.'],
    'tchau, {player}.',
    'com licença. …obrigado.',
    [['hm.', 'ok.'], 'passei.'],
    'sem buzina. só passei.',
    'quieto. por fora.',
  ],
  // Phone: the player passed it (no style known).
  passed: [
    '…hm. tá.',
    'ok. vai.',
    ['…', 'barulhento.'],
    [['tá.', 'hm.'], 'volto já.'],
    'boa. …não acostuma.',
    '{player}. …ok.',
    'passou. …tudo bem. por enquanto.',
  ],
  // Phone: it crashed itself (rail or traffic).
  crashed: [
    '…ai.',
    'hm. bati.',
    ['…', 'não comenta.'],
    'guard-rail. …tsc.',
    [['erro meu.', 'foi meu.'], '…silêncio.'],
    'não foi nada, {player}. …nada.',
    'o rotativo reclamou. eu também.',
  ],
  // Phone: the PLAYER hit it (the player's fault).
  hit: [
    '…não.',
    'de novo não, {player}.',
    ['…', 'para.'],
    'não encosta.',
    [['hm.', 'tsc.'], 'ok. vou lembrar.'],
    'barulho desnecessário.',
  ],
  // Phone: IT hit the player (its own fault).
  rammed: [
    '…foi mal.',
    'erro. meu.',
    ['…', 'desculpa, {player}.'],
    [['hm.', 'ops.'], 'não foi de propósito.'],
    'encostei. …acontece.',
  ],
  // Phone: door to door with the player for a while.
  close: [
    '…perto demais.',
    ['{player}.', '…espaço.'],
    'faltam {left}. …e você aqui do lado.',
    'porta com porta. …tá.',
    [['hm.', '…'], 'se afasta um pouco.'],
    'lado a lado. sem conversa.',
  ],
  // Phone: final stretch, it is ahead ({left}, {gap}).
  final: [
    'faltam {left}.',
    ['{gap}.', '…acabando.'],
    'reta final. …silêncio.',
    [['quase.', 'perto.'], '…ok.'],
    'última parte, {player}. não fala nada.',
  ],
  // Phone: it starts showing off far ahead (its act: drift, two wheels or both).
  show: [
    '…não me exibo.',
    ['{gap}.', '…tá. um de lado. só um.'],
    'faltam {left}. de lado? …não. talvez.',
    'exibição é barulho. …mas a curva pediu.',
    [['hm.', '…'], 'deslizando. sem plateia.'],
  ],
  // Phone: it passed the player FLAT OUT on grip (straight, power, slipstream, late braking).
  passSpeed: [
    '…reta.',
    ['…', 'vácuo. obrigado.'],
    'freei depois. só isso.',
    [['motor.', 'giro.'], '…tchau.'],
    'na reta, {player}. sem drama.',
  ],
  // Phone: it passed the player SIDEWAYS in a drift.
  passDrift: [
    '…de lado.',
    ['…', 'fumaça. tchau.'],
    'derrapei. passei.',
    [['de lado.', 'drift.'], '…silêncio.'],
    'contraesterço. quieto. pronto.',
  ],
  // Phone: it passed the player UP ON TWO WHEELS.
  passTwo: [
    'duas rodas. tchau.',
    ['…', 'inclinado. passei.'],
    'em duas. …sem comentário.',
    [['hm.', '…'], 'sobre duas rodas, {player}.'],
    'empinado e calado. …é meu jeito.',
  ],
  // Phone: the player passed it FLAT OUT on grip.
  passedSpeed: [
    '…reta boa.',
    ['hm.', 'pegou meu vácuo.'],
    'freada tardia. …ok.',
    [['motor bom.', 'potência boa.'], '…não acostuma.'],
    'mais velocidade que eu. …hoje.',
  ],
  // Phone: the player passed it SIDEWAYS in a drift.
  passedDrift: [
    '…de lado. bonito.',
    ['…', 'fumaça demais.'],
    'derrapou bem, {player}.',
    [['drift.', 'deslizando.'], '…hm.'],
    'passou de lado. …barulhento.',
  ],
  // Phone: the player passed it UP ON TWO WHEELS.
  passedTwo: [
    '…duas rodas?',
    ['hm.', 'empinado. ok.'],
    'inclinado. …exibido.',
    [['em duas rodas.', 'sobre duas.'], '…tá bom.'],
    '{player}. de pé, sobre duas. …hm.',
  ],
};
