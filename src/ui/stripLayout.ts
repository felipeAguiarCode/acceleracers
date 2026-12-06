/**
 * R320: the car select's looping strip of cards, from edge to edge. The cards sit one slot apart (14.8u, `--u` being
 * min(1vh, 1.7778vw)) on both sides of the chosen one in the middle; the slot is stretched or shrunk a little so that a
 * whole number of slots fills half the screen, and a card is always cut in half by each edge, as on the console racers'
 * car rows, whatever the screen's shape (a 4:3 screen is 4.5 slots of 14.8u wide each side: the edge would fall
 * between two cards and leave the bar bare).
 */
export const STRIP_SLOT = 14.8;
/** The gap between two cards of the strip, in u: the card's width is the slot minus this. */
export const STRIP_GAP = 1.2;

export interface StripLayout {
  /** The slot in u: the distance between the centres of two cards. */
  step: number;
  /** Cards drawn each side of the chosen one: the ones reaching the edges, and one more. */
  shown: number;
}

/** The strip's slot and cards drawn for a viewport `width` × `height` px (the strip spans its whole width). */
export function stripLayout(width: number, height: number): StripLayout {
  const u = Math.min(height, width * 1.7778) / 100;
  const half = width / Math.max(u, 0.01) / 2;
  const slots = Math.max(1, Math.round(half / STRIP_SLOT));
  return { step: half / slots, shown: slots + 1 };
}
