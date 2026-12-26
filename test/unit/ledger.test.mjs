import assert from "node:assert/strict";
import test from "node:test";

import { ConfigError, parseConfig } from "../../src/domain/config.mjs";
import { ledgerProblems, readLedger } from "../../src/domain/ledger.mjs";
import { hasSecret } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";

const deck = loadDeck();
const changed = (filename, status = "added", previousFilename = undefined) => ({
  filename,
  status,
  previousFilename,
  additions: 1,
  deletions: 0,
});
const read = (...files) => {
  const { entries, rewritten, others } = readLedger(files, "known-unknowns");
  return { entries, rewritten, others: others.map((f) => f.filename) };
};

test("REQ-0008-01: the setting names a folder, and mistakes are named", () => {
  const ledger = (value) => parseConfig(JSON.stringify({ ledger: value }), deck).ledger;
  assert.equal(parseConfig(null, deck).ledger, null);
  assert.equal(ledger(false), null);
  assert.equal(ledger(true), "known-unknowns");
  assert.equal(ledger("docs/ledger/"), "docs/ledger");
  for (const bad of ["", "/", "/etc", "../up", "a/../b", "a//b", ".", "a b", 1, {}])
    assert.throws(
      () => ledger(bad),
      (e) => e instanceof ConfigError && /ledger must be true, false or a folder/.test(e.message),
      JSON.stringify(bad),
    );
});

test("REQ-0008-02: new Markdown files in the folder are entries, and other files are not", () => {
  assert.deepEqual(
    read(
      changed("known-unknowns/41-export.md"),
      changed("known-unknowns/2027/42-refund.md"),
      changed("known-unknowns/README.md"),
      changed("known-unknowns/picture.png"),
      changed("known-unknowns-too/x.md"),
      changed("docs/known-unknowns/x.md"),
    ),
    {
      entries: ["known-unknowns/41-export.md", "known-unknowns/2027/42-refund.md"],
      rewritten: [],
      others: [
        "known-unknowns/README.md",
        "known-unknowns/picture.png",
        "known-unknowns-too/x.md",
        "docs/known-unknowns/x.md",
      ],
    },
  );
  assert.deepEqual(read(changed("known-unknowns/a.md", "renamed", "notes/a.md")).entries, ["known-unknowns/a.md"]);
});

test("REQ-0008-03: changing, moving or deleting an entry is noticed", () => {
  for (const [file, path] of [
    [changed("known-unknowns/1.md", "modified"), "known-unknowns/1.md"],
    [changed("known-unknowns/1.md", "removed"), "known-unknowns/1.md"],
    [changed("known-unknowns/2.md", "renamed", "known-unknowns/1.md"), "known-unknowns/1.md"],
    [changed("attic/1.md", "renamed", "known-unknowns/1.md"), "known-unknowns/1.md"],
  ])
    assert.deepEqual(read(file), { entries: [], rewritten: [path], others: [] }, JSON.stringify(file));
  assert.deepEqual(read(changed("known-unknowns/README.md", "modified")).rewritten, []);
  assert.deepEqual(read(changed("src/copy.md", "copied", "known-unknowns/1.md")).others, ["src/copy.md"]);
});

test("REQ-0008-02: without a ledger every file is an ordinary one", () => {
  const files = [changed("known-unknowns/1.md", "removed")];
  assert.deepEqual(readLedger(files, null), { entries: [], rewritten: [], others: files });
});

test("REQ-0008-04: a secret of a known kind keeps an entry out of the ledger", () => {
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  assert.ok(hasSecret(`I used ${token} here`));
  assert.ok(hasSecret(["postgres://ana", "hunter2@db.acme.io/shop"].join(":")));
  // looks random, but nobody can say that it is a secret: a commit, a file, a long name
  for (const fine of ["a".repeat(40), "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5", "I ran `adds tax`.", "https://acme.io/a:b"])
    assert.equal(hasSecret(fine), false, fine);
  assert.deepEqual(ledgerProblems(["known-unknowns/1.md"], [{ path: "known-unknowns/2.md", text: token }]), [
    { path: "known-unknowns/1.md", problem: "rewritten" },
    { path: "known-unknowns/2.md", problem: "secret" },
  ]);
});
