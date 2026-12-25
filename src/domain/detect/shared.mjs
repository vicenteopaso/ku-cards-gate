import { posix } from "node:path";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const TEST_DIR = /(^|\/)(__tests__|__mocks__|tests?|specs?|e2e|cypress|playwright|testdata|fixtures?)\//i;
const TEST_NAME =
  /(\.(test|spec|cy|e2e)\.[cm]?[jt]sx?|_test\.(go|py|rb|exs|dart)|_spec\.rb|(^|\/)test_?(helpers?|utils?|support)\.\w+|(^|\/)test_[^/]+\.py|(^|\/)conftest\.py|(Test|Tests|TestCase|IT|Spec|Specs)\.(java|kt|kts|cs|fs|vb|scala|groovy|swift|php))$/;

/** @param {ChangedFile} file */
export const isTest = ({ path }) => TEST_DIR.test(path) || TEST_NAME.test(path);

/** @param {ChangedFile} file */
export const isDoc = ({ path, ext }) =>
  /^(md|mdx|markdown|rst|adoc|txt)$/.test(ext) || /(^|\/)(docs?|examples?|samples?)\//i.test(path);

export const CODE =
  /^([cm]?[jt]sx?|vue|svelte|astro|py|rb|go|rs|java|kts?|scala|groovy|cs|fs|vb|php|swift|dart|exs?|sh|bash|ps1)$/;

/** Is the whole line a comment? Good enough for one line at a time; block comments without a leading * are missed. @param {string} text */
export const isComment = (text, ext = "") => {
  const t = text.trim();
  if (/^(\/\/|\/\*|\*(\s|\/|$)|<!--|\{\/\*)/.test(t)) return true;
  if (/^(sql|lua|hs)$/.test(ext)) return t.startsWith("--");
  if (/^(py|rb|sh|bash|ps1|ya?ml|toml|tf|hcl|exs?|env|properties|)$/.test(ext)) return t.startsWith("#");
  return false;
};

/** The line without a comment at its end. The "//" of an address does not start a comment. @param {string} text */
export const withoutComment = (text, ext = "") =>
  /^(py|rb|sh|bash|ps1|ya?ml|toml|tf|hcl|exs?)$/.test(ext)
    ? text.replace(/\s#\s.*$/, "")
    : text.replace(/(^|\s)\/\/.*$/, "$1");

const GENERIC = new Set([
  "index",
  "main",
  "test",
  "tests",
  "app",
  "utils",
  "util",
  "helper",
  "helpers",
  "init",
  "mod",
  "lib",
  "types",
  "type",
  "config",
  "name",
  "data",
  "value",
  "values",
  "table",
  "column",
  "schema",
  "model",
  "models",
  "up",
  "down",
]);

/** Ways a person may refer to a file: its name, or its stem when that says something. @param {string} path */
export const fileTerms = (path) => {
  const base = posix.basename(path);
  const stem = base
    .replace(/\.[^.]+$/, "")
    .replace(/\.(test|spec|cy|e2e|config|stories)$/, "")
    .replace(/^[VR]?\d[\d_.]*_+/, ""); // migration numbers
  return [path, base, ...usable([stem, stem.replace(/^test_|_test$|_spec$/, "")])];
};

/**
 * Leave out words so common that finding them in an answer proves nothing.
 *
 * @param {(string | undefined)[]} terms
 * @returns {string[]}
 */
export const usable = (terms) =>
  terms.filter((t) => t !== undefined).filter((t) => t.length >= 3 && !GENERIC.has(t.toLowerCase()));

/** @param {string} s */
const plain = (s) =>
  s
    .toLowerCase()
    .replace(/[`*"'“”‘’]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Does the answer name the thing? Whole words only: "go" is not found in "going".
 * With `exact`, "react" is not found in "react-dom" either.
 *
 * @param {string} answer @param {Pick<Finding, "terms" | "exact">} finding
 */
export const mentions = (answer, { terms, exact = false }) => {
  const text = plain(answer);
  const edge = exact ? "[a-z0-9_-]" : "[a-z0-9]";
  return terms.some((term) => {
    const t = plain(term);
    if (!t) return false;
    for (let at = text.indexOf(t); at >= 0; at = text.indexOf(t, at + 1)) {
      const before = text[at - 1] ?? " ";
      const after = text.slice(at + t.length, at + t.length + 2).padEnd(2);
      const glued = exact ? /^[a-z0-9_]|^-[a-z0-9]/.test(after) : new RegExp(edge).test(after[0]);
      if (!new RegExp(edge).test(before) && !glued) return true;
    }
    return false;
  });
};

/** Keep the first finding for each name. @param {Finding[]} findings */
export const unique = (findings) => {
  const seen = new Set();
  return findings.filter(({ name }) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
