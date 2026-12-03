import test from 'node:test';
import assert from 'node:assert/strict';
import { SFX_LAYOUT, SFX_WORDS, layoutSfxWord } from '../src/ui/onomatopoeia';

/** Repeatable "random" numbers for the layout. */
function sequence(seed = 7): () => number {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

test('sound effect words are short and the pool is large', () => {
  const words = Object.values(SFX_WORDS).flat();
  assert.ok(words.length >= 80, `${words.length} words`);
  for (const word of words) assert.ok([...word].length >= 2 && [...word].length <= 4, word);
});

test('a sound effect climbs from the tyre on a slight diagonal, letters growing towards the top', () => {
  for (const word of ['キキッ', 'ドギャン', 'ガリガリ', 'ブン']) {
    for (const side of [1, -1]) {
      const { letters, height } = layoutSfxWord(word, side, sequence());
      assert.equal(letters.map(letter => letter.char).join(''), word);
      // Reading order is top to bottom: the first letter is the highest and the largest, the last sits on the tyre.
      for (let index = 1; index < letters.length; index++) {
        assert.ok(letters[index - 1].y > letters[index].y, `${word}: letter ${index} is below the one before`);
        assert.ok(letters[index - 1].size > letters[index].size, `${word}: letters shrink towards the tyre`);
      }
      const foot = letters[letters.length - 1], top = letters[0];
      assert.equal(foot.size, SFX_LAYOUT.footSize);
      assert.equal(top.size, SFX_LAYOUT.topSize);
      assert.ok(height > 1.2 && height < 4);
      // Leaning out over the car's side: x grows with height, on the side the tail swings out to.
      assert.ok(Math.sign(top.x) === side && Math.abs(top.x) > Math.abs(foot.x));
      const angle = Math.atan2(Math.abs(top.x - foot.x), top.y - foot.y) * 180 / Math.PI;
      assert.ok(angle > 20 && angle < 48, `${word}: ${angle.toFixed(1)}° from vertical`);
      // Letters lean along the column.
      assert.ok(Math.sign(top.turn) === side);
    }
  }
});
