import assert from "node:assert/strict";
import test from "node:test";

import { ELSEWHERE, instructions, ON_GITHUB } from "../../scripts/generate.mjs";
import { ConfigError, parseConfig } from "../../src/domain/config.mjs";
import { callsForAction, splitFollowUp } from "../../src/domain/followup.mjs";
import { judge } from "../../src/domain/judge.mjs";
import { keptAnswers } from "../../src/domain/ledger.mjs";
import { loadDeck } from "../../src/infra/deck.mjs";
import { followUpMessage, headline, renderComment } from "../../src/ui/comment.mjs";

const deck = loadDeck();
const calls = (answer) => callsForAction(answer, 41);
const LEFT = "The PDF button does nothing yet.";

test("REQ-0011-01: words that say that something was not tried, is missing or is left to do", () => {
  for (const [answer, words] of [
    ["I have not tried a screen reader.", "have not tried"],
    ["It wasn\u2019t really tested on Windows.", "wasn't really tested"],
    ["I am not entirely sure about the tax.", "am not entirely sure"],
    ["I never measured it.", "never measured"],
    ["Nobody would notice for a week.", "Nobody would notice"],
    ["No test covers the second branch.", "No test covers"],
    [LEFT, "does nothing yet"],
    ["The table is unfinished, and\nhas no index yet.", "no index yet"],
    ["Somebody has to turn it off in March.", "has to"],
    ["The colour should be darker.", "The colour should be darker"],
    ["I will add the index later.", "I will"],
    ["The limits are from memory.", "from memory"],
    ["It is only half finished.", "only half finished"],
    ["Two translations are missing.", "are missing"],
  ])
    assert.deepEqual(calls(answer), [words], answer);
  assert.deepEqual(calls("The rounding.\nFollow-up: open, the owner decides."), [
    "Follow-up: open, the owner decides.",
  ]);
  // three places say enough
  assert.deepEqual(calls("I did not test A. I did not test B. I did not run C. I did not run D."), [
    "did not test",
    "did not test",
    "did not run",
  ]);
});

test("REQ-0011-02: an answer without such words needs nothing more", () => {
  for (const answer of [
    "I kept the licence header.",
    "Nothing.",
    "The label says `not yet`.",
    "```\n// TODO: this must change, I did not test it\n```\nI copied this from the old file.",
    "I ran every test, and the third one fails without the fix.",
    "You should see two rows.",
    "The file must stay in this folder.",
    "It adds a test for the empty cart.",
  ])
    assert.deepEqual(calls(answer), [], answer);
});

test("REQ-0011-03: dealt with by an issue, or by a line that says what was done or why nothing is", () => {
  for (const more of [
    "Follow-up: #58",
    "Follow-up: acme/other#58.",
    "**Follow-up:** GH-58",
    "- Follow up: none, the button is hidden.",
    "Follow-up: fixed in the second commit",
    "Follow-up: none, the button\nis hidden.",
    "See #58.",
    "https://github.com/acme/shop/issues/58",
    "https://gitlab.com/acme/shop/-/issues/58",
    "https://acme.atlassian.net/browse/SHOP-58",
    "https://linear.app/acme/issue/SHOP-58/pdf-button",
    "Follow-up: open, see #58",
  ])
    assert.deepEqual(calls(`${LEFT}\n${more}`), [], more);
  for (const more of [
    ...[
      "",
      "Follow-up:",
      "Follow-up: none",
      "Follow-up: later.",
      "Follow-up: n/a",
      "Follow-up: wontfix",
      "Follow-up: done",
    ],
    ...["#41", "Follow-up: #41", "https://github.com/acme/shop/pull/41", "`#58`", "https://example.com/58"],
    ...["```\nFollow-up: none, it is hidden.\n```"],
  ])
    assert.deepEqual(calls(`${LEFT}\n${more}`), ["does nothing yet"], more);
  assert.deepEqual(calls(`${LEFT}\nFollow-up: open, the owner decides.`), ["Follow-up: open, the owner decides."]);
});

test("REQ-0011-07: a follow-up is no part of the answer that is judged or compared", () => {
  assert.deepEqual(splitFollowUp("One.\n\nFollow-up: none,\nit is hidden.\n\nTwo."), {
    text: "One.\n\n\nTwo.",
    followUp: "none, it is hidden.",
  });
  const config = parseConfig(null, deck);
  const rest = "\n### KU-15\nThe export test, and I ran it.\n### KU-16\nNothing.\n";
  const of = (body, more) => judge({ deck, config, files: [], number: 41, body: body + rest, ...more });
  const empty = of("### KU-14\nFollow-up: #58\n");
  assert.deepEqual(
    empty.open.map((r) => [r.card.id, r.status]),
    [["KU-14", "missing"]],
  );
  assert.deepEqual(empty.followUps, []);

  const old = "The old printer driver on the second floor has not been tried";
  const kept = keptAnswers([{ path: "k/7-x.md", text: `### KU-14\n${old}\nFollow-up: #7\n` }], "k", deck.cards);
  const copied = of(`### KU-14\n${old}\nFollow-up: none, we have thrown it away.\n`, { kept });
  assert.equal(copied.open[0].status, "repeated");
  assert.deepEqual(copied.followUps, []); // it has to be written again anyway

  // shown whole
  const shown = of(`### KU-14\n${LEFT}\nFollow-up: #58\n`);
  assert.match(shown.answered[0].answer, /Follow-up: #58/);
  const nothing = of("### KU-14\nNothing.\nFollow-up: open, somebody else reads it too.\n");
  assert.match(renderComment({ deck, config, result: nothing, mode: "block" }), /> Nothing\.<br>Follow-up: open/);
});

test("REQ-0011-04, REQ-0011-06: the comment starts with what calls for action", () => {
  const config = parseConfig(null, deck);
  const body = `### KU-14\nThe clock.\n### KU-15\nNo test covers it.\n### KU-16\nNothing.\n### KU-26\n${LEFT}\n`;
  const result = judge({ deck, config, files: [], number: 41, body });
  assert.deepEqual(
    result.followUps.map((r) => [r.card.id, Boolean(r.extra)]),
    [
      ["KU-15", false],
      ["KU-26", true],
    ],
  );
  assert.match(headline(result), /\*\*2 answers call for action\.\*\*$/);
  const text = renderComment({ deck, config, result, mode: "block", notes: ["The settings change."] });
  const [before, after] = text.split("### The answers");
  assert.match(
    before,
    /### Call for action\n\n- \*\*KU-15\*\*: `No test covers`\n- \*\*KU-26\*\*: `does nothing yet`\n/,
  );
  assert.match(
    before,
    /1\. Change it in this pull request[^\n]*\n2\. Open an issue[^\n]*\n3\. Say below the answer why it can stay/,
  );
  assert.match(before, /The check does not wait for this/);
  assert.match(after, /The settings change[\s\S]*The clock/);

  const waits = result.followUps.filter((r) => !r.extra);
  const awaited = renderComment({ deck, config, result, mode: "block", waits });
  assert.match(awaited, /The check fails until each one is dealt with/);
  assert.match(awaited, /KU-26\*\*: `does nothing yet` \(nobody asked for this answer/);
  assert.doesNotMatch(awaited, /KU-15\*\*: `No test covers` \(/);

  const one = judge({ deck, config, files: [], number: 41, body: body.replace(LEFT, "Nothing.") });
  assert.match(headline(one), /\*\*1 answer calls for action\.\*\*$/);
  const none = judge({
    deck,
    config,
    files: [],
    number: 41,
    body: body.replace(LEFT, "").replace("No test", "One test"),
  });
  assert.doesNotMatch(renderComment({ deck, config, result: none, mode: "block" }), /action|### The answers/);
});

test("REQ-0011-04: the words of an answer are shown as text only", () => {
  const config = parseConfig(null, deck);
  const body = "### KU-14\nThe clock.\nFollow-up: open, @octocat decides </td> [x](https://evil.test)\n";
  const result = judge({ deck, config, files: [], number: 41, body });
  assert.match(
    renderComment({ deck, config, result, mode: "block" }),
    /- \*\*KU-14\*\*: `Follow-up: open, @octocat [^`\n]*`\n/,
  );
  assert.doesNotMatch(followUpMessage(result.followUps[0]), /\n/);
});

test("REQ-0011-05: the setting knows two values", () => {
  assert.equal(parseConfig(null, deck).followUps, "show");
  assert.equal(parseConfig('{ "followUps": "block" }', deck).followUps, "block");
  assert.throws(
    () => parseConfig('{ "followUps": true }', deck),
    (e) => e instanceof ConfigError && /followUps must be "show" or "block"/.test(e.message),
  );
});

test("REQ-0011-08: authors are asked to read their answers again before the check does", () => {
  for (const place of [ON_GITHUB, ELSEWHERE]) {
    const text = instructions(deck, place);
    assert.match(text, /read each answer again/);
    assert.match(
      text,
      /1\. Change it in this pull request[^\n]*\n2\. Open an issue[^\n]*\n3\. Say below the answer why/,
    );
    assert.match(text, /finds only some of them/);
    assert.match(text, /also when the check passes/);
  }
});

test("REQ-0001-08: hostile answers are read quickly", () => {
  let slowest = 0; // of one answer: a pattern that goes wrong takes seconds for one
  const bits = [
    "nobody ",
    "not ",
    "did not ",
    "a",
    " ",
    "\n",
    "#",
    "x/",
    "https://a/",
    "`",
    "```\n",
    "Follow-up:",
    "there is no ",
    "yet",
    "'",
    "a-",
    "a.",
  ];
  for (const a of bits)
    for (const b of bits) {
      const started = performance.now();
      calls((a + b).repeat(65_000 / (a.length + b.length)));
      slowest = Math.max(slowest, performance.now() - started);
    }
  assert.ok(slowest < 1000, `${slowest} ms`);
});
