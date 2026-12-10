/**
 * The songs the game plays (R288, R289). To change them, copy entries from a batch's catalog.md: each one is a seed,
 * the title the catalogue showed (pinned, since a batch re-draws a title another song already took) and the style or
 * form when the batch forced one; then run `npm run music`. The manifest lists these songs, each played once through
 * before the next one. Empty: `npm run music` renders the four original songs of eurobeat.ts (the game's songs until
 * R289), byte for byte; `npm run music -- --legacy --out=<dir>` renders those at any time.
 */
import type { SongRequest } from './compose.ts';

export const GAME_PLAYLIST: readonly SongRequest[] = [
  // The radio alternates styles, mixing the original four with the newer compositions.
  { seed: 1710082760, title: 'MIDNIGHT DRAGON', jp: 'ミッドナイト・ドラゴン', style: 'classic' },
  { seed: 3580652150, title: 'APEX AFTERGLOW', jp: 'エイペックス・アフターグロー', style: 'millennium' },
  { seed: 2045212897, title: 'REARVIEW THUNDER', jp: 'リアビュー・サンダー', style: 'hyper' },
  { seed: 4273143440, title: 'SUNRISE OVER ASPHALT', jp: 'サンライズ・オーバー・アスファルト', style: 'uplift' },
  { seed: 847205844, title: 'RUBY AFTER HOURS', jp: 'ルビー・アフター・アワーズ', style: 'classic' },
  { seed: 620400317, title: 'DIAMOND REDLINE', jp: 'ダイヤモンド・レッドライン', style: 'millennium' },
  { seed: 2514193760, title: 'SHOOTING STAR PARADE', jp: 'シューティング・スター・パレード', style: 'uplift' },
  { seed: 715836480, title: 'FULL THROTTLE FEVER', jp: 'フル・スロットル・フィーバー', style: 'hyper' },
  { seed: 496643126, title: 'CHROME HEARTBEAT', jp: 'クローム・ハートビート', style: 'classic' },
  { seed: 1919018296, title: 'BLAZING CORNER', jp: 'ブレイジング・コーナー', style: 'millennium' },
  { seed: 3024026596, title: 'BRAKE LIGHT RIOT', jp: 'ブレーキ・ライト・ライオット', style: 'hyper' },
  { seed: 1658115279, title: 'EVERY CURVE TOGETHER', jp: 'エブリー・カーブ・トゥゲザー', style: 'uplift' },
  { seed: 904256380, title: 'NEON PILOT', jp: 'ネオン・パイロット', style: 'millennium' },
  { seed: 1154043889, title: 'PARADISE IN MOTION', jp: 'パラダイス・イン・モーション', style: 'classic' },
  { seed: 2280425515, title: 'HEARTS ON THE OVERPASS', jp: 'ハーツ・オン・ジ・オーバーパス', style: 'millennium' },
  { seed: 2326631550, title: 'ROLLING VOLTAGE', jp: 'ローリング・ボルテージ', style: 'hyper' },
  { seed: 3247537023, title: 'DANCE ABOVE THE CITY', jp: 'ダンス・アバブ・ザ・シティ', style: 'uplift' },
  { seed: 1016733780, title: 'VELVET IGNITION', jp: 'ベルベット・イグニッション', style: 'classic' },
  { seed: 2891033560, title: 'STRIKE THE HORIZON', jp: 'ストライク・ザ・ホライズン', style: 'millennium' },
  { seed: 2489361051, title: 'BURNING THROUGH STATIC', jp: 'バーニング・スルー・スタティック', style: 'hyper' },
  { seed: 2734244804, title: 'TWILIGHT CITY', jp: 'トワイライト・シティ', style: 'uplift' },
  { seed: 4252627804, title: 'NIGHTSHIFT COMET', jp: 'ナイトシフト・コメット', style: 'millennium' },
  { seed: 2223374979, title: 'RADIO ON FIRE', jp: 'レディオ・オン・ファイヤー', style: 'classic' },
  { seed: 1127766807, title: 'HAIRPIN HERO', jp: 'ヘアピン・ヒーロー', style: 'hyper' },
  { seed: 924772016, title: 'KEEP THE DAWN ALIVE', jp: 'キープ・ザ・ドーン・アライブ', style: 'uplift' },
  { seed: 658785944, title: 'MIRROR AT MIDNIGHT', jp: 'ミラー・アット・ミッドナイト', style: 'millennium' },
  { seed: 1504722104, title: 'LIGHTSPEED PARADOX', jp: 'ライトスピード・パラドックス', style: 'hyper' },
  { seed: 3595227041, title: 'VOLTAGE KISS', jp: 'ボルテージ・キス', style: 'millennium' },
  { seed: 4027673004, title: 'RAINBOW ON THE RADIO', jp: 'レインボー・オン・ザ・レディオ', style: 'uplift' },
  { seed: 2905608451, title: 'TURBO AFTERIMAGE', jp: 'ターボ・アフターイメージ', style: 'millennium' },
];

/**
 * R347: the menus' song (title to setup), in the select style (a character-select feel: jazz-funk piano, brass, a
 * sing-along hook). Rendered on its own by `npm run music -- --menu` into dist/assets/audio/music/ with menu.json.
 */
// Picked from `--generate=40 --style=select --seed=3472 --dry` (#39): 156 BPM, C major, brass riff, funk bass, orchestra
// hits, bells, piano and tambourine; its chorus has 10 different notes, 18% repeated, a 13-semitone range.
export const MENU_SONG: SongRequest = { seed: 927876829, title: 'RISING DREAM AGAIN', jp: 'ライジング・ドリーム・アゲイン', style: 'select' };
