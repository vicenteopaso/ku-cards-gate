import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { renderJUnit } from "../../src/ui/report.mjs";
import { comment, fakeGitHub } from "../../test/support/fake-github.mjs";
import { repository } from "../../test/support/repository.mjs";
import { compare, unread, verdictOf } from "../compare-readers.mjs";

const SCRIPT = fileURLToPath(new URL("../compare-readers.mjs", import.meta.url));
const card = (id) => ({ id, title: "A title", question: "What is this?", reason: "", kind: "always" });
const row = (id, status) => ({ card: card(id), status, findings: [], answer: "Words." });
const report = (open, answered, result = "fail") =>
  renderJUnit({ result, judged: { result: { open, answered }, ledger: null, notes: [], waits: [] } }, { said: [] });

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
    const repo = repository({ ".github/ku-cards.json": '{ "ledger": true }\n' });
    try {
      repo.commit({ "notes.txt": "Something new.\n" });
      repo.git("update-ref", "refs/remotes/origin/main", "main");
      repo.commit({ "event.json": JSON.stringify({ pull_request: { user: { login: "ana" } } }) });
      const run = async (comments, RESULT, OPEN = "") => {
        const api = await fakeGitHub({ comments });
        const github = { GITHUB_API_URL: api.url, GITHUB_REPOSITORY: "acme/shop", GITHUB_TOKEN: "test-token" };
        const about = { RESULT, OPEN, NUMBER: "41", BASE: "main", GITHUB_EVENT_PATH: "event.json" };
        const env = { ...process.env, ...github, ...about };
        const ended = await new Promise((resolve) => {
          execFile(process.execPath, [SCRIPT], { cwd: repo.root, env }, (error, stdout, stderr) =>
            resolve({ status: error ? error.code : 0, stdout, stderr }),
          );
        });
        await api.close();
        return ended;
      };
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
});
