// Which question to hand to the reviewer. One that suits the diff if a simple rule
// says so, otherwise one by the number of the pull request. Never by chance: the
// same pull request always gets the same question.

import { CODE, isDoc, isTest } from "./detect/shared.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").ChangedFile} ChangedFile */

export const LARGE = { files: 30, lines: 800 };

/** The part of a card's file name that never changes: "cards/36-without-a-mouse.md" -> "without-a-mouse". @param {Card} card */
export const slugOf = (card) => /^cards\/\d+-(.+)\.md$/.exec(card.source ?? "")?.[1] ?? "";

/** @param {RegExp} ext @returns {(files: ChangedFile[]) => boolean} */
const touches = (ext) => (files) => files.some((f) => ext.test(f.ext) && !isTest(f) && !isDoc(f));

/** @type {{ card: string, when: (files: ChangedFile[]) => boolean }[]} */
export const RULES = [
  {
    card: "its-own-pull-request",
    when: (files) =>
      files.length > LARGE.files || files.reduce((n, f) => n + f.added.length + f.removed.length, 0) > LARGE.lines,
  },
  { card: "without-a-mouse", when: touches(/^([jt]sx|vue|svelte|astro|html|css|scss|less)$/) },
  { card: "empty-slow-broken", when: touches(/^([jt]sx|vue|svelte|astro)$/) },
  { card: "not-covered", when: (files) => touches(CODE)(files) && !files.some((f) => isTest(f)) },
];

/**
 * @param {Card[]} cards the cards to choose from
 * @param {ChangedFile[]} files @param {number} number of the pull request
 * @returns {Card | undefined}
 */
export const suggest = (cards, files, number) => {
  const suited = RULES.filter(({ when }) => when(files)).flatMap(({ card }) => cards.filter((c) => slugOf(c) === card));
  // a card with a rule asks about a situation, so it is no fallback when its rule says no
  const general = cards.filter((c) => !RULES.some(({ card }) => card === slugOf(c)));
  const pool = suited.length ? suited : general.length ? general : cards;
  return pool[number % pool.length];
};
