// Reads a change from the clone it runs in, for pipelines other than GitHub Actions. This is
// the only module that starts a process: `git`, without a shell, to read and never to write
// (ADR-0013). It gives the gate the same answers that the GitHub API gives.

import { execFile } from "node:child_process";

import { decodeText } from "../domain/text.mjs";

/** @typedef {import("../../types/index.d.ts").Api} Api */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */

export class GitError extends Error {}

const MAX_BYTES = 5_000_000; // for one file
const MAX_OUTPUT = 200_000_000;
const NONE = /^0+$/; // the hash that stands for "no such file"
const SUBMODULE = "160000";
const AT_ONCE = 8;

/** @type {Record<string, string>} */
const STATUS = { A: "added", D: "removed", R: "renamed", C: "copied" };

/** @param {string[]} args @param {string} [input] @returns {Promise<Buffer>} */
const git = (args, input = "") =>
  new Promise((resolve, reject) => {
    const child = execFile(
      "git",
      ["--literal-pathspecs", ...args],
      { encoding: "buffer", maxBuffer: MAX_OUTPUT, timeout: 120_000 },
      (error, stdout, stderr) => {
        if (!error) return resolve(stdout);
        const said = stderr.toString("utf8").trim().split("\n")[0];
        reject(new GitError(`git ${args[0]} failed: ${said || error.message}`));
      },
    );
    child.stdin?.on("error", () => child.kill()); // git ended early, and the callback says why
    child.stdin?.end(input);
  });

/** @param {string[]} args */
const line = async (args) => (await git(args)).toString("utf8").trim();

/**
 * The text of many files with two processes. A file that is too large is not in the result.
 *
 * @param {string[]} hashes
 * @returns {Promise<Map<string, string>>}
 */
const readTexts = async (hashes) => {
  /** @type {Map<string, string>} */
  const texts = new Map();
  if (!hashes.length) return texts;
  const lines = (/** @type {string[]} */ all) => all.map((h) => `${h}\n`).join("");
  const sizes = (await git(["cat-file", "--batch-check"], lines([...new Set(hashes)]))).toString("utf8");
  const small = sizes.split("\n").flatMap((about) => {
    const [hash = "", type, size] = about.split(" ");
    return type === "blob" && Number(size) <= MAX_BYTES ? [hash] : [];
  });
  if (!small.length) return texts;
  const out = await git(["cat-file", "--batch"], lines(small));
  for (let at = 0; at < out.length;) {
    const end = out.indexOf(10, at);
    const [hash = "", , size] = out.toString("utf8", at, end).split(" ");
    const next = end + 1 + Number(size);
    texts.set(hash, decodeText(out.subarray(end + 1, next)));
    at = next + 1;
  }
  return texts;
};

/** Every line of a file that is new or gone. @param {"+" | "-"} sign @param {string} text */
const whole = (sign, text) => {
  const lines = text.replace(/\n$/, "").split("\n");
  const range = `1,${lines.length}`;
  return `@@ ${sign === "+" ? `-0,0 +${range}` : `-${range} +0,0`} @@\n${lines.map((l) => sign + l).join("\n")}`;
};

/** @typedef {{ mode: string, hash: string }} Side */

/** @param {Side} side @param {Map<string, string>} texts @returns {string | undefined} */
const textOf = ({ mode, hash }, texts) => {
  if (NONE.test(hash)) return "";
  return mode === SUBMODULE ? `Subproject commit ${hash}\n` : texts.get(hash);
};

/**
 * The changed lines between two files, or null when nobody could read them. Git compares
 * them by their hashes and not by their names, so a .gitattributes file in the change
 * cannot hide anything.
 *
 * @param {Side} was @param {Side} is @param {Map<string, string>} texts
 * @returns {Promise<string | null>}
 */
const compare = async (was, is, texts) => {
  if (was.hash === is.hash) return "";
  const [before, after] = [textOf(was, texts), textOf(is, texts)];
  if (before === undefined || after === undefined) return null;
  if (!before) return after ? whole("+", after) : "";
  if (!after) return whole("-", before);
  if (was.mode === SUBMODULE || is.mode === SUBMODULE) return `${whole("-", before)}\n${whole("+", after)}`;
  const args = ["diff", "--no-ext-diff", "--no-textconv", "--no-color", "--text", "-U3", was.hash, is.hash];
  const patch = (await git(args)).toString("utf8");
  return patch.slice(patch.indexOf("\n@@ ") + 1);
};

/** @param {string} patch @param {string} sign */
const count = (patch, sign) => patch.split("\n").filter((l) => l.startsWith(sign)).length;

/**
 * The commits of a change: where it goes, where it left, and what it is now.
 *
 * @param {string} base the name of the branch it goes into
 */
export const findCommits = async (base) => {
  if ((await line(["rev-parse", "--is-shallow-repository"])) !== "false")
    throw new GitError("this clone has only a part of the history. Let the pipeline fetch all of it");
  const headSha = await line(["rev-parse", "--verify", "HEAD^{commit}"]);
  let baseSha = "";
  for (const ref of [`refs/remotes/origin/${base}`, `refs/heads/${base}`]) {
    baseSha ||= await line(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).catch(() => "");
  }
  if (!baseSha) throw new GitError(`this clone does not have the branch ${base}. Let the pipeline fetch it first`);
  const forkSha = await line(["merge-base", baseSha, headSha]).catch(() => "");
  if (!forkSha) throw new GitError(`this change has no commit in common with ${base}`);
  return { baseSha, forkSha, headSha };
};

/**
 * @param {{ baseSha: string, forkSha: string, headSha: string }} commits
 * @returns {Api}
 */
export const createRepository = ({ baseSha, forkSha, headSha }) => {
  /** @param {string} ref @param {string} path */
  const list = async (ref, path) => {
    const out = (await git(["ls-tree", "-r", "-z", ref, "--", path])).toString("utf8");
    return out
      .split("\0")
      .filter(Boolean)
      .map((entry) => {
        const [about = "", name = ""] = entry.split("\t");
        const [mode = "", , hash = ""] = about.split(" ");
        return { path: name, mode, hash };
      })
      .filter((f) => f.mode !== SUBMODULE);
  };

  /** @type {Api["optional"]} */
  const optional = async (path, ref) => {
    const found = (await list(ref, path)).find((f) => f.path === path);
    if (!found) return null;
    const text = (await readTexts([found.hash])).get(found.hash);
    if (text === undefined) throw new GitError(`${path} is too large to read`);
    return text;
  };

  const readFiles = async () => {
    const args = ["diff-tree", "-r", "-M", "-z", "--raw", "--no-abbrev", forkSha, headSha];
    const parts = (await git(args)).toString("utf8").split("\0");
    /** @type {{ filename: string, previousFilename?: string, status: string, was: Side, is: Side }[]} */
    const changes = [];
    for (let i = 0; parts[i]; i += 2) {
      const [wasMode = "", mode = "", was = "", hash = "", letter = ""] = (parts[i] ?? "").slice(1).split(" ");
      const moved = /^[RC]/.test(letter);
      const previousFilename = moved ? parts[i + 1] : undefined;
      if (moved) i += 1;
      const filename = parts[i + 1];
      if (!filename) throw new GitError("git diff-tree gave a list that makes no sense");
      const status = STATUS[letter.charAt(0)] ?? "modified";
      changes.push({ filename, previousFilename, status, was: { mode: wasMode, hash: was }, is: { mode, hash } });
    }
    const sides = changes.flatMap(({ was, is }) => [was, is]);
    const texts = await readTexts(sides.filter((s) => s.mode !== SUBMODULE && !NONE.test(s.hash)).map((s) => s.hash));
    /** @type {ListedFile[]} */
    const listed = [];
    for (let i = 0; i < changes.length; i += AT_ONCE) {
      const some = changes.slice(i, i + AT_ONCE);
      const patches = await Promise.all(some.map(({ was, is }) => compare(was, is, texts)));
      some.forEach(({ filename, previousFilename, status }, n) => {
        const patch = patches[n] ?? null;
        // counts that no patch can have mark a file that nobody could read
        const [additions, deletions] = patch === null ? [-1, -1] : [count(patch, "+"), count(patch, "-")];
        listed.push({ filename, previousFilename, status, additions, deletions, patch: patch || undefined });
      });
    }
    return listed;
  };

  /** @type {Promise<ListedFile[]> | undefined} */
  let listed; // asked for more than once, and always the same for two commits
  const files = () => (listed ??= readFiles());

  return {
    optional,
    files,
    tip: async () => baseSha, // of the only branch that anybody asks about
    mergeBase: async () => forkSha,

    async paths(ref) {
      const out = await git(["ls-tree", "-r", "-z", "--name-only", ref]);
      return out.toString("utf8").split("\0").filter(Boolean);
    },

    async raw(path, ref) {
      const text = await optional(path, ref);
      if (text === null) throw new GitError(`${path} is not there`);
      return text;
    },

    async folder(path, ref) {
      const entries = await list(ref, `${path}/`);
      const texts = await readTexts(entries.map((f) => f.hash));
      return entries.map((f) => ({ path: f.path, text: texts.get(f.hash) ?? "" }));
    },

    async changedFiles() {
      return (await files()).length;
    },

    // there is no page to read or to write to: the command gets the answers from a file, and
    // shows the result in the log and in its reports
    pull: () => Promise.reject(new Error("only GitHub knows the pull request")),
    comments: async () => [],
    createComment: async () => {},
    updateComment: async () => {},
    fold: async () => {},
    mayWrite: async () => false,
    notes: async () => [],
  };
};
