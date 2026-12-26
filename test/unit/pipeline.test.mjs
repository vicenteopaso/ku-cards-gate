import assert from "node:assert/strict";
import test from "node:test";

import { parseConfig, reasonToSkip } from "../../src/domain/config.mjs";
import { readChange } from "../../src/domain/pipeline.mjs";
import { logText, xml } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { renderJUnit } from "../../src/ui/report.mjs";

const known = (variables, options = {}) => {
  const { number, base, labels, owner } = readChange(variables, options);
  return { number, base, labels, owner };
};

test("REQ-0010-02: each tool says the number and the branch in its own variables", () => {
  assert.deepEqual(
    known({
      CI_MERGE_REQUEST_IID: "41",
      CI_MERGE_REQUEST_TARGET_BRANCH_NAME: "main",
      CI_MERGE_REQUEST_LABELS: "agent,ui",
      CI_PROJECT_ROOT_NAMESPACE: "acme",
    }),
    { number: 41, base: "main", labels: ["agent", "ui"], owner: "acme" },
  );
  assert.deepEqual(
    known({ BITBUCKET_PR_ID: "41", BITBUCKET_PR_DESTINATION_BRANCH: "release/2", BITBUCKET_WORKSPACE: "acme" }),
    { number: 41, base: "release/2", labels: null, owner: "acme" },
  );
  assert.deepEqual(
    known({ SYSTEM_PULLREQUEST_PULLREQUESTID: "41", SYSTEM_PULLREQUEST_TARGETBRANCH: "refs/heads/main" }),
    { number: 41, base: "main", labels: null, owner: undefined },
  );
  assert.equal(
    known({
      SYSTEM_PULLREQUEST_PULLREQUESTID: "98765",
      SYSTEM_PULLREQUEST_PULLREQUESTNUMBER: "41",
      SYSTEM_PULLREQUEST_TARGETBRANCH: "main",
    }).number,
    41,
  );
  assert.deepEqual(known({ CHANGE_ID: "41", CHANGE_TARGET: "main" }), {
    number: 41,
    base: "main",
    labels: null,
    owner: undefined,
  });
});

test("REQ-0010-02: what is passed by hand comes first, and is enough on its own", () => {
  assert.deepEqual(known({}, { number: "7", base: "trunk" }), {
    number: 7,
    base: "trunk",
    labels: null,
    owner: undefined,
  });
  const jenkins = { CHANGE_ID: "41", CHANGE_TARGET: "main" };
  assert.equal(known(jenkins, { base: "develop" }).base, "develop");
  assert.equal(known(jenkins, { number: "42" }).number, 42);
});

test("REQ-0010-03: without a number or a branch it stops and says which option is missing", () => {
  assert.throws(() => readChange({}, { base: "main" }), /number .* unknown.*--number/);
  assert.throws(() => readChange({ CHANGE_ID: "41" }, {}), /branch .* unknown.*--base/);
});

test("REQ-0010-03: values that make no sense are refused", () => {
  for (const number of ["0", "-1", "4 1", "41; id", "1e3"])
    assert.throws(() => readChange({}, { number, base: "main" }), /not a whole number/, number);
  for (const base of ["--output=x", "a..b", "a b", "HEAD^", "main:x", "a@{1}", "a\nb"])
    assert.throws(() => readChange({}, { number: "1", base }), /Git does not allow/, base);
  assert.throws(() => readChange({}, { number: "1", base: "main", mode: "off" }), /--mode/);
});

test("REQ-0010-04: what the pipeline does not say is no reason to skip a change", () => {
  const config = (settings) => parseConfig(JSON.stringify(settings), loadDeck());
  const unknown = { author: null, labels: null };
  assert.equal(reasonToSkip(config({ only: { labels: ["agent"] } }), unknown), null);
  assert.equal(reasonToSkip(config({ only: { authors: ["bot"] } }), unknown), null);
  assert.equal(reasonToSkip(config({ skip: { labels: ["no-cards"], authors: ["bot"] } }), unknown), null);
  assert.match(reasonToSkip(config({ only: { labels: ["agent"] } }), { author: null, labels: [] }), /none of the/);
});

test("REQ-0010-07: text from a change cannot give orders to the pipeline", () => {
  assert.equal(logText("a ##vso[task.setvariable variable=X]1"), "a # #vso[task.setvariable variable=X]1");
  assert.equal(logText("##[error]no"), "# #[error]no");
  assert.equal(logText("\u001b[2Jgone\u001b]0;x\u0007"), "[2Jgone]0;x");
  assert.equal(logText("### KU-14"), "### KU-14");
});

test("REQ-0010-07: the report stays valid XML, whatever is in it", () => {
  assert.equal(xml(`<a b="c">&'\u0000\uffff`), "&#60;a b=&#34;c&#34;&#62;&#38;&#39;");
  assert.equal(xml("\ud83d\ude00"), "\ud83d\ude00");
});

test("REQ-0010-06: a change without questions still gives a report with one entry", () => {
  const outcome = { result: "skipped", open: [], summary: "", failed: false };
  const report = renderJUnit(outcome, { said: ["Not checked: it only adds to the ledger."] });
  assert.match(report, /tests="1" failures="0" errors="0" skipped="1"/);
  assert.match(report, /<skipped message="Not checked: it only adds to the ledger\.">/);
});
