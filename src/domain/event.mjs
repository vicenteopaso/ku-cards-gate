// Checks what arrives from outside and keeps only the parts the gate uses. Written
// by hand, because the gate has no runtime dependencies (ADR-0005).

/** @typedef {import("../../types/index.d.ts").FileText} FileText */
/** @typedef {import("../../types/index.d.ts").GateEvent} GateEvent */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */
/** @typedef {import("../../types/index.d.ts").Merged} Merged */
/** @typedef {import("../../types/index.d.ts").PushEvent} PushEvent */

export class InputError extends Error {}

/** @param {unknown} v @returns {v is Record<string, unknown>} */
export const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** @param {unknown} v @param {string} what */
const object = (v, what) => {
  if (!isObject(v)) throw new InputError(`${what} is not an object`);
  return v;
};

/** @param {unknown} v @param {string} what */
const text = (v, what) => {
  if (typeof v !== "string") throw new InputError(`${what} is not a text`);
  return v;
};

/** @param {unknown} v @param {string} what */
const count = (v, what) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new InputError(`${what} is not a whole number`);
  return v;
};

/** @param {unknown} v @returns {v is string} */
export const isCommit = (v) => typeof v === "string" && /^[0-9a-f]{40,64}$/.test(v);

/** @param {unknown} v @param {string} what */
const sha = (v, what) => {
  const value = text(v, what);
  if (!isCommit(value)) throw new InputError(`${what} is not a commit`);
  return value;
};

/**
 * @param {string} name the name of the event, such as "pull_request"
 * @param {unknown} payload the parsed webhook payload
 * @returns {GateEvent}
 */
export const parseEvent = (name, payload) => {
  const event = object(payload, "the event");
  const repository = isObject(event.repository) ? event.repository : {};
  const login = isObject(repository.owner) ? repository.owner.login : undefined;
  const owner = typeof login === "string" ? login : undefined;
  if (event.pull_request === undefined) return { name, owner };
  const pr = object(event.pull_request, "pull_request");
  const user = isObject(pr.user) ? pr.user : {}; // null when the account was deleted
  const labels = Array.isArray(pr.labels) ? pr.labels : [];
  const base = object(pr.base, "pull_request.base");
  return {
    name,
    owner,
    pullRequest: {
      number: count(pr.number, "pull_request.number"),
      body: pr.body === null || pr.body === undefined ? "" : text(pr.body, "pull_request.body"),
      author: typeof user.login === "string" ? user.login : "",
      labels: labels.map((l) => text(object(l, "a label").name, "the name of a label")),
      changedFiles: count(pr.changed_files, "pull_request.changed_files"),
      baseBranch: text(base.ref, "pull_request.base.ref"),
      baseSha: sha(base.sha, "pull_request.base.sha"),
      headSha: sha(object(pr.head, "pull_request.head").sha, "pull_request.head.sha"),
    },
  };
};

/**
 * What the action that saves the answers needs to know about its event: a push, or a start by hand.
 *
 * @param {unknown} payload the parsed webhook payload
 * @returns {PushEvent}
 */
export const parsePush = (payload) => {
  const event = object(payload, "the event");
  const list = Array.isArray(event.commits) ? event.commits : [];
  const commits = [...list.map((c) => object(c, "a commit").id), ...(event.after === undefined ? [] : [event.after])];
  return {
    ref: text(event.ref, "ref"),
    defaultBranch: text(object(event.repository, "repository").default_branch, "repository.default_branch"),
    commits: [...new Set(commits.map((id) => sha(id, "a commit")))],
  };
};

/**
 * A pull request, from the answer to a GraphQL question about it.
 *
 * @param {unknown} value
 * @returns {Merged}
 */
export const parseMerged = (value) => {
  const pull = object(value, "a pull request");
  return {
    number: count(pull.number, "the number of a pull request"),
    title: text(pull.title, "the title of a pull request"),
    body: text(pull.body, "the description of a pull request"),
    url: text(pull.url, "the address of a pull request"),
    merged: pull.merged === true,
    base: text(pull.baseRefName, "the base branch of a pull request"),
    head: text(pull.headRefName, "the branch of a pull request"),
  };
};

/**
 * The text files of a folder, from the answer to a GraphQL question about it.
 *
 * @param {unknown} value the folder, or null when there is none @param {string} path
 * @returns {FileText[]}
 */
export const parseFolder = (value, path) => {
  if (value === null) return [];
  const { entries = [] } = object(value, "the folder");
  if (!Array.isArray(entries)) throw new InputError("the content of the folder is not a list");
  return entries.flatMap((one) => {
    const entry = object(one, "an entry of the folder");
    const at = `${path}/${text(entry.name, "the name of an entry")}`;
    const what = isObject(entry.object) ? entry.object : {}; // nothing for a submodule
    if (typeof what.text === "string") return [{ path: at, text: what.text }]; // null when it is binary
    return Array.isArray(what.entries) ? parseFolder(what, at) : [];
  });
};

/**
 * One page of GitHub's list of changed files.
 *
 * @param {unknown} value
 * @returns {ListedFile[]}
 */
export const parseListedFiles = (value) => {
  if (!Array.isArray(value)) throw new InputError("the list of files is not a list");
  return value.map((entry) => {
    const f = object(entry, "a file");
    return {
      filename: text(f.filename, "the name of a file"),
      previousFilename: typeof f.previous_filename === "string" ? f.previous_filename : undefined,
      status: text(f.status, "the status of a file"),
      additions: count(f.additions, "additions"),
      deletions: count(f.deletions, "deletions"),
      patch: typeof f.patch === "string" ? f.patch : undefined,
    };
  });
};
