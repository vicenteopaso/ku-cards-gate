// What must hold for any text and any change, tried with thousands of them. The other tests
// say what happens with the cases somebody thought of. These look for the others.

import assert from "node:assert/strict";
import test from "node:test";

import { parseAnswers } from "../../src/domain/answers.mjs";
import { parseConfig } from "../../src/domain/config.mjs";
import { compareTexts, makeFile, parsePatch } from "../../src/domain/diff.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { code, command, inert, logText, oneLine, quote, xml } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { renderComment } from "../../src/ui/comment.mjs";
import { always } from "../support/random.mjs";

const deck = loadDeck();

// pieces that mean something to Markdown, HTML, GitHub, a log or a pipeline, and some that do not
const PIECES = [
  ..."<>&`*_[]()|~$#@:/\\!-+=.%,;\"' \n\r\t",
  ..."\u0000\u0007\u001b\u200b\u202e\u2028\ufeff\ud800é中😀",
  ...[
    "@octocat",
    "#12",
    "acme/app#3",
    "GH-4",
    "https://evil.test",
    "www.evil.test",
    "![x](y)",
    "[a](b)",
    "<!--",
    "-->",
  ],
  ...["<script>", "</td>", "&lt;", "&#64;", "```", "~~~", "$$", "::error::", "%0A", "##vso[", "##[error]", "]]>"],
  ...["### KU-14", "KU-01:", "KU-99", "- ", "Nothing.", "n/a", "word", "a", "7"],
];
const textFrom = (r, max = 24) => r.some(max, () => r.pick(PIECES)).join("");

const SECRETS = [
  ["gh", "p_", "aB3dE5gH7jK9mN1pQ3sT5vW7"].join(""),
  ["AK", "IA", "ABCDEFGHIJKLMNOP"].join(""),
  ["xo", "xb-", "1234567890-abcdefghij"].join(""),
];

/** What Markdown still reads as Markdown: everything outside the code spans. */
const outsideCode = (text) => text.replace(/(`+)(?!`).*?(?<!`)\1(?!`)/g, " ");

test("REQ-0006-01: no text can become a link, a mention, a reference or HTML", () => {
  always(4000, (r) => {
    const text = textFrom(r);
    const quoted = quote(text);
    assert.doesNotMatch(quoted, /[\n\r]/, "a quote is one line");
    const outside = outsideCode(quoted.slice(2).replaceAll("<br>", " "));
    for (const shown of [inert(text), outside]) {
      assert.doesNotMatch(shown, /[<>[\]*`|$_\\~]/, JSON.stringify(text));
      assert.doesNotMatch(shown.replace(/&#\d+;/g, ""), /[&#]/, JSON.stringify(text));
      // GitHub makes a link of "www." only at the start of a word
      assert.doesNotMatch(shown, /@[^\s\u200b]|:\/\/|(?<![^\s*_~(])www\./i, JSON.stringify(text));
    }
  });
});

test("REQ-0006-01: a name shown as code never leaves its code span", () => {
  always(4000, (r) => {
    const text = textFrom(r);
    const shown = code(text);
    const [, fence, inside] = /^(`+)([\s\S]*[^`]|[^`])\1$/.exec(shown) ?? [];
    assert.ok(fence, JSON.stringify([text, shown]));
    assert.ok(!(inside.match(/`+/g) ?? []).includes(fence), JSON.stringify([text, shown]));
    assert.doesNotMatch(shown, /[\n\r]/);
  });
});

test("REQ-0006-02: no text can start a line or an order in a log, or leave its place in a report", () => {
  always(4000, (r) => {
    const text = textFrom(r);
    const line = command("error", { title: text }, text);
    assert.doesNotMatch(line, /[\n\r]/);
    assert.match(line, /^::error title=[^:,]*::/);
    assert.doesNotMatch(logText(text), /##\w*\[/);
    const inside = xml(text);
    assert.doesNotMatch(inside.replace(/&#\d+;/g, ""), /[&<>"']/);
    assert.ok(inside.isWellFormed());
  });
});

test("REQ-0006-03: a secret is masked wherever it stands", () => {
  always(2000, (r) => {
    const secret = r.pick(SECRETS);
    const text = `${textFrom(r, 6)} ${secret} ${textFrom(r, 6)}`;
    for (const shown of [quote(text), oneLine(text, 400), code(text, 400)])
      assert.ok(!shown.includes(secret), JSON.stringify(text));
  });
});

test("REQ-0006-05: a patch and the two versions of a file tell the same additions", () => {
  always(1000, (r) => {
    const word = () => r.pick(["a", "b", "c", "  d", "", "+e", "-f", "@@ x"]);
    const kept = r.some(12, () => ({ type: r.pick([" ", " ", "+", "-"]), text: word() }));
    const side = (gone) => kept.filter((l) => l.type !== gone).map((l) => l.text);
    const patch = ["@@ -1,9 +1,9 @@", ...kept.map((l) => l.type + l.text)].join("\n");
    const count = (lines, type) => {
      const sums = new Map();
      for (const l of lines) if (l.type === type) sums.set(l.text, (sums.get(l.text) ?? 0) + 1);
      return sums;
    };
    const [before, after] = [side("+"), side("-")].map((all) => all.join("\n"));
    const [read, compared] = [parsePatch(patch), compareTexts(before, after)];
    // a line that only moved is in the patch twice and in the comparison not at all
    for (const type of ["+", "-"])
      for (const [text, n] of count(compared, type))
        assert.ok((count(read, type).get(text) ?? 0) + (text === "" ? 1 : 0) >= n, JSON.stringify([patch, type, text]));
  });
});

const PATHS = ["package.json", "src/a.js", "src/b.ts", "test/a.test.js", "db/1.sql", "README.md", ".env.example"];
const LINES = [
  `    "date-fns": "^4.1.0",`,
  "// TODO: later",
  "try { a() } catch {}",
  "process.env.NEW_THING",
  "test.skip('x', () => {})",
  "DROP TABLE users;",
  "const a = 1;",
  "// eslint-disable-next-line",
  "",
];
const changeFrom = (r) =>
  r
    .shuffled(PATHS)
    .slice(0, 1 + r.below(PATHS.length))
    .map((path) =>
      makeFile({ path, lines: r.some(6, () => ({ type: r.pick(["+", "-", " "]), n: 1, text: r.pick(LINES) })) }),
    );
const verdict = ({ answered, open }) => ({
  answered: answered.map((row) => row.card.id).sort(),
  open: open.map((row) => `${row.card.id} ${row.status}`).sort(),
});

test("REQ-0003-01, REQ-0006-08: any description of any change gets a verdict, the same one every time", () => {
  always(400, (r) => {
    const config = parseConfig(JSON.stringify({ shuffle: r.pick([true, false]) }), deck);
    const files = changeFrom(r);
    const body = textFrom(r, 60);
    const about = { deck, config, body, number: 1 + r.below(500) };
    const result = judge({ ...about, files });
    assert.deepEqual(verdict(judge({ ...about, files: r.shuffled(files) })), verdict(result), "the order of the files");
    const comment = renderComment({ deck, config, result, mode: "block" });
    assert.doesNotMatch(outsideCode(comment), /@octocat|<script>/, JSON.stringify(body));
    if (!body.trim()) assert.ok(result.open.length, "silence is never a pass");
  });
});

test("REQ-0001-01: a question has at most one answer, and only cards that exist have one", () => {
  always(2000, (r) => {
    const answers = parseAnswers(textFrom(r, 60), deck.cards);
    const known = new Set(deck.cards.map((card) => card.id));
    for (const id of answers.keys()) assert.ok(known.has(id), id);
  });
});
