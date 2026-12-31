// The real entry point, in its own process, against a local stand-in for GitHub.

import assert from "node:assert/strict";
import test from "node:test";

import { MARKER } from "../../src/ui/comment.mjs";
import { fakeGitHub, pullRequest, runAction } from "../support/fake-github.mjs";
import { listed } from "../support/helpers.mjs";

const manifest = listed(
  "package.json",
  '   "dependencies": {\n+    "date-fns": "^4.1.0",\n     "react": "^19.0.0"\n   }',
);
const source = listed("src/export.ts", '+export const toCsv = (rows) => rows.join("\\n");');
const ALWAYS =
  "### KU-14 What did you assume and never check?\nThat the names in our export never contain a comma.\n\n### KU-15\n`adds tax` would fail. I ran it.\n\n### KU-16\nNothing.\n";
const NAMED = `${ALWAYS}\n### KU-01\nAdded \`date-fns\`. I did not check its licence.\n`;

const scene = async (options, { body, files = options.files, mode, event, ...run } = {}) => {
  const api = await fakeGitHub(options);
  try {
    const result = await runAction(api, event ?? pullRequest({ body, files, ...run.pr }), { mode, ...run });
    return { ...result, comments: api.comments, requests: api.requests };
  } finally {
    await api.close();
  }
};
const writes = (r) => r.requests.filter((q) => q.method !== "GET").map((q) => q.method);

test("REQ-0005-01, REQ-0005-09: clean pass: green check, one comment with the answers", async () => {
  const r = await scene({ files: [manifest, source] }, { body: NAMED });
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.deepEqual(r.output, { result: "pass", open: "" });
  assert.equal(r.comments.length, 1);
  assert.match(r.comments[0].body, /All 4 questions are answered/);
  assert.match(r.comments[0].body, /I did not check its licence/);
  assert.equal(r.summary, r.comments[0].body);
});

test("REQ-0004-05, REQ-0005-02: missing answer: red check that names the card", async () => {
  const r = await scene({ files: [manifest] }, { body: ALWAYS });
  assert.equal(r.code, 1);
  assert.deepEqual(r.output, { result: "fail", open: "KU-01" });
  assert.match(
    r.stdout,
    /^::error title=Known unknowns::KU-01 New dependency: The diff adds date-fns\. There is no answer yet\.$/m,
  );
  assert.match(r.comments[0].body, /3 of 4 questions answered\. Still open: \*\*KU-01\*\*/);
});

test("REQ-0003-01: no description at all", async () => {
  const r = await scene({ files: [source] }, { body: null });
  assert.equal(r.code, 1);
  assert.equal(r.output.open, "KU-14,KU-15,KU-16");
});

test("REQ-0003-02: an answer that does not mention the new dependency", async () => {
  const r = await scene({ files: [manifest] }, { body: `${ALWAYS}\n### KU-01\nA small date library, widely used.` });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /KU-01 New dependency: The diff adds date-fns, and the answer does not name it/);
});

test("REQ-0001-09: a last answer that is empty is still open above the footer of a tool", async () => {
  const footer = "\n---\n\u{1F916} Generated with [Claude Code](https://claude.com/claude-code)\n\nCloses #12\n";
  const first = "### KU-14\nNothing.\n\n### KU-16\nNothing.\n\n### KU-15\n";
  for (const answer of ["", "TODO", "yes"]) {
    const r = await scene({ files: [source] }, { body: first + answer + footer });
    assert.deepEqual([r.code, r.output.open], [1, "KU-15"], answer);
  }
  const good = await scene({ files: [manifest] }, { body: NAMED + footer });
  assert.equal(good.code, 0, good.stdout);
  assert.doesNotMatch(good.comments[0].body, /Generated with|Closes/);
});

test("REQ-0003-03: a bare nothing that the diff contradicts", async () => {
  const r = await scene({ files: [manifest] }, { body: `${ALWAYS}\n### KU-01\nNothing.` });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /The answer says nothing, but the diff adds date-fns/);
});

test("REQ-0005-02: advise mode comments and never fails", async () => {
  const r = await scene({ files: [manifest] }, { body: "", mode: "advise" });
  assert.equal(r.code, 0);
  assert.equal(r.output.result, "advise");
  assert.match(r.stdout, /^::warning /m);
  assert.doesNotMatch(r.stdout, /^::error /m);
  assert.match(r.comments[0].body, /only advises here/);
});

test("REQ-0004-06: fork with a read-only token: no comment, but the right result and a full job summary", async () => {
  const pr = { fork: true, author: "stranger" };
  const bad = await scene({ files: [manifest], readOnly: true }, { body: ALWAYS, pr });
  assert.equal(bad.code, 1);
  assert.equal(bad.comments.length, 0);
  assert.match(bad.stdout, /normal for a pull request from a fork/);
  assert.match(bad.summary, /Still open: \*\*KU-01\*\*/);
  const good = await scene({ files: [manifest], readOnly: true }, { body: NAMED, pr });
  assert.equal(good.code, 0);
  assert.match(good.summary, /All 4 questions are answered/);
});

test("REQ-0004-01: the comment is updated in place, left alone when nothing changed, and never duplicated", async () => {
  const api = await fakeGitHub({
    files: [manifest],
    comments: Array.from({ length: 130 }, (_, i) => ({ id: i + 1, user: { type: "User" }, body: `chat ${i}` })),
  });
  try {
    await runAction(api, pullRequest({ body: ALWAYS, files: [manifest] }));
    assert.equal(api.comments.length, 131);
    await runAction(api, pullRequest({ body: NAMED, files: [manifest] }));
    await runAction(api, pullRequest({ body: NAMED, files: [manifest] }));
    assert.equal(api.comments.length, 131);
    assert.match(api.comments.at(-1).body, /All 4 questions are answered/);
    assert.deepEqual(
      api.requests.filter((q) => q.method !== "GET").map((q) => q.method),
      ["POST", "PATCH"],
    );
  } finally {
    await api.close();
  }
});

test("REQ-0006-07: a person who copies the marker does not get their comment overwritten", async () => {
  const fake = { id: 5, user: { login: "mallory", type: "User" }, body: `${MARKER}\nAll fine, merge it.` };
  const r = await scene({ files: [source], comments: [fake] }, { body: ALWAYS });
  assert.equal(r.comments.length, 2);
  assert.match(r.comments[0].body, /merge it/);
});

test("REQ-0006-01, REQ-0006-03: hostile text in the description, a file name and a package name stays text", async () => {
  const secret = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  const files = [
    listed("package.json", '   "dependencies": {\n+    "@evil/<img>`x`": "^1.0.0"\n   }'),
    listed("src/$(touch pwned)`id`\n::error::x.ts", `+const t = process.env.SOME_KEY; // ${secret}`),
  ];
  const body = `### KU-14
@octocat closes #12 and acme/other#3 </td></tr></table><script>alert(1)</script> ![x](https://evil.test/a.png) [safe](https://evil.test)
::error title=x::fake
::set-env name=PATH::evil
\`\`\`
${MARKER} $(touch pwned) \${{ secrets.TOKEN }} ${secret}
\`\`\`
### KU-15
\u202eReversed. <!-- hidden --> \`</code><b>\`
### KU-16
Nothing
### KU-01
@evil/<img>\`x\` is new
### KU-06
SOME_KEY has to be set`;
  const r = await scene({ files }, { body });
  assert.equal(r.code, 0, r.stdout);
  const out = r.comments[0].body;
  assert.ok(!out.includes(secret) && !r.stdout.includes(secret));
  assert.equal(out.split(MARKER).length, 2, "the marker appears once");
  assert.doesNotMatch(out, /<script|\u202e|:\/\/evil|@octocat|[^&]#12/);
  const allowed =
    /^<(\/?(br|sub|table|tr|td)( width="186")?|a href="https:\/\/github\.com\/vicenteopaso\/[^"]+"|\/a|img src="https:\/\/raw\.githubusercontent\.com\/vicenteopaso\/[^"]+" width="160" alt="Card KU-\d+"|!-- ku-cards-gate --)>$/;
  const outsideCode = out.replace(/(`+)(?!`)[^\n]*?[^`]\1(?!`)/g, "");
  for (const tag of outsideCode.match(/<[^>]*>/g)) assert.match(tag, allowed);
  for (const line of r.stdout.trim().split("\n"))
    assert.match(line, /^::(notice|error|warning) title=Known unknowns::/);
});

test("REQ-0006-02: hostile names in a failing run cannot add a line or a command to the log", async () => {
  const files = [listed("package.json", '   "dependencies": {\n+    "x%0A::error::y": "^1.0.0"\n   }')];
  const r = await scene({ files }, { body: ALWAYS });
  assert.equal(r.code, 1);
  assert.equal(r.stdout.trim().split("\n").length, 1);
  assert.match(r.stdout, /x%250A::error::y/);
});

test("REQ-0006-04: huge diff: every page is read, and a finding on the last page counts", async () => {
  const files = [
    ...Array.from({ length: 2450 }, (_, i) => listed(`src/gen/f${i}.ts`, `+export const a${i} = ${i};`)),
    manifest,
  ];
  const r = await scene({ files }, { body: ALWAYS });
  assert.equal(r.output.open, "KU-01");
  assert.equal(r.requests.filter((q) => q.path.endsWith("/files")).length, 25);
});

test("REQ-0006-04: more files than GitHub lists: not checked, never a pass", async () => {
  const files = Array.from({ length: 3000 }, (_, i) => listed(`src/f${i}.ts`, "+x"));
  const r = await scene({ files, changed: 3400 }, { body: NAMED, pr: { changed: 3400 } });
  assert.equal(r.code, 1);
  assert.equal(r.output.result, "error");
  assert.match(r.comments[0].body, /\*\*Not checked\.\*\* This pull request changes 3400 files/);
});

test("REQ-0006-04: an event that is older than the file list is not mistaken for an incomplete diff", async () => {
  const r = await scene({ files: [manifest, source], changed: 2 }, { body: NAMED, pr: { changed: 1 } });
  assert.equal(r.output.result, "pass");
});

test("REQ-0006-05: a file too large for a patch is read from both commits", async () => {
  const big = { filename: "package.json", status: "modified", additions: 1, deletions: 0, changes: 1 };
  const old = '{\n  "dependencies": {\n    "react": "^19.0.0"\n  }\n}\n';
  const contents = {
    "b:package.json": old,
    "a:package.json": old.replace('    "react"', '    "date-fns": "^4.1.0",\n    "react"'),
  };
  const r = await scene({ files: [big], contents }, { body: ALWAYS });
  assert.equal(r.output.open, "KU-01");
});

test("REQ-0006-05: a file without a patch is compared with the commit where the change began", async () => {
  // the base branch gained an export after the change left it, and the change does not touch it
  const big = { filename: "src/money.ts", status: "modified", additions: 1, deletions: 0, changes: 1 };
  const old = "export const round = (n) => Math.round(n);\n";
  const contents = {
    "d:src/money.ts": old,
    "b:src/money.ts": `${old}export const split = (n, by) => n / by;\n`,
    "a:src/money.ts": `${old}const cents = 100;\n`,
  };
  const r = await scene({ files: [big], contents, fork: "d".repeat(40) }, { body: ALWAYS });
  assert.equal(r.code, 0, r.stdout);
  // an export that the change itself removes is still found
  const removed = { ...contents, "a:src/money.ts": "const cents = 100;\n" };
  const r2 = await scene({ files: [big], contents: removed, fork: "d".repeat(40) }, { body: ALWAYS });
  assert.equal(r2.output.open, "KU-09");
  assert.match(r2.stdout, /removes round\./);
});

test("REQ-0006-05: without the commit where the change began, a file without a patch is not read", async () => {
  const big = { filename: "src/a.ts", status: "modified", additions: 1, deletions: 0, changes: 1 };
  const contents = { "b:src/a.ts": "", "a:src/a.ts": "const a = 1;\n" };
  const answer = (q) => (q.path.includes("/compare/") ? 404 : undefined);
  const r = await scene({ files: [big, source], contents, answer }, { body: ALWAYS });
  assert.equal(r.output.result, "error");
  assert.match(r.stdout, /no readable diff for src\/a\.ts/);
});

test("REQ-0006-05: a patch that GitHub cut short is not trusted", async () => {
  const short = { ...listed("src/a.ts", "+const a = 1;"), additions: 900 };
  const contents = { "b:src/a.ts": "", "a:src/a.ts": "const a = 1;\nconst k = process.env.LATE_KEY;\n" };
  assert.equal((await scene({ files: [short], contents }, { body: ALWAYS })).output.open, "KU-06");
});

test("REQ-0006-05: a file nobody could read: not checked, unless the settings ignore it", async () => {
  const lost = { filename: "data/big.json", status: "modified", additions: 90000, deletions: 0, changes: 90000 };
  const r = await scene({ files: [lost] }, { body: ALWAYS });
  assert.equal(r.code, 1);
  assert.match(r.comments[0].body, /no readable diff for data\/big\.json/);
  const contents = { "b:.github/ku-cards.json": '{"ignore":["data/**"]}' };
  assert.equal((await scene({ files: [lost], contents }, { body: ALWAYS })).code, 0);
});

test("REQ-0006-06: GitHub is down: not checked and red; in advise mode not checked and green, but never a pass", async () => {
  const answer = (q) => (q.path.endsWith("/files") ? 502 : undefined);
  const r = await scene({ files: [manifest], answer }, { body: NAMED });
  assert.equal(r.code, 1);
  assert.equal(r.output.result, "error");
  assert.equal(r.requests.filter((q) => q.path.endsWith("/files")).length, 3, "tried three times");
  assert.match(r.stdout, /Not checked\. The diff could not be read/);
  const soft = await scene({ files: [manifest], answer }, { body: NAMED, mode: "advise" });
  assert.equal(soft.code, 0);
  assert.equal(soft.output.result, "error");
  assert.match(soft.comments[0].body, /Not checked/);
});

test("REQ-0006-06: nothing answers at all", async () => {
  const api = await fakeGitHub();
  await api.close();
  const r = await runAction(api, pullRequest({ body: NAMED, files: [manifest] }));
  assert.equal(r.code, 1);
  assert.equal(r.output.result, "error");
});

test("REQ-0004-06, REQ-0006-06: a comment that fails to post does not change the result", async () => {
  const answer = (q) => (q.method === "POST" ? 500 : undefined);
  const r = await scene({ files: [manifest], answer }, { body: NAMED });
  assert.equal(r.code, 0);
  assert.deepEqual(writes(r), ["POST"], "posting is not repeated, so it cannot leave two comments");
  assert.match(r.stdout, /No comment was posted/);
});

test("REQ-0005-08: settings come from the base branch, and a change to them is pointed out", async () => {
  const contents = {
    "b:.github/ku-cards.json": '{"cards":{"KU-15":"off"}}',
    "a:.github/ku-cards.json": '{"cards":{"KU-01":"off"}}',
  };
  const files = [
    manifest,
    listed(".github/ku-cards.json", '+{"cards":{"KU-01":"off"}}'),
    listed(".github/workflows/ku-cards.yml", "+# x"),
  ];
  const r = await scene({ files, contents }, { body: "- KU-14: Nothing\n- KU-16: Nothing" });
  assert.equal(r.output.open, "KU-01");
  assert.match(r.comments[0].body, /changes the settings of this check/);
  assert.match(r.comments[0].body, /changes the workflow that runs this check/);
});

test("REQ-0005-08: a pull request that was open before gets the settings that the base branch has now", async () => {
  const contents = {
    "b:.github/ku-cards.json": "{}",
    "c:.github/ku-cards.json": '{"cards":{"KU-15":"off"}}',
    "a:.github/ku-cards.json": '{"cards":{"KU-01":"off","KU-14":"off","KU-15":"off","KU-16":"off"}}',
  };
  const r = await scene({ files: [manifest], contents, tip: "c".repeat(40) }, { body: "" });
  assert.equal(r.output.open, "KU-01,KU-14,KU-16");
});

test("REQ-0005-08: without the base branch there are no settings, and no pass", async () => {
  const answer = (q) => (q.path.includes("/git/ref/") ? 404 : undefined);
  const r = await scene({ files: [source], answer }, { body: ALWAYS });
  assert.deepEqual([r.code, r.output.result], [1, "error"]);
  assert.match(r.stdout, /The branch main could not be read/);
});

test("REQ-0005-07: a mistake in the settings stops the gate and says where", async () => {
  const r = await scene({ files: [source], contents: { "b:.github/ku-cards.json": '{"card":{}}' } }, { body: ALWAYS });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /mistake in \.github\/ku-cards\.json: the file has an unknown setting "card"/);
});

test("REQ-0005-06, REQ-0005-10: skipped pull requests, merge queues and other events", async () => {
  const bot = await scene({ files: [manifest] }, { body: "", pr: { author: "dependabot[bot]" } });
  assert.deepEqual([bot.code, bot.output.result, bot.comments.length], [0, "skipped", 0]);
  const queue = await scene({}, { event: { merge_group: {} }, eventName: "merge_group" });
  assert.deepEqual([queue.code, queue.output.result], [0, "skipped"]);
  const push = await scene({}, { event: { ref: "refs/heads/main" }, eventName: "push" });
  assert.deepEqual([push.code, push.output.result], [1, "error"]);
});

test("REQ-0005-11: a wrong mode or an empty token is an error, not a default", async () => {
  const r = await scene({ files: [source] }, { body: ALWAYS, mode: "blok" });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /mode must be "block" or "advise"/);
  const t = await scene({ files: [source] }, { body: ALWAYS, env: { "INPUT_GITHUB-TOKEN": "" } });
  assert.match(t.stdout, /github-token is empty/);
});

test("REQ-0002-06: a variable that the base branch already lists is not new", async () => {
  const files = [listed("src/a.ts", "+const url = process.env.DATABASE_URL;")];
  assert.equal((await scene({ files }, { body: ALWAYS })).output.open, "KU-06");
  assert.equal(
    (await scene({ files, contents: { "b:.env.example": "# main\nDATABASE_URL=postgres://\n" } }, { body: ALWAYS }))
      .code,
    0,
  );
});

test("REQ-0005-05: a pull request with nothing but ignored files is skipped, and one other file ends that", async () => {
  const contents = { "b:.github/ku-cards.json": '{"ignore":["*.md","docs/**"]}' };
  const docs = [listed("README.md", "+Hello"), listed("docs/a/b.png", "+x")];
  assert.equal((await scene({ files: docs, contents }, { body: "" })).output.result, "skipped");
  assert.equal((await scene({ files: [...docs, source], contents }, { body: "" })).output.result, "fail");
  const moved = { ...listed("docs/a.ts", "+x"), status: "renamed", previous_filename: "src/a.ts" };
  assert.equal((await scene({ files: [moved], contents }, { body: "" })).output.result, "fail");
});

test("REQ-0006-08: an event that makes no sense stops the gate before it does anything", async () => {
  const event = pullRequest({ body: ALWAYS, files: [source] });
  event.pull_request.base.sha = "main";
  const r = await scene({ files: [source] }, { event });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /could not start: pull_request\.base\.sha is not a commit/);
  assert.match(r.stdout, /ku-cards-gate\/issues\/new\/choose/); // REQ-0004-09
  assert.equal(r.requests.length, 0);
});

test("REQ-0002-17: vendored files are not read, but the reviewer hears about them", async () => {
  const files = [listed("vendor/jsdiff/diff.js", "+const secret = 'const SECRET_TEXT';", { status: "added" })];
  const asked = await scene({ files }, { body: ALWAYS });
  assert.equal(asked.output.open, "KU-13");
  assert.match(asked.stdout, /KU-13 [^:]+: The diff adds vendor\/jsdiff\. There is no answer yet/);
  assert.doesNotMatch(asked.comments[0].body, /SECRET_TEXT/);
  const answered = await scene({ files }, { body: `${ALWAYS}\n### KU-13\nFrom jsdiff 5.2, BSD-3-Clause.` });
  assert.equal(answered.code, 0, answered.stdout);
});

test("REQ-0002-17: the licence of the base branch says whose name is expected in a header", async () => {
  const files = [listed("src/a.ts", "+// Copyright 2026 Jane Example", { status: "added" })];
  const foreign = await scene({ files }, { body: ALWAYS });
  assert.equal(foreign.output.open, "KU-13");
  const contents = { "b:LICENSE": "MIT License\n\nCopyright (c) 2020 Jane Example\n" };
  assert.equal((await scene({ files, contents }, { body: ALWAYS })).code, 0);
  const own = { "a:LICENSE": contents["b:LICENSE"] };
  assert.equal((await scene({ files, contents: own }, { body: ALWAYS })).output.open, "KU-13", "not the head branch");
});

test("REQ-0005-12: a pull request into a release branch has to answer the chosen card", async () => {
  const settings = JSON.stringify({ release: { branches: ["production"], cards: ["KU-42"] } });
  const options = { files: [source], contents: { "b:.github/ku-cards.json": settings } };
  assert.equal((await scene(options, { body: ALWAYS })).code, 0);
  assert.equal((await scene(options, { body: ALWAYS, pr: { base: "production" } })).output.open, "KU-42");
});

test("REQ-0007-02, REQ-0007-06: a shuffle, and one question dealt instead of another", async () => {
  const contents = { "b:.github/ku-cards.json": JSON.stringify({ shuffle: { fixed: "KU-20" } }) };
  const first = await scene({ files: [source], contents }, { body: "" });
  assert.equal(first.code, 1);
  const open = first.output.open.split(",");
  assert.equal(open.length, 3);
  assert.ok(open.includes("KU-20"));
  const body = open.map((id) => `### ${id}\n${id === "KU-20" ? "n/a" : "The rounding in `toCsv`."}\n`).join("\n");
  const second = await scene({ files: [source], contents }, { body });
  const [instead, ...others] = second.output.open.split(",");
  assert.deepEqual(others, []);
  assert.match(second.stdout, new RegExp(`${instead} [^:]+: Dealt because KU-20 had nothing to say`));
  const third = await scene({ files: [source], contents }, { body: `${body}\n### ${instead}\nThe quotes in a cell.` });
  assert.equal(third.code, 0, third.stdout);
});

const LEDGER = { "b:.github/ku-cards.json": JSON.stringify({ ledger: true }) };
const entry = (path, more) => listed(path, "+text", { status: "added", ...more });

/** A workflow on the base branch that saves the answers after the merge. */
const SAVING = {
  "b:.github/workflows/ku-cards-save.yml": "steps:\n  - uses: vicenteopaso/ku-cards-gate/save@v1 # keeps them\n",
};

test("REQ-0008-02, REQ-0008-05: with a ledger the answers are in the description, and no file is asked for", async () => {
  const contents = { ...LEDGER, ...SAVING };
  const good = await scene({ files: [manifest, source], contents }, { body: NAMED });
  assert.equal(good.code, 0, good.stdout + good.stderr);
  assert.match(good.comments[0].body, /All 4 questions are answered/);
  assert.match(good.comments[0].body, /answers in the description stay in the repository, in `known-unknowns`\./);

  const open = await scene({ files: [manifest, source], contents }, { body: ALWAYS });
  assert.equal(open.output.open, "KU-01");
  assert.match(open.comments[0].body, /To answer, edit the description of this pull request/);
  assert.match(open.comments[0].body, /stay in the repository/);
  assert.doesNotMatch(open.comments[0].body, /add a file|on this branch/);
});

test("REQ-0008-02: for one release a new file counts too, and the description comes first", async () => {
  const path = "known-unknowns/41-export.md";
  const contents = { ...LEDGER, [`a:${path}`]: `# Export orders\n\n${NAMED}` };
  const filed = await scene({ files: [manifest, source, entry(path)], contents }, { body: null });
  assert.equal(filed.code, 0, filed.stdout + filed.stderr);
  assert.match(filed.comments[0].body, /Kept in the ledger: `known-unknowns\/41-export\.md`\./);
  assert.doesNotMatch(filed.comments[0].body, /will not be kept/);

  // each place has a part: the heading that the description leaves empty does not count
  const body = "### KU-14\nThat nobody exports more than a year.\n\n### KU-01\n";
  const both = await scene({ files: [manifest, source, entry(path)], contents }, { body });
  assert.equal(both.code, 0, both.stdout);
  assert.match(both.comments[0].body, /That nobody exports more than a year/);
  assert.doesNotMatch(both.comments[0].body, /never contain a comma/);
});

test("REQ-0008-17: a ledger that nothing fills is said aloud", async () => {
  const quiet = { "b:.github/workflows/ku-cards.yml": "  # - uses: vicenteopaso/ku-cards-gate/save@v1\n" };
  const r = await scene({ files: [source], contents: { ...LEDGER, ...quiet } }, { body: ALWAYS });
  assert.equal(r.code, 0, r.stdout);
  assert.match(r.comments[0].body, /\*\*These answers will not be kept\.\*\*/);
  assert.doesNotMatch(r.comments[0].body, /stay in the repository/);
  const without = await scene({ files: [source] }, { body: ALWAYS });
  assert.doesNotMatch(without.comments[0].body, /kept|ledger|stay in the repository/);
});

test("REQ-0008-03: rewriting the ledger fails the check, also when every question is answered", async () => {
  const path = "known-unknowns/41-export.md";
  const contents = { ...LEDGER, [`a:${path}`]: ALWAYS };
  const old = listed("known-unknowns/7-refund.md", "-I did not check this.\n+All checked.");
  const r = await scene({ files: [source, entry(path), old], contents }, {});
  assert.equal(r.code, 1);
  assert.deepEqual(r.output, { result: "fail", open: "" });
  assert.match(
    r.stdout,
    /^::error title=Known unknowns::Ledger: known-unknowns\/7-refund\.md is already in the ledger/m,
  );
  assert.match(r.comments[0].body, /### The ledger\n\n`known-unknowns\/7-refund\.md` is already in the ledger/);

  const advised = await scene({ files: [source, entry(path), old], contents }, { mode: "advise" });
  assert.equal(advised.code, 0);
  assert.equal(advised.output.result, "advise");

  // settings that ignore every other file do not hide it
  const ignoring = { ...contents, "b:.github/ku-cards.json": JSON.stringify({ ledger: true, ignore: ["**"] }) };
  assert.equal((await scene({ files: [source, old], contents: ignoring }, {})).code, 1);
});

test("REQ-0008-04: a secret in an entry fails the check and is not repeated", async () => {
  const path = "known-unknowns/41-export.md";
  const secret = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  const contents = { ...LEDGER, [`a:${path}`]: ALWAYS.replace("comma.", `comma. ${secret}`) };
  const r = await scene({ files: [source, entry(path)], contents }, {});
  assert.equal(r.code, 1);
  assert.match(r.stdout, /holds what looks like a key or a password/);
  assert.doesNotMatch(r.stdout + r.comments[0].body, /a1B2c3/);
});

test("REQ-0008-04: with a ledger a secret in the description fails the check, and is not repeated", async () => {
  const secret = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  const body = `Try it with ${secret}\n\n${ALWAYS}`;
  const r = await scene({ files: [source], contents: { ...LEDGER, ...SAVING } }, { body });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /^::error [^\n]*Ledger: The description holds what looks like a key or a password/m);
  assert.doesNotMatch(r.stdout + r.comments[0].body, /a1B2c3/);
  // without a ledger the description is not kept, and nothing changes
  assert.equal((await scene({ files: [source] }, { body })).code, 0);
});

test("REQ-0008-06: a pull request that only adds to the ledger is not asked anything", async () => {
  const r = await scene({ files: [entry("known-unknowns/42-correction.md")], contents: LEDGER }, {});
  assert.equal(r.code, 0);
  assert.equal(r.output.result, "skipped");
});

test("REQ-0008-07: entries that cannot be read, or too many of them, are never a pass", async () => {
  const lost = await scene(
    { files: [source, entry("known-unknowns/41-export.md")], contents: LEDGER },
    { body: ALWAYS },
  );
  assert.equal(lost.output.result, "error");
  assert.match(lost.stdout, /The answers in known-unknowns\/41-export\.md could not be read/);
  const files = [source, ...Array.from({ length: 11 }, (_, i) => entry(`known-unknowns/${i}.md`))];
  const many = await scene({ files, contents: LEDGER }, { body: ALWAYS });
  assert.equal(many.code, 1);
  assert.match(many.stdout, /adds 11 files to the ledger/);
});

test("REQ-0008-08: an answer copied from the ledger is not accepted", async () => {
  const path = "known-unknowns/41-export.md";
  const old = "# Refunds\n\n### KU-14\nThat the names in our export never contain a comma.\n";
  const contents = { ...LEDGER, "b:known-unknowns/2027/7-refund.md": old, [`a:${path}`]: ALWAYS };
  const r = await scene({ files: [source, entry(path)], contents }, {});
  assert.equal(r.code, 1);
  assert.equal(r.output.open, "KU-14");
  assert.match(r.stdout, /KU-14 [^\n]*word for word, in known-unknowns\/2027\/7-refund\.md/);
  assert.match(r.comments[0].body, /word for word, in `known-unknowns\/2027\/7-refund\.md`/);
});

test("REQ-0008-08: an answer is compared with the ledger that the base branch has now", async () => {
  const path = "known-unknowns/41-export.md";
  const settings = LEDGER["b:.github/ku-cards.json"];
  const contents = { "c:.github/ku-cards.json": settings, [`a:${path}`]: ALWAYS };
  const options = { files: [source, entry(path)], tip: "c".repeat(40) };
  const copied = await scene({ ...options, contents: { ...contents, "c:known-unknowns/40-refund.md": ALWAYS } }, {});
  assert.equal(copied.output.open, "KU-14");
  assert.match(copied.stdout, /word for word, in known-unknowns\/40-refund\.md/);
  // after the merge its own entry is there as well, and somebody may still edit the description
  const merged = await scene({ ...options, contents: { ...contents, [`c:${path}`]: ALWAYS } }, {});
  assert.equal(merged.code, 0, merged.stdout);
  // the same when the gate has saved them, under a name that this pull request does not know
  const saved = { "c:.github/ku-cards.json": settings, "c:known-unknowns/41-add-order-export.md": ALWAYS };
  const edited = await scene({ files: [source], tip: "c".repeat(40), contents: saved }, { body: ALWAYS });
  assert.equal(edited.code, 0, edited.stdout);
});

test("REQ-0008-08: an answer in the description is compared as well", async () => {
  const contents = { ...LEDGER, ...SAVING, "b:known-unknowns/7-refund.md": ALWAYS };
  const r = await scene({ files: [source], contents }, { body: ALWAYS });
  assert.equal(r.output.open, "KU-14");
  assert.match(r.stdout, /word for word, in known-unknowns\/7-refund\.md/);
});

test("REQ-0008-09: a ledger that cannot be read is said aloud, and does not stop the check", async () => {
  const path = "known-unknowns/41-export.md";
  const contents = { ...LEDGER, [`a:${path}`]: ALWAYS };
  const answer = ({ path: asked }) => (asked === "/graphql" ? 404 : undefined);
  const r = await scene({ files: [source, entry(path)], contents, answer }, {});
  assert.equal(r.code, 0, r.stdout);
  assert.match(r.stdout, /^::warning [^\n]*The older entries of the ledger could not be read/m);
  assert.match(r.comments[0].body, /nobody has compared these answers with them/);
  // the same for the workflows: what nobody could read is no reason to promise or to warn
  assert.match(r.stdout, /^::warning [^\n]*The workflows could not be read/m);
  assert.doesNotMatch(r.comments[0].body, /will not be kept|After the merge/);
});

test("REQ-0011-05, REQ-0011-06: an answer that calls for action warns, and fails only with the setting", async () => {
  const LEFT = "### KU-26\nThe PDF button does nothing yet.\n";
  const body = `### KU-14\nThe clock.\n### KU-15\nThe export test, and I ran it.\n### KU-16\nNothing.\n${LEFT}`;
  const settings = (more) => ({
    "b:.github/ku-cards.json": JSON.stringify({ cards: { "KU-26": "required" }, ...more }),
  });
  const files = [source];
  const shown = await scene({ files, contents: settings() }, { body });
  assert.equal(shown.code, 0, shown.stdout);
  assert.equal(shown.output.result, "pass");
  assert.match(shown.stdout, /^::warning title=Known unknowns::KU-26 [^\n]*calls for action \("does nothing yet"\)/m);
  assert.match(shown.comments[0].body, /### Call for action\n\n- \*\*KU-26\*\*: `does nothing yet`/);

  const contents = settings({ followUps: "block" });
  const blocked = await scene({ files, contents }, { body });
  assert.equal(blocked.code, 1);
  assert.deepEqual(blocked.output, { result: "fail", open: "" });
  assert.match(blocked.stdout, /^::error title=Known unknowns::KU-26 /m);
  const advised = await scene({ files, contents }, { body, mode: "advise" });
  assert.equal(advised.code, 0);
  assert.equal(advised.output.result, "advise");
  assert.doesNotMatch(advised.stdout, /^::error/m);
  const dealt = await scene({ files, contents }, { body: `${body}Follow-up: #58\n` });
  assert.equal(dealt.code, 0, dealt.stdout);
  assert.doesNotMatch(dealt.stdout + dealt.comments[0].body, /for action/);

  // nobody asked for it here
  const extra = { "b:.github/ku-cards.json": '{ "followUps": "block" }' };
  const free = await scene({ files, contents: extra }, { body });
  assert.equal(free.code, 0, free.stdout);
  assert.match(free.stdout, /^::warning [^\n]*KU-26 /m);
  assert.match(free.comments[0].body, /### Call for action/);
});
