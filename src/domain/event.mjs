// Checks what arrives from outside and keeps only the parts the gate uses. Written
// by hand, because the gate has no runtime dependencies (ADR-0005).

/** @typedef {import("../../types/index.d.ts").GateEvent} GateEvent */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */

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

/** @param {unknown} v @param {string} what */
const sha = (v, what) => {
  const value = text(v, what);
  if (!/^[0-9a-f]{40,64}$/.test(value)) throw new InputError(`${what} is not a commit`);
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
