// One run of the gate: read the settings and the diff, judge, report.

import { readText } from "../domain/answers.mjs";
import { ConfigError, parseConfig, reasonToSkip } from "../domain/config.mjs";
import { borrowed, copyrightHolders } from "../domain/detect/borrowed.mjs";
import { declaredIn, dependency, isManifest } from "../domain/detect/dependency.mjs";
import { env, namesInDotenv } from "../domain/detect/env.mjs";
import { compareTexts, makeFile, matchesAny, readFiles } from "../domain/diff.mjs";
import { judge } from "../domain/judge.mjs";
import {
  entriesIn,
  entriesOf,
  FOLDER,
  keptAnswers,
  ledgerProblems,
  notesPage,
  numberIn,
  readLedger,
  savesAnswers,
} from "../domain/ledger.mjs";
import { toFold } from "../domain/replies.mjs";
import { oneLine } from "../domain/text.mjs";
import { ApiError, MAX_FILES } from "../infra/github.mjs";
import {
  failureMessage,
  followUpMessage,
  isOwn,
  ledgerMessage,
  renderComment,
  renderNotChecked,
} from "../ui/comment.mjs";
import { readReplies } from "./replies.mjs";

/** @typedef {import("../../types/index.d.ts").Api} Api */
/** @typedef {import("../../types/index.d.ts").Card} Card */
/** @typedef {import("../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../types/index.d.ts").Config} Config */
/** @typedef {import("../../types/index.d.ts").Deck} Deck */
/** @typedef {import("../../types/index.d.ts").GateEvent} GateEvent */
/** @typedef {import("../../types/index.d.ts").Judged} Judged */
/** @typedef {import("../../types/index.d.ts").Judgement} Judgement */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */
/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {import("../../types/index.d.ts").Outcome} Outcome */
/** @typedef {import("../../types/index.d.ts").Place} Place */
/** @typedef {import("../../types/index.d.ts").PullRequest} PullRequest */
/** @typedef {import("../../types/index.d.ts").Reply} Reply */
/** @typedef {import("../../types/index.d.ts").Reporter} Reporter */
/** @typedef {import("../../types/index.d.ts").Said} Said */

const TITLE = "Known unknowns";

/** Something kept the gate from doing its job. It never counts as a pass. */
class NotChecked extends Error {}

/** @param {unknown} error */
const messageOf = (error) => (error instanceof Error ? error.message : String(error));

/**
 * The pull request as it is now. A check that runs again gets the event of back then.
 *
 * @param {Api} api @param {PullRequest} pr
 */
const findPull = async (api, { number }) => {
  try {
    return await api.pull(number);
  } catch (error) {
    throw new NotChecked(`The pull request could not be read. ${messageOf(error)}.`);
  }
};

/**
 * The base branch as it is now. What it says about the check counts for every pull request,
 * also for those that were open before.
 *
 * @param {Api} api @param {PullRequest} pr
 */
const findTip = async (api, { baseBranch }) => {
  try {
    return await api.tip(baseBranch);
  } catch (error) {
    throw new NotChecked(`The branch ${baseBranch} could not be read. ${messageOf(error)}.`);
  }
};

/** @param {Api} api @param {Place} place @param {string} tip @param {string} path @param {Deck} deck */
const readConfig = async (api, place, tip, path, deck) => {
  try {
    // from the base branch, so a pull request cannot loosen its own gate
    const config = parseConfig(await api.optional(path, tip), deck);
    // where nothing can read the description, the ledger is the only place for the answers
    return place === "file" && !config.ledger ? { ...config, ledger: FOLDER } : config;
  } catch (error) {
    throw new NotChecked(
      error instanceof ConfigError
        ? `There is a mistake in ${path}: ${error.message}.`
        : `The settings in ${path} could not be read. ${messageOf(error)}.`,
    );
  }
};

/** @param {Api} api @param {PullRequest} pr */
const listFiles = async (api, pr) => {
  let listed;
  let expected = pr.changedFiles;
  try {
    listed = await api.files(pr.number);
    // the event may be older than the list, so ask again before calling it incomplete
    if (listed.length !== expected) expected = await api.changedFiles(pr.number);
  } catch (error) {
    throw new NotChecked(`The diff could not be read. ${messageOf(error)}.`);
  }
  if (listed.length >= expected) return listed;
  throw new NotChecked(
    expected > MAX_FILES
      ? `This pull request changes ${expected} files and GitHub lists only the first ${MAX_FILES}. Split it, or skip it with a label.`
      : `GitHub listed ${listed.length} of ${expected} changed files.`,
  );
};

/** @param {Api} api @param {PullRequest} pr @param {Config} config @param {ListedFile[]} listed */
const readDiff = async (api, pr, config, listed) => {
  /** @type {Promise<string> | undefined} */
  let fork; // where GitHub's own diff starts. Asked for once, and only when a patch is missing
  const findFork = () => (fork ??= api.mergeBase(pr.baseSha, pr.headSha));
  const { files, unread, generated } = await readFiles(listed, {
    ignore: config.ignore,
    readBothSides: async (f) => ({
      before: f.status === "added" ? "" : await api.raw(f.previousFilename ?? f.filename, await findFork()),
      after: f.status === "removed" ? "" : await api.raw(f.filename, pr.headSha),
    }),
  });
  if (!unread.length) return { files, generated };
  const more = unread.length > 5 ? ` and ${unread.length - 5} more` : "";
  throw new NotChecked(
    `There is no readable diff for ${unread.slice(0, 5).join(", ")}${more}. If nobody needs to be asked about these files, add them to "ignore" in the settings.`,
  );
};

const MAX_ENTRIES = 10; // more than one is rare, and each costs a request

/** The files that a pull request adds to the ledger. @param {Api} api @param {PullRequest} pr @param {string[]} paths */
const readEntries = async (api, pr, paths) => {
  if (paths.length > MAX_ENTRIES) {
    throw new NotChecked(`This pull request adds ${paths.length} files to the ledger. The limit is ${MAX_ENTRIES}.`);
  }
  const entries = [];
  for (const path of paths) {
    try {
      entries.push({ path, text: await api.raw(path, pr.headSha) });
    } catch (error) {
      throw new NotChecked(`The answers in ${path} could not be read. ${messageOf(error)}.`);
    }
  }
  return entries;
};

/**
 * What the ledger already says, to see whether an answer was copied from it. If it cannot
 * be read, the comment says so: a large ledger must not stop every pull request.
 *
 * @param {Api} api @param {string} tip @param {Config} config
 * @param {{ number: number, added: string[], hasNotes: boolean }} own its number and its entries,
 *   which the base branch has as well once it is merged
 * @param {Deck} deck @param {Reporter} say
 * @returns {Promise<{ answers: Map<string, string>, hasNotes: boolean } | null>}
 */
const readKept = async (api, tip, { ledger, custom }, { number, added, hasNotes }, deck, say) => {
  if (!ledger) return { answers: new Map(), hasNotes: false };
  try {
    const files = await api.folder(ledger, tip);
    const own = [...added, ...entriesOf(files, ledger, number).map((f) => f.path)];
    const older = entriesIn(files, ledger).filter((f) => !own.includes(f.path));
    const all = hasNotes ? await api.notes() : [];
    const notes = all
      .map(({ text }) => ({ text, about: numberIn(text) }))
      .filter(({ about }) => about !== number)
      .map(({ text, about }) => ({ text, path: `pull request ${about}` }));
    return { answers: keptAnswers([...notes, ...older], [...deck.cards, ...custom]), hasNotes: all.length > 0 };
  } catch (error) {
    say.warning(TITLE, `The older entries of the ledger could not be read. ${messageOf(error)}.`);
    return null;
  }
};

/** @param {Api} api @param {PullRequest} pr @param {Config} config @param {Deck} deck */
const readComments = async (api, pr, config, deck) => {
  try {
    return await readReplies(api, { number: pr.number, author: pr.author ?? "" }, config, [
      ...deck.cards,
      ...config.custom,
    ]);
  } catch (error) {
    throw new NotChecked(`The comments with the answers could not be read. ${messageOf(error)}.`);
  }
};

/** Answers in the description, which count no more. They would stand there twice. @param {PullRequest} pr @param {Card[]} cards */
const noteOnTheDescription = ({ body }, cards) => {
  const { answers } = readText(body ?? "", cards, { isLoose: false });
  const ids = [...answers].filter(([, { text }]) => text).map(([id]) => id);
  return ids.length
    ? [
        `the description answers ${ids.join(", ")}. Answers count in a comment only. Post them as one, and take them out of the description.`,
      ]
    : [];
};

const WORKFLOWS = ".github/workflows";

/**
 * Does a workflow on the base branch save the answers after the merge? If nobody can tell,
 * the log says so and the comment promises nothing.
 *
 * @param {Api} api @param {string} tip @param {Reporter} say
 * @returns {Promise<boolean | null>}
 */
const readSaves = async (api, tip, say) => {
  try {
    return savesAnswers(await api.folder(WORKFLOWS, tip));
  } catch (error) {
    say.warning(TITLE, `The workflows could not be read, to see whether one saves the answers. ${messageOf(error)}.`);
    return null;
  }
};

/**
 * Variables that the base branch already lists. If a file cannot be read, it counts
 * as absent: the gate then asks once too often, not once too little.
 *
 * @param {Api} api @param {string} tip @param {ChangedFile[]} files
 */
const readKnownVariables = async (api, tip, files) => {
  if (!env(files).length) return [];
  const names = [];
  for (const path of [".env.example", ".env.sample", ".env.template"]) {
    names.push(...namesInDotenv((await api.optional(path, tip).catch(() => null)) ?? ""));
  }
  return names;
};

const MAX_MANIFESTS = 60; // each costs a request

/**
 * What the base branch already depends on, so that a second package of a monorepo that takes
 * the same one is not asked. The same rule applies: not readable counts as absent.
 *
 * @param {Api} api @param {string} tip @param {ChangedFile[]} files @param {string | undefined} owner
 */
const readKnownDependencies = async (api, tip, files, owner) => {
  if (!dependency(files, { owner }).length) return [];
  const paths = (await api.paths(tip).catch(() => [])).filter(isManifest).slice(0, MAX_MANIFESTS);
  const manifests = [];
  for (const path of paths) {
    const text = await api.optional(path, tip).catch(() => null);
    if (text !== null) manifests.push(makeFile({ path, lines: compareTexts("", text) }));
  }
  return declaredIn(manifests);
};

/**
 * Whose code this repository is, according to its licence. The same rule applies: not
 * readable counts as absent.
 *
 * @param {Api} api @param {string} tip @param {ChangedFile[]} files @param {string | undefined} owner
 */
const readHolders = async (api, tip, files, owner) => {
  if (!borrowed(files, { owner }).length) return [];
  const names = [];
  for (const path of ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "COPYING", "NOTICE"]) {
    names.push(...copyrightHolders((await api.optional(path, tip).catch(() => null)) ?? ""));
  }
  return names;
};

/**
 * Post the comment, or replace the one from last time.
 *
 * @param {Api} api @param {number} number @param {string} body
 * @returns {Promise<string | null>} why it could not, or null
 */
const publish = async (api, number, body) => {
  try {
    const own = (await api.comments(number)).find(isOwn);
    if (!own) await api.createComment(number, body);
    else if (own.body.trim() !== body.trim()) await api.updateComment(own.id, body);
    return null;
  } catch (error) {
    const refused = error instanceof ApiError && [401, 403, 404].includes(error.status);
    return refused
      ? "The token may not comment here, which is normal for a pull request from a fork."
      : `${messageOf(error)}.`;
  }
};

/** Fold the comments that the board now stands in for. Nobody loses anything when that fails. @param {Api} api @param {Reply[]} replies @param {Judgement} result @param {Reporter} say */
const foldReplies = async (api, replies, result, say) => {
  for (const { node, url } of toFold(replies, result)) {
    try {
      await api.fold(node);
    } catch (error) {
      say.notice(TITLE, `The comment ${url} could not be folded. ${messageOf(error)}.`);
    }
  }
};

/** @param {ListedFile} f */
const bothNames = (f) => [f.filename, f.previousFilename ?? f.filename];

/**
 * @param {{ event: GateEvent, api: Api, deck: Deck, mode: Mode | null, configPath: string, workflowPath: string, pictures?: string, say: Reporter, place: Place }} input
 *   mode: null leaves it to the settings; pictures: where the answered cards are; place: where
 *   the answers are
 * @returns {Promise<Outcome>}
 */
export const run = async ({ event, api, deck, mode, configPath, workflowPath, pictures, say, place }) => {
  let pr = event.pullRequest;
  if (!pr) {
    if (event.name === "merge_group") {
      say.notice(TITLE, "Nothing to do in a merge queue: the answers were checked on the pull request.");
      return { result: "skipped", open: [], summary: "", failed: false };
    }
    say.error(TITLE, `The gate runs on pull_request events, not on ${oneLine(event.name) || "this one"}.`);
    return { result: "error", open: [], summary: "", failed: true };
  }
  let block = mode !== "advise";
  /** @param {string} why @returns {Outcome} */
  const skip = (why) => {
    say.notice(TITLE, `Not checked: ${oneLine(why, 200)}.`);
    return { result: "skipped", open: [], summary: "", failed: false };
  };

  const isOnGitHub = place === "comment";
  try {
    if (isOnGitHub) pr = await findPull(api, pr);
    const tip = await findTip(api, pr);
    const config = await readConfig(api, place, tip, configPath, deck);
    block = (mode ?? config.mode ?? "block") === "block";
    const reason = reasonToSkip(config, pr);
    if (reason) return skip(reason);
    const listed = await listFiles(api, pr);
    const { entries: added, rewritten, others } = readLedger(listed, config.ledger);
    if (added.length && !others.length && !rewritten.length) return skip("it only adds to the ledger");
    if (
      others.length &&
      !rewritten.length &&
      others.every((f) => bothNames(f).every((path) => matchesAny(path, config.ignore)))
    ) {
      return skip("the settings ignore every file in this pull request");
    }
    const { files, generated } = await readDiff(api, pr, config, others);
    const entries = await readEntries(api, pr, added);
    const { replies, answers } = isOnGitHub
      ? await readComments(api, pr, config, deck)
      : { replies: [], answers: new Map() };
    const kept = await readKept(api, tip, config, { number: pr.number, added, hasNotes: isOnGitHub }, deck, say);
    const { owner } = event;
    const knownVariables = await readKnownVariables(api, tip, files);
    const holders = await readHolders(api, tip, files, owner);
    const knownDependencies = await readKnownDependencies(api, tip, files, owner);
    const result = judge({
      deck,
      config,
      files,
      replies: answers,
      body: place === "description" ? (pr.body ?? "") : "",
      filed: entries.map((e) => e.text).join("\n\n"),
      number: pr.number,
      baseBranch: pr.baseBranch,
      labels: pr.labels ?? [],
      context: { owner, knownVariables, holders, generated, knownDependencies },
      kept: kept?.answers ?? new Map(),
    });

    const paths = listed.flatMap(bothNames);
    const notes = isOnGitHub ? noteOnTheDescription(pr, [...deck.cards, ...config.custom]) : [];
    if (paths.includes(configPath))
      notes.push("this pull request changes the settings of this check. They count after the merge.");
    if (paths.includes(workflowPath)) notes.push("this pull request changes the workflow that runs this check.");
    if (!kept)
      notes.push("the older entries of the ledger could not be read, so nobody has compared these answers with them.");
    const written = [...answers.values()].map(({ text }) => ({ path: "", text }));
    if (place === "description") written.push({ path: "", text: pr.body ?? "" });
    const problems = ledgerProblems(rewritten, config.ledger ? [...written, ...entries] : entries, pr.baseBranch);
    const ledger = config.ledger
      ? {
          folder: config.ledger,
          number: pr.number,
          entries: added,
          problems,
          // outside GitHub nothing keeps a description yet
          saved: isOnGitHub ? await readSaves(api, tip, say) : false,
          page: kept?.hasNotes ? notesPage(pr.url) : undefined,
        }
      : undefined;
    // an answer that nobody asked for never fails the check
    const waits = config.followUps === "block" ? result.followUps.filter((row) => !row.extra) : [];
    const shown = block ? "block" : "advise";
    const summary = renderComment({ deck, config, result, mode: shown, notes, ledger, place, waits, pictures });

    const problem = await publish(api, pr.number, summary);
    if (problem) say.notice(TITLE, `No comment was posted. ${problem} The same text is in the job summary.`);
    else await foldReplies(api, replies, result, say);
    for (const row of result.open) say[block ? "error" : "warning"](TITLE, failureMessage(row));
    for (const row of result.followUps)
      say[block && waits.includes(row) ? "error" : "warning"](TITLE, followUpMessage(row));
    for (const p of problems) say[block ? "error" : "warning"](TITLE, ledgerMessage(p));
    const open = result.open.map((r) => r.card.id);
    if (!open.length) say.notice(TITLE, "Every question has an answer.");
    const good = !open.length && !problems.length && !waits.length;
    /** @type {Judged} */
    const judged = { result, ledger, notes, place, waits, mode: shown };
    return { result: good ? "pass" : block ? "fail" : "advise", open, summary, failed: block && !good, judged };
  } catch (error) {
    // an unexpected error is described in the log only: the comment may be public
    const expected = error instanceof NotChecked;
    const reason = expected ? error.message : `The gate itself failed. ${messageOf(error)}`;
    const summary = renderNotChecked({
      deck,
      reason: expected ? reason : "The gate itself failed. The log of the check says more.",
    });
    const problem = await publish(api, pr.number, summary);
    if (problem) say.notice(TITLE, `No comment was posted. ${problem} The same text is in the job summary.`);
    say[block ? "error" : "warning"](TITLE, `Not checked. ${oneLine(reason, 400)}`);
    return { result: "error", open: [], summary, failed: block };
  }
};
