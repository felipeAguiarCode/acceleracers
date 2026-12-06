/**
 * Tune titles for the neo-noir jazz generator (R290): original English titles in the manner of after-hours jazz and
 * crime films (rain, neon, smoke, alibis, last calls, empty diners), each with its katakana reading, from a seeded
 * word grammar. Every title is checked against a list of well-known jazz standards, noir themes and crime films, so a
 * generated tune never borrows a real one's name.
 */

const ADJECTIVES: Record<string, string> = {
  WET: 'ウェット', VELVET: 'ベルベット', CRIMSON: 'クリムゾン', SMOKY: 'スモーキー', LONELY: 'ロンリー', QUIET: 'クワイエット',
  SILENT: 'サイレント', HOLLOW: 'ホロウ', FADED: 'フェイデッド', BROKEN: 'ブロークン', COLD: 'コールド', EMPTY: 'エンプティ',
  BLUE: 'ブルー', GREY: 'グレイ', AMBER: 'アンバー', SCARLET: 'スカーレット', VIOLET: 'バイオレット', MIDNIGHT: 'ミッドナイト',
  LATE: 'レイト', LAST: 'ラスト', NAMELESS: 'ネームレス', CROOKED: 'クルックド', DISTANT: 'ディスタント', FLICKERING: 'フリッカリング',
  SLOW: 'スロー', BITTER: 'ビター', STOLEN: 'ストールン', CHROME: 'クローム', NEON: 'ネオン', DIM: 'ディム', UNLIT: 'アンリット',
  RAINY: 'レイニー', SLEEPLESS: 'スリープレス', HUSHED: 'ハッシュト', TARNISHED: 'ターニッシュト', PALE: 'ペイル', MOONLESS: 'ムーンレス',
};
const NOUNS: Record<string, string> = {
  RAIN: 'レイン', NEON: 'ネオン', SMOKE: 'スモーク', ALLEY: 'アレイ', MOTEL: 'モーテル', PRECINCT: 'プリシンクト', ALIBI: 'アリバイ',
  WITNESS: 'ウィットネス', CONFESSION: 'コンフェッション', LULLABY: 'ララバイ', SERENADE: 'セレナーデ', ELEGY: 'エレジー', LAMENT: 'ラメント',
  REQUIEM: 'レクイエム', BALLAD: 'バラード', BLUES: 'ブルース', FOOTSTEPS: 'フットステップス', ECHO: 'エコー', MIRROR: 'ミラー',
  GLASS: 'グラス', ASHTRAY: 'アッシュトレイ', ROOFTOP: 'ルーフトップ', HARBOR: 'ハーバー', PIER: 'ピア', FOG: 'フォグ', SUBWAY: 'サブウェイ',
  TAXI: 'タクシー', DINER: 'ダイナー', JUKEBOX: 'ジュークボックス', STREETLAMP: 'ストリートランプ', BLINDS: 'ブラインド', SIREN: 'サイレン',
  WHISKEY: 'ウイスキー', BOURBON: 'バーボン', LIPSTICK: 'リップスティック', CIGARETTE: 'シガレット', TRENCHCOAT: 'トレンチコート',
  DETECTIVE: 'ディテクティブ', SHADOW: 'シャドウ', STRANGER: 'ストレンジャー', GHOST: 'ゴースト', SECRET: 'シークレット', PROMISE: 'プロミス',
  RUMOR: 'ルーマー', MEMORY: 'メモリー', ASPHALT: 'アスファルト', PAVEMENT: 'ペイブメント', DOORWAY: 'ドアウェイ', STAIRWELL: 'ステアウェル',
  ELEVATOR: 'エレベーター', PAWNSHOP: 'ポーンショップ', HOTEL: 'ホテル', LOBBY: 'ロビー', RADIO: 'レディオ', STATIC: 'スタティック',
  TELEPHONE: 'テレフォン', LETTER: 'レター', ORCHID: 'オーキッド', EMBER: 'エンバー', SKYLIGHT: 'スカイライト', OVERPASS: 'オーバーパス',
  CANAL: 'カナル', TRAMLINE: 'トラムライン', CLUE: 'クルー', VERDICT: 'バーディクト', TRAIL: 'トレイル', DUSK: 'ダスク', HUSH: 'ハッシュ',
};
const PLACES: Record<string, string> = {
  DINER: 'ダイナー', MOTEL: 'モーテル', HARBOR: 'ハーバー', PIER: 'ピア', STATION: 'ステーション', BAR: 'バー', CLUB: 'クラブ',
  HOTEL: 'ホテル', ROOFTOP: 'ルーフトップ', PRECINCT: 'プリシンクト', DOCKS: 'ドックス', CORNER: 'コーナー', LOUNGE: 'ラウンジ',
};
const TIMES: Record<string, string> = {
  '2 AM': 'ツー・エーエム', '3 AM': 'スリー・エーエム', '4 AM': 'フォー・エーエム', DUSK: 'ダスク', CLOSING: 'クロージング',
};
const SMALL: Record<string, string> = {
  THE: 'ザ', OF: 'オブ', AT: 'アット', IN: 'イン', ON: 'オン', AFTER: 'アフター', UNDER: 'アンダー', NO: 'ナンバー', FOR: 'フォー',
  AND: 'アンド', ROOM: 'ルーム', FLOOR: 'フロア', LINE: 'ライン', '9': 'ナイン', '12': 'トゥエルブ', '13': 'サーティーン', '309': 'スリーオーナイン',
  '414': 'フォーワンフォー', SHIFT: 'シフト', NIGHT: 'ナイト', CITY: 'シティ', STREET: 'ストリート', AM: 'エーエム', '2': 'ツー', '3': 'スリー',
  '4': 'フォー', LAST: 'ラスト', CALL: 'コール', CLOSING: 'クロージング', TIME: 'タイム', GRAVEYARD: 'グレイブヤード', NOCTURNE: 'ノクターン',
};
const READING: Record<string, string> = { ...ADJECTIVES, ...NOUNS, ...PLACES, ...SMALL };

/**
 * Well-known jazz standards, noir and crime-jazz themes, neo-noir films and their songs a title must not equal or
 * contain, normalized to capital letters and single spaces.
 */
export const KNOWN_TITLES: readonly string[] = [
  // Standards and ballads.
  'ROUND MIDNIGHT', 'ROUND ABOUT MIDNIGHT', 'BLUE IN GREEN', 'SO WHAT', 'NAIMA', 'MOANIN', 'BLACK COFFEE', 'CRY ME A RIVER',
  'NIGHT TRAIN', 'CARAVAN', 'BODY AND SOUL', 'STELLA BY STARLIGHT', 'SUMMERTIME', 'IN A SENTIMENTAL MOOD', 'ANGEL EYES', 'LUSH LIFE',
  'MY FUNNY VALENTINE', 'AUTUMN LEAVES', 'LAURA', 'HARLEM NOCTURNE', 'MOOD INDIGO', 'SOLITUDE', 'LEFT ALONE', 'GOODBYE PORK PIE HAT',
  'BLUE MONK', 'MISTY', 'BLUE NOTE', 'NIGHT AND DAY', 'A NIGHT IN TUNISIA', 'NIGHT IN TUNISIA', 'NIGHT LIGHTS', 'NIGHT MIST BLUES',
  'BLUE RAIN', 'RAIN CHECK', 'STORMY WEATHER', 'IT NEVER ENTERED MY MIND', 'ALONE TOGETHER', 'YOU DONT KNOW WHAT LOVE IS',
  'WHEN SUNNY GETS BLUE', 'GLOOMY SUNDAY', 'STRANGE FRUIT', 'IN THE WEE SMALL HOURS', 'WEE SMALL HOURS', 'ONE FOR MY BABY',
  'SMOKE GETS IN YOUR EYES', 'SMOKE RINGS', 'BLUE VELVET', 'VELVET MOON', 'MIDNIGHT SUN', 'MIDNIGHT BLUE', 'MIDNIGHT TRAIN',
  'MIDNIGHT SPECIAL', 'BLUES IN THE NIGHT', 'AFTER HOURS', 'AFTER MIDNIGHT', 'LAST CALL', 'CLOSING TIME', 'LAMENT', 'ELEGY',
  'PEEL ME A GRAPE', 'FEVER', 'WHISPER NOT', 'DJANGO', 'FOOTPRINTS', 'SPEAK NO EVIL', 'INFANT EYES', 'NEFERTITI', 'ESP',
  'ALL BLUES', 'FLAMENCO SKETCHES', 'BLUE SEVEN', 'BLUE BOSSA', 'SONG FOR MY FATHER', 'TAKE FIVE', 'BLUE RONDO', 'SECRET LOVE',
  'NATURE BOY', 'MOONLIGHT IN VERMONT', 'DARN THAT DREAM', 'I FALL IN LOVE TOO EASILY', 'BUT BEAUTIFUL', 'SOUL EYES',
  'DOLPHIN DANCE', 'MAIDEN VOYAGE', 'CANTALOUPE ISLAND', 'WATERMELON MAN', 'CHAMELEON', 'BIRDLAND', 'WALTZ FOR DEBBY',
  'PEACE PIECE', 'LONELY WOMAN', 'LONELY TOWN', 'LONELY AVENUE', 'EMPTY BALLROOM BLUES', 'BLUE AND SENTIMENTAL', 'SENTIMENTAL JOURNEY',
  'HARLEM NIGHTS', 'THE NEARNESS OF YOU', 'EVERYTHING HAPPENS TO ME', 'DETOUR AHEAD', 'GHOST OF A CHANCE', 'SKYLARK', 'STARDUST',
  // Noir, crime-jazz and neo-noir themes and films.
  'PETER GUNN', 'THE PINK PANTHER', 'PINK PANTHER', 'TEARS IN RAIN', 'BLADE RUNNER', 'LOVE THEME', 'CHINATOWN', 'TAXI DRIVER',
  'THE MAN WITH THE GOLDEN ARM', 'GOLDEN ARM', 'ELEVATOR TO THE GALLOWS', 'ASCENSEUR POUR L ECHAFAUD', 'TOUCH OF EVIL', 'THE THIRD MAN',
  'DOUBLE INDEMNITY', 'THE BIG SLEEP', 'THE LONG GOODBYE', 'LONG GOODBYE', 'KISS ME DEADLY', 'THE MALTESE FALCON', 'MALTESE FALCON',
  'LA CONFIDENTIAL', 'L A CONFIDENTIAL', 'MULHOLLAND DRIVE', 'LOST HIGHWAY', 'TWIN PEAKS', 'FALLING', 'LAURA PALMER', 'DRIVE',
  'NIGHTCALL', 'A REAL HERO', 'UNDER YOUR SPELL', 'COLLATERAL', 'HEAT', 'MIAMI VICE', 'CROCKETTS THEME', 'THIEF', 'MANHUNTER',
  'NIGHTHAWKS', 'NIGHT MOVES', 'KLUTE', 'BODY HEAT', 'BLOOD SIMPLE', 'SIN CITY', 'MILLERS CROSSING', 'THE NAKED CITY', 'NAKED CITY',
  'SWEET SMELL OF SUCCESS', 'ANATOMY OF A MURDER', 'ODDS AGAINST TOMORROW', 'MICKEY ONE', 'BULLITT', 'DIRTY HARRY', 'POINT BLANK',
  'THE TAKING OF PELHAM ONE TWO THREE', 'PELHAM', 'SHAFT', 'THEME FROM SHAFT', 'SUPERFLY', 'COWBOY BEBOP', 'TANK', 'RAIN',
  'THE REAL FOLK BLUES', 'SPACE LION', 'ASPHALT JUNGLE', 'THE ASPHALT JUNGLE', 'OUT OF THE PAST', 'THE KILLERS', 'CRISS CROSS',
  'GILDA', 'THE BLUE DAHLIA', 'BLUE DAHLIA', 'MILDRED PIERCE', 'SUNSET BOULEVARD', 'NIGHT AND THE CITY', 'THE NIGHT OF THE HUNTER',
  'NIGHT OF THE HUNTER', 'SECRET AGENT MAN', 'THE SECRET AGENT', 'JAMES BOND', 'GOLDFINGER', 'CASINO ROYALE', 'MAX PAYNE', 'LA NOIRE',
  'SLEEPLESS', 'BLUE MOON', 'MOON RIVER', 'HOTEL CALIFORNIA', 'HEARTBREAK HOTEL', 'RIDERS ON THE STORM', 'ROXANNE', 'BROKEN WINGS',
  'PAINT IT BLACK', 'BLACK ORCHID', 'GHOST TOWN', 'MIDNIGHT CITY', 'NIGHT SHIFT', 'GRAVEYARD SHIFT', 'COLD CASE', 'THE NAKED GUN',
  'STRANGER IN THE NIGHT', 'STRANGERS IN THE NIGHT', 'ROOM 237', 'ROOM 1408', 'SMOKE ON THE WATER', 'PURPLE RAIN', 'NOVEMBER RAIN',
  'SINGIN IN THE RAIN', 'RHYTHM OF THE RAIN', 'RAINY DAYS AND MONDAYS', 'RAINY NIGHT IN GEORGIA', 'FOOTSTEPS IN THE DARK',
  'NOCTURNE', 'GYMNOPEDIE', 'CLAIR DE LUNE', 'REVOLVER', 'NEON GENESIS', 'NEON LIGHTS', 'NEON MOON', 'VELVET UNDERGROUND',
  'AFTER THE RAIN', 'AFTER THE STORM', 'AFTER THE FALL', 'AFTER THE BALL', 'AFTER THE LOVE HAS GONE', 'AFTER THE GOLD RUSH', 'AFTER DARK',
  'UNDER THE BRIDGE', 'UNDER THE BOARDWALK', 'UNDER THE STREETLIGHT', 'UNDER THE RAIN', 'UNDER PRESSURE', 'LONELY STREET', 'SMOKE AND MIRRORS',
  'WHISKEY LULLABY', 'MIDNIGHT RAIN', 'NEON RAIN', 'SILENT WITNESS', 'MOTEL BLUES', 'TAXI BLUES', 'BLUE LETTER', 'SCARLET LETTER',
  'THE SCARLET LETTER', 'CRIMSON GHOST', 'BLUE ORCHID', 'COLD RAIN', 'BLUE SHADOW', 'GREY GHOST', 'PALE BLUE', 'BLUE MIRROR',
  'BROKEN GLASS', 'BROKEN PROMISE', 'BROKEN PROMISES', 'EMPTY GLASS', 'LIPSTICK TRACES', 'SECRET AGENT', 'THE WITNESS', 'WITNESS',
  'GLASS HOTEL', 'HOTEL LOBBY', 'GHOST RIDER', 'SHADOW DANCER', 'STRANGER THINGS', 'THE STRANGER', 'LATE NIGHT', 'QUIET NIGHTS',
  'BLUE BOURBON', 'WHISKEY BLUES', 'BOURBON STREET', 'BOURBON STREET BLUES', 'RAIN STREET', 'MEMORY LANE', 'MEMORY MOTEL',
  'HARBOR LIGHTS', 'STATION TO STATION', 'SUBWAY SERENADE', 'TELEPHONE LINE', 'LONELY LULLABY', 'LULLABY OF BIRDLAND', 'LULLABY OF THE LEAVES',
  // The game's own songs (the eurobeat radio).
  'MIDNIGHT DRAGON', 'BLAZING CORNER', 'ROLLING VOLTAGE', 'TWILIGHT CITY', 'NEON APEX', 'COUNTER STEER', 'COASTLINE RUSH', 'MIDNIGHT REDLINE',
];

/** Brands, real places and names a title must not carry. */
const AVOID = /\b(HARLEM|BROADWAY|MANHATTAN|BROOKLYN|CHICAGO|PARIS|TOKYO|SHINJUKU|HOLLYWOOD|MULHOLLAND|MARLOWE|SPADE|GUNN|BOND|DECKARD|NOIR|JAZZ)\b/;

export const normalizeTitle = (title: string) => title.toUpperCase().replace(/[’']/g, '').replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Whether a title is free: not a known title, not containing one (multi-word ones), no real name or place. */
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
  return normalizeTitle(title).split(' ').map(word => READING[word] ?? '').filter(Boolean).join('・');
}

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
const keys = (record: Record<string, string>) => Object.keys(record);

/** Title patterns, weighted: two-word names, "X OF THE Y", "AFTER THE X", "X AT 3 AM", "4 AM AT THE DINER", "ROOM 309"… */
const PATTERNS: readonly [number, (rng: () => number) => string][] = [
  [6, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, keys(NOUNS))}`],
  [3, rng => `${pick(rng, keys(NOUNS))} ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(NOUNS))} OF THE ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(NOUNS))} AT ${pick(rng, keys(TIMES))}`],
  [2, rng => `${pick(rng, ['AFTER', 'UNDER'])} THE ${pick(rng, keys(NOUNS))}`],
  [2, rng => `${pick(rng, keys(PLACES))} ${pick(rng, ['NOCTURNE', 'BLUES', 'SERENADE', 'LULLABY', 'ELEGY', 'BALLAD', 'REQUIEM'])}`],
  [1, rng => `${pick(rng, ['2 AM', '3 AM', '4 AM'])} AT THE ${pick(rng, keys(PLACES))}`],
  [1, rng => `${pick(rng, ['ROOM', 'FLOOR', 'LINE'])} ${pick(rng, ['9', '12', '13', '309', '414'])}`],
  [1, rng => `${pick(rng, keys(NOUNS))} ${pick(rng, ['STREET', 'CITY', 'LINE'])}`],
  [1, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, keys(PLACES))}`],
  [1, rng => `${pick(rng, keys(NOUNS))} AND ${pick(rng, keys(NOUNS))}`],
  [1, rng => `${pick(rng, keys(ADJECTIVES))} ${pick(rng, keys(NOUNS))} ${pick(rng, ['BLUES', 'NOCTURNE', 'LULLABY'])}`],
];
const TOTAL = PATTERNS.reduce((sum, [weight]) => sum + weight, 0);

/** An original title and its reading; `used` (normalized titles) keeps a batch free of repeats. */
export function tuneTitle(rng: () => number, used: Set<string> = new Set()): { title: string; jp: string } {
  for (let attempt = 0; attempt < 400; attempt++) {
    let roll = rng() * TOTAL;
    const pattern = PATTERNS.find(([weight]) => (roll -= weight) < 0)?.[1] ?? PATTERNS[0][1];
    const title = pattern(rng);
    const words = normalizeTitle(title).split(' ');
    // No word twice ("RAIN OF THE RAIN") and nothing a real tune or film is called.
    if (new Set(words).size !== words.length || !titleIsFree(title) || used.has(normalizeTitle(title))) continue;
    used.add(normalizeTitle(title));
    return { title, jp: titleReading(title) };
  }
  throw new Error('no free title left');
}

/** File-safe id of a title. */
export const titleId = (title: string) => normalizeTitle(title).toLowerCase().replace(/ /g, '-');
