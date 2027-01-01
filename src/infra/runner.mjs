// The GitHub Actions runner: the only module that reads the environment, the token
// and the event file, and the only one that writes to the log, the outputs and the
// job summary.

import { appendFileSync, readFileSync } from "node:fs";

import { isCommit, isObject, parseEvent, parsePush, parseReply } from "../domain/event.mjs";
import { command, REPORT_URL } from "../domain/text.mjs";

/** @typedef {import("../../types/index.d.ts").Mode} Mode */
/** @typedef {import("../../types/index.d.ts").Outcome} Outcome */
/** @typedef {import("../../types/index.d.ts").Reporter} Reporter */

const { env } = process;

/** @param {string} level @returns {(title: string, message: string) => void} */
const print = (level) => (title, message) => {
  process.stdout.write(`${command(level, { title }, message)}\n`);
};

/** @type {Reporter} */
export const reporter = { notice: print("notice"), warning: print("warning"), error: print("error") };

/** The runner passes the inputs of an action as INPUT_<NAME>. @param {string} name */
const input = (name) => (env[`INPUT_${name.toUpperCase()}`] ?? "").trim();

/** Where this gate lives, and the cards with an answer on them. */
const HOME = "vicenteopaso/ku-cards-gate";

/**
 * The version of the gate that runs, so that a comment keeps its pictures when a later version
 * moves them. This repository runs its gate from a folder, and then it is the change itself.
 *
 * @param {unknown} payload
 */
const picturesFor = (payload) => {
  const { GITHUB_ACTION_REPOSITORY: from, GITHUB_ACTION_REF: version = "", GITHUB_REPOSITORY: here } = env;
  const pull = here === HOME && isObject(payload) && isObject(payload.pull_request) ? payload.pull_request : {};
  const head = isObject(pull.head) ? pull.head.sha : undefined;
  const used = from === HOME && /^[\w./-]+$/.test(version) ? version : isCommit(head) ? head : "main";
  return `https://raw.githubusercontent.com/${HOME}/${used}/vendor/ku-cards/answered`;
};

/** What all actions need: a way in, and what has happened. */
const readRun = () => {
  const token = input("github-token");
  if (!token) throw new Error("github-token is empty");
  const { GITHUB_EVENT_PATH: eventPath, GITHUB_REPOSITORY: repo } = env;
  if (!eventPath || !repo) throw new Error("this only runs inside GitHub Actions");
  return {
    token,
    repo,
    url: env.GITHUB_API_URL || "https://api.github.com",
    graphql: env.GITHUB_GRAPHQL_URL || undefined,
    payload: /** @type {unknown} */ (JSON.parse(readFileSync(eventPath, "utf8"))),
    configPath: input("config-path") || ".github/ku-cards.json",
  };
};

export const readSettings = () => {
  const mode = input("mode") || null; // null leaves it to the settings
  if (mode !== null && mode !== "block" && mode !== "advise") throw new Error('mode must be "block" or "advise"');
  const { payload, ...run } = readRun();
  return {
    ...run,
    mode: /** @type {Mode | null} */ (mode),
    pictures: picturesFor(payload),
    event: parseEvent(env.GITHUB_EVENT_NAME ?? "", payload),
    // owner/repo/.github/workflows/file.yml@refs/... -> .github/workflows/file.yml
    workflowPath: env.GITHUB_WORKFLOW_REF?.split("@")[0]?.split("/").slice(2).join("/") ?? "",
  };
};

/** The settings of the action that an answer starts. */
export const readAnswerSettings = () => {
  const workflow = input("workflow") || "ku-cards.yml";
  if (!/^[\w.-]+\.ya?ml$/.test(workflow))
    throw new Error('workflow must be the name of a file in .github/workflows, such as "ku-cards.yml"');
  const { payload, ...run } = readRun();
  return { ...run, workflow, pictures: picturesFor(payload), event: parseReply(payload) };
};

/** The settings of the action that keeps the answers. */
export const readSaveSettings = () => {
  const asked = input("number");
  if (asked && !/^[1-9]\d{0,9}$/.test(asked)) throw new Error("number must be the number of a pull request");
  const { payload, ...run } = readRun();
  return { ...run, number: asked ? Number(asked) : null, event: parsePush(payload) };
};

/** @param {boolean} isFine */
export const finish = (isFine) => {
  if (!isFine) process.exitCode = 1;
};

/** @param {Outcome} outcome */
export const writeOutcome = ({ result, open, summary, failed }) => {
  if (summary && env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `result=${result}\nopen=${open.join(",")}\n`);
  if (failed) process.exitCode = 1;
};

/** The gate could not start at all. @param {unknown} error */
export const giveUp = (error) => {
  const message = error instanceof Error ? error.message : String(error);
  reporter.error(
    "Known unknowns",
    `The gate could not start: ${message}. If your setup is right, please report it: ${REPORT_URL}`,
  );
  process.exitCode = 1;
};
