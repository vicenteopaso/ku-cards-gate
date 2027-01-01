import assert from "node:assert/strict";
import test from "node:test";

import { ConfigError, parseConfig, reasonToSkip } from "../../src/domain/config.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { LARGE, slugOf } from "../../src/domain/suggest.mjs";
import { REPORT_URL } from "../../src/domain/text.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { failureMessage, renderComment, renderNotChecked } from "../../src/ui/comment.mjs";
import { file } from "../support/helpers.mjs";

const deck = loadDeck();
const dep = file("package.json", ` "dependencies": {\n+    "date-fns": "^4.1.0"\n }`);
const ALWAYS = "### KU-14\nThe export is UTF-8.\n### KU-15\n`adds tax` fails, I ran it.\n### KU-16\nNothing.\n";

const gate = (files, body, settings = null, number = 1, pr = {}) => {
  const config = parseConfig(settings && JSON.stringify(settings), deck);
  const result = judge({ deck, config, files, body, number, ...pr });
  return {
    ...result,
    status: Object.fromEntries([...result.answered, ...result.open].map((r) => [r.card.id, r.status])),
    comment: renderComment({ deck, config, result, mode: "block" }),
    messages: result.open.map(failureMessage),
  };
};

test("REQ-0004-02: a full set of answers passes and shows the answers first", () => {
  const g = gate([dep], `${ALWAYS}### KU-01\nAdded date-fns, licence not checked.`);
  assert.deepEqual(g.open, []);
  assert.match(g.comment, /All 4 questions are answered\./);
  assert.ok(g.comment.indexOf("licence not checked") < g.comment.indexOf("A question you could ask the author"));
  assert.ok(g.comment.indexOf("UTF-8") < g.comment.indexOf("> Nothing."), "answers with content come first");
});

test("REQ-0003-01: only triggered cards and the three standing ones are asked", () => {
  assert.deepEqual(Object.keys(gate([], ALWAYS).status), ["KU-14", "KU-15", "KU-16"]);
  assert.deepEqual(
    gate([dep], "").open.map((r) => r.card.id),
    ["KU-01", "KU-14", "KU-15", "KU-16"],
  );
});

test("REQ-0003-02: an answer has to name what the diff contains", () => {
  const g = gate([dep], `${ALWAYS}### KU-01\nAdded a small helper for dates.`);
  assert.equal(g.status["KU-01"], "unnamed");
  assert.deepEqual(g.messages, ["KU-01 New dependency: The diff adds date-fns, and the answer does not name it."]);
  assert.match(g.comment, /`date-fns` \(`package\.json:2`\)/);
});

test("REQ-0003-03: a bare nothing fails when the diff shows something", () => {
  const g = gate([dep], `${ALWAYS}### KU-01\nNothing`);
  assert.equal(g.status["KU-01"], "contradicted");
  assert.deepEqual(g.messages, ["KU-01 New dependency: The answer says nothing, but the diff adds date-fns."]);
});

test("REQ-0003-03: nothing is fine for KU-14 and KU-16, until the diff plainly says otherwise, and never for KU-15", () => {
  const body = "- KU-14: Nothing\n- KU-15: None\n- KU-16: Nothing";
  assert.deepEqual(gate([], body).status, { "KU-14": "answered", "KU-16": "answered", "KU-15": "vague" });
  const files = [file("src/a.ts", "+// assuming UTC here\n+debugger;")];
  assert.deepEqual(gate(files, body).status, { "KU-14": "contradicted", "KU-15": "vague", "KU-16": "contradicted" });
  assert.match(gate(files, body).messages[0], /the diff has a comment that says "assuming"\.$/);
});

test("REQ-0003-04: n/a never counts", () => {
  assert.equal(gate([], ALWAYS.replace("Nothing.", "n/a")).status["KU-16"], "placeholder");
});

test("REQ-0003-02: up to five things must all be named; with more, five are enough", () => {
  const many = (n) =>
    file(
      "package.json",
      ` "dependencies": {\n${Array.from({ length: n }, (_, i) => `+    "pkg-${i}x": "1.0.0"`).join(",\n")}\n }`,
    );
  const naming = (n) => `${ALWAYS}### KU-01\n${Array.from({ length: n }, (_, i) => `pkg-${i}x`).join(", ")}`;
  assert.equal(gate([many(5)], naming(4)).status["KU-01"], "unnamed");
  assert.equal(gate([many(5)], naming(5)).status["KU-01"], "answered");
  assert.equal(gate([many(12)], naming(5)).status["KU-01"], "answered");
  const g = gate([many(12)], naming(2));
  assert.match(g.messages[0], /\(and 5 more\), and the answer does not name them\. Name at least 5 of the 12\.$/);
});

test("REQ-0003-05: an answer nobody asked for is shown, and a card that is only offered is never missing", () => {
  const g = gate([], `${ALWAYS}### KU-20\nThe rounding in splitBill.\n### KU-26\nTODO`);
  assert.equal(g.status["KU-20"], "answered");
  assert.equal(g.status["KU-26"], undefined);
  assert.deepEqual(g.open, []);
  assert.match(g.comment, /The rounding in splitBill/);
});

const pick = (files, number, body = ALWAYS) => gate(files, body, null, number).suggestion;

test("REQ-0003-06: without a rule that fits, the number of the pull request decides", () => {
  // the four that ask about a situation wait for their rule
  const situational = ["KU-35", "KU-36", "KU-37", "KU-38"];
  const reviewer = deck.cards.filter((c) => c.kind === "reviewer" && !situational.includes(c.id)).map((c) => c.id);
  assert.deepEqual(
    reviewer.map((_, n) => pick([], n).id),
    reviewer,
  );
  assert.equal(pick([], 1).id, pick([], 1).id);
  assert.notEqual(pick([], 1, `${ALWAYS}### ${reviewer[1]}\nThe delay in useSearch.`).id, reviewer[1]);
});

test("REQ-0003-06: a question that suits the diff goes first", () => {
  const slug = (files, n) => slugOf(pick(files, n));
  const lines = (n) => Array.from({ length: n }, (_, i) => `+const a${i} = ${i};`).join("\n");
  assert.equal(
    slug([file("src/a.ts", lines(LARGE.lines + 1)), file("src/a.test.ts", "+x")], 3),
    "its-own-pull-request",
  );
  assert.equal(slug([file("src/a.css", "+a {}"), file("test/a.test.ts", "+x")], 3), "without-a-mouse");
  const ui = [file("src/A.tsx", "+<a />"), file("src/A.test.tsx", "+x")];
  assert.deepEqual([slug(ui, 2), slug(ui, 3)], ["without-a-mouse", "empty-slow-broken"]);
  assert.equal(slug([file("src/a.ts", "+x")], 3), "not-covered");
  assert.equal(slug([file("src/a.ts", "+x"), file("src/a.test.ts", "+x")], 0), slugOf(pick([], 0)));
  assert.equal(slug([file("docs/a.html", "+x")], 0), slugOf(pick([], 0)));
});

test("REQ-0005-03, REQ-0005-04: settings: off, required, custom cards, no pictures", () => {
  const off = gate([dep], ALWAYS, { cards: { "KU-01": "off", "ku-27": "required" } });
  assert.deepEqual(off.status, { "KU-14": "answered", "KU-15": "answered", "KU-16": "answered", "KU-27": "missing" });
  const custom = {
    custom: [{ id: "PAY-01", title: "Payments", question: "Did you tell the payments team?", paths: ["src/pay/**"] }],
  };
  assert.equal(gate([dep], ALWAYS, custom).status["PAY-01"], undefined);
  assert.equal(gate([file("src/pay/a/b.ts", "+x")], ALWAYS, custom).status["PAY-01"], "missing");
  assert.match(
    gate([], "").comment,
    /<img src="https:\/\/raw\.githubusercontent\.com\/vicenteopaso\/ku-cards\/v0\.1\.0\/dist\/png\/KU-14\.png" width="120" alt="Card KU-14">/,
  );
  assert.doesNotMatch(gate([], "", { images: false }).comment, /<img|<table/);
});

test("REQ-0005-07: settings: mistakes are named, never ignored", () => {
  for (const [text, message] of [
    ["{", /not valid JSON/],
    ['{"card":{}}', /unknown setting "card"/],
    ['{"cards":{"KU-99":"off"}}', /"KU-99", which is not a card/],
    ['{"cards":{"KU-01":false}}', /must be "on", "off" or "required"/],
    ['{"ignore":"docs"}', /ignore must be a list/],
    ['{"only":{"label":["x"]}}', /unknown setting "label"/],
    ['{"custom":[{"id":"KU-99","title":"a","question":"b"}]}', /belong to KU Cards/],
    ['{"custom":[{"id":"<b>","title":"a","question":"b"}]}', /must look like/],
    ["[]", /must be an object/],
    ['{"release":{"cards":["KU-42"]}}', /needs branches or labels/],
    ['{"release":{"labels":["release"],"cards":["KU-01"]}}', /"KU-01", which is not a card for releases/],
  ]) {
    assert.throws(
      () => parseConfig(text, deck),
      (e) => e instanceof ConfigError && message.test(e.message),
      text,
    );
  }
});

test("REQ-0005-13: settings: a pattern that can never match is refused, with one that does", () => {
  for (const [pattern, instead] of [
    ["docs/", /"docs\/" in ignore matches no file\. Write "docs\/\*\*"/],
    ["./docs/**", /Write "docs\/\*\*"/],
    ["/docs/**", /Write "docs\/\*\*"/],
    ["./docs/", /Write "docs\/\*\*"/],
    ["!src/**", /"!src\/\*\*" in ignore .* no exceptions/],
    ["*.{png,svg}", /Write one pattern for each, such as "\*\.png"/],
    ["./src/{a,b}/{c,d}/", /such as "src\/a\/c\/\*\*"/],
  ]) {
    const refused = (settings, message) =>
      assert.throws(
        () => parseConfig(JSON.stringify(settings), deck),
        (e) => e instanceof ConfigError && message.test(e.message),
        pattern,
      );
    refused({ ignore: ["*.md", pattern] }, instead);
    refused({ custom: [{ id: "PAY-01", title: "a", question: "b", paths: [pattern] }] }, /custom\[0\]\.paths/);
    refused({ release: { branches: [pattern] } }, /release\.branches/);
  }
  const fine = [
    "*.md",
    "docs/**",
    ".github/**",
    "**/*.snap",
    "src/[id]/page.tsx",
    "{{cookiecutter.name}}/**",
    "Makefile",
  ];
  assert.deepEqual(parseConfig(JSON.stringify({ ignore: fine }), deck).ignore, fine);
});

test("REQ-0005-13: settings: what is written twice would lose the first, so it is refused", () => {
  const refused = (text, message) =>
    assert.throws(
      () => parseConfig(text, deck),
      (e) => e instanceof ConfigError && message.test(e.message),
      text,
    );
  refused('{"skip":{"labels":["a"]},"images":true,"skip":{"authors":["b"]}}', /the file has "skip" twice/);
  refused('{"skip":{"labels":["a"],"labels":["b"]}}', /skip has "labels" twice/);
  refused('{"cards":{"KU-01":"off","KU-01":"on"}}', /cards has "KU-01" twice/);
  refused('{"cards":{"KU-01":"off","ku-01":"on"}}', /cards has "ku-01" twice/);
  refused('{"skip":{},"sk\\u0069p":{}}', /the file has "skip" twice/);
  refused('{"custom":[{"id":"A-1","title":"a","question":"b"},{"id":"A-2","id":"A-3"}]}', /custom\[1\] has "id" twice/);
  // the same name in two places, or as a text, is not written twice
  const fine = '{"only":{"labels":["skip","skip"]},"skip":{"labels":["a \\"skip\\": {"]}}';
  assert.deepEqual(parseConfig(fine, deck).skip.labels, ['a "skip": {']);
});

test("REQ-0005-01, REQ-0005-06: settings: which pull requests are checked", () => {
  const why = (settings, pr) =>
    reasonToSkip(parseConfig(JSON.stringify(settings), deck), { author: "ana", labels: [], ...pr });
  assert.equal(why({}, {}), null);
  assert.match(why({}, { author: "dependabot[bot]" }), /skipped/);
  assert.equal(why({ skip: { authors: [] } }, { author: "dependabot[bot]" }), null);
  assert.match(why({ only: { labels: ["agent"] } }, {}), /none of the labels/);
  assert.equal(why({ only: { labels: ["agent"] } }, { labels: ["Agent"] }), null);
  assert.equal(why({ only: { labels: ["agent"], authors: ["Ana"] } }, {}), null);
  assert.match(why({ skip: { labels: ["no-cards"] } }, { labels: ["no-cards"] }), /no-cards/);
});

test("REQ-0004-03: the comment stays small, even with everything open", () => {
  const g = gate(
    [
      dep,
      file("src/a.ts", '+fetch("https://api.acme.io/v1", { key: process.env.A_KEY });'),
      file("db/migrate/1_x.rb", "+add_column :orders, :status"),
    ],
    "",
  );
  assert.equal(g.open.length, 7);
  assert.equal(g.comment.match(/<img /g).length, 8); // and the card for the reviewer
  assert.ok(g.comment.length < 8000, `${g.comment.length} characters`);
});

test("REQ-0004-07: the comment never outgrows what GitHub accepts", () => {
  const custom = Array.from({ length: 60 }, (_, i) => ({
    id: `TEAM-${i + 1}`,
    title: "t",
    question: `Question ${i}?`,
  }));
  const g = gate([], ALWAYS + custom.map((c) => `### ${c.id}\n${"*<&>_".repeat(300)}`).join("\n"), { custom });
  assert.ok(g.comment.length < 65_536, `${g.comment.length}`);
});

test("REQ-0004-09: every comment says where to report a problem with the gate", () => {
  assert.ok(gate([dep], ALWAYS).comment.includes(REPORT_URL));
  assert.ok(renderNotChecked({ deck: loadDeck(), reason: "No diff." }).includes(REPORT_URL));
});

test("REQ-0004-04: every comment says what the gate cannot know", () => {
  for (const g of [gate([], ALWAYS), gate([dep], "")])
    assert.match(g.comment, /It cannot see whether the answer is true\. That part is for the reviewer\./);
});

test("REQ-0004-03: each way to miss an answer has its own words", () => {
  const says = (answer) =>
    gate([dep], `${ALWAYS}### KU-01\n${answer}`).messages[0].replace("KU-01 New dependency: ", "");
  assert.equal(says("TODO"), "The diff adds date-fns. The answer is a placeholder.");
  assert.equal(says(deck.cards[0].weak), "The diff adds date-fns. The answer repeats the card or its example.");
  assert.equal(says("Done"), "The diff adds date-fns. One word is not enough here.");
  assert.match(
    gate([], ALWAYS.replace("`adds tax` fails, I ran it.", "Yes")).messages[0],
    /One word is not enough here\. Write a sentence/,
  );
});

test("REQ-0005-12: cards for releases stay out of the way until a team says what a release is", () => {
  const body = ALWAYS;
  assert.equal(gate([], body).beforeRelease, undefined);
  const settings = { release: { branches: ["production", "release/*"], labels: ["release"] } };
  const on = (pr) => gate([], body, settings, 3, pr).beforeRelease;
  assert.equal(on({ baseBranch: "main" }), undefined);
  assert.equal(on({ baseBranch: "feature/production" }), undefined);
  for (const pr of [
    { baseBranch: "production" },
    { baseBranch: "release/2.4" },
    { baseBranch: "main", labels: ["Release"] },
  ]) {
    assert.equal(on(pr)?.kind, "release");
  }
  assert.match(
    gate([], body, settings, 3, { baseBranch: "production" }).comment,
    /### Before it ships\n\n<table>[^\n]*\n<tr>.*alt="Card KU-\d+".*\n\n\*\*[^*]+\?\*\*<br><sub>KU-\d+<\/sub>/,
  );
});

test("REQ-0005-12: a team can require chosen cards for a release", () => {
  const settings = { release: { branches: ["production"], cards: ["ku-42"] } };
  const g = gate([], ALWAYS, settings, 1, { baseBranch: "production" });
  assert.equal(g.status["KU-42"], "missing");
  assert.equal(g.beforeRelease, undefined);
  assert.equal(gate([], ALWAYS, settings, 1, { baseBranch: "main" }).status["KU-42"], undefined);
  const done = gate([], `${ALWAYS}### KU-42\nNothing.`, settings, 1, { baseBranch: "production" });
  assert.equal(done.status["KU-42"], "answered");
});
