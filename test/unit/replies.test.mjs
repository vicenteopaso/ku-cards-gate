import assert from "node:assert/strict";
import test from "node:test";

import { bylineOf, suits, wantedFor, writerOf } from "../../src/domain/byline.mjs";
import { ConfigError, parseConfig } from "../../src/domain/config.mjs";
import { parseComments } from "../../src/domain/event.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { chooseAnswers, findReplies, strangersIn, toFold } from "../../src/domain/replies.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { failureMessage, renderComment } from "../../src/ui/comment.mjs";
import { comment } from "../support/fake-github.mjs";

const deck = loadDeck();
const settings = (answeredBy) => parseConfig(JSON.stringify({ answeredBy }), deck);
const find = (...comments) => findReplies(parseComments(comments), deck.cards, "ana");
/** What counts for each card, as text. */
const chosen = (config, ...comments) =>
  Object.fromEntries([...chooseAnswers(find(...comments), config)].map(([id, { text }]) => [id, text]));

test("REQ-0001-10: the author may answer in any form, and everybody else under a heading", () => {
  const loose = "KU-14: the clock.\n- KU-15 - the export test.";
  assert.deepEqual(chosen(settings("either"), comment(1, loose)), {
    "KU-14": "the clock.",
    "KU-15": "the export test.",
  });
  assert.deepEqual(chosen(settings("either"), comment(1, loose, { by: "bo" })), {});
  assert.deepEqual(chosen(settings("either"), comment(1, "### KU-14\nThe clock.", { by: "bo" })), {
    "KU-14": "The clock.",
  });
  assert.deepEqual(strangersIn(find(comment(1, loose), comment(2, "### KU-14\nx", { by: "bo" })), "ana"), ["bo"]);
  // a bot is there because somebody with the right to do so has installed it
  assert.deepEqual(strangersIn(find(comment(1, "### KU-14\nx", { by: "helper[bot]" })), "ana"), []);
});

test("REQ-0001-10: what somebody quotes is not their answer", () => {
  const quoted = "> ### KU-14 What did you assume and never check?\n> The clock.\n\nAre you sure?";
  assert.deepEqual(chosen(settings("either"), comment(1, quoted)), {});
  assert.deepEqual(chosen(settings("either"), comment(1, `### KU-14\nThe clock.\n\n${quoted}`))["KU-15"], undefined);
});

test("REQ-0001-12: the newest answer counts, and an empty one changes nothing", () => {
  const [old, newer] = [comment(1, "### KU-14\nThe clock."), comment(2, "### KU-14\nThe time zone.")];
  assert.deepEqual(chosen(settings("either"), old, newer), { "KU-14": "The time zone." });
  assert.deepEqual(chosen(settings("either"), old, comment(3, "### KU-14\n\n### KU-15\n")), { "KU-14": "The clock." });
  // put aside by a person, for example as outdated
  assert.deepEqual(chosen(settings("either"), old, { ...newer, minimized: { reason: "outdated" } }), {
    "KU-14": "The clock.",
  });
  assert.deepEqual(chosen(settings("either"), { ...old, minimized: { reason: "resolved" } }), {
    "KU-14": "The clock.",
  });
});

test("REQ-0012-04: a text says who wrote it", () => {
  for (const [text, writer] of [
    ["x\n\nAnswered-by: human", { kind: "person" }],
    ["x\n**Answered by:** a person", { kind: "person" }],
    ["Answered-by: human (ana)", { kind: "person" }],
    ["Answered-by: Claude", { kind: "agent", name: "Claude" }],
    ["Answered-by: [Codex](https://example.com)", { kind: "agent", name: "Codex" }],
    [
      "x\n\n\u{1F916} Generated with [Claude Code](https://claude.com/claude-code)",
      { kind: "agent", name: "Claude Code" },
    ],
    ["\u{1F916}", { kind: "agent", name: "an agent" }],
    ["The question was answered by the test.", null],
    ["Answered-by:", null],
    ["", null],
  ])
    assert.deepEqual(bylineOf(text), writer, text);
});

test("REQ-0012-04: each answer can be signed, and the last line signs the others", () => {
  const text =
    "### KU-14\nThe clock.\nAnswered-by: human\n\n### KU-15\nThe test.\n\n### KU-16\nNothing.\n\nAnswered-by: Claude";
  const [{ said }] = find(comment(1, text));
  assert.deepEqual(
    [...said].map(([id, s]) => [id, s.text, s.by.kind]),
    [
      ["KU-14", "The clock.", "person"],
      ["KU-15", "The test.", "agent"],
      ["KU-16", "Nothing.", "agent"],
    ],
  );
});

test("REQ-0012-05: what a bot or an app posts was written by an agent, whatever it says", () => {
  const human = { kind: "person" };
  assert.deepEqual(writerOf({ isBot: true, login: "helper[bot]" }, human), { kind: "agent", name: "helper" });
  assert.deepEqual(writerOf({ isBot: false, app: "Helper", login: "ana" }, human), { kind: "agent", name: "Helper" });
  assert.deepEqual(writerOf({ isBot: true, login: "x[bot]" }, { kind: "agent", name: "Claude" }).name, "Claude");
  assert.deepEqual(writerOf({ isBot: false, login: "ana" }, human), human);
  assert.deepEqual(writerOf({ isBot: false, login: "ana" }, null), { kind: "unsaid" });
});

test("REQ-0012-01, REQ-0012-02: the setting is one word for all cards, or one for each", () => {
  assert.equal(wantedFor(parseConfig(null, deck), "KU-14"), "either");
  assert.equal(wantedFor(settings("human"), "KU-14"), "human");
  const mixed = settings({ default: "ai", "ku-05": "human", "KU-14": "either" });
  assert.deepEqual(
    ["KU-05", "KU-14", "KU-15"].map((id) => wantedFor(mixed, id)),
    ["human", "either", "ai"],
  );
  const own = parseConfig(
    JSON.stringify({ custom: [{ id: "PAY-01", title: "a", question: "b?" }], answeredBy: { "PAY-01": "human" } }),
    deck,
  );
  assert.equal(wantedFor(own, "PAY-01"), "human");
  for (const [bad, message] of [
    ["robot", /answeredBy must be/],
    [{ "KU-99": "human" }, /"KU-99", which is neither/],
    [{ "KU-05": "robot" }, /answeredBy\.KU-05 must be/],
    [{ "ku-05": "human", "KU-05": "ai" }, /KU-05/],
  ])
    assert.throws(
      () => settings(bad),
      (e) => e instanceof ConfigError && message.test(e.message),
      JSON.stringify(bad),
    );
});

test("REQ-0012-03: only whoever has to answer closes a card, and nobody has to say so when either may", () => {
  const [unsaid, person, agent] = [{ kind: "unsaid" }, { kind: "person" }, { kind: "agent", name: "x" }];
  const table = (wanted) => [unsaid, person, agent].map((by) => suits(by, wanted));
  assert.deepEqual(table("either"), [true, true, true]);
  assert.deepEqual(table("human"), [false, true, false]);
  assert.deepEqual(table("ai"), [false, false, true]);
});

const REST = "\n### KU-15\nThe export test, and I ran it.\n### KU-16\nNothing.";
/** What the check says about these comments. */
const look = (config, ...comments) => {
  const replies = chooseAnswers(find(...comments), config);
  const result = judge({ deck, config, files: [], replies, number: 1 });
  return {
    result,
    open: result.open.map(failureMessage),
    text: renderComment({ deck, config, result, mode: "block" }),
  };
};

test("REQ-0012-03, REQ-0012-06: an answer from the wrong one is a draft, and the check says what is missing", () => {
  const draft = look(settings({ "KU-14": "human" }), comment(1, `### KU-14\nThe clock.\nAnswered-by: Claude${REST}`));
  assert.deepEqual(draft.open, [
    "KU-14 Unchecked assumption: A person has to answer this card, and Claude wrote this. It is a draft until a person has answered.",
  ]);
  assert.match(draft.text, /> The clock\./);
  const unsigned = look(settings({ "KU-14": "human" }), comment(1, `### KU-14\nThe clock.${REST}`));
  assert.match(unsigned.open[0], /does not say who wrote it\. If a person did, add the line "Answered-by: human"\./);
  const byHand = look(settings({ "KU-14": "ai" }), comment(1, `### KU-14\nThe clock.\nAnswered-by: human${REST}`));
  assert.match(byHand.open[0], /An agent has to answer this card, and a person wrote this/);
  const none = look(settings("human"));
  assert.match(none.open[0], /There is no answer yet\. A person has to give it\./);
});

test("REQ-0012-03: a later draft does not take the place of an answer that counts", () => {
  const config = settings({ "KU-14": "human" });
  const signed = comment(1, `### KU-14\nThe clock.\nAnswered-by: human${REST}`);
  const draft = comment(2, "### KU-14\nThe time zone.\nAnswered-by: Claude");
  assert.deepEqual(look(config, signed, draft).open, []);
  assert.match(look(config, draft, signed).text, /> The clock\./);
});

test("REQ-0012-06: the comment gives each writer a text to copy, signed where it has to be", () => {
  const { text } = look(settings({ "KU-14": "human", "KU-15": "ai" }));
  const blocks = [...text.matchAll(/\*\*([^*]+):\*\*\n\n```markdown\n([\s\S]*?)```/g)].map(([, who, body]) => [
    who,
    body.match(/KU-\d+/g).join(),
    /Answered-by: .*/.exec(body)?.[0],
  ]);
  assert.deepEqual(blocks, [
    ["An agent or a person can answer", "KU-16", undefined],
    ["A person has to answer", "KU-14", "Answered-by: human"],
    ["An agent has to answer, and signs with its name", "KU-15", "Answered-by: Claude"],
  ]);
  // copied as it stands and sent, it answers nothing
  const copied = [...text.matchAll(/```markdown\n([\s\S]*?)```/g)].map(([, body], i) => comment(i + 1, body));
  assert.equal(look(settings({ "KU-14": "human", "KU-15": "ai" }), ...copied).result.open.length, 3);
});

test("REQ-0004-10: folds what is only answers, and nothing that somebody has to write again or may want to read", () => {
  const folds = (body, more) => {
    const replies = find(comment(1, body, more));
    const config = settings("either");
    const result = judge({ deck, config, files: [], replies: chooseAnswers(replies, config), number: 1 });
    return toFold(replies, result).length === 1;
  };
  assert.ok(folds(`### KU-14\nThe clock.${REST}\n\nAnswered-by: Claude`));
  assert.ok(
    folds(`## Known unknowns\n\n### KU-14\nThe clock.\n\n\u{1F916} Generated with [Claude Code](https://x.test)`),
  );
  assert.equal(folds(`Good point!\n\n### KU-14\nThe clock.`), false);
  assert.equal(folds("### KU-14\nyes"), false);
  assert.equal(folds("### KU-14\nThe clock.", { folded: "resolved" }), false);
});
