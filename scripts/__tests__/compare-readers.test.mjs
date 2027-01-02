import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { renderJUnit } from "../../src/ui/report.mjs";
import { comment, fakeGitHub, pullRequest } from "../../test/support/fake-github.mjs";
import { repository } from "../../test/support/repository.mjs";
import { compare, unread, verdictOf } from "../compare-readers.mjs";

const SCRIPT = fileURLToPath(new URL("../compare-readers.mjs", import.meta.url));
const card = (id) => ({ id, title: "A title", question: "What is this?", reason: "", kind: "always" });
const row = (id, status) => ({ card: card(id), status, findings: [], answer: "Words." });
const report = (open, answered, result = "fail") =>
  renderJUnit({ result, judged: { result: { open, answered }, ledger: null, notes: [], waits: [] } }, { said: [] });

/** A repository with these settings and a change. */
const changed = (settings) => {
  const repo = repository({ ".github/ku-cards.json": `${JSON.stringify(settings)}\n` });
  repo.commit({ "notes.txt": "Something new.\n" });
  repo.git("update-ref", "refs/remotes/origin/main", "main");
  return repo;
};

/** Run the script there, after an action with this result on this pull request. */
const compareIn = async (repo, { pull = {}, comments = [], RESULT, OPEN = "" }) => {
  const { pull_request } = pullRequest({ body: "", files: [], ...pull });
  const api = await fakeGitHub({ pull: pull_request, comments });
  const github = { GITHUB_API_URL: api.url, GITHUB_REPOSITORY: "acme/shop", GITHUB_TOKEN: "test-token" };
  const about = { RESULT, OPEN, NUMBER: "41", BASE: "main" };
  const env = { ...process.env, ...github, ...about };
  const ended = await new Promise((resolve) => {
    execFile(process.execPath, [SCRIPT], { cwd: repo.root, env }, (error, stdout, stderr) =>
      resolve({ status: error ? error.code : 0, stdout, stderr }),
    );
  });
  await api.close();
  return ended;
};

describe("compare-readers", () => {
  it("reads the verdict from the report that the command writes", () => {
    const open = [row("KU-14", "missing"), row("KU-03", "missing")];
    assert.deepEqual(verdictOf(report(open, [row("KU-01", "answered")])), { result: "advise", open: "KU-14,KU-03" });
    assert.deepEqual(verdictOf(report([], [row("KU-01", "answered")])), { result: "pass", open: "" });
    assert.deepEqual(verdictOf(renderJUnit({ result: "skipped" }, { said: ["why"] })), { result: "skipped", open: "" });
    assert.deepEqual(verdictOf(renderJUnit({ result: "error" }, { said: ["why"] })), { result: "error", open: "" });
  });

  it("accepts only the same verdict on the same cards", () => {
    const pass = { result: "pass", open: "" };
    const asks = { result: "advise", open: "KU-14" };
    assert.equal(compare(pass, pass), "");
    assert.equal(compare(asks, asks), "");
    assert.match(compare(pass, asks), /says "pass" and the command says "advise KU-14"/);
    assert.match(compare(asks, { result: "advise", open: "KU-14,KU-03" }), /KU-14,KU-03/);
  });

  it("never takes a run that could not read the pull request for a good one", () => {
    for (const result of ["error", "", "fail"]) {
      assert.match(compare({ result, open: "" }, { result, open: "" }), /could not be read/);
      assert.match(unread({ result }), /could not be read/, "also when the settings change and nothing is compared");
    }
    for (const result of ["pass", "advise", "skipped"]) assert.equal(unread({ result }), "");
  });

  it("gives the command the answers that the action reads, also when the ledger is on", async () => {
    const repo = changed({ ledger: true });
    try {
      const run = (comments, RESULT, OPEN) => compareIn(repo, { comments, RESULT, OPEN });
      const answers =
        "### KU-14\nThat nobody reads the notes by machine.\n\n### KU-15\nNo test covers a text file.\n\n### KU-16\nNothing.\n";
      const same = await run([comment(1, answers)], "pass");
      assert.equal(same.status, 0, same.stdout + same.stderr);
      assert.match(same.stdout, /both say "pass"/);
      // a stranger may say what they want
      const ignored = await run([comment(1, answers, { by: "eve" })], "advise", "KU-14,KU-15,KU-16");
      assert.match(ignored.stdout, /both say "advise KU-14,KU-15,KU-16"/);
      assert.equal((await run([], "pass")).status, 1);
    } finally {
      repo.remove();
    }
  });

  it("expects that the action skips what the settings skip, and nothing else", async () => {
    const OPEN = "KU-14,KU-15,KU-16";
    const repo = changed({ skip: { labels: ["trivial"], authors: ["dependabot[bot]"] } });
    try {
      for (const pull of [{ author: "dependabot[bot]" }, { labels: ["Trivial"] }]) {
        const skipped = await compareIn(repo, { pull, RESULT: "skipped" });
        assert.equal(skipped.status, 0, skipped.stdout + skipped.stderr);
        assert.match(skipped.stdout, /skips this pull request, as the settings say/);
        const asked = await compareIn(repo, { pull, RESULT: "advise", OPEN });
        assert.equal(asked.status, 1);
        assert.match(asked.stderr, /the settings skip this pull request, but the action says "advise"/);
      }
      const other = await compareIn(repo, { RESULT: "skipped" });
      assert.equal(other.status, 1, "nothing in the settings skips this one");
      assert.match(other.stderr, /the action says "skipped" and the command says "advise KU-14,KU-15,KU-16"/);
    } finally {
      repo.remove();
    }
  });

  it("knows without settings that Dependabot is skipped", async () => {
    const repo = changed({});
    try {
      const pull = { author: "dependabot[bot]" };
      assert.equal((await compareIn(repo, { pull, RESULT: "skipped" })).status, 0);
    } finally {
      repo.remove();
    }
  });
});
