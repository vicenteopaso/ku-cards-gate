// The tests and documents name cards by number, because people do. This is the one
// place that says which question they mean. The code does not know any number.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { CONTRADICTS } from "../../src/domain/judge.mjs";
import { RULES, slugOf } from "../../src/domain/suggest.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";

const deck = loadDeck();
const slugs = new Map(deck.cards.map((c) => [slugOf(c), c]));

test("the numbers used in tests and documents still mean what they meant", () => {
  const meant = {
    "KU-01": "new-dependency",
    "KU-02": "data-change",
    "KU-03": "new-external-service",
    "KU-04": "silenced-test",
    "KU-05": "permission-change",
    "KU-06": "new-variable-or-secret",
    "KU-14": "unchecked-assumption",
    "KU-15": "failing-test",
    "KU-16": "unrequested-addition",
    "KU-27": "left-out",
    "KU-40": "three-in-the-morning",
  };
  for (const [id, slug] of Object.entries(meant)) assert.equal(slugs.get(slug)?.id, id);
});

test("the deck has the kinds that the gate knows, and three cards that are always asked", () => {
  const count = Object.groupBy(deck.cards, (c) => c.kind);
  assert.deepEqual(Object.keys(count).sort(), ["always", "author", "release", "reviewer", "triggered"]);
  assert.equal(count.always?.length, 3);
});

test("names of cards that the rules rely on exist, with the right kind", () => {
  for (const { card } of RULES) assert.equal(slugs.get(card)?.kind, "reviewer", card);
  for (const slug of Object.keys(CONTRADICTS)) assert.equal(slugs.get(slug)?.nothing, "accepted", slug);
});

test("no number of a card in the code", () => {
  const src = new URL("../../src/", import.meta.url);
  for (const file of readdirSync(src, { recursive: true }).filter((f) => f.endsWith(".mjs"))) {
    const code = readFileSync(new URL(file, src), "utf8").replace(/^\s*(\/\/|\/?\*).*$/gm, "");
    assert.doesNotMatch(code, new RegExp(`${deck.prefix}-\\d`), file);
  }
});
