// A check that used to stop a bad change and now stops less: a step that goes away
// or gets a condition, a hook that is removed, a threshold that is lowered, a rule
// that is turned off. New steps and new versions are not findings.

import { fileTerms, isComment, isDoc, isTest, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

const CI =
  /(^|\/)(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|\.circleci\/config\.ya?ml|azure-pipelines[^/]*\.ya?ml|bitbucket-pipelines\.ya?ml|\.travis\.ya?ml|\.buildkite\/[^/]+\.ya?ml|Jenkinsfile)$/;
/** Workflows that look after issues and people stop no change. */
const HOUSEKEEPING =
  /(^|[-_/])(issues?|labels?|labeler|stale|triage|greet\w*|welcome|assign\w*|discussions?|lock)([-_.]|$)/i;
const HOOKS =
  /(^|\/)(\.husky\/[^/.][^/]*|\.githooks\/[^/]+|\.pre-commit-config\.yaml|lefthook\.ya?ml|\.lintstagedrc[^/]*|lint-staged\.config\.[cm]?js)$/;
const DOCKER = /(^|\/)(Dockerfile[^/]*|[^/]+\.Dockerfile)$/;
const TOOLS =
  /(^|\/)((jest|vitest|playwright|cypress|eslint|stylelint|sonar)[^/]*\.(config\.)?([cm]?[jt]s|json|ya?ml|properties)|\.eslintrc[^/]*|\.(c8|nyc)rc[^/]*|\.coveragerc|codecov\.ya?ml|\.codecov\.ya?ml|tsconfig[^/]*\.json|biome\.jsonc?|ruff\.toml|mypy\.ini|setup\.cfg|tox\.ini|pyproject\.toml|package\.json|phpstan\.neon|\.golangci\.ya?ml)$/;

/** The text without versions, so that a new version is no change. @param {string} text */
const withoutVersion = (text) =>
  text
    .trim()
    .replace(/\s+#.*$/, "")
    .replace(/@[\w./-]+$/, "@")
    .replace(/:?v?\d+(\.\d+)*(-[\w.]+)?/g, "")
    .replace(/["',]/g, "");

/** @param {ChangedFile} file @param {RegExp} pattern lines that do something */
const gone = (file, pattern) => {
  const kept = file.added.map((l) => withoutVersion(l.text));
  return file.removed.filter((l) => {
    if (!pattern.test(l.text) || isComment(l.text, file.ext || "sh") || /^\s*rev\s*:/.test(l.text)) return false;
    const text = withoutVersion(l.text);
    // the same command with one more option still runs
    return !kept.some((k) => k === text || (/\s/.test(text) && k.startsWith(`${text} `)));
  });
};

const STEP =
  /^\s*(-\s*)?(run|uses|script|pull_request|merge_group|stage|steps|before_script)\s*:|^\s*-\s+(npm|pnpm|yarn|npx|make|go|cargo|dotnet|mvn|\.\/gradlew|gradle|pytest|python|bundle|docker)\b|^\s*(npm|pnpm|yarn|npx|make|go|cargo|dotnet|mvn|\.\/gradlew|gradle|pytest|python|bundle)\s+\S/;
const NEEDS = /^(\s*)(?:-\s*)?needs\s*:/;
const LOOSER = /^\s*(-\s*)?(if|paths|paths-ignore|branches-ignore|allow_failure|continue-on-error)\s*:(?!\s*false\b)/;

/** One job in a list, without quotes, comment or the keys that GitLab allows. @param {string} text */
const jobName = (text) =>
  text
    .replace(/\s#.*$/, "")
    .replace(/^[\s{]*(job\s*:\s)?/, "")
    .replace(/["'}]/g, "")
    .trim();

/** The jobs behind a `needs` line, on the same line or in the list below it. @param {ChangedFile} file @param {Line} line */
const jobsAfter = (file, line) => {
  const [start = "", indent = ""] = NEEDS.exec(line.text) ?? [];
  const jobs = line.text.slice(start.length).split(/[[\],]/);
  for (let i = file.lines.indexOf(line) + 1; i < file.lines.length; i += 1) {
    const next = file.lines[i];
    if (next.type !== " " && next.type !== line.type) continue; // the other version of the file
    const item = /^\s*-\s+(.*)$/.exec(next.text);
    if (item) jobs.push(item[1] ?? "");
    else if (next.type === "@" || !next.text.startsWith(`${indent} `)) break;
  }
  return jobs.map(jobName).filter((job) => job && !/^\w+:\s/.test(job));
};

/**
 * Jobs that something waited for and no longer does. A list that only grew, or was written
 * in another way, has lost none. What is left of a line are the names that are gone.
 *
 * @param {ChangedFile} file
 */
const lostNeeds = (file) => {
  const lists = (/** @type {Line[]} */ lines) =>
    lines.filter((l) => NEEDS.test(l.text)).map((line) => ({ line, jobs: jobsAfter(file, line) }));
  const now = lists(file.added);
  const before = lists(gone(file, NEEDS)).sort((a, b) => b.jobs.length - a.jobs.length);
  return before.flatMap(({ line, jobs }) => {
    let lost = jobs;
    let match = -1;
    now.forEach((list, i) => {
      const missing = jobs.filter((job) => !list.jobs.includes(job));
      if (missing.length < lost.length) [lost, match] = [missing, i];
    });
    if (match >= 0) now.splice(match, 1); // one new list takes the place of one old list
    return lost.length ? [{ ...line, text: `needs: ${lost.join(" ")}` }] : [];
  });
};

/** @param {ChangedFile} file */
const inCi = (file) => {
  if (HOUSEKEEPING.test(file.base)) return [];
  const before = new Set(file.removed.map((l) => withoutVersion(l.text)));
  // a condition on a step that is new itself takes nothing away
  const onOldStep = file.added.filter((l) => {
    if (!LOOSER.test(l.text) || before.has(withoutVersion(l.text)) || isComment(l.text, "yml")) return false;
    const i = file.lines.indexOf(l);
    const near = [file.lines[i - 1], file.lines[i + 1]].filter(Boolean);
    return near.length > 0 && near.some((n) => n.type === " " && /\S/.test(n.text)) && !/^\s*-\s*$/.test(l.text);
  });
  return [...gone(file, STEP), ...lostNeeds(file), ...onOldStep];
};

const THRESHOLD =
  /["']?\b(lines|branches|functions|statements|fail_under|fail-under|min(?:imum)?_?coverage|threshold|target)["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)/;
const RULE_OFF = /["'][\w@/-]+["']\s*:\s*\[?\s*["']?(off|0)\b["']?|^\s*(ignore_errors|continue_on_error)\s*=\s*true/i;
const STRICT_OFF =
  /["']?(strict\w*|noImplicit\w+|noUnused\w+|noUnchecked\w+|checkJs|disallow_untyped_defs)["']?\s*[:=]\s*false\b/i;

/** Thresholds that go down, and rules that are turned off. @param {ChangedFile} file */
const loosened = (file) => {
  /** @type {Map<string, number>} */
  const before = new Map();
  for (const l of file.removed) {
    const m = THRESHOLD.exec(l.text);
    if (m) before.set(m[1], Number(m[2]));
  }
  const same = new Set(file.removed.map((l) => l.text.trim()));
  return file.added.filter((l) => {
    if (isComment(l.text, file.ext) || same.has(l.text.trim())) return false;
    const m = THRESHOLD.exec(l.text);
    if (m && Number(m[2]) < (before.get(m[1]) ?? -1)) return true;
    return (
      file.status !== "added" &&
      ((/eslint|stylelint|biome/.test(file.base) && RULE_OFF.test(l.text)) || STRICT_OFF.test(l.text))
    );
  });
};

const CHECK_SCRIPT =
  /^\s*"(pre|post)?(test|lint|typecheck|type-check|check|verify|ci|prepare|precommit|audit)(:[\w:-]+)?"\s*:/;

/** @param {ChangedFile} file @returns {Line[]} */
const weaker = (file) => {
  if (CI.test(file.path)) return inCi(file);
  if (HOOKS.test(file.path)) return gone(file, /\w/);
  if (DOCKER.test(file.path)) return gone(file, /^\s*(USER|HEALTHCHECK)\b|\b(test|lint|audit|verify|scan|check)\b/i);
  if (file.base === "package.json") {
    const names = new Set(file.added.map((l) => CHECK_SCRIPT.exec(l.text)?.[0].trim()));
    return gone(file, CHECK_SCRIPT).filter((l) => !names.has(CHECK_SCRIPT.exec(l.text)?.[0].trim())); // a changed script still runs
  }
  return TOOLS.test(file.path) ? loosened(file) : [];
};

/** @type {Detector} */
export const pipeline = (files, { found = {} } = {}) => {
  // a test that may fail now, or a permission, is asked about on its own card
  const elsewhere = new Set([...(found.test ?? []), ...(found.permission ?? [])].map((f) => `${f.path}:${f.line}`));
  return files.flatMap((file) => {
    if (isDoc(file) || (isTest(file) && !TOOLS.test(file.path))) return [];
    const lines = weaker(file).filter((l) => !elsewhere.has(`${file.path}:${l.n}`));
    if (!lines.length) return [];
    /** @type {Finding} */
    const finding = {
      does: "removes or loosens a check in",
      name: file.base,
      path: file.path,
      line: lines.find((l) => l.type === "+")?.n,
      terms: [...usable(lines.flatMap((l) => l.text.match(/[A-Za-z][\w:-]{3,}/g) ?? [])), ...fileTerms(file.path)],
    };
    return [finding];
  });
};
