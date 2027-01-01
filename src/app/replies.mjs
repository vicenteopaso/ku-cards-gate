// Reads the answers that stand in comments below a pull request. The check, the action that
// answers start, and the one that keeps them all read the same ones.

import { chooseAnswers, findReplies, strangersIn } from "../domain/replies.mjs";
import { isOwn } from "../ui/comment.mjs";

/** @typedef {import("../../types/index.d.ts").Api} Api */
/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Reply} Reply */
/** @typedef {import("../../types/index.d.ts").Said} Said */

/**
 * @param {Pick<Api, "comments" | "mayWrite">} api @param {{ number: number, author: string }} pr
 * @param {Config} config @param {Card[]} cards
 * @returns {Promise<{ replies: Reply[], answers: Map<string, Said> }>} only from people and agents that may answer
 */
export const readReplies = async (api, { number, author }, config, cards) => {
  const comments = (await api.comments(number)).filter((c) => !isOwn(c));
  const found = findReplies(comments, cards, author);
  /** @type {Map<string, boolean>} */
  const may = new Map();
  for (const login of strangersIn(found, author)) may.set(login, login !== "" && (await api.mayWrite(login)));
  const replies = found.filter(({ comment }) => may.get(comment.login) ?? true);
  return { replies, answers: chooseAnswers(replies, config) };
};
