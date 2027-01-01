import assert from "node:assert/strict";
import test from "node:test";

import { ConfigError, parseConfig } from "../../src/domain/config.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { canBeDrawn, DRAWN, pileFor } from "../../src/domain/shuffle.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { failureMessage, renderComment } from "../../src/ui/comment.mjs";
import { file } from "../support/helpers.mjs";

const deck = loadDeck();
const ids = (cards) => cards.map((c) => c.id);

const gate = (body, { settings = { shuffle: true }, number = 1, files = [] } = {}) => {
  const config = parseConfig(JSON.stringify(settings), deck);
  const result = judge({ deck, config, files, body, number });
  const rows = [...result.answered, ...result.open];
  return {
    open: result.open.map((r) => r.card.id),
    asked: rows.filter((r) => r.dealt).map((r) => r.card.id),
    drawn: rows.filter((r) => r.dealt?.how === "drawn").map((r) => r.card.id),
    row: (id) => rows.find((r) => r.card.id === id),
    messages: result.open.map(failureMessage),
    comment: renderComment({ deck, config, result, mode: "block" }),
  };
};
const answer = (id, text) => `### ${id}\n${text}\n`;

test("REQ-0007-01: without the setting the same three cards are asked", () => {
  for (const settings of [{}, { shuffle: false }])
    for (const number of [1, 2, 3])
      assert.deepEqual(gate("", { settings, number }).open, ["KU-14", "KU-15", "KU-16"], JSON.stringify(settings));
});

test("REQ-0007-02: a shuffle asks KU-14 and two drawn cards", () => {
  const pairs = new Set();
  for (let number = 1; number <= 40; number += 1) {
    const { open, drawn } = gate("", { number });
    assert.equal(open.length, 1 + DRAWN);
    assert.ok(open.includes("KU-14") && !drawn.includes("KU-14"));
    pairs.add(drawn.join());
  }
  assert.ok(pairs.size > 20, `${pairs.size} different pairs in 40 pull requests`);
});

test("REQ-0007-03: the fixed card is a setting", () => {
  const settings = { shuffle: { fixed: "ku-20" } };
  const seen = new Set();
  for (let number = 1; number <= 20; number += 1) {
    const { open, drawn } = gate("", { settings, number });
    assert.ok(open.includes("KU-20") && !drawn.includes("KU-20"));
    drawn.forEach((id) => seen.add(id));
  }
  assert.ok(seen.has("KU-14"), "the usual fixed card goes back into the pile");
  assert.deepEqual(gate("", { settings: { shuffle: {} } }).open, gate("").open);
});

test("REQ-0007-03: a mistake in the setting is named", () => {
  for (const [settings, message] of [
    [{ shuffle: "yes" }, /shuffle must be an object/],
    [{ shuffle: { fixd: "KU-14" } }, /unknown setting "fixd"/],
    [{ shuffle: { fixed: ["KU-14"] } }, /shuffle\.fixed must be the number of one card/],
    [{ shuffle: { fixed: "KU-99" } }, /"KU-99", which is not a card/],
    [{ shuffle: { fixed: "" } }, /"", which is not a card/],
    [{ shuffle: true, cards: { "KU-14": "off" } }, /keeps KU-14 as its fixed card, but cards turns it off/],
  ])
    assert.throws(
      () => parseConfig(JSON.stringify(settings), deck),
      (e) => e instanceof ConfigError && message.test(e.message),
      JSON.stringify(settings),
    );
});

test("REQ-0007-04: the number of the pull request decides, and every card gets its turn", () => {
  const free = deck.cards.filter((c) => canBeDrawn(c) && c.id !== "KU-14");
  assert.deepEqual(pileFor(free, 7), pileFor(free, 7));
  const rounds = free.length / DRAWN;
  for (const round of [0, 1, 5]) {
    const drawn = Array.from({ length: rounds }, (_, i) => pileFor(free, round * rounds + i).slice(0, DRAWN)).flat();
    assert.deepEqual(ids(drawn).sort(), ids(free).sort(), `round ${round}`);
  }
  assert.deepEqual(pileFor([], 3), []);
});

test("REQ-0007-05: a card that is off is never drawn, and one that is required is asked besides", () => {
  const settings = { shuffle: true, cards: { "KU-25": "off", "KU-20": "required" } };
  for (let number = 1; number <= 20; number += 1) {
    const { open, drawn } = gate("", { settings, number });
    assert.ok(!open.includes("KU-25"));
    assert.ok(open.includes("KU-20") && !drawn.includes("KU-20"));
    assert.equal(drawn.length, DRAWN);
  }
});

test("REQ-0007-06: an answer with nothing in it brings up another card, once", () => {
  const { drawn } = gate("");
  for (const nothing of ["Nothing.", "n/a", "Does not apply"]) {
    for (const wasted of ["KU-14", drawn.find((id) => id !== "KU-15")]) {
      const g = gate(answer(wasted, nothing));
      assert.equal(g.row(wasted).status, "answered", `${wasted}: ${nothing}`);
      assert.equal(g.asked.length, 4);
      const [instead] = g.open.filter((id) => ![...drawn, "KU-14"].includes(id));
      assert.deepEqual(g.row(instead).dealt, { how: "instead", of: wasted });
      assert.match(
        g.messages.join("\n"),
        new RegExp(`${instead} [^:]+: Dealt because ${wasted} had nothing to say\\.`),
      );
      // the second time "nothing" is taken at its word, and "n/a" is not
      assert.equal(gate(answer(wasted, nothing) + answer(instead, "n/a")).row(instead).status, "placeholder");
      assert.equal(gate(answer(wasted, nothing) + answer(instead, "n/a")).asked.length, 4);
    }
  }
  const all = gate(["KU-14", ...drawn].map((id) => answer(id, "n/a")).join(""));
  assert.equal(all.asked.length, 6, "never more than twice as many");
  assert.equal(all.open.length, 3);
});

test("REQ-0007-06: a real answer, a placeholder and a contradicted nothing bring up no other card", () => {
  assert.equal(gate(answer("KU-14", "The export is UTF-8.")).asked.length, 3);
  assert.equal(gate(answer("KU-14", "TODO")).row("KU-14").status, "placeholder");
  assert.equal(gate(answer("KU-14", "TODO")).asked.length, 3);
  const g = gate(answer("KU-14", "Nothing"), { files: [file("src/a.ts", "+// assuming UTC here")] });
  assert.equal(g.row("KU-14").status, "contradicted");
  assert.equal(g.asked.length, 3);
});

test("REQ-0007-06: a fixed card that the diff triggers cannot be waved away", () => {
  const files = [file("package.json", ` "dependencies": {\n+    "date-fns": "^4.1.0"\n }`)];
  const g = gate(answer("KU-01", "n/a"), { settings: { shuffle: { fixed: "KU-01" } }, files });
  assert.equal(g.row("KU-01").status, "placeholder");
  assert.equal(g.asked.length, 3);
});

test("REQ-0007-07: the comment says why a card is asked, and shows what did not fit", () => {
  const g = gate(answer("KU-14", "n/a"));
  assert.match(g.comment, /Drawn for this pull request\. There is no answer yet\./);
  assert.match(g.comment, /<sub>KU-14<\/sub>\n\n> Does not apply\./);
  assert.match(g.comment, /Dealt because KU-14 had nothing to say\. There is no answer yet\./);
});

test("REQ-0007-01: without a shuffle, n/a still never counts", () => {
  assert.equal(gate(answer("KU-14", "n/a"), { settings: {} }).row("KU-14").status, "placeholder");
});
