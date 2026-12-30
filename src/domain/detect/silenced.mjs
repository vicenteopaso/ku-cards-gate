// KU-04. A test that no longer runs, no longer exists, or no longer checks anything.

import { CODE, fileTerms, isComment, isTest, unique, usable } from "./shared.mjs";

/** @typedef {import("../../../types/index.d.ts").ChangedFile} ChangedFile */
/** @typedef {import("../../../types/index.d.ts").Detector} Detector */
/** @typedef {import("../../../types/index.d.ts").Finding} Finding */
/** @typedef {import("../../../types/index.d.ts").Line} Line */

const JS = /^[cm]?[jt]sx?$/;
/** @type {{ ext: RegExp, pattern: RegExp, does?: string }[]} */
const SKIPS = [
  {
    ext: JS,
    pattern: /\b(?:it|test|describe|context|suite|specify)(?:\.\w+)*\.(?:skip|skipIf|fixme|fails|failing)\b(?!\s*=)/,
  },
  { ext: JS, pattern: /\b(?:xit|xtest|xdescribe|xcontext|xspecify)\s*(?:\.\w+)?\(/ },
  { ext: JS, pattern: /\b(?:it|test|describe|context|suite|fit|fdescribe)\.only\b/, does: "runs only" },
  {
    ext: /^py$/,
    pattern:
      /@(?:pytest\.mark\.(?:skip|skipif|xfail)|(?:unittest\.)?(?:skip|skipIf|skipUnless|expectedFailure))\b|\bpytest\.(?:skip|xfail)\(|\bself\.skipTest\(/,
  },
  { ext: /^(java|kts?|groovy|scala)$/, pattern: /^\s*@(?:Disabled|Ignore)\b/ },
  { ext: /^go$/, pattern: /\b[tbf]\.Skip(?:f|Now)?\(/ },
  {
    ext: /^(cs|fs|vb)$/,
    pattern:
      /\[(?:\w+,\s*)?Ignore\b|\[(?:Fact|Theory|Test|TestCase)\b[^\]]*\b(?:Skip|Ignore|Explicit)\b|\bAssert\.(?:Ignore|Inconclusive)\(/,
  },
  { ext: /^rs$/, pattern: /#\[ignore\b/ },
];

const JS_TITLE =
  /\b(?:x|f)?(?:it|test|specify|describe|context|suite)(?:\.\w+)*\s*(?:\([^)]*\))?\s*\(\s*(["'`])((?:\\.|(?!\1).){1,200})\1/;
/** @type {[ext: RegExp, pattern: RegExp, group: number][]} */
const DECLARED = [
  [JS, /\b(?:x|f)?(?:it|test|specify)(?:\.\w+)*\s*(?:\([^)]*\)\s*)?\(\s*(["'`])((?:\\.|(?!\1).){1,200})\1/, 2],
  [/^py$/, /^\s*(?:async\s+)?def\s+(test\w*)\s*\(/, 1],
  [/^rb$/, /^\s*x?(?:it|specify|scenario|test)\s*\(?\s*(["'])((?:\\.|(?!\1).){1,200})\1/, 2],
  [/^go$/, /^func\s+((?:Test|Fuzz|Benchmark)\w*)\s*\(/, 1],
];
const KNOWN_LANGUAGE = /^([cm]?[jt]sx?|py|rb|go|java|kts?|cs|fs|rs|groovy|scala)$/;
const ANNOTATED = /^(java|kts?|cs|fs|rs|groovy|scala)$/;
const ANNOTATION =
  /^\s*(?:@(?:Test|ParameterizedTest|RepeatedTest)\b|\[(?:Fact|Theory|Test|TestCase|TestMethod)\b|#\[(?:\w+::)?test\b)/;
const METHOD = /\b(?:void|Task|fun|fn|def)\s+(`[^`]+`|\w+)\s*[(<]/;

const ASSERTION =
  /\b(?:expect|assert|verify|check|should)\w*\s*[.(!]|^\s*assert\s|\bAssert\.\w+\s*\(|\bself\.assert\w+\(|\bt\.(?:Error|Errorf|Fatal|Fatalf)\(|\brequire\.\w+\(|\.should\b|\bShould\w*\(/;
/** One test for many cases may replace several tests. */
const TABLE = /\.each\b|\bparametrize\b|@ParameterizedTest|\[(?:Theory|InlineData|TestCase)\b|\bt\.Run\(/;

const RUNS_TESTS = /\b(?:tests?|pytest|jest|vitest|mocha|cypress|playwright|rspec|phpunit|ctest|tox)\b/i;
const FORGIVEN = /\|\|\s*(?:true|:|exit 0|echo\b)|--passWithNoTests/;

/** A test step in CI, or a test script, whose failure no longer counts. @param {ChangedFile} file */
const forgiven = (file) => {
  const inWorkflow = /(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/.test(file.path);
  if (!inWorkflow && file.base !== "package.json" && file.base !== "Makefile") return [];
  const gone = new Set(file.removed.map((l) => l.text.trim()));
  return file.lines.flatMap((l, i) => {
    if (l.type !== "+" || isComment(l.text, file.ext) || gone.has(l.text.trim())) return [];
    const excuse = FORGIVEN.exec(l.text)?.[0].trim();
    if (excuse && RUNS_TESTS.test(l.text)) return [{ name: excuse, line: l.n }];
    if (!inWorkflow || !/^\s*(?:-\s*)?continue-on-error\s*:\s*true\b/.test(l.text)) return [];
    const near = file.lines.slice(Math.max(0, i - 5), i + 6).filter((x) => x.type !== "-" && x.type !== "@");
    return near.some((x) => /^\s*(?:-\s*)?(?:run|name)\s*:/.test(x.text) && RUNS_TESTS.test(x.text))
      ? [{ name: "continue-on-error", line: l.n }]
      : [];
  });
};

/** A call of a test whose title is not on this line. */
const OPENS_TEST = /\b(?:x|f)?(?:it|test|specify)(?:\.\w+)*\s*[(`]/;
const WRAPPED_LINES = 8;

/**
 * The line, joined with those that follow it on the same side of the diff, since a
 * formatter puts a long title on a line of its own.
 *
 * @param {ChangedFile} file @param {number} index @param {string} types
 */
const unwrapped = (file, index, types) => {
  const side = types.includes("+") ? "+ " : "- ";
  const next = [];
  for (const l of file.lines.slice(index + 1, index + WRAPPED_LINES)) {
    if (l.type === "@" || OPENS_TEST.test(l.text)) break;
    if (side.includes(l.type)) next.push(l.text.trim());
  }
  return [file.lines[index].text, ...next].join(" ");
};

/** Names of the tests declared on lines of the given types. @param {ChangedFile} file @param {string} types */
const declared = (file, types) => {
  /** @type {{ name: string, line: number }[]} */
  const names = [];
  let annotated = 0;
  for (const [index, l] of file.lines.entries()) {
    if (!types.includes(l.type) || isComment(l.text, file.ext)) continue;
    for (const [ext, pattern, group] of DECLARED) {
      if (!ext.test(file.ext)) continue;
      let m = pattern.exec(l.text);
      if (!m && ext === JS && OPENS_TEST.test(l.text)) {
        const joined = pattern.exec(unwrapped(file, index, types));
        // the call has to start here, not on one of the lines that follow
        if (joined && joined.index < l.text.length) m = joined;
      }
      if (m) names.push({ name: m[group], line: l.n });
    }
    if (ANNOTATED.test(file.ext)) {
      if (ANNOTATION.test(l.text)) annotated = 5;
      const m = annotated > 0 ? METHOD.exec(l.text) : null;
      if (m) {
        names.push({ name: m[1].replaceAll("`", ""), line: l.n });
        annotated = 0;
      } else annotated -= 1;
    }
  }
  return names;
};

/** The test a skip belongs to: named on the same line, just below it, or above it. @param {ChangedFile} file @param {number} index */
const testAt = (file, index) => {
  const here = file.lines[index];
  if (JS.test(file.ext)) {
    const text = file.lines
      .slice(index, index + 3)
      .filter((l) => l.type !== "-")
      .map((l) => l.text.trim())
      .join(" ");
    const title = JS_TITLE.exec(here.text)?.[2] ?? JS_TITLE.exec(text)?.[2];
    if (title) return title;
  }
  const near = { ...file, lines: file.lines.slice(index, index + 6).filter((l) => l.type !== "-") };
  const inside = /\.(?:Skip(?:f|Now)?|skip|xfail|skipTest)\(|Assert\./.test(here.text) && !/^\s*@/.test(here.text);
  const above = { ...file, lines: file.lines.slice(0, index + 1).filter((l) => l.type !== "-") };
  return (inside ? declared(above, " +").at(-1) : declared(near, " +")[0])?.name;
};

/** @param {ChangedFile} file @returns {(l: Line) => boolean} */
const isCheck = (file) => (l) => ASSERTION.test(l.text) && !isComment(l.text, file.ext);

/** @param {string} name */
const words = (name) =>
  new Set(
    name
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean),
  );

/** The largest share of words that a name has in common with one of the others. @param {string} name @param {{ name: string }[]} others */
const likeness = (name, others) => {
  const own = words(name);
  return Math.max(
    0,
    ...others.map((other) => {
      const theirs = words(other.name);
      const shared = [...own].filter((w) => theirs.has(w)).length;
      return shared / (own.size + theirs.size - shared || 1);
    }),
  );
};

/** A place in the file where checks were removed and none can be seen any more. @param {ChangedFile} file @param {Set<string>} keptChecks */
const lostItsChecks = (file, keptChecks) => {
  /** @type {Line[][]} */
  const hunks = [];
  for (const l of file.lines) {
    if (l.type === "@" || !hunks.length) hunks.push([]);
    if (l.type !== "@") hunks[hunks.length - 1].push(l);
  }
  return hunks.some((lines) => {
    const checks = lines.filter(isCheck(file));
    return checks.some((l) => l.type === "-" && !keptChecks.has(l.text.trim())) && checks.every((l) => l.type === "-");
  });
};

/** @type {Detector} */
export const silenced = (files) => {
  const tests = files.filter((f) => isTest(f) && CODE.test(f.ext));
  const keptChecks = new Set(tests.flatMap((f) => f.added.filter(isCheck(f)).map((l) => l.text.trim())));
  const kept = new Set(tests.flatMap((f) => declared(f, "+").map((t) => t.name)));
  const movedFiles = new Set(tests.filter((f) => f.status !== "removed").map((f) => f.base));
  /** @type {Finding[]} */
  const found = [];
  /** @param {ChangedFile} file @param {string} does @param {string} [name] @param {number} [line] */
  const add = (file, does, name, line) =>
    found.push({
      does,
      name: name ?? file.base,
      path: file.path,
      line,
      terms: [
        ...(name ? [name] : []),
        ...fileTerms(file.path),
        ...usable([name?.replace(/^test_?/i, "").replaceAll("_", " ")]),
      ],
    });

  for (const file of tests) {
    const gone = file.removed.map((l) => l.text.trim());
    file.lines.forEach((l, i) => {
      if (l.type !== "+" || isComment(l.text, file.ext)) return;
      const hit = SKIPS.find(({ ext, pattern }) => ext.test(file.ext) && pattern.test(l.text));
      if (!hit) return;
      const same = gone.indexOf(l.text.trim()); // only moved or indented
      if (same >= 0) {
        gone.splice(same, 1);
        return;
      }
      if (file.ext === "go" && /testing\.Short\(\)/.test(`${file.lines[i - 1]?.text}${l.text}`)) return;
      add(file, hit.does ?? "skips", testAt(file, i), l.n);
    });

    const removed = declared(file, "-").filter((t) => !kept.has(t.name));
    const fresh = declared(file, "+").filter((t) => !declared(file, "-").some((r) => r.name === t.name));
    if (file.status === "removed") {
      const helper = !removed.length && KNOWN_LANGUAGE.test(file.ext); // nothing in it was a test
      if (!helper && !movedFiles.has(file.base))
        add(file, "deletes", removed.length === 1 ? removed[0].name : undefined);
      continue;
    }
    // as many new tests as lost ones reads as a rename, not as a removal
    if (removed.length > fresh.length && !(fresh.length && file.added.some((l) => TABLE.test(l.text)))) {
      // those that look least like a new test: the others were most likely renamed
      const lost = [...removed].sort((a, b) => likeness(a.name, fresh) - likeness(b.name, fresh));
      for (const t of lost.slice(0, removed.length - fresh.length)) add(file, "removes", t.name);
      continue;
    }
    if (!removed.length && lostItsChecks(file, keptChecks) && !found.some((f) => f.path === file.path)) {
      add(file, "removes checks from");
    }
  }
  for (const file of files) {
    for (const f of forgiven(file)) {
      found.push({
        does: "ignores failing tests with",
        ...f,
        path: file.path,
        terms: [
          f.name,
          file.path,
          file.base,
          ...(f.name.startsWith("||") ? ["true", "failure", "failures", "fails"] : []),
        ],
      });
    }
  }
  return unique(found);
};
