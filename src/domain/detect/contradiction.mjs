// "Nothing" is a fair answer to "What did you assume?" and "What did nobody ask for?",
// unless the diff itself says otherwise. Only plain cases count, because the gate
// cannot know what anyone was thinking or what was asked for.

import { CODE, isDoc, isTest } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const COMMENT = /(?:^|\s)(?:\/\/|#|\/?\*+|<!--|--)\s?(.*)$/;
const DOUBT =
  /\b(?:assum(?:e|es|ed|ing|ption|ptions)(?!\s+(?:the\s+)?roles?\b)|not sure (?:if|why|whether|what|how)|untested|not (?:yet )?tested|hopefully|should probably)\b/i;

/** "What did you assume?": a comment in the new code that admits a guess. @type {Detector} */
export const assumed = (files) => {
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (!CODE.test(file.ext) || isDoc(file) || isTest(file)) continue;
    const before = new Set(file.removed.map((l) => l.text.trim()));
    for (const l of file.added) {
      const said = COMMENT.exec(l.text)?.[1];
      const doubt = said && !before.has(l.text.trim()) && DOUBT.exec(said);
      if (doubt)
        found.push({ does: "has a comment that says", name: `"${doubt[0]}"`, path: file.path, line: l.n, terms: [] });
    }
  }
  return found;
};

const LEFTOVER =
  /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini|nohup\.out|npm-debug\.log[^/]*|yarn-error\.log)$|\.(orig|rej|bak|swp|swo|tmp)$|~$/i;
const SELF_REPORT =
  /^(docs\/)?(IMPLEMENTATION|CHANGES?|FIX(ES)?|REFACTOR(ING)?|MIGRATION|TASK|WORK|COMPLETION)[_-](SUMMARY|REPORT|NOTES)\.md$/i;

/** "What did nobody ask for?": files and statements that nobody ever asks for. @type {Detector} */
export const unasked = (files) => {
  /** @type {Finding[]} */
  const found = [];
  for (const file of files) {
    if (file.status === "added" && (LEFTOVER.test(file.path) || SELF_REPORT.test(file.path))) {
      found.push({ does: "adds", name: file.base, path: file.path, terms: [] });
    }
    if (!/^([cm]?[jt]sx?|vue|svelte|py)$/.test(file.ext) || isTest(file)) continue;
    for (const l of file.added) {
      const stop = /^\s*(debugger|breakpoint\(\)|(?:import\s+pdb;\s*)?pdb\.set_trace\(\))\s*;?\s*$/.exec(l.text);
      if (stop) found.push({ does: "leaves in", name: stop[1], path: file.path, line: l.n, terms: [] });
    }
  }
  return found;
};
