// After a merge: save the answers of each merged pull request as one file in the ledger.
//
// Several runs may do this at the same moment, and none of them waits for another (ADR-0014).
// So each step looks at how things are now, tries, and starts again when somebody was faster.

import { parseConfig } from "../domain/config.mjs";
import { entryMessage, entryPath, entryText } from "../domain/entry.mjs";
import { entriesOf } from "../domain/ledger.mjs";
import { hasSecret } from "../domain/text.mjs";
import { ApiError } from "../infra/github.mjs";

/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").PushEvent} PushEvent */
/** @typedef {import("../../types/index.d.ts").Reporter} Reporter */
/** @typedef {import("../../types/index.d.ts").Store} Store */
/** @typedef {{ api: Store, folder: string, into: string }} Ledger the folder, and the branch that it is on */
/** @typedef {{ path: string, text: string, number: number }} Entry */

const TITLE = "Known unknowns";
/** The one branch that carries entries to a default branch that takes no commits. */
export const BRANCH = "ku-cards/entries";
const TRIES = 12;

const PULL_TITLE = "docs: keep the answers of merged pull requests";
const pullBody = (/** @type {string} */ into) =>
  `The answers of pull requests that are already merged, one file for each. \`${into}\` takes no direct commit, so the KU Cards gate brings them this way.

Merge it whenever you like. Until then, the answers of later pull requests join it. Its branch goes away after the merge.`;

/** @param {unknown} error */
const messageOf = (error) => {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : String(error);
  const reason = error.reason ? ` (${error.reason})` : "";
  const hint = error.status === 403 ? ". Does the workflow have contents: write and pull-requests: write?" : "";
  return `${error.message}${reason}${hint}`;
};

/** A growing pause that differs from run to run, so that two of them do not meet again. @param {number} attempt */
const pause = (attempt) => Math.round(Math.random() * 1000 * Math.min(attempt, 6)) + 200;

/** Somebody else was faster, so the next try starts from the beginning. */
class Again extends Error {}

/**
 * Try until it is done, because other runs change the same branches.
 *
 * @param {Store} api @param {() => Promise<string>} attempt says what happened, or throws Again
 */
const untilDone = async (api, attempt) => {
  for (let n = 1; ; n += 1) {
    try {
      return await attempt();
    } catch (error) {
      if (!(error instanceof Again) || n === TRIES) throw error;
    }
    await api.wait(pause(n));
  }
};

/** The branch for entries has no pull request and nothing new: it is left over from a merge. @param {Ledger} ledger @param {string} at */
const isLeftOver = async ({ api, folder, into }, at) => {
  if (await api.openPull(BRANCH, into)) return false;
  const kept = new Set((await api.folder(folder, await api.tip(into))).map((f) => f.path));
  return (await api.folder(folder, at)).every((f) => kept.has(f.path));
};

/** Make sure that a pull request for the branch is open. @param {Ledger} ledger @param {Merged} pull */
const ensurePull = async ({ api, into }, { url }) => {
  if (await api.openPull(BRANCH, into)) return;
  const made = await api.createPull({ title: PULL_TITLE, body: pullBody(into), head: BRANCH, base: into });
  if (made.result === "opened") return;
  // another run has opened it, or somebody has just merged it
  if (made.result === "refused") throw new Again(`GitHub took no pull request from ${BRANCH} (${made.reason})`);
  const page = url.replace(/\/pull\/\d+$/, `/compare/${into}...${BRANCH}?expand=1`);
  throw new Error(
    `they are on the branch ${BRANCH}, but this workflow may not open a pull request for them. Turn on "Allow GitHub Actions to create and approve pull requests" in the settings of the repository, under Actions and General, or open it yourself: ${page}`,
  );
};

/** One try to bring an entry through the pull request. @param {Ledger} ledger @param {Entry} entry @param {Merged} pull */
const throughPull = async (ledger, entry, pull) => {
  const { api, folder, into } = ledger;
  const isOn = async (/** @type {string} */ at) =>
    entriesOf(await api.folder(folder, at), folder, entry.number).length > 0;

  let at = await api.branch(BRANCH);
  const tip = await api.tip(into);
  if (at && at !== tip && (await isLeftOver(ledger, at))) {
    if (!(await api.removeBranch(BRANCH, at))) throw new Again(`the branch ${BRANCH} has changed`);
    at = null;
  }
  if (!at) await api.createBranch(BRANCH, tip);
  if (!at || !(await isOn(at))) {
    const added = await api.add(entry.path, entry.text, entryMessage(entry.number), BRANCH);
    if (added.result === "refused")
      throw new Error(`GitHub refused the file on the branch ${BRANCH} (${added.reason})`);
    if (added.result !== "added") throw new Again(`the branch ${BRANCH} has changed`);
  }
  await ensurePull(ledger, pull);
  // somebody may have merged it, and removed the branch, while the file was on its way
  const now = await api.branch(BRANCH);
  if (!now || !(await isOn(now)) || !(await api.openPull(BRANCH, into)))
    throw new Again(`the pull request from ${BRANCH} was merged in between`);
  return `${into} takes no direct commit, so the answers of pull request ${entry.number} are in the open pull request from ${BRANCH}.`;
};

/** @param {Ledger} ledger @param {Entry} entry @param {Merged} pull */
const store = (ledger, entry, pull) => {
  const { api, folder, into } = ledger;
  let isRefused = false;
  return untilDone(api, async () => {
    const [older] = entriesOf(await api.folder(folder, await api.tip(into)), folder, entry.number);
    if (older) return `Pull request ${entry.number} has an entry, ${older.path}. It stays as it is.`;
    if (!isRefused) {
      const added = await api.add(entry.path, entry.text, entryMessage(entry.number), into);
      if (added.result === "added") return `Saved ${entry.path}.`;
      if (added.result !== "refused") throw new Again(`${into} has changed`);
      isRefused = true;
    }
    return throughPull(ledger, entry, pull);
  });
};

/** The pull request with entries was merged: remove its branch, unless there is something new on it. @param {Ledger} ledger @param {Merged} pull */
const tidy = (ledger, pull) =>
  untilDone(ledger.api, async () => {
    const { api } = ledger;
    const at = await api.branch(BRANCH);
    if (!at) return "The entries are merged.";
    if (await isLeftOver(ledger, at)) {
      if (await api.removeBranch(BRANCH, at)) return `The entries are merged, and the branch ${BRANCH} is gone.`;
      throw new Again(`the branch ${BRANCH} has changed`);
    }
    await ensurePull(ledger, pull);
    return `More answers wait in the open pull request from ${BRANCH}.`;
  });

/** What was merged with this push. @param {Store} api @param {PushEvent} event */
const mergedWith = async (api, { commits, defaultBranch }) => {
  const isMerged = (/** @type {Merged} */ p) => p.merged && p.base === defaultBranch;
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
  if (!pull.merged || pull.base !== into) throw new Error(`pull request ${number} was not merged into ${into}`);
  return [pull];
};

/** @param {Ledger} ledger @param {Merged} pull @param {Config} config @param {Deck} deck */
const saveOne = (ledger, pull, { custom }, deck) => {
  const text = entryText(pull, [...deck.cards, ...custom]);
  if (text === null && pull.head === BRANCH) return tidy(ledger, pull);
  if (text === null)
    return `Pull request ${pull.number} has no answers in its description, so there is nothing to save.`;
  if (hasSecret(pull.body) || hasSecret(text)) {
    throw new Error(
      "its description holds what looks like a key or a password, so nothing was saved. Replace that key, take it out of the description, and start this workflow by hand with the number of the pull request",
    );
  }
  return store(ledger, { path: entryPath(ledger.folder, pull), text, number: pull.number }, pull);
};

/**
 * @param {{ event: PushEvent, api: Store, deck: Deck, number: number | null, configPath: string, say: Reporter }} input
 *   number: the pull request to save, when somebody starts the workflow by hand
 * @returns {Promise<boolean>} whether every entry is where it should be
 */
export const save = async ({ event, api, deck, number, configPath, say }) => {
  const { ref, defaultBranch: into } = event;
  if (number === null && ref !== `refs/heads/${into}`) {
    say.notice(TITLE, `Answers are saved after a push to ${into}. This was one to ${ref}.`);
    return true;
  }
  let allSaved = true;
  try {
    const config = parseConfig(await api.optional(configPath, await api.tip(into)), deck);
    if (!config.ledger) {
      say.notice(TITLE, `The ledger is off, so nothing is saved. To turn it on, set "ledger" in ${configPath}.`);
      return true;
    }
    const ledger = { api, folder: config.ledger, into };
    const pulls = number === null ? await mergedWith(api, event) : await mergedByNumber(api, number, into);
    if (!pulls.length) say.notice(TITLE, "No pull request was merged with this push.");
    for (const pull of pulls) {
      try {
        say.notice(TITLE, await saveOne(ledger, pull, config, deck));
      } catch (error) {
        // the others still get their entry
        allSaved = false;
        say.error(TITLE, `The answers of pull request ${pull.number} were not saved: ${messageOf(error)}`);
      }
    }
  } catch (error) {
    allSaved = false;
    say.error(TITLE, `No answers were saved: ${messageOf(error)}`);
  }
  return allSaved;
};
