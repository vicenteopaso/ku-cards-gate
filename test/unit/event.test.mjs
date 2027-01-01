import assert from "node:assert/strict";
import test from "node:test";

import { InputError, parseEvent, parseListedFiles } from "../../src/domain/event.mjs";
import { pullRequest } from "../support/fake-github.mjs";

const payload = (change = {}) => {
  const event = pullRequest({ body: "text", files: [], labels: ["agent"] });
  return { ...event, pull_request: { ...event.pull_request, ...change } };
};

test("REQ-0006-08: keeps only what the gate uses from an event", () => {
  assert.deepEqual(parseEvent("pull_request", payload()), {
    name: "pull_request",
    owner: "acme",
    pullRequest: {
      number: 41,
      url: "https://github.com/acme/shop/pull/41",
      body: "text",
      author: "ana",
      labels: ["agent"],
      changedFiles: 0,
      baseBranch: "main",
      baseSha: "b".repeat(40),
      headSha: "a".repeat(40),
    },
  });
});

test("REQ-0006-08: accepts what GitHub leaves empty: no description, a deleted account", () => {
  const { pullRequest: pr } = parseEvent("pull_request", payload({ body: null, user: null, labels: undefined }));
  assert.deepEqual([pr?.body, pr?.author, pr?.labels], ["", "", []]);
  assert.deepEqual(parseEvent("push", {}), { name: "push", owner: undefined });
});

test("REQ-0006-08: refuses an event that is not what it claims to be", () => {
  for (const [change, message] of [
    [{ base: { ref: "main", sha: "main; rm -rf /" } }, /base\.sha is not a commit/],
    [{ head: null }, /head is not an object/],
    [{ number: "41" }, /number is not a whole number/],
    [{ body: { a: 1 } }, /body is not a text/],
    [{ labels: ["agent"] }, /a label is not an object/],
    [{ changed_files: -1 }, /changed_files is not a whole number/],
  ]) {
    assert.throws(
      () => parseEvent("pull_request", payload(change)),
      (e) => e instanceof InputError && message.test(e.message),
    );
  }
  assert.throws(() => parseEvent("pull_request", "text"), /the event is not an object/);
});

test("REQ-0006-08: refuses a list of files with something else in it", () => {
  const file = { filename: "a.ts", status: "added", additions: 1, deletions: 0, patch: "@@ -0,0 +1 @@\n+x" };
  assert.equal(parseListedFiles([file])[0].filename, "a.ts");
  assert.throws(() => parseListedFiles({ message: "Not Found" }), /not a list/);
  assert.throws(() => parseListedFiles([{ ...file, additions: "1" }]), /additions is not a whole number/);
  assert.throws(() => parseListedFiles([{ ...file, filename: undefined }]), /name of a file is not a text/);
});
