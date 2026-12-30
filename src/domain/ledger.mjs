// The ledger: a folder in the repository that keeps the answers of every pull request.
// A pull request brings its answers along as a new file, so they are merged with the
// change they are about. What is in the ledger is never rewritten.

import { posix } from "node:path";

import { kindOfAnswer, parseAnswers, squash } from "./answers.mjs";
import { hasSecret } from "./text.mjs";

/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").FileText} FileText */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */

/** Where the answers are kept when the settings name no other folder. */
export const FOLDER = "known-unknowns";

/** The folder may explain itself, and that text may change. */
const ABOUT = "readme.md";

/** @param {string | undefined} path @param {string} folder */
const isIn = (path, folder) =>
  path !== undefined && path.startsWith(`${folder}/`) && path.toLowerCase() !== `${folder.toLowerCase()}/${ABOUT}`;

/**
 * What a pull request does to the ledger.
 *
 * @param {ListedFile[]} listed @param {string | null} folder
 * @returns {{ entries: string[], rewritten: string[], others: ListedFile[] }}
 *   entries: the files with its answers; rewritten: older entries that it changes, moves or
 *   deletes; others: the files that have nothing to do with the ledger
 */
export const readLedger = (listed, folder) => {
  /** @type {{ entries: string[], rewritten: string[], others: ListedFile[] }} */
  const found = { entries: [], rewritten: [], others: [] };
  if (!folder) return { ...found, others: listed };
  for (const f of listed) {
    const [was, is] = [isIn(f.previousFilename, folder), isIn(f.filename, folder)];
    const isNew = f.status === "added" || f.status === "copied" || (f.status === "renamed" && !was);
    if (is && isNew) {
      if (posix.extname(f.filename).toLowerCase() === ".md") found.entries.push(f.filename);
      else found.others.push(f);
    } else if (is) found.rewritten.push(was ? (f.previousFilename ?? f.filename) : f.filename);
    else if (was && f.status === "renamed") found.rewritten.push(f.previousFilename ?? f.filename);
    else found.others.push(f);
  }
  return found;
};

/** Names that a shell reads as they stand. Anything else gets no command to paste. */
const PLAIN = /^[A-Za-z0-9_][\w./-]*$/;

/** @param {string} path @param {string} base */
const restoreWith = (path, base) =>
  PLAIN.test(path) && PLAIN.test(base)
    ? { restore: `git fetch origin ${base} && git checkout origin/${base} -- ${path}` }
    : {};

/**
 * Why the ledger cannot take these changes, in words for the check and the comment.
 *
 * @param {string[]} rewritten @param {FileText[]} entries @param {string} [base] the branch the change goes into
 * @returns {{ path: string, problem: "rewritten" | "secret", restore?: string }[]}
 */
export const ledgerProblems = (rewritten, entries, base = "") => [
  ...rewritten.map((path) => ({
    path,
    problem: /** @type {const} */ ("rewritten"),
    ...restoreWith(path, base),
  })),
  ...entries.filter((e) => hasSecret(e.text)).map(({ path }) => ({ path, problem: /** @type {const} */ ("secret") })),
];

/**
 * Every answer that the ledger already holds, by its words, with the file it is in. A bare
 * "nothing" is not in it: that one may be true many times.
 *
 * @param {FileText[]} files what is in the folder on the base branch @param {string} folder @param {Card[]} cards
 * @returns {Map<string, string>}
 */
export const keptAnswers = (files, folder, cards) => {
  /** @type {Map<string, string>} */
  const kept = new Map();
  for (const { path, text } of files) {
    if (!isIn(path, folder) || posix.extname(path).toLowerCase() !== ".md") continue;
    const answers = parseAnswers(text, cards);
    for (const card of cards) {
      const answer = answers.get(card.id);
      if (answer && kindOfAnswer(answer, card) === "text" && !kept.has(squash(answer))) kept.set(squash(answer), path);
    }
  }
  return kept;
};
