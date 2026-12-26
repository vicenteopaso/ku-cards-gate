// Which questions a pull request draws when the settings ask for a shuffle.
// "Shuffled" is not "by chance": the number of the pull request decides, so new
// commits keep the questions and running the check again gives no easier ones.

/** @typedef {import("../../types/index.d.ts").Card} Card */

/** How many cards each pull request draws, next to the fixed one. */
export const DRAWN = 2;

/** The fixed card when the settings name none, by the name of its file, which never changes. */
export const FIXED = "unchecked-assumption";

/** Cards about the author's own work fit any project: the optional ones and the standing ones. @param {Card} card */
export const canBeDrawn = (card) => card.kind === "author" || card.kind === "always";

/** A small, fixed hash (FNV-1a and a final mix), only to put cards in an order. @param {string} text */
const hash = (text) => {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};

/**
 * The whole pile in the order in which this pull request sees it. The first cards are
 * drawn, and the next ones replace those that do not fit. Pull requests go through the
 * pile one after the other, so a card comes back only when all have had their turn.
 *
 * @param {Card[]} cards the cards to draw from
 * @param {number} number of the pull request
 * @returns {Card[]}
 */
export const pileFor = (cards, number) => {
  if (!cards.length) return [];
  const start = number * DRAWN;
  const round = Math.floor(start / cards.length);
  const pile = cards
    .map((card) => ({ card, order: hash(`${round}:${card.id}`) }))
    .sort((a, b) => a.order - b.order || (a.card.id < b.card.id ? -1 : 1))
    .map(({ card }) => card);
  const at = start % cards.length;
  return [...pile.slice(at), ...pile.slice(0, at)];
};
