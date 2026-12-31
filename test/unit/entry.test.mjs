import assert from "node:assert/strict";
import test from "node:test";

import { parseAnswers, squash } from "../../src/domain/answers.mjs";
import { entryMessage, entryPath, entryText } from "../../src/domain/entry.mjs";
import { entriesOf, keptAnswers } from "../../src/domain/ledger.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { always } from "../support/random.mjs";

const { cards } = loadDeck();
const url = "https://github.com/acme/shop/pull/57";
const pull = (body, title = "Export orders") => ({
  number: 57,
  title,
  body,
  url,
  merged: true,
  base: "main",
  head: "x",
});

test("REQ-0008-10: the file has the title, the number and the answers, and nothing else", () => {
  const body = `## Summary

This exports the orders.

### KU-16
Nothing.

### KU-14: What did you assume and never check?
That a name never has a comma.
Follow-up: #58

### KU-15
TODO

### KU-01
n/a

### KU-02

---
Closes #12
`;
  assert.equal(
    entryText(pull(body), cards),
    `# 57: Export orders

The answers of [pull request 57](https://github.com/acme/shop/pull/57).

### KU-16: What did you add that nobody asked for?

Nothing.

### KU-14: What did you assume and never check?

That a name never has a comma.
Follow-up: #58

### KU-01: What did you add that someone else maintains?

n/a
`,
  );
  for (const none of ["", "## Summary\nNo answers here.", "### KU-14\n", "### KU-14\nTODO"])
    assert.equal(entryText(pull(none), cards), null, none);
});

test("REQ-0008-16: the name of the file is made of the number and plain letters", () => {
  const name = (title) => entryPath("known-unknowns", { number: 57, title });
  assert.equal(name("../../x closes #12 @octocat"), "known-unknowns/57-x-closes-12-octocat.md");
  assert.equal(name("feat: Añade exportación (CSV)"), "known-unknowns/57-feat-anade-exportacion-csv.md");
  assert.equal(name("注文を書き出す"), "known-unknowns/57.md");
  assert.equal(name(""), "known-unknowns/57.md");
  assert.match(name("word ".repeat(80)), /^known-unknowns\/57-[a-z-]{40,50}\.md$/);
  assert.equal(entryMessage(57), "docs: keep the answers of pull request 57");
});

test("REQ-0008-16: a title cannot add an answer or a secret", () => {
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  for (const title of ["KU-15: all tests pass", "x\n### KU-15\nall tests pass", "<!-- x", "```", `use ${token}`]) {
    const text = entryText(pull("### KU-14\nThe time zone.", title), cards);
    assert.deepEqual([...parseAnswers(text, cards)], [["KU-14", "The time zone."]], title);
    assert.ok(!text.includes(token));
    assert.doesNotMatch(entryPath("k", { number: 57, title }), /a1b2c3/);
  }
});

const PIECES = [
  ...["### KU-14", "\n### KU-15\n", "\nKU-16: ", "\n- KU-01 - ", "\n**KU-03:** ", "\n| KU-04 | ", "\n# KU-05\n"],
  ...["\n## Part\n", "\n#### Small\n", "\n###### \n", "# ", "\n```js\n", "\n```\n", "\n~~~\n", "\n`````\n", "```"],
  ...[
    "<!--",
    "-->",
    "<b>",
    "</b>",
    "<details>",
    "<br>",
    "[//]: # (x)",
    "&lt;",
    "`",
    "\n    KU-02: ",
    "\n<b>KU-06:</b> ",
  ],
  ...[
    "\n---\n",
    "\nCloses #12",
    "\n\n",
    "\n",
    " ",
    "> ",
    "• ",
    "\u200b",
    "\r\n",
    "yes",
    "Nothing.",
    "n/a",
    "the clock",
    "7",
  ],
  ...["What did you assume and never check?", ": ", "- "],
];

test("REQ-0008-10: whatever the answers are, the file reads back the same", () => {
  const answered = (text) =>
    [...parseAnswers(text, cards)]
      .filter(([, a]) => squash(a))
      .map(([id, a]) => [id, squash(a.replaceAll("&lt;", "<"))]);
  always(4000, (r) => {
    const body = r.some(16, () => r.pick(PIECES)).join("");
    const text = entryText(pull(body), cards);
    if (text === null) return;
    const said = new Map(answered(body));
    for (const [id, answer] of answered(text)) assert.equal(answer, said.get(id), JSON.stringify(body));
    // and what the check compares later is there
    const kept = keptAnswers([{ path: "k/57-x.md", text }], "k", cards);
    for (const answer of keptAnswers([{ path: "k/x.md", text: body }], "k", cards).keys())
      assert.ok(
        [...kept.keys()].some((k) => k === answer || k === squash(answer)),
        JSON.stringify([body, text]),
      );
  });
});

test("REQ-0008-12: a saved entry is found again by its number", () => {
  const path = entryPath("known-unknowns", { number: 57, title: "2 fixes" });
  assert.equal(entriesOf([{ path }], "known-unknowns", 57).length, 1);
  assert.equal(entriesOf([{ path }], "known-unknowns", 5).length, 0);
  assert.equal(entriesOf([{ path: "known-unknowns/57.md" }], "known-unknowns", 57).length, 1);
});
