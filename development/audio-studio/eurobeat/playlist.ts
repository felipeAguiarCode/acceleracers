/**
 * The songs the game plays (R288, R289). To change them, copy entries from a batch's catalog.md: each one is a seed,
 * the title the catalogue showed (pinned, since a batch re-draws a title another song already took) and the style or
 * form when the batch forced one; then run `npm run music`. The manifest lists these songs, each played once through
 * before the next one. Empty: `npm run music` renders the four original songs of eurobeat.ts (the game's songs until
 * R289), byte for byte; `npm run music -- --legacy --out=<dir>` renders those at any time.
 */
import type { SongRequest } from './compose.ts';

export const GAME_PLAYLIST: readonly SongRequest[] = [
  // R289: one song of each style, picked from four batches (`--generate=8 --style=<style> --seed=2891..2894`).
  { seed: 1710082760, title: 'MIDNIGHT DRAGON', jp: 'ミッドナイト・ドラゴン', style: 'classic' },
  { seed: 1919018296, title: 'BLAZING CORNER', jp: 'ブレイジング・コーナー', style: 'millennium' },
  { seed: 2326631550, title: 'ROLLING VOLTAGE', jp: 'ローリング・ボルテージ', style: 'hyper' },
  { seed: 2734244804, title: 'TWILIGHT CITY', jp: 'トワイライト・シティ', style: 'uplift' },
];

/**
 * R347: the menus' song (title to setup), in the select style (a character-select feel: jazz-funk piano, brass, a
 * sing-along hook). Rendered on its own by `npm run music -- --menu` into dist/assets/audio/music/ with menu.json.
 */
// Picked from `--generate=40 --style=select --seed=3472 --dry` (#39): 156 BPM, C major, brass riff, funk bass, orchestra
// hits, bells, piano and tambourine; its chorus has 10 different notes, 18% repeated, a 13-semitone range.
export const MENU_SONG: SongRequest = { seed: 927876829, title: 'RISING DREAM AGAIN', jp: 'ライジング・ドリーム・アゲイン', style: 'select' };
