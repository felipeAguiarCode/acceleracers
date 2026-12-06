// R240–R243: every rival's phone repertoire. Set RIVALS=id,id to check only some (while writing them).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_RIVALS } from '../src/battle/rivals.ts';
import { LINE_MINIMUM, PHONE_KINDS, RIVAL_LINES, TOKENS, bubbles, variants, type Chat, type LineKind } from '../src/battle/lines.ts';
import { showOffProfile } from '../src/ai/showOff.ts';

const only = process.env.RIVALS ? new Set(process.env.RIVALS.split(',')) : null;
const RIVALS = ALL_RIVALS.filter(rival => !only || only.has(rival.id));

/** Names of the games, apps and characters of the genre references: never in a line. */
export const FORBIDDEN = /\b(takumi|bunta|fujiwara|takahashi|keisuke|ryosuke|akina|akagi|myogi|usui|iketani|itsuki|akio|asakura|devil z|blackbird|shima|tatsuya|wangan|initial d|tag force|yu-?gi-?oh|project d|speed stars|red suns|tofu|toufu|whatsapp|zap ?zap|telegram|instagram|tiktok|facebook|twitter|youtube|gran turismo|forza|need for speed|burnout|tokyo xtreme|mario kart|txr|nfs)\b/i;
/** The longest bubble each box takes (raw text; a filled token adds at most a few characters). */
const CAP = (kind: LineKind) => (kind === 'intro' ? 110 : 80);

test('phone repertoire (R240, R242): every rival has a big one per trigger, in its own words', () => {
  for (const rival of RIVALS) {
    const lines = RIVAL_LINES[rival.id];
    assert.ok(lines, `${rival.id} has lines`);
    const shows = showOffProfile(rival).lead !== null;
    let versions = 0;
    let tokens = 0;
    const seen = new Map<string, string>();
    for (const kind of ['intro', ...PHONE_KINDS] as LineKind[]) {
      const pool = lines[kind] as readonly Chat[];
      const min = kind === 'show' && !shows ? 0 : LINE_MINIMUM[kind];
      assert.ok(pool.length >= min, `${rival.id} ${kind}: ${pool.length} of ${min}`);
      const keys = pool.map(chat => JSON.stringify(chat));
      assert.equal(new Set(keys).size, keys.length, `${rival.id} ${kind} repeats a message`);
      for (const chat of pool) {
        if (typeof chat !== 'string') {
          assert.ok(chat.length >= 1 && chat.length <= 4, `${rival.id} ${kind}: 1 to 4 bubbles: ${JSON.stringify(chat)}`);
          for (const bubble of chat) if (typeof bubble !== 'string') { assert.ok(bubble.length >= 2, `${rival.id} ${kind}: a choice needs 2+ versions`); versions++; }
        }
        for (const text of variants(chat)) {
          assert.ok(text.trim().length > 0, `${rival.id} ${kind}: empty bubble`);
          assert.equal(text, text.trim(), `${rival.id} ${kind}: spaces around "${text}"`);
          assert.ok(!FORBIDDEN.test(text), `${rival.id}: "${text}"`);
          assert.ok(text.length <= CAP(kind), `${rival.id} ${kind} too long (${text.length}): "${text}"`);
          for (const [, name] of text.matchAll(/\{([^}]*)\}/g)) {
            assert.ok(name in TOKENS, `${rival.id} ${kind}: unknown token {${name}} in "${text}"`);
            assert.ok((TOKENS[name as keyof typeof TOKENS] as readonly LineKind[]).includes(kind), `${rival.id}: {${name}} makes no sense in ${kind}: "${text}"`);
            tokens++;
          }
          assert.ok(!/[{}]/.test(text.replace(/\{(player|gap|left)\}/g, '')), `${rival.id} ${kind}: stray brace in "${text}"`);
          // The same long bubble twice across its kinds reads like a broken record.
          if (text.length >= 18 && kind !== 'intro') {
            const where = seen.get(text);
            assert.ok(!where, `${rival.id}: "${text}" in ${where} and ${kind}`);
            seen.set(text, kind);
          }
        }
      }
    }
    assert.ok(versions >= 5, `${rival.id}: ${versions} bubbles with versions (5+)`);
    assert.ok(tokens >= 4, `${rival.id}: ${tokens} tokens (4+)`);
  }
});

test('intros in several bubbles (R243): many rivals send two or three, each short enough to read', () => {
  const multi = RIVALS.filter(rival => RIVAL_LINES[rival.id].intro.filter(chat => bubbles(chat).length >= 2).length >= 2);
  assert.ok(multi.length >= Math.min(RIVALS.length, 20), `${multi.length} rivals with 2+ multi-bubble intros`);
  for (const rival of RIVALS) {
    for (const chat of RIVAL_LINES[rival.id].intro) assert.ok(bubbles(chat).length <= 3, `${rival.id}: intro of 3 bubbles at most`);
  }
});

test('the old lines stay (R228–R233): the first set is part of each repertoire', () => {
  for (const rival of RIVALS) {
    const lines = RIVAL_LINES[rival.id];
    for (const kind of ['crash', 'won', 'lost'] as const) assert.ok(lines[kind].length >= LINE_MINIMUM[kind], `${rival.id} ${kind}`);
  }
});
