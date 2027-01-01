// The comment is the only thing people see. GitHub decides colours, focus and
// contrast. These tests cover what the gate decides: structure, names and words.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const comments = ["passing", "blocked"].map((name) => ({
  name,
  text: readFileSync(new URL(`../../examples/${name}.md`, import.meta.url), "utf8"),
}));

test("REQ-0004-08: headings start at level 2 and skip none", () => {
  for (const { name, text } of comments) {
    const levels = [...text.matchAll(/^(#{1,6}) /gm)].map((m) => m[1].length);
    assert.equal(levels[0], 2, name);
    levels.slice(1).forEach((level, i) => assert.ok(level <= levels[i] + 1, `${name}: ${levels.join(" ")}`));
  }
});

test("REQ-0004-08: every picture has a text, and every link a name", () => {
  for (const { name, text } of comments) {
    for (const [picture] of text.matchAll(/<img [^>]*>/g)) assert.match(picture, / alt="Card [A-Z]+-\d+"/, name);
    for (const [, inside] of text.matchAll(/<a [^>]*>(.*?)<\/a>/g)) assert.match(inside, / alt="[^"]+"|^[^<]+$/, name);
    for (const [, words] of text.matchAll(/(?<!!)\[([^\]]+)\]\(/g))
      assert.doesNotMatch(words, /^(here|link|this)$/i, name);
  }
});

test("REQ-0004-08: without pictures the comment says the same", () => {
  for (const { name, text } of comments) {
    const words = text.replace(/<a [^>]*><img [^>]*><\/a>/g, "");
    for (const [, id] of text.matchAll(/alt="Card ([A-Z]+-\d+)"/g)) {
      assert.match(
        words,
        new RegExp(`\\*\\*[^*]+\\?\\*\\*<br><sub>${id}\\b[^\\n]*</sub>\\n\\n\\S`),
        `${name}: ${id} has a question, its number and an answer or a reason in words`,
      );
    }
  }
});

test("REQ-0004-08: the result is said in words, not by a colour or a symbol", () => {
  const [passing, blocked] = comments.map((c) => c.text);
  assert.match(passing, /All \d+ questions are answered\./);
  assert.match(blocked, /\d+ of \d+ questions answered\. Still open: /);
  // an answered card looks different, and stands under another heading
  const [open, answered] = blocked.split("### The answers");
  assert.doesNotMatch(open, /\/answered\//);
  assert.match(answered, /\/answered\/KU-14\.png/);
  for (const { name, text } of comments) assert.doesNotMatch(text, /\p{Extended_Pictographic}/u, name);
});
