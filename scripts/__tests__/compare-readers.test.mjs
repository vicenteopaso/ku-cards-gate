import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renderJUnit } from "../../src/ui/report.mjs";
import { compare, unread, verdictOf } from "../compare-readers.mjs";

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
});
