// Helpers for the talk tests (not a test file itself).
import type { Chat } from '../src/battle/lines.ts';
import { emojiOnly } from '../src/battle/emoji.ts';

/** An emoji the talk may add to a bubble (R278): one or two of it after a space. */
const ADDED_EMOJI = '(?: (?:\\p{Extended_Pictographic}\\uFE0F?){1,2})?';

/**
 * Whether `messages` is one way `chat` can be sent (its versions, tokens filled in with anything, and the emoji the
 * rival may add, R278: after a bubble, or alone as one more bubble).
 */
export function sentFrom(chat: Chat, messages: readonly string[]): boolean {
  if (typeof chat === 'string') chat = [chat];
  if (messages.length === chat.length + 1 && emojiOnly(messages[messages.length - 1])) messages = messages.slice(0, -1);
  if (chat.length !== messages.length) return false;
  const pattern = (text: string) => new RegExp(`^${text.trimEnd().replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(player|gap|left)\\?\}/g, '.+')}${ADDED_EMOJI}$`, 'u');
  return chat.every((bubble, index) => (typeof bubble === 'string' ? [bubble] : bubble).some(version => pattern(version).test(messages[index])));
}
