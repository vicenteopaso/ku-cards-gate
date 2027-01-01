import assert from "node:assert/strict";
import test from "node:test";

import { ConfigError, parseConfig } from "../../src/domain/config.mjs";
import { parseFolder } from "../../src/domain/event.mjs";
import { judge } from "../../src/domain/judge.mjs";
import {
  entriesIn,
  entriesOf,
  keptAnswers,
  ledgerProblems,
  notesPage,
  numberIn,
  readLedger,
  savesAnswers,
} from "../../src/domain/ledger.mjs";
import { hasSecret } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { failureMessage } from "../../src/ui/comment.mjs";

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

const OLD = [
  { path: "known-unknowns/README.md", text: "### KU-14\nThe example of the folder itself." },
  {
    path: "known-unknowns/7-refund.md",
    text: "# Refunds\n\n### KU-14\nThat every bank we work with answers within one day.\n\n### KU-16\nNothing.",
  },
  {
    path: "known-unknowns/2027/8-tax.md",
    text: "### KU-15\nThe test `adds tax` would fail, and I ran it here.\n\n### KU-14\nn/a",
  },
  { path: "known-unknowns/notes.txt", text: "### KU-14\nNot an entry." },
];

test("REQ-0008-08: the ledger is read as answers, without the empty ones and the folder's own text", () => {
  assert.deepEqual(
    [...keptAnswers(entriesIn(OLD, "known-unknowns"), deck.cards)],
    [
      ["that every bank we work with answers within one day", "known-unknowns/7-refund.md"],
      ["the test adds tax would fail and i ran it here", "known-unknowns/2027/8-tax.md"],
    ],
  );
});

test("REQ-0008-08: an old answer is refused under any card, and a bare nothing or a new sentence is not", () => {
  const config = parseConfig(JSON.stringify({ ledger: true }), deck);
  const kept = keptAnswers(entriesIn(OLD, "known-unknowns"), deck.cards);
  const open = (body) =>
    judge({ deck, config, files: [], number: 9, kept, body }).open.map((r) => [r.card.id, r.status, r.keptIn]);
  const rest = "\n### KU-15\nNo test covers this.\n### KU-16\nNothing.";
  const refused = [["KU-14", "repeated", "known-unknowns/7-refund.md"]];
  assert.deepEqual(open(`### KU-14\nThat every bank we work with answers within one day.${rest}`), refused);
  // case, punctuation, spacing and formatting do not make it a new one
  assert.deepEqual(open(`### KU-14\n**that** every bank we\nwork with answers, within one day${rest}`), refused);
  assert.deepEqual(open(`### KU-14\nThat every bank we work with answers within two days.${rest}`), []);
  // moved to another card, and in an answer that nobody asked for
  assert.deepEqual(open(`### KU-14\nThe test \`adds tax\` would fail, and I ran it here.${rest}`), [
    ["KU-14", "repeated", "known-unknowns/2027/8-tax.md"],
  ]);
  // a card that nobody asked for never fails the check
  assert.deepEqual(
    open(`### KU-14\nNothing.${rest}\n### KU-20\nThat every bank we work with answers within one day.`),
    [],
  );
  const [row] = judge({
    deck,
    config,
    files: [],
    number: 9,
    kept,
    body: `### KU-14\nThat every bank we work with answers within one day.${rest}`,
  }).open;
  assert.equal(
    failureMessage(row),
    "KU-14 Unchecked assumption: The ledger already has this answer, word for word, in known-unknowns/7-refund.md. Write what is true for this change.",
  );
});

test("REQ-0008-08: a folder is read with the folders in it, and without what is not text", () => {
  const file = (name, text) => ({ name, object: { text } });
  const tree = {
    entries: [
      file("1.md", "one"),
      file("x.png", null),
      { name: "sub", object: null },
      { name: "2027", object: { entries: [file("2.md", "two")] } },
    ],
  };
  assert.deepEqual(parseFolder(tree, "k"), [
    { path: "k/1.md", text: "one" },
    { path: "k/2027/2.md", text: "two" },
  ]);
  assert.deepEqual(parseFolder(null, "k"), []);
  assert.deepEqual(parseFolder({}, "k"), []); // the name belongs to a file, not to a folder
  assert.throws(() => parseFolder({ entries: "x" }, "k"), /not a list/);
});

test("REQ-0008-08: the entries of a pull request are known by the number in front", () => {
  const files = ["7-refund.md", "17-tax.md", "7.md", "007-old.md", "7th-try.md", "README.md", "2027/7-more.md"].map(
    (n) => ({
      path: `known-unknowns/${n}`,
    }),
  );
  assert.deepEqual(
    entriesOf(files, "known-unknowns", 7).map((f) => f.path.slice(15)),
    ["7-refund.md", "7.md", "007-old.md", "2027/7-more.md"],
  );
  assert.deepEqual(entriesOf([{ path: "docs/7-x.md" }], "known-unknowns", 7), []);
});

test("REQ-0008-08: a note is known by the number in its first line", () => {
  assert.equal(numberIn("# 41: Export orders\n\n### KU-14\n"), 41);
  for (const other of ["", "Notes by somebody", "## 41: x", " # 41: x", "# Export 41: x"])
    assert.equal(numberIn(other), 0);
});

test("REQ-0008-17: a workflow that saves the answers is found, and one that only looks like it is not", () => {
  const saves = (text) => savesAnswers([{ path: ".github/workflows/x.yml", text }]);
  for (const step of [
    "      - uses: vicenteopaso/ku-cards-gate/save@v0.4.0",
    "        uses: vicenteopaso/ku-cards-gate/save@0123abc # v0.4.0",
    '      - uses: "acme/ku-cards-gate/save@main"',
    "      - uses: ./save",
    "      - uses: ./.github/actions/ku-cards-gate/save",
  ])
    assert.ok(saves(`steps:\n${step}\n`), step);
  for (const step of [
    "      - uses: vicenteopaso/ku-cards-gate@v0.4.0",
    "      # - uses: vicenteopaso/ku-cards-gate/save@v0.4.0",
    "      - uses: actions/cache/save@v5",
    "      - run: echo uses: ./save",
  ])
    assert.equal(saves(`steps:\n${step}\n`), false, step);
  assert.equal(savesAnswers([]), false);
});

test("REQ-0008-18: the page with the notes is found from the page of a pull request, and from nothing else", () => {
  assert.equal(
    notesPage("https://git.acme.dev:8443/acme/shop.js/pull/41"),
    "https://git.acme.dev:8443/acme/shop.js/commits/refs/notes/ku-cards",
  );
  for (const other of [undefined, "", "https://github.com/acme/shop/issues/41", "https://x.dev/a/b)](y/pull/1"])
    assert.equal(notesPage(other), undefined);
});
