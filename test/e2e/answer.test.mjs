// The action that an answer starts: the real entry point, in its own process, against a local
// stand-in for GitHub.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { comment, commented, fakeGitHub, pullRequest, runAction } from "../support/fake-github.mjs";
import { listed } from "../support/helpers.mjs";

const ROOT = join(import.meta.dirname, "../..");
const files = [listed("src/export.ts", "+export const toCsv = (rows) => rows;")];
const ALL =
  "### KU-14\nThat the names never contain a comma.\n\n### KU-15\nThe export test, and I ran it.\n\n### KU-16\nNothing.\n";
const check = (conclusion, more = {}) => ({
  id: 77,
  head_sha: "a".repeat(40),
  status: "completed",
  conclusion,
  ...more,
});

/** Somebody has written `said`, and the last check came to `conclusion`. */
const scene = async (said, conclusion, { runs = [check(conclusion)], event = {}, env, by, ...options } = {}) => {
  const written = comment(1, said, { by });
  const { pull_request: pull } = pullRequest({ files, body: "" });
  const api = await fakeGitHub({ pull, files, comments: [written], runs, ...options });
  try {
    const r = await runAction(api, commented(written, event), { entry: "answer", eventName: "issue_comment", env });
    return { ...r, writes: api.writes(), comments: api.comments, requests: api.requests };
  } finally {
    await api.close();
  }
};

test("REQ-0013-01, REQ-0013-03: the last answer updates the board, folds the comment and turns the check green", async () => {
  const r = await scene(ALL, "failure");
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.deepEqual(r.writes, ["POST /issues/41/comments", "fold", "POST /actions/runs/77/rerun-failed-jobs"]);
  assert.match(r.comments[1].body, /All 3 questions are answered/);
  assert.match(r.stdout, /The check runs again, to turn green/);
});

test("REQ-0013-03: nothing runs again as long as the verdict stays the same", async () => {
  const some = await scene("### KU-16\nNothing.", "failure");
  assert.deepEqual(some.writes, ["POST /issues/41/comments", "fold"]);
  assert.match(some.stdout, /The check says so already: red/);
  // an open question is news here, and no failure: the check itself is red
  assert.equal(some.code, 0);
  assert.doesNotMatch(some.stdout, /^::(error|warning)/m);
  const good = await scene(ALL, "success");
  assert.deepEqual(good.writes, ["POST /issues/41/comments", "fold"]);
  const soft = { "b:.github/ku-cards.json": '{ "mode": "advise" }' };
  assert.deepEqual((await scene("### KU-16\nNothing.", "success", { contents: soft })).writes.length, 2);
});

test("REQ-0013-03: an answer that somebody takes back turns the check red", async () => {
  const r = await scene("Never mind.", "success");
  assert.deepEqual(r.writes, ["POST /issues/41/comments", "POST /actions/runs/77/rerun"]);
  assert.match(r.stdout, /The check runs again, to turn red/);
});

test("REQ-0013-04: a run that waits for an approval is left alone", async () => {
  const r = await scene(ALL, "action_required");
  assert.deepEqual(r.writes, ["POST /issues/41/comments", "fold"]);
  assert.match(r.stdout, /waits for somebody to approve its run/);
});

test("REQ-0013-05: what cannot be brought up to date fails this run, and says why", async () => {
  const answer = (q) => (q.path.endsWith("/rerun-failed-jobs") ? 403 : undefined);
  const refused = await scene(ALL, "failure", { answer });
  assert.equal(refused.code, 1);
  assert.match(refused.stdout, /^::error [^\n]*answered 403 to POST .*Does this workflow have actions: write\?/m);
  const odd = await scene(ALL, "failure", { env: { INPUT_WORKFLOW: "../x.yml" } });
  assert.equal(odd.code, 1);
  assert.match(odd.stdout, /workflow must be the name of a file in \.github\/workflows/);
  assert.equal(odd.requests.length, 0);
});

test("REQ-0013-02: a comment on an issue or on a closed pull request changes nothing", async () => {
  for (const event of [{ isPull: false }, { state: "closed" }]) {
    const r = await scene(ALL, "failure", { event });
    assert.equal(r.code, 0);
    assert.equal(r.requests.length, 0);
    assert.match(r.stdout, /not on an open pull request/);
  }
});

test("REQ-0013-01: the action starts this entry point, with these inputs", () => {
  const action = readFileSync(join(ROOT, "answer/action.yml"), "utf8");
  assert.match(action, /^ {2}main: \.\.\/src\/answer\.mjs$/m);
  assert.match(action, /^ {2}using: node24$/m);
  const runner = readFileSync(join(ROOT, "src/infra/runner.mjs"), "utf8");
  for (const name of ["workflow", "config-path", "github-token"]) {
    assert.match(action, new RegExp(`^ {2}${name}:$`, "m"));
    assert.ok(runner.includes(`input("${name}")`));
  }
});
