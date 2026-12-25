// KU-06. The code reads an environment variable or a secret whose name the diff did
// not contain before. Only names are kept. Values are never looked at.

import { CODE, isComment, isDoc, isTest, unique, withoutComment } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const NAME = "([A-Za-z_][A-Za-z0-9_]*)";
const READS = [
  new RegExp(`\\bprocess\\.env(?:\\.${NAME}|\\[\\s*["'\`]${NAME}["'\`]\\s*\\])`, "g"),
  new RegExp(`\\bimport\\.meta\\.env\\.${NAME}`, "g"),
  new RegExp(`\\b(?:Deno|Bun)\\.env(?:\\.get\\(\\s*["'\`]${NAME}["'\`]|\\.(?!get\\b)${NAME})`, "g"),
  new RegExp(`\\bos\\.(?:environ(?:\\.get)?\\s*[[(]|getenv\\(|Getenv\\(|LookupEnv\\()\\s*["'\`]${NAME}["'\`]`, "g"),
  new RegExp(`\\benv(?:::var(?:_os)?\\(|!\\(|\\.fetch\\()\\s*"${NAME}"`, "g"),
  new RegExp(`\\bENV(?:\\[|\\.fetch\\()\\s*["']${NAME}["']`, "g"),
  new RegExp(`\\bSystem\\.getenv\\(\\s*"${NAME}"`, "g"),
  new RegExp(`\\bEnvironment\\.GetEnvironmentVariable\\(\\s*"${NAME}"`, "g"),
];
const DESTRUCTURED = /\{([^{}]{1,400})\}\s*=\s*(?:process|import\.meta)\.env\b/;
const WORKFLOW_READ = /\$\{\{[^}]*?\b(?:secrets|vars)\.([A-Za-z_][A-Za-z0-9_]*)/g;
const DOTENV_FILE = /(^|\/)\.env(\.[\w-]+)*$|(^|\/)[\w-]*\.env(\.(example|sample|template|dist))?$/;
const DOTENV_LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

/** Names in a file such as .env.example. @param {string} text */
export const namesInDotenv = (text) => text.split("\n").flatMap((l) => DOTENV_LINE.exec(l)?.[1] ?? []);

/** Set by the platform, the shell or the tool, so nobody has to set them. */
const ALWAYS_THERE =
  /^(NODE_ENV|CI|PATH|HOME|USER|SHELL|PWD|TMPDIR|TEMP|TMP|TZ|LANG|LC_\w+|TERM|HOSTNAME|PORT|DEBUG|NO_COLOR|FORCE_COLOR|MODE|DEV|PROD|SSR|BASE_URL|GITHUB_\w+|RUNNER_\w+|ACTIONS_\w+|VERCEL|VERCEL_\w+|NETLIFY|npm_\w+|INIT_CWD|VITEST|JEST_WORKER_ID)$/;

/** @param {ChangedFile} file @param {string} text @returns {string[]} */
const namesIn = (file, text) => {
  if (DOTENV_FILE.test(file.path)) return namesInDotenv(text);
  if (/(^|\/)(\.github\/workflows\/[^/]+|action)\.ya?ml$/.test(file.path))
    return [...text.matchAll(WORKFLOW_READ)].map((m) => m[1]);
  if (!CODE.test(file.ext) || file.path.endsWith(".d.ts")) return [];
  const names = READS.flatMap((r) => [...text.matchAll(r)].map((m) => m.slice(1).find(Boolean) ?? ""));
  const inside = DESTRUCTURED.exec(text)?.[1];
  if (inside)
    names.push(
      ...inside
        .split(",")
        .map((p) => p.trim().split(/[:=\s]/)[0])
        .filter((n) => /^[A-Za-z_]\w*$/.test(n)),
    );
  return names;
};

/** @type {Detector} */
export const env = (files, { knownVariables = [] } = {}) => {
  const relevant = files.filter((f) => !isTest(f) && !isDoc(f));
  const known = new Set(knownVariables);
  relevant.forEach((f) =>
    f.lines.filter((l) => l.type !== "+").forEach((l) => namesIn(f, l.text).forEach((n) => known.add(n))),
  );
  /** @type {Finding[]} */
  const found = [];
  for (const file of relevant) {
    for (const l of file.added) {
      if (isComment(l.text, file.ext)) continue;
      for (const name of namesIn(file, withoutComment(l.text, file.ext))) {
        if (ALWAYS_THERE.test(name) || known.has(name)) continue;
        found.push({
          does: DOTENV_FILE.test(file.path) ? "adds" : "reads",
          name,
          path: file.path,
          line: l.n,
          terms: [name],
        });
      }
    }
  }
  return unique(found);
};
