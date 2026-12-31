// What the first installation in another repository showed. Each test is one finding,
// and the lookalike that must still be caught.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parseConfig } from "../../src/domain/config.mjs";
import { borrowed } from "../../src/domain/detect/borrowed.mjs";
import { declaredIn, dependency, isManifest } from "../../src/domain/detect/dependency.mjs";
import { silenced } from "../../src/domain/detect/silenced.mjs";
import { swallowed } from "../../src/domain/detect/swallowed.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { keptAnswers, ledgerProblems } from "../../src/domain/ledger.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { headline, ledgerMessage } from "../../src/ui/comment.mjs";
import { file, names } from "../support/helpers.mjs";

const deck = loadDeck();

test("REQ-0008-08: a short honest answer may be given twice", () => {
  const config = parseConfig('{ "ledger": true }', deck);
  const body = "### KU-14\nI did not check.\n### KU-15\nNo test covers it.\n### KU-16\nI do not know.";
  const kept = keptAnswers([{ path: "known-unknowns/1-a.md", text: body }], "known-unknowns", deck.cards);
  assert.deepEqual(judge({ deck, config, files: [], number: 2, kept, body }).open, []);
});

test("REQ-0003-05: an answer nobody asked for is shown and not counted", () => {
  const config = parseConfig(null, deck);
  const body =
    "### KU-14\nThe export is UTF-8.\n### KU-15\nThe export test, and I ran it.\n### KU-16\nNothing.\n### KU-20\nThe rounding.";
  const result = judge({ deck, config, files: [], number: 2, body });
  assert.equal(headline(result), "All 3 questions are answered. 1 more answer was not asked for.");
});

test("REQ-0008-03: a deleted entry comes with the command that restores it", () => {
  const [problem] = ledgerProblems(["known-unknowns/7-refund.md"], [], "main");
  assert.match(ledgerMessage(problem), /git checkout origin\/main -- known-unknowns\/7-refund\.md/);
  const [odd] = ledgerProblems(["known-unknowns/$(x).md"], [], "main");
  assert.equal(odd.restore, undefined);
});

test("REQ-0002-02: the word copyright alone is not a licence header", () => {
  const add = (text) => borrowed([file("src/a.ts", text, { status: "added" })], { owner: "acme" });
  assert.deepEqual(add("+/** Copyright lines, left. */"), []);
  assert.deepEqual(add("+const t = { copyright: 'All of the footer' };"), []);
  assert.equal(add("+// Copyright (c) Jane Doe").length, 1);
  assert.equal(add("+// Copyright 2021 Jane Doe").length, 1);
});

test("REQ-0002-02: a test whose title moved to the next line is still there", () => {
  const wrapped = file(
    "src/a.test.ts",
    '-it.each(cases)("runs on %s", (a) => {\n+it.each(cases)(\n+  "runs on %s",\n+  (a) => {',
  );
  assert.deepEqual(silenced([wrapped]), []);
});

test("REQ-0002-02: of a renamed and a deleted test, the deleted one is named", () => {
  const changed = file(
    "src/a.test.ts",
    '-it("adds the tax to a total", f);\n-it("refuses an empty basket", g);\n+it("adds the tax to every total", f);',
  );
  assert.deepEqual(names(silenced([changed])), ["refuses an empty basket"]);
});

test("REQ-0002-02: a command that already ignored its failure is not asked again", () => {
  const changed = file(".github/workflows/a.yml", "-  run: tidy a || true\n+  run: tidy a b || true");
  assert.deepEqual(swallowed([changed]), []);
  const fresh = file(".github/workflows/a.yml", "-  run: tidy a || true\n+  run: deploy || true");
  assert.equal(swallowed([fresh]).length, 1);
});

test("REQ-0002-02: a package that the base branch already has is not new", () => {
  const added = [file("apps/b/package.json", '+  "dependencies": { "zod": "^4.0.0", "ky": "^1.0.0" }')];
  const known = declaredIn([file("apps/a/package.json", '+  "dependencies": { "zod": "^4.0.0" }')]);
  assert.deepEqual(names(dependency(added, { knownDependencies: known })), ["ky"]);
  assert.ok(isManifest("apps/a/package.json"));
  assert.equal(isManifest("node_modules/zod/package.json"), false);
});

test("REQ-0006-10: runs in a merge queue do not cancel each other", () => {
  const workflow = readFileSync(new URL("../../templates/.github/workflows/ku-cards.yml", import.meta.url), "utf8");
  assert.match(workflow, /group: ku-cards-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}/);
});

test("REQ-0009-01: the templates are as the formatter wants them", () => {
  const root = new URL("../..", import.meta.url);
  execFileSync("node_modules/.bin/prettier", ["--check", "templates/**/*.md"], { cwd: root, stdio: "pipe" });
});

test("REQ-0009-01: the copied README works in a ledger folder of any name", () => {
  const readme = readFileSync(new URL("../../templates/known-unknowns/README.md", import.meta.url), "utf8");
  assert.doesNotMatch(readme, /known-unknowns/);
});
