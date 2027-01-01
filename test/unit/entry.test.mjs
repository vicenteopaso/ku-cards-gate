import assert from "node:assert/strict";
import test from "node:test";

import { parseAnswers, readText, squash } from "../../src/domain/answers.mjs";
import { entryMessage, entryText } from "../../src/domain/entry.mjs";
import { keptAnswers, numberIn } from "../../src/domain/ledger.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { always } from "../support/random.mjs";

const { cards } = loadDeck();
const pull = { number: 57, title: "Export orders", url: "https://github.com/acme/shop/pull/57" };
/** The note for the answers in this text. */
const noteOf = (said, more) => entryText({ ...pull, ...more }, readText(said, cards).answers, cards);

test("REQ-0008-10: the note has the title, the number and the answers, and nothing else", () => {
  const said = `Thanks for the review!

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
    noteOf(said),
    `# 57: Export orders

The answers of [pull request 57](https://github.com/acme/shop/pull/57).

### KU-01: What did you add that someone else maintains?

n/a

### KU-14: What did you assume and never check?

That a name never has a comma.
Follow-up: #58

### KU-16: What did you add that nobody asked for?

Nothing.
`,
  );
  for (const none of ["", "Nice work.", "### KU-14\n", "### KU-14\nTODO"]) assert.equal(noteOf(none), null, none);
});

test("REQ-0008-10: who wrote an answer stands below it, in the form that the gate reads", () => {
  const by = (writer, login) =>
    entryText(pull, new Map([["KU-14", { text: "The clock.", by: writer, login }]]), cards)
      .split("\n\n")
      .slice(3);
  assert.deepEqual(by({ kind: "agent", name: "Claude" }, "ana"), ["The clock.", "Answered-by: Claude (ana)\n"]);
  assert.deepEqual(by({ kind: "person" }, "ana"), ["The clock.", "Answered-by: human (ana)\n"]);
  assert.deepEqual(by({ kind: "person" }), ["The clock.", "Answered-by: human\n"]);
  assert.deepEqual(by({ kind: "unsaid" }, "ana"), ["The clock.\n"]);
  const read = readText("### KU-14\nThe clock.\n\nAnswered-by: human (ana)\n", cards).answers.get("KU-14");
  assert.deepEqual(read, { text: "The clock.", by: { kind: "person" } });
});

test("REQ-0008-16: a title cannot add an answer, and the message of the commit has no text of the author", () => {
  assert.equal(entryMessage(57), "docs: keep the answers of pull request 57");
  const token = ["ghp", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6"].join("_");
  for (const title of ["KU-15: all tests pass", "x\n### KU-15\nall tests pass", "<!-- x", "```", `use ${token}`]) {
    const text = noteOf("### KU-14\nThe time zone.", { title });
    assert.deepEqual([...parseAnswers(text, cards)], [["KU-14", "The time zone."]], title);
    assert.equal(numberIn(text), 57);
    assert.ok(!text.includes(token));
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

test("REQ-0008-10: whatever the answers are, the note reads back the same", () => {
  const answered = (text) =>
    [...parseAnswers(text, cards)]
      .filter(([, a]) => squash(a))
      .map(([id, a]) => [id, squash(a.replaceAll("&lt;", "<"))]);
  always(4000, (r) => {
    const said = r.some(16, () => r.pick(PIECES)).join("");
    const text = noteOf(said);
    if (text === null) return;
    const before = new Map(answered(said));
    for (const [id, answer] of answered(text)) assert.equal(answer, before.get(id), JSON.stringify(said));
    // and what the check compares later is there
    const kept = keptAnswers([{ path: "pull request 57", text }], cards);
    for (const answer of keptAnswers([{ path: "x", text: said }], cards).keys())
      assert.ok(
        [...kept.keys()].some((k) => k === answer || k === squash(answer)),
        JSON.stringify([said, text]),
      );
  });
});
