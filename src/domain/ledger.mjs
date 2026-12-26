// The ledger: a folder in the repository that keeps the answers of every pull request.
// A pull request brings its answers along as a new file, so they are merged with the
// change they are about. What is in the ledger is never rewritten.

import { posix } from "node:path";

import { hasSecret } from "./text.mjs";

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

/**
 * Why the ledger cannot take these changes, in words for the check and the comment.
 *
 * @param {string[]} rewritten @param {{ path: string, text: string }[]} entries
 * @returns {{ path: string, problem: "rewritten" | "secret" }[]}
 */
export const ledgerProblems = (rewritten, entries) => [
  ...rewritten.map((path) => ({ path, problem: /** @type {const} */ ("rewritten") })),
  ...entries.filter((e) => hasSecret(e.text)).map(({ path }) => ({ path, problem: /** @type {const} */ ("secret") })),
];
