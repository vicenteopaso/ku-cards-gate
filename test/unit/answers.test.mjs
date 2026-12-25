import assert from "node:assert/strict";
import test from "node:test";

import { kindOfAnswer, parseAnswers } from "../../src/domain/answers.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";

const { cards } = loadDeck();
const card = (n) => cards.find((c) => c.number === n);
const parse = (body, extra = []) => Object.fromEntries(parseAnswers(body, [...cards, ...extra]));

test("REQ-0001-01: reads headings, bullets, bold text, plain labels and quotes", () => {
  for (const body of [
    "### KU-14\nI assumed UTF-8.",
    "### KU-14 What did you assume and never check?\n\nI assumed UTF-8.",
    "### KU-14: Unchecked assumption\r\nI assumed UTF-8.",
    "- **KU-14** I assumed UTF-8.",
    "- **KU-14:** I assumed UTF-8.",
    "* KU-14 – I assumed UTF-8.",
    "1. KU-14. I assumed UTF-8.",
    "**KU-14 What did you assume and never check?**\nI assumed UTF-8.",
    "KU-14: I assumed UTF-8.",
    "ku 14: I assumed UTF-8.",
    "KU14 - I assumed UTF-8.",
    "### KU\u201314\nI assumed UTF-8.",
    "- [x] KU-14: I assumed UTF-8.",
    "- [KU-14](https://example.com) I assumed UTF-8.".replace("(https://example.com)", ""),
    "> KU-14: I assumed UTF-8.",
  ]) {
    assert.equal(parse(body)["KU-14"], "I assumed UTF-8.", body);
  }
});

test("REQ-0001-02, REQ-0001-03: an answer may have paragraphs, lists and code, and ends at the next card or heading", () => {
  const got = parse(`Intro KU-01 in a sentence.

## Known unknowns

### KU-14 What did you assume and never check?
First.

- a list
- of two

\`\`\`
KU-16: not a new card, this is code
\`\`\`

#### detail
More.

### KU-15
Second.

## Screenshots
KU is mentioned here.`);
  assert.deepEqual(Object.keys(got), ["KU-14", "KU-15"]);
  assert.match(got["KU-14"], /^First\.[\s\S]+of two[\s\S]+this is code[\s\S]+More\.$/);
  assert.equal(got["KU-15"], "Second.");
});

test("REQ-0001-02: a bullet ends where the list ends", () => {
  const got = parse("- KU-14: One.\n  Still one.\n\n  Also one.\n- KU-16: Nothing\n\nThanks for reading!");
  assert.equal(got["KU-14"], "One.\n  Still one.\n\n  Also one.");
  assert.equal(got["KU-16"], "Nothing");
});

test("REQ-0001-03: a card named inside an answer does not start a new one", () => {
  const got = parse("### KU-14\nSame reason as before.\nKU-03 says more about it.");
  assert.deepEqual(Object.keys(got), ["KU-14"]);
});

test("REQ-0001-04: text the reviewer cannot see is not an answer", () => {
  assert.equal(parse("### KU-14\n<!-- I assumed UTF-8. -->")["KU-14"], "");
  assert.equal(parse("### KU-14\n<!-- open\nI assumed UTF-8.")["KU-14"], "");
  assert.deepEqual(parse("<!--\n### KU-14\nhidden\n-->"), {});
  assert.equal(parse("### KU-14\n\u200b\u2060\u00ad")["KU-14"], "");
  assert.equal(parse("### KU-14\n<br><p></p>")["KU-14"], "");
  assert.equal(parse("### KU-14\n[//]: # (I assumed UTF-8.)")["KU-14"], "");
  assert.equal(kindOfAnswer(parse('### KU-14\n<img alt="I assumed UTF-8">')["KU-14"], card(7)), "placeholder");
});

test("REQ-0001-06: a card answered twice keeps both answers", () => {
  assert.equal(parse("### KU-14\nOne.\n### KU-14\nTwo.")["KU-14"], "One.\n\nTwo.");
});

test("REQ-0001-01: custom cards and an empty description", () => {
  assert.equal(
    parse("### TEAM-1\nYes, they know.", [{ id: "TEAM-01", title: "Tell", question: "Do they know?" }])["TEAM-01"],
    "Yes, they know.",
  );
  for (const body of [null, undefined, "", "Fixes a bug."]) assert.deepEqual(parse(body), {});
});

test("REQ-0001-01: KU-1 is KU-01, and not KU-10, KU-14 or KU-51", () => {
  assert.deepEqual(parse("KU-1: date-fns"), { "KU-01": "date-fns" });
  assert.deepEqual(parse("### KU-10\nThe receipt."), { "KU-10": "The receipt." });
  assert.deepEqual(parse("KU-0051: Nothing changes."), { "KU-51": "Nothing changes." });
});

test("REQ-0001-07: tells real answers from placeholders, copies and one-word replies", () => {
  const is = (n, text) => kindOfAnswer(text, card(n));
  for (const t of [
    "TODO",
    "tbd.",
    "N/A",
    "n.a.",
    "-",
    "...",
    "**TBD**",
    "Not applicable",
    "👍",
    "_your answer here_",
    "see above",
  ])
    assert.equal(is(7, t), "placeholder", t);
  for (const t of ["", "  \n "]) assert.equal(is(7, t), "empty");
  for (const t of ["Nothing", "none.", "No", "Nothing that I know of.", "**None**"])
    assert.equal(is(7, t), "nothing", t);
  for (const t of ["Yes", "done!", "OK"]) assert.equal(is(8, t), "vague", t);
  assert.equal(is(8, card(8).weak), "copied");
  assert.equal(is(1, card(1).good), "copied");
  for (const t of ["date-fns", "I do not know what happens.", "Nothing covers negative amounts."])
    assert.equal(is(8, t), "text", t);
});

test("REQ-0001-08: reads a very long hostile description quickly", () => {
  const started = performance.now();
  parse(
    "### KU-14 ".repeat(5000) + "\n" + "<!--".repeat(20000) + "\n" + "*".repeat(60000) + "\n" + "[ ] ".repeat(9000),
  );
  parse(`${"a ".repeat(30000)}\n${"- ".repeat(30000)}`);
  assert.ok(performance.now() - started < 1500);
});

test("REQ-0001-04: layout tags go, code and unknown tags stay", () => {
  assert.equal(
    parse("### KU-14\n<details><summary>UTF-8</summary>\n\nUse `<b>` here.</details>")["KU-14"].replace(/\s+/g, " "),
    "UTF-8 Use `<b>` here.",
  );
  assert.match(parse("### KU-14\nA <img src=x> b")["KU-14"], /<img src=x>/);
});

test("REQ-0001-01: reads a table, one row to an answer", () => {
  const got = parse(
    "| Card | Answer |\n| --- | --- |\n| KU-14 | I assumed UTF-8. |\n| **KU-16** | What did you add that nobody asked for? | Nothing |\n\nMore text.",
  );
  assert.deepEqual(got, { "KU-14": "I assumed UTF-8.", "KU-16": "Nothing" });
});

test("REQ-0001-05: keeps the look of the answer itself", () => {
  assert.equal(parse("**KU-14** **Dates** are UTC.")["KU-14"], "**Dates** are UTC.");
  assert.equal(parse("### KU-27\nLeft out the mobile layout.")["KU-27"], "Left out the mobile layout.");
  assert.equal(parse("### KU-27 Left out\nThe mobile layout.")["KU-27"], "The mobile layout.");
  assert.equal(parse("### KU-14 What did you assume and never check?\n- one\n- two")["KU-14"], "- one\n- two");
});
