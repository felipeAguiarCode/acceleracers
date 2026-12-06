// R278: emojis in some of the rivals' messages, as on WhatsApp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_RIVALS } from '../src/battle/rivals.ts';
import { PHONE_KINDS, RIVAL_LINES, bubbles, type Chat, type LineKind } from '../src/battle/lines.ts';
import { EMOJI_MOOD, EMOJI_STYLES, addEmoji, emojiOnly, hasEmoji } from '../src/battle/emoji.ts';
import { createTalk, createTalkMemory, sayIntro, sayMessage } from '../src/battle/talk.ts';

const TEXT_KINDS = ['intro', ...PHONE_KINDS] as LineKind[];

test('emoji registers (R278): every rival has one, made of real emojis, cooler rivals with fewer', () => {
  for (const rival of ALL_RIVALS) {
    const style = EMOJI_STYLES[rival.id];
    assert.ok(style, `${rival.id} has an emoji register`);
    assert.ok(style.add >= 0 && style.add <= 0.4, `${rival.id}: a share, not every message`);
    for (const [mood, list] of Object.entries(style.moods)) for (const emoji of list ?? []) assert.ok(emojiOnly(emoji), `${rival.id} ${mood}: "${emoji}" is an emoji`);
    if (style.add > 0) assert.ok(style.moods.any.length > 0, `${rival.id}: a fallback list`);
  }
  // The coolest (poker-faced) add fewer than the playful, chatty ones.
  assert.ok(EMOJI_STYLES['agent-wheel'].add < EMOJI_STYLES['nash-rash'].add);
  assert.ok(EMOJI_STYLES['nameless-leader'].add < EMOJI_STYLES['trouble-double'].add);
});

test('emojis in the messages (R278): some, not all, per rival; the ones written with emojis stay as they are', () => {
  for (const rival of ALL_RIVALS) {
    const lines = RIVAL_LINES[rival.id];
    let total = 0, plain = 0, added = 0;
    for (const kind of TEXT_KINDS) {
      for (const chat of lines[kind] as readonly Chat[]) {
        const raw = bubbles(chat);
        const out = addEmoji(rival.id, kind, raw);
        total++;
        assert.deepEqual(addEmoji(rival.id, kind, raw), out, 'the same message always comes out the same');
        if (raw.some(hasEmoji)) { assert.deepEqual(out, raw, `${rival.id}: a message written with an emoji is left alone`); continue; }
        plain++;
        if (out.some(hasEmoji)) added++;
        // Only an emoji is added: the words are untouched, at most one more bubble, never more than four.
        assert.ok(out.length === raw.length || (out.length === raw.length + 1 && emojiOnly(out[out.length - 1])), `${rival.id} ${kind}: ${JSON.stringify(out)}`);
        assert.ok(out.length <= 4);
        if (kind === 'intro') assert.equal(out.length, raw.length, 'intros never get a lone emoji bubble');
        out.slice(0, raw.length).forEach((text, i) => assert.ok(text === raw[i] || text.startsWith(raw[i].trimEnd() + ' '), `${rival.id}: "${text}"`));
      }
    }
    const share = plain ? added / plain : 0;
    const want = EMOJI_STYLES[rival.id].add;
    assert.ok(Math.abs(share - want) < 0.09, `${rival.id}: ${(share * 100).toFixed(0)}% of the plain messages got one (want ~${want * 100}%)`);
    assert.ok(total > 100);
  }
});

test('emojis fit the moment (R278): the mood of the trigger picks the list', () => {
  const nitro = EMOJI_STYLES['agent-nitro'];
  for (const kind of ['passed', 'passedDrift', 'hit'] as LineKind[]) {
    for (const chat of RIVAL_LINES['agent-nitro'][kind] as readonly Chat[]) {
      const out = addEmoji('agent-nitro', kind, bubbles(chat));
      const found = out.join(' ').match(/\p{Extended_Pictographic}️?/gu) ?? [];
      for (const emoji of found) assert.ok(nitro.moods.angry!.includes(emoji), `angry ${kind}: ${emoji}`);
    }
  }
  assert.equal(EMOJI_MOOD.crashed, 'hurt');
  assert.equal(EMOJI_MOOD.passTwo, 'tease');
});

test('emoji-only bubbles (R278) are told apart, so they can show bigger', () => {
  for (const text of ['😤', '😂😂😂', '👍🏽', '👁️', '🌶️ ']) assert.ok(emojiOnly(text), text);
  for (const text of ['', 'Hmpf. 😤', 'ok', '3 km']) assert.ok(!emojiOnly(text), text);
});

test('the talk sends them (R278): the tsundere agent, once silent, now huffs now and then', () => {
  const memory = createTalkMemory();
  let with_ = 0, sent = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const talk = createTalk('agent-nitro', seed * 7919, memory, 'TESTE');
    for (const kind of ['chat', 'pass', 'passed', 'crashed', 'dominant'] as const) {
      const messages = sayMessage(talk, kind);
      sent++;
      if (messages.some(hasEmoji)) with_++;
      for (const text of messages) assert.ok(!text.includes('{'), 'tokens filled');
    }
    sayIntro(talk);
  }
  assert.ok(with_ / sent > 0.15 && with_ / sent < 0.45, `${with_}/${sent}`);
});
