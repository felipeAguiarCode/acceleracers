/**
 * Manga sound effects, in the spirit of touge manga panels: a short katakana word written top to bottom, bursting up
 * out of the rear tyre on the side the tail swings out to and riding along with it. The column runs on a curved
 * diagonal (leaning out over the car's side, with a little curve) and the letters grow as they climb: small at the
 * tyre, a little larger at the top. Blocky type with a double manga outline (no focus lines around it) and a fine shake, then it
 * breaks up. Random: not on every moment, one at a time, with a cooldown, picked from a large pool.
 */

export type SfxKind = 'entry' | 'transfer' | 'combo' | 'crash' | 'nearmiss' | 'shift' | 'scrape';

/**
 * Short words per moment (two to four kana): tyre squeal on entry, the swing of a transfer, the roar of a big combo,
 * metal on a crash, the whoosh past a car, the bark of a perfect shift and the grind of the guard rail.
 */
export const SFX_WORDS: Record<SfxKind, readonly string[]> = {
  entry: ['キキッ', 'ギャッ', 'ズザッ', 'ギュン', 'キュイ', 'ギャギャ', 'ズギャ', 'キィッ', 'ギリッ', 'シャッ', 'ギュッ', 'キュッ', 'ザザッ', 'ズザザ', 'ギャリ', 'キュル', 'ギュル', 'キーッ', 'ズサッ', 'ギャン'],
  transfer: ['ドギャ', 'バシュ', 'グオン', 'ズバッ', 'ギュン', 'ブオン', 'ズシャ', 'グワッ', 'ザシュ', 'ヒュン', 'バッ', 'スパッ', 'グイッ', 'クイッ', 'ブワッ', 'ギュイン'],
  combo: ['ドドド', 'ゴゴゴ', 'ゴォッ', 'ドォッ', 'ズドド', 'ブォォ', 'グォォ', 'バリバリ', 'ギャオ', 'ドーン', 'ズドン', 'ゴオッ', 'ドギャン', 'ゴゴッ', 'ドドン'],
  crash: ['ガシャ', 'ドガッ', 'ガキン', 'バキッ', 'ドゴッ', 'グシャ', 'ガガッ', 'ドカッ', 'ガンッ', 'ベキッ', 'ゴンッ', 'ガツン', 'バコッ'],
  nearmiss: ['ヒュン', 'シュバ', 'ビュン', 'ヒュオ', 'シュン', 'ビュッ', 'スッ', 'フッ', 'ヒュッ', 'シュッ', 'ビュオ'],
  shift: ['ブォン', 'ガコッ', 'ヴォン', 'バォン', 'ガチャ', 'ブン', 'ヴォッ', 'ガコン', 'ブロン'],
  scrape: ['ギギギ', 'ガリガリ', 'ギャリ', 'ジャリ', 'ギィィ', 'ザリザリ', 'ガガガ', 'ガリッ', 'ギャギ'],
};

/** Chance that a moment shows a word, and the quiet time after one (s). */
const CHANCE: Record<SfxKind, number> = { entry: 0.4, transfer: 0.5, combo: 0.6, crash: 0.55, nearmiss: 0.3, shift: 0.25, scrape: 0.45 };
const COOLDOWN = 3.6;
const LIFE_MS = 1500;

/** Letter size at the tyre and at the top of the column (× the word's font size), and the column's lean range (deg). */
export const SFX_LAYOUT = { footSize: 0.7, topSize: 1.22, leanMin: 24, leanMax: 33, bendMin: 0.05, bendMax: 0.09 } as const;
/** Small kana take less height in a vertical column. */
const SMALL_KANA = /[ッャュョィォァゥェヮヵヶっゃゅょぃぉぁぅぇ]/;

export interface SfxLetter { char: string; x: number; y: number; size: number; turn: number }

/**
 * Letters of a word laid out from the tyre up (positions in em of the word's font size, x outward along `side`, y up
 * from the tyre, each letter's centre): a slightly curved diagonal, sizes growing from the foot to the top.
 */
export function layoutSfxWord(word: string, side: number, random: () => number = Math.random): { letters: SfxLetter[]; height: number } {
  const chars = [...word];
  const count = chars.length;
  const dir = side >= 0 ? 1 : -1;
  const lean = Math.tan((SFX_LAYOUT.leanMin + random() * (SFX_LAYOUT.leanMax - SFX_LAYOUT.leanMin)) * Math.PI / 180);
  const bend = SFX_LAYOUT.bendMin + random() * (SFX_LAYOUT.bendMax - SFX_LAYOUT.bendMin);
  const letters: SfxLetter[] = new Array(count);
  let y = -0.05;
  for (let fromFoot = 0; fromFoot < count; fromFoot++) {
    const index = count - 1 - fromFoot;
    const size = count > 1 ? SFX_LAYOUT.footSize + (SFX_LAYOUT.topSize - SFX_LAYOUT.footSize) * fromFoot / (count - 1) : 1;
    const step = size * (SMALL_KANA.test(chars[index]) ? 0.62 : 0.9);
    const centre = y + step / 2;
    // The slope at this height, so each letter leans along the curve.
    const slope = lean + 2 * bend * centre;
    letters[index] = {
      char: chars[index],
      x: dir * (lean * centre + bend * centre * centre),
      y: centre,
      size,
      turn: dir * Math.atan(slope) * 180 / Math.PI * 0.55 + (random() - 0.5) * 6,
    };
    y += step;
  }
  return { letters, height: y };
}

/** Screen point above a rear tyre (fractions of the view, 0..1), or null when it is off screen / out of sight. */
export type TyreAnchor = (side: number) => { x: number; y: number } | null;

export interface Onomatopoeia {
  /** Maybe show a word (chance and cooldown apply unless `force`); `side` is where the car's tail swings (+1 right). */
  trigger(kind: SfxKind, side?: number, force?: boolean): void;
  /** Keep the word on its tyre (call once per frame). */
  update(): void;
  clear(): void;
}

export function createOnomatopoeia(layer: HTMLElement, anchor: TyreAnchor, random: () => number = Math.random): Onomatopoeia {
  let quietUntil = 0;
  let current: { node: HTMLElement; side: number } | null = null;

  /** On the tyre; from the bumper and bonnet cameras (car out of sight) a low corner on the same side. */
  function place(node: HTMLElement, side: number): void {
    const point = anchor(side) ?? { x: side >= 0 ? 0.64 : 0.36, y: 0.88 };
    node.style.left = `${(Math.min(0.94, Math.max(0.06, point.x)) * 100).toFixed(2)}%`;
    node.style.top = `${(Math.min(0.97, Math.max(0.2, point.y)) * 100).toFixed(2)}%`;
  }

  function spawn(kind: SfxKind, side: number): void {
    const words = SFX_WORDS[kind];
    const word = words[Math.floor(random() * words.length)];
    const right = side >= 0;
    const node = document.createElement('div');
    node.className = `mm-sfx mm-sfx-${kind} ${right ? 'mm-sfx-right' : 'mm-sfx-left'}`;
    node.setAttribute('aria-hidden', 'true');
    // Foot on the tyre, head out over the car's side; the letters pop in from the tyre upwards.
    const layout = layoutSfxWord(word, side, random);
    const count = layout.letters.length;
    const letters = layout.letters.map((letter, index) => {
      const dx = (random() - 0.5) * 2, dy = (random() - 0.5) * 2;
      return `<i data-kana="${letter.char}" style="--x:${letter.x.toFixed(3)};--y:${letter.y.toFixed(3)};--s:${letter.size.toFixed(3)};--r:${letter.turn.toFixed(1)}deg;--dx:${dx.toFixed(2)};--dy:${dy.toFixed(2)};--d:${(count - 1 - index) * 34}ms">${letter.char}</i>`;
    }).join('');
    const middle = layout.letters[Math.floor(count / 2)] ?? { x: 0 };
    node.style.setProperty('--h', layout.height.toFixed(3));
    node.style.setProperty('--cx', middle.x.toFixed(3));
    node.innerHTML = `<div class="mm-sfx-rise"><div class="mm-sfx-word">${letters}</div></div>`;
    place(node, side);
    current?.node.remove();
    layer.append(node);
    current = { node, side };
    window.setTimeout(() => { node.remove(); if (current?.node === node) current = null; }, LIFE_MS);
  }

  return {
    trigger(kind, side = random() < 0.5 ? -1 : 1, force = false) {
      const now = performance.now() / 1000;
      if (!force && (now < quietUntil || random() > CHANCE[kind])) return;
      quietUntil = now + COOLDOWN;
      spawn(kind, side);
    },
    update() {
      if (current) place(current.node, current.side);
    },
    clear() {
      current?.node.remove();
      current = null;
      quietUntil = 0;
    },
  };
}
