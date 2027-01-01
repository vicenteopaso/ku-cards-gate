// After a merge: keep the answers of each merged pull request as a Git note on its commit.
//
// Several runs may do this at the same moment, and none of them waits for another (ADR-0018).
// So each try looks at how things are now, and starts again when somebody was faster.

import { readText } from "../domain/answers.mjs";
import { parseConfig } from "../domain/config.mjs";
import { entryMessage, entryText } from "../domain/entry.mjs";
import { notesPage } from "../domain/ledger.mjs";
import { hasSecret } from "../domain/text.mjs";
import { ApiError } from "../infra/github.mjs";
import { readReplies } from "./replies.mjs";

/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").PushEvent} PushEvent */
/** @typedef {import("../../types/index.d.ts").Reporter} Reporter */
/** @typedef {import("../../types/index.d.ts").Store} Store */

const TITLE = "Known unknowns";
const TRIES = 12;

/** @param {unknown} error */
const messageOf = (error) => {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : String(error);
  const reason = error.reason ? ` (${error.reason})` : "";
  const hint = error.status === 403 ? ". Does the workflow have contents: write and pull-requests: read?" : "";
  return `${error.message}${reason}${hint}`;
};

/** A growing pause that differs from run to run, so that two of them do not meet again. @param {number} attempt */
const pause = (attempt) => Math.round(Math.random() * 1000 * Math.min(attempt, 6)) + 200;

/** @param {Store} api @param {Merged} pull @param {string} text */
const addNote = async (api, { number, commit, url }, text) => {
  const page = notesPage(url);
  for (let n = 1; n <= TRIES; n += 1) {
    const at = await api.notesTip();
    if (at && (await api.hasNote(at, commit))) return `Commit ${commit} has a note. It stays as it is.`;
    if (await api.addNote(at, commit, text, entryMessage(number)))
      return `Kept the answers of pull request ${number} as a note on commit ${commit}. Read them with "git log --notes=ku-cards"${page ? `, or at ${page}` : ""}.`;
    await api.wait(pause(n));
  }
  throw new Error("other notes were written at the same moment, again and again. Start this workflow by hand");
};

/** @param {Store} api @param {Merged} pull @param {Config} config @param {Deck} deck */
const keepOne = async (api, pull, config, deck) => {
  const cards = [...deck.cards, ...config.custom];
  const { answers } = await readReplies(api, pull, config, cards);
  // before answers had a place of their own, they were in the description
  const text = entryText(pull, answers.size ? answers : readText(pull.body, cards).answers, cards);
  if (text === null)
    return `Nobody has answered a question on pull request ${pull.number}, so there is nothing to keep.`;
  if (hasSecret(text)) {
    throw new Error(
      "one of them holds what looks like a key or a password, so nothing was kept. Replace that key, take it out of the comment, and start this workflow by hand with the number of the pull request",
    );
  }
  return addNote(api, pull, text);
};

/** What was merged with this push. @param {Store} api @param {PushEvent} event */
const mergedWith = async (api, { commits, defaultBranch }) => {
  const isMerged = (/** @type {Merged} */ p) => p.merged && p.commit !== "" && p.base === defaultBranch;
  const found = (await api.pullsBehind(commits)).map((pulls) => pulls.filter(isMerged));
  const without = commits.filter((_, i) => !found[i]?.length);
  if (without.length) {
    // GitHub may need a moment to connect a new commit with its pull request
    await api.wait(5000);
    found.push(...(await api.pullsBehind(without)).map((pulls) => pulls.filter(isMerged)));
  }
  return [...new Map(found.flat().map((p) => [p.number, p])).values()].sort((a, b) => a.number - b.number);
};

/** @param {Store} api @param {number} number @param {string} into */
const mergedByNumber = async (api, number, into) => {
  const pull = await api.pull(number);
  if (!pull) throw new Error(`there is no pull request ${number}`);
  if (!pull.merged || !pull.commit || pull.base !== into)
    throw new Error(`pull request ${number} was not merged into ${into}`);
  return [pull];
};

/**
 * @param {{ event: PushEvent, api: Store, deck: Deck, number: number | null, configPath: string, say: Reporter }} input
 *   number: the pull request to keep, when somebody starts the workflow by hand
 * @returns {Promise<boolean>} whether every answer is where it should be
 */
export const save = async ({ event, api, deck, number, configPath, say }) => {
  const { ref, defaultBranch: into } = event;
  if (number === null && ref !== `refs/heads/${into}`) {
    say.notice(TITLE, `Answers are kept after a push to ${into}. This was one to ${ref}.`);
    return true;
  }
  let areAllKept = true;
  try {
    const config = parseConfig(await api.optional(configPath, await api.tip(into)), deck);
    if (!config.ledger) {
      say.notice(TITLE, `The ledger is off, so nothing is kept. To turn it on, set "ledger" in ${configPath}.`);
      return true;
    }
    const pulls = number === null ? await mergedWith(api, event) : await mergedByNumber(api, number, into);
    if (!pulls.length) say.notice(TITLE, "No pull request was merged with this push.");
    for (const pull of pulls) {
      try {
        say.notice(TITLE, await keepOne(api, pull, config, deck));
      } catch (error) {
        // the others still get their note
        areAllKept = false;
        say.error(TITLE, `The answers of pull request ${pull.number} were not kept: ${messageOf(error)}`);
      }
    }
  } catch (error) {
    areAllKept = false;
    say.error(TITLE, `No answers were kept: ${messageOf(error)}`);
  }
  return areAllKept;
};
