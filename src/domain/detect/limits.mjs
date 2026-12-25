// A number that decides how much the system takes: timeouts, retries, sizes of
// batches, pages and pools, concurrency, rate limits, memory and replicas.

import { CODE, fileTerms, isComment, isDoc, isTest, unique, withoutComment } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const NAME =
  "[\\w.-]*(?:time_?out(?:_?(?:ms|s|secs|seconds|millis))?|max_?retries|retries|retry_?(?:count|limit|attempts)|max_?attempts|batch_?size|page_?size|per_?page|chunk_?size|pool_?size|max_?pool(?:_?size)?|max_?(?:open_?|idle_?)?conn(?:ection)?s|concurrency|max_?concurren\\w+|max_?workers|worker_?count|rate_?limit(?!ed)\\w*|requests_?per_?\\w+|throttle_?limit|max_?in_?flight|min_?replicas|max_?replicas|replicas|memory(?:_?(?:size|limit))?|max_?old_?space_?size)";
/** As a key in quotes, or without any: "timeout": 5 is a setting, "timeout: 5" is a text. */
const SETTING = new RegExp(`(?:["'](${NAME})["']|(?<![\\w."'-])(${NAME}))\\s*(?::=|[:=])\\s*["']?\\d[\\d_.]*`, "gi");
const CALL =
  /\b(AbortSignal\.timeout|(?:with|set)?(?:Read|Write|Connect|Query|Request|Idle)?Timeout|(?:with)?MaxRetries|SetMaxOpenConns|SetMaxIdleConns|retry)\(\s*(?:\w+\.)*\d/g;

/** Timers of the interface have nothing to do with load. */
const INTERFACE = /debounce|toast|tooltip|animation|transition|hover|snackbar|notification|splash|focus/i;

/** @param {string} name */
const words = (name) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_.-]+/g, " ")
    .trim();

const PAGE = /per_?page|page_?size/i;
const COMPONENT = /^([jt]sx|vue|svelte|astro)$/;
/** Settings of test runners and linters. */
const TOOL = /^\.?(golangci|eslint|prettier|jest|vitest|playwright|cypress|mocha|pre-commit|codecov|stylelint)/;

/** Names and values a line sets. @param {string} text @returns {{ name: string, set: string }[]} */
const settings = (text) =>
  [...text.matchAll(SETTING), ...text.matchAll(CALL)].map((m) => ({
    name: m[1] ?? m[2],
    set: text
      .slice(m.index)
      .trim()
      .replace(/[\s,;]+$/, "")
      .replace(/\s+/g, " "),
  }));

/** @type {Detector} */
export const limits = (files) => {
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (isTest(file) || isDoc(file) || /(^|\/)\.github\//.test(file.path) || TOOL.test(file.base)) continue;
    if (!CODE.test(file.ext) && !/^(ya?ml|toml|tf|hcl|env|properties|json|conf|ini|cnf)$/.test(file.ext)) continue;
    const before = new Set(
      file.removed.flatMap((l) => settings(withoutComment(l.text, file.ext)).map(({ set }) => set)),
    );
    for (const l of file.added) {
      if (isComment(l.text, file.ext)) continue;
      for (const { name, set } of settings(withoutComment(l.text, file.ext))) {
        if (before.has(set) || (PAGE.test(name) && COMPONENT.test(file.ext))) continue; // a table on a screen
        if (INTERFACE.test(name) || (/^memory$/i.test(name) && !/^(ya?ml|tf|hcl)$/.test(file.ext))) continue;
        const last = name.slice(name.lastIndexOf(".") + 1);
        found.push({
          does: "sets",
          name: last,
          path: file.path,
          line: l.n,
          terms: [name, last, words(last), ...fileTerms(file.path)],
        });
      }
    }
  }
  return unique(found);
};
