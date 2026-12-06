/**
 * Song titles for the eurobeat generator (R288): original English titles in the genre's manner (night, speed,
 * fire, hearts, mountains), each with its katakana reading, from a seeded word grammar. Every title is checked
 * against a list of well-known Super Eurobeat / Initial D titles and the game's own songs, so a generated song never
 * borrows a real song's name.
 */

/** Words and their katakana readings, by role. */
const ADJECTIVES: Record<string, string> = {
  MIDNIGHT: 'ミッドナイト', NEON: 'ネオン', CRIMSON: 'クリムゾン', SILVER: 'シルバー', GOLDEN: 'ゴールデン', ELECTRIC: 'エレクトリック',
  BURNING: 'バーニング', RISING: 'ライジング', FINAL: 'ファイナル', WILD: 'ワイルド', HYPER: 'ハイパー', ETERNAL: 'エターナル',
  LONELY: 'ロンリー', VELVET: 'ベルベット', COSMIC: 'コズミック', PHANTOM: 'ファントム', DIAMOND: 'ダイヤモンド', STARLIGHT: 'スターライト',
  SHINING: 'シャイニング', BLAZING: 'ブレイジング', ROLLING: 'ローリング', TWILIGHT: 'トワイライト', INFINITE: 'インフィニット',
  SCARLET: 'スカーレット', SECRET: 'シークレット', DANGEROUS: 'デンジャラス', ENDLESS: 'エンドレス', SUPERSONIC: 'スーパーソニック',
  RADIANT: 'レイディアント', SAVAGE: 'サベージ', MAGNETIC: 'マグネティック', ATOMIC: 'アトミック', FEARLESS: 'フィアレス',
};
const NOUNS: Record<string, string> = {
  FIRE: 'ファイアー', NIGHT: 'ナイト', HEART: 'ハート', DREAM: 'ドリーム', SPEED: 'スピード', DRIFT: 'ドリフト', CORNER: 'コーナー',
  HIGHWAY: 'ハイウェイ', MOUNTAIN: 'マウンテン', ENGINE: 'エンジン', TURBO: 'ターボ', REDLINE: 'レッドライン', THUNDER: 'サンダー',
  LIGHTNING: 'ライトニング', STAR: 'スター', ANGEL: 'エンジェル', DEVIL: 'デビル', FIGHTER: 'ファイター', RUNNER: 'ランナー',
  RACER: 'レーサー', MACHINE: 'マシーン', HORIZON: 'ホライズン', MOONLIGHT: 'ムーンライト', SUNRISE: 'サンライズ', SHADOW: 'シャドウ',
  ROCKET: 'ロケット', GRAVITY: 'グラビティ', VELOCITY: 'ベロシティ', LEGEND: 'レジェンド', PARADISE: 'パラダイス', FANTASY: 'ファンタジー',
  EMOTION: 'エモーション', VISION: 'ビジョン', PASSION: 'パッション', MEMORY: 'メモリー', TIGER: 'タイガー', DRAGON: 'ドラゴン',
  PHOENIX: 'フェニックス', EXPRESS: 'エクスプレス', OVERDRIVE: 'オーバードライブ', HAIRPIN: 'ヘアピン', COUNTDOWN: 'カウントダウン',
  SIGNAL: 'シグナル', SPARK: 'スパーク', BOOST: 'ブースト', STORM: 'ストーム', BLADE: 'ブレード', HUNTER: 'ハンター', WARRIOR: 'ウォリアー',
  EMPIRE: 'エンパイア', COMET: 'コメット', METEOR: 'メテオ', SATELLITE: 'サテライト', HURRICANE: 'ハリケーン', VOLTAGE: 'ボルテージ',
  RHYTHM: 'リズム', TRIGGER: 'トリガー', MIRAGE: 'ミラージュ', ECLIPSE: 'イクリプス', HEARTBEAT: 'ハートビート', TEMPTATION: 'テンプテーション',
  FREEDOM: 'フリーダム', DESIRE: 'デザイア', ILLUSION: 'イリュージョン', CIRCUIT: 'サーキット', TARMAC: 'ターマック', SLIPSTREAM: 'スリップストリーム',
};
const VERBS: Record<string, string> = {
  CHASE: 'チェイス', BREAK: 'ブレイク', IGNITE: 'イグナイト', TOUCH: 'タッチ', SHAKE: 'シェイク', CATCH: 'キャッチ', BURN: 'バーン',
  RIDE: 'ライド', SHOOT: 'シュート', FEEL: 'フィール', CRASH: 'クラッシュ', STEAL: 'スティール', FOLLOW: 'フォロー', SAVE: 'セーブ',
  CROSS: 'クロス', ESCAPE: 'エスケープ', UNLEASH: 'アンリーシュ', OVERTAKE: 'オーバーテイク',
};
const SMALL: Record<string, string> = {
  THE: 'ザ', OF: 'オブ', MY: 'マイ', YOUR: 'ユア', IN: 'イン', ON: 'オン', TONIGHT: 'トゥナイト', AGAIN: 'アゲイン', FOREVER: 'フォーエバー',
  BABY: 'ベイビー', LOVE: 'ラブ', ZONE: 'ゾーン', LINE: 'ライン', GIRL: 'ガール', BOY: 'ボーイ', CITY: 'シティ', ROAD: 'ロード',
};
const READING: Record<string, string> = { ...ADJECTIVES, ...NOUNS, ...VERBS, ...SMALL };

/**
 * Well-known Super Eurobeat and Initial D titles (and a few famous J-pop/eurodance ones) a generated title must
 * not equal or contain, normalized to capital letters and single spaces.
 */
export const KNOWN_TITLES: readonly string[] = [
  'NIGHT OF FIRE', 'DEJA VU', 'RUNNING IN THE 90S', 'GAS GAS GAS', 'SPACE BOY', 'THE TOP', 'RAGE YOUR DREAM', 'DOGFIGHT',
  'BREAK IN2 THE NITE', 'BREAK INTO THE NIGHT', 'AROUND THE WORLD', 'GET ME POWER', 'KILLING MY LOVE', 'REMEMBER ME', 'BACK ON THE ROCKS',
  'BEAT OF THE RISING SUN', 'SPEEDY SPEED BOY', 'CRAZY FOR LOVE', 'BURNING UP FOR YOU', 'WINGS OF FIRE', 'GOLDEN AGE', 'SUPER DRIVER',
  'GRAND PRIX', 'POWER', 'GAMBLE RUMBLE', 'KISS ME', 'MAKE UP YOUR MIND', 'STOP YOUR SELF CONTROL', 'DONT STAND SO CLOSE', 'FOREVER YOUNG',
  'TAKE ME HIGHER', 'NIGHT FEVER', 'MAX POWER', 'FLY AWAY', 'LOVE IS IN DANGER', 'DANCING', 'HEARTBEAT', 'BLAZIN BEAT', 'RIDER', 'LUPIN',
  'DONT STOP THE MUSIC', 'BOOM BOOM FIRE', 'RAISE ME UP', 'NO ONE SLEEP IN TOKYO', 'CRAZY LITTLE LOVER', 'DANCING QUEEN', 'BURNIN UP',
  'BLACK OUT', 'FIRE FIRE', 'HURRICANE', 'JUNGLE FIRE', 'ONE NIGHT IN ARABIA', 'SPEED CAR', 'SPEED LOVER', 'MIDNIGHT GAMBLER',
  'HIGHWAY STAR', 'GET WILD', 'TWO HEARTS', 'MAGIC', 'KINGDOM', 'SPEEDWAY', 'MIDNIGHT LOVER', 'ADRENALINE', 'TAKE ON ME', 'WILD FANTASY',
  'WILD NIGHT', 'WINNING RUN', 'WONDERFUL LIFE', 'NIGHT LIGHTS', 'LOVE IS CHANGING', 'DANCING ON THE BEACH', 'BLUE EYES', 'ROCK ME',
  'STAY', 'PRINCE OF THE NIGHT', 'DREAM OF LOVE', 'SPEED OF LOVE', 'HOT VISION', 'LOVE CRASH', 'GOOD NIGHT', 'SUPER EUROBEAT',
  'EUROBEAT FANTASY', 'NIGHT OF THE FIRE', 'FIRE OF LOVE', 'STARLIGHT', 'SATELLITE', 'MILLION MILES', 'HEART OF GOLD', 'ROCKET MAN',
  'THUNDER IN MY HEART', 'DANGER ZONE', 'HIGHWAY TO HELL', 'SHADOW OF LOVE', 'FIRE IN MY HEART', 'KING OF SPEED', 'LEGEND OF SPEED',
  'BURNING HEART', 'ETERNAL FLAME', 'ROLLING STAR', 'TIGER EYES', 'EYE OF THE TIGER', 'SPEED KING', 'CHASE THE SUN', 'TOUCH THE SKY',
  'ENGINE OF LOVE', 'MOONLIGHT SHADOW', 'MIDNIGHT EXPRESS', 'THE FINAL COUNTDOWN', 'FINAL COUNTDOWN', 'SHINING STAR', 'NEVER GONNA',
  'VELFARRE', 'NITRO', 'TURBO LOVER', 'CRAZY NIGHT', 'FANTASY', 'PARADISE', 'NIGHT FIRE', 'LIGHTNING', 'THUNDERSTRUCK', 'DEVIL MAY CRY',
  'BLADE RUNNER', 'DRIFTER', 'NIGHT RIDER', 'KNIGHT RIDER', 'HEARTBREAKER', 'HUNTER', 'TEMPTATION', 'EMOTION', 'PASSION', 'ILLUSION',
  // The game's own songs.
  'NEON APEX', 'COUNTER STEER', 'COASTLINE RUSH', 'MIDNIGHT REDLINE',
];

/** Brands, models and places a title must not name. */
const AVOID = /\b(SKYLINE|SILVIA|TRUENO|LEVIN|SUPRA|NSX|IMPREZA|EVO|LANCER|AKINA|MYOGI|USUI|IROHAZAKA|HARUNA|INITIAL|EUROBEAT)\b/;

export const normalizeTitle = (title: string) => title.toUpperCase().replace(/[’']/g, '').replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Whether a title is free: not a known title, not containing one (multi-word ones), no brand or place. */
export function titleIsFree(title: string): boolean {
  const normal = normalizeTitle(title);
  if (AVOID.test(normal)) return false;
  return !KNOWN_TITLES.some(known => {
    const k = normalizeTitle(known);
    return normal === k || (k.includes(' ') && ` ${normal} `.includes(` ${k} `));
  });
}

/** Katakana reading of a title made of known words, joined with the middle dot. */
export function titleReading(title: string): string {
  return normalizeTitle(title).split(' ').map(word => READING[word] ?? '').join('・');
}

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const keys = (record: Record<string, string>) => Object.keys(record);

/** Title patterns, weighted: two-word names, "X OF Y", "VERB THE NOUN", "NOUN TONIGHT", "NOUN IN THE NIGHT"… */
const PATTERNS: readonly [number, (rng: () => number) => string][] = [
  [5, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, keys(NOUNS))}`],
  [3, rng => `${pick(rng, keys(NOUNS))} ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(NOUNS))} OF ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(VERBS))} THE ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(VERBS))} MY ${pick(rng, keys(NOUNS))}`],
  [1, rng => `${pick(rng, keys(VERBS))} YOUR ${pick(rng, keys(NOUNS))}`],
  [1, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, keys(NOUNS))} ${pick(rng, ['TONIGHT', 'AGAIN', 'FOREVER', 'BABY'])}`],
  [1, rng => `${pick(rng, keys(NOUNS))} ${pick(rng, ['TONIGHT', 'AGAIN', 'FOREVER'])}`],
  [1, rng => `${pick(rng, keys(NOUNS))} IN THE ${pick(rng, ['NIGHT', 'CITY', 'ZONE', 'STORM', 'MOONLIGHT'])}`],
  [1, rng => `${pick(rng, keys(NOUNS))} ON THE ${pick(rng, ['ROAD', 'LINE', 'HIGHWAY', 'MOUNTAIN', 'TARMAC'])}`],
  [1, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, ['GIRL', 'BOY', 'LOVE', 'CITY'])}`],
];
const TOTAL = PATTERNS.reduce((sum, [weight]) => sum + weight, 0);

/** An original title and its reading; `used` (normalized titles) keeps a batch free of repeats. */
export function songTitle(rng: () => number, used: Set<string> = new Set()): { title: string; jp: string } {
  for (let attempt = 0; attempt < 400; attempt++) {
    let roll = rng() * TOTAL;
    const pattern = PATTERNS.find(([weight]) => (roll -= weight) < 0)?.[1] ?? PATTERNS[0][1];
    const title = pattern(rng);
    const words = title.split(' ');
    // No word twice ("FIRE OF FIRE") and nothing a real song is called.
    if (new Set(words).size !== words.length || !titleIsFree(title) || used.has(normalizeTitle(title))) continue;
    used.add(normalizeTitle(title));
    return { title, jp: titleReading(title) };
  }
  throw new Error('no free title left');
}

/** URL-safe id of a title. */
export const titleId = (title: string) => normalizeTitle(title).toLowerCase().replace(/ /g, '-');
