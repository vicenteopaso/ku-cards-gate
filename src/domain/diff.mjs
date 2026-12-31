// Turns GitHub's list of changed files into lines the detectors can read, and
// keeps count of what could not be read. An unread file is never treated as clean.

import { posix } from "node:path";

/** @typedef {import("../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../types/index.d.ts").Line} Line */
/** @typedef {import("../../types/index.d.ts").ListedFile} ListedFile */

/** Files where a match would say nothing about what the author did. */
const GENERATED = [
  /(^|\/)(node_modules|vendor|third_party|dist|\.yarn)\//,
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock)$/,
  /(^|\/)(poetry|uv|pdm|Pipfile|Cargo|Gemfile|composer|flake)\.lock$/,
  /(^|\/)(go\.sum|go\.work\.sum|packages\.lock\.json|gradle\.lockfile)$/,
  /\.(min\.(js|css)|map|snap)$/,
];

/** @param {string} path */
export const isGenerated = (path) => GENERATED.some((r) => r.test(path));

/** @type {Record<string, string>} */
const WILDCARDS = { "**/": "(?:[^/]+/)*", "**": ".*", "*": "[^/]*", "?": "[^/]" };

/** Glob with `**`, `*` and `?`. A pattern without a slash matches the file name anywhere. @param {string} glob */
export const globToRegExp = (glob) => {
  const source = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/|\*\*|\*|\?/g, (m) => WILDCARDS[m] ?? "");
  return new RegExp(glob.includes("/") ? `^${source}$` : `(?:^|/)${source}$`);
};

const CHOICE = /\{([^{},]*),[^{}]*\}/g;

/**
 * What to write in place of a pattern that can never match. Null when it can. Names of files and
 * branches have no "/" at either end, and the patterns know no exceptions and no choices.
 *
 * @param {string} glob
 */
export const insteadOf = (glob) => {
  if (glob.startsWith("!")) return "only patterns for what it should match: there are no exceptions";
  const whole = glob.replace(/^(\.{0,2}\/)+/, "").replace(/\/+$/, "/**") || "**";
  const one = whole.replace(CHOICE, "$1");
  if (one !== whole) return `one pattern for each, such as "${one}"`;
  return whole === glob ? null : `"${whole}"`;
};

/** @param {string} path @param {string[]} globs */
export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path));

/** Branch names match as a whole: "main" is not "feature/main". @param {string} branch @param {string[]} globs */
export const matchesBranch = (branch, globs) => globs.some((g) => globToRegExp(`/${g}`).test(`/${branch}`));

const MAX_LINE = 2000; // longer lines are minified or data

/** @param {string} patch */
export const parsePatch = (patch) => {
  /** @type {Line[]} */
  const lines = [];
  let [before, after] = [0, 0];
  for (const raw of patch.split("\n")) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/.exec(raw);
    if (hunk) {
      [before, after] = [Number(hunk[1]), Number(hunk[2])];
      lines.push({ type: "@", n: after, text: hunk[3] ?? "" });
    } else if (raw.startsWith("+")) lines.push({ type: "+", n: after++, text: raw.slice(1, MAX_LINE) });
    else if (raw.startsWith("-")) lines.push({ type: "-", n: before++, text: raw.slice(1, MAX_LINE) });
    else if (raw.startsWith(" ") || raw === "") {
      lines.push({ type: " ", n: after++, text: raw.slice(1, MAX_LINE) });
      before += 1;
    }
  }
  return lines;
};

/**
 * For files GitHub gives no patch for: lines only in the new version, and lines only in the old one.
 *
 * @param {string} before @param {string} after
 * @returns {Line[]}
 */
export const compareTexts = (before, after) => {
  /** @param {string[]} from @param {string[]} other @param {"+" | "-"} type */
  const only = (from, other, type) => {
    const left = new Map();
    for (const l of other) left.set(l, (left.get(l) ?? 0) + 1);
    return from.flatMap((text, i) => {
      const count = left.get(text) ?? 0;
      if (count) left.set(text, count - 1);
      return count ? [] : [{ type, n: i + 1, text: text.slice(0, MAX_LINE) }];
    });
  };
  const split = (/** @type {string} */ t) => (t ? t.split(/\r?\n/) : []);
  const [a, b] = [split(before), split(after)];
  return [...only(a, b, "-"), ...only(b, a, "+")];
};

/**
 * @param {{ path: string, previousPath?: string, status?: string, lines?: Line[] }} about
 * @returns {ChangedFile}
 */
export const makeFile = ({ path, previousPath, status = "modified", lines = [] }) => ({
  path,
  previousPath,
  status,
  base: posix.basename(path),
  ext: posix.extname(path).slice(1).toLowerCase(),
  lines,
  added: lines.filter((l) => l.type === "+"),
  removed: lines.filter((l) => l.type === "-"),
});

/** @param {Line[]} lines @param {string} type */
const count = (lines, type) => lines.filter((l) => l.type === type).length;

/**
 * @param {ListedFile[]} listed
 * @param {{ ignore?: string[], readBothSides: (file: ListedFile) => Promise<{ before: string, after: string }> }} options
 *   readBothSides is for files without a usable patch
 * @returns {Promise<{ files: ChangedFile[], unread: string[], generated: { path: string, status: string }[] }>}
 *   unread: paths that nobody has looked at; generated: files that are left out on purpose, by name only
 */
export const readFiles = async (listed, { ignore = [], readBothSides }) => {
  /** @type {ChangedFile[]} */
  const files = [];
  /** @type {string[]} */
  const unread = [];
  /** @type {{ path: string, status: string }[]} */
  const generated = [];
  for (const f of listed) {
    if (matchesAny(f.filename, ignore)) continue;
    if (isGenerated(f.filename)) {
      generated.push({ path: f.filename, status: f.status });
      continue;
    }
    const about = { path: f.filename, previousPath: f.previousFilename, status: f.status };
    let lines = f.patch ? parsePatch(f.patch) : [];
    const complete = count(lines, "+") === f.additions && count(lines, "-") === f.deletions;
    if (!complete) {
      try {
        const { before, after } = await readBothSides(f);
        lines = compareTexts(before, after);
      } catch {
        // not swallowed: the caller refuses to pass a pull request with unread files
        unread.push(f.filename);
        continue;
      }
    }
    files.push(makeFile({ ...about, lines }));
  }
  return { files, unread, generated };
};
