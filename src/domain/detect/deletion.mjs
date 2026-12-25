// A source file that is gone, or a name that other code could use and no longer can.
// Not a move, not a rename, not tests, not generated files.

import { CODE, fileTerms, isComment, isDoc, isTest, unique } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */

const JS = /^([cm]?[jt]sx?|vue|svelte)$/;

/** What other code can use, by language. @type {[ext: RegExp, pattern: RegExp][]} */
const PUBLIC = [
  [
    JS,
    /^\s*export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|const|let|class|interface|type|enum)\s+(\w+)/,
  ],
  [/^go$/, /^(?:func\s+(?:\([^)]*\)\s*)?|type\s+|var\s+|const\s+)([A-Z]\w*)/],
  [/^rs$/, /^pub\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|const|type|mod)\s+(\w+)/],
  [
    /^(java|kt|cs)$/,
    /^\s{0,8}public\s+(?:(?:static|final|abstract|sealed|partial|async|override|virtual|readonly|open|data)\s+)*(?:class|interface|enum|record|struct|object)\s+(\w+)/,
  ],
];
const PY_ALL = /^\s*["'](\w+)["'],?\s*$/; // one name in __all__
const JS_LIST = /^\s*export\s*(?:type\s*)?\{([^}]*)\}/;

/** @param {ChangedFile} file @param {string} type @returns {{ name: string, line: number }[]} */
const publicNames = (file, type) => {
  /** @type {{ name: string, line: number }[]} */
  const names = [];
  const listsNames = file.ext === "py" && file.lines.some((l) => /\b__all__\b/.test(l.text));
  for (const l of file.lines) {
    if (l.type !== type || isComment(l.text, file.ext)) continue;
    for (const [ext, pattern] of PUBLIC) {
      const m = ext.test(file.ext) ? pattern.exec(l.text) : null;
      if (m) names.push({ name: m[1], line: l.n });
    }
    const list = JS.test(file.ext) ? JS_LIST.exec(l.text)?.[1] : undefined;
    for (const part of list?.split(",") ?? []) {
      const name = /(\w+)\s*$/.exec(part)?.[1];
      if (name && name !== "default") names.push({ name, line: l.n });
    }
    const listed = listsNames ? PY_ALL.exec(l.text)?.[1] : undefined;
    if (listed) names.push({ name: listed, line: l.n });
  }
  return names;
};

/** @type {Detector} */
export const deletion = (files) => {
  const code = files.filter((f) => CODE.test(f.ext) && !isTest(f) && !isDoc(f));
  const stillThere = new Set(files.filter((f) => f.status !== "removed").map((f) => f.base));
  const declared = new Set(code.flatMap((f) => [...publicNames(f, "+"), ...publicNames(f, " ")].map((n) => n.name)));
  /** @type {Finding[]} */
  const found = [];
  for (const file of code) {
    const lost = [...new Set(publicNames(file, "-").map((n) => n.name))].filter((name) => !declared.has(name));
    if (file.status === "removed") {
      // moved with changes: a file of that name, or what was in it, is somewhere else now
      const before = publicNames(file, "-").length;
      if (stillThere.has(file.base) || (before > 0 && !lost.length)) continue;
      found.push({ does: "deletes", name: file.base, path: file.path, terms: [...lost, ...fileTerms(file.path)] });
      continue;
    }
    // as many new names as lost ones reads as a rename
    const fresh = publicNames(file, "+").filter((n) => !publicNames(file, "-").some((o) => o.name === n.name)).length;
    for (const name of lost.slice(0, Math.max(0, lost.length - fresh))) {
      found.push({ does: "removes", name, path: file.path, terms: [name, ...fileTerms(file.path)] });
    }
  }
  return unique(found);
};
