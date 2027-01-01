// The comments below a pull request, as answers. On GitHub this is the one place for them
// (ADR-0016). Anyone can write a comment, so what counts depends on who it is from.

import { readText } from "./answers.mjs";
import { suits, wantedFor, writerOf } from "./byline.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Comment} Comment */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Judgement} Judgement */
/** @typedef {import("../../types/index.d.ts").Reply} Reply */
/** @typedef {import("../../types/index.d.ts").Said} Said */

/** How the gate folds an answer. Folded for another reason, a comment was put aside by a person. */
const RESOLVED = "resolved";

/**
 * The comments that hold answers. The author may write them in any form. From others only a
 * heading counts, because "KU-14: are you sure?" is what a reviewer writes.
 *
 * @param {Comment[]} comments the oldest first, without the one of the gate itself
 * @param {Card[]} cards @param {string} author
 * @returns {Reply[]}
 */
export const findReplies = (comments, cards, author) =>
  comments.flatMap((comment) => {
    if (comment.folded && comment.folded !== RESOLVED) return [];
    const isLoose = comment.login !== "" && comment.login === author;
    const { answers, isOnlyAnswers } = readText(comment.body, cards, { isLoose, isQuoted: false });
    const { login, url } = comment;
    const said = new Map(
      [...answers].flatMap(([id, { text, by }]) =>
        text ? [[id, { text, by: writerOf(comment, by.kind === "unsaid" ? null : by), login, url }]] : [],
      ),
    );
    return said.size ? [{ comment, said, isOnlyAnswers }] : [];
  });

/** Accounts that have to be looked up: a bot is installed by the owner, and the author is who was asked. @param {Reply[]} replies @param {string} author */
export const strangersIn = (replies, author) => [
  ...new Set(replies.filter((r) => !r.comment.isBot && r.comment.login !== author).map((r) => r.comment.login)),
];

/**
 * The answer that counts for each card: the newest one, and before all others one from whoever
 * has to give it.
 *
 * @param {Reply[]} replies only those that may answer @param {Config} config
 * @returns {Map<string, Said>}
 */
export const chooseAnswers = (replies, config) => {
  /** @type {Map<string, Said>} */
  const chosen = new Map();
  for (const { said } of replies) {
    for (const [id, one] of said) {
      const before = chosen.get(id);
      const wanted = wantedFor(config, id);
      if (!before || suits(one.by, wanted) || !suits(before.by, wanted)) chosen.set(id, one);
    }
  }
  return chosen;
};

/**
 * The comments that the board stands in for: nothing but answers, and none of them has to be
 * written again. What is folded already stays out.
 *
 * @param {Reply[]} replies @param {Judgement} result @returns {Comment[]}
 */
export const toFold = (replies, { open }) => {
  const isOpen = (/** @type {Said} */ said) => open.some((row) => row.said === said);
  return replies
    .filter((r) => r.isOnlyAnswers && !r.comment.folded && ![...r.said.values()].some(isOpen))
    .map((r) => r.comment);
};
